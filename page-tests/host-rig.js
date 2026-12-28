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
// long the card takes for a picture, as far as the page can tell; without it the page can't tell, as other tests may keep this machine busy.
const spy = (frame, slow = null) => frame.evaluate((ms) => {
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
  // The clock says that a picture took so long, however busy this machine is.
  const clock = performance.now.bind(performance);
  let [since, says] = [0, null];
  performance.now = () => says ?? clock();
  const fence = proto.fenceSync;
  proto.fenceSync = function (...given) {
    since = clock();
    if (ms !== null) says = since;
    return fence.apply(this, given);
  };
  proto.clientWaitSync = function () {
    if (ms === null) return this.WAIT_FAILED;
    if (clock() - since < ms) return this.TIMEOUT_EXPIRED;
    says = since + ms;
    queueMicrotask(() => (says = null));
    return this.ALREADY_SIGNALED;
  };
}, slow);

async function open(blocks, { slow = null, context = FULL, ...rest } = {}) {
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
// The arrowheads that flow: where the ones that show are.
const heads = (frame) => frame.evaluate(() => {
  const found = [];
  window.scenes.forEach((scene) => scene.traverseVisible((o) => o.userData.dart && found.push(o.getWorldPosition(new THREE.Vector3()).toArray())));
  return found;
});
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

test('an arrow goes from the side of its part the way the lesson says, and is drawn whole over what is before it', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel({ keyframes: [{ t: 0, caption: 'Pushed.', arrows: [{ on: 'prize', way: [1.5, 0, 0] }] }, { t: 1, caption: 'Not pushed.' }] });
  const arrow = () => frame.evaluate(() => {
    const push = new THREE.Color('#4fae8a');
    let box = null;
    window.scenes.forEach((scene) => scene.traverseVisible((o) => o.isMesh && o.material.color?.equals(push) && (box = new THREE.Box3().setFromObject(o, true))));
    return box && { from: box.min.x, to: box.max.x, middle: box.getCenter(new THREE.Vector3()).project(window.cameras.at(-1)).toArray() };
  });
  const edge = (await part(frame, 'prize')).at[0] + 0.5;
  const is = await arrow();
  assert.ok(is.from >= edge && is.from < edge + 0.2 && Math.abs(is.to - is.from - 1.5) < 0.05, JSON.stringify([edge, is]));
  // The screen stands right before it. In the picture there is the arrow's green all the same, as strong as anywhere.
  assert.equal((await part(frame, 'screen')).seen, 1);
  const png = await now(frame).locator('.rig-canvas').screenshot();
  const [r, g, b] = await tab.evaluate(async ([b64, x, y]) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const sheet = new OffscreenCanvas(img.width, img.height).getContext('2d');
    sheet.drawImage(img, 0, 0);
    return [...sheet.getImageData(Math.round(((x + 1) / 2) * img.width), Math.round(((1 - y) / 2) * img.height), 1, 1).data];
  }, [png.toString('base64'), ...is.middle]);
  assert.ok(g - r > 50 && g > b, `green in the middle of the arrow: ${[r, g, b]}`);
  await next(frame);
  assert.equal(await arrow(), null, 'an arrow is of its own pose');
  await tab.close();
});

test('what flows glides on by itself, three heads to a ring, 30 pictures a second at most; it stands still for less motion, out of sight, and where nothing flows nothing is drawn', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await openModel();
  assert.equal(await drawnIn(frame, 600), 0, 'nothing changes, nothing is drawn');
  assert.equal((await heads(frame)).length, 0);
  await next(frame);
  await steady(frame);
  const before = await heads(frame);
  assert.equal(before.length, 3);
  assert.equal(await drawnIn(frame, 600), 0, 'for less motion it stands still');
  assert.deepEqual(await heads(frame), before);
  // Played, it moves for less motion too: it is what was asked for.
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  await until(async () => near((await heads(frame))[0], before[0], 0.05), (same) => !same, 'the arrowheads to glide');
  const often = await drawnIn(frame, 1000);
  assert.ok(often >= 2 && often <= 31, `${often} pictures in a second`);
  // All the way round they keep apart, and stay on the ring.
  const ring = (await part(frame, 'loop')).at;
  for (const [x, y] of await heads(frame)) assert.ok(Math.abs(Math.hypot(x - ring[0], y - ring[1]) - 1.08) < 0.35, `${x}, ${y} is on the ring round ${ring}`);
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

// Where the arrow of the pose is, from its tail to its tip, and how far its tail is from the nearest point of a part.
const arrowAt = (frame, id) => frame.evaluate((name) => {
  const push = new THREE.Color('#4fae8a');
  const scene = window.scenes.find((s) => s.getObjectByName(name));
  let ends = null;
  scene.traverseVisible((o) => {
    if (!o.isMesh || !o.material.color?.equals(push)) return;
    o.geometry.computeBoundingBox();
    ends = [o.geometry.boundingBox.min.y, o.geometry.boundingBox.max.y].map((y) => o.localToWorld(new THREE.Vector3(0, y, 0)));
  });
  let least = Infinity;
  const point = new THREE.Vector3();
  scene.getObjectByName(name).traverse((o) => {
    if (!o.isMesh || o.userData.line) return;
    const { position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) least = Math.min(least, point.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).distanceTo(ends[0]));
  });
  return { from: ends[0].toArray(), to: ends[1].toArray(), off: least };
}, id);

