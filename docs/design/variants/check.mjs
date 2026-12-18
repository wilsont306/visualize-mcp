// Checks a design mockup against the rules every option shares.
// Usage, from the repo root: node docs/design/variants/check.mjs docs/design/variants/editorial [more dirs]
// For each of 640 and 1000 px, light and dark, it checks:
//   - the eight frames are there, labelled "1 ·", "2a ·", "2b ·", "2c ·", "3 ·", "4 ·", "5 ·", "6 ·";
//   - each frame has exactly one primary action ([data-primary] or .btn.primary);
//   - nothing in a frame is wider than the frame;
//   - the page makes no network requests and logs no errors;
//   - the colour tokens meet WCAG contrast (text 4.5:1, borders and focus 3:1).
// Exits 1 if anything fails.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { statSync } from 'node:fs';

const require = createRequire(import.meta.url);
function playwright() {
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}

const FRAMES = ['1', '2a', '2b', '2c', '3', '4', '5', '6'];
// [foreground, background, minimum ratio]
const PAIRS = [
  ['--ink', '--bg', 4.5], ['--ink', '--surface', 4.5], ['--ink', '--sunk', 4.5],
  ['--ink-2', '--bg', 4.5], ['--ink-2', '--surface', 4.5], ['--ink-2', '--sunk', 4.5],
  ['--ink-3', '--bg', 4.5], ['--ink-3', '--surface', 4.5],
  ['--accent-ink', '--accent', 4.5], ['--accent', '--surface', 4.5], ['--accent', '--bg', 4.5],
  ['--right', '--right-soft', 4.5], ['--notyet', '--notyet-soft', 4.5], ['--info', '--info-soft', 4.5],
  ['--line-strong', '--surface', 3], ['--focus', '--bg', 3], ['--focus', '--surface', 3],
];

const { chromium } = playwright();
const browser = await chromium.launch();
let failed = false;
const fail = (msg) => { failed = true; console.log(`  FAIL ${msg}`); };

for (const arg of process.argv.slice(2)) {
  const dir = resolve(arg);
  const file = join(dir, 'mockup.html');
  console.log(`\n${arg}  (${Math.round(statSync(file).size / 1024)} KB)`);
  for (const [w, t] of [[640, 'light'], [1000, 'light'], [640, 'dark'], [1000, 'dark']]) {
    const page = await browser.newPage({ viewport: { width: w + 60, height: 900 } });
    const problems = [];
    page.on('request', (r) => { if (!/^(file|data|blob|about):/.test(r.url())) problems.push(`network request: ${r.url().slice(0, 100)}`); });
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text().slice(0, 160)}`); });
    page.on('pageerror', (e) => problems.push(`page error: ${e.message.slice(0, 160)}`));
    await page.goto(`${pathToFileURL(file).href}?w=${w}&t=${t}`);
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(({ FRAMES, PAIRS }) => {
      const out = { frames: [], contrast: [], missing: [] };
      const sections = [...document.querySelectorAll('section[aria-label]')];
      out.labels = sections.map((s) => s.getAttribute('aria-label').split(' ·')[0].trim());
      for (const s of sections) {
        const f = s.querySelector('.frame') ?? s;
        const prim = f.querySelectorAll('[data-primary], .btn.primary').length;
        const fr = f.getBoundingClientRect();
        let widest = 0;
        for (const el of f.querySelectorAll('*')) {
          if (el.closest('[data-scroll], pre, .code, table, .scroll') && el !== el.closest('[data-scroll], pre, .code, table, .scroll')) continue;
          const b = el.getBoundingClientRect();
          if (b.width && b.right - fr.right > widest) widest = b.right - fr.right;
        }
        out.frames.push({ label: s.getAttribute('aria-label').split(' ·')[0].trim(), prim, frameW: Math.round(fr.width), over: Math.round(widest), scroll: f.scrollWidth - f.clientWidth });
      }
      // Resolve every token through a canvas so any CSS colour syntax works.
      const probe = document.querySelector('.frame') ?? document.body;
      const cs = getComputedStyle(probe);
      const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      const rgb = (name) => {
        const v = cs.getPropertyValue(name).trim();
        if (!v) return null;
        ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = v; ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return { r, g, b, a, v };
      };
      const lum = ({ r, g, b }) => [r, g, b].map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
      for (const [fg, bg, min] of PAIRS) {
        const a = rgb(fg), b = rgb(bg);
        if (!a || !b) { out.missing.push(!a ? fg : bg); continue; }
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        out.contrast.push({ fg, bg, min, ratio: +((hi + 0.05) / (lo + 0.05)).toFixed(2), alpha: a.a < 255 || b.a < 255 });
      }
      return out;
    }, { FRAMES, PAIRS });
    await page.close();

    const tag = `${w} ${t}`;
    const errs = [];
    if (r.labels.join() !== FRAMES.join()) errs.push(`frames are [${r.labels.join(', ')}], expected [${FRAMES.join(', ')}]`);
    for (const f of r.frames) {
      if (f.prim !== 1) errs.push(`frame ${f.label}: ${f.prim} primary actions, expected 1`);
      if (f.over > 1 || f.scroll > 1) errs.push(`frame ${f.label}: content ${Math.max(f.over, f.scroll)}px wider than the ${f.frameW}px frame`);
    }
    for (const m of new Set(r.missing)) errs.push(`token ${m} is not defined`);
    for (const c of r.contrast) {
      if (c.ratio < c.min) errs.push(`contrast ${c.fg} on ${c.bg} is ${c.ratio}:1, needs ${c.min}:1`);
      if (c.alpha) errs.push(`${c.fg} or ${c.bg} is translucent; use solid colours for tokens`);
    }
    errs.push(...new Set(problems));
    if (errs.length) { console.log(` ${tag}:`); errs.forEach(fail); }
    else console.log(` ${tag}: ok (lowest text contrast ${Math.min(...r.contrast.filter((c) => c.min === 4.5).map((c) => c.ratio))}:1)`);
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
