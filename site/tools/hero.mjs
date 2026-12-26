// Checks what the pictures of the first screen have in common, in a real browser: node site/tools/hero.mjs [cell sort …]      without names: all of them that are drawn
// What one can do with them, and all the rest of the page, is checked by check.mjs.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { print, set } from './book.mjs';
import { chromium, serve, SITE } from './serve.mjs';

const COMPUTER = { sizes: ['720x700', '1440x900', '1280x720', '1024x768', '820x1180'] }, PHONE = { sizes: ['390x844', '320x640', '360x740', '480x800'], isMobile: true, hasTouch: true };   // the first two of each also up close: once with little room across, once with little up and down
const NARROW = { ...PHONE, sizes: ['320x740', '344x740', '360x740', '375x740', '390x740'], deviceScaleFactor: 2 }, INK = 120;   // the phones on which all is closest together; and what is darker than this, of 255, is drawn in ink
const ACROSS = [320, 340, 360, 390, 430, 480, 600, 700, 701, 768, 860, 940, 1003, 1060, 1061, 1280, 1920], DOWN = [600, 720, 740, 800, 900, 1100];   // the windows that a page has to fit
const HEAVY = 40e3;                     // so many bytes at most is a page on its way to the reader
const PIECES = 64, TRIANGLES = 520e3;   // nor may more than this be drawn for one picture on the screen: the most comes for a moment on the way back from a story, when what was in it is not yet gone and the whole picture is already there
const SEEN = 5, TELLS = 5, SAME = .5;   // so many different pictures one sees at least between two steps of a story; so much of the picture, in hundredths, is another one at a step than at the one before, or its names are; and no more than so much when one comes back to it
const HIDES = 12;                       // and so many dots of ink at most a name hides of what a step shows
const PICTURES = 7, LEAP = .3;          // so many pictures one sees at least on the way to a part, however slow the computer is, and none of them leaves out more of it than this

const read = (file) => readFile(join(SITE, file), 'utf8'), drawn = await readdir(join(SITE, 'hero/book')), html = await read('index.html'), [, list] = (await read('hero/hero.js')).match(/const SCENES = \{(.+?)\}/);
const every = [...list.matchAll(/(\w+): '(\w+)'/g)].map(([, subject, name]) => ({ subject, name })), pictures = every.filter(({ name }) => drawn.includes(`${name}.js`) && (process.argv.length < 3 || process.argv.includes(name)));

// Two browsers: one draws in 3D, without a graphics card and so slowly; the other has no 3D, and is quick.
const site = await serve(), solid = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), flat = await chromium.launch({ args: ['--disable-3d-apis'] });
after(async () => { await Promise.all([solid.close(), flat.close()]); site.close(); });