test('an arrow on a hand starts on its skin, at the thumb where its words say so, at the fingertips, or in the palm', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 6], tone: 'wood' }, { id: 'hand', parent: 'board', shape: 'hand', kind: 'right open', size: [4.5, 1.25, 2.6], at: [0, 1.6, 0] }];
  const { tab, frame } = await openModel({ parts, keyframes: ['Thumb up', 'Fingers up', 'Out of the palm'].map((says, t) => ({ t, caption: says, arrows: [{ on: 'hand', way: [0, 1.2, 0], says }] })) });
  const found = [];
  for (let k = 0; k < 3; k++) {
    if (k) await next(frame);
    await steady(frame);
    found.push(await arrowAt(frame, 'hand'));
  }
  for (const [k, { off }] of found.entries()) assert.ok(off < 0.15, `arrow ${k + 1} starts ${off} from the hand`);
  const [thumb, fingers, palm] = found.map(({ from }) => from);
  assert.ok(thumb[2] > palm[2] + 0.6, `the thumb is at the side: ${JSON.stringify({ thumb, palm })}`);
  assert.ok(fingers[0] > palm[0] + 1.5 && fingers[0] > thumb[0] + 0.8, `the fingertips are out in front: ${JSON.stringify({ thumb, fingers, palm })}`);
  await tab.close();
});

test('an arrow on a long part starts where it is free, if what stands before the middle would hide it', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 6], tone: 'wood' }, { id: 'bar', parent: 'board', shape: 'box', size: [8, 0.4, 0.4], at: [0, 1, -1], tone: 'blue' }, { id: 'wall', parent: 'board', shape: 'box', size: [3, 4, 0.3], at: [0, 2.1, 1], tone: 'red' }];
  const keyframes = [{ t: 0, caption: 'Pushed up.', arrows: [{ on: 'bar', way: [0, 1.5, 0] }] }, { t: 1, caption: 'Still.' }];
  for (const [there, middle] of [[parts, false], [parts.slice(0, 2), true]]) {
    const { tab, frame } = await openModel({ parts: there, keyframes });
    const { from } = await arrowAt(frame, 'bar');
    assert.ok(middle ? Math.abs(from[0]) < 0.05 : Math.abs(from[0]) > 1.6, `from ${from}`);
    assert.ok(Math.abs(from[0]) < 4 && Math.abs(from[1] - 1.2) < 0.1, 'on the bar');
    await tab.close();
  }
});

