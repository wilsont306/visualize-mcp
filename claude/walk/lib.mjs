// Opens a lesson file at 1000x800 as a student would, and helps to walk through it with pictures.
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { join } from 'node:path';
const need = createRequire('/home/user/visualize-mcp/package.json');
function pw() { try { return need('playwright'); } catch { const g = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(); return createRequire(join(g, 'noop.js'))('playwright'); } }
export const { chromium } = pw();
export const ROOT = '/tmp/claude-0/s/187930985799/scratchpad/whole/claude';
const cache = join(ROOT, 'data/photos'); mkdirSync(cache, { recursive: true });
export function photo(url) { const f = join(cache, createHash('sha1').update(url).digest('hex')); if (!existsSync(f)) execFileSync('curl', ['-sS', '-L', '--max-time', '40', '-A', 'learn-review/1.0', '-o', f, url]); return readFileSync(f); }
export async function open(file, { width = 1000, height = 800, dark = false, motion = 'reduce', scale = 1 } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: motion, deviceScaleFactor: scale });
  ctx.setDefaultTimeout(6000); const page = await ctx.newPage(); const seen = { errors: [], requests: [] };
  page.on('pageerror', (e) => seen.errors.push('pageerror ' + e)); page.on('console', (m) => { if (m.type() === 'error') seen.errors.push('console ' + m.text()); });
  await page.route(/^https?:\/\//, async (route) => { const u = route.request().url(); seen.requests.push(u); if (/wikimedia\.org/.test(u)) { try { const b = photo(u); return route.fulfill({ body: b, contentType: /\.png/i.test(u) ? 'image/png' : 'image/jpeg' }); } catch (e) { seen.errors.push('photo ' + e.message.slice(0, 100)); return route.abort(); } } return route.abort(); });
  await page.goto(file.startsWith('/') ? 'file://' + file : file); await page.waitForTimeout(500);
  return { browser, page, seen };
}
export const text = (page, sel = 'body') => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => e.innerText).join('\n---\n'), sel);
export async function shot(page, dir, name) { mkdirSync(join(ROOT, 'shots', dir), { recursive: true }); const p = join(ROOT, 'shots', dir, name + '.png'); await page.screenshot({ path: p }); return p; }
