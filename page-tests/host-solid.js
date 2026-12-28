// A ready-made picture that has a 3D model of its own (src/page/solid/), as a student meets it: the textbook page and the question
// as before, then the model, its steps, a part from near, the way back to the page, and what is there where the model can't be had.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { useHost, openHost, until, now, primary, press, said, claude, paintChat, show, results, client, browser, SHOTS } from './harness.js';
import * as THREE from 'three';
import { OPEN } from '../src/page/solid/stage.js';
import { MODELS } from '../src/page/solid/unpack.js';

useHost(['quicksort']);

const HEART = JSON.parse(await readFile(new URL('../src/pictures/heart.json', import.meta.url), 'utf8'));
const ASKS = { updateModelContext: { text: {} }, message: { text: {} }, serverResources: {} };

async function heartIn({ theme = 'light', width = 1200, height = 860, asks = ASKS, picture = HEART, before = () => {}, errors = 0 }, use) {
  const touch = width < 600;
  const host = await openHost(asks, { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) }, { width, touch });
  const { tab, frame, seen } = host;
  tab.setDefaultTimeout(10000);
  try {
    await tab.setViewportSize({ width, height });
    host.setContext({ displayMode: 'fullscreen' });
    await paintChat(tab, theme);
    await before(host);
    await show(host, { lesson: { blocks: [{ id: 'heart', type: 'scene', title: 'One heartbeat', picture, sources: [1] }] } });
    await press(frame);
    await use(host);
    assert.equal(seen.errors.length, errors, seen.errors.join('\n'));
  } finally {
    await tab.close();
  }
}
const free = (frame) => until(() => primary(frame).getAttribute('aria-busy'), (busy) => busy === null, 'the main button to be free');
async function answer(frame, k = 1) {
  await now(frame).locator('.opt').nth(k).click();
  await press(frame);
  await free(frame);
}
// What shows of the picture: its side, the names on the model with their state, those in yellow, the signs, the slip, and the names whose
// line doesn't end on the edge of the shape they are drawn as: a box with round corners, or for a letter alone a circle.
const look = (frame) => frame.evaluate(() => {
  const shown = (e) => Boolean(e?.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  const box = document.querySelector('.step[data-state="now"] .solid');
  const names = [...box.querySelectorAll('.solid-name')].filter(shown);
  const rect = (e) => e.getBoundingClientRect();
  const all = [...box.querySelectorAll('.solid-name, .solid-sign, .scene-back, .solid > .scene-slip, .solid > .scene-sides')].filter(shown).map((e) => ({ is: e.textContent, r: rect(e) }));
  const touch = all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1).map((b) => `${a.is} / ${b.is}`));
  const whole = rect(box);
  const lines = [...box.querySelectorAll('.solid-lines g')];
  const loose = [...box.querySelectorAll('.solid-name')].flatMap((e, i) => {
    if (!shown(e)) return [];
    const [r, stage] = [rect(e), rect(box.querySelector('.solid-stage'))];
    const [, , x, y] = lines[i].lastElementChild.previousElementSibling.getAttribute('d').match(/-?[\d.]+/g).map(Number);
    const round = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius), r.width / 2, r.height / 2);
    const [dx, dy] = [Math.abs(x + stage.left - (r.left + r.right) / 2) - r.width / 2 + round, Math.abs(y + stage.top - (r.top + r.bottom) / 2) - r.height / 2 + round];
    const off = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - round;
    return off > 1 ? [`the line of ${e.textContent} ends ${off.toFixed(1)}px beside it`] : [];
  });
  return {
    on: box.classList.contains('on'), side: box.dataset.side ?? 'page', solid: shown(box.querySelector('.solid-canvas')), high: box.offsetHeight,
    names: names.map((n) => n.textContent).sort(), lit: names.filter((n) => n.matches('.now')).map((n) => n.dataset.id).sort(),
    signs: [...box.querySelectorAll('.solid-sign')].filter(shown).map((s) => s.textContent).sort(),
    slip: shown(box.querySelector(':scope > .scene-slip')) ? box.querySelector(':scope > .scene-slip').textContent : '',
    old: shown(box.querySelector('.scene > .scene-sides')), touch, loose,
    out: all.filter(({ r }) => r.left < whole.left || r.right > whole.right || r.top < whole.top || r.bottom > whole.bottom).map(({ is }) => is),
  };
});
const settled = async (frame) => { await frame.page().waitForTimeout(350); return look(frame); };

