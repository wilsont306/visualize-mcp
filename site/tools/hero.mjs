// Checks what the pictures of the first screen have in common, in a real browser: node site/tools/hero.mjs [cell sort …]      without names: all of them that are drawn
// What one can do with them, and all the rest of the page, is checked by check.mjs.
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { chromium, serve, SITE } from './serve.mjs';

const COMPUTER = { sizes: ['720x700', '1440x900', '1280x720', '1024x768', '820x1180'] }, PHONE = { sizes: ['390x844', '320x640', '360x740', '480x800'], isMobile: true, hasTouch: true };   // the first two of each also up close, and beside their still pictures: once with little room across, once with little up and down
const HEAVY = 90e3;                     // no still picture may have more bytes than this
const PIECES = 60, TRIANGLES = 520e3;   // nor may more than this be drawn for one picture on the screen
const LIKE = 9;                         // no still picture is further from the live one than this, in steps of colour from 0 to 255; one of an older drawing is

const drawn = await readdir(join(SITE, 'hero/scenes')), [, list] = (await readFile(join(SITE, 'hero/hero.js'), 'utf8')).match(/const SCENES = \{(.+?)\}/);
const pictures = [...list.matchAll(/(\w+): '(\w+)'/g)].map(([, subject, name]) => ({ subject, name })).filter(({ name }) => drawn.includes(`${name}-parts.js`) && (process.argv.length < 3 || process.argv.includes(name)));

// Two browsers: one draws in 3D, without a graphics card and so slowly; the other has no 3D, and is quick.
const site = await serve(), solid = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), flat = await chromium.launch({ args: ['--disable-3d-apis'] });
after(async () => { await Promise.all([solid.close(), flat.close()]); site.close(); });