/* ---- In the page ---- */
// Counts what the graphics card keeps, how often a frame is asked for, and what is drawn: in all, and the most in one frame until its picture is on the screen. Time goes `speed` times as fast, or by `step` milliseconds from one frame to the next, however long that has taken; `leap` goes on at once to where nothing moves any more; what is only about where things stand is quicker while the card is `blind`, and nothing it has drawn changes.
// `film`: a copy, half as large, of each picture that comes on the screen, as long as there is a list for them.
function watch() {
  const it = (window.it = { cards: 0, keeps: {}, drawings: 0, asked: 0, now: [0, 0], most: [0, 0], speed: 15, step: 0, blind: false, film: null }), get = HTMLCanvasElement.prototype.getContext, frame = requestAnimationFrame.bind(window), drop = cancelAnimationFrame.bind(window), waits = new Map(); let clock = 0, last = 0, small;
  const run = (id) => { const then = waits.get(id); waits.delete(id); it.now = [0, 0]; then?.(clock); const drew = it.now[0]; it.now = [0, 0]; if (!it.film || !drew) return; const all = document.querySelector('.hero-stage > canvas'), w = all.width >> 1, h = all.height >> 1; small ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }); Object.assign(small.canvas, { width: w, height: h }); small.drawImage(all, 0, 0, w, h); it.film.push(small.getImageData(0, 0, w, h).data); };
  window.requestAnimationFrame = (then) => { it.asked++; const id = frame((t) => { clock += it.step || (t - last) * it.speed; last = t; run(id); }); waits.set(id, then); return id; }; window.cancelAnimationFrame = (id) => { waits.delete(id); drop(id); };
  it.leap = () => { for (let i = 0; waits.size && i < 40; i++) { clock += 5000; for (const id of [...waits.keys()]) run(id); } };
  HTMLCanvasElement.prototype.getContext = function (kind, ...use) {
    const gl = get.call(this, kind, ...use); if (!gl || !kind.startsWith('webgl')) return gl; it.cards++;
    for (const what of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Program']) {
      const all = new Set(), make = gl[`create${what}`], drop = gl[`delete${what}`]; it.keeps[what] = 0;
      gl[`create${what}`] = () => { const one = make.call(gl); all.add(one); it.keeps[what] = all.size; return one; }; gl[`delete${what}`] = (one) => { all.delete(one); it.keeps[what] = all.size; drop.call(gl, one); };
    }
    const bind = gl.bindFramebuffer; let to = null; gl.bindFramebuffer = (where, what) => { if (where !== gl.READ_FRAMEBUFFER) to = what; bind.call(gl, where, what); };   // null is the screen
    const wipe = gl.clear; gl.clear = (what) => { if (!it.blind) wipe.call(gl, what); };
    for (const [how, n, many] of [['drawElements', 1], ['drawElementsInstanced', 1, 4], ['drawArrays', 2], ['drawArraysInstanced', 2, 3]]) {
      const draw = gl[how]; gl[how] = (...all) => { const { now, most } = it; it.drawings++; now[0]++; now[1] += all[n] / 3 * (all[many] ?? 1); if (!to) it.most = most.map((v, i) => Math.max(v, now[i])); if (!it.blind) draw.apply(gl, all); };
    }
    return gl;
  };
}
// Words that lie on each other or on something else in the box, and what sticks out of it. The names stay clear of the line, too, and of the band at the foot that its handle can go along; of the page's words counts what the line has left of them. A part has its letter or its name, never both, and a story its button or what is said in it.
function clashes() {
  const frame = document.querySelector('.hero-frame:not([hidden])'), book = frame.querySelector('.book'), stage = frame.querySelector('.hero-stage'); for (const one of frame.getAnimations({ subtree: true })) one.finish();   // what comes or goes has done so
  const at = frame.getBoundingClientRect(), W = at.width, H = at.height, found = [], shows = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }), all = (what) => [...frame.querySelectorAll(what)].filter((e) => shows(e) && e.getBoundingClientRect().width), words = (e) => { const range = document.createRange(); range.selectNodeContents(e); return [...range.getClientRects()].filter(({ width }) => width > 1); };
  const lies = (b, x = 0, y = 0) => [b.left - at.left + x, b.top - at.top + y, b.right - at.left - x, b.bottom - at.top - y], place = (e, ...less) => lies(e.getBoundingClientRect(), ...less), on = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .5;
  const names = all('.name').map((e) => [`“${e.textContent}”`, place(e, 4, 2)]), others = [['the way back', '.about button'], ['what is said about it', '.about div'], ['the button of the story', '.tell'], ['what is said in the story', '.steps']].flatMap(([what, where]) => all(where).map((e) => [what, place(e)])), [line] = all('.seam');
  others.forEach(([what, a], i) => { for (const [other, b] of others.slice(i + 1)) if (on(a, b)) found.push(`${what} on ${other}`); }); if (all('.tell').length && all('.steps').length) found.push('the button of the story is there while it is told'); const boxes = [...others];
  if (line) { const [left, , right] = place(line), foot = Math.min(...[...line.children].map((e) => place(e)[1])), x = (left + right) / 2; names.lines = [['the line', [x - 1, 0, x + 1, H]], ['the foot', [0, foot, W, H]]]; others.push(...all('.seam b, .seam i').map((e) => [e.textContent ? `the tag “${e.textContent}”` : 'the handle', place(e)])); }
  names.forEach(([what, a], i) => { for (const [other, b] of [...names.slice(i + 1), ...others, ...names.lines ?? []]) if (on(a, b)) found.push(`${what} on ${other}`); });
  frame.querySelectorAll('.marks > g:not(.off)').forEach((one, i) => {
    if (!shows(one)) return; const { cx, cy } = one.lastChild, [x, y] = [cx, cy].map((v) => v.baseVal.value), whose = `the line of “${frame.querySelectorAll('.name:not([hidden])')[i].textContent}”`; if (x < 0 || y < 0 || x > W || y > H) found.push(`${whose} leads out of the box`); for (const [what, [left, top, right, bottom]] of boxes) if (x > left && x < right && y > top && y < bottom) found.push(`${whose} ends under ${what}`);
  });
  if (!book.firstElementChild.style.transform) {   // as long as it lies where it is printed
    const edge = book.getBoundingClientRect().right - at.left, signs = all('.letters [data-part] > text'), page = [...signs.map((e) => [`the letter ${e.textContent}`, place(e, 1, 3)]), ...all('.letters > g > text, .letters > g > svg > text, figcaption b, figcaption span > span, .book i').flatMap((e) => words(e).map((b) => [`“${e.textContent}”`, lies(b, 0, 3)]))];
    signs.forEach((e, i) => { if (page[i][1][2] > edge) found.push(`${page[i][0]} is cut by the line`); }); const left = page.map(([what, [a, b, c, d]]) => [what, [a, b, Math.min(c, edge), d]]);
    left.forEach(([what, a], i) => { for (const [other, b] of [...left.slice(i + 1), ...names, ...others]) if (what !== other && on(a, b)) found.push(`${what} on ${other}`); }); names.push(...page);
    if (stage?.matches(':not(.near, .telling, .flies)') && line) for (const { dataset: { part }, parentElement } of frame.querySelectorAll('.letters [data-part]')) if (getComputedStyle(parentElement).display !== 'none') { const both = [signs.some((e) => e.parentElement.dataset.part === part), all('.name').some((e) => e.dataset.part === part)]; if (both[0] === both[1]) found.push(`${part} has ${both[0] ? 'its letter and its name' : 'neither letter nor name'}`); }
  }
  for (const [what, [left, top, right, bottom]] of [...names, ...others]) if (left < 0 || top < 0 || right > W || bottom > H) found.push(`${what} leaves the box`);
  return [...new Set(found)];
}
// Presses what lies there, a name or a button left out, at a place every eighteen pixels, down and across as far as `until`, in hundredths of the way: what one goes up to from there, and what is not clear then. What lies where has to be drawn only once for that: it is always the whole picture one presses on.
async function everywhere(stage, until) {
  const { it } = window, { left, top, width, height } = stage.getBoundingClientRect(), up = new Set(), found = new Set(); let many = 0;
  for (let y = 6; y < height; y += 18) for (let x = 6; x < width * until / 100; x += 18) {
    stage.classList.remove('fresh');   // as if one had waited a little after the last one
    const place = { clientX: left + x, clientY: top + y }, there = document.elementFromPoint(place.clientX, place.clientY); if (!there || there.closest('.names, .seam, .tell')) continue; there.dispatchEvent(new MouseEvent('click', { ...place, bubbles: true })); if (!stage.classList.contains('near')) continue;
    it.blind = true; it.leap(); const part = stage.querySelector('.about b').textContent; up.add(part); for (const one of window.clashes()) found.add(`${one}, up at ${part}`); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); it.leap(); if (++many % 8 === 0) await new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go)));   // else all that has begun to move would pile up, and take longer every time
  }
  it.blind = false; return { up: [...up], found: [...found] };
}
// Goes through a story, on with a press wherever it waits, from its button until the whole picture is there again: what is said, and what is not clear on the way
const tells = (stage) => new Promise((done) => {
  const { it } = window, said = [], found = new Set(), words = stage.querySelector('.steps p'); let asked = 0, still = 0; stage.querySelector('.tell button').click();
  requestAnimationFrame(function look() {
    if (!stage.matches('.telling')) return done({ said, found: [...found] }); if (words.textContent !== said.at(-1)) said.push(words.textContent); for (const one of window.clashes()) found.add(`${one}, while it says “${words.textContent}”`);
    still = it.asked === asked ? still + 1 : 0; if (still > 2) stage.querySelector('.next').click(); requestAnimationFrame(look); asked = it.asked;   // nobody but this one has asked for a frame: it waits
  });
});
// Presses these one after the other, a number being so many milliseconds in between, and waits until nothing moves any more: what is said, and how often that has changed; how many different pictures one has seen on the way; how much of the last one, in hundredths, looks other than in those kept before; and its names. It is kept as `name`, and as the `last`.
const presses = async (stage, [what, name]) => {
  const { it } = window, kept = (it.kept ??= {}), film = (it.film = []), words = stage.querySelector('.steps p'), unlike = (a, b, by) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))) > by; return Math.round(n / a.length * 4000) / 10; };
  let changed = 0; new MutationObserver((all) => { changed += all.length; }).observe(words, { childList: true, characterData: true, subtree: true }); for (const one of what) if (one > 0) await new Promise((go) => setTimeout(go, one)); else stage.querySelector(one).click(); const says = words.textContent; let asked = 0, still = 0;
  while (still < 5) { await new Promise((go) => setTimeout(go, 25)); still = it.asked === asked ? still + 1 : 0; asked = it.asked; }
  it.film = null; const seen = film.filter((one, i) => i && unlike(one, film[i - 1], 8)).length, last = film.at(-1) ?? kept.last, looks = Object.fromEntries(Object.entries(kept).map(([other, one]) => [other, unlike(last, one, 24)])); kept.last = last; if (name !== undefined) kept[name] = last; return { says, changed, seen, looks, names: [...stage.querySelectorAll('.name:not([hidden])')].map((one) => `${one.textContent}${one.matches('.on') ? ' lit' : ''}`).join(' · ') };
};
// All the places where the line has stood until it has stayed at one for a while
const stood = (subject) => new Promise((done) => { const all = new Set(); let still = 0, was; requestAnimationFrame(function look() { const range = document.querySelector(`[data-of=${subject}] .seam-range`), at = range && !range.hidden ? range.value : undefined; if (at !== undefined) all.add(at); still = at !== undefined && at === was && at < 100 ? still + 1 : 0; was = at; if (still > 9) done([...all].map(Number)); else requestAnimationFrame(look); }); });
// Where the page of the chosen subject lies, also while it still slides in: its drawing, its letters and its caption, in pixels from the corner of the box
const lying = () => { const frame = document.querySelector(`[data-of=${document.querySelector('.subjects [aria-pressed=true]').dataset.subject}]`), at = frame.getBoundingClientRect(); return [...frame.querySelectorAll('.book img, .letters text, .letters line, .book figcaption, .book i')].map((e) => { const { left, top, width } = e.getBoundingClientRect(); return width ? [left - at.left, top - at.top, width].map((v) => Math.round(v * 5) / 5).join(' ') : 0; }).filter(Boolean); };
// What the line cuts off the caption
const cut = () => { const book = document.querySelector('.hero-frame:not([hidden]) .book'), edge = book.getBoundingClientRect().right, range = document.createRange(); return [...book.querySelectorAll('figcaption b, figcaption span > span')].filter((e) => { range.selectNodeContents(e); return range.getBoundingClientRect().right > edge; }).map((e) => e.textContent); };
// The caption, or another word of the page that is no letter, on what is drawn
async function upon() {
  const frame = document.querySelector('.hero-frame:not([hidden])'), at = frame.getBoundingClientRect(), image = frame.querySelector('.book img'), to = image.getBoundingClientRect(), found = []; image.loading = 'eager'; await image.decode();
  const c = Object.assign(window.desk ??= document.createElement('canvas'), { width: Math.ceil(at.width), height: Math.ceil(at.height) }).getContext('2d', { willReadFrequently: true }); c.drawImage(image, to.left - at.left, to.top - at.top, to.width, to.height);
  for (const e of frame.querySelectorAll('figcaption b, figcaption span > span, .book i')) if (e.checkVisibility()) { const range = document.createRange(); range.selectNodeContents(e); for (const { left, top, width, height } of range.getClientRects()) if (width > 1 && c.getImageData(left - at.left - 2, top - at.top + 3, width + 4, height - 6).data.some((v, i) => i % 4 === 3 && v > 40)) found.push(`“${e.textContent}” on the drawing`); }
  return found;
}