for (const [width, theme] of [[1200, 'light'], [390, 'dark']]) test(`the heart at ${width}px, ${theme}: the page, the model, and every step with what it is about`, async () => {
  await heartIn({ width, theme }, async ({ frame, tab, seen }) => {
    const small = width < 600;
    assert.equal((await look(frame)).on, false);
    assert.deepEqual(seen.read, ['ui://learn/model/heart']);
    await answer(frame);
    let is = await settled(frame);
    assert.ok(is.on && is.solid && is.side === 'solid' && !is.old);
    assert.equal(is.names.length, 8);
    assert.deepEqual([is.touch, is.out], [[], []]);
    if (!small) assert.ok(is.high >= 400, `${is.high}px high`);
    const about = [['aor1', 'mit2', 'pul1', 'tri1'], ['rv'], ['lv'], ['aor1', 'mit2', 'pul1', 'tri1'], ['la', 'ra']];
    const signs = [[], ['Body', 'Body', 'Lungs', 'Lungs'], ['Body', 'Lungs', 'Lungs'], [], []];
    for (const [k, ids] of about.entries()) {
      await press(frame);
      await free(frame);
      is = await settled(frame);
      assert.deepEqual([is.lit, is.signs, is.touch, is.out, is.loose], [ids, signs[k], [], [], []], `step ${k + 1}`);
      if (SHOTS) await tab.screenshot({ path: `${SHOTS}/heart-${width}-${k + 1}.png` });
    }
    await now(frame).getByRole('button', { name: 'Back', exact: true }).click();
    is = await settled(frame);
    assert.deepEqual(is.lit, about[3]);
  });
});

test('what the model shows other than it really is waits in a fold under it, and is not on the card before the answer', async () => {
  const { simplified } = JSON.parse(await readFile(new URL('../src/pictures/models/heart.json', import.meta.url), 'utf8'));
  await heartIn({}, async ({ frame }) => {
    const fold = now(frame).locator('.scene-life'), line = fold.locator('summary');
    assert.equal(await fold.isVisible(), false);
    await answer(frame);
    await settled(frame);
    assert.equal(await line.textContent(), 'What is different in real life');
    assert.equal(await now(frame).getByText(simplified).isVisible(), false);
    assert.equal(await now(frame).locator('.caption').first().textContent(), `${HEART.caption} Press a part to go nearer.`);
    await line.click();
    assert.equal(await now(frame).getByText(simplified).isVisible(), true);
  });
});

test('a press on a part goes near it and says what it is; another goes on to that, and Escape, the button or a press beside it goes back', async () => {
  await heartIn({}, async ({ frame, tab }) => {
    await answer(frame);
    await now(frame).locator('.solid-name[data-id="mit2"]').click();
    let is = await settled(frame);
    assert.match(is.slip, /^Mitral valve A one-way door/);
    assert.match(await said(frame), /Mitral valve/);
    assert.deepEqual([is.touch, is.out], [[], []]);
    assert.ok(is.names.includes('Heart strings'), 'a small name shows only from near');
    await now(frame).locator('.solid-name', { hasText: 'Heart strings' }).click();
    is = await settled(frame);
    assert.match(is.slip, /^Heart strings/);
    await tab.keyboard.press('Escape');
    is = await settled(frame);
    assert.deepEqual([is.slip, is.names.length], ['', 8]);
    // On the model itself: the arch of the aorta, which has no name of its own from afar.
    const canvas = now(frame).locator('.solid-canvas');
    const { width, height } = await canvas.boundingBox();
    await canvas.click({ position: { x: 0.535 * width, y: 0.16 * height } });
    assert.match((await settled(frame)).slip, /^Aorta/);
    await now(frame).locator('.solid > .scene-back').click();
    assert.equal((await settled(frame)).slip, '');
    await canvas.click({ position: { x: 20, y: 20 } });
    assert.equal((await settled(frame)).slip, '');
  });
});