/* ---- In the page ---- */
// Counts what the graphics card keeps, how often a frame is asked for, and what is drawn: in all, and the most for one picture, from the one before it on the screen to that. Time goes `speed` times as fast; and what is only about where things stand is quicker while the card is `blind`.
function watch() {
  const it = (window.it = { cards: 0, keeps: {}, drawings: 0, asked: 0, now: [0, 0], most: [0, 0], speed: 15, blind: false }), get = HTMLCanvasElement.prototype.getContext, frame = requestAnimationFrame.bind(window); let clock = 0, last = 0;
  window.requestAnimationFrame = (then) => ++it.asked && frame((t) => { clock += (t - last) * it.speed; last = t; then(clock); });
  HTMLCanvasElement.prototype.getContext = function (kind, ...use) {
    const gl = get.call(this, kind, ...use); if (!gl || !kind.startsWith('webgl')) return gl; it.cards++;
    for (const what of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Program']) {
      const all = new Set(), make = gl[`create${what}`], drop = gl[`delete${what}`]; it.keeps[what] = 0;
      gl[`create${what}`] = () => { const one = make.call(gl); all.add(one); it.keeps[what] = all.size; return one; }; gl[`delete${what}`] = (one) => { all.delete(one); it.keeps[what] = all.size; drop.call(gl, one); };
    }
    const bind = gl.bindFramebuffer; let to = null; gl.bindFramebuffer = (where, what) => { if (where !== gl.READ_FRAMEBUFFER) to = what; bind.call(gl, where, what); };   // null is the screen
    for (const [how, n, many] of [['drawElements', 1], ['drawElementsInstanced', 1, 4], ['drawArrays', 2], ['drawArraysInstanced', 2, 3]]) {
      const draw = gl[how]; gl[how] = (...all) => { const { now, most } = it; it.drawings++; now[0]++; now[1] += all[n] / 3 * (all[many] ?? 1); if (!to) Object.assign(it, { now: [0, 0], most: most.map((v, i) => Math.max(v, now[i])) }); if (!it.blind) draw.apply(gl, all); };
    }
    return gl;
  };
}
// Names that lie on each other or on something else in the box, and what sticks out of it. From far that is the line, and the band at the foot that its handle can go along.
function clashes() {
  const frame = document.querySelector('.hero-frame:not([hidden])'); for (const one of frame.getAnimations({ subtree: true })) one.finish();   // what comes or goes has done so
  const at = frame.getBoundingClientRect(), W = at.width, H = at.height, found = [], all = (what) => [...frame.querySelectorAll(what)].filter((e) => e.checkVisibility({ visibilityProperty: true }));
  const place = (e, x = 0, y = 0) => { const b = e.getBoundingClientRect(); return [b.left - at.left + x, b.top - at.top + y, b.right - at.left - x, b.bottom - at.top - y]; }, on = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .5;
  const names = all('.name').map((e) => [`“${e.textContent}”`, place(e, 4, 2)]), others = [['the way back', '.about button'], ['what is said about it', '.about div'], ['the button of the story', '.tell']].flatMap(([what, where]) => all(where).map((e) => [what, place(e)])), [line] = all('.seam');
  for (const [what, [left, top, right, bottom]] of [...names, ...others]) if (left < 0 || top < 0 || right > W || bottom > H) found.push(`${what} leaves the box`);
  if (line && !line.matches('.near > *')) { const [left, , right] = place(line.querySelector('i')), foot = Math.min(...[...line.children].map((e) => place(e)[1])), x = (left + right) / 2; others.push(['the line', [x - 1, 0, x + 1, H]], ['the foot', [0, foot, W, H]]); }
  frame.querySelectorAll('.marks g:not(.off) circle').forEach((dot, i) => { const [x, y] = ['cx', 'cy'].map((v) => +dot.getAttribute(v)); if (x < 0 || y < 0 || x > W || y > H) found.push(`the line of ${names[i][0]} leads out of the box`); });
  names.forEach(([what, a], i) => { for (const [other, b] of [...names.slice(i + 1), ...others]) if (on(a, b)) found.push(`${what} on ${other}`); }); return found;
}
// The same up at whatever one can click on, named or not: at a place every twelve pixels, across and down. For a reader who wants no movement, since he is up there at once.
function everywhere(stage) {
  const canvas = stage.querySelector('canvas'), { left, top, width, height } = stage.getBoundingClientRect(), up = new Set(), found = new Set();
  for (let y = 6; y < height; y += 12) for (let x = 6; x < width; x += 12) {
    canvas.dispatchEvent(new MouseEvent('click', { clientX: left + x, clientY: top + y, bubbles: true })); if (!stage.classList.contains('near')) continue;
    const part = stage.querySelector('.about b').textContent; up.add(part); for (const one of window.clashes()) found.add(`${one}, up at ${part}`); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  }
  return { up: [...up], found: [...found] };
}