test('rods that go on from one another are one way for what flows: few arrowheads, evenly apart, however many rods there are', { timeout: 60000 }, async () => {
  // A chain of ten rods between small balls, and a long rod beside it.
  const balls = Array.from({ length: 11 }, (_, k) => ({ id: `b${k}`, parent: 'board', shape: 'sphere', size: [0.3, 0.3, 0.3], at: [k - 5, 1, 0], tone: 'yellow' }));
  const rods = Array.from({ length: 10 }, (_, k) => ({ id: `r${k}`, shape: 'cylinder', between: k % 2 ? [`b${k + 1}`, `b${k}`] : [`b${k}`, `b${k + 1}`], thick: 0.26, tone: 'yellow' }));
  const flow = Object.fromEntries(rods.map((r, k) => [r.id, k % 2 ? -1 : 1]));
  const { tab, frame, seen } = await openModel({ parts: [{ id: 'board', shape: 'box', size: [12, 0.3, 7], tone: 'wood' }, ...balls, ...rods], keyframes: [{ t: 0, caption: 'The chain runs.', flow }, { t: 1, caption: 'It stands.' }] });
  const all = (await heads(frame)).map(([x]) => x).sort((a, b) => a - b);
  assert.ok(all.length >= 2 && all.length <= 4, `${all.length} arrowheads on ten rods`);
  const apart = all.slice(1).map((x, k) => x - all[k]);
  assert.ok(Math.min(...apart) > 2 && Math.max(...apart) - Math.min(...apart) < 0.3, `evenly: ${all}`);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('an arrowhead that flows is a dart from its side; seen from its tip it is a coin with a dot, and from its tail one with a cross', { timeout: 60000 }, async () => {
  const wire = (way) => [{ id: 'board', shape: 'box', size: [6, 0.3, 6], tone: 'wood' }, { id: 'wire', parent: 'board', shape: 'cylinder', size: [0.3, 4, 0.3], tilt: way, at: [0, 2.4, 0], tone: 'copper' }];
  for (const [tilt, flow, sees] of [[[0, 0, 90], 1, 'dart'], [[90, 0, 0], 1, 'tip'], [[90, 0, 0], -1, 'tail']]) {
    const { tab, frame } = await openModel({ view: [0, 5], parts: wire(tilt), keyframes: [{ t: 0, caption: 'It runs.', flow: { wire: flow } }, { t: 1, caption: 'It stands.' }] });
    const shows = await frame.evaluate(() => {
      const found = [];
      window.scenes.forEach((scene) => scene.traverseVisible((o) => o.userData.dart && found.push(['dart', 'tip', 'tail'].filter((k) => o.userData[k].visible).join())));
      return found;
    });
    assert.ok(shows.length && shows.every((is) => is === sees), `${sees}: ${shows}`);
    await tab.close();
  }
});

test('what flows in a wire that runs through another part is seen on the skin of that, all along it, and stays on the wire where that is bare', { timeout: 60000 }, async () => {
  const parts = [
    { id: 'board', shape: 'box', size: [9, 0.3, 5], tone: 'wood' },
    { id: 'wire', parent: 'board', shape: 'cylinder', size: [0.2, 8, 0.2], tilt: [0, 0, 90], at: [0, 1.6, 0], tone: 'copper' },
    { id: 'sleeve', parent: 'board', shape: 'box', size: [4.6, 1.1, 1.1], at: [-1.7, 1.6, 0], tone: 'yellow' },
  ];
  const { tab, frame, seen } = await openModel({ view: [20, 30], parts, keyframes: [{ t: 0, caption: 'It runs.', flow: { wire: 1 } }, { t: 1, caption: 'It stands.' }] });
  // From the eye to the middle of each arrowhead: what stands before it, and how far it is from the wire.
  const all = await frame.evaluate(() => {
    const [scene, camera] = [window.scenes.find((s) => s.getObjectByName('sleeve')), window.cameras.at(-1)];
    const eye = camera.getWorldPosition(new THREE.Vector3());
    const wire = scene.getObjectByName('wire').getWorldPosition(new THREE.Vector3());
    const ray = new THREE.Raycaster();
    const solids = ['wire', 'sleeve'].flatMap((id) => {
      const its = [];
      scene.getObjectByName(id).traverseVisible((o) => o.isMesh && !o.userData.line && !o.userData.flow && its.push(o));
      return its;
    });
    const found = [];
    scene.traverseVisible((o) => {
      if (!o.userData.dart) return;
      const at = o.getWorldPosition(new THREE.Vector3());
      ray.set(eye, at.clone().sub(eye).normalize());
      found.push({ x: at.x - wire.x, off: Math.hypot(at.y - wire.y, at.z - wire.z), hidden: ray.intersectObjects(solids, false).some((hit) => hit.distance < at.distanceTo(eye)) });
    });
    return found;
  });
  const [inside, bare] = [all.filter(({ x }) => x < 0.4), all.filter(({ x }) => x > 1.2)];
  assert.ok(inside.length && bare.length, JSON.stringify(all));
  assert.ok(all.every(({ hidden }) => !hidden), JSON.stringify(all));
  assert.ok(inside.every(({ off }) => off > 0.5) && bare.every(({ off }) => off < 0.5), JSON.stringify(all));
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('who hears the page is told of the parts that the poses name or the captions speak of, as they are called there, and not of what only holds them', { timeout: 60000 }, async () => {
  const label = async (over) => {
    const { tab, frame } = await openModel(over);
    const is = await now(frame).locator('.rig-canvas').getAttribute('aria-label');
    await tab.close();
    return is;
  };
  assert.equal(await label(), '3D model, The machine. It shows Cart, Loop, Ball a, The prize, Screen. Drag or use the arrow keys to turn it.');
  const parts = [{ id: 'foot', shape: 'box', size: [3, 0.4, 3], tone: 'wood' }, { id: 'post', parent: 'foot', shape: 'cylinder', size: [0.4, 2, 0.4], at: [0, 1.2, 0], tone: 'metal' }];
  assert.match(await label({ parts, keyframes: [{ t: 0, caption: 'It stands.' }, { t: 1, caption: 'It stands on.' }] }), /It shows Foot, Post\. /, 'of a model that nothing is said of, all of them');
});

test('a name keeps off the letter of a ball in the very picture in which that ball has turned round', { timeout: 60000 }, async () => {
  const parts = [
    { id: 'board', shape: 'box', size: [16, 0.3, 9], tone: 'wood' },
    { id: 'large', parent: 'board', shape: 'atom', kind: 'C', size: [8, 8, 8], at: [0, 4.4, -1], axis: 'y' },
    { id: 'bead', parent: 'board', shape: 'sphere', size: [0.7, 0.7, 0.7], at: [0, 2.9, 3.9], tone: 'yellow' },
  ];
  const { tab, frame, seen } = await openModel({ parts, keyframes: [{ t: 0, caption: 'It stands.', names: { large: 'It' } }, { t: 1, caption: 'It has turned.', joints: { large: 180 }, names: { bead: 'A bead' } }] });
  await next(frame);
  await steady(frame);
  const [letter, name] = await frame.evaluate(() => {
    const [scene, camera] = [window.scenes.find((s) => s.getObjectByName('bead')), window.cameras.at(-1)];
    const canvas = document.querySelector('.step[data-state=now] .rig-canvas').getBoundingClientRect();
    let sheet;
    scene.getObjectByName('large').traverse((o) => o.userData.print && (sheet = o));
    const spots = sheet.userData.corners[0].map((at) => sheet.localToWorld(new THREE.Vector3(...at)).project(camera)).map(({ x, y }) => [canvas.left + ((x + 1) / 2) * canvas.width, canvas.top + ((1 - y) / 2) * canvas.height]);
    const tag = [...document.querySelectorAll('.step[data-state=now] .rig-name')].find((n) => n.textContent === 'A bead').getBoundingClientRect();
    return [[0, 1].flatMap((k) => [Math.min(...spots.map((p) => p[k])), Math.max(...spots.map((p) => p[k]))]), [tag.left, tag.right, tag.top, tag.bottom]];
  });
  assert.ok(letter[1] - letter[0] > 30 && letter[3] - letter[2] > 30, `the letter is there to read: ${letter}`);
  assert.ok(name[1] <= letter[0] || letter[1] <= name[0] || name[3] <= letter[2] || letter[3] <= name[2], `the name ${name} is not on the letter ${letter}`);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('a spring between two parts ends where it comes to them, not inside', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [6, 0.4, 4], tone: 'wood' }, { id: 'block', parent: 'board', shape: 'box', size: [2, 1.2, 2], at: [0, 3, 0], tone: 'red' }, { id: 'coil', shape: 'spring', between: ['board', 'block'], thick: 0.8, tone: 'copper' }];
  const { tab, frame } = await openModel({ parts, keyframes: [{ t: 0, caption: 'Up.' }, { t: 1, caption: 'Down.', slide: { block: [0, -0.8, 0] } }] });
  const ends = () => frame.evaluate(() => {
    const box = new THREE.Box3();
    const copper = new THREE.Color('#de8662');
    window.scenes.forEach((scene) => scene.traverseVisible((o) => {
      if (!o.isMesh || !o.material.color?.equals(copper)) return;
      const line = o.children.splice(0); // its ink line is wider than it is
      box.expandByObject(o, true);
      o.children.push(...line);
    }));
    return [box.min.y, box.max.y];
  });
  for (const top of [2.4, 1.6]) {
    const [from, to] = await ends();
    assert.ok(Math.abs(from - 0.2) < 0.06 && Math.abs(to - top) < 0.06, `from ${from} to ${to}, between 0.2 and ${top}`);
    if (top < 2) break;
    await next(frame);
    await steady(frame);
  }
  await tab.close();
});

test('the line of a wheel’s name ends on its rim, off what sits at its middle, and at the same place as it turns', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [6, 0.3, 4], tone: 'wood' }, { id: 'wheel', parent: 'board', shape: 'wheel', size: [4, 4, 0.4], at: [0, 2.4, 0], axis: 'z', tone: 'blue' }, { id: 'hub', parent: 'wheel', shape: 'cylinder', size: [1.6, 1, 1.6], at: [0, 0, 0.6], tilt: [90, 0, 0], tone: 'red' }];
  const { tab, frame } = await openModel({ view: [10, 10], parts, keyframes: [{ t: 0, caption: 'The wheel.', names: { wheel: '' } }, { t: 1, caption: 'It turns.', joints: { wheel: 50 }, names: { wheel: '' } }] });
  const from = () => frame.evaluate(() => {
    const dot = [...document.querySelectorAll('.step[data-state="now"] .rig-lines g')].find((g) => g.style.display !== 'none').querySelector('circle');
    const { clientWidth: w, clientHeight: h } = document.querySelector('.step[data-state="now"] .rig-canvas');
    const wheel = window.scenes.find((s) => s.getObjectByName('wheel')).getObjectByName('wheel').getWorldPosition(new THREE.Vector3());
    const [x, y] = [(Number(dot.getAttribute('cx')) / w) * 2 - 1, 1 - (Number(dot.getAttribute('cy')) / h) * 2];
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x, y), window.cameras.at(-1));
    return ray.ray.distanceToPoint(wheel);
  });
  const first = await from();
  assert.ok(first > 1.5 && first < 2.05, `${first} from its middle`);
  await next(frame);
  await steady(frame);
  assert.ok(Math.abs((await from()) - first) < 0.15);
  await tab.close();
});

