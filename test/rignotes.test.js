// What teach remarks on in a 3D model that holds to the rules (src/lesson/rignotes.js): only what is surely amiss, a few lines
// at most, and nothing on a model that is well made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkLesson, LIMITS } from '../src/lesson/check.js';
import { EXAMPLE } from '../src/lesson/rigguide.js';
import { modelNotes, rigNotes, WORK } from '../src/lesson/rignotes.js';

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

test('a turn arrow whose way goes round against its part is told, and only where it can’t be meant so', () => {
  // A bar on a post, with a bolt fixed to it and a pedal that hangs at its end. turns: how each stands at 0, 2 and 4 s.
  const parts = [box('post', [0, 1.6, -0.6], [0.4, 3, 0.6]), box('bar', [0, 3, 0], [3, 0.4, 0.4], { axis: 'z' }), { ...box('bolt', [1, 0, 0.3], [0.2, 0.2, 0.2]), parent: 'bar' }, { ...box('pedal', [1.4, 0, 0.6], [0.3, 0.2, 0.8]), parent: 'bar', axis: 'z' }];
  const turning = (on, way, turns, pose = 1) => {
    const keyframes = [0, 1, 2].map((n) => ({ t: 2 * n, names: { bar: '' }, joints: Object.fromEntries(Object.entries(turns).map(([id, angles]) => [id, angles[n]])), ...(n === pose && { arrows: [{ on, kind: 'turn', ...(way && { way }), says: 'Round' }] }) }));
    return { ...model(parts), keyframes };
  };
  const told = /the turn arrow on "(bar|bolt)" at 2 s goes the other way round than the part turns then\. Next time leave out its "way", or turn it round: \[0, 0, -1\]/;
  const right = { bar: [0, -50, -100] };
  assert.match(said(turning('bar', [0, 0, 1], right)), told);
  assert.match(said(turning('bar', [0, 0, 1], right)), /say in the chat which way "bar" turns\.$/, 'the student sees it by now');
  assert.match(said(turning('bolt', [0, 0, 1], right)), told, 'what is fixed to it turns as it does');
  assert.match(said(turning('bar', [0, 0, 1], { bar: [1080, 0, -1080] })), told, 'however fast');
  assert.match(said(turning('bar', [0, 0, 1], { bar: [0, 0, -50] })), told, 'it starts there');
  quiet(turning('bar', [0, 0, -2], right), 'with it');
  quiet(turning('bar', undefined, right), 'the page takes the right way');
  quiet(turning('bar', [0, 0, 1], { bar: [0, 50, 0] }), 'it tells how the part came there');
  quiet(turning('bar', [0, 0, 1], { bar: [0, -50, -50] }), 'the part stands still then: it may be a push back');
  quiet(turning('bar', [0, 0, 1], right, 2), 'in the last pose nothing comes any more');
  quiet(turning('bar', [0, 1, 0], right), 'about another axis');
  quiet(turning('pedal', [0, 0, -1], { bar: [0, -50, -100], pedal: [0, 50, 100] }), 'a pedal that stays level goes round with its crank');
  quiet(turning('pedal', [0, 0, 1], { bar: [0, -50, -100], pedal: [0, 50, 100] }), 'and turns on it the other way');
  // Also where the crank is the root, which turns by itself.
  const wheel = (on, z) => ({ type: 'rig', id: 'm', parts: [{ id: 'crank', shape: 'box', size: [4, 0.4, 0.4] }, { ...box('pedal', [1.7, 0, 0.5], [0.3, 0.2, 0.8]), parent: 'crank', axis: 'z' }], keyframes: [{ t: 0, names: { crank: '' }, arrows: [{ on, kind: 'turn', way: [0, 0, z], says: 'Round' }] }, { t: 2, names: { pedal: '' }, turn: [0, 0, -100], joints: { pedal: 30 } }] });
  quiet(wheel('pedal', -1), 'with the crank');
  quiet(wheel('crank', -1), 'the root goes with it');
  assert.match(said(wheel('crank', 1)), /"crank" at 0 s goes the other way.* Next time turn it round: \[0, 0, -1\]/, 'the root has no hinge the page could take');
  // The page would take the hinge of the pedal, which does not turn.
  assert.match(said(turning('pedal', [0, 0, 1], right)), /"pedal" at 2 s goes the other way.* Next time turn it round: \[0, 0, -1\]/);
  // What slows a part down is right to go against it.
  const slowed = turning('bar', [0, 0, 1], right);
  const arrow = (over) => ({ ...slowed, keyframes: slowed.keyframes.map((k) => (k.arrows ? { ...k, arrows: over(k.arrows[0]) } : k)) });
  quiet(arrow((a) => [{ ...a, says: 'Friction' }]), 'friction');
  quiet(arrow((a) => [{ on: 'bar', kind: 'turn', says: 'Turns' }, { ...a, says: 'The wind' }]), 'the other arrow shows how it turns');
  // Which words speak of a push that slows is known in English only.
  const lesson = (goal, caption, says) => ({ topic: 'T', goal, blocks: [{ ...slowed, keyframes: slowed.keyframes.map((k) => ({ ...k, caption, ...(k.arrows && { arrows: k.arrows.map((a) => ({ ...a, says })) }) })) }] });
  assert.match(modelNotes(lesson('You see how the bar turns, and what it is that you push.', 'The bar turns.', 'Round')).join(), /the turn arrow on "bar"/);
  assert.deepEqual(modelNotes(lesson('Du siehst, wie die Stange sich dreht und was sie bremst.', 'Die Reibung bremst die Stange, und sie dreht sich langsam.', 'Reibung')), []);
});

