// What teach remarks on in a 3D model that holds to the rules (src/lesson/rignotes.js): only what is surely amiss, a few lines
// at most, and nothing on a model that is well made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkLesson, LIMITS } from '../src/lesson/check.js';
import { modelNotes, rigNotes, turnModels } from '../src/lesson/rignotes.js';

const box = (id, at, size = [1, 1, 1], more = {}) => ({ id, parent: 'board', shape: 'box', size, at, ...more });
const model = (parts, frame = {}, more = {}) => ({ type: 'rig', id: 'm', parts: [{ id: 'board', shape: 'box', size: [12, 0.4, 8], tone: 'wood' }, ...parts], keyframes: [{ t: 0, names: { board: '' } }, { t: 1, names: { board: '' }, move: [0, 0, 1], ...frame }], ...more });
// Its remarks, for a model that breaks no rule.
const said = (b) => {
  assert.deepEqual(checkLesson({ topic: 'T', goal: 'G', blocks: [b] }), []);
  return rigNotes(b).join('\n');
};
const quiet = (b, what) => assert.equal(said(b), '', what);
const legs = [box('leg', [-3, 0.7, 0]), box('foot', [-3, 1.7, 0])]; // two that stand on the board

test('parts that go through each other as one turns are told, not those that touch, slide in or hang from each other', () => {
  const arm = (reach) => box('arm', [0, 1, 0], [reach, 0.4, 0.4], { offset: [reach / 2, 0, 0], axis: 'y' });
  const post = box('post', [0, 1.2, 3], [1, 2, 1]);
  assert.match(said(model([arm(4), post], { joints: { arm: -90 } })), /"arm" and "post" go through each other as the model turns, at about 1 s\. Next time leave room/);
  quiet(model([arm(2), post], { joints: { arm: -90 } }), 'it goes by');
  quiet(model([arm(4), { ...post, at: [0, 1.2, 3] }], { joints: { arm: -90 }, hide: ['post'] }), 'it is not there by then');
  quiet(model([box('bolt', [3, 1, 0], [2, 0.5, 0.5]), box('case', [0, 1, 0], [2, 1.2, 1])], { slide: { bolt: [-2, 0, 0] } }), 'pushed in, which is meant');
});