test('an arrow that shows a turn goes round its part, the way that turns next, or round the axis the lesson gives', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 4], tone: 'wood' }, { id: 'wheel', parent: 'board', shape: 'wheel', size: [3, 3, 0.4], at: [-2.4, 2, 0], axis: 'z', tone: 'blue' }, { id: 'block', parent: 'board', shape: 'box', size: [1.4, 1.4, 1.4], at: [2.4, 1.2, 0], tone: 'red' }];
  const { tab, frame, seen } = await openModel({ view: [0, 10], parts, keyframes: [{ t: 0, caption: 'It turns.', arrows: [{ on: 'wheel', kind: 'turn', says: 'Turns' }] }, { t: 1, caption: 'And this.', joints: { wheel: -90 }, arrows: [{ on: 'block', kind: 'turn', way: [0, 1, 0], says: 'Round' }] }] });
  // Its points: round where, how far off, how much of a turn from its tail to its tip, and which way.
  const ring = () => frame.evaluate(() => {
    const move = new THREE.Color('#f6c945');
    const box = new THREE.Box3();
    window.scenes.forEach((scene) => scene.traverseVisible((o) => o.isMesh && !o.userData.through && o.material.color?.equals(move) && box.expandByObject(o, true)));
    return [box.min.toArray(), box.max.toArray()];
  });
  const wheel = await part(frame, 'wheel');
  const [low, high] = await ring();
  assert.ok(high[1] > wheel.at[1] + 1.5 && high[1] < wheel.at[1] + 2.2, 'over its rim');
  assert.ok(Math.abs((low[0] + high[0]) / 2 - wheel.at[0]) < 0.3 && high[2] - low[2] < 1, 'round it, in its plane');
  // It turns to the right next, so the sign in the tag does too.
  const sign = () => now(frame).locator('.rig-name:has(svg)').filter({ visible: true }).locator('path').getAttribute('transform');
  assert.match(await sign(), /^scale\(0/);
  await next(frame);
  await steady(frame);
  const block = await part(frame, 'block');
  const [low2, high2] = await ring();
  assert.ok(high2[1] - low2[1] < 1 && Math.abs((low2[1] + high2[1]) / 2 - block.at[1]) < 0.3, 'round what stands up');
  assert.ok(high2[0] - low2[0] > 2, 'outside the block');
  assert.match(await sign(), /^scale\(-/);
  assert.deepEqual((await names(frame)).map((n) => n.text).filter((text) => !['Board', 'Wheel'].includes(text)), ['Round'], 'the block has the words of its arrow, and no name beside them');
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('a turn arrow on a part fixed to one that turns goes round the axis of that one, the way it turns next', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 4], tone: 'wood' }, { id: 'crank', parent: 'board', shape: 'box', size: [0.4, 2, 0.4], at: [-1, 2.5, 0], axis: 'x', tone: 'blue' }, { id: 'wheel', parent: 'crank', shape: 'cylinder', size: [2, 0.4, 2], at: [2, 0, 0], turn: [0, 0, 90], tone: 'red' }];
  const { tab, frame, seen } = await openModel({ view: [60, 15], parts, keyframes: [{ t: 0, caption: 'It turns.', arrows: [{ on: 'wheel', kind: 'turn', says: 'Turns' }] }, { t: 1, caption: 'Turned.', joints: { crank: -90 } }] });
  const [low, high] = await frame.evaluate(() => {
    const box = new THREE.Box3();
    window.scenes.forEach((scene) => scene.traverseVisible((o) => o.isMesh && !o.userData.through && o.material.color?.equals(new THREE.Color('#f6c945')) && box.expandByObject(o, true)));
    return [box.min.toArray(), box.max.toArray()];
  });
  const [crank, wheel] = [await part(frame, 'crank'), await part(frame, 'wheel')];
  assert.ok(high[0] - low[0] < 1 && high[2] - low[2] > 2, `in the plane of the wheel: ${JSON.stringify([low, high])}`);
  assert.ok(Math.abs((low[2] + high[2]) / 2 - crank.at[2]) < 0.3 && Math.abs((low[0] + high[0]) / 2 - wheel.at[0]) < 0.3, 'round the axis of the crank, at the wheel');
  // Seen from the right the crank turns to the right next.
  assert.match(await now(frame).locator('.rig-name:has(svg)').filter({ visible: true }).locator('path').getAttribute('transform'), /^scale\(0/);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('played again, what hides the part that a pose names is as pale at the end as the first time', { timeout: 100000 }, async () => {
  const { tab, frame, seen } = await openModel();
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  const played = async (name) => {
    await now(frame).getByRole('button', { name, exact: true }).click();
    await until(() => now(frame).locator('.rig-stage').getAttribute('data-playing'), (on) => on === 'true', 'it to play');
    await now(frame).locator('.rig-stage[data-playing="false"]').waitFor({ timeout: 25000 }); // it takes longer than its four seconds where pictures are slow
    await wait(1500);
    return (await part(frame, 'screen')).seen;
  };
  await now(frame).getByText('1×', { exact: true }).click();
  for (const name of ['Play', 'Play again', 'Play again']) assert.ok(Math.abs((await played(name)) - 0.4) < 0.01, `${name}: ${(await part(frame, 'screen')).seen}`);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('what stands in the picture is told to who hears the page with the caption, and to who has no picture in the list of poses', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel();
  const live = () => now(frame).locator('.rig-caption [aria-live="polite"]').textContent();
  assert.equal(await live(), 'All of it stands still. In the picture it says The wire loop, Ball a, Pushed along.');
  const unseen = await now(frame).locator('.rig-caption .sr-only').evaluate((e) => [e.offsetWidth, e.offsetHeight]);
  assert.deepEqual(unseen, [1, 1], 'it is not on the page for who sees');
  await next(frame);
  assert.equal(await live(), 'The cart has gone, and something runs. In the picture it says Loop.');
  await tab.close();

  const host = await openHost(CAPS, FULL, { width: 900 });
  await host.frame.evaluate(() => {
    const own = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
      return kind.startsWith('webgl') ? null : own.call(this, kind, ...more);
    };
  });
  await show(host, { example: 'quicksort', lesson: { blocks: [machine(), note(1)], keyPoints: undefined, image: undefined, pace: 'steps' } });
  await press(host.frame);
  assert.deepEqual(await now(host.frame).locator('.rig-poses li').allTextContents(), ['All of it stands still. The wire loop. Ball a. Pushed along.', 'The cart has gone, and something runs. Loop.', 'Look behind the screen. The prize.']);
  await host.tab.close();
});

test('a drawing that nobody has seen for some seconds gives the graphics card back what it had, and is there again when one comes back', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await openModel();
  await frame.evaluate(() => (window.stage = document.querySelector('#step-machine .rig-stage')));
  const lost = () => frame.evaluate(() => window.stage.querySelector('canvas').getContext('webgl2').isContextLost());
  const listeners = await frame.evaluate(() => {
    window.heardBy = new Set();
    const own = window.removeEventListener;
    window.removeEventListener = function (name, ...more) {
      window.heardBy.add(name);
      return own.call(this, name, ...more);
    };
    return window.heardBy.size;
  });
  assert.equal(listeners, 0);
  assert.equal(await lost(), false);
  await frame.evaluate(() => document.activeElement?.blur());
  await frame.locator('body').press('Alt+ArrowRight');
  await until(() => at(frame), (id) => id === 'step-n1', 'the next step');
  await wait(1000);
  assert.equal(await lost(), false, 'not at once: one may come back');
  await until(lost, Boolean, 'it to give the card back');
  assert.ok(await frame.evaluate(() => window.heardBy.has('resize')), 'and to hear the page no more');
  assert.equal(await frame.evaluate(() => window.stage.dataset.drawn), 'away', 'it says that it is away, not that it is still being made');
  await frame.locator('body').press('Alt+ArrowLeft');
  await until(() => at(frame), (id) => id === 'step-machine', 'the model');
  await steady(frame);
  assert.equal(await lost(), false);
  const before = await frame.evaluate(() => window.pictures);
  await now(frame).locator('.rig-canvas').press('ArrowRight');
  await until(() => frame.evaluate(() => window.pictures), (n) => n > before, 'it to be drawn');
  // The cart's blue is in the picture.
  const png = await now(frame).locator('.rig-canvas').screenshot();
  const blue = await tab.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const sheet = new OffscreenCanvas(img.width, img.height).getContext('2d');
    sheet.drawImage(img, 0, 0);
    const { data } = sheet.getImageData(0, 0, img.width, img.height);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) n += Number(data[i + 2] > 180 && data[i] < 120 && data[i + 2] - data[i + 1] > 60);
    return n;
  }, png.toString('base64'));
  assert.ok(blue > 200, `${blue} blue points`);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('a drawing that the browser itself took away out of sight still follows the look when it is back', { timeout: 90000 }, async () => {
  const { tab, frame, seen } = await openModel();
  await frame.evaluate(() => {
    window.gl = document.querySelector('#step-machine canvas').getContext('webgl2');
    window.taken = window.gl.getExtension('WEBGL_lose_context');
    document.activeElement?.blur();
  });
  await frame.locator('body').press('Alt+ArrowRight');
  await until(() => at(frame), (id) => id === 'step-n1', 'the next step');
  await frame.evaluate(() => window.taken.loseContext());
  await until(() => frame.evaluate(() => document.querySelector('#step-machine .rig-stage').dataset.drawn), (d) => d === 'away', 'it to be given up');
  await frame.locator('body').press('Alt+ArrowLeft');
  await until(() => at(frame), (id) => id === 'step-machine', 'the model');
  await frame.evaluate(() => window.taken.restoreContext());
  await steady(frame);
  await wait(300);
  const before = await frame.evaluate(() => window.pictures);
  await frame.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  await until(() => frame.evaluate(() => window.pictures), (n) => n > before, 'it to be drawn in the new look');
  assert.deepEqual(seen.errors.filter((e) => !/context/i.test(e)), []);
  await tab.close();
});

