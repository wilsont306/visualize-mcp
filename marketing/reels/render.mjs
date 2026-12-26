// Draws a reel frame by frame in headless Chromium and joins the frames with its sound.
//   node render.mjs killed              the whole reel, to build/killed.mp4
//   node render.mjs cast                the students side by side, to build/cast.jpg
//   node render.mjs killed --at 0,1.5   single frames, to build/still-killed-*.jpg
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url)), build = fileURLToPath(new URL('./build/', import.meta.url));
const fonts = process.env.REEL_FONTS ?? join(build, 'fonts');
const [name, flag, list] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  try { const b = await readFile(p.startsWith('/fonts/') ? join(fonts, p.slice(7)) : join(root, p)); r.setHeader('content-type', TYPES[extname(p)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const cast = name === 'cast';
const url = `http://127.0.0.1:${server.address().port}/marketing/reels/${cast ? 'cast.html' : `stage.html?reel=${name}`}`;
const { frames, fps } = cast ? {} : JSON.parse(await readFile(join(build, `${name}.json`), 'utf8'));
const dir = join(build, `frames-${name}`);
async function worker(todo, file) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: cast ? { width: 1920, height: 1240 } : { width: 1080, height: 1920 } });
  page.on('pageerror', (e) => console.error('page:', e.message)); page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  await page.goto(url); await page.waitForFunction(() => window.ready, null, { timeout: 20000 });
  for (let f; (f = todo.shift()) !== undefined;) { await page.evaluate((n) => window.seek(n), f); await page.screenshot({ path: file(f), type: 'jpeg', quality: 94 }); }
  await browser.close();
}
const started = Date.now();
if (cast) await worker([0], () => join(build, 'cast.jpg'));
else if (flag === '--at') await worker(list.split(',').map((s) => Math.round(s * fps)), (f) => join(build, `still-${name}-${String(f).padStart(5, '0')}.jpg`));
else {
  await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
  const todo = Array.from({ length: frames }, (_, i) => i);
  await Promise.all(Array.from({ length: Number(process.env.WORKERS ?? 4) }, () => worker(todo, (f) => join(dir, `${String(f).padStart(5, '0')}.jpg`))));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(fps), '-i', join(dir, '%05d.jpg'), '-i', join(build, `${name}.wav`), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-shortest', '-movflags', '+faststart', join(build, `${name}.mp4`)]);
  await rm(dir, { recursive: true, force: true });
}
console.log(`${name}: ${((Date.now() - started) / 1000).toFixed(0)} s`);
server.close();