/* ---- From outside ---- */
const box = (size) => { const [width, height] = size.split('x').map(Number); return { width, height }; };
const frames = (page, n) => page.evaluate((n) => new Promise((done) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next(); }), n), clear = async (page, when) => assert.deepEqual(await page.evaluate(clashes), [], when);
const ready = (page, subject) => page.waitForFunction((it) => document.documentElement.dataset.ready === it, subject), pick = (page, subject) => page.locator(`.subjects [data-subject=${subject}]`).click(), there = async (page) => { await page.waitForFunction(() => !document.querySelector('.hero-stage.flies')); await frames(page, 2); };   // `there`: the way to a part, or back, is over
// Where the line comes to rest, in hundredths of the way across: then all is drawn that one would have to wait for later.
const rests = (line) => line.evaluate((range) => new Promise((done) => { let was, still = 0; requestAnimationFrame(function look() { still = range.value === was && was < 100 ? still + 1 : 0; was = range.value; if (still > 5) done(Number(was)); else requestAnimationFrame(look); }); }));
const move = (line, at) => line.evaluate((range, at) => { range.value = at; range.dispatchEvent(new Event('input')); }, at);
// The live drawing fills its box, and has just as many dots as the screen has there: else its lines are blurred.
const crisp = async (page) => {
  const { dots, screen, over } = await page.locator('canvas').evaluate((canvas) => { const [a, b] = [canvas, canvas.parentElement].map((e) => e.getBoundingClientRect()); return { dots: [canvas.width, canvas.height], screen: [a.width, a.height].map((v) => Math.round(v * devicePixelRatio * 10) / 10), over: [a.width - b.width, a.height - b.height] }; });
  assert.deepEqual(dots, screen, 'the drawing has other dots than the screen'); assert.ok(over.every((v) => v > -.1 && v < 1), `the drawing is ${over} pixels larger than its box`);
};