/* ---- From outside ---- */
const box = (size) => { const [width, height] = size.split('x').map(Number); return { width, height }; };
const frames = (page, n) => page.evaluate((n) => new Promise((done) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next(); }), n), clear = async (page, when) => assert.deepEqual(await page.evaluate(() => window.clashes()), [], when);
const ready = (page, subject) => page.waitForFunction((it) => document.documentElement.dataset.ready === it, subject), pick = (page, subject) => page.locator(`.subjects [data-subject=${subject}]`).click();
// The live drawing fills its box, and has just as many dots as the screen has there: else its lines are blurred.
const crisp = async (page) => {
  const { dots, screen, over } = await page.locator('canvas').evaluate((canvas) => { const [a, b] = [canvas, canvas.parentElement].map((e) => e.getBoundingClientRect()); return { dots: [canvas.width, canvas.height], screen: [a.width, a.height].map((v) => Math.round(v * devicePixelRatio * 10) / 10), over: [a.width - b.width, a.height - b.height] }; });
  assert.deepEqual(dots, screen, 'the drawing has other dots than the screen'); assert.ok(over.every((v) => v > -.1 && v < 1), `the drawing is ${over} pixels larger than its box`);
};
// How far apart two pictures are, in steps of colour from 0 to 255; and in which quarters one would lie better on the other if it were moved by more than a pixel, and by how much.
async function apart(...shots) {
  const desk = await flat.newPage(), found = await desk.evaluate(async (shots) => {
    const [a, b] = await Promise.all(shots.map(async (shot) => { const image = new Image(); image.src = `data:image/png;base64,${shot}`; await image.decode(); const { width, height } = image, c = new OffscreenCanvas(width, height).getContext('2d'); c.filter = 'blur(1px)'; c.drawImage(image, 0, 0); return c.getImageData(0, 0, width, height); }));
    const FAR = 3, ways = Array.from({ length: (2 * FAR + 1) ** 2 }, (_, i) => [i % (2 * FAR + 1) - FAR, Math.floor(i / (2 * FAR + 1)) - FAR]), moved = []; let sum = 0;
    for (const [side, x0, x1] of [['left', 4, a.width >> 1], ['right', a.width >> 1, a.width - 4]]) for (const [edge, y0, y1] of [['upper', 4, a.height >> 1], ['lower', a.height >> 1, a.height - 4]]) {
      const by = ([x, y]) => { let s = 0; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) s += Math.abs(a.data[(j * a.width + i) * 4] - b.data[((j + y) * a.width + i + x) * 4]); return s / (y1 - y0) / (x1 - x0); };
      const here = by([0, 0]), all = ways.map((way) => [by(way), way]).sort(([p], [q]) => p - q); sum += here / 4; const [best, way] = all[0]; if (here > 1.15 * best && Math.max(...way.map(Math.abs)) > 1) moved.push(`${edge} ${side} by ${way}`);   // one step can come from whole pixels alone
    }
    return { by: sum, moved };
  }, shots.map((shot) => shot.toString('base64'))); await desk.close(); return found;
}

function check(name, { three = true, sizes: [size], ...options }, run) {
  test(name, async () => {
    const context = await (three ? solid : flat).newContext({ viewport: box(size), ...options }), page = await context.newPage(), trouble = []; context.setDefaultTimeout(three ? 40000 : 5000); await context.addInitScript({ content: `(${watch})(); window.clashes = ${clashes};` });
    page.on('pageerror', (error) => trouble.push(error.message)); page.on('response', (response) => { if (response.status() >= 400) trouble.push(`${response.status()} for ${response.url()}`); });
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type()) && !(three ? /GPU stall/ : /WebGL/).test(message.text())) trouble.push(message.text()); });
    let failed; try { await page.goto(site.address); await run(page); } catch (error) { failed = error; }
    await context.close(); assert.deepEqual(trouble, []); if (failed) throw failed;   // the trouble first, since it is often why the rest failed
  });
}

