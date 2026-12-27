// node --test page-tests/host-rig.js
//
// The 3D models: what a pose says is what the picture shows. Its names and arrows, what slides, flows, is gone or only half there,
// what is seen through; how large the picture and the model in it are; and when it is drawn at all. The scene is looked at as
// three.js has it, and what is drawn is counted at the graphics card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE } from '../src/lesson/rigguide.js';
import { client, results, useHost, openHost, show, now, press, at, primary, steady, claude, goTo, until, blockOf } from './harness.js';

useHost(['quicksort']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} }, openLinks: {} };
const CHAT = claude('light', { plain: true });
const FULL = { ...CHAT, displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// A small machine that has a bit of everything: a cart that slides on a board, a wheel, a wire loop, two balls and what joins them,
// a block behind a screen, and a leaning mast.
const machine = (over = {}) => ({
  type: 'rig',
  id: 'machine',
  title: 'The machine',
  view: [0, 20],
  parts: [
    { id: 'board', shape: 'box', size: [20, 0.3, 11], tone: 'wood' },
    { id: 'cart', parent: 'board', shape: 'box', size: [1.4, 1, 1], at: [-4, 0.65, 1.8], tone: 'blue' },
    { id: 'loop', parent: 'board', shape: 'ring', size: [2.4, 2.4, 0.3], hole: 0.8, at: [0, 1.4, -2], tone: 'copper' },
    { id: 'ball-a', parent: 'board', shape: 'sphere', size: [0.8, 0.8, 0.8], at: [-4.6, 2.6, -1], tone: 'red' },
    { id: 'ball-b', parent: 'board', shape: 'sphere', size: [0.8, 0.8, 0.8], at: [-2.2, 2.6, -1], tone: 'green' },
    { id: 'joint', parent: 'board', shape: 'cylinder', between: ['ball-a', 'ball-b'], thick: 0.25, tone: 'yellow' },
    { id: 'prize', parent: 'board', shape: 'box', size: [1, 1, 1], at: [3.6, 0.65, -1], tone: 'red' },
    { id: 'screen', parent: 'board', shape: 'box', size: [2.4, 2.4, 0.2], at: [3.6, 1.35, 1.4], tone: 'paper' },
    { id: 'mast', parent: 'board', shape: 'box', size: [0.3, 3, 0.3], tilt: [0, 0, 90], at: [0, 3.4, -2], tone: 'metal' },
  ],
  keyframes: [
    { t: 0, caption: 'All of it stands still.', names: { loop: 'the wire loop', 'ball-a': '' }, arrows: [{ on: 'cart', way: [1.5, 0, 0], says: 'pushed along' }] },
    { t: 2, caption: 'The cart has gone, and something runs.', slide: { cart: [3, 0, 0], 'ball-b': [1, 0, 0] }, flow: { loop: 1 }, half: ['joint'], hide: ['mast'], names: { loop: '' } },
    { t: 4, caption: 'Look behind the screen.', names: { prize: 'The prize' } },
  ],
  ...over,
});
const note = (n) => ({ type: 'note', id: `n${n}`, title: `Note ${n}`, text: 'A short note.', sources: [1] });

// Before the page has the lesson: keeps each scene and camera as they are made, and counts what the card is asked to draw. slow: how
// long the card takes for a picture, as far as the page can tell.
const spy = (frame, slow = 0) => frame.evaluate((ms) => {
  window.scenes = [];
  window.cameras = [];
  for (const [name, list] of [['Scene', window.scenes], ['PerspectiveCamera', window.cameras]]) {
    const Own = THREE[name];
    THREE[name] = class extends Own {
      constructor(...given) {
        super(...given);
        list.push(this);
      }
    };
  }
  window.pictures = 0; // how often a whole picture was begun: what is asked for in one go is one
  let counted = false;
  const proto = WebGL2RenderingContext.prototype;
  for (const name of ['drawElements', 'drawArrays']) {
    const own = proto[name];
    proto[name] = function (...given) {
      if (!counted) {
        counted = true;
        window.pictures += 1;
        queueMicrotask(() => (counted = false));
      }
      return own.apply(this, given);
    };
  }
  let since = 0;
  const fence = proto.fenceSync;
  proto.fenceSync = function (...given) {
    since = performance.now();
    return fence.apply(this, given);
  };
  proto.clientWaitSync = function () {
    return performance.now() - since < ms ? this.TIMEOUT_EXPIRED : this.ALREADY_SIGNALED;
  };
}, slow);

async function open(blocks, { slow = 0, context = FULL, ...rest } = {}) {
  const host = await openHost(CAPS, context, { width: 900, ...rest });
  await spy(host.frame, slow);
  await show(host, { example: 'quicksort', lesson: { blocks, keyPoints: undefined, image: undefined, pace: 'steps' } });
  await press(host.frame);
  return host;
}
async function openModel(over, how) {
  const host = await open([machine(over), note(1)], how);
  assert.equal(await at(host.frame), 'step-machine');
  await steady(host.frame);
  return host;
}
// The names there are, in the order of the pose, with what each has.
const names = (frame) => now(frame).locator('.rig-name').evaluateAll((all) => all.filter((n) => n.style.visibility !== 'hidden').map((n) => ({ text: n.textContent, first: n.classList.contains('first'), sign: n.querySelector('svg path')?.getAttribute('fill') ?? null })));
const next = (frame) => now(frame).getByRole('button', { name: 'Next pose' }).click();
// A part of the model as it is now: where its middle is, how much of it one sees, and which way its own y points.
const part = (frame, id) => frame.evaluate((name) => {
  const scene = window.scenes.find((s) => s.getObjectByName(name));
  const group = scene.getObjectByName(name);
  const middle = group.getWorldPosition(new THREE.Vector3());
  let seen = 0;
  group.traverseVisible((o) => o.isMesh && !o.userData.line && !o.userData.print && (seen = Math.max(seen, o.material.opacity)));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
  return { at: middle.toArray(), seen, up: up.toArray() };
}, id);
// The arrowheads that flow, and the dashes: where the ones that show are.
const meshes = (frame, flows) => frame.evaluate((flow) => {
  const found = [];
  window.scenes.forEach((scene) => scene.traverseVisible((o) => o.isMesh && Boolean(o.userData.flow) === flow && found.push(o.getWorldPosition(new THREE.Vector3()).toArray())));
  return found;
}, flows);
const drawnIn = async (frame, ms) => {
  const before = await frame.evaluate(() => window.pictures);
  await wait(ms);
  return (await frame.evaluate(() => window.pictures)) - before;
};
const near = (a, b, by = 0.02) => a.every((v, k) => Math.abs(v - b[k]) <= by);

test('the names a pose gives are in the picture, the first of them marked, each with a capital, and what an arrow says has a small arrow of its colour', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await openModel();
  assert.deepEqual((await names(frame)).sort((a, b) => b.first - a.first || a.text.localeCompare(b.text)), [
    { text: 'The wire loop', first: true, sign: null },
    { text: 'Ball a', first: false, sign: null },
    { text: 'Pushed along', first: false, sign: '#4fae8a' },
  ]);
  const marked = await now(frame).locator('.rig-name.first').evaluate((n) => getComputedStyle(n).backgroundColor);
  assert.equal(marked, 'rgb(255, 226, 122)');
  await next(frame);
  await steady(frame);
  assert.deepEqual((await names(frame)).map((n) => n.text), ['Loop'], 'the names and arrows are of their own pose');
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('a part slides, one that is left out goes, one between two others follows them, and is dashed where it is half there; tilt sets a part in at an angle', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await openModel();
  const cart = await part(frame, 'cart');
  const mast = await part(frame, 'mast');
  assert.ok(Math.abs(mast.up[0]) > 0.99, `a mast tilted by 90 degrees lies: ${mast.up}`);
  assert.equal(mast.seen, 1);
  // Between the balls: its middle is half way.
  const half = async () => {
    const [a, b] = [await part(frame, 'ball-a'), await part(frame, 'ball-b')];
    return [a.at[0], b.at[0], (a.at[0] + b.at[0]) / 2, a.at[1], a.at[2]];
  };
  const joint = () => frame.evaluate(() => {
    // It has no name of its own: the yellow meshes that show.
    const yellow = new THREE.Color('#fbd23c');
    const boxes = [];
    window.scenes.forEach((scene) => scene.traverseVisible((o) => {
      if (!o.isMesh || !o.material.color?.equals(yellow)) return;
      const box = new THREE.Box3().setFromObject(o, true);
      boxes.push([box.min.x, box.max.x]);
    }));
    return boxes.sort((a, b) => a[0] - b[0]);
  });
  const [whole, ...more] = await joint();
  const [ax, bx, mid] = await half();
  assert.equal(more.length, 0, 'one rod');
  assert.ok(Math.abs((whole[0] + whole[1]) / 2 - mid) < 0.02 && whole[0] > ax && whole[1] < bx, `${whole} is between ${ax} and ${bx}`);

  await next(frame);
  await steady(frame);
  assert.ok(near((await part(frame, 'cart')).at, [cart.at[0] + 3, cart.at[1], cart.at[2]]), 'the cart went by what the pose says');
  assert.equal((await part(frame, 'mast')).seen, 0, 'the mast is gone');
  const dashes = await joint();
  const [ax2, bx2] = await half();
  assert.ok(Math.abs(bx2 - bx - 1) < 0.02);
  assert.ok(dashes.length >= 3 && dashes.length % 2 === 1, `${dashes.length} dashes`);
  assert.ok(dashes.every(([, end], k) => !dashes[k + 1] || dashes[k + 1][0] - end > 0.03), `with room between them: ${JSON.stringify(dashes)}`);
  assert.ok(dashes[0][0] > ax2 && dashes.at(-1)[1] < bx2 && dashes.at(-1)[1] - dashes[0][0] > whole[1] - whole[0] + 0.8, 'and they go all the way, longer than before');

  await next(frame);
  await steady(frame);
  assert.equal((await part(frame, 'mast')).seen, 1, 'it was gone in that pose only');
  assert.ok(near((await part(frame, 'cart')).at, [cart.at[0] + 3, cart.at[1], cart.at[2]]), 'a slide stays until it is changed');
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('what stands before the part a pose names is seen through in that pose, and in no other', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel();
  assert.equal((await part(frame, 'screen')).seen, 1);
  await next(frame);
  await next(frame);
  await steady(frame);
  const [screen, prize] = [await part(frame, 'screen'), await part(frame, 'prize')];
  assert.ok(screen.seen > 0.2 && screen.seen < 0.6, `the screen: ${screen.seen}`);
  assert.equal(prize.seen, 1);
  assert.deepEqual((await names(frame)).map((n) => n.text), ['The prize']);
  await tab.close();
});

test('an arrow goes from the side of its part the way the lesson says, and shows through what is before it', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel({ keyframes: [{ t: 0, caption: 'Pushed.', arrows: [{ on: 'prize', way: [0, 1.5, 0] }] }, { t: 1, caption: 'Not pushed.' }] });
  const arrow = () => frame.evaluate(() => {
    const push = new THREE.Color('#4fae8a');
    const found = { box: null, through: 0 };
    window.scenes.forEach((scene) => scene.traverseVisible((o) => {
      if (!o.isMesh || !o.material.color?.equals(push)) return;
      if (o.userData.through) found.through += Number(o.material.depthFunc === THREE.GreaterDepth && o.material.opacity > 0.2);
      else found.box = new THREE.Box3().setFromObject(o, true);
    }));
    return found.box && { from: found.box.min.y, to: found.box.max.y, through: found.through };
  });
  const top = (await part(frame, 'prize')).at[1] + 0.5;
  const is = await arrow();
  assert.ok(is.from >= top && is.from < top + 0.2 && Math.abs(is.to - is.from - 1.5) < 0.05, JSON.stringify([top, is]));
  assert.equal(is.through, 1);
  await next(frame);
  assert.equal(await arrow(), null, 'an arrow is of its own pose');
  await tab.close();
});

test('what flows glides on by itself, three heads to a ring, 30 pictures a second at most; it stands still for less motion, out of sight, and where nothing flows nothing is drawn', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await openModel();
  assert.equal(await drawnIn(frame, 600), 0, 'nothing changes, nothing is drawn');
  assert.equal((await meshes(frame, true)).length, 0);
  await next(frame);
  await steady(frame);
  const before = await meshes(frame, true);
  assert.equal(before.length, 3);
  assert.equal(await drawnIn(frame, 600), 0, 'for less motion it stands still');
  assert.deepEqual(await meshes(frame, true), before);
  // Played, it moves for less motion too: it is what was asked for.
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  await until(async () => near((await meshes(frame, true))[0], before[0], 0.05), (same) => !same, 'the arrowheads to glide');
  const often = await drawnIn(frame, 1000);
  assert.ok(often >= 2 && often <= 31, `${often} pictures in a second`);
  // All the way round they keep apart, and stay on the ring.
  const ring = (await part(frame, 'loop')).at;
  for (const [x, y] of await meshes(frame, true)) assert.ok(Math.abs(Math.hypot(x - ring[0], y - ring[1]) - 1.08) < 0.35, `${x}, ${y} is on the ring round ${ring}`);
  // Another step is open: nobody sees it.
  await frame.evaluate(() => document.activeElement?.blur());
  await frame.locator('body').press('Alt+ArrowRight');
  await until(() => at(frame), (id) => id === 'step-n1', 'the next step');
  await steady(frame);
  await wait(200);
  assert.equal(await drawnIn(frame, 600), 0, 'out of sight nothing is drawn');
  await frame.locator('body').press('Alt+ArrowLeft');
  await until(() => drawnIn(frame, 300), (n) => n > 0, 'it to go on as one comes back');
  // Its card is there, but far down the page.
  const far = (px) => now(frame).locator('.rig-stage').evaluate((stage, by) => (stage.style.marginTop = by), px);
  await far('4000px');
  await wait(200);
  assert.equal(await drawnIn(frame, 600), 0, 'scrolled out of sight nothing is drawn');
  const asked = await frame.evaluate(() => new Promise((done) => {
    const own = window.requestAnimationFrame;
    let times = 0;
    window.requestAnimationFrame = (go) => ((times += 1), own(go));
    setTimeout(() => {
      window.requestAnimationFrame = own;
      done(times);
    }, 400);
  }));
  assert.equal(asked, 0, 'and nothing waits for the next frame');
  await far('');
  await until(() => drawnIn(frame, 300), (n) => n > 0, 'it to go on as it comes into sight');
  // The tab is hidden.
  await frame.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(100);
  assert.equal(await drawnIn(frame, 600), 0, 'nor in a hidden tab');
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('on a slow device the shadow gets coarser and what flows stands still, and the names stay', { timeout: 60000 }, async () => {
  const shadow = (frame) => frame.evaluate(() => {
    let dots = 0;
    window.scenes.forEach((scene) => scene.traverse((o) => o.isDirectionalLight && o.castShadow && (dots = o.shadow.mapSize.x)));
    return dots;
  });
  for (const [slow, dots, flows] of [[0, 1024, true], [120, 512, false]]) {
    const { tab, frame } = await openModel({}, { slow });
    await tab.emulateMedia({ reducedMotion: 'no-preference' });
    await next(frame);
    for (let k = 0; k < 4; k++) {
      await now(frame).locator('.rig-canvas').press('ArrowRight');
      await wait(250);
    }
    assert.equal(await shadow(frame), dots, `${slow} ms a picture`);
    assert.equal((await drawnIn(frame, 500)) > 0, flows, `${slow} ms a picture`);
    assert.deepEqual((await names(frame)).map((n) => n.text), ['Loop']);
    await tab.close();
  }
});

test('the card stands there with its words and its buttons before the model is made', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, FULL, { width: 900 });
  const { tab, frame } = host;
  await frame.evaluate(() => {
    window.first = null;
    new MutationObserver(() => {
      const stage = document.querySelector('#step-machine[data-state="now"] .rig-stage');
      if (!stage || window.first) return;
      const step = stage.closest('.step');
      window.first = {};
      // In the first frame the card is seen in.
      requestAnimationFrame(() => (window.first = { drawn: stage.dataset.drawn ?? null, caption: step.querySelector('.rig-caption .now')?.textContent, buttons: step.querySelectorAll('.rig-poses-acts button').length }));
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
  });
  await show(host, { example: 'quicksort', lesson: { blocks: [machine(), note(1)], keyPoints: undefined, image: undefined, pace: 'steps' } });
  await press(frame);
  await steady(frame);
  assert.deepEqual(await frame.evaluate(() => window.first), { drawn: null, caption: 'All of it stands still.', buttons: 2 });
  assert.equal(await now(frame).locator('.rig-stage').getAttribute('data-drawn'), 'true');
  await tab.close();
});

test('a model as the guide shows one goes through teach and is played to its end, with the names of each pose', { timeout: 90000 }, async () => {
  const { args } = results.quicksort;
  const lesson = { ...args.lesson, blocks: [EXAMPLE, ...args.lesson.blocks] };
  const result = await client.callTool({ name: 'teach', arguments: { ...args, lesson } });
  assert.notEqual(result.isError, true, result.content?.[0]?.text);
  results.crank = { args: { ...args, lesson }, result };
  const host = await openHost(CAPS, FULL, { width: 900 });
  const { tab, frame, seen } = host;
  await show(host, { example: 'crank', lesson: { pace: 'steps' } });
  await press(frame);
  await goTo(frame, 'crank');
  for (const [k, pose] of EXAMPLE.keyframes.entries()) {
    if (k) await next(frame);
    await steady(frame);
    const capital = (text) => text[0].toUpperCase() + text.slice(1);
    const given = Object.entries(pose.names ?? {}).map(([id, says]) => capital(says || id));
    const said = (pose.arrows ?? []).map((a) => a.says);
    const there = (await names(frame)).map((n) => n.text);
    assert.deepEqual(said.filter((text) => !there.includes(text)), [], `pose ${k + 1}: what its arrows say`);
    const others = there.filter((text) => !said.includes(text));
    if (given.length) assert.deepEqual(others.sort(), given.sort(), `pose ${k + 1}`);
    else assert.ok(others.length <= 3 && others.every((text) => pose.caption.toLowerCase().includes(text.toLowerCase()) && !pose.arrows?.some((a) => capital(a.on) === text)), `pose ${k + 1}: ${others}`);
  }
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('a field of a pose that can’t be read costs only itself: the model is there with all the rest', { timeout: 60000 }, async () => {
  const wrong = machine();
  wrong.keyframes[0] = { ...wrong.keyframes[0], names: { loop: 'the wire loop', nobody: 'Nobody' }, flow: { cart: 7 }, view: 'left' };
  const { tab, frame, seen } = await open([wrong, note(1)]);
  await steady(frame);
  const said = (await names(frame)).map((n) => n.text);
  assert.ok(said.includes('The wire loop') && said.includes('Pushed along') && !said.includes('Nobody'), said.join());
  assert.equal(await now(frame).locator('.rig-canvas').count(), 1);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('the look, light or dark, is followed while the picture stands there: its line, its squares and its light change', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel();
  const look = () => frame.evaluate(() => {
    const found = {};
    window.scenes.forEach((scene) => scene.traverse((o) => {
      if (o.userData.line) found.line = o.material.uniforms.color.value.getHexString();
      if (o.isHemisphereLight) found.light = o.intensity;
      if (o.material?.uniforms?.square) found.squares = o.material.uniforms.color.value.getHexString();
    }));
    return found;
  });
  const light = await look();
  const before = await frame.evaluate(() => window.pictures);
  await frame.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await until(() => frame.evaluate(() => window.pictures), (n) => n > before, 'it to be drawn anew');
  const dark = await look();
  for (const key of ['line', 'squares', 'light']) assert.notEqual(dark[key], light[key], key);
  await tab.close();
});

// How much of the picture the model takes, across and up, from the corners of its parts; and whether any is out of it.
const taken = (frame, but) => frame.evaluate((without) => {
  const scene = window.scenes.find((s) => s.getObjectByName('cart'));
  const camera = window.cameras.at(-1);
  const [low, high] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  scene.traverseVisible((o) => {
    let own = o;
    while (own && !own.name) own = own.parent;
    if (!o.isMesh || !own || own.name === without || o.userData.line) return;
    const { position } = o.geometry.attributes;
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 3) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).project(camera);
      [p.x, p.y].forEach((v, k) => {
        low[k] = Math.min(low[k], v);
        high[k] = Math.max(high[k], v);
      });
    }
  });
  return { low, high, wide: (high[0] - low[0]) / 2, tall: (high[1] - low[1]) / 2 };
}, but);

for (const [width, height, tallest] of [[900, 860, 430], [1866, 860, 430], [390, 844, 300]]) {
  test(`in a window of ${width} by ${height} the picture is as large as leaves its words and Play in view, and the model fills it`, { timeout: 60000 }, async () => {
    const host = await openHost(CAPS, FULL, { width, height, touch: width < 600 });
    const { tab, frame } = host;
    await tab.setViewportSize({ width: Math.max(width, 800), height });
    await spy(frame);
    await show(host, { example: 'quicksort', lesson: { blocks: [machine(), note(1)], keyPoints: undefined, image: undefined, pace: 'steps' } });
    await press(frame);
    await steady(frame);
    const box = async (what) => what.evaluate((e) => e.getBoundingClientRect().toJSON());
    const [stage, play] = [await box(now(frame).locator('.rig-stage')), await box(primary(frame))];
    assert.ok(stage.height <= tallest + 1 && stage.height >= tallest * 0.85, `the picture is ${stage.height} high`);
    assert.ok(stage.top >= 0 && play.bottom <= height, `the picture from ${stage.top}, Play down to ${play.bottom}`);
    const is = await taken(frame, 'board');
    for (const k of [0, 1]) assert.ok(is.low[k] >= -1 && is.high[k] <= 1, `all of it is in the picture: ${JSON.stringify(is)}`);
    assert.ok(Math.max(is.wide, is.tall) >= 0.68, `it fills the picture: ${JSON.stringify(is)}`);
    await tab.close();
  });
}

test('a model is first seen from the side the lesson gives, and else from its own', { timeout: 60000 }, async () => {
  const from = (frame) => frame.evaluate(() => {
    const way = window.cameras.at(-1).getWorldDirection(new THREE.Vector3()).negate();
    return [(Math.atan2(way.x, way.z) * 180) / Math.PI, (Math.asin(way.y) * 180) / Math.PI].map(Math.round);
  });
  for (const [view, sees] of [[[-40, 60], [-40, 60]], [undefined, [29, 23]]]) {
    const { tab, frame } = await openModel({ view });
    assert.deepEqual(await from(frame), sees);
    await tab.close();
  }
});

test('a long wire that goes far past everything else runs out of the picture, and is paler towards that end', { timeout: 60000 }, async () => {
  const wire = { id: 'wire', parent: 'board', shape: 'cylinder', size: [0.3, 24, 0.3], at: [0, 12, 0], tone: 'copper' };
  const base = machine();
  const { tab, frame } = await openModel({ parts: [...base.parts, wire], keyframes: [{ t: 0, caption: 'A wire.', names: { wire: '' } }, { t: 1, caption: 'Still a wire.' }] });
  const is = await frame.evaluate(() => {
    const scene = window.scenes.find((s) => s.getObjectByName('wire'));
    const end = new THREE.Vector3(0, 12, 0).applyMatrix4(scene.getObjectByName('wire').matrixWorld).project(window.cameras.at(-1));
    let ends = 0;
    scene.getObjectByName('wire').traverse((o) => o.userData.line && (ends = o.material.uniforms.ends.value.filter((e) => e.w > 0).length));
    return { end: end.y, ends };
  });
  assert.ok(is.end > 1.2, `its end is out of the picture: ${is.end}`);
  assert.equal(is.ends, 1, 'the far end fades, and not the one on the board');
  const rest = await taken(frame, 'wire');
  assert.ok(Math.max(rest.wide, rest.tall) >= 0.6, `the rest is as large as without it: ${JSON.stringify(rest)}`);
  await tab.close();
});

test('two models in a lesson each have their own drawing; one that leaves the page gives it back, and has it again when it returns', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await open([machine(), { ...machine(), id: 'second', title: 'The second' }, note(1)]);
  await steady(frame);
  await goTo(frame, 'second');
  await steady(frame);
  assert.equal(await frame.locator('.rig-stage[data-drawn]').count(), 2);
  const lost = () => frame.evaluate(() => (window.stage ??= document.querySelector('#step-second .rig-stage')).querySelector('canvas').getContext('webgl2').isContextLost());
  assert.equal(await lost(), false);
  await frame.evaluate(() => {
    window.place = window.stage.parentNode;
    window.after = window.stage.nextSibling;
    window.stage.remove();
  });
  await until(lost, (is) => is, 'the drawing to be given back');
  const before = await frame.evaluate(() => window.pictures);
  await frame.evaluate(() => window.place.insertBefore(window.stage, window.after));
  await until(lost, (is) => !is, 'the drawing to be there again');
  await until(() => frame.evaluate(() => window.pictures), (n) => n > before, 'the model to be drawn again');
  assert.deepEqual((await names(frame)).length, 3);
  assert.deepEqual(seen.errors.filter((e) => !/context/i.test(e)), []);
  await tab.close();
});