test('the side it advises shows both what is named and the letters', () => {
  // A part, and a screen that hides it from one side only.
  const toward = ([round, up], [x, y, z], far) => {
    const [a, b] = [round, up].map((v) => (v * Math.PI) / 180);
    return [x + far * Math.sin(a) * Math.cos(b), y + far * Math.sin(b), z + far * Math.cos(a) * Math.cos(b)];
  };
  const screen = (id, view, from, size, far) => box(id, toward(view, from, far), size, { tilt: [0, view[0], 0] });
  const advised = (note) => note.match(/"view": \[(-?\d+), (\d+)\]/).slice(1).map(Number);
  const check = (parts, names, before) => {
    const frame = { names: Object.fromEntries(names.map((id) => [id, ''])) };
    const first = advised(said(model(parts, frame, { view: [0, 10] })));
    const all = [...parts, ...before(first)];
    const second = advised(said(model(all, frame, { view: [0, 10] })));
    assert.notDeepEqual(second, first);
    assert.doesNotMatch(said(model(all, frame, { view: second })), /mostly behind|can't be read/);
  };
  const lamp = [-4, 1.7, 0];
  const crate = [3, 2.2, 0];
  const named = [box('lamp', lamp), box('crate', crate, [3, 3, 1], { print: 'N' })];
  check([...named, box('wall', [-4, 1.7, 1.5], [1.4, 2.6, 0.2])], ['lamp', 'crate'], (view) => [screen('post', view, [3, 2.2, 0.5], [1.4, 1.4, 0.1], 1.5)]);
  check([...named, box('post', [3, 2.2, 1.5], [1.3, 2.4, 0.2])], ['lamp', 'crate'], (view) => [screen('wall', view, lamp, [1.6, 1.6, 0.2], 1.6)]);
});

test('what is slid in, goes in as a whole or goes into glass is meant to be there', () => {
  const arm = (more) => box('arm', [0, 1, 0], [4, 0.4, 0.4], { offset: [2, 0, 0], axis: 'y', ...more });
  const post = (more) => box('post', [0, 1.2, 3], [1, 2, 1], more);
  const turn = { joints: { arm: -90 } };
  assert.match(said(model([arm(), post()], turn)), /go through each other/);
  quiet(model([arm(), post()], { ...turn, slide: { arm: [0, 0, 0.1] } }), 'pushed along as it turns');
  quiet(model([arm(), post({ tone: 'glass' })], turn), 'into a glass box');
  quiet(model([arm(), post({ shape: 'beaker' })], turn), 'into a beaker');
  const pin = box('arm', [0, 1, 0], [0.4, 0.4, 0.4], { offset: [3, 0, 0], axis: 'y' });
  quiet(model([box('hub', [0, 0.7, 0]), pin, post()], turn), 'all of it goes in, as a pin into its hole');
});

test('gears that lie in other planes, behind each other, or are pushed apart are not told to mesh', () => {
  const wide = pair({ size: [3.4, 3.4, 0.4] }, undefined, 2.6);
  assert.match(said(wide), /not of one size/);
  const moved = (more) => ({ ...wide, parts: wide.parts.map((p) => (p.id === 'b' ? { ...p, ...more } : p)) });
  assert.doesNotMatch(said(moved({ tilt: [0, 90, 0] })), /not of one size/, 'in another plane');
  assert.doesNotMatch(said(moved({ at: [2.6, 3, 1] })), /not of one size/, 'behind the other');
  const [a, b] = [gear('a', 0, 10, 2.4), gear('b', 3, 20, 4.4, { tilt: [0, 0, 9] })];
  const three = (frames) => ({ ...model([...posts, a, b]), keyframes: [{ t: 0, names: { a: '' } }, ...frames] });
  const alone = { t: 2, joints: { a: 90 }, arrows: [{ on: 'a', kind: 'turn' }] };
  assert.match(said(three([alone])), /don't turn together/);
  quiet(three([{ t: 1, slide: { b: [2, 0, 0] }, names: { b: '' } }, alone]), 'pushed out of mesh first');
  // A gear on an arm that goes round goes by what the arm does too.
  const arm = { id: 'arm', parent: 'board', shape: 'box', size: [0.4, 0.4, 0.4], at: [0, 3, -0.6], axis: 'z' };
  const round = (parent) => ({ ...model([...posts, arm, a, { ...b, parent, ...(parent === 'arm' ? { at: [3, 0, 0.6] } : {}) }]), keyframes: [{ t: 0, names: { a: '' } }, { t: 1, joints: { a: 90 }, arrows: [{ on: 'a', kind: 'turn' }] }] });
  assert.match(said(round('board')), /don't turn together/);
  quiet(round('arm'), 'on an arm of its own');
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
  // The page sees through what is before a part only where all of it is hidden (hiders in rignames.js), and so much is said of no other.
  const most = said(model([wall, { ...lamp, size: [1, 3.4, 1], at: [0, 1.9, 0] }], named, { view: [0, 0] }));
  assert.match(most, /"lamp" is mostly behind "wall" at 1 s\. Next/);
  // Where one that is named hides another, what is behind what is told of each.
  const chain = said(model([wall, lamp, box('switch', [0, 1.2, -1.5], [0.6, 1, 0.4])], { names: { lamp: '', switch: '' } }, { view: [0, 10] }));
  assert.match(chain, /"lamp" is mostly behind "wall", and "switch" behind "wall" and "lamp" at 1 s/);
  // Shut in on all sides there is no better view to name.
  const shut = said(model([box('chest', [0, 1.7, 0], [4, 3, 4]), box('gem', [0, 1.7, 0])], { names: { gem: '' } }));
  assert.match(shut, /"gem" is mostly behind "chest" at 1 s .*Next time move them apart, or give what is before them the tone "glass", as no other view/);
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
  const two = molecule([0, 0.1, 2]);
  two.parts.push(...[[2, 2, 0], [2, -2, 0]].map((at, i) => ball(`far${i}`, 'H', at, 1)), ...[0, 1].map((i) => ({ id: `on${i}`, shape: 'cylinder', between: ['right', `far${i}`], thick: 0.2 })));
  quiet(two, 'two atoms hold three each, so the picture is about neither');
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
  const at = (frame) => model([...legs, box('crate', [3, 0.7, 0]), box('drum', [0, 0.7, 0], [1, 1, 1], { shape: 'cylinder' })], { names: undefined, ...frame });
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
  // Where the parts are of three kinds or fewer, the page names them all.
  const few = model([legs[0]], { caption: 'Now it goes on.' });
  delete few.keyframes[1].names;
  quiet(few, 'the page names the board and the leg');
  const drawn = (id) => rigNotes(model([...legs, box(id, [3, 0.7, 0])], { caption: 'Now it goes on.', names: undefined }), { leg: 'Strut' });
  assert.doesNotThrow(() => drawn('constructor'));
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

test('of an old model nothing is told, and three lines at most of one with everything wrong', () => {
  const { blocks } = JSON.parse(readFileSync(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8')).lesson;
  assert.deepEqual(modelNotes({ blocks }), [], 'of its three parts the page names all where a caption speaks of none');
  const hand = box('hand', [4, 5, 3], [2, 2, 2], { shape: 'hand', kind: 'right open' });
  const bad = model([...legs, box('lid', [3, 4, 0]), box('chest', [0, 1.7, 0], [3, 3, 3]), box('gem', [0, 1.7, 0]), hand, box('bar', [-5, 0.7, 3], [1, 1, 1], { shape: 'magnet', tone: 'ink' })], { caption: 'A violet one.', names: { gem: '' } });
  const notes = rigNotes(bad);
  assert.equal(notes.length, 3);
  assert.match(notes[0], /"gem" is mostly behind "chest"/, 'the worst first');
});

// ---- How much it looks at ---------------------------------------------------------------------------------------------

// The work done for a lesson's models, and what is said.
const looked = (blocks, left = WORK) => {
  const budget = { left };
  const notes = modelNotes({ blocks }, budget);
  return { spent: left - budget.left, notes };
};
// As many parts and poses as there can be, each part before others, and all of them turning.
const largest = (id = 'm') => {
  const ids = Array.from({ length: LIMITS.parts - 1 }, (_, i) => `p${i}`);
  const path = (i) => Array.from({ length: LIMITS.path[1] }, (_, k) => [Math.sin(i + k), Math.cos(2 * i + k), Math.sin(i * k)]);
  const parts = [{ id: 'board', shape: 'box', size: [1, 1, 1] }, ...ids.map((name, i) => ({ id: name, parent: 'board', axis: 'y', ...(i % 2 ? { shape: 'tube', path: path(i), thick: 0.2 } : { shape: 'ring', size: [2, 2, 2], at: [Math.sin(i), 0, Math.cos(i)] }) }))];
  const keyframes = Array.from({ length: LIMITS.keyframes }, (_, t) => ({ t, joints: Object.fromEntries(ids.map((name, i) => [name, (7 * i * t) % 360])), names: Object.fromEntries([0, 1, 2].map((k) => [ids[(3 * t + k) % ids.length], ''])) }));
  return { type: 'rig', id, parts, keyframes };
};

test('the work of looking at the models of a lesson has an end, however many and large they are', () => {
  const b = largest();
  assert.deepEqual(checkLesson({ topic: 'T', goal: 'G', blocks: [b] }), []);
  assert.ok(looked([b], 1e9).spent > 2 * WORK, 'one alone would take more');
  const { spent } = looked(Array.from({ length: LIMITS.blocks }, (_, i) => largest(`m${i}`)));
  assert.ok(spent >= WORK && spent < 1.02 * WORK, `${spent} for all of them together`);
});

test('once the work is spent nothing more is said, and what was found before is', () => {
  const hanging = model([...legs, box('lid', [3, 4, 0])]);
  assert.equal(looked([hanging]).notes.length, 1);
  assert.deepEqual(looked([hanging], 0).notes, []);
  assert.equal(looked([hanging, largest()]).notes.length, 1);
  assert.deepEqual(looked([largest(), hanging]).notes.filter((note) => note.includes('lid')), []);
});

test('what takes the most work is looked for last, so a large model has the other remarks all the same', () => {
  const b = largest();
  b.keyframes[0].caption = 'The violet one turns.';
  assert.match(looked([b]).notes.join('\n'), /something violet, and no part is violet/);
  assert.match(looked([b], WORK / 10).notes.join('\n'), /something violet/);
});

test('a scene that stands the same in many poses is looked at once', () => {
  const wall = box('wall', [0, 1.7, 2], [6, 3, 0.4]);
  const lamp = box('lamp', [0, 1.2, 0], [1, 2, 1]);
  const still = (poses) => ({ ...model([wall, lamp]), keyframes: Array.from({ length: poses }, (_, t) => ({ t, names: { lamp: `Lamp ${t}` } })) });
  const [few, many] = [2, 40].map((poses) => looked([still(poses)], 1e9).spent);
  assert.ok(many < 1.6 * few + 1000, `${few} for 2 poses, ${many} for 40`);
});

test('the lessons there are take a small part of it', () => {
  for (const name of ['balisong-y2k']) {
    const { blocks } = JSON.parse(readFileSync(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8')).lesson;
    assert.ok(looked(blocks).spent < WORK / 4);
  }
  assert.ok(looked([EXAMPLE]).spent < WORK / 20);
});