for (const { subject, name } of pictures) for (const [where, use] of [['on a computer', COMPUTER], ['on a phone', PHONE]]) check(`${name} ${where}`, use, async (page) => {
  const stage = page.locator(`[data-of=${subject}] .hero-stage`), far = stage.locator('.name'), there = () => stage.locator('.name:not([hidden])').allTextContents(); await pick(page, subject); await ready(page, subject);
  // It has come where its still picture stood, and lies on that.
  const show = (what) => stage.evaluate((stage, what) => { for (const e of stage.children) e.style.visibility = what === 'all' || (what === 'live' && e.localName === 'canvas') ? '' : 'hidden'; }, what), line = stage.locator('.seam-range'), to = (at) => line.evaluate((range, at) => { range.value = at; range.dispatchEvent(new Event('input')); }, at);
  await frames(page, 14); const rest = await line.inputValue(); assert.ok(rest > 10 && rest < 90, `the line has come to rest at ${rest}`);
  for (const size of use.sizes.slice(0, 2)) {
    await page.setViewportSize(box(size)); await to(100); await frames(page, 5); await crisp(page); const shots = []; for (const what of ['live', 'still']) { await show(what); await frames(page, 2); shots.push(await page.locator('.hero-card').screenshot()); } await show('all');
    const { by, moved } = await apart(...shots); assert.deepEqual(moved, [], `${size}: the still picture does not lie on the live one`); assert.ok(by < LIKE, `${size}: the still picture is another one (${by.toFixed(1)}), make it again with still.mjs`);
  }
  await to(rest); await page.evaluate(() => { window.it.blind = true; }); const names = await there();
  // Who points at the end of a name's line means that name.
  if (use === COMPUTER) for (const [i, one] of names.entries()) {
    const [x, y] = await stage.locator('.marks g:not(.off) circle').nth(i).evaluate((dot) => { const { left, top } = dot.ownerSVGElement.getBoundingClientRect(); return [left + +dot.getAttribute('cx'), top + +dot.getAttribute('cy')]; });
    await page.mouse.move(x + 4, y + 4); await frames(page, 3); assert.deepEqual(await stage.locator('.name.on').allTextContents(), [one], 'at the end of its line');
  }
  await page.mouse.move(2, 2);
  // Wherever one goes up to, names keep clear and lead to something in the box.
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(() => { window.it.blind = false; }); await to(0);
  for (const size of use.sizes.slice(0, 2)) { await page.setViewportSize(box(size)); await frames(page, 4); const { up, found } = await stage.evaluate(everywhere); assert.ok(up.length > 1, `one can go up to ${up}`); assert.deepEqual(found, [], size); }
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await to(rest); await frames(page, 3); await page.evaluate(() => { Object.assign(window.it, { blind: true, now: [0, 0], most: [0, 0] }); });   // from here on it is counted how much is drawn at a time
  // Names keep clear, whatever the size: from far, and up at each of the parts.
  for (const [i, size] of use.sizes.entries()) {
    await page.setViewportSize(box(size)); await frames(page, 4); await clear(page, size); if (i > 1) continue;
    for (const one of names) { await far.getByText(one, { exact: true }).first().evaluate((name) => name.click()); await frames(page, 7); await clear(page, `${size}, up at ${one}`); } await page.keyboard.press('Escape'); await frames(page, 7);
  }
  // And all through its story, from the button back to the whole picture.
  for (const size of use.sizes.slice(0, 2)) {
    await page.setViewportSize(box(size)); await frames(page, 4);
    const { said, found } = await stage.evaluate((stage) => new Promise((done) => {
      const said = [], found = new Set(); stage.querySelector('.tell button').click();
      requestAnimationFrame(function look() { const words = stage.querySelector('.tell p').textContent; if (!stage.classList.contains('telling')) return done({ said, found: [...found] }); if (words !== said.at(-1)) said.push(words); for (const one of window.clashes()) found.add(`${one}, while it says “${words}”`); requestAnimationFrame(look); });
    }));
    assert.ok(said.length > 1, `the story says ${said}`); assert.deepEqual(found, [], size); await frames(page, 7); await clear(page, `${size}, after the story`); assert.deepEqual(await there(), names);
  }
  // Nothing is drawn while nothing moves, no frame is even asked for, and never too much is drawn while something does move.
  await frames(page, 7); const count = () => page.evaluate(() => window.it), { drawings, asked, most: [pieces, triangles] } = await count(); await page.waitForTimeout(300); const later = await count(); assert.deepEqual([later.drawings, later.asked], [drawings, asked], 'it goes on while nothing moves'); assert.ok(pieces <= PIECES && triangles <= TRIANGLES, `${pieces} pieces and ${triangles} triangles are drawn at a time`);
});

