// Writes the picture of the wooden lock for the lesson: its numbers come from a few measures.
import { writeFileSync } from 'node:fs';
const [floor, top] = [1, 5.6]; // of the bolt
const ceiling = 4.1; // of the hollow in it
const peg = top - ceiling, bar = 0.7, low = 1.6; // the key: how long its pegs are, how thick its bar is, where it lies
const up = ceiling - low - bar; // how far it can be lifted
const xs = [-3, 0, 3];
const key = (dy) => [[-4, low + dy], [12.5, low + dy], [12.5, low + bar + dy], ...[...xs].reverse().flatMap((x) => [[x + 0.45, low + bar + dy], [x + 0.45, low + bar + peg + dy], [x - 0.45, low + bar + peg + dy], [x - 0.45, low + bar + dy]]), [-4, low + bar + dy]];
const pin = (foot, x = xs[0]) => [[x - 0.45, foot], [x + 0.45, foot], [x + 0.45, foot + 4.8], [x + 0.95, foot + 4.8], [x + 0.95, foot + 5.6], [x - 0.95, foot + 5.6], [x - 0.95, foot + 4.8], [x - 0.45, foot + 4.8]];
const round = (v) => (Array.isArray(v) ? v.map(round) : +v.toFixed(2));
const picture = {
  v: 1,
  id: 'wooden-lock',
  caption: 'An old wooden door lock, cut along its bolt.',
  simplified: 'Real ones have more pins or fewer, and not in one line. The door that the block is fixed to is left out.',
  guess: {
    q: 'The pins have dropped into {bolt}, so the door stays shut. What does the key for this lock do?',
    options: ['It turns and pushes {bolt} back', 'It lifts the pins out of {bolt}', 'It pulls the pins down through {bolt}'],
    answer: 1,
    because: 'Its pegs push up each {pin} until the foot is level with the top of {bolt}. Now nothing stands across that edge, and the bolt can slide.',
    after: 2,
  },
  parts: [
    { id: 'frame', name: 'Door frame', about: 'The bolt reaches into it: that is what keeps the door shut.', shape: 'box', at: [-11.5, 6.4], size: [4, 12.8], deep: 8, tone: 'grey' },
    { id: 'hole', empty: true, in: 'frame', shape: 'box', at: [-10.7, 3.3], size: [2.4, 4.9], deep: 4.4 },
    { id: 'block', name: 'Block', about: 'It is fixed to the door. The bolt slides through it.', shape: 'box', at: [0, 6.4], size: [12, 12.8], deep: 8, tone: 'cream' },
    { id: 'channel', empty: true, in: 'block', shape: 'box', at: [0, 3.3], size: [12, 4.9], deep: 4.4 },
    { id: 'shaft', empty: true, in: 'block', shape: 'path', points: [[-3.55, 5.75], [-2.45, 5.75], [-2.45, 9], [-1.95, 9], [-1.95, 11.6], [-4.05, 11.6], [-4.05, 9], [-3.55, 9]], round: 'standing', row: { n: 3, step: 3 } },
    { id: 'bolt', name: 'Bolt', about: 'It is hollow, so that the key can go in, and has a hole for each pin.', in: ['hole', 'channel'], shape: 'box', at: [-1.7, (floor + top) / 2], size: [19.4, top - floor], deep: 4, tone: 'straw' },
    { id: 'hollow', small: 'Way for the key', about: 'The key goes in here, from the end of the bolt.', empty: true, in: 'bolt', shape: 'box', at: [1.5, (1.5 + ceiling) / 2], size: [13, ceiling - 1.5], deep: 1.6 },
    { id: 'eye', small: 'Pin hole', about: 'As long as the pin stands in it, the bolt can’t slide.', empty: true, in: 'bolt', shape: 'box', at: [-3, (ceiling + top) / 2], size: [1.1, top - ceiling], round: 'standing', row: { n: 3, step: 3 } },
    { id: 'pin', name: 'Pin', about: 'It drops into the bolt by its own weight, as far as its head lets it.', in: ['shaft', 'eye'], shape: 'path', points: pin(4.2), round: 'standing', row: { n: 3, step: 3 }, tone: 'red' },
    { id: 'key', name: 'Key', about: 'It has a peg for each pin, and lifts all of them at once.', in: 'hollow', with: 'bolt', shape: 'path', points: key(0), deep: 0.9, tone: 'white', hide: 'right' },
  ],
  stages: [
    { do: 'Push the key in', then: 'One peg stands under each pin', say: 'The bolt is hollow, and the key goes in from its end.', show: 'key' },
    { do: 'Lift the key', then: 'The pins are out of the bolt', change: { key: { points: key(up) }, pin: { points: pin(top) } } },
    { do: 'Pull the bolt', then: 'It leaves the frame: the door can open', say: 'Push the bolt back and take the key out, and the pins drop into it again.', change: { bolt: { at: [2.5, (floor + top) / 2] } } },
  ],
};
writeFileSync(new URL('wooden.json', import.meta.url), JSON.stringify(round2(picture), null, 1));
function round2(v) { return Array.isArray(v) ? v.map(round2) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round2(x)])) : typeof v === 'number' ? +v.toFixed(2) : v; }
