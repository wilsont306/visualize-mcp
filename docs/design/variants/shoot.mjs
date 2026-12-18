// Screenshots of a design mockup: mockup-640.webp, mockup-1000.webp and mockup-640-dark.webp.
// Usage, from the repo root: node docs/design/variants/shoot.mjs docs/design/variants/editorial
// Needs Playwright (global or local) and ImageMagick (`convert`) or `cwebp` for the WebP step.
import { createRequire } from 'node:module';
import { execFileSync, execSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
function playwright() {
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}

function toWebp(png, webp) {
  try { execFileSync('cwebp', ['-quiet', '-q', '82', png, '-o', webp]); return; } catch {}
  execFileSync('convert', [png, '-quality', '82', '-define', 'webp:method=6', webp]);
}

const dir = resolve(process.argv[2] ?? '.');
const url = pathToFileURL(join(dir, 'mockup.html')).href;
const tmp = await mkdtemp(join(tmpdir(), 'design-shots-'));
const { chromium } = playwright();
const browser = await chromium.launch();
const shots = [['mockup-640', 640, 'light'], ['mockup-1000', 1000, 'light'], ['mockup-640-dark', 640, 'dark']];
for (const [name, w, t] of shots) {
  const page = await browser.newPage({ viewport: { width: w + 60, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.goto(`${url}?w=${w}&t=${t}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const png = join(tmp, `${name}.png`);
  await page.screenshot({ path: png, fullPage: true });
  toWebp(png, join(dir, `${name}.webp`));
  console.log(`${name}.webp`);
  await page.close();
}
await browser.close();
await rm(tmp, { recursive: true, force: true });
