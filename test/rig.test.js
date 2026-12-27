// 3D models: where the parts are in a pose (src/engines/rig.js), and the rules a model is held to (src/lesson/rig.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as engine from '../src/engines/rig.js';
import { checkLesson, cleanLesson, readLesson } from '../src/lesson/check.js';

const { boxesAt, framesAt, goneWith, linkEnds, outOf, partBox, partOrder, turnsWith } = engine;
const poseAt = (rig, t) => structuredClone(engine.poseAt(rig, t)); // its tables of parts have no prototype, which deepEqual would see

const near = (is, should, what = '') => should.forEach((v, i) => assert.ok(Math.abs(is[i] - v) < 1e-6, `${what}: ${is.map((x) => x.toFixed(4))}, not ${should}`));
const box = (id, more = {}) => ({ id, parent: 'board', shape: 'box', size: [1, 1, 1], ...more });
const model = (parts, ...frames) => ({ type: 'rig', id: 'm', parts: [{ id: 'board', shape: 'box', size: [4, 1, 4] }, ...parts], keyframes: frames.length > 1 ? frames : [{ t: 0 }, { t: 1, ...frames[0] }] });
const lessonOf = (b) => ({ topic: 'T', goal: 'G', blocks: [b] });
const problems = (b) => checkLesson(lessonOf(b)).join('\n');
const fine = (b, what) => assert.equal(problems(b), '', what);

// ---- The pose ---------------------------------------------------------------------------------------------------------

// The pose as it was worked out before a part could slide, be fixed or follow others. The old models must keep their moves.
function poseBefore(rig, t) {
  const ids = rig.parts.filter((p) => p.parent).map((p) => p.id);
  let prev = { joints: Object.fromEntries(ids.map((id) => [id, 0])), turn: [0, 0, 0], move: [0, 0, 0] };
  const frames = rig.keyframes.map((k) => (prev = { t: k.t, caption: k.caption ?? '', joints: { ...prev.joints, ...k.joints }, turn: k.turn ?? prev.turn, move: k.move ?? prev.move }));
  if (t >= frames.at(-1).t) return { ...frames.at(-1), index: frames.length - 1 };
  const k = frames.findLastIndex((f) => f.t <= t);
  const [a, b] = [frames[k], frames[k + 1]];
  const x = (t - a.t) / (b.t - a.t);
  const mix = (p, q) => p + (q - p) * (x * x * (3 - 2 * x));
  const three = (p, q) => p.map((v, i) => mix(v, q[i]));
  return { t, joints: Object.fromEntries(ids.map((id) => [id, mix(a.joints[id], b.joints[id])])), turn: three(a.turn, b.turn), move: three(a.move, b.move), caption: a.caption, index: k };
}
const onSite = (name) => {
  const window = {};
  new Function('window', readFileSync(new URL(`../site/lessons/${name}-words.js`, import.meta.url), 'utf8'))(window);
  return window.__PARAMS__.lesson.blocks;
};