function check(name, { three = true, sizes: [size], ...options }, run) {
  test(name, async () => {
    const context = await (three ? solid : flat).newContext({ viewport: box(size), ...options }), page = await context.newPage(), trouble = []; context.setDefaultTimeout(three ? 40000 : 5000); await context.addInitScript({ content: `(${watch})(); window.clashes = ${clashes};` });
    page.on('pageerror', (error) => trouble.push(error.message)); page.on('request', (request) => { if (/\/hero\/book\/.*\.js$/.test(request.url())) trouble.push(`only tools/book.mjs needs ${request.url()}`); }); page.on('response', (response) => { if (response.status() >= 400) trouble.push(`${response.status()} for ${response.url()}`); });
    page.on('console', (message) => { if (['error', 'warning'].includes(message.type()) && !(three ? /GPU stall/ : /WebGL/).test(message.text())) trouble.push(message.text()); });
    let failed; try { await page.goto(site.address); await run(page); } catch (error) { failed = error; }
    await context.close(); assert.deepEqual(trouble, []); if (failed) throw failed;   // the trouble first, since it is often why the rest failed
  });
}

for (const { name } of pictures) test(`${name}: its page is printed as it is drawn now`, async () => {
  const { files, words } = await print(name), again = `print it again: node site/tools/book.mjs ${name}`; assert.ok(set(html, name, words) === html, `index.html has other words: ${again}`);
  for (const [file, text] of Object.entries(files)) { assert.ok(await read(`hero/book/${file}`) === text, `${file} is another one: ${again}`); assert.ok(gzipSync(text).length <= HEAVY, `${file} is too heavy`); }
});

for (const { subject, name } of pictures) for (const [where, use] of [['on a computer', COMPUTER], ['on a phone', PHONE]]) check(`${name} ${where}`, use, async (page) => {
  const phone = use === PHONE, { default: scene } = await import(`../hero/scenes/${name}.js`), parts = scene.layout(phone).names.map(([part]) => part), stage = page.locator(`[data-of=${subject}] .hero-stage`), line = stage.locator('.seam-range'), far = stage.locator('.name'), names = () => stage.locator('.name:not([hidden])').allTextContents();
  await pick(page, subject); const first = await page.evaluate(lying); await ready(page, subject); const rest = await rests(line); assert.ok(rest > 10 && rest < 90, `the line has come to rest at ${rest}`); await crisp(page);
  // Where the line comes to rest it leaves the caption whole, whatever the size.
  await page.evaluate(() => { window.it.blind = true; }); for (const size of use.sizes.toReversed()) { await page.setViewportSize(box(size)); await frames(page, 4); assert.deepEqual(await page.evaluate(cut), [], `${size}: the line comes to rest on the caption`); }
  // The page lies where it lay at first sight, and the 3D names all that it has.
  await far.evaluateAll((all, parts) => all.forEach((one, i) => { one.dataset.part = parts[i]; }), parts); await move(line, 100); assert.deepEqual(await page.evaluate(lying), first, 'the page has moved'); assert.deepEqual(await names(), []); await move(line, 0); const all = await names(); assert.equal(all.length, parts.length, 'a name is missing in 3D');
  // Words keep clear, whatever the size, wherever the line stands, and up at each of the parts.
  for (const [i, size] of use.sizes.entries()) {
    await page.setViewportSize(box(size)); await frames(page, 4);
    assert.deepEqual(await line.evaluate((range) => { const found = new Set(); for (let at = 100; at >= 0; at--) { range.value = at; range.dispatchEvent(new Event('input')); for (const one of window.clashes()) found.add(`${one}, with the line at ${at}`); } return [...found]; }), [], size); if (i > 1) continue;
    for (const one of all) { await far.getByText(one, { exact: true }).first().evaluate((name) => name.click()); await there(page); await clear(page, `${size}, up at ${one}`); } await page.keyboard.press('Escape'); await there(page); await clear(page, `${size}, back again`); assert.deepEqual(await names(), all);
  }
  // Who points at the end of a name's line means that name; and where the line of a letter ends in the book, no other part lies in 3D.
  await stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }));
  for (const [i, one] of all.entries()) for (const [what, ends, x, y] of [['name', stage.locator('.marks g:not(.off) circle').nth(i), 'cx', 'cy'], ['letter', page.locator(`[data-of=${subject}] .letters > ${phone ? '.phone' : '.wide'} [data-part=${parts[i]}] line`), 'x2', 'y2']]) for (const end of await ends.all()) {
    const at = await end.evaluate((end, all) => { const { left, top } = end.ownerSVGElement.getBoundingClientRect(); return [left, top].map((v, i) => v + end[all[i]].baseVal.value); }, [x, y]); await page.mouse.move(at[0] + 3, at[1] + 3); await frames(page, 6); const lit = await stage.locator('.name.on').allTextContents(); if (what === 'name' || lit.length) assert.deepEqual(lit, [one], `at the end of the line of its ${what}`);
  }
  await page.mouse.move(2, 2); await move(line, rest); await frames(page, 3); await page.evaluate(() => { window.it.most = [0, 0]; });   // from here on it is counted how much is drawn at a time
  // And all through its story, from the button back to the page with the line where it stood.
  for (const size of use.sizes.slice(0, 2)) {
    await page.setViewportSize(box(size)); await frames(page, 4); const some = await names();
    const { said, found } = await stage.evaluate(tells); assert.deepEqual(said.map((words, i) => [scene.story(phone).steps[i]?.says].flat().includes(words)), scene.story(phone).steps.map(() => true), `the story says ${said.join(' | ')}`); assert.deepEqual(found, [], size); await there(page); await clear(page, `${size}, after the story`); assert.deepEqual([await names(), Number(await line.inputValue())], [some, rest]);
  }
  // Nothing is drawn while nothing moves, no frame is even asked for, and never too much is drawn while something does move.
  await frames(page, 7); const count = () => page.evaluate(() => window.it), { drawings, asked, most: [pieces, triangles] } = await count(); await page.waitForTimeout(300); const later = await count(); assert.deepEqual([later.drawings, later.asked], [drawings, asked], 'it goes on while nothing moves'); assert.ok(pieces <= PIECES && triangles <= TRIANGLES, `${pieces} pieces and ${triangles} triangles are drawn at a time`);
});