// Goes near a part from the whole picture, by its name.
async function goNear(frame, id, says) {
  await now(frame).locator(`.solid-name[data-id="${id}"]`).click();
  assert.match((await settled(frame)).slip, says);
}
// Which part one would see at places so many pixels apart, were nothing in the corners of the picture: the name of a part is lit while a
// mouse is on it. where: the element they lie in, or a share of the whole picture, [left, top, right, bottom].
const partsIn = (frame, where, step) => frame.evaluate(async ([where, step]) => {
  const box = document.querySelector('.step[data-state="now"] .solid');
  const canvas = box.querySelector('.solid-canvas');
  const all = canvas.getBoundingClientRect();
  const [x0, y0, x1, y1] = typeof where === 'string'
    ? ['left', 'top', 'right', 'bottom'].map((side) => box.querySelector(`:scope > ${where}`).getBoundingClientRect()[side])
    : [all.left + where[0] * all.width, all.top + where[1] * all.height, all.left + where[2] * all.width, all.top + where[3] * all.height];
  const [across, down] = [x1 - x0, y1 - y0].map((size) => Math.max(1, Math.round(size / step)));
  const found = [];
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const [clientX, clientY] = [x0 + ((i + 0.5) / across) * (x1 - x0), y0 + ((j + 0.5) / down) * (y1 - y0)];
    canvas.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, pointerType: 'mouse', bubbles: true }));
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    found.push(box.querySelector('.solid-name.on')?.dataset.id ?? '');
  }
  return found;
}, [where, step]);
const pictureOf = async (id) => JSON.parse(await readFile(new URL(`../src/pictures/${id}.json`, import.meta.url), 'utf8'));
const toStepOne = async (frame, picture) => {
  await answer(frame, picture.guess.answer);
  await press(frame);
  await free(frame);
  await settled(frame);
};

test('a part from near stands clear of what says what it is, where the picture is wide enough for both', { timeout: 60000 }, async () => {
  const picture = await pictureOf('cone');
  await heartIn({ width: 1866, picture }, async ({ frame }) => {
    await toStepOne(frame, picture);
    await goNear(frame, 'can', /^Can/);
    assert.deepEqual(await partsIn(frame, [0.44, 0.49, 0.46, 0.51], 99), ['can']);
    assert.ok(!(await partsIn(frame, '.scene-slip', 30)).includes('can'), 'the slip lies on the can');
  });
});

test('on a phone a part from near is not pushed under the way back, nor aside where nothing of it was hidden', { timeout: 120000 }, async () => {
  const [cone, tooth] = await Promise.all(['cone', 'tooth'].map(pictureOf));
  await heartIn({ width: 390, height: 844, picture: cone }, async ({ frame }) => {
    await toStepOne(frame, cone);
    await goNear(frame, 'can', /^Can/);
    const [back, slip] = [await partsIn(frame, '.scene-back', 12), await partsIn(frame, '.scene-slip', 12)].map((places) => places.filter((id) => id === 'can').length);
    assert.ok(back + slip <= 5, `the can: ${back} places under the way back, ${slip} under the slip`);
  });
  await heartIn({ width: 390, height: 844, picture: tooth }, async ({ frame }) => {
    await toStepOne(frame, tooth);
    await goNear(frame, 'enamel', /^Enamel/);
    const back = (await partsIn(frame, '.scene-back', 12)).filter((id) => id === 'enamel').length;
    assert.ok(back <= 3, `the enamel: ${back} places under the way back`);
  });
});

test('a phone turned on its side while one is near a part: it stands as if one had gone there then', { timeout: 120000 }, async () => {
  const picture = await pictureOf('cone');
  await heartIn({ width: 390, height: 844, picture }, async ({ frame, tab }) => {
    await toStepOne(frame, picture);
    await goNear(frame, 'can', /^Can/);
    for (const [width, height] of [[844, 390], [390, 844]]) {
      await tab.setViewportSize({ width: 844, height });
      await tab.evaluate((size) => Object.assign(document.getElementById('f').style, size), { width: `${width}px`, height: `${height}px` });
      await settled(frame);
      const turned = await partsIn(frame, [0, 0, 1, 1], 40);
      await now(frame).locator('.solid > .scene-back').click();
      await settled(frame);
      await goNear(frame, 'can', /^Can/);
      assert.deepEqual(turned, await partsIn(frame, [0, 0, 1, 1], 40), `${width} by ${height}`);
    }
  });
});

