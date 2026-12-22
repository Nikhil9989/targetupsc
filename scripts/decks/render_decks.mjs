// Prints each deck page to PDF once its slides are laid out: node render_decks.mjs in.html=out.pdf ...
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
for (const pair of process.argv.slice(2)) {
  const [src, out] = pair.split('=');
  await page.goto(pathToFileURL(src).href);
  await page.waitForFunction(() => window.DECK_READY === true, null, { timeout: 60000 });
  const n = await page.evaluate(() => document.querySelectorAll('.slide').length);
  await page.pdf({ path: out, width: '1600px', height: '900px', printBackground: true, preferCSSPageSize: true });
  const warn = await page.evaluate(() => window.DECK_WARN || []);
  console.log(`${out}: ${n} slides` + (warn.length ? `, text cut off on slide ${warn.join(', ')}` : ''));
}
await browser.close();
