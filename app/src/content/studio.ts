/**
 * TeachMeBetter Studio sync. Studio serves packs on its phone link, http://<computer>:<port>/phone/#k=<key> at home,
 * or https://<pc>.<tailnet>.ts.net/studio/phone/#k=<key> from anywhere (Tailscale Funnel), at
 * <base>/phone/api/upsc/{manifest,packs/<id>,lessons/<anchor>,enrich/<anchor>,trees/<topic>,news,overrides} with the key in x-tmb-key.
 * Card rewrites waiting in tmb-outbox go first, then changed packs, lessons, teacher's layers, topic trees and Indian Express notes come down.
 * Engine owns content, app owns progress. Contract: contracts/teachmebetter (major PACK_MAJOR).
 */
import { applyPack, checkPack, dropPack, getPacks, PACK_MAJOR, type Pack } from '@/content/packs';
import { load, save } from '@/data/kv';
import { checkLesson, getLessonPacks, LESSONS_KEY, type LessonPack } from '@/content/lesson-packs';
import { checkEnrich, ENRICH_KEY, getEnrich, type EnrichPack } from '@/content/enrich';
import { dropStudioNote, importStudioNote, repairLectureNames, type StudioNewsNote } from '@/content/reading';
import { getTrees, readTopicTree, TREES_KEY, type TopicTree } from '@/content/topic-trees';

export interface SyncState {
  link: string;
  last: string; // newest updatedAt seen
  at: number;
  packs: number;
  err: string;
  /** Indian Express notes: Studio's time of the last news answer (its own clock), and how many came in all. */
  newsAt?: string;
  news?: number;
}
export const SYNC_KEY = 'tmb-sync';
export const OUTBOX_KEY = 'tmb-outbox';
/** Filled over whatever is stored: other readers load this key with a smaller default, which the store may hand back here. */
export const getSync = (): SyncState => ({ link: '', last: '', at: 0, packs: 0, err: '', ...load<Partial<SyncState>>(SYNC_KEY, {}) });

