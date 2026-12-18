// Side-by-side images of the same frame in every design option, for docs/design/README.md.
// Usage, from the repo root: node docs/design/variants/compare.mjs
// Writes docs/design/compare-640.webp and docs/design/compare-1000.webp (frame 2b, "not yet", in light),
// and docs/design/compare-640-dark.webp (frame 3, the quiz, in dark). Needs Playwright and ImageMagick.
import { createRequire } from 'node:module';
import { execFileSync, execSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
function playwright() {
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}

const design = fileURLToPath(new URL('../', import.meta.url));
const options = [
  ['Calm focus', design],
  ['Quiet editorial', join(design, 'variants/editorial')],
  ['Living notebook', join(design, 'variants/notebook')],
  ['Playful path', join(design, 'variants/playful')],
  ['Developer studio', join(design, 'variants/studio')],
];
// [output, width, theme, frame, columns]
const sheets = [['compare-640', 640, 'light', '2b', 5], ['compare-1000', 1000, 'light', '2b', 3], ['compare-640-dark', 640, 'dark', '3', 5]];

const tmp = await mkdtemp(join(tmpdir(), 'design-compare-'));
const { chromium } = playwright();
const browser = await chromium.launch();
for (const [out, w, t, frame, cols] of sheets) {
  const tiles = [];
  for (const [name, dir] of options) {
    const page = await browser.newPage({ viewport: { width: w + 60, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await page.goto(`${pathToFileURL(join(dir, 'mockup.html')).href}?w=${w}&t=${t}`);
    await page.addStyleTag({ content: '[role="toolbar"], .tools { position: static !important; }' });
    await page.evaluate(() => document.fonts.ready);
    const file = join(tmp, `${out}-${tiles.length}.png`);
    await page.locator(`section[aria-label^="${frame} ·"] .frame`).screenshot({ path: file });
    tiles.push(['-label', name, file]);
    await page.close();
  }
  const bg = t === 'dark' ? '#202226' : '#FFFFFF', fg = t === 'dark' ? '#DDDDDD' : '#222222';
  execFileSync('montage', [...tiles.flat(), '-tile', `${cols}x`, '-geometry', '+24+20', '-gravity', 'North', '-pointsize', '22',
    '-background', bg, '-fill', fg, '-quality', '80', '-define', 'webp:method=6', join(design, `${out}.webp`)]);
  console.log(`${out}.webp`);
}
await browser.close();
await rm(tmp, { recursive: true, force: true });