test('a model that can’t be made gives the graphics card back, and its poses stand there in words', { timeout: 60000 }, async () => {
  const host = await openHost(CAPS, FULL, { width: 900 });
  await spy(host.frame, null);
  await host.frame.evaluate(() => {
    const [add, get] = [THREE.Object3D.prototype.add, HTMLCanvasElement.prototype.getContext];
    THREE.Object3D.prototype.add = function (...given) {
      if ([this, ...given].some((o) => o?.name === 'cart')) throw new Error('no cart');
      return add.apply(this, given);
    };
    window.contexts = [];
    HTMLCanvasElement.prototype.getContext = function (...given) {
      const found = get.apply(this, given);
      if (given[0] === 'webgl2' && found) window.contexts.push(found);
      return found;
    };
  });
  await show(host, { example: 'quicksort', lesson: { blocks: [machine(), note(1)], keyPoints: undefined, image: undefined, pace: 'steps' } });
  await press(host.frame);
  await until(() => host.frame.locator('#step-machine .rig-stage').count(), (n) => n === 0, 'the words in its place');
  assert.ok(await host.frame.evaluate(() => window.contexts.length > 0));
  await until(() => host.frame.evaluate(() => window.contexts.every((gl) => gl.isContextLost())), Boolean, 'the card to be given back');
  await host.tab.close();
});