test('it goes back to the textbook page and to 3D again, at the step one is on; a part pressed on the page is shown in 3D', async () => {
  await heartIn({}, async ({ frame }) => {
    await answer(frame);
    await press(frame);
    await free(frame);
    const side = (name) => now(frame).locator('.solid > .scene-sides .seg', { hasText: name });
    await side('Textbook').click();
    let is = await settled(frame);
    assert.deepEqual([is.side, is.solid], ['page', false]);
    await press(frame);
    await free(frame);
    await side('3D').click();
    is = await settled(frame);
    assert.deepEqual([is.solid, is.lit], [true, ['rv']]);
    await side('Textbook').click();
    await until(() => frame.locator('.scene-name:visible').count(), (n) => n === 8, 'the names on the page');
    await now(frame).locator('.scene-name', { hasText: /Left\s+atrium/ }).click();
    await until(() => look(frame), ({ slip }) => slip.startsWith('Left atrium'), 'the left atrium from near');
  });
});

test('the keyboard alone: a name goes near its part, the way back keeps its place, and the arrows turn it', async () => {
  await heartIn({}, async ({ frame, tab }) => {
    await answer(frame);
    const name = now(frame).locator('.solid-name[data-id="ra"]');
    await name.focus();
    await tab.keyboard.press('Enter');
    assert.match((await settled(frame)).slip, /^Right atrium/);
    assert.equal(await frame.evaluate(() => document.activeElement.textContent), 'Whole picture');
    await tab.keyboard.press('Enter');
    await settled(frame);
    assert.equal(await frame.evaluate(() => document.activeElement.dataset.id), 'ra');
    const canvas = now(frame).locator('.solid-canvas');
    assert.match(await canvas.getAttribute('aria-label'), /^A heart, cut open/);
    const where = () => name.evaluate((n) => n.style.transform);
    const from = await where();
    await canvas.focus();
    await tab.keyboard.press('ArrowRight');
    await until(where, (to) => to !== from, 'it to turn');
  });
});

const NONE = { updateModelContext: { text: {} }, message: { text: {} } };
const cameAs = (frame) => frame.evaluate(() => {
  document.getElementById('about').open = true;
  return new Promise((go) => setTimeout(() => go([...document.querySelectorAll('#about-list div')].map((d) => [d.children[0].textContent, d.children[1].textContent]).find(([k]) => k === '3D model')?.[1]), 50));
});
for (const [why, asks, refuse, came] of [
  ['lets a page read what the server has', { ...NONE, serverResources: {} }, null, 'came as a resource'],
  ['lets a page only call tools', { ...NONE, serverTools: {} }, null, 'came by a tool'],
  ['says it lets a page read, but refuses', { ...NONE, serverResources: {}, serverTools: {} }, 'fails', 'came by a tool'],
  ['says it lets a page read, but never answers', { ...NONE, serverResources: {}, serverTools: {} }, 'hangs', 'came by a tool'],
]) test(`a chat that ${why}: the model comes, asked for once in each way as the lesson opens, and About this view says how`, async () => {
  await heartIn({ asks, before: ({ seen }) => (seen.refuse = refuse) }, async ({ frame, seen }) => {
    await until(() => cameAs(frame), (is) => is === came, 'the model');
    assert.deepEqual([seen.read.length, seen.called.length], [asks.serverResources ? 1 : 0, came === 'came by a tool' ? 1 : 0]);
    await answer(frame);
    assert.equal((await settled(frame)).solid, true);
  });
});

for (const [why, change] of [
  ['the chat does not let a page ask the server', { asks: NONE }],
  ['the chat lets a page read, and then refuses', { before: ({ seen }) => (seen.refuse = 'fails') }],
  ['the lesson is from before a step was added', { picture: { ...HEART, stages: HEART.stages.slice(0, 4) } }],
  ['the device has no WebGL', { before: ({ frame }) => frame.evaluate(() => (HTMLCanvasElement.prototype.getContext = ((own) => function (kind, ...more) { return kind === 'webgl2' ? null : own.call(this, kind, ...more); })(HTMLCanvasElement.prototype.getContext))) }],
]) test(`where ${why}, the plain drawing is there, with its own switch and steps`, async () => {
  await heartIn(change, async ({ frame }) => {
    await answer(frame);
    const is = await settled(frame);
    assert.deepEqual([is.on, is.solid, is.old], [false, false, true]);
    await press(frame);
    await free(frame);
    await until(() => frame.locator('.scene-name[data-lit="true"]:visible').count(), (n) => n === 4, 'the four valves in yellow');
  });
});

