// Films the merge sort of the website's first screen and the lesson's finer 3D models out of their own modules, cut out: no
// squared paper under them. Each film is build/shots/big-<id>-dark-NNN.png and .json, as capture.mjs saves the others.
//   node film.mjs                 all of them
//   node film.mjs merge heart     only these
//   node film.mjs --sheets        only the small sheets, out of films that are there
//   node film.mjs merge --at 0,0.5,1   single moments, to build/film-<id>-<n>.png
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const { chromium } = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright');
const here = (p) => fileURLToPath(new URL(p, import.meta.url)), OUT = here('./build/shots/'); await mkdir(OUT, { recursive: true });
const FILMS = { merge: [200, 1080, 1180] }, MODEL = [96, 900, 820]; // how many pictures, how wide and how high
const IDS = JSON.parse(`[${(await readFile(here('../../src/page/solid/unpack.js'), 'utf8')).match(/MODELS = \[([^\]]+)\]/)[1].replaceAll("'", '"')}]`);
// Every second picture of a model, small, all on one sheet: for the wall that shows many of them at once.
const sheet = (id) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${OUT}big-${id}-dark-%03d.png`, '-frames:v', '1', '-vf', "select='lt(n,96)*not(mod(n,2))',scale=300:-2:flags=area,tile=8x6:color=black@0", '-pix_fmt', 'rgba', `${OUT}wall-${id}.png`]);
const args = process.argv.slice(2), i = args.indexOf('--at'), at = i < 0 ? null : args.splice(i, 2)[1].split(',').map(Number), todo = args.length ? args : ['merge', ...IDS];
if (args[0] === '--sheets') { for (const id of IDS) sheet(id); process.exit(); }
const server = await serve();
// The website's studio draws on white paper; here it draws on nothing.
const change = (text, from, to) => { if (!text.includes(from)) throw new Error(`site/hero/studio.js no longer has: ${from}`); return text.replace(from, to); };
const bare = [['new T.WebGLRenderer({ ', 'new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true, '], ['set(new T.Mesh(new T.ShapeGeometry([shape(here, hole), ...frame])', 'void (new T.Mesh(new T.ShapeGeometry([shape(here, hole), ...frame])'],
  ['material(SHEET, GROUND)), {}).renderOrder = 2', 'material(SHEET, GROUND)))'], ['setClearColor(0xfbfcfe, 1)', 'setClearColor(0x000000, 0)'], ['gl_FragColor = vec4(look(p, all), 1.); return;', 'gl_FragColor = texture2D(drawn, at); return;']];
async function film(id) {
  const [many, w, h] = FILMS[id] ?? MODEL, browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
  page.on('pageerror', (e) => console.error(id, e.message)); await page.route('**/site/hero/studio.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: bare.reduce((text, [from, to]) => change(text, from, to), await readFile(here('../../site/hero/studio.js'), 'utf8')) }));
  await page.goto(`${server.base}film.html?id=${id}&w=${w}&h=${h}`); await page.waitForFunction(() => window.ready, null, { timeout: 25000 });
  const list = at ?? Array.from({ length: many }, (_, n) => n / (many - 1));
  for (const [n, k] of list.entries()) await writeFile(at ? here(`./build/film-${id}-${n}.png`) : `${OUT}big-${id}-dark-${String(n).padStart(3, '0')}.png`, Buffer.from(await page.evaluate((k) => window.shot(k), k), 'base64'));
  await browser.close(); if (!at) { await writeFile(`${OUT}big-${id}-dark.json`, JSON.stringify({ names: 0, frames: list.map((_, n) => n), acts: { s1: 0, end: many } })); if (!FILMS[id]) sheet(id); } console.log(id, list.length);
}
await Promise.all([0, 1, 2].map(async () => { for (let id; (id = todo.shift()); ) await film(id); })); server.close();
