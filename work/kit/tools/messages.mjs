// node messages.mjs [say] : every message of the check, each brought about by one change to a good picture. say: prints them all.
// Ends with what the check can say but no case here made it say.
import { readFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';

const FILES = ['check.js', 'words.js'].map((f) => new URL(`../src/scene/${f}`, import.meta.url));
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
const { checkScene } = await import(FILES[0].href);

const good = () => ({
  id: 'tank', caption: 'A tank with a tap, cut open.', simplified: 'The wall is drawn thicker than it is.',
  guess: { q: 'The tap opens. What does {water} do?', options: ['It falls', 'It stays'], answer: 0, because: '{water} runs out of the tap.', after: 1 },
  parts: [
    { id: 'tank', name: 'Tank', shape: 'box', at: [0, 3], size: [10, 6], tone: 'straw' },
    { id: 'room', shape: 'box', at: [0, 3.3], size: [8, 5], in: 'tank', empty: true },
    { id: 'water', name: 'Water', shape: 'fill', in: 'room', level: 0.9, tone: 'blue' },
    { id: 'post', name: 'Post', shape: 'box', on: 'tank', x: -3, size: [1, 1], row: { n: 3, step: 3 }, tone: 'grey' },
  ],
  stages: [{ do: 'Open the tap', then: 'The water falls', change: { water: { level: 0.3 } } }],
});
const [TANK, ROOM, WATER, POST] = [0, 1, 2, 3];
const part = (i, v) => (s) => void Object.assign(s.parts[i], v), add = (...p) => (s) => void s.parts.push(...p), guess = (v) => (s) => void Object.assign(s.guess, v), stage = (v) => (s) => void Object.assign(s.stages[0], v);
const drop = (o, k) => void delete o[k], box = (id, at, size, more) => ({ id, shape: 'box', at, size, ...more }), many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const still = (s) => { delete s.stages; delete s.guess.after; }; // no stages: the 3D itself shows the answer

// what it is about: [the change, words the message must have]
const cases = {
  // ---- The picture as a whole
  'not an object': [() => 'a tank', 'must be an object with id'],
  'a hundred parts': [(s) => void (s.parts = many(100, (i) => box(`b${i}`, [i, 0], [1, 1]))), 'is far too many'],
  'nine huge numbers': [(s) => void (s.parts = many(9, (i) => box(`b${i}`, [i, 0], [1e9, 1]))), 'Use a larger unit'],
  'lists in lists': [(s) => { let deep = 1; for (let i = 0; i < 12; i++) deep = [deep]; s.parts[TANK].size = deep; }, 'go too deep'],
  'a huge number': [part(TANK, { size: [1e9, 6] }), 'Use a larger unit'],
  'no caption': [(s) => drop(s, 'caption'), 'caption: is missing'],
  'a caption that is no text': [(s) => void (s.caption = 7), 'caption: must be a few words'],
  'a caption too long': [(s) => void (s.caption = 'A tank. '.repeat(20)), 'letters long. At most 120'],
  'a caption a little too long': [(s) => void (s.caption = 'A tank. '.repeat(17)), 'A little too long, and taken all the same: caption (136 letters, at most 120)', 'note'],
  'the caption tells': [(s) => void (s.caption = 'A tank with a tap: see how it falls.', s.guess.options[0] = 'It falls'), 'gives the answer away'],
  'a field of another name': [part(TANK, { colour: 'red' }), 'Use tone.'],
  'a field there is not': [(s) => void (s.lights = []), 'Here you can use id, caption'],
  'a view from above': [(s) => void (s.view = 'above'), 'use a diagram'],
  'an angle': [part(TANK, { angle: 30 }), 'use a rig'],
  'a bad id': [(s) => void (s.id = 'a tank'), 'id: must be a short name'],
  // ---- Parts
  'no parts': [(s) => drop(s, 'parts'), 'a list of the things'],
  'a part that is no object': [(s) => void (s.parts[WATER] = 'water'), 'must be an object with an id'],
  'thirty parts': [add(...many(30, (i) => box(`b${i}`, [i * 2 - 30, 9], [1, 1]))), 'has 34 parts'],
  'a bad part id': [part(POST, { id: 'the post' }), 'parts[3].id: must be a short name'],
  'an id twice': [part(POST, { id: 'tank' }), 'is used twice'],
  'the second of one thing': [part(POST, { on: 'tank.2' }), 'is one thing, not a row'],
  'the ninth of three': [stage({ lit: 'post.9' }), 'post has 3 copies'],
  'in a number': [part(ROOM, { in: 5 }), 'must be the id of a part'],
  'a name for an id': [part(ROOM, { in: 'Tank' }), 'Did you mean "tank"'],
  'in what is not there': [part(ROOM, { in: 'barrel' }), 'The parts are tank'],
  'in itself': [part(ROOM, { in: 'room' }), 'is the part itself'],
  'in what comes later': [part(ROOM, { in: 'post' }), 'Put post before room'],
  'a size of nothing': [part(TANK, { size: [10, 0] }), 'both more than 0'],
  'a size for some copies': [part(POST, { size: [[1, 1], [1, 2]] }), 'must be a [width, height] for each of the 3 copies, or [widths, heights] with 3 of each'],
  'one number for a size of a row': [part(POST, { size: 1 }), 'must be [width, height] for all 3'],
  'at one number': [part(TANK, { at: 4 }), 'the middle of the part'],
  'x in words': [part(POST, { x: 'left' }), 'where its middle is'],
  'deep below 0': [part(TANK, { deep: -2 }), 'must be a number, 0 or more'],
  'a level of 70': [part(WATER, { level: 70 }), 'from 0 (nothing) to 1 (full)'],
  'a tone there is not': [part(TANK, { tone: 'brown' }), 'must be one of white'],
  'a print that is a number': [part(TANK, { print: 40 }), 'a word or a number in quotes'],
  'a list for one thing': [part(TANK, { size: [[9, 10], 6] }), 'This part has none'],
  'a list too short': [part(POST, { size: [1, [1, 2]] }), 'the list needs 3 values'],
  'two tones for three': [part(POST, { tone: ['grey', 'red'] }), 'the list needs 3 values'],
  'a shape there is not': [part(TANK, { shape: 'cylinder' }), 'must be one of box'],
  'a fill with a size': [part(WATER, { size: [8, 4] }), 'a fill has none: it fills the space it is in'],
  'a fill that stands on something': [part(WATER, { on: 'tank' }), 'parts[2] (water).on: a fill has none'],
  'a word on an arrow': [add({ id: 'flow', shape: 'arrow', points: [[7, 1], [9, 1]], print: 'out' }), 'an arrow has none: it is ink'],
  'cut in words': [part(TANK, { cut: 'yes' }), 'must be true (cut open along the page)'],
  'a space cut open': [part(ROOM, { cut: true }), 'a space is always open'],
  'an oval with points': [add({ id: 'ball', shape: 'oval', at: [9, 5], size: [2, 2], points: [[0, 0], [1, 1]] }), 'an oval has none. It has size'],
  'a box with points': [part(TANK, { points: [[0, 0], [1, 1]] }), 'a box has none. It has size'],
  'no size': [(s) => drop(s.parts[TANK], 'size'), 'is missing: [width, height]'],
  'no place': [(s) => drop(s.parts[TANK], 'at'), 'the middle of the part. Or say'],
  'an outline of two points': [part(TANK, { shape: 'path', size: undefined, at: undefined, points: [[0, 0], [4, 0]] }), 'round the outline'],
  'a line of one point': [add({ id: 'tap', shape: 'pipe', wide: 1, points: [[6, 1]] }), 'along the line'],
  'a hundred points': [add({ id: 'tap', shape: 'pipe', wide: 1, points: many(100, (i) => [6 + i / 50, 1]) }), 'has 100 points'],
  'a pipe with no width': [add({ id: 'tap', shape: 'pipe', points: [[5, 1], [7, 1]] }), 'how wide the pipe'],
  'empty in words': [part(ROOM, { empty: 'yes' }), 'must be true, or left out'],
  'hide in words': [part(POST, { hide: 'front' }), 'the side it comes in from'],
  'a space in nothing': [(s) => drop(s.parts[ROOM], 'in'), 'an empty part is a space'],
  'a fill in something solid': [part(WATER, { in: 'tank' }), 'a fill must be in an empty part'],
  'round in words': [part(TANK, { round: 'yes' }), 'round like a bottle'],
  'round and deep': [part(TANK, { round: 'standing', deep: 4 }), 'Leave out deep, or round'],
  'a row that is a number': [part(POST, { row: 3 }), 'how far from one to the next'],
  'no rows behind each other': [part(POST, { row: { n: 3, step: [3, 0], rows: 0 } }), 'one behind the other'],
  'ninety things': [part(POST, { row: { n: 30, step: 0.3, rows: 3 } }), 'make 93 things'],
  'only one name': [(s) => { drop(s.parts[TANK], 'name'); drop(s.parts[POST], 'name'); }, 'give at least two of them a name'],
  'eleven names': [add(...many(8, (i) => box(`b${i}`, [i * 2 - 7, 9], [1, 1], { name: `Box ${i}` }))), '11 have a name'],
  'a name twice': [part(POST, { name: 'Tank' }), 'One of them can do without'],
  // ---- What shows only from near
  'a line that is a list': [part(TANK, { about: ['Holds the water'] }), 'about: must be a few words'],
  'a line too long': [part(TANK, { about: 'Holds the water. '.repeat(6) }), 'about: is 102 letters long. At most 80'],
  'a line called info': [part(TANK, { info: 'Holds the water.' }), 'Use about.'],
  'a line for what has no name': [part(ROOM, { about: 'Here the water is.' }), 'is read near a part that has a name'],
  'a small name for what has one': [part(TANK, { small: 'Wall' }), 'This one has a name'],
  'a small name too long': [part(ROOM, { small: 'The room in which the water is' }), 'small: is 30 letters long. At most 24'],
  'five small names': [add(...many(5, (i) => box(`b${i}`, [i * 2 - 4, 9], [1, 1], { small: `Box ${i}` }))), '5 have a small name. At most 4'],
  'a small name that is there': [part(ROOM, { small: 'Tank' }), '"Tank" is used twice'],
  'a small name no one can see': [add(box('coin', [0, 1.5], [0.05, 0.05], { small: 'Coin', in: 'water' })), "its small name never shows. coin can't be seen near any part that has a name", 'alone'],
  'a small name for a speck': [add(box('ant', [2, 6.1], [0.02, 0.02], { small: 'Ant' })), 'ant: its small name never shows', 'alone'],
  'a small name far from all names': [(s) => { still(s); s.guess.q = 'What is on the line?'; s.guess.because = 'A buoy.'; s.parts = [box('ship', [0, 3], [3, 6], { name: 'Ship' }), box('boat', [4, 3], [3, 6], { name: 'Boat' }), box('buoy', [18, 1], [2, 2], { small: 'Buoy' })]; }, 'buoy: its small name never shows', 'alone'],
  // ---- Stages
  'eight stages': [(s) => void (s.stages = many(8, () => s.stages[0])), 'a list of at most 6 steps'],
  'a stage with no words': [(s) => drop(s.stages[0], 'then'), 'stages[0].then: is missing'],
  'a stage with another field': [stage({ title: 'Now' }), 'Here you can use do, then'],
  'a change of no part': [stage({ change: ['water'] }), 'what is new'],
  'a stage that turns': [stage({ change: { post: { angle: 30 } } }), 'use a rig'],
  'a change of what is not there': [stage({ change: { tap: { at: [0, 0] } } }), 'stages[0].change: there is no part "tap"'],
  'the second copy made nothing': [stage({ change: { 'post.2': { size: [1, 0] } } }), 'stages[0].change.post.2.size: must be [width, height], both more than 0'],
  'a change of what stays': [stage({ change: { water: { name: 'Juice' } } }), "can't change. What can"],
  'the size of a fill': [stage({ change: { water: { size: [8, 2] } } }), 'a fill has none: it fills'],
  'a fill that is moved': [stage({ change: { water: { at: [0, 2] } } }), 'stages[0].change.water.at: a fill has none'],
  'an arrow made deeper': [(s) => { add({ id: 'flow', shape: 'arrow', points: [[7, 1], [9, 1]] })(s); stage({ change: { flow: { deep: 2 } } })(s); }, 'an arrow has none. It has points and smooth'],
  'points that are no points': [(s) => { add({ id: 'tap', shape: 'pipe', wide: 1, points: [[5, 1], [7, 1]] })(s); stage({ change: { tap: { points: [[5, 1], [7, 'low']] } } })(s); }, 'along the line'],
  'other points': [(s) => { add({ id: 'tap', shape: 'pipe', wide: 1, points: [[5, 1], [7, 1]] })(s); stage({ change: { tap: { points: [[5, 1]] } } })(s); }, 'along the line'],
  'a stage with nothing in it': [(s) => drop(s.stages[0], 'change'), 'nothing happens'],
  // ---- The guess
  'a stage without a why': [(s) => void s.stages.push({ do: 'Wait', then: 'It runs dry', change: { water: { level: 0.1 } } }), '"Wait" has no say: the student sees what happens', 'note'],
  'no guess': [(s) => drop(s, 'guess'), 'The student guesses on the flat page'],
  'answers in one text': [guess({ options: 'It falls' }), '2 to 4 short answers'],
  'one answer': [guess({ options: ['It falls'] }), '2 to 4 short answers'],
  'the same answer twice': [guess({ options: ['It falls', 'it falls '] }), 'two answers are the same'],
  'an answer too long': [guess({ options: ['It falls', 'It stays '.repeat(9)] }), 'guess.options[1]: is 81 letters long'],
  'an answer and a line a little too long': [(s) => { guess({ options: ['It falls', 'It stays '.repeat(7)] })(s); part(TANK, { about: 'It holds the water. '.repeat(4) + 'It has.' })(s); }, 'parts[0] (tank).about (87 letters, at most 80), guess.options[1] (63 letters, at most 60)', 'note'],
  'the right answer in words': [guess({ answer: 'It falls' }), 'the number of the right option'],
  'the stage after the last': [guess({ after: 3 }), 'from 1 to 1, or 0'],
  'a stage, and there is none': [(s) => { still(s); s.guess.after = 1; }, 'there are no stages'],
  'which stage?': [(s) => drop(s.guess, 'after'), 'which stage shows the answer'],
  'a letter for one of a row': [guess({ q: 'What is {post.2} for?' }), 'guess: {post.2}: a row has one letter for all of it, {post}. Say in words which one you mean.'],
  'a letter for one that is not there': [guess({ q: 'What is {post.9} for?' }), 'there is no "post.9". post has 3 copies: "post.1" is the first.'],
  'a letter outside the guess': [stage({ then: '{water} falls' }), 'stages[0].then: has {water} in it, and only the guess has letters. Write the name itself.'],
  'a letter in the caption': [(s) => void (s.caption = 'A {tank}, cut open.'), 'caption: has {tank} in it'],
  'a letter of what has no name': [guess({ q: 'What is {room} for?' }), 'only a part with a name has a letter'],
  'a letter of no part': [guess({ q: 'What is {tap} for?' }), 'there is no part "tap"'],
  'a letter of water that is not there yet': [part(WATER, { level: 0 }), 'its letter isn\'t either. Say it in words: Water'],
  'a letter of what is in something hidden': [(s) => { add({ id: 'cup', shape: 'box', at: [8, 1], size: [2, 2], hide: true }, { id: 'egg', name: 'Egg', shape: 'oval', in: 'cup', at: [8, 1], size: [1.4, 1.4] })(s); s.stages[0].show = 'cup'; s.guess.q = 'What is {egg}?'; }, 'Say it in words: Egg'],
  // ---- The drawing
  'far too wide': [(s) => { part(TANK, { size: [100, 6] })(s); }, 'times as wide as it is high'],
  'far too high': [(s) => { part(TANK, { at: [0, -40], size: [10, 90] })(s); part(ROOM, { at: [0, 3], size: [8, 3] })(s); }, 'times as high as it is wide'],
  'a fish with its tail in the wall of the tank': [add(box('fish', [3.6, 2], [1.6, 0.8], { name: 'Fish', in: 'water' })), 'fish goes through the wall of room: fish is at x 2.8 to 4.4, y 1.6 to 2.4, room at x -4 to 4, y 0.8 to 5.8. Make it fit.'],
  'a pebble half in the wall': [add(box('pebble', [4, 3], [0.3, 0.3], { in: 'room' })), 'pebble goes through the wall of room: pebble is at x 3.85 to 4.15'],
  'through the wall': [add(box('ball', [4.5, 3], [2, 2], { name: 'Ball', in: 'room' })), 'goes through the wall of room'],
  'not in it at all': [add(box('stone', [9, 1], [2, 2], { name: 'Stone', in: 'tank' })), 'stone is not in tank'],
  'in the free corner of an angle': [(s) => void s.parts.push({ id: 'angle', name: 'Angle', shape: 'path', points: [[7, -1], [12, -1], [12, 0], [8, 0], [8, 4], [7, 4]], tone: 'red' }, box('stone', [11, 3], [1, 1], { in: 'angle' })), 'stone is not in angle'],
  'a space not in it at all': [add(box('hole', [9, 1], [2, 2], { in: 'tank', empty: true })), 'hole is not in tank'],
  'in neither of the two': [(s) => { s.parts.splice(ROOM, 0, box('foot', [0, -1], [10, 2])); s.parts.push(box('hole', [9, 1], [2, 2], { in: ['foot', 'tank'], empty: true })); }, 'hole is not in foot'],
  'a space that goes on': [(s) => { s.parts.splice(ROOM, 0, box('foot', [0, -1], [10, 2])); s.parts.push(box('drain', [-4.5, -0.5], [0.8, 2.6], { in: 'foot', empty: true })); }, 'The space drain goes on into tank. Give it in: ["foot", "tank"], or make it smaller'],
  'copies in each other': [part(POST, { row: { n: 3, step: 0.5 } }), 'The copies of post overlap'],
  'rows in each other': [part(POST, { round: 'standing', row: { n: 3, step: [3, 0.5], rows: 2 } }), 'The rows of post overlap behind the page: they are 0.5 apart and need 1. Give it step: [3, 1].'],
  'a row behind that a round pan has no room for': [add(box('pan', [20, 1], [10, 2], { round: 'standing' }), box('cup', [16.5, 1.3], [2.4, 1.4], { in: 'pan', empty: true, row: { n: 3, step: 3.5, rows: 2 } })), 'cup.4 and cup.6 have no room in pan: pan is round, and behind the page narrower than in the cut.'],
  'more than three with no room': [add(box('pan', [20, 1], [10, 2], { round: 'standing' }), box('cup', [16.5, 1.3], [2.4, 1.4], { in: 'pan', empty: true, row: { n: 3, step: 3.5, rows: 3 } })), 'cup.4 and 4 more of them have no room in pan'],
  'shafts too shallow for the third row of a lying log': [add(box('log', [22, 5], [12, 10], { round: 'lying' }), { id: 'shaft', shape: 'pipe', points: [[18, 7.5], [18, 11]], wide: 1.4, in: 'log', empty: true, row: { n: 3, step: [4, 2.4], rows: 3 } }), 'shaft.7, shaft.8 and shaft.9 have no room in log'],
  'a row behind beside a round plate': [add(box('plate', [20, 0.5], [10, 1], { round: 'standing' }), box('egg', undefined, [1, 1], { on: 'plate', x: 16.5, row: { n: 3, step: 3.5, rows: 2 } })), 'egg.4 and egg.6 stand beside plate, in the air', 'note'],
  'one inside another': [add(box('stone', [0, 0.4], [3, 0.6], { name: 'Stone' })), 'stone lies inside tank'],
  'inside, and before it in the list': [(s) => void s.parts.unshift(box('stone', [0, 0.4], [3, 0.6], { name: 'Stone' })), 'and put it after tank in the list'],
  'two over each other': [add(box('shed', [6, 3], [4, 6], { name: 'Shed' })), 'In a cut nothing lies in front'],
  'inside, and in something already': [(s) => { s.parts.splice(ROOM, 0, box('foot', [0, -1], [10, 2])); s.parts.push(box('bolt', [-4.6, 0], [0.5, 2], { name: 'Bolt', in: 'foot' })); }, 'in: ["foot", "tank"]'],
  'over a bolt that is in two things': [(s) => { s.parts.splice(ROOM, 0, box('foot', [0, -1], [10, 2])); s.parts.push(box('bolt', [-4.6, 0], [0.5, 2], { name: 'Bolt', in: ['foot', 'tank'] }), box('nut', [-4.6, 0.6], [0.6, 0.6], { name: 'Nut', in: 'tank' })); }, 'nut'],
  'on nothing': [part(POST, { x: 9 }), 'does not stand on tank'],
  'no room between': [add(box('lid', [0, 7], [10, 2], { name: 'Lid' }), { id: 'rod', shape: 'box', on: 'tank', under: 'lid', x: 0, size: [1, 1] }), 'has no room between tank and lid'],
  'half a cup': [add({ id: 'cup', name: 'Cup', shape: 'path', round: 'standing', points: [[7, 0], [9, 0], [9, 5], [8.6, 5], [8.6, 0.4], [7, 0.4]] }), 'left and right of its middle line'],
  'half a barrel on its side': [add({ id: 'cup', name: 'Cup', shape: 'path', round: 'lying', points: [[7, 0], [12, 0], [12, 2], [11, 3], [9, 1]] }), 'above and below its middle line'],
  'a stage you cannot see': [stage({ change: { water: { level: 0.9 } } }), 'changes nothing you can see'],
  'never shown': [part(POST, { hide: true }), 'post is never shown'],
  'never any water': [(s) => { part(WATER, { level: 0 })(s); stage({ change: { water: { level: 0 }, 'post.1': { at: [-3, 8] } } })(s); s.guess.q = 'What happens?'; }, 'its level is 0 at every stage'],
  'an arrow never shown': [add({ id: 'flow', name: 'Flow', shape: 'arrow', points: [[0, 1], [3, 1]], hide: true }), 'flow is never shown'],
  'behind one thing on the page': [(s) => { still(s); s.parts.splice(WATER, 1, box('coin', [0, 2.4], [1, 1.2], { name: 'Coin', in: 'room' }), box('crate', [0, 2.4], [2, 2], { in: ['room', 'coin'] })); s.guess.q = 'What is {coin}?'; s.guess.because = 'So.'; }, "coin can't be seen on the flat page: crate covers all of it. Give the name to crate"],
  'behind two things on the page': [(s) => { still(s); s.parts.splice(WATER, 1, box('coin', [0, 2.4], [1, 1.2], { name: 'Coin', in: 'room' }), box('low', [0, 1.6], [2, 1.6], { in: ['room', 'coin'] }), box('high', [0, 3], [2, 1.2], { in: ['room', 'coin'] })); s.guess.q = 'What is {coin}?'; s.guess.because = 'So.'; }, 'cover all of it. Give the name to one of them'],
  'behind a round thing in 3D': [add({ id: 'ball', name: 'Ball', shape: 'oval', at: [9, 5], size: [6, 6] }, box('coin', [9, 1.8], [1.6, 0.36], { name: 'Coin' })), "coin can't be seen in 3D: ball is whole and round, and bulges out of the page before it. Give ball cut: true"],
  'a question about a hair that is to grow': [(s) => { s.parts.push(box('crust', [0, 1.06], [6, 0.02], { name: 'Crust', in: 'room' })); s.guess.q = 'What does {crust} do?'; s.stages[0].change.crust = { at: [0, 1.6], size: [6, 1] }; }, "guess: {crust} can't be seen on the page when the student guesses, so its letter isn't there. Say it in words: Crust."],
  'behind a round thing in 3D, but for one corner': [add({ id: 'pump', name: 'Pump', shape: 'oval', at: [9, 5], size: [6, 6] }, box('coin', [9, 1.76], [2, 0.4], { name: 'Coin' })), "coin can't be seen in 3D: pump is whole and round, and bulges out of the page before it. Give pump cut: true, or coin more room."],
  'behind two round things in 3D': [add({ id: 'pipe', shape: 'pipe', points: [[7, 5], [10, 5]], wide: 4 }, { id: 'hose', shape: 'pipe', points: [[10.2, 5], [13.2, 5]], wide: 4 }, box('coin', [10.1, 2.88], [4, 0.2], { name: 'Coin' })), 'are whole and round, and bulge'],
  'behind a round thing after a stage': [(s) => { add(box('jar', [10, 3], [3, 6], { round: 'standing', name: 'Jar' }), box('coin', [10, -0.35], [1.4, 0.5], { name: 'Coin' }), box('balloon', [10, 2.6], [2.8, 5], { round: 'standing', hide: true, tone: 'red' }))(s); s.parts.find((p) => p.id === 'jar').hide = 'above'; stage({ show: 'balloon' })(s); }, "coin can't be seen in 3D after stages[0]: balloon is whole and round", 'note'],
  'too thin in 3D': [add({ id: 'film', name: 'Film', shape: 'pipe', points: [[0, 7], [6, 7]], wide: 0.03 }), 'film is too thin to see in 3D'],
  'too small': [add(box('ant', [2, 7], [0.05, 0.05], { name: 'Ant' })), 'ant is too small to see on a phone'],
  'too small, and nothing is simplified': [(s) => { drop(s, 'simplified'); add(box('ant', [2, 7], [0.05, 0.05], { name: 'Ant' }))(s); }, 'say in simplified that it is drawn larger'],
  'a word that does not fit': [part(POST, { print: 'post office' }), 'On a phone the word on post has no room and is left out', 'note'],
  'a word that does not fit, and nothing else says what it is': [(s) => { part(POST, { print: 'post office' })(s); for (const p of s.parts) delete p.name; guess({ q: 'What does the water do?', because: 'It runs out.' })(s); }, "The word on post doesn't fit on a phone, and hardly anything has a name"],
  // ---- Good, but for one word: a stage that only moves an arrow does show
  'only the arrow moves, and a name twice': [(s) => { add({ id: 'flow', name: 'Tank', shape: 'arrow', points: [[7, 1], [9, 1]] })(s); stage({ change: { flow: { points: [[7, 3], [9, 3]] } } })(s); }, '"Tank" is used twice', 'alone'],
  'a little over each other, and a name twice': [add(box('shed', [5.45, 3], [1, 6], { name: 'Tank' })), '"Tank" is used twice', 'alone'],
  'a named space, a part that comes in, and a name twice': [(s) => { part(ROOM, { name: 'Tank' })(s); part(POST, { hide: 'left' })(s); stage({ show: 'post' })(s); }, '"Tank" is used twice', 'alone'],
  'one from the right, and a name twice': [(s) => { part(POST, { hide: 'right', name: 'Tank' })(s); stage({ show: 'post' })(s); }, '"Tank" is used twice', 'alone'],
  'a line, a thing that floats, one that comes from above, and a name twice': [(s) => { add({ id: 'was', name: 'Tank', shape: 'line', points: [[-3, 5], [3, 5]] }, box('boat', [2, 5.3], [2, 1], { in: 'water', hide: 'above' }))(s); stage({ show: 'boat' })(s); }, '"Tank" is used twice', 'alone'],
  'water that hangs in the air': [stage({ change: { room: { at: [9, 9] } } }), 'room is no longer in tank after stages[0]'],
  'a bead in a post': [add(box('bead', [-3, 6.5], [0.5, 0.5])), 'bead lies inside post.1: give bead in: "post".'],
  'a small name that shows, and a name twice': [(s) => { part(ROOM, { small: 'Room' })(s); part(POST, { name: 'Tank' })(s); }, '"Tank" is used twice', 'alone'],
  // ---- What it only remarks
  'a hole that closes': [(s) => { add(box('plug', [4.5, 1.5], [1, 2], { in: 'tank', tone: 'red' }))(s); stage({ change: { water: { level: 0.3 }, plug: { at: [8, 1.5] } } })(s); }, 'plug leaves its place in tank after stages[0], and tank closes behind it', 'note'],
  'the right answer is the longest': [guess({ options: ['It falls until it is as low as the tap', 'It stays'] }), 'much longer than the others', 'note'],
  'hardly to be seen': [add(box('ant', [2, 7], [0.4, 0.4], { name: 'Ant' })), 'On a phone ant is hardly larger than a dot. Better at least 0.5 wide or high', 'note'],
  'many of them, hardly to be seen': [add(box('ant', [-3, 7.4], [0.4, 0.4], { name: 'Ants', row: { n: 5, step: 1.5 } })), 'On a phone each ant is hardly larger than a dot', 'note'],
  'an arrow that nobody explains': [add({ id: 'flow', shape: 'arrow', points: [[7, 1], [9, 1]] }), 'flow is there from the first page on without a name, and nobody can tell what it means. Give it one, or hide: true', 'note'],
  'an arrow and a line': [add({ id: 'sun', shape: 'arrow', points: [[7, 9], [6, 7]] }, { id: 'shade', shape: 'line', points: [[6, 6], [9, 0]] }), 'sun and shade are there from the first page on without a name, and nobody can tell what they mean. Give each one', 'note'],
  'only a colour shows it': [stage({ change: { water: { tone: 'red' } } }), 'only colours or marks change', 'note'],
  'nothing new in 3D': [(s) => { still(s); part(POST, { row: undefined })(s); }, 'the 3D itself shows nothing new', 'note'],
};

const say = process.argv[2] === 'say';
const was = checkScene(good());
if (was.problems.length || was.notes.length) console.log('The good picture is not good:', was);
let missed = 0;
let longest = '';
for (const [name, [change, words, note]] of Object.entries(cases)) {
  const s = good();
  const given = change(s) ?? s;
  let said;
  try { const r = checkScene(given); said = note === 'note' ? r.notes : r.problems; } catch (e) { said = [`CRASH ${e.stack.split('\n').slice(0, 3).join(' | ')}`]; }
  const found = said.some((m) => m.includes(words)) && !(note === 'alone' && said.length > 1);
  if (!found) missed++;
  for (const m of said) if (m.length > longest.length) longest = m;
  if (say || !found) console.log(`${found ? '' : 'NOT SAID '}${name}\n   ${said.join('\n   ') || 'nothing'}`);
}
const { result } = await session.post('Profiler.takePreciseCoverage');
for (const FILE of FILES) {
  const source = readFileSync(FILE, 'utf8');
  const never = [];
  for (const f of result.find((r) => r.url === FILE.href).functions) for (const r of f.ranges) if (!r.count) never.push(r);
  const outer = never.filter((r) => !never.some((q) => q !== r && q.startOffset <= r.startOffset && q.endOffset >= r.endOffset && (q.startOffset < r.startOffset || q.endOffset > r.endOffset)));
  for (const r of outer) console.log(`never reached, ${FILE.pathname.split('/').at(-1)} line ${source.slice(0, r.startOffset).split('\n').length}: ${source.slice(r.startOffset, r.endOffset).replace(/\s+/g, ' ').slice(0, 170)}`);
}
console.log(`${Object.keys(cases).length - missed} of ${Object.keys(cases).length} said as expected; longest message ${longest.length} letters`);
process.exitCode = missed ? 1 : 0;
