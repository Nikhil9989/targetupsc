/**
 * Cloud backup: an encrypted mailbox for the app's data. The phone encrypts everything before it
 * leaves (AES-256-GCM, key derived on the phone from Nikhil's recovery code), so this server only
 * ever holds ciphertext under an opaque vault id. It cannot read, merge or inspect backups.
 *
 * Storage: a private Vercel Blob store when BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID is set (hosted),
 * otherwise files under BACKUP_DIR (default ./data/backups) when run on the desktop.
 */
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { z } from 'zod';

/** Keep this many versions per vault; older ones are pruned on each upload. */
export const KEEP = 30;
/** Base64 ciphertext cap: Vercel's 4.5 MB request limit, less JSON overhead. */
export const MAX_BLOB_B64 = 4_200_000;

export interface Version {
  id: string;
  savedAt: string;
  bytes: number;
  device: string;
}
export interface Store {
  put(path: string, body: string): Promise<void>;
  get(path: string): Promise<string | null>;
  list(prefix: string): Promise<{ path: string; size: number }[]>;
  del(paths: string[]): Promise<void>;
}

export function memoryStore(): Store {
  const m = new Map<string, string>();
  return {
    put: async (p, b) => void m.set(p, b),
    get: async (p) => m.get(p) ?? null,
    list: async (prefix) => [...m.entries()].filter(([p]) => p.startsWith(prefix)).map(([path, b]) => ({ path, size: b.length })),
    del: async (ps) => ps.forEach((p) => m.delete(p)),
  };
}

export function fileStore(dir: string): Store {
  return {
    async put(p, b) {
      const f = join(dir, p);
      await mkdir(join(f, '..'), { recursive: true });
      await writeFile(f, b);
    },
    async get(p) {
      try {
        return await readFile(join(dir, p), 'utf8');
      } catch {
        return null;
      }
    },
    async list(prefix) {
      const folder = join(dir, prefix);
      try {
        const names = await readdir(folder);
        return Promise.all(names.map(async (n) => ({ path: prefix + n, size: (await stat(join(folder, n))).size })));
      } catch {
        return [];
      }
    },
    async del(ps) {
      await Promise.all(ps.map((p) => rm(join(dir, p), { force: true })));
    },
  };
}

async function blobStore(): Promise<Store> {
  const blob = await import('@vercel/blob');
  return {
    async put(p, b) {
      await blob.put(p, b, { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
    },
    async get(p) {
      const r = await blob.get(p, { access: 'private', useCache: false });
      if (!r || r.statusCode !== 200) return null;
      return new Response(r.stream).text();
    },
    async list(prefix) {
      const out: { path: string; size: number }[] = [];
      let cursor: string | undefined;
      do {
        const r = await blob.list({ prefix, cursor, limit: 1000 });
        out.push(...r.blobs.map((b) => ({ path: b.pathname, size: b.size })));
        cursor = r.hasMore ? r.cursor : undefined;
      } while (cursor);
      return out;
    },
    async del(ps) {
      if (ps.length) await blob.del(ps);
    },
  };
}

let store: Store | null = null;
export function setStore(s: Store) {
  store = s;
}
async function getStore(): Promise<Store> {
  if (!store) store = process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID ? await blobStore() : fileStore(process.env.BACKUP_DIR || './data/backups');
  return store;
}

const Vault = z.string().regex(/^[0-9a-f]{64}$/, 'vault must be 64 hex characters');
const VersionId = z.string().regex(/^\d{13}-[a-z0-9]{6}-[a-z0-9-]{1,30}$/);

export const PutInput = z.object({
  vault: Vault,
  blob: z.string().min(16).max(MAX_BLOB_B64).regex(/^[A-Za-z0-9+/=]+$/, 'blob must be base64'),
  savedAt: z.string().datetime(),
  device: z.string().max(60).default('phone'),
});
export const VaultInput = z.object({ vault: Vault });
export const GetInput = z.object({ vault: Vault, id: VersionId.optional() });

const dirOf = (vault: string) => `vaults/${vault}/`;
const slug = (d: string) => d.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'phone';
/** Version ids sort by time and carry what the list shows: <ms since epoch, 13 digits>-<random>-<device>. */
export const newId = (savedAt: string, device: string) => String(Date.parse(savedAt)).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 8).padEnd(6, '0') + '-' + slug(device);
export function parseId(id: string): Version | null {
  const m = /^(\d{13})-[a-z0-9]{6}-([a-z0-9-]{1,30})$/.exec(id);
  return m ? { id, savedAt: new Date(+m[1]).toISOString(), device: m[2], bytes: 0 } : null;
}

async function versions(vault: string): Promise<(Version & { path: string })[]> {
  const s = await getStore();
  const files = await s.list(dirOf(vault));
  return files
    .flatMap((f) => {
      const v = parseId(f.path.split('/').pop()!.replace(/\.json$/, ''));
      return v && f.path.endsWith('.json') ? [{ ...v, bytes: f.size, path: f.path }] : [];
    })
    .sort((a, b) => (a.id < b.id ? 1 : -1));
}

export async function putBackup(input: z.infer<typeof PutInput>) {
  const s = await getStore();
  const id = newId(input.savedAt, input.device);
  await s.put(dirOf(input.vault) + id + '.json', JSON.stringify({ v: 1, savedAt: input.savedAt, device: input.device, blob: input.blob }));
  const all = await versions(input.vault);
  const old = all.slice(KEEP).map((v) => v.path);
  if (old.length) await s.del(old);
  return { ok: true, id, savedAt: input.savedAt, kept: Math.min(all.length, KEEP) };
}

export async function listBackups(input: z.infer<typeof VaultInput>) {
  return { versions: (await versions(input.vault)).map(({ id, savedAt, bytes, device }) => ({ id, savedAt, bytes, device })) };
}

export async function getBackup(input: z.infer<typeof GetInput>) {
  const all = await versions(input.vault);
  const v = input.id ? all.find((x) => x.id === input.id) : all[0];
  if (!v) return { found: false as const };
  const raw = await (await getStore()).get(v.path);
  if (!raw) return { found: false as const };
  const f = JSON.parse(raw) as { savedAt: string; device: string; blob: string };
  return { found: true as const, id: v.id, savedAt: f.savedAt, device: f.device, blob: f.blob };
}

/** Wipe a vault (used when Nikhil turns backup off and asks to delete the copies). */
export async function deleteVault(input: z.infer<typeof VaultInput>) {
  const all = await versions(input.vault);
  await (await getStore()).del(all.map((v) => v.path));
  return { ok: true, deleted: all.length };
}