check('only one picture lives at a time, and nothing of it stays behind', { sizes: ['1100x800'], deviceScaleFactor: 1.25 }, async (page) => {
  await page.evaluate(() => { window.it.blind = true; }); const [{ subject: first }] = pictures, was = {};
  const come = async (subject) => { await ready(page, subject); await frames(page, 3); const now = await page.evaluate(() => ({ ...window.it.keeps, cards: window.it.cards, canvases: document.querySelectorAll('canvas').length, stages: document.querySelectorAll('.hero-stage').length })); assert.deepEqual(now, was[subject] ??= now, subject); assert.deepEqual([now.cards, now.canvases, now.stages], [1, 1, 1]); };
  for (let round = 0; round < 2; round++) for (const { subject } of pictures) { await pick(page, subject); await come(subject); await crisp(page); }
  for (const { subject } of [...pictures, ...pictures]) await pick(page, subject); await pick(page, first); await come(first);   // without waiting for any of them
  for (const width of [600, 1100]) { await page.setViewportSize({ width, height: 800 }); await frames(page, 3); await ready(page, first); } await come(first);   // a window that gets small and large again
});

// The headline and the row of the subjects: how high they are, and what of them leaves the window.
const around = (page) => page.evaluate(() => {
  for (const one of document.querySelector('h1').getAnimations({ subtree: true })) one.finish();   // its new words have come
  const at = (e) => e.getBoundingClientRect(), all = (what) => [...document.querySelectorAll(what)], words = (e) => { const range = document.createRange(); range.selectNodeContents(e); return range; };
  return { high: [innerWidth, ...all('h1, .hero-card').map((e) => Math.round(at(e).height)), Math.round(at(document.querySelector('.hero-card')).top + scrollY)].join(' '), out: all('h1 .line, .subjects button').filter((e) => [e, words(e)].some((one) => at(one).left < 0 || at(one).right > innerWidth)).map((e) => e.textContent) };
});
for (const [where, use, end] of [['a computer', { sizes: ['1280x800', '1000x700'] }, ''], ['a phone', { ...PHONE, sizes: ['390x844', '360x740'] }, '-phone']]) check(`before a picture is there, and without 3D, one sees its still one with its names; on ${where}`, { three: false, ...use }, async (page) => {
  const fetched = [], highs = new Set(); page.on('request', (request) => { const [, file] = request.url().match(/\/hero\/([\w-]+\.webp)$/) ?? []; if (file && !fetched.includes(file)) fetched.push(file); }); await page.reload();
  const fits = async () => { for (const size of use.sizes) { await page.setViewportSize(box(size)); await frames(page, 3); const { high, out } = await around(page); highs.add(high); assert.deepEqual(out, [], size); } }; await fits();
  for (const { subject, name } of pictures) {
    const file = `${name}${end}.webp`, frame = page.locator(`[data-of=${subject}]`); await pick(page, subject); await page.waitForFunction((words) => document.querySelector('.asks').textContent === words, await page.locator(`.subjects [data-subject=${subject}]`).getAttribute('data-asks')); await frame.locator('.name').first().waitFor();
    const [loaded, said] = await frame.locator('.still').evaluate(async (still) => { const image = still.querySelector('img'), from = image.currentSrc.endsWith('-phone.webp') ? still.querySelector('source') : image; await image.decode(); return [[image.naturalWidth, image.naturalHeight], [from.getAttribute('width'), from.getAttribute('height')].map(Number)]; });
    assert.deepEqual(loaded, said, `the size of ${file} in index.html`); assert.ok((await stat(join(SITE, 'hero', file))).size <= HEAVY, `${file} is too heavy`); assert.equal(await page.locator('canvas').count(), 0); await fits(); await clear(page, name);
  }
  assert.deepEqual(fetched, [...new Set(['cell', ...pictures.map(({ name }) => name)])].map((name) => `${name}${end}.webp`), 'only the still picture of an open subject is fetched'); assert.equal(highs.size, use.sizes.length, `the headline or the box changes its height: ${[...highs].join('; ')}`);
});