test('names that get another size while the model plays are placed anew, and it plays on', { timeout: 400000 }, async () => {
  const { tab, frame, seen } = await openModel();
  await now(frame).getByRole('button', { name: 'Play', exact: true }).click();
  // Another size for each picture that is drawn, for as long as it plays or for twelve: how fast this machine draws does not count.
  const plays = () => now(frame).locator('.rig-stage').getAttribute('data-playing').then((p) => p === 'true');
  const drawn = () => frame.evaluate(() => window.pictures);
  let changed = 0;
  for (; changed < 12 && (await plays()); changed++) {
    const before = await drawn();
    await frame.evaluate((size) => document.querySelectorAll('.rig-name').forEach((n) => (n.style.fontSize = `${size}px`)), 13 + (changed % 4));
    await until(async () => (await drawn()) > before || !(await plays()), Boolean, 'the next picture', 30000);
  }
  assert.ok(changed >= 4, `${changed} changes while it played`);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('while the model moves its names go along with it, and look for their places in one picture of three', { timeout: 60000 }, async () => {
  const { tab, frame, seen } = await openModel();
  await frame.evaluate(() => {
    window.looks = new Set(); // the pictures in which rays were sent
    const own = THREE.Raycaster.prototype.intersectObjects;
    THREE.Raycaster.prototype.intersectObjects = function (...given) {
      window.looks.add(window.pictures);
      return own.apply(this, given);
    };
  });
  const box = await now(frame).locator('.rig-canvas').boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + 30];
  await tab.mouse.move(x, y);
  await tab.mouse.down();
  await tab.mouse.move(x + 6, y);
  await wait(200);
  const tag = () => now(frame).locator('.rig-name', { hasText: 'The wire loop' }).evaluate((n) => n.style.transform);
  const from = await frame.evaluate(() => [window.looks.clear(), window.pictures][1]);
  const places = [await tag()];
  let last = from;
  for (let k = 1; k <= 12; k++) {
    await tab.mouse.move(x + 6 + 6 * k, y);
    await until(() => frame.evaluate(() => window.pictures), (n) => n > last, 'the picture');
    last = await frame.evaluate(() => window.pictures);
    places.push(await tag());
  }
  const looks = await frame.evaluate(() => window.looks.size);
  assert.ok(last - from >= 12 && looks >= 3 && looks <= (last - from) / 3 + 1, `the names looked for places in ${looks} of ${last - from} pictures`);
  assert.ok(new Set(places).size >= 11, `and moved in each: ${places}`);
  await tab.mouse.up();
  await wait(200);
  const at1 = await tag();
  await now(frame).locator('.rig-canvas').press('ArrowLeft');
  await now(frame).locator('.rig-canvas').press('ArrowRight');
  assert.ok(at1 && (await now(frame).locator('.rig-lines g[transform]').count()) === 0, 'at rest each stands at a place of its own');
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('to find where a name’s line ends only the parts whose box is before that place are looked at triangle by triangle', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 6], tone: 'wood' }, ...['wheel', 'gear', 'pulley'].map((shape, k) => ({ id: shape, parent: 'board', shape, size: [3, 3, 0.4], at: [0, 2, -1 - k], tone: 'blue' })), { id: 'block', parent: 'board', shape: 'box', size: [1, 1, 1], at: [0, 2, 1.5], tone: 'red' }];
  const { tab, frame, seen } = await openModel({ parts, keyframes: [{ t: 0, caption: 'The block.', names: { block: '' } }, { t: 1, caption: 'Still.' }] });
  await frame.evaluate(() => {
    window.tried = 0;
    const own = THREE.Ray.prototype.intersectTriangle;
    THREE.Ray.prototype.intersectTriangle = function (...given) {
      window.tried += 1;
      return own.apply(this, given);
    };
  });
  await now(frame).locator('.rig-canvas').press('ArrowRight');
  await steady(frame);
  const tried = await frame.evaluate(() => window.tried);
  assert.ok(tried > 0 && tried < 3000, `${tried} triangles for a block before three wheels`);
  assert.deepEqual(seen.errors, []);
  await tab.close();
});