/** The base keeps a path in front of /phone (…/studio behind Tailscale Funnel); a plain home link is just the origin. */
export function parseLink(t: string): { base: string; key: string } | null {
  const m = String(t)
    .trim()
    .match(/^(https?:\/\/[^/#?\s]+)([^#\s]*)#(?:.*&)?k=([^&\s]+)/);
  if (!m) return null;
  const pre = m[2].match(/^(\/[^?]*?)\/phone(?:\/|$|\?)/);
  return { base: m[1] + (pre ? pre[1].replace(/\/+$/, '') : ''), key: decodeURIComponent(m[3]) };
}

export interface Edit {
  key: string;
  front?: string;
  back?: string;
  hidden?: boolean;
}
/** Queue a lecture card's rewrite (or hide) for Studio, newest edit per card wins. */
export function queueEdit(e: Edit) {
  const out = load<Edit[]>(OUTBOX_KEY, []).filter((x) => x.key !== e.key);
  save(OUTBOX_KEY, [...out, e]);
}

/**
 * Each sync asks for what changed a little before where the last one got to. Studio stamps a lesson, tree or
 * note just before it writes it, so one written while the last sync was answering can carry an older time than
 * what that sync saw; asking from a margin earlier catches it. What is already here is skipped (same rev).
 */
export const OVERLAP_MS = 10 * 60_000;
export const sinceParam = (iso?: string) => {
  if (!iso) return '';
  const t = Date.parse(iso);
  return '?since=' + encodeURIComponent(Number.isFinite(t) ? new Date(Math.max(0, t - OVERLAP_MS)).toISOString() : iso);
};
/** Fetch it when it is new here, has a higher rev, or a lower rev made later (Studio set up again starts revs at 1). */
export const isNewer = (have: { rev?: number; updatedAt?: string } | undefined, e: { rev?: number; updatedAt?: string }) =>
  !have || typeof e.rev !== 'number' || e.rev > (have.rev ?? 0) || (e.rev < (have.rev ?? 0) && !!e.updatedAt && !!have.updatedAt && e.updatedAt > have.updatedAt);

export function setLink(link: string) {
  const cur = getSync();
  save(SYNC_KEY, { ...cur, link: link.trim(), ...(link.trim() !== cur.link ? { last: '' } : {}) });
}

export async function syncStudio(fetchImpl: typeof fetch = fetch): Promise<{ got: number; n: number; sent: number; news: number }> {
  const st = getSync();
  const p = parseLink(st.link);
  if (!p) throw new Error('Paste the pairing link from Studio first.');
  const call = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    let r: Response;
    try {
      r = await fetchImpl(`${p.base}/phone/api/upsc/${path}`, { ...init, headers: { 'x-tmb-key': p.key, ...(init.headers as Record<string, string>) } });
    } catch {
      throw new Error(/^https:/.test(p.base) ? 'Studio is not reachable. Is the computer on, with Phone review switched on?' : 'Studio is not reachable. Is the computer on the same Wi-Fi, with Phone review switched on?');
    }
    const j = (await r.json().catch(() => ({}))) as T & { error?: string };
    if (!r.ok) throw new Error(j.error || `Studio answered ${r.status}`);
    return j;
  };
  try {
    const out = load<Edit[]>(OUTBOX_KEY, []);
    if (out.length) {
      await call('overrides', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ edits: out }) });
      save(OUTBOX_KEY, []);
    }
    const m = await call<{ contract: string; packs: { sourceId: string; rev?: number; updatedAt: string }[]; deleted: { sourceId: string }[]; lessons?: { anchorId: string; rev: number; updatedAt: string }[]; enrichments?: { anchorId: string; rev: number; updatedAt: string }[]; trees?: { topicId: string; rev: number; updatedAt: string }[] }>('manifest' + sinceParam(st.last));
    if (+String(m.contract).split('.')[0] !== PACK_MAJOR) throw new Error(`Studio sends pack format ${m.contract}; this app reads ${PACK_MAJOR}.x. Update the app first.`);
    const packs: Record<string, Pack> = { ...getPacks() };
    const fresh = new Set<string>();
    let got = 0;
    let last = st.last;
    for (const e of m.packs) {
      if (!isNewer(packs[e.sourceId] as Pack & { updatedAt?: string }, e)) continue;
      const pk = await call<Pack>('packs/' + encodeURIComponent(e.sourceId));
      const bad = checkPack(pk);
      if (bad) throw new Error(`Pack ${e.sourceId}: ${bad}`);
      applyPack(packs[e.sourceId], pk); // kept cards follow Studio's edits; dropped ones you never reviewed leave
      packs[e.sourceId] = pk;
      fresh.add(e.sourceId);
      got++;
      if (e.updatedAt > last) last = e.updatedAt;
    }
    for (const d of m.deleted ?? [])
      if (packs[d.sourceId]) {
        delete packs[d.sourceId];
        dropPack(d.sourceId);
      }
    if (!st.last) for (const k of Object.keys(packs)) if (k.startsWith('sample-') && !fresh.has(k)) delete packs[k];
    save('tmb-packs', packs);
    // Lesson packs (contract 1.2.0+): one Learn lesson per theme, written from your material.
    const lessons: Record<string, LessonPack> = { ...getLessonPacks() };
    for (const e of m.lessons ?? []) {
      if (!isNewer(lessons[e.anchorId], e)) continue;
      const l = await call<LessonPack>('lessons/' + encodeURIComponent(e.anchorId));
      const bad = checkLesson(l);
      if (bad) throw new Error(`Lesson ${e.anchorId}: ${bad}`);
      lessons[e.anchorId] = l;
      got++;
      if (e.updatedAt > last) last = e.updatedAt;
    }
    save(LESSONS_KEY, lessons);
    // The teacher's layer (contract 1.6.0+): web-checked points on top of your material, one per theme.
    const enrich: Record<string, EnrichPack> = { ...getEnrich() };
    for (const e of m.enrichments ?? []) {
      if (!isNewer(enrich[e.anchorId], e)) continue;
      const x = await call<EnrichPack>('enrich/' + encodeURIComponent(e.anchorId));
      const bad = checkEnrich(x);
      if (bad) throw new Error(`Teacher's layer ${e.anchorId}: ${bad}`);
      enrich[e.anchorId] = x;
      got++;
      if (e.updatedAt > last) last = e.updatedAt;
    }
    save(ENRICH_KEY, enrich);
    // Master topic trees (contract 1.8.0+): every source on a topic merged into one tree. Older Studios send none.
    const trees: Record<string, TopicTree> = { ...getTrees() };
    let treesIn = 0;
    for (const e of m.trees ?? []) {
      if (typeof e?.topicId !== 'string' || !isNewer(trees[e.topicId], e)) continue;
      const t = readTopicTree(await call<unknown>('trees/' + encodeURIComponent(e.topicId)));
      if (!t) continue; // a tree this app can't read: skip it, keep syncing the rest
      trees[t.topicId] = t;
      treesIn++;
      if (e.updatedAt > last) last = e.updatedAt;
    }
    if (treesIn) save(TREES_KEY, trees);
    got += treesIn;
    // News notes: Indian Express articles captured in Chrome (contract 1.3.0+) and, since 1.4.0, notes Studio made from
    // the YouTube channels and websites you follow (kind, moments; same call). An older Studio, or
    // its capture module switched off, answers 404: nothing to do.
    let news = 0;
    let newsAt = st.newsAt;
    const nr = await fetchImpl(`${p.base}/phone/api/upsc/news${sinceParam(st.newsAt)}`, { headers: { 'x-tmb-key': p.key } }).catch(() => null);
    if (nr?.ok) {
      const j = (await nr.json()) as { notes: StudioNewsNote[]; deleted: { id: string }[]; at: string };
      for (const note of j.notes ?? []) if (importStudioNote(note)) news++;
      for (const d of j.deleted ?? []) dropStudioNote(d.id);
      repairLectureNames();
      newsAt = j.at || newsAt;
      got += news;
    }
    const n = Object.keys(packs).length;
    save(SYNC_KEY, { ...st, last: last || new Date(0).toISOString(), at: Date.now(), packs: n, err: '', newsAt, news: (st.news ?? 0) + news });
    return { got, n, sent: out.length, news };
  } catch (e) {
    save(SYNC_KEY, { ...getSync(), err: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** Quiet sync when the app opens or comes back, at most every 10 minutes, once a link is set. Errors stay in tmb-sync. */
export async function autoStudio(now = Date.now(), fetchImpl: typeof fetch = fetch) {
  const st = getSync();
  if (!parseLink(st.link) || now - st.at < 10 * 60_000) return null;
  return syncStudio(fetchImpl).catch(() => null);
}
