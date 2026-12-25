// node advice.mjs : wrong pictures, each put right word for word as the message says. No message may lead to another one.
import { checkScene } from '../src/scene/check.js';
const guess = { q: 'What is {a}?', options: ['This', 'That'], answer: 0, because: 'So it is.' }, box = (id, at, size, more = {}) => ({ id, name: id.toUpperCase(), shape: 'box', at, size, ...more });
const scene = (parts, stages) => ({ id: 'x', caption: 'Something cut open.', guess: stages ? { ...guess, after: 1 } : guess, parts, ...(stages && { stages }) });
const set = (id, v) => (s) => Object.assign(s.parts.find((p) => p.id === id), v), last = (id) => (s) => s.parts.push(...s.parts.splice(s.parts.findIndex((p) => p.id === id), 1)), all = (...f) => (s) => f.forEach((g) => g(s));
const told = (said, number) => +said.map((m) => m.match(number)?.[1]).find(Boolean); // the number that a message gives
const cases = {
  'a nail through two boards': [scene([box('a', [0, 1], [10, 2], { tone: 'straw' }), box('b', [0, 3], [10, 2], { tone: 'cream' }), box('nail', [0, 2], [0.6, 5], { round: 'standing', tone: 'grey' })]), set('nail', { in: ['a', 'b'] })],
  'the same, one board named already': [scene([box('a', [0, 1], [10, 2], { tone: 'straw' }), box('b', [0, 3], [10, 2], { tone: 'cream' }), box('nail', [0, 2], [0.6, 5], { in: 'a', round: 'standing', tone: 'grey' })]), set('nail', { in: ['a', 'b'] })],
  'a nail in a hole through two boards': [scene([box('a', [0, 1], [10, 2], { tone: 'straw' }), box('b', [0, 3], [10, 2], { tone: 'cream' }), box('hole', [0, 2], [0.8, 4], { in: 'a', empty: true, round: 'standing' })]), set('hole', { in: ['a', 'b'] })],
  'a post a little in the ground': [scene([box('a', [0, -2], [10, 4]), box('post', [0, 1.5], [1, 4])]), set('post', { in: 'a' })],
  'a post deep in the ground': [scene([box('a', [0, -2], [10, 4]), box('post', [0, 0], [1, 5])]), set('post', { in: 'a' })],
  'a stone in the wall': [scene([box('a', [0, 0], [10, 6]), box('stone', [2, 0], [2, 2])]), set('stone', { in: 'a' })],
  'what covers a small thing': [scene([box('small', [0, 0], [2, 2]), box('a', [0, 0], [8, 6], { name: 'Big' })]), all(set('small', { in: 'a' }), last('small'))],
  'a big thing over the edge of a small one': [scene([box('small', [4, 0], [2, 2]), box('a', [0, 0], [7, 6], { name: 'Big' })]), all(set('small', { in: 'a' }), last('small'))],
  'a rod and a crank side by side': [scene([box('a', [0, 0], [2, 6]), box('rod', [1.2, 3], [2, 6])]), set('rod', { at: [2.1, 3] })],
  'a part that comes later': [scene([box('b', undefined, [1, 1], { on: 'a', x: 0 }), box('a', [0, -1], [6, 2])]), last('b')],
  'a list too short': [scene([box('a', [0, -1], [12, 2]), box('pin', undefined, [1, [1, 2]], { on: 'a', x: -3, row: { n: 3, step: 3 } })]), set('pin', { size: [1, [1, 2, 3]] })],
  'a size for each copy': [scene([box('a', [0, -1], [12, 2]), box('pin', undefined, [[1, 1], [1, 2]], { on: 'a', x: -3, row: { n: 3, step: 3 } })]), set('pin', { size: [[1, 1], [1, 2], [2, 3]] })],
  'a space that goes on into another part': [scene([box('a', [0, 1], [10, 2]), box('b', [0, 3], [10, 2], { tone: 'cream' }), box('hole', [0, 2], [2, 4], { empty: true, in: 'a' })]), set('hole', { in: ['a', 'b'] })],
  'water that has no space': [scene([box('a', [0, 0], [8, 6]), { id: 'w', name: 'Water', shape: 'fill', in: 'a', level: 0.5 }]), (s) => { s.parts.splice(1, 0, box('room', [0, 0], [6, 4], { in: 'a', empty: true })); set('w', { in: 'room' })(s); }],
  'not on what it stands on': [scene([box('a', [0, -1], [6, 2]), box('b', undefined, [1, 1], { on: 'a', x: 5 })]), set('b', { x: 2 })],
  'a stage where nothing changes': [scene([box('a', [0, 0], [6, 4]), box('b', [0, 5], [2, 2])], [{ do: 'Go', then: 'Nothing', change: { b: { at: [0, 5] } } }]), (s) => { s.stages[0].lit = 'b'; }],
  'words too long for their parts, and no names': [{ ...scene([box('a', [0, 0], [2, 4], { print: 'on this side', name: undefined }), box('b', [6, 0], [2, 4], { print: 'on that side', name: undefined })]), guess: { ...guess, q: 'Which is which?' } }, all(set('a', { print: 'x' }), set('b', { print: 'y' }))],
  'a view from above': [{ ...scene([box('a', [0, 0], [6, 4]), box('b', [0, 5], [2, 2])]), view: 'above' }, (s) => { delete s.view; }],
  'a coin behind a ball': [scene([{ id: 'a', name: 'Ball', shape: 'oval', at: [9, 5], size: [6, 6] }, box('tank', [0, 3], [10, 6]), box('coin', [9, 1.76], [1.2, 0.4])]), set('a', { cut: true })],
  'something small in a wide picture': [scene([box('a', [0, 0], [40, 6]), box('ant', [0, 4], [0.1, 0.1])]), (s, said) => set('ant', { size: [told(said, /at least ([\d.]+) long/), told(said, /and ([\d.]+) thick/)] })(s)],
  'something small in a high picture': [scene([box('a', [0, 0], [6, 30]), box('ant', [4, 0], [0.1, 0.1])]), (s, said) => set('ant', { size: [told(said, /at least ([\d.]+) long/), told(said, /and ([\d.]+) thick/)] })(s)],
  'something small beside a ball that bulges': [scene([{ id: 'a', name: 'Ball', shape: 'oval', at: [0, 0], size: [20, 20] }, box('ant', [12, 0], [0.1, 0.1])]), (s, said) => set('ant', { size: [told(said, /at least ([\d.]+) long/), told(said, /and ([\d.]+) thick/)] })(s)],
  'rows in each other': [scene([box('a', [0, 0], [20, 1]), { ...box('post', undefined, [2, 3], { on: 'a', round: 'standing', row: { n: 3, step: [4, 1], rows: 2 } }) }]), (s, said) => set('post', { row: { n: 3, step: [told(said, /step: \[([\d.]+)/), told(said, /step: \[[\d.]+, ([\d.]+)/)], rows: 2 } })(s)],
  'a wire too thin': [scene([box('a', [0, 0], [10, 6]), { id: 'wire', name: 'Wire', shape: 'pipe', points: [[-4, 4], [4, 4]], wide: 0.03 }]), (s, said) => set('wire', { wide: told(said, /at least ([\d.]+) thick/) })(s)],
  'a level drawn as a wire': [scene([box('a', [0, 0], [10, 6]), { id: 'wire', name: 'Level', shape: 'pipe', points: [[-4, 4], [4, 4]], wide: 0.03 }]), (s) => { const p = s.parts[1]; p.shape = 'line'; delete p.wide; }],
  'the letter of what comes later': [scene([box('a', [0, 0], [6, 4]), box('b', [0, 5], [2, 2], { hide: 'above' })], [{ do: 'Go', then: 'It comes', show: 'b' }]), (s) => { s.guess.q = 'What does b do to {a}?'; }, (s) => { s.guess.q = 'What does {b} do to {a}?'; }],
  'only half of what is round': [scene([{ id: 'a', name: 'Cup', shape: 'path', round: 'standing', points: [[0, 0], [3, 0], [3, 5], [2.6, 5], [2.6, 0.4], [0, 0.4]] }, box('b', [0, -1], [8, 1])]), set('a', { points: [[-3, 0], [3, 0], [3, 5], [2.6, 5], [2.6, 0.4], [-2.6, 0.4], [-2.6, 5], [-3, 5]] })],
  'a small name on a part too small': [scene([box('a', [0, 0], [6, 4]), box('b', [0, 5], [2, 2]), { ...box('ant', [2, 2.1], [0.02, 0.02]), name: undefined, small: 'Ant' }]), set('ant', { size: [0.4, 0.4], at: [2, 2.2] })],
  'a small name on a part that has one': [scene([box('a', [0, 0], [6, 4], { small: 'Wall' }), box('b', [0, 5], [2, 2])]), (s) => { delete s.parts[0].small; }],
  'a line on a part without a name': [scene([box('a', [0, 0], [6, 4]), box('b', [0, 5], [2, 2]), { ...box('c', [2, 5], [1, 1]), name: undefined, about: 'Holds the lid.' }]), set('c', { small: 'Bolt', at: [1.5, 3] })],
};
let good = 0;
for (const [name, [s, fix, first]] of Object.entries(cases)) { first?.(s); const was = checkScene(structuredClone(s)).problems, t = structuredClone(s); fix(t, was); const now = checkScene(t).problems, ok = was.length && !now.length; if (ok) good++; console.log(`${ok ? 'good ' : 'CHECK'} ${name}\n     ${was.join('\n     ') || 'nothing said'}${now.length ? `\n  -> ${now.join('\n     ')}` : ''}`); }
console.log(good, 'of', Object.keys(cases).length);