test('a lesson kept as a file carries the model of its picture, and asks nobody for it; one without a picture carries none', async () => {
  const { args } = results.quicksort;
  const kept = async (blocks) => {
    const taught = await client.callTool({ name: 'teach', arguments: { ...args, lesson: { ...args.lesson, blocks } } });
    assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
    return /\S+lesson-[0-9a-f-]+\.html/.exec(taught.content[0].text)[0];
  };
  const [plain, file] = [await kept(args.lesson.blocks), await kept([{ type: 'scene', id: 'look', title: 'Inside', picture: 'heart' }, ...args.lesson.blocks])];
  assert.doesNotMatch(await readFile(plain, 'utf8'), /"models":/);
  const tab = await browser.newPage({ viewport: { width: 1000, height: 860 }, reducedMotion: 'reduce' });
  const errors = [];
  tab.on('pageerror', (e) => errors.push(String(e)));
  try {
    await tab.goto(`file://${file}`);
    const frame = tab.mainFrame();
    await frame.waitForFunction(() => document.documentElement.dataset.ready);
    for (let k = 0; k < 4 && !(await now(frame).locator('.solid').count()); k++) await press(frame);
    await answer(frame, 1);
    assert.equal((await settled(frame)).solid, true);
    assert.deepEqual(errors, []);
  } finally {
    await tab.close();
  }
});

test('on a page with several pictures only those in view hold a drawing', async () => {
  await heartIn({}, async (host) => {
    const { frame, tab } = host;
    await show(host, { lesson: { blocks: ['one', 'two', 'three'].map((id) => ({ id, type: 'scene', title: id, picture: HEART, sources: [1] })) } });
    const held = () => frame.evaluate(() => document.querySelectorAll('.solid-canvas').length);
    await press(frame);
    for (let k = 0; k < 3; k++) {
      await answer(frame);
      await tab.waitForTimeout(300);
      assert.equal((await settled(frame)).solid, true, `picture ${k + 1}`);
      assert.ok((await held()) <= 2, `${await held()} drawings after picture ${k + 1}`);
      if (k === 2) break;
      for (let s = 0; s < 6; s++) await press(frame);
      await until(() => now(frame).locator('.opt').count(), (n) => n > 0, 'the next question');
    }
  });
});

test('a slow line: the model that takes longer than the wait for each way still comes', { timeout: 60000 }, async () => {
  await heartIn({ before: ({ seen }) => (seen.refuse = 6000) }, async ({ frame }) => {
    await until(() => cameAs(frame), (is) => is === 'is on its way as a resource', 'the word that it is on its way');
    await until(() => cameAs(frame), (is) => is === 'came as a resource', 'the model');
    await answer(frame);
    assert.equal((await settled(frame)).solid, true);
  });
});

for (const id of MODELS.filter((it) => it !== 'heart')) test(`${id}: every step has its picture, no name lies on another or over the edge, and each line ends on its name, wide and on a phone`, { timeout: 120000 }, async () => {
  const picture = JSON.parse(await readFile(new URL(`../src/pictures/${id}.json`, import.meta.url), 'utf8'));
  const wrong = [];
  for (const width of [1200, 390]) await heartIn({ width, picture }, async ({ frame }) => {
    await answer(frame, picture.guess.answer);
    for (let k = 0; k <= picture.stages.length; k++) {
      if (k) await press(frame);
      await free(frame);
      const is = await settled(frame);
      if (!is.on || !is.solid || is.side !== 'solid' || !is.names.length) wrong.push(`${width}px, step ${k}: no model`);
      wrong.push(...is.touch.map((it) => `${width}px, step ${k}: ${it}`), ...is.out.map((it) => `${width}px, step ${k}: ${it} is over the edge`), ...is.loose.map((it) => `${width}px, step ${k}: ${it}`));
    }
  });
  assert.deepEqual(wrong, []);
});