test('what the page itself takes for a picture counts too when a device is slow', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel({}, { slow: 0 });
  // Each look for places takes 120 ms by the clock.
  await frame.evaluate(() => {
    let more = 0;
    const clock = performance.now.bind(performance);
    performance.now = () => clock() + more;
    const own = THREE.Raycaster.prototype.setFromCamera;
    let last = -1;
    THREE.Raycaster.prototype.setFromCamera = function (...given) {
      if (last !== window.pictures) more += 120;
      last = window.pictures;
      return own.apply(this, given);
    };
  });
  for (let k = 0; k < 6; k++) {
    await now(frame).locator('.rig-canvas').press('ArrowRight');
    await wait(200);
  }
  const dots = await frame.evaluate(() => {
    let found = 0;
    window.scenes.forEach((scene) => scene.traverse((o) => o.isDirectionalLight && o.castShadow && (found = o.shadow.mapSize.x)));
    return found;
  });
  assert.equal(dots, 512);
  await tab.close();
});

test('two arrows that say the same of one part in two poses each have their own sign', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 4], tone: 'wood' }, { id: 'wheel', parent: 'board', shape: 'wheel', size: [3, 3, 0.4], at: [0, 2, 0], axis: 'z', tone: 'blue' }];
  const kinds = [{ kind: 'push', way: [1.5, 0, 0] }, { kind: 'current', way: [1.5, 0, 0] }, { kind: 'turn' }];
  const { tab, frame } = await openModel({ parts, keyframes: kinds.map((a, t) => ({ t, caption: `Pose ${t}.`, joints: { wheel: 30 * t }, arrows: [{ on: 'wheel', says: 'This way', ...a }] })) });
  const signs = [];
  for (let k = 0; k < 3; k++) {
    if (k) await next(frame);
    await steady(frame);
    signs.push(await now(frame).locator('.rig-name:has(svg)').filter({ visible: true }).locator('path').evaluateAll((all) => all.map((p) => `${p.getAttribute('fill')} ${p.getAttribute('d').length}`).join()));
  }
  assert.equal(new Set(signs).size, 3, signs.join(' | '));
  await tab.close();
});