// A name stands on white, and clashes() knows only of words: what is drawn under that white is gone without a trace. Once it was the lower half of a number at the axis. So the picture is taken without its names, and where they stand there is no ink. Where the line rests, the button of the story has to fit in beside it, too.
for (const { subject, name } of pictures) check(`${name} on a narrow phone: no name hides what is drawn there, and its story can be told`, NARROW, async (page) => {
  const stage = page.locator(`[data-of=${subject}] .hero-stage`), line = stage.locator('.seam-range'), found = []; await pick(page, subject); await ready(page, subject); const rest = await rests(line);
  for (const size of NARROW.sizes) for (const at of [rest, 0]) {
    await page.setViewportSize(box(size)); await move(line, at); await stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' })); await frames(page, 4);
    const names = await stage.locator('.name:not([hidden])').evaluateAll((all) => all.map((one) => { const { left, top, right, bottom } = one.getBoundingClientRect(); return [one.textContent, ...[left, top, right, bottom].map((v) => Math.round(v * devicePixelRatio))]; })), bare = (none) => stage.evaluate((stage, none) => { for (const one of stage.querySelectorAll('.names, .marks, .tell, .seam')) one.style.opacity = none ? 0 : ''; }, none);
    assert.ok(names.length, `${size}: no name is there with the line at ${at}`); if (!await stage.locator('.tell button').isVisible()) found.push(`${size}, with the line at ${at}: the button of the story is not there`); await bare(true); const { data, info: { width } } = await sharp(await page.screenshot()).greyscale().raw().toBuffer({ resolveWithObject: true }); await bare(false);
    for (const [says, left, top, right, bottom] of names) { let dots = 0; for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) dots += data[y * width + x] < INK; if (dots) found.push(`${size}, with the line at ${at}: “${says}” hides ${dots} dots of ink`); }
  }
  assert.deepEqual(found, []);
});

// The line decides: what it has not passed is a page in a book, on which one can press nothing; what it has passed is in 3D, and one can go there. That is a movement for everybody, back as well, and the first one is no other than the next.
for (const { subject, name } of pictures) for (const [where, use] of [['on a computer', COMPUTER], ['on a phone', PHONE]]) check(`${name} ${where}: one can go only to what is in 3D, and sees the way there`, use, async (page) => {
  const phone = use === PHONE, stage = page.locator(`[data-of=${subject}] .hero-stage`), line = stage.locator('.seam-range'); await pick(page, subject); await ready(page, subject); await rests(line); await page.evaluate(() => { window.it.speed = 1; }); await stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' })); const { x: left, y: top, width } = await stage.boundingBox();
  const near = () => stage.evaluate((stage) => stage.classList.contains('near')), press = (x, y) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)), under = ([x, y]) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return `${e.localName}: ${getComputedStyle(e).cursor}`; }, [x, y]);
  // A place on a part, with the line a little to the left of it, and which part that is. With a mouse one beside the end of its name's line, so that the part itself has to be found there.
  await move(line, 0); const dots = await stage.locator('.marks g:not(.off) circle').evaluateAll((all) => all.map((dot) => ['cx', 'cy'].map((k) => +dot.getAttribute(k)))); let at, share, part;
  for (const [x, y] of dots) for (const [u, v] of phone ? [[0, 0]] : [[0, 14], [14, 0], [-14, 0], [0, -14]]) {
    if (part || x < width * .2 || x > width * .86) continue; at = [left + x + u, top + y + v].map(Math.round); share = (at[0] - left) / width * 100; await move(line, share - 12); if (!phone) await page.mouse.move(...at); if (!/^canvas/.test(await under(at))) continue;
    if (phone) part = true; else await stage.and(page.locator('.aim')).waitFor({ timeout: 1500 }).then(async () => { [part] = await stage.locator('.name.on').allTextContents(); }, () => {});
  }
  assert.ok(part, 'no part is found by pointing at it'); if (!phone) assert.equal(await under(at), 'canvas: zoom-in');
  // the line lies at its right: nothing, nor close to the line, where a press that does not move it is handed on
  for (const off of [12, 1]) {
    await move(line, share + off); if (!phone) { await page.mouse.move(at[0], at[1] + 1); await frames(page, 6); } const before = await page.evaluate(() => window.it.drawings), stood = await line.inputValue(); if (off > 1) assert.match(await under(at), /: default$/); assert.equal(await stage.locator('.name.on').count(), 0, 'what is printed looks like a button');
    await press(...at); await frames(page, 10); assert.deepEqual([await near(), await line.inputValue(), await page.evaluate(() => window.it.drawings)], [false, stood, before], 'a press on the page does something'); await page.waitForTimeout(600);   // or the browser takes the next one for the second of two
  }
  // the line lies at its left: there, back, and there again
  await move(line, share - 12); await frames(page, 3); const keeps = () => page.evaluate(() => ({ ...window.it.keeps, VertexArray: 0 })), kept = await keeps(), sheet = stage.locator('xpath=../figure/div');
  const way = async (go) => {
    await sheet.evaluate((sheet, [x, y]) => { const seen = () => { const m = new DOMMatrix(sheet.style.transform), [a, b] = [-9, 9].map((u) => { const p = m.transformPoint(new DOMPoint(x + u, y)); return [p.x / p.w, p.y / p.w]; }); return Math.log(Math.hypot(b[0] - a[0], b[1] - a[1]) / 18); };   // how much larger that place on the page looks by now
      const stage = sheet.closest('.hero-frame').querySelector('.hero-stage'); window.way = new Promise((done) => { const all = [seen()], begin = performance.now(); let went = false; requestAnimationFrame(function look() { const now = stage.classList.contains('flies'); went ||= now; if (went && seen() !== all.at(-1)) all.push(seen()); if ((went && !now) || performance.now() > begin + 20000) done(all); else requestAnimationFrame(look); }); }); }, [at[0] - left, at[1] - top]);
    await go(); const all = await page.evaluate(() => window.way), whole = all.at(-1) - all[0], steps = all.slice(1).map((v, i) => (v - all[i]) / whole); assert.ok(Math.abs(whole) > .2, 'it does not come nearer'); assert.ok(steps.length >= PICTURES && Math.max(...steps) < LEAP && Math.min(...steps) > -.02, `of the way one sees ${steps.map((v) => v.toFixed(2)).join(' ')}`);
  };
  const back = () => way(() => stage.locator('.about button').click()), told = stage.locator('.about b');
  await way(() => press(...at)); assert.ok(await near()); if (!phone) assert.equal(await told.innerText(), part); assert.deepEqual(await keeps(), kept, 'something is built only when one goes there for the first time'); await page.waitForFunction(() => !document.querySelector('.fresh')); await back(); assert.ok(!(await near())); await page.waitForFunction(() => !document.querySelector('.fresh')); await way(() => press(...at));
  // Who has asked for less movement sees the way as well, there and back: it was his click that began it.
  await back(); await page.emulateMedia({ reducedMotion: 'reduce' }); for (const go of [() => press(...at), () => stage.locator('.about button').click()]) { await page.waitForFunction(() => !document.querySelector('.fresh')); await way(go); }
  // And so it is wherever one presses: from the page one goes nowhere, and up at whatever one gets to in 3D the words keep clear.
  for (const size of use.sizes.slice(0, 2)) {
    await page.setViewportSize(box(size)); await frames(page, 4); await stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await move(line, 60); assert.deepEqual((await stage.evaluate(everywhere, 60)).up, [], `${size}: one goes up to something from the page`); await move(line, 0); const { up, found } = await stage.evaluate(everywhere, 100); assert.ok(up.length > 1, `one can go up to ${up}`); assert.deepEqual(found, [], size);
  }
});