for (const [text, sizes] of [
  ['normal', [[320, 568], [344, 882], [360, 780], [390, 844], [480, 800], [700, 800], [1280, 580], [1866, 860]]],
  ['large', [[320, 568], [360, 780], [390, 844]]],
  ['larger', [[320, 568], [390, 844], [412, 915]]],
]) test(`the tip of the pencil the eye looks at, where the light comes from, lies free of every name and line, and no line runs through another name, with ${text} letters`, { timeout: 240000 }, async () => {
  const [eye, model] = await Promise.all(['', 'models/'].map(async (from) => JSON.parse(await readFile(new URL(`../src/pictures/${from}eye.json`, import.meta.url), 'utf8'))));
  const TIP = [-8, 0.02, 0.5]; // as models/eye.js draws it
  const wrong = [];
  for (const [width, height] of sizes) await heartIn({ width, height, picture: eye }, async ({ frame }) => {
    await frame.locator(`input[name="text"][value="${text}"]`).evaluate((input) => input.click());
    await answer(frame, eye.guess.answer);
    for (let k = 1; k <= 4; k++) {
      await press(frame);
      await free(frame);
      await settled(frame);
      const { size: [w, h], names } = await frame.evaluate(() => {
        const box = document.querySelector('.step[data-state="now"] .solid');
        const stage = box.querySelector('.solid-stage').getBoundingClientRect();
        const lines = [...box.querySelectorAll('.solid-lines g')];
        const names = [...box.querySelectorAll('.solid-name')].map((e, i) => ({ e, i })).filter(({ e }) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(({ e, i }) => {
          const r = e.getBoundingClientRect();
          return { id: e.dataset.id, box: [r.left - stage.left, r.top - stage.top, r.right - stage.left, r.bottom - stage.top], line: lines[i].firstElementChild.getAttribute('d').match(/-?[\d.]+/g).map(Number) };
        });
        return { size: [stage.width, stage.height], names };
      });
      // How far off the camera stands is told by two of the dots: from as far as that, they lie as far apart as they do.
      const { yaw, pitch, look: to } = model.view;
      const camera = new THREE.PerspectiveCamera(OPEN, w / h, 0.1, 400);
      const seen = (at) => {
        const p = new THREE.Vector3(...at).project(camera);
        return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
      };
      const dots = ['cornea', 'nerve'].map((id) => ({ at: model.names.find((n) => n.id === id).at[0], line: names.find((n) => n.id === id).line }));
      const apart = ([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      let [near, far] = [10, 400];
      for (let i = 0; i < 40; i++) {
        const dist = (near + far) / 2;
        camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(new THREE.Vector3(...to));
        camera.lookAt(...to);
        camera.updateMatrixWorld();
        if (apart(dots.map(({ at }) => seen(at))) > apart(dots.map(({ line }) => line))) near = dist;
        else far = dist;
      }
      assert.ok(apart([seen(dots[0].at), dots[0].line]) < 1, 'the camera stands somewhere else');
      const [x, y] = seen(TIP);
      for (const { id, box: [x0, y0, x1, y1], line: [ax, ay, bx, by] } of names) {
        const off = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1));
        const share = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        const beside = Math.hypot(ax + share * (bx - ax) - x, ay + share * (by - ay) - y);
        if (off < 7.5) wrong.push(`${width} by ${height}, step ${k}: the name of the ${id} is ${off.toFixed(1)}px from it`);
        if (beside < 4) wrong.push(`${width} by ${height}, step ${k}: the line of the ${id} is ${beside.toFixed(1)}px from it`);
        // A line looks as if it were of the name it runs through.
        for (const { id: other, box: [l, t, r, b] } of names) {
          if (other === id) continue;
          const round = Math.min(r - l, b - t) / 2;
          const off = Math.min(...Array.from({ length: 101 }, (_, i) => {
            const [px, py] = [ax + (i / 100) * (bx - ax), ay + (i / 100) * (by - ay)];
            return Math.hypot(Math.max(l + round - px, 0, px - r + round), Math.max(t + round - py, 0, py - b + round)) - round;
          }));
          if (off < 0) wrong.push(`${width} by ${height}, step ${k}: the line of the ${id} runs through the name of the ${other}`);
        }
      }
    }
  });
  assert.deepEqual(wrong, []);
});

test('a small name that belongs to one step stands on the whole picture only then, on a phone or everywhere', async () => {
  const tooth = JSON.parse(await readFile(new URL('../src/pictures/tooth.json', import.meta.url), 'utf8'));
  const bacteria = async (width) => {
    const on = [];
    await heartIn({ width, picture: tooth }, async ({ frame }) => {
      await answer(frame, tooth.guess.answer);
      for (let k = 0; k <= 3; k++) {
        if (k) await press(frame);
        await free(frame);
        if ((await settled(frame)).names.includes('Bacteria')) on.push(k);
      }
    });
    return on;
  };
  assert.deepEqual([await bacteria(1200), await bacteria(390)], [[2], []]);
});

test('on a phone each letter on the model says its name and state to who hears the page', async () => {
  await heartIn({ width: 390 }, async ({ frame }) => {
    await answer(frame);
    await press(frame);
    await free(frame);
    const called = await frame.evaluate(() => [...document.querySelectorAll('.solid-name:not(.off)')].map((e) => e.getAttribute('aria-label')).sort());
    assert.deepEqual(called, ['Aortic valve open', 'Left atrium', 'Left ventricle', 'Mitral valve shut', 'Pulmonary valve open', 'Right atrium', 'Right ventricle', 'Tricuspid valve shut']);
  });
});

for (const [width, height] of [[1280, 580], [700, 520], [844, 390]]) test(`in a low window, ${width} by ${height}, no name lies on another at any step`, async () => {
  await heartIn({ width, height }, async ({ frame }) => {
    await answer(frame);
    for (let k = 0; k <= 5; k++) {
      if (k) await press(frame);
      await free(frame);
      const is = await settled(frame);
      assert.deepEqual([is.touch, is.out], [[], []], `step ${k}`);
    }
  });
});

test('turned round, a button turns it back; from behind, the next step does so by itself', async () => {
  await heartIn({}, async ({ frame }) => {
    await answer(frame);
    const back = now(frame).locator('.solid-front');
    const keys = async (n) => { for (let i = 0; i < n; i++) await now(frame).locator('.solid-canvas').press('ArrowRight'); };
    assert.equal(await back.isVisible(), false);
    await keys(5);
    await until(() => back.isVisible(), Boolean, 'the button');
    await back.click();
    await until(() => back.isVisible(), (is) => !is, 'the front');
    await keys(20);
    await until(() => back.isVisible(), Boolean, 'the button');
    await press(frame);
    await free(frame);
    const is = await settled(frame);
    assert.deepEqual([is.names.length, await back.isVisible()], [8, false]);
  });
});

test('when the browser takes the drawing away and does not give it back, the plain drawing comes at the same step, with its own words', async () => {
  await heartIn({}, async ({ frame }) => {
    await answer(frame);
    await press(frame);
    await free(frame);
    await frame.evaluate(() => document.querySelector('.solid-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await until(() => look(frame), (is) => !is.on && is.old, 'the plain drawing');
    assert.match(await now(frame).locator('.caption').first().textContent(), /a few drops stand for it/);
    await until(() => frame.locator('.scene-name[data-lit="true"]:visible').count(), (n) => n === 4, 'the four valves in yellow');
  });
});

test('the light falls on it from all round: the cut wall of the heart is pale', async () => {
  await heartIn({}, async ({ frame, tab }) => {
    await answer(frame);
    await settled(frame);
    const shot = (await now(frame).locator('.solid').screenshot()).toString('base64');
    const pale = await tab.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const at = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
      at.drawImage(image, 0, 0);
      const p = at.getImageData(0, 0, image.width, image.height).data;
      let n = 0;
      for (let i = 0; i < p.length; i += 4) if (p[i] > 235 && p[i + 1] > 205 && p[i + 1] < 232 && p[i + 2] > 190 && p[i] - p[i + 2] > 15) n++;
      return (4 * n) / p.length;
    }, shot);
    assert.ok(pale > 0.04, `${pale} of the picture is pale`);
  });
});
