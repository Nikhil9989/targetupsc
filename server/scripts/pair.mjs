#!/usr/bin/env node
/**
 * Prints a QR code that sets up the phone app: scan it with the phone camera and the app opens
 * Settings → Claude with this PC's address and app key filled in.
 *
 *   node scripts/pair.mjs https://my-pc.tailnet-name.ts.net
 *
 * Reads APP_KEY from server/.env. The key appears only in the QR on this screen.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import QRCode from 'qrcode';

const here = dirname(fileURLToPath(import.meta.url));
const url = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https:\/\/[^/]+$/.test(url)) {
  console.error('Usage: node scripts/pair.mjs https://<this-pc>.<tailnet>.ts.net');
  process.exit(1);
}
const env = readFileSync(join(here, '..', '.env'), 'utf8');
const key = /^APP_KEY=(.+)$/m.exec(env)?.[1]?.trim();
if (!key) {
  console.error('No APP_KEY in server/.env. Run pc/setup.ps1 first.');
  process.exit(1);
}
const link = `targetupsc://pair?u=${encodeURIComponent(url)}&k=${encodeURIComponent(key)}`;
console.log(await QRCode.toString(link, { type: 'terminal', small: true, errorCorrectionLevel: 'L' }));
console.log('Scan this with the phone camera. It opens the app and connects it to this PC.');
console.log(`Address: ${url}`);
