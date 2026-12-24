// Merge sort: what the parts of the picture are called and do, where their names stand, and how near one can go.
import { COMPARED, LAST, frames, lift, plan, sign, spot } from '../plans/sort.js';
import { story } from './sort-story.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  list: ['Unsorted list', 'Eight numbers, in any order'], single: ['Single numbers', 'Halved until each one stands alone'], pair: ['Sorted pairs', 'Two at a time, the smaller one first'], half: ['Sorted halves', 'Each half is in order by itself'],
  sorted: ['Sorted list', `All in order, after ${COMPARED} comparisons`], merge: ['Merge', 'The smaller of the two in front goes first'], code: ['The code', 'These lines do every one of the merges'],
};
const OWN = { way: 'merge' };                                                  // from far the ways count as the merging
const [WIDE, PHONE] = [plan(false), plan(true)];

// `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest: between two numbers of every row.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture.
const wide = {
  eye: WIDE.eye, fit: { tall: 6, wide: 10.06, words: 234 }, rest: 0, parts: PARTS, own: OWN,
  names: [['list', spot(WIDE, 0, 0, -.5, -.1), [-3.75, -2.42]], ['pair', spot(WIDE, 2, 0, -.5, 0), [-4.7, -.62]], ['half', spot(WIDE, 3, 0, -.5, 0), [-4.7, .42]], ['sorted', spot(WIDE, 4, 0, -.5, 0), [-4.7, 1.5]], ['single', spot(WIDE, 1, 7, .5, -.1), [5.0, -1.75]], ['merge', sign(WIDE, 5, .96, .12), [5.0, .04]], ['code', lift(WIDE).to(WIDE.card[0] + .32, WIDE.card[1] + .74, .12), [5.2, 1.85]]],
  near: {
    list: { at: [-.12, .4, -2.1], r: 1.26, rise: 48 }, single: { at: [2.4, .4, -1.3], r: 1.1, rise: 48, turn: -.16 }, pair: { at: [2.25, .35, -.25], r: 1.0, rise: 50, turn: -.18 }, half: { at: [2.05, .3, .5], r: 1.1, rise: 48, turn: -.16 },
    merge: { at: [2.15, .35, .25], r: .95, rise: 54, turn: -.16, inner: [['code', sign(WIDE, 5, 0, -.92), [.45, -.98]]] }, sorted: { at: [-.1, .35, 1.4], r: 1.95, rise: 42, turn: -.16 }, code: { at: [5.27, .08, 1.12], r: .55, rise: 62 },
  },
};
const phone = {
  ...wide, eye: PHONE.eye, fit: { tall: 8.9, wide: 8.3, words: 4 },
  names: [['list', spot(PHONE, 0, 2, 0, -.5), [-2.5, -4.1]], ['single', spot(PHONE, 1, 7, .5, -.5), [3.3, -4.1]], ['sorted', lift(PHONE).to(1.77, frames(PHONE, LAST)[0][3], PHONE.rows[LAST][5]), [2.05, 4.0]]],   // … on the rim of its tray, between the places 5 and 6
  near: {
    list: { at: [0, .35, -2.9], r: 2.4, rise: 52 }, single: { at: [1.9, .4, -1.5], r: 1.6, rise: 50, turn: -.08 }, pair: { at: [1.95, .35, -.2], r: 1.5, rise: 50, turn: -.12 }, half: { at: [1.8, .3, 1.1], r: 1.6, rise: 50, turn: -.14 },
    merge: { at: [1.9, .3, .3], r: 1.5, rise: 54, turn: -.12 }, sorted: { at: [0, .3, 1.5], r: 2.9, rise: 44, turn: -.16 },
  },
};

export default { name: 'sort', parts: PARTS, own: OWN, action: 'Run it', story, layout: (small) => { const { near, ...all } = small ? phone : wide; return { ...all, near: (part) => near[part] && { inner: [], turn: 0, ...near[part] } }; }, ground: (small) => ({ bounds: plan(small).bounds, heights: [0, .8], hole: [] }) };