const gear = (id, x, n, size, more = {}) => ({ id, parent: 'board', shape: 'gear', n, size: [size, size, 0.4], at: [x, 3, 0], axis: 'z', ...more });
const posts = [box('left', [0, 1.6, -0.6], [0.4, 3, 0.6]), box('right', [3, 1.6, -0.6], [0.4, 3, 0.6])];
const seen = ['a', 'b'].map((on) => ({ on, kind: 'turn' }));
const pair = (two = {}, joints = { a: 90, b: -45 }, x = 3) => model([...posts, gear('a', 0, 10, 2.4), gear('b', x, 20, 4.4, { tilt: [0, 0, 9], ...two })], { joints, arrows: seen });
test('gears that are to mesh and don’t are told, with the size, the place or the turn that is right', () => {
  quiet(pair(), 'teeth of 0.2, 3 apart, half a tooth on, half as far and the other way');
  quiet(pair({}, { a: 90, b: 45 }, 5), 'each by itself');
  assert.match(said(pair({ size: [3.4, 3.4, 0.4] }, undefined, 2.6)), /not of one size, so they can't mesh\. Next time make "b" with its 20 teeth 4\.4 wide/);
  assert.match(said(pair({}, undefined, 3.3)), /too far apart to mesh\. Next time put their middles 3 apart, not 3\.3/);
  assert.match(said(pair({}, undefined, 2.7)), /too near each other to mesh/);
  assert.match(said(pair({ tilt: [0, 0, 0] })), /stand on each other, not in the gaps\..* Add 9 to the z of its "tilt"/);
  assert.match(said(pair({}, { a: 90, b: 45 })), /don't turn together\. As "a" turns 90°, "b" with its 20 teeth has to turn -45°, not 45°/);
  // As the picture has them: at any angle from the first, and for an odd number of teeth.
  for (const [n, b] of [[20, 0], [15, 0], [20, 90], [15, 50], [12, 200]]) {
    const [far, wide] = [(0.2 * (10 + n)) / 2, 0.2 * (n + 2)];
    const at = [far * Math.cos((b * Math.PI) / 180), 6 + far * Math.sin((b * Math.PI) / 180), 0];
    const tilt = [0, 0, b * (1 + 10 / n) + 180 + 180 / n];
    const two = (z) => model([box('wall', [0, 5, -0.6], [9, 9.8, 0.6]), { ...gear('a', 0, 10, 2.4), at: [0, 6, 0] }, { ...gear('b', 0, n, wide), at, tilt: [0, 0, z] }], { joints: { a: 90, b: -900 / n }, arrows: seen });
    quiet(two(tilt[2]), `${n} teeth at ${b}°`);
    assert.match(said(two(tilt[2] + 180 / n)), /stand on each other/, `${n} teeth at ${b}°, half a tooth on`);
  }
});

test('a named part that others hide where the model is first seen from is told, with a side from which all named can be seen', () => {
  const wall = box('wall', [0, 1.7, 2], [6, 3, 0.4]);
  const lamp = box('lamp', [0, 1.2, 0], [1, 2, 1]);
  const named = { names: { lamp: '' } };
  const note = said(model([wall, lamp], named, { view: [0, 10] }));
  assert.match(note, /"lamp" is mostly behind "wall" at 1 s \(the page makes that pale then\)\. Next time try "view": \[(-?\d+), (\d+)\], from which all of it can be seen/);
  const view = note.match(/"view": \[(-?\d+), (\d+)\]/).slice(1).map(Number);
  quiet(model([wall, lamp], named, { view }), 'from the side it advises');
  quiet(model([{ ...wall, tone: 'glass' }, lamp], named, { view: [0, 10] }), 'glass hides nothing');
  assert.doesNotMatch(said(model([wall, lamp], {}, { view: [0, 10] })), /mostly behind/, 'no pose speaks of it');
  assert.doesNotMatch(said(model([wall, lamp], { names: {}, arrows: [{ on: 'lamp', way: [1, 0, 0], says: 'Here' }] }, { view: [0, 10] })), /mostly behind/, 'an arrow and its words are drawn over what is before them');
  quiet(model([wall, lamp], { ...named, hide: ['wall'] }, { view: [0, 10] }), 'the wall is not there');
  assert.match(said(model([wall, lamp], named)), /^$|behind/, 'without a view it is seen as the page shows it');
  // Shut in on all sides there is no better view to name.
  const shut = said(model([box('chest', [0, 1.7, 0], [4, 3, 4]), box('gem', [0, 1.7, 0])], { names: { gem: '' } }));
  assert.match(shut, /"gem" is mostly behind "chest" at 1 s .*Next time move them apart, or give what is before them the tone "glass", as no other view/);
});

test('a model is turned a little where that shows what a pose names, and stays where it is seen', () => {
  const wall = (more) => box('wall', [0, 1.7, 2], [1.6, 3, 0.4], more);
  const lamp = box('lamp', [0, 1.2, 0], [1, 2, 1]);
  const b = (wide = wall(), view = [0, 10], frame = {}) => model([wide, lamp], { names: { lamp: '' }, ...frame }, { view });
  const turned = (rig) => turnModels({ topic: 'T', goal: 'G', blocks: [rig] });
  const given = b();
  const before = structuredClone(given);
  const { lesson, said: lines } = turned(given);
  assert.deepEqual(given, before, 'the lesson given is not changed');
  const [{ view }] = lesson.blocks;
  assert.ok(Math.abs(view[0]) <= 40 && Math.abs(view[1] - 10) <= 25, `${view}`);
  assert.deepEqual(lines, [`The view of the 3D model "m" was turned from [0, 10] to [${view.join(', ')}] so that "lamp" can be seen.`]);
  quiet(lesson.blocks[0], 'nothing is left to say');
  assert.equal(turnModels(lesson).lesson, lesson, 'and it is not turned again');
  for (const good of [b(wall({ tone: 'glass' })), b(wall(), [60, 10]), b(wall(), [0, 10], { names: {} })]) {
    const lesson = { topic: 'T', goal: 'G', blocks: [good] };
    assert.equal(turnModels(lesson).lesson, lesson, 'a good view stays');
  }
  const shut = model([box('chest', [0, 1.7, 0], [4, 3, 4]), box('gem', [0, 1.7, 0])], { names: { gem: '' } });
  assert.deepEqual(turned(shut).said, [], 'no side is better');
  // A thin disc that faces the student would be seen on its edge from the side.
  const disc = box('lamp', [0, 1.7, 0], [2, 2, 0.1], { shape: 'gear' });
  const near = model([wall({ size: [3.4, 6, 0.4] }), disc], { names: { lamp: '' } }, { view: [30, 10] });
  assert.ok(turned(near).said.length === 0 || turned(near).lesson.blocks[0].view[0] < 55, 'not that far');
});

test('letters that others are before are told, on a named part and on the middle atom of a molecule', () => {
  const crate = box('crate', [0, 2.2, 0], [4, 4, 1], { print: 'N' });
  const post = (x) => box('post', [x, 2.2, 1.5], [1.6, 3, 0.4]);
  const named = { names: { crate: '' } };
  const front = { view: [0, 5] };
  const note = said(model([crate, post(0)], named, front));
  assert.match(note, /the letters on "crate" can't be read at 1 s, as other parts are before them\. Next time try "view": \[-?\d+, \d+\]\./);
  quiet(model([crate, post(0)], named, { view: note.match(/"view": \[(-?\d+), (\d+)\]/).slice(1).map(Number) }), 'from the side it advises');
  quiet(model([crate, post(1.6)], named, front), 'beside the letters');
  quiet(model([{ ...crate, print: undefined }, post(0)], named, front), 'nothing is printed there');
  quiet(model([crate, post(0)], {}, front), 'no pose speaks of it');
  quiet(model([crate, post(0)], { ...named, hide: ['post'] }, front), 'what was before it is gone');

  const ball = (id, kind, at, size) => ({ id, ...(at ? { parent: 'c', at } : {}), shape: 'atom', kind, size: [size, size, size] });
  const bond = (id, more = {}) => ({ id: `to-${id}`, shape: 'cylinder', between: ['c', id], thick: 0.2, ...more });
  const molecule = (front, others = ['left', 'right']) => {
    const at = { left: [-2, 0, 0], right: [2, 0, 0] };
    const parts = [ball('c', 'C', null, 1.6), ball('front', 'H', front, 1), ...others.map((id) => ball(id, 'H', at[id], 1))];
    return { type: 'rig', id: 'm', view: [0, 5], parts: [...parts, ...parts.slice(1).map((p) => bond(p.id))], keyframes: [{ t: 0, names: { front: '' } }, { t: 1, names: { front: '' }, move: [0, 0, 1] }] };
  };
  assert.match(said(molecule([0, 0.1, 2])), /the letters on "c" can't be read at 0 s/);
  quiet(molecule([0, 2, 0.5]), 'over it');
  quiet(molecule([0, 0.1, 2], ['left']), 'it holds two others only');
});

test('a part that hangs in the air is told, not atoms, hands, a field, planets or what moves', () => {
  const up = (more) => model([...legs, box('lid', [3, 4, 0], [1, 1, 1], more)]);
  assert.match(said(up()), /"lid" hangs in the air and touches no other part\. Next time give it a stand/);
  quiet(up({ shape: 'atom', kind: 'C' }));
  quiet(up({ shape: 'hand', kind: 'left open', size: [4.5, 1.25, 2.6] }));
  quiet(model([...legs, box('lid', [3, 4, 0])], { slide: { lid: [0, -1, 0] } }), 'it moves');
  quiet(model([...legs, box('field', [3, 4, 0], [2, 2, 0.1], { shape: 'ring' })], { flow: { field: 1 } }), 'something runs in it');
  quiet(model([...legs, box('lid', [3, 4, 0]), { id: 'string', shape: 'tube', between: ['lid', 'foot'], thick: 0.1 }]), 'it hangs from a string');
  const planet = (id, x) => box(id, [x, 0, 0], [1, 1, 1], { shape: 'sphere', parent: 'sun' });
  quiet({ type: 'rig', id: 'm', parts: [{ id: 'sun', shape: 'sphere', size: [3, 3, 3] }, planet('mars', 4), planet('venus', -6), planet('earth', 8)], keyframes: [{ t: 0, names: { mars: '' } }, { t: 1, names: { mars: '' }, move: [0, 0, 1] }] }, 'all stand apart');
});

test('a hand pulled out of its form is told, with a size that fits', () => {
  const hand = (size) => model([box('hand', [0, 2, 0], size, { shape: 'hand', kind: 'right open' })]);
  quiet(hand([2.25, 0.63, 1.3]));
  assert.match(said(hand([2, 2, 2])), /"hand" is pulled out of the form of a hand\. Next time give it a size like \[3\.68, 1\.02, 2\.13\]/);
});

test('a colour that a caption names and no part has is told', () => {
  const on = (caption, more = {}) => model([...legs, box('part', [3, 0.7, 0], [1, 1, 1], more)], { caption });
  assert.match(said(on('The violet side goes up.', { tone: 'blue' })), /the caption at 1 s speaks of something violet, and no part is violet\. Next time give the part it means that "tone"/);
  quiet(on('The violet side goes up.', { tone: 'violet' }));
  quiet(on('The red half is north.', { shape: 'magnet' }), 'a magnet is red and blue');
  quiet(on('The copper glows orange.', { shape: 'coil' }), 'so is a coil without a tone');
  quiet(on('He was bored and hundreds came.'), 'a colour is a word of its own');
});

test('a part nobody can see is told, not one behind glass or one that shows in another pose', () => {
  const inside = (more = {}, frame = {}) => model([box('chest', [0, 1.7, 0], [4, 3, 4], more), box('gem', [0, 1.7, 0])], frame);
  assert.match(said(inside()), /"gem" can't be seen in any pose, as other parts are in the way/);
  quiet(inside({ tone: 'glass' }));
  quiet(inside({}, { hide: ['chest'] }));
  quiet(inside({}, { slide: { gem: [0, 6, 0] } }));
});

test('a pose that names nothing, in the picture or in its caption, is told', () => {
  const at = (frame) => model(legs, { names: undefined, ...frame });
  const clean = (b) => JSON.parse(JSON.stringify(b));
  assert.match(said(clean(at({ caption: 'Now it goes on.' }))), /the pose at 1 s names no part, in the picture or in the caption\. Next time say with "names" what to look at/);
  quiet(clean(at({ caption: 'Now the legs carry it.' })), 'the caption speaks of a leg');
  quiet(clean(at({ caption: undefined })), 'one with no caption is there for the move only');
  quiet(clean(at({ arrows: [{ on: 'leg', way: [-1, 0, 0] }] })));
  // Called as on the drawing of the steps that play it.
  const blocks = [
    { type: 'diagram', id: 'd', step: false, view: [10, 10], shapes: [{ kind: 'circle', id: 'leg', at: [5, 5], r: 2 }], labels: [{ on: 'leg', text: 'Strut' }] },
    clean(at({ caption: 'Now the strut carries it.' })),
    { type: 'steps', id: 's', diagram: 'd', items: [{ text: 'Look.', rig: 'm', t: 0 }, { text: 'Look again.', rig: 'm', t: 1 }] },
  ];
  assert.deepEqual(modelNotes({ blocks }), []);
  assert.equal(modelNotes({ blocks: blocks.slice(0, 2) }).length, 1);
});

test('a tone or letters that do nothing are told', () => {
  const part = (more) => model([...legs, box('part', [3, 0.7, 0], [1, 1, 1], more)]);
  assert.match(said(part({ shape: 'magnet', tone: 'green' })), /the "tone" of "part" does nothing, as a magnet is red and blue/);
  assert.match(said(part({ shape: 'atom', kind: 'C', tone: 'green' })), /the "tone" of "part" does nothing, as an atom/);
  assert.match(said(part({ shape: 'bulb', tone: 'green' })), /the "tone" of "part" does nothing, as a bulb/);
  assert.match(said(part({ shape: 'magnet', print: 'N' })), /the "print" of "part" does nothing/);
  quiet(part({ shape: 'bulb', tone: 'yellow' }));
});

test('two poses that look alike are told, not where something moves, goes, gets an arrow or goes all the way round', () => {
  const pose = (frame) => model([box('bar', [0, 1, 0], [3, 1, 1], { axis: 'y' })], { move: [0, 0, 0], ...frame });
  assert.match(said(pose({})), /the poses at 0 s and 1 s look alike, as nothing moves/);
  quiet(pose({ names: { bar: '' } }), 'other names on the same picture');
  const three = pose({ names: { bar: '' } });
  three.keyframes.push({ t: 2, names: { bar: 'Bar' } });
  assert.match(said(three), /the poses at 0 s, 1 s and 2 s look alike/, 'three in a row, whatever they name');
  quiet(pose({ joints: { bar: 20 } }));
  quiet(pose({ joints: { bar: 360 } }), 'once round');
  quiet(pose({ slide: { bar: [1, 0, 0] } }));
  quiet(pose({ hide: ['bar'] }));
  quiet(pose({ arrows: [{ on: 'bar', way: [0, 1, 0] }] }));
});

test('a round part whose turning nobody sees is told, not one with a turn arrow, a flow or a mark', () => {
  const drum = box('drum', [0, 2, 0], [2, 2, 2], { shape: 'cylinder', axis: 'y' });
  const stand = box('stand', [0, 0.6, 0], [0.4, 0.8, 0.4]);
  const pin = { ...box('pin', [0.7, 1.1, 0], [0.3, 0.3, 0.3]), parent: 'drum' };
  const turned = (frame, more = [], round = drum) => model([round, stand, ...more], { joints: { drum: 180 }, ...frame });
  assert.match(said(turned()), /hard to see that "drum" turns, .* Next time put an arrow of kind "turn" on it, or a mark off its middle/);
  quiet(turned({ joints: { drum: 60 } }), 'a small turn');
  quiet(turned({ arrows: [{ on: 'drum', kind: 'turn' }] }));
  quiet(turned({ flow: { drum: 1 } }));
  quiet(turned({}, [pin]));
  quiet(turned({}, [], { ...drum, size: [2, 2, 2], tilt: [90, 0, 0] }), 'it goes over like a rolling log seen end on');
});

test('of an old model only the pose that names nothing is told, and three lines at most of one with everything wrong', () => {
  const { blocks } = JSON.parse(readFileSync(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8')).lesson;
  assert.deepEqual(modelNotes({ blocks }), ['In the 3D model "move" the pose at 2.4 s names no part, in the picture or in the caption. Next time say with "names" what to look at.']);
  const hand = box('hand', [4, 5, 3], [2, 2, 2], { shape: 'hand', kind: 'right open' });
  const bad = model([...legs, box('lid', [3, 4, 0]), box('chest', [0, 1.7, 0], [3, 3, 3]), box('gem', [0, 1.7, 0]), hand, box('bar', [-5, 0.7, 3], [1, 1, 1], { shape: 'magnet', tone: 'ink' })], { caption: 'A violet one.', names: { gem: '' } });
  const notes = rigNotes(bad);
  assert.equal(notes.length, 3);
  assert.match(notes[0], /"gem" is mostly behind "chest"/, 'the worst first');
});

test('the largest model there can be is looked at in good time', () => {
  const ids = Array.from({ length: LIMITS.parts - 1 }, (_, i) => `p${i}`);
  const path = (i) => Array.from({ length: LIMITS.path[1] }, (_, k) => [Math.sin(i + k), Math.cos(2 * i + k), Math.sin(i * k)]);
  const parts = [{ id: 'board', shape: 'box', size: [1, 1, 1] }, ...ids.map((id, i) => ({ id, parent: 'board', axis: 'y', ...(i % 2 ? { shape: 'tube', path: path(i), thick: 0.2 } : { shape: 'ring', size: [2, 2, 2], at: [Math.sin(i), 0, Math.cos(i)] }) }))];
  const keyframes = Array.from({ length: LIMITS.keyframes }, (_, t) => ({ t, joints: Object.fromEntries(ids.map((id, i) => [id, (7 * i * t) % 360])), names: Object.fromEntries([0, 1, 2].map((k) => [ids[(3 * t + k) % ids.length], ''])) }));
  const b = { type: 'rig', id: 'm', parts, keyframes };
  assert.deepEqual(checkLesson({ topic: 'T', goal: 'G', blocks: [b] }), []);
  const start = performance.now();
  rigNotes(b);
  const took = performance.now() - start;
  assert.ok(took < 3000, `${Math.round(took)} ms`);
});