// A story goes a step on and a step back with each press, as fast as one likes, and rests at each. That is a movement for everybody, too, as is the line that comes in from the right before it. Here a frame takes so long that the slowest computer would be quicker.
for (const { subject, name } of pictures) check(`${name}: its story goes on and back a step at a time, as one presses`, { sizes: ['760x700'], reducedMotion: 'reduce' }, async (page) => {
  const { steps } = (await import(`../hero/scenes/${name}.js`)).default.story(false), last = steps.length - 1, stage = page.locator(`[data-of=${subject}] .hero-stage`), press = (what, as) => stage.evaluate(presses, [what, as]), says = (i, words, when) => assert.ok([steps[i].says].flat().includes(words), `${when}: it says “${words}”`), names = stage.locator('.name:not([hidden])');
  const [at] = await Promise.all([page.evaluate(stood, subject), pick(page, subject)]); await page.evaluate(() => { window.it.step = 270; }); assert.ok(at[0] === 100 && at.length > 5, `the line did not come in from the right: ${at}`); await ready(page, subject); await frames(page, 3); const all = await names.allTextContents(); let before;
  for (const i of steps.keys()) {
    const { says: words, changed, seen, looks, names: are } = await press([i ? '.next' : '.tell button'], i), when = `step ${i + 1}`; says(i, words, when); assert.equal(changed, 1, `${when} is said ${changed} times`); assert.ok(seen >= SEEN, `one sees ${seen} pictures on the way to ${when}`); if (i) assert.ok(looks.last > TELLS || are !== before, `${when} looks like the one before: ${looks.last}% of it is another picture, and it names ${are}`); before = are;
    assert.deepEqual(await stage.locator('.steps button').evaluateAll((all) => all.map((one) => [one.getAttribute('aria-label'), one.getAttribute('aria-disabled') !== 'true'])), [['Back', i > 0], [i < last ? 'Next' : 'Whole picture', true]], when);
  }
  for (let i = last - 1; i >= 0; i--) { const { says: words, seen, looks } = await press(['.prev']); says(i, words, `back at step ${i + 1}`); assert.ok(seen >= SEEN, `one sees ${seen} pictures on the way back to step ${i + 1}`); assert.ok(looks[i] < SAME, `step ${i + 1} looks other when one comes back to it: ${looks[i]}% of it`); }
  // At the first one there is no way back; and as fast as one presses, on and back, every press counts, and one comes to rest where one has pressed to.
  for (const [what, i] of [[['.prev'], 0], [['.next', '.next', '.next'], 3], [['.prev', '.prev'], 1], [['.next', 90, '.prev'], 1], [['.prev', 60, '.next', 60, '.next'], 2], [['.next', 30, '.next', 30, '.prev'], 3]]) { const { says: words, looks } = await press(what), when = `after ${what.join(' ')}`; says(i, words, when); assert.ok(looks[i] < SAME, `${when} it does not come to rest at step ${i + 1}: ${looks[i]}% of it is another`); }
  // After the last one all is as it was.
  await press(Array(last - 2).fill('.next')); assert.deepEqual([await stage.evaluate((stage) => ['near', 'telling', 'flies'].filter((it) => stage.classList.contains(it))), await names.allTextContents(), Number(await stage.locator('.seam-range').inputValue()), await stage.locator('.tell button').isVisible()], [[], all, at.at(-1), true]);
});

