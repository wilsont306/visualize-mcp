// Merge sort: what the parts of the picture are called and do, where their names stand, and how near one can go.
import { ROWS, plan } from '../plans/sort.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  list: ['Unsorted list', 'Eight numbers, in any order'], single: ['Single numbers', 'One number alone is always in order'], pair: ['Sorted pairs', 'Two at a time, the smaller one first'], half: ['Sorted halves', 'Each half is in order by itself'],
  sorted: ['Sorted list', `All in order, after ${ROWS.reduce((n, { compared }) => n + compared, 0)} comparisons`], merge: ['Merge', 'The smaller of the two in front goes first'], code: ['The code', 'These lines do every one of the merges'],
};
const OWN = { way: 'merge' };                                                  // from far the ways count as the merging

// `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest: between two numbers of every row.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture.
const WIDE = {
  eye: { at: [0, .1, .06], rise: 60 }, fit: { tall: 5.67, wide: 10.06, words: 234 }, rest: 0, parts: PARTS, own: OWN,
  names: [['list', [-2.14, .55, -1.96], [-4.0, -2.26]], ['pair', [-3.72, .27, .06], [-5.0, -.5]], ['half', [-2.86, .2, 1.06], [-5.0, .66]], ['sorted', [-3.34, .15, 2.52], [-5.0, 1.86]], ['single', [4.23, .43, -.945], [5.0, -1.9]], ['merge', [2.33, .27, .06], [5.0, -.02]], ['code', [4.75, .08, 1.0], [5.5, .55]]],
  near: {
    list: { at: [-.12, .40, -2.05], r: 1.26, rise: 50 }, single: { at: [2.2, .4, -1.15], r: 1.0, rise: 50 }, pair: { at: [2.2, .35, -.2], r: .95, rise: 50 }, half: { at: [2.05, .3, .45], r: 1.0, rise: 50 },
    merge: { at: [2.1, .2, .27], r: .9, rise: 56, inner: [['code', [2.24, .29, .06], [.45, -.98]]] }, sorted: { at: [1.74, .42, 1.98], r: 1.02, rise: 49 }, code: { at: [4.83, .08, 1.42], r: .5, rise: 62 },
  },
};
const PHONE = {
  ...WIDE, eye: { at: [0, .1, 0], rise: 62 }, fit: { tall: 8.9, wide: 8.3, words: 4 },
  names: [['list', [-1.2, .955, -3.31], [-2.6, -3.85]], ['single', [3.6, .75, -1.7], [3.3, -3.85]], ['sorted', [1.3, .35, 3.33], [1.9, 4.05]]],
  near: {
    list: { at: [0, .45, -2.45], r: 2.45, rise: 54 }, single: { at: [1.9, .4, -1.5], r: 1.6, rise: 52 }, pair: { at: [1.9, .35, -.1], r: 1.5, rise: 52 }, half: { at: [1.7, .3, 1.4], r: 1.6, rise: 52 },
    merge: { at: [1.9, .2, .5], r: 1.5, rise: 56 }, sorted: { at: [1.75, .4, 2.55], r: 1.7, rise: 52 },
  },
};

export default { name: 'sort', action: 'Run it', layout: (phone) => (phone ? PHONE : WIDE), ground(phone) { const L = plan(phone); return { bounds: L.bounds, hole: [] }; } };
