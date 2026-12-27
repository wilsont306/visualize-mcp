// Teaches each lesson through the real server, then films the real lesson page as numbered frames for the reels.
//   node capture.mjs                    everything
//   node capture.mjs heart algorithm    only these: algorithm, kickflip, tries, counted, notes, exam, or a picture in PICTURES
// The page's own clock is held and moved on by 1/30 s a frame, so a 3D picture is filmed smoothly on a slow machine too.
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';

const { chromium } = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright');
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const OUT = here('./build/shots/');
await mkdir(OUT, { recursive: true });

const client = new Client({ name: 'reels', version: '0.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [here('../../src/server.js')], env: getDefaultEnvironment() }));
const example = async (file) => JSON.parse(await readFile(here(file), 'utf8'));
async function teach(file, { tool = 'teach', change = (x) => x } = {}) {
  const ex = change(await example(file));
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  if (saved.isError) throw new Error(saved.content[0].text);
  const taught = await client.callTool({ name: tool, arguments: { research: saved.structuredContent.research, ...(tool === 'exam' ? ex.exam : { lesson: ex.lesson }) } });
  if (taught.isError) throw new Error(taught.content[0].text);
  const m = JSON.stringify(taught).match(/(\/[^"\\\s]*(?:lesson|test|exam)-[\w-]+\.html)/);
  if (!m) throw new Error('no lesson file: ' + JSON.stringify(taught.content).slice(0, 400));
  return m[1];
}
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(file, how, dots = 2) {
  const page = await browser.newPage({ viewport: { width: 460, height: 900 }, deviceScaleFactor: dots });
  page.setDefaultTimeout(12000);
  await page.goto(pathToFileURL(await teach(file, how)).href);
  await page.waitForTimeout(1200);
  return page;
}
const now = (p) => p.locator('.step[data-state="now"]');
const shot = (p, name) => p.screenshot({ path: `${OUT}${name}.png` });

// A shot of the open card from its top edge down to the bottom of the given part of it.
async function crop(page, to, name) {
  const card = await now(page).boundingBox();
  const end = await now(page).locator(to).first().boundingBox();
  await page.screenshot({ path: `${OUT}${name}.png`, clip: { x: card.x, y: card.y, width: card.width, height: end.y + end.height - card.y + 10 } });
}
const primary = (p) => now(p).locator('[data-primary]').first();
const pad = (n) => String(n).padStart(3, '0');

async function algorithm() {
  const p = await open('../../docs/examples/quicksort.json');
  await p.setViewportSize({ width: 460, height: 1400 }); // tall enough that the page never scrolls
  for (let i = 0; i < 2; i++) { await primary(p).click(); await p.waitForTimeout(400); }
  await p.addStyleTag({ content: '*{transition:none!important;animation:none!important} .algo-key{visibility:hidden;height:26px;overflow:hidden;margin:0!important} .algo-note{margin-top:30px!important}' });
  for (let i = 0; i <= 37; i++) {
    await crop(p, '.algo-note', `algo-${pad(i)}`);
    if (i < 37) await now(p).getByRole('button', { name: 'Next move' }).click();
  }
}
async function kickflip() {
  const p = await open('./kickflip.json');
  for (let i = 0; i < 2; i++) { await primary(p).click(); await p.waitForTimeout(400); }
  await p.addStyleTag({ content: '.rig-key,.rig-acts{display:none!important}' });
  const scrub = now(p).locator('input[type=range]');
  for (let i = 0; i <= 60; i++) {
    await scrub.evaluate((x, f) => { x.value = String(Number(x.min || 0) + (Number(x.max) - Number(x.min || 0)) * f); x.dispatchEvent(new Event('input', { bubbles: true })); }, i / 60);
    await p.waitForTimeout(40);
    await crop(p, '.rig-scrub', `rig-${pad(i)}`);
  }
  await go(p, 'check'); await p.waitForTimeout(700);
  await crop(p, 'label.opt >> nth=-1', 'quiz-0');
  await now(p).getByText('Down, hard').click(); await p.mouse.move(0, 0); await p.waitForTimeout(400);
  await crop(p, 'label.opt >> nth=-1', 'quiz-1');
  await primary(p).click(); await p.waitForTimeout(700);
  await crop(p, '[data-primary]', 'quiz-2');
  await p.close();
}
// The two clips of a kickflip (clip.html), as someone would film them: one frame a file, then a video whose every frame can be sought.
const CLIPS = here('./build/clips/');
async function clips() {
  const server = await serve(); await mkdir(CLIPS, { recursive: true });
  await Promise.all(['pro', 'stiff'].map(async (who) => {
    const p = await browser.newPage({ viewport: { width: 600, height: 800 } }); p.on('pageerror', (e) => console.error(e.message));
    await p.goto(`${server.base}clip.html?try=${who}`); await p.waitForFunction(() => window.ready); await rm(`${CLIPS}${who}`, { recursive: true, force: true }); await mkdir(`${CLIPS}${who}`);
    for (let f = 0; f < 75; f++) { await p.evaluate((t) => window.seek(t), f / 30); await p.screenshot({ path: `${CLIPS}${who}/${pad(f)}.jpg`, type: 'jpeg', quality: 95 }); }
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '30', '-i', `${CLIPS}${who}/%03d.jpg`, '-c:v', 'libvpx', '-g', '1', '-b:v', '6M', '-pix_fmt', 'yuv420p', `${CLIPS}${who}.webm`]); await p.close();
  }));
  server.close();
}
// The step where one films a try: the try as it is filmed, both clips in the page, and what the page makes of them. The
// tracker is the page's own (MediaPipe), from build/tracker instead of its CDN; its lines and its figures are not touched.
const TRACKER = here('./build/tracker/');
async function tries() {
  await clips(); const p = await browser.newPage({ viewport: { width: 460, height: 1500 }, deviceScaleFactor: 3 }); p.setDefaultTimeout(15000);
  const local = (file, type) => async (r) => r.fulfill({ contentType: type, headers: { 'access-control-allow-origin': '*' }, body: await readFile(TRACKER + file) });
  await p.route(/tasks-vision.*vision_bundle/, local('vision_bundle.mjs', 'text/javascript')); await p.route(/pose_landmarker_lite/, local('pose_landmarker_lite.task', 'application/octet-stream'));
  await p.route(/tasks-vision.*\/wasm\//, (r) => { const f = new URL(r.request().url()).pathname.split('/').at(-1); return local(`wasm/${f}`, f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')(r); });
  await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { const c = (window.camera = Object.assign(document.createElement('canvas'), { width: 600, height: 800 })); c.getContext('2d').fillRect(0, 0, 600, 800); return c.captureStream(30); }; });
  await p.goto(pathToFileURL(await teach('./kickflip.json')).href); await p.waitForTimeout(1200); await go(p, 'try'); await p.waitForTimeout(700);
  const film = async (n) => p.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); window.camera.getContext('2d').drawImage(i, 0, 0); document.querySelectorAll('video').forEach((v) => { v.controls = false; }); await new Promise((r) => setTimeout(r, 90)); }, `data:image/jpeg;base64,${(await readFile(`${CLIPS}stiff/${pad(n)}.jpg`)).toString('base64')}`);
  await crop(p, '.foot', 'try-ask'); await primary(p).click(); await p.waitForTimeout(500);
  for (let f = 0; f < 48; f += 2) { await film(f); await crop(p, '.foot', `try-film-${pad(f / 2)}`); }
  await primary(p).click(); await p.waitForTimeout(900);
  const load = async (name, who) => { const [chooser] = await Promise.all([p.waitForEvent('filechooser'), now(p).getByRole('button', { name }).click()]); await chooser.setFiles(`${CLIPS}${who}.webm`); await p.waitForTimeout(900); };
  await load('Load my clip', 'stiff'); await now(p).getByText('Compare with a pro clip').click(); await load('Load the pro clip', 'pro');
  await p.setViewportSize({ width: 460, height: 2600 }); await p.waitForTimeout(500);
  await now(p).getByRole('button', { name: 'Track and compare' }).click(); await now(p).locator('.similarity').waitFor({ timeout: 60000 }); await p.waitForTimeout(500);
  console.log((await now(p).locator('.report').innerText()).slice(0, 900));
  await now(p).locator('.report').screenshot({ path: `${OUT}try-report.png` }); await now(p).screenshot({ path: `${OUT}try-all.png` });
  // Both clips at the same moment, with the tracker's lines over them: only the picture, not the bars beside it.
  const at = await now(p).evaluate((card) => [...card.querySelectorAll('.clip-stage')].map((s) => { const r = s.getBoundingClientRect(), w = r.height * 0.75; return { x: r.x + (r.width - w) / 2, y: r.y, width: w, height: r.height }; }));
  for (let f = 0; f < 75; f++) {
    await now(p).evaluate((card, t) => Promise.all([...card.querySelectorAll('video')].map((v) => new Promise((ok) => { v.controls = false; if (Math.abs(v.currentTime - t) < 1e-4) return ok(); v.addEventListener('seeked', () => requestAnimationFrame(ok), { once: true }); v.currentTime = t; }))), f / 30 + 0.001);
    for (const [n, who] of [[0, 'you'], [1, 'pro']]) await p.screenshot({ path: `${OUT}try-lines-${who}-${pad(f)}.jpg`, type: 'jpeg', quality: 93, clip: at[n] });
  }
  await p.close();
}
// "Try it": how many of ten tries worked, against a target.
async function counted() {
  const p = await open('./kickflip.json', {}, 3); await go(p, 'how'); await p.waitForTimeout(600); await p.setViewportSize({ width: 460, height: 1400 });
  for (let i = 0; i < 4; i++) { await primary(p).click(); await p.waitForTimeout(700); }
  await p.waitForTimeout(3500); await now(p).locator('input:not([type=range]):not([type=radio]):not([type=checkbox])').first().fill('1'); await p.mouse.move(0, 0); await crop(p, '.foot', 'tries-0');
  await primary(p).click(); await p.waitForTimeout(900); await crop(p, '.foot', 'tries-1');
  await p.close();
}
// Opens a step by its id, as a press on its mark at the top does.
const go = (p, id) => p.locator(`[data-step="${id}"]`).first().evaluate((x) => x.click());
// The lesson on someone's own notes: the question their notes get wrong, answered as the notes say, then right.
async function notes() {
  const p = await open('../../docs/examples/photosynthesis-notes.json', {}, 3);
  await crop(p, '.foot', 'notes-0');
  await go(p, 'mark'); await p.waitForTimeout(600);
  await now(p).locator('label.opt').nth(0).click(); await p.mouse.move(0, 0); await p.waitForTimeout(400);
  await crop(p, 'label.opt >> nth=-1', 'notes-1');
  await primary(p).click(); await p.waitForTimeout(700); await p.mouse.move(0, 0);
  await p.setViewportSize({ width: 460, height: 1300 }); await p.waitForTimeout(400);
  await crop(p, '.foot', 'notes-2');
  await primary(p).click(); await p.waitForTimeout(400); await now(p).locator('label.opt').nth(1).click(); await p.waitForTimeout(300);
  await primary(p).click(); await p.waitForTimeout(700); await p.mouse.move(0, 0);
  await crop(p, '.foot', 'notes-3'); await p.close();
}
// The test on the same notes: most answered right, one wrong and some skipped, then handed in.
async function exam() {
  const test = await example('../../docs/examples/photosynthesis-test.json');
  const p = await open('../../docs/examples/photosynthesis-notes.json', { tool: 'exam', change: (ex) => ({ ...ex, exam: test }) }, 3);
  await crop(p, '.foot', 'exam-0'); await primary(p).click(); await p.waitForTimeout(500);
  for (const [n, q] of test.questions.entries()) {
    const card = now(p);
    if (q.kind === 'choice') await card.locator('label.opt').filter({ hasText: q.options[n === 2 ? (q.answer + 1) % q.options.length : q.answer] }).first().click();
    else if (q.kind === 'number' || q.kind === 'text') await card.locator('input:not([type=checkbox]):not([type=radio])').first().fill(String(q.answer ?? q.accept[0]));
    await p.mouse.move(0, 0); await p.waitForTimeout(250);
    if (n < 3) await crop(p, '.foot', `exam-${n + 1}`);
    await primary(p).click(); await p.waitForTimeout(350);
  }
  for (let i = 0; i < 3; i++) { await p.setViewportSize({ width: 460, height: 1500 }); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}exam-end-${i}.png` }); if (i < 2) { await primary(p).click().catch(() => {}); await p.waitForTimeout(800); } }
  await p.close();
}
// A textbook picture: its page, how it turns into 3D, and the stages named here, each from one rest to the next.
// Files: <picture>-<part>-<frame>.jpg, with part 0 the change to 3D and then the stages.
const PICTURES = { heart: 5, volcano: 6, 'car-engine': 6, lungs: 3, geyser: 2, eye: 3 };
async function picture(id) {
  const pic = await example(`../../src/pictures/${id}.json`);
  const p = await open('../../docs/examples/quicksort.json', { change: (ex) => ({ ...ex, lesson: { ...ex.lesson, blocks: [{ id: 'pic', type: 'scene', title: 'See inside', picture: id }, ex.lesson.blocks.find((b) => b.type === 'note')] } }) }, 3);
  await primary(p).click(); await p.waitForTimeout(1500);
  const scene = now(p).locator('.scene');
  await p.addStyleTag({ content: '*{caret-color:transparent!important} :focus{outline:none!important}' });
  await crop(p, '.foot', `${id}-ask-0`);
  await now(p).locator('label.opt').nth(pic.guess.answer).click(); await p.mouse.move(0, 0); await p.waitForTimeout(500);
  await crop(p, '.foot', `${id}-ask-1`);
  await p.clock.install(); await p.clock.pauseAt(Date.now() + 60000);
  const rest = () => scene.evaluate((s) => s.dataset.moving === undefined && s.dataset.turning === undefined && s.dataset.stepping === undefined);
  for (let part = 0; part <= Math.min(PICTURES[id], pic.stages.length); part++) {
    await scene.screenshot({ path: `${OUT}${id}-${part}-000.jpg`, type: 'jpeg', quality: 93 });
    await primary(p).click(); await p.mouse.move(0, 0);
    for (let f = 1, still = 0; f < 90 && still < 4; f++) {
      await p.clock.runFor(33); still = (await rest()) ? still + 1 : 0;
      await scene.screenshot({ path: `${OUT}${id}-${part}-${pad(f)}.jpg`, type: 'jpeg', quality: 93 });
    }
    if (part === 0) await p.clock.runFor(1500);
  }
  await p.close();
}
const JOBS = { algorithm, kickflip, tries, counted, notes, exam, ...Object.fromEntries(Object.keys(PICTURES).map((id) => [id, () => picture(id)])) };
const jobs = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(JOBS);
const FILES = { algorithm: /^algo-/, tries: /^try-/, counted: /^tries-/, kickflip: /^(rig|quiz)/ };
for (const f of await readdir(OUT)) if (jobs.some((j) => (FILES[j] ?? new RegExp(`^${j}-`)).test(f))) await rm(OUT + f);
try { await Promise.all(jobs.map((j) => JOBS[j]())); } finally { await browser.close(); await client.close(); }