// A name stands on white, and clashes() knows only of words: what lies under them is gone without a trace. So each step is seen without its words, too, in the boxes that are narrowest or lowest for it: nothing that is lit lies under a name or the way back, and no name hides more than a few dots of ink, the edge of a sheet. Under the way back there is always something in the cell, which fills its box.
for (const { subject, name } of pictures) for (const [where, use] of [['on a computer', { sizes: ['701x800', '775x800', '820x1180', '1366x650'] }], ['on a phone', { ...PHONE, sizes: ['390x844'] }], ['on a small phone', { ...PHONE, sizes: ['320x740'] }]]) check(`${name} ${where}: the words of its story hide nothing that it shows`, use, async (page) => {
  const { steps } = (await import(`../hero/scenes/${name}.js`)).default.story(use.isMobile), stage = page.locator(`[data-of=${subject}] .hero-stage`), found = []; await pick(page, subject); await ready(page, subject); await rests(stage.locator('.seam-range'));
  for (const i of steps.keys()) {
    await stage.evaluate(presses, [[i ? '.next' : '.tell button']]);
    for (const size of use.sizes) {
      await page.setViewportSize(box(size)); await stage.evaluate((stage) => stage.scrollIntoView({ block: 'center', behavior: 'instant' })); await frames(page, 4);
      const words = await stage.locator('.name:not([hidden]), .about button').evaluateAll((all) => all.map((one) => { const { left, top, right, bottom } = one.getBoundingClientRect(); return [one.textContent, one.matches('.name'), ...[left, top, right, bottom].map(Math.round)]; })), bare = (none) => stage.evaluate((stage, none) => { for (const one of stage.querySelectorAll('.names, .marks, .about, .steps')) one.style.display = none ? 'none' : ''; }, none);
      await bare(true); const { data, info: { width } } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); await bare(false);
      for (const [says, named, left, top, right, bottom] of words) { let ink = 0, lit = 0; for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) { const [r, g, b] = data.subarray((y * width + x) * 3); ink += named && .3 * r + .59 * g + .11 * b < 120; lit += (named || name !== 'cell') && r > 200 && g > 165 && b < 150; } if (ink > HIDES || lit) found.push(`${size}, step ${i + 1}: “${says}” hides ${ink} dots of ink and ${lit} that are lit`); }
    }
  }
  assert.deepEqual(found, []);
});

check('a story goes on where it was when the window gets small or large, and another subject begins with its whole picture', { sizes: ['760x700'] }, async (page) => {
  const [{ subject }] = pictures, other = pictures.at(-1).subject, stage = page.locator('.hero-frame:not([hidden]) .hero-stage'), words = stage.locator('.steps p'); await page.evaluate(() => { window.it.blind = true; }); await pick(page, subject); await ready(page, subject); await rests(stage.locator('.seam-range'));
  await stage.locator('.tell button').click(); for (let i = 0; i < 2; i++) await stage.locator('.next').click(); const says = await words.textContent(), told = page.locator('.hero-frame:not([hidden]) .hero-stage.telling');
  for (const width of [600, 760, 1200]) { await page.setViewportSize({ width, height: 700 }); await frames(page, 3); await ready(page, subject); await told.waitFor(); assert.equal(await words.textContent(), says, `at ${width}`); }
  await stage.locator('.next').click(); assert.notEqual(await words.textContent(), says); await pick(page, other); if (other === subject) return; await ready(page, other); await rests(stage.locator('.seam-range')); assert.equal(await told.count(), 0); assert.ok(await stage.locator('.tell button').isVisible());
});

// Of a box that stands partly below the window Chrome once left out a piece of the 3D: there it has to look as it does further up. It shows only in a picture of the whole window.
check('the 3D is whole when the box stands partly below the window', { ...PHONE, sizes: ['360x740'] }, async (page) => {
  await page.evaluate(() => { window.it.speed = 1; });
  for (const { subject, name } of pictures) {
    await pick(page, subject); await ready(page, subject); await rests(page.locator('.hero-frame:not([hidden]) .seam-range')); await page.waitForTimeout(400); const looks = [];
    for (const to of [0, 1]) { const place = await page.locator('.hero-card').evaluate((box, to) => { scrollTo({ top: 0, behavior: 'instant' }); const { left, top, width } = box.getBoundingClientRect(), by = to && Math.floor(top - 80); scrollTo({ top: by, behavior: 'instant' }); return { left: Math.round(left), top: Math.round(top - by), width: Math.floor(width), height: Math.floor(innerHeight - top) }; }, to); await frames(page, 3); looks.push(await sharp(await page.screenshot()).extract(place).raw().toBuffer()); }
    let other = 0; looks[0].forEach((v, i) => { other += Math.abs(v - looks[1][i]) > 24; }); assert.ok(looks[0].length === looks[1].length && other < looks[0].length / 1000, `${name}: ${(other / looks[0].length * 100).toFixed(1)}% of it is another picture there`);
  }
});

check('only one picture lives at a time, and nothing of it stays behind', { sizes: ['1100x800'], deviceScaleFactor: 1.25 }, async (page) => {
  await page.evaluate(() => { window.it.blind = true; }); const [{ subject: first }] = pictures, was = {};
  const come = async (subject) => { await ready(page, subject); await rests(page.locator('.hero-frame:not([hidden]) .seam-range')); const now = await page.evaluate(() => ({ ...window.it.keeps, cards: window.it.cards, canvases: document.querySelectorAll('canvas').length, stages: document.querySelectorAll('.hero-stage').length })); assert.deepEqual(now, was[subject] ??= now, subject); assert.deepEqual([now.cards, now.canvases, now.stages], [1, 1, 1]); };
  for (let round = 0; round < 2; round++) for (const { subject } of pictures) { await pick(page, subject); await come(subject); await crisp(page); }
  for (const { subject } of [...pictures, ...pictures]) await pick(page, subject); await pick(page, first); await come(first);   // without waiting for any of them
  for (const width of [600, 1100]) { await page.setViewportSize({ width, height: 800 }); await frames(page, 3); await ready(page, first); } await come(first);   // a window that gets small and large again
});