test('the models made before play the very same moves', () => {
  const blocks = [...JSON.parse(readFileSync(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8')).lesson.blocks, ...onSite('motor'), ...onSite('sn2')];
  const rigs = blocks.filter((b) => b.type === 'rig');
  assert.equal(rigs.length, 4);
  for (const rig of rigs) {
    const end = rig.keyframes.at(-1).t;
    for (const t of [...rig.keyframes.map((k) => k.t), ...Array.from({ length: 41 }, (_, i) => (end * i) / 40)]) {
      const { joints, turn, move, caption, index, slide, hidden } = poseAt(rig, t);
      const { t: _, ...before } = poseBefore(rig, t);
      assert.deepEqual({ joints, turn, move, caption, index }, before, `${rig.id} at ${t}`);
      assert.deepEqual([slide, hidden], [{}, {}]);
    }
    assert.equal(partOrder(rig).length, rig.parts.length);
  }
});

test('a part is set in at its tilt, turned about its axis in the parent’s frame, and pushed along there', () => {
  // A hinge at [2, 0, 0], a rod laid along x by its tilt, a tip hung at its end.
  const rig = model([
    box('rod', { shape: 'cylinder', at: [2, 0, 0], tilt: [0, 0, -90], axis: 'z', offset: [0, 1, 0] }),
    box('tip', { parent: 'rod', at: [0, 2, 0] }),
    box('stop', { at: [0, 3, 0] }),
  ], { joints: { rod: 90 }, slide: { rod: [0, 0, 5] } });
  const at = (id, t) => outOf(framesAt(rig, t).get(id), [0, 0, 0]);
  near(at('tip', 0), [4, 0, 0], 'the tilt lays y along x');
  near(at('tip', 1), [2, 2, 5], 'turned about the parent’s z, and pushed');
  near(at('stop', 1), [0, 3, 0], 'fixed');
  assert.deepEqual(Object.keys(poseAt(rig, 0).joints), ['rod'], 'only a part with an axis has a joint');
  near(poseAt(rig, 0.5).slide.rod, [0, 0, 2.5], 'eased');
  // As three.js has a turn about three axes: x of (y of (z of it)).
  const turned = model([box('p', { tilt: [90, 0, 90] })], {});
  near(outOf(framesAt(turned, 0).get('p'), [1, 0, 0]), [0, 0, 1], 'z first, then x');
  near(boxesAt(rig, 0).find((q) => q.id === 'rod').matrix.slice(12, 15), [3, 0, 0], 'its box is at its offset');
});

test('a slide stays until it is changed; names, arrows, flow and hide are of their own pose', () => {
  const own = { names: { a: '' }, arrows: [{ on: 'a', way: [1, 0, 0] }], flow: { b: 1 }, hide: ['b'] };
  const rig = model([box('a'), box('b', { shape: 'cylinder' }), box('c', { parent: 'b' })], { t: 0 }, { t: 1, slide: { a: [1, 0, 0] }, ...own }, { t: 2 });
  const [one, two] = [poseAt(rig, 1), poseAt(rig, 2)];
  assert.deepEqual([one.names, one.arrows, one.flow, one.hidden], [own.names, own.arrows, own.flow, { b: 1, c: 1 }]);
  assert.deepEqual([two.slide.a, two.names, two.arrows, two.flow, two.hidden], [[1, 0, 0], {}, [], {}, {}]);
  assert.equal(poseAt(rig, 1.5).hidden.c, 0.5, 'what hangs from it fades with it');
  assert.equal(poseAt(rig, 0.5).hidden.a, undefined);
});

test('a part between two others follows both, from surface to surface of balls, and goes with either', () => {
  const ball = (id, x) => box(id, { shape: 'atom', kind: 'H', size: [2, 2, 2], at: [x, 0, 0] });
  const bond = { id: 'bond', shape: 'cylinder', between: ['a', 'b'], thick: 0.5 };
  const rig = model([bond, ball('a', 0), ball('b', 6), box('c', { at: [0, 4, 0] }), { ...bond, id: 'arm', between: ['a', 'c'] }], { slide: { b: [0, 6, 0] } });
  const link = (t, id = 'bond') => boxesAt(rig, t).find((q) => q.id === id);
  near(link(0).half, [0.25, 2, 0.25], 'the gap between the balls');
  near(link(0).matrix.slice(4, 7), [1, 0, 0], 'its y runs from the one to the other');
  near(link(0).matrix.slice(12, 15), [3, 0, 0], 'in the middle');
  near(link(1).half, [0.25, Math.hypot(6, 6) / 2 - 1, 0.25], 'longer once b is pushed');
  near(link(0, 'arm').half, [0.25, 1.5, 0.25], 'to the middle of what is no ball');
  near(linkEnds(rig, bond, framesAt(rig, 0))[1], [5, 0, 0]);
  assert.deepEqual([...goneWith(rig, ['b'])], ['b', 'bond']);
  assert.ok(partOrder(rig).findIndex((p) => p.id === 'bond') > partOrder(rig).findIndex((p) => p.id === 'b'));
});

test('a bond is half there in its own pose only, and fades over', () => {
  const rig = model([...two, rod], { t: 0 }, { t: 1, half: ['rod'] }, { t: 2 });
  assert.deepEqual([0, 0.5, 1, 1.5, 2].map((t) => poseAt(rig, t).half), [{}, { rod: 0.5 }, { rod: 1 }, { rod: 0.5 }, {}]);
});

test('a part’s box is what is drawn of it: a path with its thickness, of an arc only the piece', () => {
  const path = partBox({ shape: 'tube', path: [[0, 0, 0], [4, 2, 0]], thick: 1 });
  assert.deepEqual([path.centre, path.half], [[2, 1, 0], [2.5, 1.5, 0.5]]);
  const right = partBox({ shape: 'magnet', size: [10, 10, 2], arc: [-90, 90], offset: [1, 0, 0] });
  near([...right.centre, ...right.half], [3.5, 0, 0, 2.5, 5, 1], 'the right half');
  near(right.middle, [1, 0, 0], 'whose middle is that of the whole ring');
  assert.equal(partBox({ shape: 'cylinder', between: ['a', 'b'], thick: 1 }), null);
});

// ---- The rules --------------------------------------------------------------------------------------------------------

const tube = { id: 'wire', parent: 'board', shape: 'tube', path: [[0, 0, 0], [1, 1, 1]], thick: 0.1 };
const rod = { id: 'rod', shape: 'cylinder', between: ['a', 'b'], thick: 0.1 };
const two = [box('a'), box('b', { at: [3, 0, 0] })];

test('a model may use every shape and every field', () => {
  const kinds = { atom: 'Br', hand: 'right grip', magnet: 'N', arrow: 'push', coil: 'square' };
  const shapes = ['cylinder', 'sphere', 'cone', 'ring', 'coil', 'spring', 'gear', 'wheel', 'bolt', 'battery', 'magnet', 'atom', 'arrow', 'hand', 'lens', 'pulley', 'bulb', 'beaker'];
  fine(model(shapes.map((shape) => box(shape, { shape, kind: kinds[shape] })).map((p) => JSON.parse(JSON.stringify(p)))));
  fine({
    ...model([...two, tube, rod, box('r', { shape: 'ring', arc: [10, 170], hole: 0.5, print: 'N' }), box('m', { shape: 'magnet', arc: [180, 360], hole: 0.7 }), box('g', { shape: 'gear', n: 12, tilt: [0, 0, 15], axis: 'z', tone: 'brass' })],
      { joints: { g: 720 }, slide: { a: [1, 0, 0], wire: [0, 1, 0] }, names: { a: '', g: 'A gear' }, arrows: [{ on: 'b', way: [0, 1, 0], kind: 'move', says: 'Up' }], flow: { wire: 1, rod: -1, r: 1 }, half: ['rod'], hide: ['m'] }),
    view: [-180, 80],
  });
  fine(model(Array.from({ length: 39 }, (_, i) => box(`p${i}`))), '40 parts');
});

// Each wrong use, with what the reply says of it: where it is, and how to mend it.
const WRONG = [
  ['a view from below', { ...model([]), view: [0, -5] }, /view: must be \[round, up\]/],
  ['a view that is one number', { ...model([]), view: 30 }, /view: must be \[round, up\]/],
  ['41 parts', model(Array.from({ length: 40 }, (_, i) => box(`p${i}`))), /parts: .*40/],
  ['a shape there is not', model([box('a', { shape: 'blob' })]), /parts\[1\]\.shape: must be one of box, /],
  ['an atom of nothing', model([box('a', { shape: 'atom' })]), /kind: must be the sign of an element/],
  ['an element there is not', model([box('a', { shape: 'atom', kind: 'Xx' })]), /kind: must be the sign of an element/],
  ['a hand of no side', model([box('a', { shape: 'hand', kind: 'fist' })]), /kind: must be "left" or "right" and one of/],
  ['a magnet of a third pole', model([box('a', { shape: 'magnet', kind: 'E' })]), /kind: must be "N" or "S"/],
  ['a kind on a box', model([box('a', { kind: 'N' })]), /kind: is which one of its shape it is, for a .*leave it out/],
  ['too few teeth', model([box('a', { shape: 'gear', n: 3 })]), /n: must be a whole number of teeth, 6 to 80/],
  ['teeth on a box', model([box('a', { n: 8 })]), /n: is how many teeth, turns or spokes, for a .*leave it out/],
  ['an arc the wrong way round', model([box('a', { shape: 'ring', arc: [90, 0] })]), /arc: must be \[from, to\]/],
  ['an arc on a gear', model([box('a', { shape: 'gear', arc: [0, 90] })]), /arc: is the piece of a ring/],
  ['a hole wider than the ring', model([box('a', { shape: 'ring', hole: 2 })]), /hole: must be a share/],
  ['a hole in a box', model([box('a', { hole: 0.5 })]), /hole: is how wide the opening/],
  ['long print', model([box('a', { print: 'NORTH' })]), /print: must be at most 3/],
  ['print on a cone', model([box('a', { shape: 'cone', print: 'N' })]), /print: is letters printed/],
  ['a tube with a size', model([box('a', { shape: 'tube' })]), /path: is needed for a tube/],
  ['a path on a cylinder', model([{ ...tube, shape: 'cylinder' }]), /path: is only for a tube/],
  ['a path and a size', model([{ ...tube, size: [1, 1, 1] }]), /size: is not for a part with a "path"/],
  ['a path of flat points', model([{ ...tube, path: [[0, 0], [1, 1]] }]), /path\[0\]: must be a point \[x, y, z\]/],
  ['a path that stands still', model([{ ...tube, path: [[0, 0, 0], [0, 0, 0]] }]), /path: has the same point twice/],
  ['a path with no thickness', model([{ ...tube, thick: undefined }]), /thick: must be a number above 0/],
  ['a thick box', model([box('a', { thick: 1 })]), /thick: is only for a part with a "path" or "between"/],
  ['a gear between two', model([...two, { ...rod, shape: 'gear' }]), /between: is for a cylinder, tube, spring or arrow/],
  ['a rod with a place', model([...two, { ...rod, at: [0, 0, 0] }]), /at: is not for a part with "between"/],
  ['a rod with a hinge', model([...two, { ...rod, axis: 'x' }]), /axis: is not for a part with "between"/],
  ['a rod to itself', model([...two, { ...rod, between: ['a', 'a'] }]), /between: must be the ids of the two parts/],
  ['a rod to nothing', model([...two, { ...rod, between: ['a', 'z'] }]), /between\[1\]: "z" is not a part/],
  ['a rod to a rod', model([...two, rod, { ...rod, id: 'rod2', between: ['a', 'rod'] }]), /between\[1\]: "rod" is between two others itself/],
  ['a part hung from a rod', model([...two, rod, box('c', { parent: 'rod' })]), /parent: "rod" is between two others/],
  ['a tilt of one number', model([box('a', { tilt: 90 })]), /tilt: must be \[x, y, z\], in degrees/],
  ['a hinge at the root', { ...model([]), parts: [{ id: 'board', shape: 'box', size: [1, 1, 1], axis: 'y' }] }, /parts\[0\]\.axis: is for a part with a parent/],
  ['a start after 0', model([], { t: 1 }, { t: 2 }), /keyframes\[0\]\.t: must be 0: the first keyframe is the start/],
  ['joints in a list', model([box('a', { axis: 'x' })], { joints: [90] }), /joints: must map part ids to hinge angles in degrees/],
  ['a joint of a fixed part', model([box('a')], { joints: { a: 90 } }), /joints\.a: has no axis, so it is fixed/],
  ['a joint of a rod', model([...two, rod], { joints: { rod: 90 } }), /joints\.rod: is between two others/],
  ['a slide of the root', model([], { slide: { board: [1, 0, 0] } }), /slide\.board: is the root/],
  ['a slide of a rod', model([...two, rod], { slide: { rod: [1, 0, 0] } }), /slide\.rod: is between two others/],
  ['a slide by a number', model([box('a')], { slide: { a: 2 } }), /slide\.a: must be \[x, y, z\]/],
  ['four names', model(['a', 'b', 'c', 'd'].map((id) => box(id)), { names: { a: '', b: '', c: '', d: '' } }), /names: must name 3 parts at most/],
  ['a name that is a sentence', model([box('a')], { names: { a: 'x'.repeat(29) } }), /names\.a: must be at most 28 characters/],
  ['a name of no part', model([], { names: { z: '' } }), /names\.z: is not a part/],
  ['a turn arrow with no axis to go round', model([box('a')], { arrows: [{ on: 'a', kind: 'turn' }] }), /arrows\[0\]\.way: is needed, as "a" has no "axis", nor has a part it hangs from/],
  ['a push with no way', model([box('a')], { arrows: [{ on: 'a' }] }), /arrows\[0\]\.way: must be \[x, y, z\], not all 0: the way it points/],
  ['a name of what is gone', model([box('a')], { names: { a: '' }, hide: ['a'] }), /names\.a: is hidden in this pose/],
  ['five arrows', model([box('a')], { arrows: Array(5).fill({ on: 'a', way: [1, 0, 0] }) }), /arrows: .*4/],
  ['an arrow to nowhere', model([box('a')], { arrows: [{ on: 'a', way: [0, 0, 0] }] }), /arrows\[0\]\.way: must be \[x, y, z\], not all 0/],
  ['an arrow on nothing', model([], { arrows: [{ on: 'z', way: [1, 0, 0] }] }), /arrows\[0\]\.on: must be the id of a part/],
  ['an arrow of a kind there is not', model([box('a')], { arrows: [{ on: 'a', way: [1, 0, 0], kind: 'pull' }] }), /arrows\[0\]\.kind: must be one of push, move, current/],
  ['a flow in a box', model([box('a')], { flow: { a: 1 } }), /flow\.a: is a box: something runs only in/],
  ['a flow of 2', model([tube], { flow: { wire: 2 } }), /flow\.wire: must be 1 or -1/],
  ['a flow in what is gone', model([...two, rod], { flow: { rod: 1 }, hide: ['a'] }), /flow\.rod: is hidden in this pose/],
  ['a box half there', model([box('a')], { half: ['a'] }), /half\[0\]: "a" is whole or not there: only a part with "between"/],
  ['nothing half there', model([], { half: ['z'] }), /half\[0\]: "z" is not a part/],
  ['a rod both half there and hidden', model([...two, rod], { half: ['rod'], hide: ['a'] }), /half\[0\]: "rod" is hidden in this pose/],
  ['the root hidden', model([], { hide: ['board'] }), /hide\[0\]: "board" is the root/],
  ['nothing hidden', model([], { hide: ['z'] }), /hide\[0\]: "z" is not a part/],
];
for (const [what, b, says] of WRONG) test(`a model with ${what} is refused, and the reply says how to mend it`, () => assert.match(problems(JSON.parse(JSON.stringify(b))), says));

// ---- What the page can't show -----------------------------------------------------------------------------------------

const shown = (b) => {
  const { lesson, leftOut } = readLesson(lessonOf(b));
  assert.deepEqual(leftOut, []);
  assert.equal(lesson.blocks.length, 1, 'the model is still there');
  return lesson.blocks[0];
};

test('from a newer server the page leaves out what it does not know, and only that', () => {
  const b = {
    ...model([box('a', { tone: 'plasma', glow: 3 }), box('b', { shape: 'gear', n: 500, print: 'LONG' }), tube],
      { joints: {}, sound: 'click', names: { a: '', z: 'x' }, arrows: [{ on: 'a', way: [1, 0, 0], kind: 'pull' }, { on: 'z', way: [1, 0, 0] }], flow: { wire: 7 }, half: ['a'], hide: ['z'] }),
    view: [0, 200],
    fog: 1,
  };
  const got = shown(b);
  assert.deepEqual(got.parts.map((p) => p.id), ['board', 'a', 'b', 'wire']);
  assert.deepEqual(got.parts[1], { ...box('a'), glow: 3 }, 'a field it has never heard of does no harm');
  assert.deepEqual(got.parts[2], box('b', { shape: 'gear' }));
  assert.equal(got.view, undefined);
  const last = got.keyframes[1];
  assert.deepEqual([last.half, last.names, last.arrows, last.flow, last.hide], [undefined, { a: '' }, [{ on: 'a', way: [1, 0, 0] }], {}, undefined]);
});

test('a shape the page does not know is left out, and what hangs from it stands where it did', () => {
  const b = model([box('new', { shape: 'blob', at: [1, 0, 0], axis: 'z' }), box('on', { parent: 'new', at: [0, 2, 0] }), box('lone', { shape: 'blob' }), { ...rod, between: ['lone', 'on'] }], { joints: { new: 90 }, names: { lone: '' } });
  const got = shown(b);
  assert.deepEqual(got.parts.map((p) => [p.id, p.shape]), [['board', 'box'], ['new', 'none'], ['on', 'box']]);
  near(outOf(framesAt(got, 1).get('on'), [0, 0, 0]), [-1, 0, 0], 'turned with its holder');
});

test('a model of which the page knows no part is left out whole', () => {
  const blob = (id, parent) => ({ id, ...(parent && { parent }), shape: 'blob', size: [1, 1, 1] });
  const kept = (parts) => readLesson({ topic: 'T', goal: 'G', blocks: [{ type: 'note', id: 'n', text: 'Hello.', sources: [1] }, { ...model([]), parts }] }).lesson.blocks.map((b) => b.id);
  assert.deepEqual(kept([blob('one'), blob('two', 'one')]), ['n']);
  // Here the rod goes only once its ends have, and leaves an empty holder.
  assert.deepEqual(kept([blob('one'), blob('a', 'one'), blob('b', 'one'), { ...rod, parent: 'one' }]), ['n']);
});

test('spaces in the id of a part become hyphens everywhere, and a name beside an arrow that speaks is left out', () => {
  const given = model([box('big gear', { axis: 'y' }), box('pin', { parent: 'big gear' }), { ...rod, between: ['big gear', 'pin'] }], {
    joints: { 'big gear': 90 }, slide: { 'big gear': [1, 0, 0] }, names: { 'big gear': 'Gear', pin: '' }, arrows: [{ on: 'big gear', kind: 'turn', says: 'Round' }], half: ['rod'], hide: ['pin'],
  });
  given.keyframes[1].hide = ['big gear '];
  given.keyframes[1].arrows = [{ on: 'pin', way: [1, 0, 0], says: 'Out' }];
  const before = structuredClone(given);
  const { parts, keyframes } = cleanLesson(lessonOf(given)).blocks[0];
  assert.deepEqual(given, before, 'the lesson given is not changed');
  assert.deepEqual(parts.map((p) => [p.id, p.parent ?? p.between]), [['board', undefined], ['big-gear', 'board'], ['pin', 'big-gear'], ['rod', ['big-gear', 'pin']]]);
  assert.deepEqual(keyframes[1], { t: 1, joints: { 'big-gear': 90 }, slide: { 'big-gear': [1, 0, 0] }, names: { 'big-gear': 'Gear' }, arrows: [{ on: 'pin', way: [1, 0, 0], says: 'Out' }], half: ['rod'], hide: ['big-gear'] });
  assert.match(problems(cleanLesson(lessonOf(model([box('a b'), box('a-b')]))).blocks[0]), /must be a name of letters/, 'two that would have one name are told');
});

test('a turn arrow needs a way only where its part has no axis', () => {
  const turn = (more, part = {}) => model([box('a', part)], { arrows: [{ on: 'a', kind: 'turn', ...more }] });
  fine(turn({}, { axis: 'z' }));
  fine(turn({ way: [0, 0, -1] }));
  const crank = model([box('crank', { axis: 'z' }), box('arm', { parent: 'crank' }), box('flywheel', { parent: 'arm' })], { arrows: [{ on: 'flywheel', kind: 'turn' }] });
  fine(crank, 'it turns with the crank it is fixed to');
  assert.equal(turnsWith(crank.parts, 'flywheel').id, 'crank');
  assert.equal(turnsWith(crank.parts, 'board'), undefined);
  assert.match(problems(turn({ way: [0, 0, 0] })), /way: must be \[x, y, z\], not all 0: the axis it turns about/);
});

test('a part may be called what every table has', () => {
  for (const id of ['constructor', 'toString', 'valueOf', 'hasOwnProperty']) {
    const b = model([box(id), box('a', { parent: id })], { move: [0, 1, 0] });
    fine(b, id);
    const { blocks } = readLesson(lessonOf(b)).lesson;
    for (const { gone, matrix } of boxesAt(blocks[0], 0.5)) {
      assert.equal(gone, 0, id);
      assert.ok(matrix.every(Number.isFinite), id);
    }
    const { names, flow, slide } = engine.filled(b)[0];
    for (const table of [names, flow, slide]) assert.equal(table[id], undefined);
  }
  assert.match(problems(model([box('a', { shape: 'constructor', kind: 'x' })])), /shape: must be one of box/);
});

test('parts that don’t hold together are told so, also where a pose hides some, and the page reads what it can', () => {
  const both = (b, says) => {
    assert.match(problems(b), says);
    assert.doesNotThrow(() => readLesson(lessonOf(b)));
  };
  const pin = box('pin');
  both(model([pin, box('c', { parent: 'link' }), { id: 'link', shape: 'cylinder', between: ['c', 'pin'], thick: 0.1 }], { hide: ['pin'] }), /parts\[2\]\.parent: "link" is between two others, so nothing can hang from it/);
  both(model([pin, null], { hide: ['pin'] }), /parts\[2\]/);
});

test('numbers past which a pose comes out as none are refused, and those just within are not', () => {
  const huge = 1e308;
  const parts = [box('a'), tube];
  for (const [b, says] of [
    [model([box('a', { at: [huge, 0, 0] })]), /at: must have no number past 1000000 either way/],
    [model([box('a', { offset: [0, -huge, 0] })]), /offset: must have no number/],
    [model([box('a', { tilt: [0, huge, 0] })]), /tilt: must have no number/],
    [model([box('a', { size: [huge, 1, 1] })]), /size: must be from 0\.000001 to 1000000/],
    [model([box('a', { size: [5e-324, 1, 1] })]), /size: must be from/],
    [model([{ ...tube, thick: huge }]), /thick: must be from/],
    [model([{ ...tube, path: [[0, 0, 0], [huge, 0, 0]] }]), /path\[1\]: must have no number/],
    [model(parts, { slide: { a: [huge, 0, 0] } }), /slide\.a: must have no number/],
    [model(parts, { move: [huge, 0, 0] }), /move: must have no number/],
    [model(parts, { turn: [huge, 0, 0] }), /turn: must have no number/],
    [model(parts, { arrows: [{ on: 'a', way: [huge, 0, 0] }] }), /way: must be/],
  ]) assert.match(problems(b), says);
  const edge = model([box('a', { at: [1e6, 1e6, -1e6], size: [1e-6, 1e6, 1] }), box('b', { at: [-1e6, 0, 0] }), rod], { slide: { a: [1e6, 0, 0] }, turn: [1e6, 0, 0] });
  fine(edge);
  for (const { matrix, half } of boxesAt(edge, 0.5)) assert.ok([...matrix, ...half].every(Number.isFinite));
});

test('the piece of a ring goes from a smaller angle to a larger one, at most all the way round', () => {
  const ring = (arc) => model([box('r', { shape: 'ring', arc })]);
  fine(ring([-720, -360]));
  fine(ring([360, 720]));
  for (const arc of [[0, 361], [360, 721], [-721, -400], [10, 10], [20, 10]]) assert.match(problems(ring(arc)), /arc: must be \[from, to\] in degrees/, `${arc}`);
});
