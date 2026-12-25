// node mended.mjs : what the tool puts right by itself, and that it says so, changes nothing else, and never makes it worse.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mended } from '../src/scene/author.js';
import { checkScene } from '../src/scene/check.js';
import { LIMITS } from '../src/scene/words.js';
const guess = { q: 'What is {a}?', options: ['This', 'That'], answer: 0, because: 'So it is.' };
const box = (id, at, size, more = {}) => ({ id, name: id.toUpperCase(), shape: 'box', at, size, ...more });
const scene = (parts, more = {}) => ({ id: 'x', caption: 'Something cut open.', guess: { ...guess, ...(more.stages && { after: 1 }), ...more.guess }, parts, ...(more.stages && { stages: more.stages }) });
const part = (r, id) => r.scene.parts.find((p) => p.id === id);
const order = (r) => r.scene.parts.map((p) => p.id).join(' ');
const come = [{ do: 'Go', then: 'It comes', show: 'b' }];
const cup = { id: 'cup', name: 'Cup', shape: 'path', points: [[-5, 6], [-4, 6], [-3, 1], [3, 1], [4, 6], [5, 6], [4, 0], [-4, 0]], round: 'standing', tone: 'sky' };
const fine = (r) => !r.problems.length && !r.did.length;
const plain = { guess: { q: 'What is this?' } };
const many = (n) => Array.from({ length: n }, (_, i) => box(`b${i}`, [i * 2, 1], [1.4, 2], { name: `Post ${'ABCDEFGHIJ'[i]}` }));