// On a phone the way back comes up where a name stood. Who taps twice still gets to the part.
check('a second tap on the way up to a part does not lead back', { ...PHONE, sizes: ['390x844'], reducedMotion: 'no-preference' }, async (page) => {
  const [{ subject }] = pictures, stage = page.locator(`[data-of=${subject}] .hero-stage`); await pick(page, subject); await ready(page, subject); await rests(stage.locator('.seam-range')); await page.evaluate(() => { window.it.blind = true; });
  await stage.evaluate((stage) => {
    const press = (what) => stage.querySelector(what).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })), begin = performance.now(); press('.name:not([hidden])');
    while (performance.now() < begin + 700); press('.about button');   // nothing else runs meanwhile, so that it comes in time on a slow computer too
  });
  assert.ok(await stage.evaluate((stage) => stage.classList.contains('near')), 'it leads back'); await page.waitForTimeout(400); await stage.locator('.about button').click(); await page.waitForFunction(() => !document.querySelector('.hero-stage.near'));   // and once there it can be pressed
});

// What is asked and what stands around it: the headline, where all of it is on the page, and what of the words leaves the window.
const around = (page) => page.evaluate(() => {
  const all = (what) => [...document.querySelectorAll(what)], words = (e) => { const range = document.createRange(); range.selectNodeContents(e); return range; };
  return { asks: document.querySelector('.question').textContent, says: document.querySelector('h1').textContent, stands: [...all('.hero-words > *, .question, .hero-card, .subjects button').map((e) => e.getBoundingClientRect()), { left: 0, top: document.querySelector('#what').getBoundingClientRect().top, width: 0, height: 0 }].map(({ left, top, width, height }) => [left, top + scrollY, width, height].map(Math.round).join(' ')).join(' · '), out: all('h1 .line, .question, .subjects button').filter((e) => [e, words(e)].some((one) => { const { left, right } = one.getBoundingClientRect(); return left < 0 || right > innerWidth; })).map((e) => e.textContent) };
});
// The page of an open subject is there, with a letter for each of the parts or with none, and it is no button.
const printed = async (page, name, phone) => {
  const { default: scene } = await import(`../hero/scenes/${name}.js`), frame = page.locator('.hero-frame:not([hidden])'); assert.ok(await frame.locator('.book img').evaluate(async (image) => { await image.decode(); return image.checkVisibility() && image.naturalWidth > 0; }), `${name}: its page is not there`);
  const letters = await frame.locator('.letters [data-part]:visible').evaluateAll((all) => all.map((one) => one.dataset.part)); if (letters.length) assert.deepEqual(letters.sort(), scene.layout(phone).names.map(([part]) => part).sort(), `${name}: its letters`); assert.match(await frame.locator('figcaption').innerText(), /^Figure \d/); await clear(page, name);
  assert.deepEqual(await frame.evaluate((frame) => { frame.scrollIntoView({ block: 'center', behavior: 'instant' }); const { left, top, width, height } = frame.getBoundingClientRect(), hands = new Set(); for (let i = 0; i < 96; i++) { const there = document.elementFromPoint(left + (i % 12 + .5) / 12 * width, top + (Math.floor(i / 12) + .5) / 8 * height); if (there) hands.add(getComputedStyle(there).cursor); } return [...hands, [...frame.querySelectorAll('canvas, button, input, a')].filter((e) => e.checkVisibility({ visibilityProperty: true })).length]; }), ['default', 0], `${name}: something on it looks like a button`);
};
for (const [where, use, end] of [['a computer', { sizes: ['1280x800', '1000x700'] }, ''], ['a phone', { ...PHONE, sizes: ['390x844', '360x740'] }, '-phone']]) check(`before a picture is there, and without 3D, one sees its page in the book, and only the question over it is another; on ${where}`, { three: false, ...use }, async (page) => {
  const fetched = [], stands = new Set(); page.on('request', (request) => { const [, file] = request.url().match(/\/hero\/book\/([\w-]+\.svg)$/) ?? []; if (file) fetched.push(file); }); await page.reload();
  const fits = async (question) => { for (const size of use.sizes) { await page.setViewportSize(box(size)); await frames(page, 3); const { asks, says, stands: at, out } = await around(page); stands.add(at); assert.deepEqual([asks, says, out], [question, 'Learn anything in a few minutes', []], size); } }, asks = (subject) => page.locator(`.subjects [data-subject=${subject}]`).getAttribute('data-asks'); await fits(await asks('biology'));
  for (const { subject, name } of pictures) { await pick(page, subject); await ready(page, subject); await printed(page, name, !!end); await fits(await asks(subject)); }
  assert.equal(stands.size, use.sizes.length, `something on the page moves with the question: ${[...stands].join('\n')}`); assert.equal(fetched[0], `cell${end}.svg`, 'the page of the open subject comes first'); assert.deepEqual(fetched.toSorted(), every.map(({ name }) => `${name}${end}.svg`).sort(), 'each page is fetched once, and none that is for another screen');
});
for (const phone of [false, true]) check(`without scripts too, and its words are clear of each other and of the drawing in every window; on a ${phone ? 'phone' : 'computer'}`, { three: false, javaScriptEnabled: false, sizes: ['1280x800'] }, async (page) => {
  // In the book's own type, and in the one that stands in for it until it has come
  for (const type of ['', "'Times New Roman', serif"]) for (const width of ACROSS) for (const height of width > 700 ? DOWN : phone ? [800] : []) {
    if (phone !== width <= 700) continue; await page.setViewportSize({ width, height }); await page.evaluate((type) => document.documentElement.style.setProperty('--serif', type), type);
    for (const { subject, name } of pictures) { await page.evaluate((subject) => { for (const frame of document.querySelectorAll('.hero-frame')) frame.hidden = frame.dataset.of !== subject; }, subject); if (width % 100 === 0 || width === 701) await printed(page, name, phone); assert.deepEqual([...await page.evaluate(clashes), ...await page.evaluate(upon)], [], `${name} at ${width}x${height} ${type}`); }
  }
});
