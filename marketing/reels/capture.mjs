// Teaches each lesson through the real server, then films the real lesson page as numbered frames for the reels.
//   node capture.mjs                    everything
//   node capture.mjs use-heart tries    only these: use-<id>, a whole lesson being used (USE), tries or counted (the skateboard
//                                       clips), or a picture by itself (PICTURES)
// The page's own clock is held and moved on by 1/30 s a frame, so a 3D picture is filmed smoothly on a slow machine too.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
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

// A shot of the open card from its top edge down to the bottom of the given part of it.
async function crop(page, to, name) {
  const card = await now(page).boundingBox();
  const end = await now(page).locator(to).first().boundingBox();
  await page.screenshot({ path: `${OUT}${name}.png`, clip: { x: card.x, y: card.y, width: card.width, height: end.y + end.height - card.y + 10 } });
}
const primary = (p) => now(p).locator('[data-primary]').first();
const pad = (n) => String(n).padStart(3, '0');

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
// A textbook picture: its page, how it turns into 3D, and the stages named here, each from one rest to the next.
// Files: <picture>-<part>-<frame>.jpg, with part 0 the change to 3D and then the stages.
const PICTURES = { heart: 5 };
async function picture(id) {
  const pic = await example(`../../src/pictures/${id}.json`);
  const p = await open('../../docs/examples/quicksort.json', { change: (ex) => ({ ...ex, lesson: { ...ex.lesson, blocks: [{ id: 'pic', type: 'scene', title: 'See inside', picture: id }, ex.lesson.blocks.find((b) => b.type === 'note')] } }) }, 3);
  await primary(p).click(); await p.waitForTimeout(1500);
  const scene = now(p).locator('.scene');
  await p.addStyleTag({ content: '*{caret-color:transparent!important} :focus{outline:none!important}' });
  await now(p).locator('label.opt').nth(pic.guess.answer).click(); await p.mouse.move(0, 0); await p.waitForTimeout(500);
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
// The same picture as wide as the video, for a scene of its own: the page in a wide window with large text, so that the parts
// have their names beside them. Nothing is behind it: no squared paper and no shadow, so that it can stand on any stage. In both
// looks of the page: big-<picture> and big-<picture>-dark. Files: big-<picture>-NNN.png and .json, with the frame each stage begins at.
const BIG = { volcano: [3, 2.65, 1500], heart: [4, 1.7, 1080], 'car-engine': [6, 1.7, 1080], 'earthquake-fault': [4, 1.7, 1080], lock: [2, 1.7, 1080], 'animal-cell': [6, 1.7, 1080], speaker: [2, 1.7, 1080], leaf: [6, 1.7, 1080], eye: [5, 1.7, 1080], ear: [6, 1.7, 1080], battery: [6, 1.7, 1080], lungs: [5, 1.7, 1080] }; // how many stages, how large the text, how wide
async function big(id, dark) {
  const as = dark ? `${id}-dark` : id;
  const [stages, text, wide] = BIG[id], pic = await example(`../../src/pictures/${id}.json`);
  const p = await open('../../docs/examples/quicksort.json', { change: (ex) => ({ ...ex, lesson: { ...ex.lesson, blocks: [{ id: 'pic', type: 'scene', title: 'See inside', picture: id }, ex.lesson.blocks.find((b) => b.type === 'note')] } }) }, 1);
  await p.evaluate((dark) => {
    if (dark) document.documentElement.dataset.theme = 'dark';
    const put = CanvasRenderingContext2D.prototype.putImageData, [r, g, b] = dark ? [0, 0, 0] : [28, 47, 92]; // its shadow: LOOKS in src/scene/look.js
    CanvasRenderingContext2D.prototype.putImageData = function (img, ...rest) { const d = img.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 255 && d[i] === r && d[i + 1] === g && d[i + 2] === b) d[i + 3] = 0; return put.call(this, img, ...rest); };
  }, dark);
  await p.setViewportSize({ width: wide, height: 2200 });
  await p.addStyleTag({ content: `:root{--kf:${text}!important} .scene{position:fixed!important;left:0;top:0;width:${wide}px!important;max-width:none!important;max-height:${wide * 0.93}px!important;border:0!important;border-radius:0!important;margin:0!important;z-index:99} .scene-sides,.scene-ground{display:none!important} html,body,.scene{background:none!important} .scene{box-shadow:none!important} .shot body{visibility:hidden} .shot .scene{visibility:visible} *{caret-color:transparent!important} :focus{outline:none!important}` });
  await primary(p).evaluate((x) => x.click()); await p.waitForTimeout(1500); const scene = now(p).locator('.scene');
  await now(p).locator('label.opt').nth(pic.guess.answer).evaluate((x) => x.click()); await p.waitForTimeout(700);
  await p.clock.install(); await p.clock.pauseAt(Date.now() + 60000);
  const film = { frames: [], acts: {} }; let last = null, n = -1;
  const sharp = async () => { for (let i = 0; i < 400 && !(await scene.evaluate((s) => s.dataset.sharp !== undefined && s.dataset.stepping === undefined && s.dataset.turning === undefined)); i++) { await p.clock.runFor(33); await new Promise((ok) => setTimeout(ok, 30)); } await p.clock.runFor(300); };
  const roll = async (frames, until) => { for (let f = 0; f < frames; f++) { await p.clock.runFor(33); await shot(true); const b = await scene.screenshot({ omitBackground: true }); await shot(false); if (!last?.equals(b)) { n++; last = b; await writeFile(`${OUT}big-${as}-${pad(n)}.png`, b); } film.frames.push(n); if (until && f > 3 && (await until())) break; } };
  const shot = (on) => p.evaluate((on) => document.documentElement.classList.toggle('shot', on), on); // only the picture is left on the page
  const rest = () => scene.evaluate((s) => s.dataset.moving === undefined && s.dataset.turning === undefined && s.dataset.stepping === undefined);
  await sharp(); film.acts.page = 0; await roll(3);
  // The page takes two quick presses in one place for one (src/page/presses.js), so each is in another place.
  for (let i = 0; i <= stages; i++) { film.acts[i ? `s${i}` : 'turn'] = film.frames.length; await primary(p).evaluate((x, i) => x.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 100 + 100 * i, clientY: 100 })), i); await roll(80, rest); await sharp(); await roll(2); }
  film.acts.end = film.frames.length; await writeFile(`${OUT}big-${as}.json`, JSON.stringify(film)); console.log('big', as, film.frames.length, 'frames', JSON.stringify(film.acts), JSON.stringify(await scene.boundingBox())); await p.close();
}
// Quicksort's bars in the same way, cut out and as wide as the video: three frames for each of its moves. The bars keep the
// page's light colours, which stand out on the dark stage; what stands beside them is pale there.
async function run() {
  const as = 'quicksort-dark', p = await open('../../docs/examples/quicksort.json', {}, 1);
  await p.setViewportSize({ width: 1080, height: 1500 }); await go(p, 'run'); await p.waitForTimeout(900);
  await p.addStyleTag({ content: ':root{--kf:2.5!important} .bars{position:fixed!important;left:40px;top:150px;width:1000px;height:600px!important;margin:0!important;gap:12px!important;z-index:99} .bars .bar{border-width:3px!important;transition:none!important} .bars{border-color:#cfd3dd!important} .bars .i,.bars .ptr,.bars .bar.out .v{color:#cfd3dd!important} .bars .bar.out{border-color:#6b7080!important} html,body{background:none!important} .shot body{visibility:hidden} .shot .bars{visibility:visible} *{caret-color:transparent!important} :focus{outline:none!important}' });
  await p.mouse.move(0, 0); await p.waitForTimeout(500); const film = { frames: [], acts: { page: 0 } }; let n = -1;
  const shot = async (frames) => { await p.evaluate(() => document.documentElement.classList.add('shot')); await p.screenshot({ path: `${OUT}big-${as}-${pad(++n)}.png`, omitBackground: true, clip: { x: 0, y: 40, width: 1080, height: 860 } }); await p.evaluate(() => document.documentElement.classList.remove('shot')); for (let i = 0; i < frames; i++) film.frames.push(n); };
  await shot(3); const move = now(p).getByRole('button', { name: 'Next move' }); film.acts.s1 = film.frames.length;
  while ((await move.count()) && (await move.isEnabled())) { await move.evaluate((x) => x.click()); await p.waitForTimeout(40); await shot(3); if (n > 60) throw new Error('the run does not end'); }
  film.acts.s2 = film.frames.length; await shot(6); film.acts.end = film.frames.length; await writeFile(`${OUT}big-${as}.json`, JSON.stringify(film)); console.log('big', as, n + 1, 'pictures', JSON.stringify(film.acts), await now(p).locator('.count').innerText()); await p.close();
}
// A lesson's idea in its few sentences, sharp enough to fill the video, and where its title and each sentence stand on it.
const IDEAS = {
  volcano: ['./lessons.json', (x) => x.volcano],
  merge: ['../../docs/examples/quicksort.json', (x) => ({ ...x, lesson: { ...x.lesson, blocks: [{ ...x.lesson.blocks[0], title: 'Two sorted piles make one', text: 'Take two sorted piles. Compare the two top cards. Take the smaller one. Repeat until both are gone.' }, ...x.lesson.blocks.slice(1)] } })],
  quicksort: ['../../docs/examples/quicksort.json', (x) => ({ ...x, lesson: { ...x.lesson, blocks: [{ ...x.lesson.blocks[0], title: 'Line up a class by height', text: 'Line up a class by height. Pick the last child. Everyone shorter goes left, everyone taller goes right. Then do the same with each side.' }, ...x.lesson.blocks.slice(1)] } })],
};
async function idea(id) {
  const [file, change] = IDEAS[id], p = await open(file, { change }, 3); await p.setViewportSize({ width: 380, height: 900 });
  await primary(p).click(); await p.waitForTimeout(900); await p.mouse.move(0, 0);
  const lines = await now(p).evaluate((step) => {
    const box = step.getBoundingClientRect(), walk = document.createTreeWalker(step, NodeFilter.SHOW_TEXT), out = [];
    for (let x; (x = walk.nextNode()); ) for (const m of x.data.matchAll(/[^.!?]+[.!?]/g)) { if (m[0].trim().split(' ').length < 4) continue; const r = document.createRange(); r.setStart(x, m.index); r.setEnd(x, m.index + m[0].length); out.push({ text: m[0].trim(), boxes: [...r.getClientRects()].filter((q) => q.width > 2).map((q) => [q.x - box.x, q.y - box.y, q.width, q.height]) }); }
    const head = document.createRange(); head.selectNodeContents(step.querySelector('h2')); const q = head.getBoundingClientRect();
    return { width: box.width, title: [q.x - box.x, q.y - box.y, q.width, q.height], sentences: out };
  });
  const card = await now(p).boundingBox(), last = lines.sentences.at(-1).boxes.at(-1);
  await p.screenshot({ path: `${OUT}idea-${id}.png`, clip: { x: card.x, y: card.y, width: card.width, height: last[1] + last[3] + 13 } });
  await writeFile(`${OUT}idea-${id}.json`, JSON.stringify(lines)); console.log('idea', id, JSON.stringify(lines).slice(0, 900)); await p.close();
}
// A lesson used as someone would use it, the whole page at the size of a phone. Each take is cut into acts. Saved are the
// pictures that differ (use-<id>-NNN.jpg) and use-<id>.json: for each frame its picture, and where the taps and the eye go.
const SIZE = { width: 400, height: 800 };
async function used(id, source, play) {
  const file = source.file ?? './lessons.json', change = source.change ?? ((x) => x[id]), { research } = change(await example(file));
  const p = await open(file, { tool: source.tool, change }, 2.2); await p.setViewportSize(SIZE); await p.addStyleTag({ content: '*{caret-color:transparent!important} :focus{outline:none!important}' }); await p.mouse.move(0, 0);
  await p.clock.install(); await p.clock.pauseAt(Date.now() + 60000); await p.clock.runFor(800);
  const film = { size: SIZE, topic: research.topic, sources: research.sources.map((x) => [x.title, x.url ? new URL(x.url).hostname.replace(/^www\./, '') : 'your notes']), frames: [], taps: [], looks: [], acts: {} }; let last = null, n = -1;
  const T = {
    p, now: () => now(p),
    async roll(frames, until) { for (let f = 0; f < frames; f++) { await p.clock.runFor(33); const b = await p.screenshot({ type: 'jpeg', quality: 90 }); if (!last?.equals(b)) { n++; last = b; await writeFile(`${OUT}use-${id}-${pad(n)}.jpg`, b); } film.frames.push(n); if (until && f > 2 && (await until())) break; } },
    act(name) { film.acts[name] = film.frames.length; },
    async tap(what, wait = 7) { const at = async () => { const b = await what.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }; const [x, y] = await at(); film.taps.push([film.frames.length + wait - 2, Math.round(x), Math.round(y)]); await T.roll(wait); await what.click(); await p.mouse.move(0, 0); },
    // The eye goes to the middle of this part of the page (or to a height).
    async look(what) { const b = typeof what === 'number' ? { y: what, height: 0 } : await what.boundingBox(); film.looks.push([film.frames.length, Math.round(b.y + b.height / 2)]); },
    next: () => primary(p), go: (step) => go(p, step),
  };
  await play(T); film.acts.end = film.frames.length; await writeFile(`${OUT}use-${id}.json`, JSON.stringify(film)); console.log(id, film.frames.length, 'frames,', n + 1, 'pictures', JSON.stringify(film.acts)); await p.close();
}
// The opening card, a guess that is wrong, the page turned into 3D, and why.
const inside = (stages) => async (T) => {
  const scene = T.now().locator('.scene'), rest = () => scene.evaluate((s) => s.dataset.moving === undefined && s.dataset.turning === undefined && s.dataset.stepping === undefined);
  // While it moves the page draws the picture roughly, and sharply, with its words, once it stands: wait for that, as one does.
  const settle = async (frames) => { for (let i = 0; i < 160 && !(await scene.evaluate((s) => s.dataset.sharp !== undefined && s.dataset.stepping === undefined)); i++) { await T.p.clock.runFor(33); await new Promise((ok) => setTimeout(ok, 40)); } await T.p.clock.runFor(200); await T.roll(frames); };
  T.act('open'); await T.look(0); await T.roll(16); await T.look(T.next()); await T.roll(4); await T.tap(T.next()); await T.look(0); await T.roll(8);
  T.act('idea'); await T.roll(16); await T.tap(T.next()); await T.roll(3);
  T.act('ask'); await T.look(0); await T.roll(26); T.act('pick'); const wrong = T.now().locator('label.opt').nth(0); await T.look(T.now().locator('label.opt').nth(1)); await T.roll(6); await T.tap(wrong); await T.roll(6); await T.tap(T.next());
  T.act('turn'); await T.look(scene); await T.roll(70, rest); await settle(12);
  let told = false; // some pictures give the reason only a stage or two later
  for (let i = 0; i < stages; i++) {
    T.act(i ? `stage${i + 1}` : 'wrong'); await T.look(i ? scene : T.next()); await T.tap(T.next()); await T.roll(1); await T.look(scene); await T.roll(80, rest); await settle(14); if (told) continue;
    await T.p.clock.runFor(600); const why = T.now().getByText('Why:').first(); if (!(await why.isVisible())) continue;
    told = true; T.act('why'); await T.look(why); await T.roll(34);
  }
};
const quiz = (step, wrong) => async (T) => { await T.go(step); await T.p.clock.runFor(900); T.act('quiz'); await T.look(0); await T.roll(16); await T.tap(T.now().locator('label.opt').nth(wrong)); await T.roll(5); await T.tap(T.next()); await T.roll(3); T.act('told'); await T.look(T.next()); await T.roll(26); };
const USE = {
  heart: [{}, async (T) => { await inside(2)(T); await quiz('check', 0)(T); }], volcano: [{}, inside(3)], engine: [{}, inside(4)],
  quicksort: [{ file: '../../docs/examples/quicksort.json', change: (x) => x }, async (T) => {
    T.act('open'); await T.look(0); await T.roll(16); await T.look(T.next()); await T.roll(4); await T.tap(T.next()); await T.look(0); await T.roll(4); T.act('idea'); await T.roll(16); await T.tap(T.next()); await T.roll(3);
    T.act('run'); await T.look(0); await T.roll(10); const move = T.now().getByRole('button', { name: 'Next move' }); await T.tap(move, 4); for (let i = 0; i < 36; i++) { await T.roll(2); await move.click(); } await T.p.mouse.move(0, 0); await T.roll(12); await quiz('check', 1)(T); }],
  notes: [{ file: '../../docs/examples/photosynthesis-notes.json', change: (x) => x }, async (T) => { T.act('open'); await T.look(0); await T.roll(16); await T.look(T.next()); await T.roll(4); await T.tap(T.next()); await T.look(0); await T.roll(8); await quiz('mark', 0)(T); }],
  kickflip: [{ file: './kickflip.json', change: (x) => x }, async (T) => {
    T.act('open'); await T.look(0); await T.roll(16); await T.look(T.next()); await T.roll(4); await T.tap(T.next()); await T.look(0); await T.roll(4); await T.go('move'); await T.p.clock.runFor(900);
    T.act('move'); await T.look(0); const scrub = T.now().locator('input[type=range]'); for (let i = 0; i <= 50; i++) { await scrub.evaluate((x, f) => { x.value = String(Number(x.min || 0) + (Number(x.max) - Number(x.min || 0)) * f); x.dispatchEvent(new Event('input', { bubbles: true })); }, i / 50); await T.roll(1); }
    await T.go('how'); await T.p.clock.runFor(900); T.act('how'); await T.look(0); await T.roll(8); for (let i = 0; i < 3; i++) { await T.look(T.next()); await T.tap(T.next()); await T.roll(6); } await T.roll(16); await quiz('check', 0)(T); }],
  exam: [{ file: '../../docs/examples/photosynthesis-notes.json', tool: 'exam', change: (ex) => ({ ...ex, exam: TEST }) }, async (T) => {
    T.act('open'); await T.look(0); await T.roll(14); await T.look(T.next()); await T.tap(T.next()); await T.look(0); T.act('test');
    for (const [n, q] of TEST.questions.entries()) { const some = n < 3 ? 1 : 0; if (some) { await T.look(0); await T.roll(6); } const right = q.kind === 'choice' && T.now().locator('label.opt').filter({ hasText: q.options[n === 2 ? (q.answer + 1) % q.options.length : q.answer] }).first();
      if (right) await (some ? T.tap(right, 5) : right.click()); else if (q.kind === 'number' || q.kind === 'text') await T.now().locator('input:not([type=checkbox]):not([type=radio])').first().fill(String(q.answer ?? q.accept[0])); await T.p.mouse.move(0, 0); if (some) await T.roll(5); await T.next().click(); await T.p.clock.runFor(500); }
    T.act('hand'); await T.roll(10); await T.look(T.next()); await T.tap(T.next()); await T.p.clock.runFor(900); T.act('results'); await T.look(0); await T.roll(20); await T.look(600); await T.roll(30); }],
};
const TEST = await example('../../docs/examples/photosynthesis-test.json');
const JOBS = { tries, counted, ...Object.fromEntries(Object.keys(PICTURES).map((id) => [id, () => picture(id)])), ...Object.fromEntries(Object.keys(IDEAS).map((id) => [`idea-${id}`, () => idea(id)])), 'big-quicksort-dark': run, ...Object.fromEntries(Object.keys(BIG).flatMap((id) => [[`big-${id}`, () => big(id)], [`big-${id}-dark`, () => big(id, true)]])), ...Object.fromEntries(Object.entries(USE).map(([id, how]) => [`use-${id}`, () => used(id, ...how)])) };
const jobs = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(JOBS);
const FILES = { tries: /^try-/, counted: /^tries-/ };
for (const f of await readdir(OUT)) if (jobs.some((j) => (FILES[j] ?? new RegExp(`^${j}(-\\d+)*\\.`)).test(f))) await rm(OUT + f);
try { await Promise.all(jobs.map((j) => JOBS[j]())); } finally { await browser.close(); await client.close(); }