test('a swipe that the browser takes to scroll the page leaves the model as it was, and keys with Alt, Ctrl or Meta are not the model’s', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel();
  const way = () => frame.evaluate(() => window.cameras.at(-1).getWorldDirection(new THREE.Vector3()).toArray());
  const before = await way();
  const send = (type, by) => now(frame).locator('.rig-canvas').evaluate((c, [name, d]) => {
    c.setPointerCapture = () => {};
    c.dispatchEvent(new PointerEvent(name, { pointerId: 7, pointerType: 'touch', clientX: 200 + d, clientY: 200 + 3 * d, bubbles: true }));
  }, [type, by]);
  await send('pointerdown', 0);
  await send('pointermove', 12);
  assert.ok(!near(await way(), before, 1e-6), 'it turns with the finger');
  await send('pointercancel', 12);
  assert.ok(near(await way(), before, 1e-9), 'and back');
  await now(frame).locator('.rig-canvas').focus();
  for (const key of ['altKey', 'ctrlKey', 'metaKey']) {
    const kept = await now(frame).locator('.rig-canvas').evaluate((c, k) => c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', [k]: true, cancelable: true })), key);
    assert.ok(kept && near(await way(), before, 1e-9), key);
  }
  await tab.close();
});

test('one sees that the model has the keyboard: the ring lies inside the picture, which would cut it off', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel();
  await now(frame).locator('.rig-canvas').press('ArrowRight');
  const { wide, off, style } = await now(frame).locator('.rig-canvas').evaluate((c) => {
    const s = getComputedStyle(c);
    return { wide: parseFloat(s.outlineWidth), off: parseFloat(s.outlineOffset), style: s.outlineStyle };
  });
  assert.ok(wide >= 2 && off <= -wide && style !== 'none', JSON.stringify({ wide, off, style }));
  await tab.close();
});

test('on a screen of 60 pictures a second what flows is drawn 30 times a second', { timeout: 60000 }, async () => {
  const { tab, frame } = await openModel();
  await next(frame);
  await steady(frame);
  // The screen's frames, as they come: 16.7 ms apart, give or take a little.
  await frame.evaluate(() => {
    window.asked = [];
    window.requestAnimationFrame = (go) => window.asked.push(go);
  });
  await tab.emulateMedia({ reducedMotion: 'no-preference' });
  await until(() => frame.evaluate(() => window.asked.length), (n) => n > 0, 'it to flow');
  const drawn = await frame.evaluate(async () => {
    const from = performance.now() + 1;
    const before = window.pictures;
    for (let k = 0; k < 60; k++) {
      window.asked.splice(0).forEach((go) => go(from + k * 16.67 + (k % 3) * 0.3));
      await null;
      await null;
    }
    return window.pictures - before;
  });
  assert.ok(drawn >= 28 && drawn <= 31, `${drawn} pictures`);
  await tab.close();
});

test('a part may have any id, and its name is that', { timeout: 60000 }, async () => {
  const parts = [{ id: 'board', shape: 'box', size: [9, 0.3, 4], tone: 'wood' }, { id: 'constructor', parent: 'board', shape: 'box', size: [1, 1, 1], at: [2, 1, 0], tone: 'blue' }, { id: 'rod', shape: 'cylinder', between: ['board', 'constructor'], thick: 0.2 }];
  const { tab, frame, seen } = await openModel({ parts, keyframes: [{ t: 0, caption: 'The constructor stands there.' }, { t: 1, caption: 'Still.' }] });
  assert.ok((await names(frame)).some((n) => n.text === 'Constructor'), JSON.stringify(await names(frame)));
  assert.ok(near((await part(frame, 'constructor')).at, [2, 1, 0]) && (await part(frame, 'constructor')).seen === 1);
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