// name: [the picture, what must be true of the result]
const cases = {
  'what a part stands on comes after it': [scene([box('b', undefined, [1, 1], { on: 'a', x: 0 }), box('a', [0, -1], [6, 2])]), (r) => order(r) === 'a b' && !r.did.length],
  'a tower listed from the top': [scene([box('c', undefined, [1, 1], { on: 'b' }), box('b', undefined, [3, 1], { on: 'a', x: 0 }), box('a', [0, -1], [6, 2])]), (r) => order(r) === 'a b c'],
  'two parts, each in the other': [scene([box('a', [0, 0], [6, 4], { in: 'b' }), box('b', [0, 0], [2, 2], { in: 'a' })]), (r) => r.problems.some((p) => p.includes('comes later'))],
  'a letter there is not yet': [scene([box('a', [0, 0], [6, 4]), box('b', [0, 3], [2, 2], { hide: 'above' })], { stages: come, guess: { q: 'What does {b} do to {a}?', options: ['Squeeze {b}', 'Lift it'] } }), (r) => r.scene.guess.q === 'What does B do to {a}?' && r.scene.guess.options[0] === 'Squeeze B' && r.did.length === 1],
  'the reason may name what has come by then': [scene([box('a', [0, 0], [6, 4]), box('b', [0, 3], [2, 2], { hide: 'above' })], { stages: come, guess: { because: 'Because {b} came.' } }), (r) => r.scene.guess.because === 'Because {b} came.' && !r.did.length],
  'a stone in the wall': [scene([box('a', [0, 0], [10, 6]), box('stone', [2, 0], [2, 2])]), (r) => part(r, 'stone').in.join() === 'a' && r.did[0].includes('stone lies in a')],
  'the same, listed the other way round': [scene([box('stone', [2, 0], [2, 2]), box('a', [0, 0], [10, 6])]), (r) => part(r, 'stone').in.join() === 'a' && order(r) === 'a stone'],
  'a nail through two boards': [scene([box('a', [0, 1], [10, 2], { tone: 'straw' }), box('b', [0, 3], [10, 2], { tone: 'cream' }), box('nail', [0, 2], [0.6, 5], { round: 'standing', tone: 'grey' })]), (r) => [...part(r, 'nail').in].sort().join() === 'a,b' && r.did.length === 2],
  'a row of piles in the mud': [scene([box('a', [0, -2], [12, 4]), box('pile', [-4, 0], [0.8, 5], { row: { n: 5, step: 2 } })]), (r) => part(r, 'pile').in.join() === 'a'],
  'sunk only after a stage': [scene([box('a', [0, 0], [10, 6]), box('b', [0, 6], [2, 2])], { stages: [{ do: 'Drop', then: 'It sinks in', change: { b: { at: [0, 1] } } }] }), (r) => part(r, 'b').in.join() === 'a' && r.did[0].includes('after stages[0]')],
  'nine names, one of them in no text': [scene(many(9), { guess: { q: `Which is right: ${many(8).map((p) => p.name).join(', ')}?` } }), (r) => r.scene.parts.filter((p) => p.name).length === LIMITS.named[1] && !part(r, 'b8').name && r.did[0].includes('Post I')],
  'nine names, all of them needed': [scene(many(9), { guess: { q: 'Which one?', because: many(9).map((p) => p.name).join(', ') } }), (r) => r.problems.some((p) => p.includes('9 have a name')) && r.scene.parts.every((p) => p.name)],
  // ---- What lies in the hollow of an outline is in it: nothing to put right
  'an egg in its cup': [scene([cup, { id: 'egg', name: 'Egg', shape: 'oval', at: [0, 5], size: [5, 7], in: 'cup' }], plain), fine],
  'soup in a bowl that is one outline': [scene([cup, { id: 'room', shape: 'path', points: [[-4, 6], [-3, 1], [3, 1], [4, 6]], in: 'cup', empty: true }, { id: 'soup', name: 'Soup', shape: 'fill', in: 'room', level: 0.6, tone: 'rose' }], plain), fine],
  'a screw in the slit of its plug': [scene([{ id: 'plug', name: 'Plug', shape: 'path', points: [[0, 2], [8, 2], [8, 1], [1, 1], [1, -1], [8, -1], [8, -2], [0, -2]], tone: 'green' }, box('screw', [6, 0], [8, 1.6], { in: 'plug' })], plain), fine],
  'but not a stone beside the cup': [scene([cup, box('stone', [9, 1], [2, 2], { in: 'cup' })], plain), (r) => r.problems.some((p) => p.includes('stone is not in cup'))],
  'something else is wrong as well': [scene([box('a', [0, 0], [10, 6]), box('stone', [2, 0], [2, 2]), box('tree', undefined, [1, 2], { on: 'a', x: 30 })]), (r) => r.problems.length === 1 && r.problems[0].startsWith('tree does not stand on a')],
  // ---- In a room of what it hangs from or stands on
  'a stone that grows from the roof of a cave': [scene([{ id: 'drip', name: 'Drip', shape: 'path', under: 'rock', points: [[-1, 3], [1, 3], [0, 1]], tone: 'straw' }, box('rock', [0, 0], [14, 10]), box('cave', [0, 0], [8, 6], { in: 'rock', empty: true })]), (r) => part(r, 'drip').in.join() === 'cave' && order(r) === 'rock cave drip' && r.did[0].includes('hangs there, not below rock')],
  'a table given a height in the house it stands on': [scene([box('a', [0, 5], [12, 10]), box('hall', [0, 5], [10, 8], { in: 'a', empty: true }), box('table', [2, 3], [3, 2], { on: 'a' })]), (r) => part(r, 'table').in.join() === 'hall' && r.did[0].includes('stands there, not on top of a')],
  'a chimney on the house stays on the roof': [scene([box('a', [0, 5], [12, 10]), box('hall', [0, 5], [10, 8], { in: 'a', empty: true }), box('stack', [2, 11], [1, 2], { on: 'a' })]), (r) => !part(r, 'stack').in && !r.did.length],
  'nor does a hill stand in the hole that goes through it': [scene([box('a', [0, 0], [14, 4]), { id: 'hill', name: 'Hill', shape: 'path', on: 'a', points: [[-5, 2], [-1, 6], [1, 6], [5, 2]], tone: 'grey' }, box('vent', [0, 2.5], [1, 8], { in: ['a', 'hill'], empty: true })]), (r) => !part(r, 'hill').in && !r.did.length],
  // ---- Two that cross
  'a tube that ends in its valve': [scene([box('a', [0, 0], [4, 10]), box('room', [0, 0], [3, 9], { in: 'a', empty: true }), box('valve', undefined, [2.6, 2], { on: 'a', round: 'standing', tone: 'red' }), box('tube', [0, 1.4], [1, 10.4], { in: ['room', 'a'], round: 'standing' })]), (r) => part(r, 'tube').in.join() === 'room,a,valve' && r.did[0].startsWith('tube goes on into valve, so it was given in: ["room", "a", "valve"]')],
  // ---- A name that can't have a letter
  'an ant on the ground': [scene([box('a', [0, 0], [10, 6]), box('b', [2, 4], [2, 2]), box('ant', [0, 3.05], [0.1, 0.1])]), (r) => !part(r, 'ant').name && r.did[0].startsWith('ant is too small to see on a phone, so its name')],
  'but not when a text needs its letter': [scene([box('a', [0, 0], [10, 6]), box('b', [2, 4], [2, 2]), box('ant', [0, 3.05], [0.1, 0.1])], { guess: { because: 'So {ant} is.' } }), (r) => r.problems.length === 1 && r.problems[0].startsWith('ant is too small')],
  'nor when hardly a name would be left': [scene([box('a', [0, 0], [10, 6]), box('ant', [0, 3.05], [0.1, 0.1])]), (r) => (r.problems.length ? r.problems[0].startsWith('ant is too small') : part(r, 'ant').small)],
  'a skin too thin for 3D': [scene([box('a', [0, 0], [10, 6]), box('b', [2, 4], [2, 2]), { id: 'skin', name: 'Skin', shape: 'pipe', points: [[-5, 3.02], [0.9, 3.02]], wide: 0.03 }]), (r) => !part(r, 'skin').name && r.did[0].includes('so its name') && r.did[0].includes('shape "line"')],
  'a basin whose wall is thinner than a dot': [scene([box('a', [0, 0], [30, 6]), box('b', [9, 4], [2, 2]), box('basin', [-3, 4], [12, 2], { round: 'standing' }), box('room', [-3, 4.1], [11.7, 1.8], { in: 'basin', empty: true }), { id: 'pool', name: 'Pool', shape: 'fill', in: 'room', level: 1, tone: 'blue' }]), (r) => !part(r, 'basin').name && r.did[0].startsWith("basin can't be seen on the flat page: pool covers all of it, so its name ")],
  'a stake that goes on into the floor below the water': [scene([box('a', [0, 0], [12, 8]), box('b', [0, 0.5], [10, 6], { in: 'a', empty: true }), { id: 'sea', name: 'Sea', shape: 'fill', in: 'b', level: 0.5, tone: 'blue' }, box('stake', [2, -1], [0.8, 5], { in: 'sea' })]), (r) => part(r, 'stake').in.join() === 'sea,a' && r.did[0] === 'stake goes on into a, so it was given in: ["sea", "a"]. If it should end there, make it smaller or move it.'],
  'ice above the brim of its tray, two rows of it': [scene([box('tray', [0, 2], [16, 4]), box('cups', [-5, 2.3], [3.8, 3.4], { name: undefined, in: 'tray', empty: true, row: { n: 3, step: 5, rows: 2 } }), box('ice', [-5, 2.6], [3.8, 4], { in: 'cups', row: { n: 3, step: 5, rows: 2 } })], plain), fine],
  'rows of holes so near that they become one slot': [scene([box('block', [0, 5], [16, 10]), { id: 'shaft', name: 'Shaft', shape: 'pipe', points: [[-5, 3], [-5, 11]], wide: 1.6, in: 'block', empty: true, row: { n: 3, step: [5, 1.2], rows: 3 } }], plain), fine],
  'candles that stick far out of a round cake, two rows of them': [scene([box('cake', [0, 2], [12, 4], { round: 'standing' }), box('candle', [-3.5, 5], [0.7, 5], { in: 'cake', round: 'standing', row: { n: 3, step: [3.5, 2.5], rows: 2 } })], plain), fine],
  'shafts from above into a lying log, two rows of them': [scene([box('log', [0, 5], [16, 10], { round: 'lying' }), { id: 'shaft', name: 'Shaft', shape: 'pipe', points: [[-5, 5], [-5, 11]], wide: 1.4, in: 'log', empty: true, row: { n: 3, step: [5, 2.4], rows: 2 } }], plain), fine],
  'shafts all through a lying log': [scene([box('log', [0, 5], [16, 10], { round: 'lying' }), { id: 'shaft', name: 'Shaft', shape: 'pipe', points: [[-5, -1], [-5, 11]], wide: 1.4, in: 'log', empty: true, row: { n: 3, step: [5, 2.4], rows: 2 } }], plain), fine],
  'a buoy that sticks out of the water stays as it is': [scene([box('a', [0, 0], [12, 8]), box('b', [0, 0.5], [10, 6], { in: 'a', empty: true }), { id: 'sea', name: 'Sea', shape: 'fill', in: 'b', level: 0.5, tone: 'blue' }, box('buoy', [2, 1], [1, 2], { in: 'sea' })]), (r) => !r.did.length && !r.problems.length],
  // ---- A letter where there is none
  'an id in the texts beside the guess': [scene([box('a', [0, 0], [10, 6]), box('ball', [0, 0], [2, 2], { in: 'a' })], { guess: { q: 'What does {ball} do?', after: 1 }, stages: [{ do: 'Push {ball}', then: '{ball} moves', say: 'So {ball} is in {a}.', change: { ball: { at: [3, 0] } } }] }), (r) => r.scene.guess.q === 'What does {ball} do?' && r.scene.stages[0].do === 'Push BALL' && r.scene.stages[0].say === 'So BALL is in A.' && r.did.length === 2 && r.did[0] === '{ball} is a letter only in the guess. In the other texts the name stands now: BALL.'],
  // ---- What can't be seen yet when the student guesses
  'a crust that starts as a hair': [scene([box('a', [0, 0], [10, 6]), box('crust', [0, 3.005], [8, 0.01])], { guess: { q: 'What does {crust} do?', after: 1 }, stages: [{ do: 'Wait', then: 'It is thicker', change: { crust: { at: [0, 4], size: [8, 2] } } }] }), (r) => r.scene.guess.q === 'What does CRUST do?' && r.did[0] === 'crust can\'t be seen on the page when the student guesses, and has no letter: the text says "CRUST" instead of {crust}.'],
  'a new ring no wider than the old wood': [scene([box('a', [0, 0], [10, 6], { round: 'standing' }), box('old', [0, 0], [10, 6], { in: 'a', round: 'standing' })], { guess: { q: 'What does {a} do?', after: 1 }, stages: [{ do: 'Wait', then: 'It is thicker', change: { a: { size: [16, 6] } } }] }), (r) => r.scene.guess.q === 'What does A do?'],
  'a thin skin that stays thin keeps its letter': [scene([box('a', [0, 0], [10, 6]), { id: 'skin', name: 'Skin', shape: 'pipe', points: [[-5, 3.1], [5, 3.1]], wide: 0.2 }], { guess: { q: 'What does {skin} do?' } }), (r) => r.scene.guess.q === 'What does {skin} do?' && !r.did.length],
  // ---- What bulges out before something else
  'a coin behind a ball': [scene([{ id: 'a', name: 'Ball', shape: 'oval', at: [9, 5], size: [6, 6] }, box('tank', [0, 3], [10, 6]), box('coin', [9, 1.8], [1.6, 0.36])]), (r) => part(r, 'a').cut === true && r.did[0].startsWith('a is round, and whole it would hide coin in 3D. So it has cut: true now.')],
  'unless the author said that it is whole': [scene([{ id: 'a', name: 'Ball', shape: 'oval', at: [9, 5], size: [6, 6], cut: false }, box('tank', [0, 3], [10, 6]), box('coin', [9, 1.8], [1.6, 0.36])]), (r) => part(r, 'a').cut === false && r.problems.length === 1],
  // ---- A space that goes on into the next part
  'a hole through two boards': [scene([box('a', [0, 1], [10, 2], { tone: 'straw' }), box('b', [0, 3], [10, 2], { tone: 'cream' }), box('hole', [0, 2], [0.8, 4], { in: 'a', empty: true, round: 'standing' })]), (r) => part(r, 'hole').in.join() === 'a,b' && r.did[0].startsWith('hole goes on into b, so it was given in: ["a", "b"]')],
};
let good = 0;
let all = 0;
const test = (name, ok) => (all++, ok ? good++ : console.log('WRONG:', name));
for (const [name, [s, right]] of Object.entries(cases)) {
  const was = JSON.stringify(s);
  const r = mended(s);
  test(name, right(r) && (r.problems.length > 0 || !checkScene(r.scene).problems.length));
  test(`${name}: what was given is left alone`, JSON.stringify(s) === was);
  if (!r.problems.length) test(`${name}: once more changes nothing`, JSON.stringify(mended(r.scene).scene) === JSON.stringify(r.scene));
}
// Nonsense: an answer in words, no crash.
for (const s of [null, undefined, 5, 'a', [], {}, { parts: 5 }, { parts: [null] }, { parts: [{}] }, { parts: [{ id: 'a', in: 'a' }] }, { ...scene([box('a', [0, 0], [1, 1], { name: 7 })]), stages: 'x' }, { ...scene(many(9)), guess: null }, { ...scene(many(9)), stages: [null] }]) {
  let r;
  try {
    r = mended(s);
  } catch (e) {
    r = { problems: [], e };
  }
  test(`nonsense ${JSON.stringify(s)?.slice(0, 60)}: ${r.e?.message ?? 'nothing said'}`, r.problems.length > 0);
}
// What is right already stays as it is.
for (const dir of ['../examples/', '../drafts/'].filter((d) => existsSync(new URL(d, import.meta.url))).map((d) => new URL(d, import.meta.url)))
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const s = JSON.parse(readFileSync(new URL(f, dir)));
    const [now, then] = [checkScene(s), mended(s)];
    if (!now.problems.length) test(`${f} was right, and was changed`, JSON.stringify(then.scene) === JSON.stringify(s) && !then.did.length);
    else test(`${f} is worse than before`, then.problems.length <= now.problems.length);
  }
console.log(good, 'of', all, 'as they should be');
process.exitCode = good === all ? 0 : 1;
