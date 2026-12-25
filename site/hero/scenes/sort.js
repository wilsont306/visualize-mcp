// Merge sort: what the parts of the picture are called and do, where their names stand, and what one sees when one goes up to them.
import { clamp, hyp, lift } from '../sheets.js';
import { CARD, COMPARED, DEEP, LAST, MANY, across, frames, line, merges, plan, sign, spot, stack } from '../plans/sort.js';
import page from '../book/sort.js';
import { story } from './sort-story.js';

// What each part is called, and what it is or does in a few words.
const PARTS = {
  list: ['Unsorted list', 'Eight numbers, in any order'], single: ['Single numbers', 'Halved until each one stands alone'], pair: ['Sorted pairs', 'Two at a time, the smaller one first'], half: ['Sorted halves', 'Each half is in order by itself'],
  sorted: ['Sorted list', `All in order, after ${COMPARED} comparisons`], merge: ['Merge', 'The smaller of the two in front goes first'], code: ['The code', 'These lines do every one of the merges'],
  pile: ['One number', 'Its pile is as high as the number says'], place: ['Places', 'Python counts them from 0'], rest: ['The last one', 'With nothing left to compare, it just follows'], ask: ['The question', 'With <=, equal numbers keep their order'], over: ['What is left over', 'Already in order, so it goes at the end'],
};
// From far the small parts count as the one they belong to, and the ways as the merging.
const OWN = { way: 'merge', pile: 'list', place: 'sorted', rest: 'sorted', ask: 'code', over: 'code' };

/* ---- Up close ---- */
// What one sees when one goes up to a part: the middle of it, how many units around it, how steeply and from which side, and the smaller parts with a name there: the place its line goes to, and where the name stands,
// from the middle to the right and down, 1 being as far as one sees. `place` is where one has clicked, or where the line of its name ends: of what is there many times one goes to the next one.
const near = (L, phone) => {
  const next = (all, [x, , z]) => all.reduce((a, b) => (hyp(b[1] - x, b[2] - z) < hyp(a[1] - x, a[2] - z) ? b : a)), plates = merges(L), aside = ([x], [at, y, z], r, rise, turn, to) => { const s = x < 0 ? -1 : 1; return { at: [s * at, y, z], r, rise, turn: -s * turn, inner: to(s) }; };
  // Where the lines of such names end: on the round plate furthest to the right that stands in row `r` on the side `s` of the picture; on the rim of the last tray, before the place `i`; and on the front of the pile there. `cx`, `cz`: the corner of the card.
  const plate = (r, s, u, v) => sign(L, plates.findLastIndex(([m, x]) => m === r && x * s >= 0), u, v), [cx, , cz] = lift(L.eye).to(...L.card ?? [0, 0], CARD.high), deep = frames(L, LAST)[0][3], rim = (i) => lift(L.eye).to(across(L, LAST, i), deep, L.rows[LAST][5]), foot = (i) => { const { at: [x, y, z], wide, high } = stack(L, LAST, i); return [x, y + high * .4, z + wide * DEEP / 2]; };
  const views = phone ? {
    list: ([x]) => ({ at: [clamp(x, -1.2, 1.2), .35, -2.4], r: 1.6, rise: 52, inner: [['pile', spot(L, 0, x < 0 ? 2 : 4, 0, -.4), [.3, -1.05]]] }), single: (p) => aside(p, [1.9, .4, -1.25], 1.6, 50, .08, (s) => [['merge', plate(1, s, -.6, -.6), [.25, .22]]]), pair: (p) => aside(p, [1.95, .35, -.05], 1.5, 50, .12, (s) => [['merge', plate(2, s, -.74 * s, -.43), [-.3 * s, .3]]]),
    half: (p) => aside(p, [1.45, .3, 1.1], 1.75, 50, .14, (s) => [['merge', plate(3, s, .22 * s, .82), [-.55 * s, .3]]]), sorted: ([x]) => ({ at: [clamp(x, -1.9, 1.9), .3, 1.95], r: 1.8, rise: 46, inner: [['place', rim(x < 0 ? 1.5 : 5.5), [0, .8]]] }),
  } : {
    list: () => ({ at: [-.12, .4, -2.1], r: 1.26, rise: 48, inner: [['pile', spot(L, 0, 4, 0, -.45), [.62, -.98]]] }), single: (p) => aside(p, [2.4, .4, -1.3], 1.1, 48, .16, (s) => [['merge', plate(1, s, .8, -.2), [1.55, s > 0 ? .2 : .4]]]), pair: (p) => aside(p, [2.25, .35, -.25], 1.0, 50, .18, (s) => [['merge', plate(2, s, .74 * s, -.43), [.05 * s, -.05]]]),
    half: (p) => aside(p, p[0] < 0 ? [1.55, .3, .5] : [2.05, .3, .5], 1.1, 48, .16, (s) => [['merge', plate(3, s, .5, -.7), s > 0 ? [-1.72, .35] : [1.45, .3]]]), sorted: () => ({ at: [-.1, .35, 1.4], r: 1.95, rise: 42, turn: -.16, inner: [['place', rim(.5), [-.75, .95]], ['rest', foot(MANY - 1), [1.2, .85]]] }),
    code: () => ({ at: [cx + CARD.wide / 2, .08, cz + CARD.tall / 2], r: .55, rise: 62, inner: [['ask', line(L, 3, 1.04), [.9, -.95]], ['over', line(L, 7, 1.03), [.9, .98]]] }), ask: () => ({ at: line(L, 3, .5), r: .3, rise: 62 }), over: () => ({ at: line(L, 7, .5), r: .3, rise: 62 }),
  };
  const all = {
    merge(place) { const [r, x, z, R, h] = next(plates, place), s = Math.sign(Math.round(x)); return { at: [x, .35, z], r: phone ? [0, 1.2, 1.4, 1.9][r] : [0, .8, .95, 1.9][r], rise: 54, turn: -.16 * s, inner: !L.card ? [] : r === 3 ? [['code', lift(L.eye).to(x, z + .92 * R, h), [.1, .98]]] : [['code', lift(L.eye).to(x + .87 * R, z + .23 * R, h), [.6, .25]]] }; },
    pile(place) { const [i] = next(Array.from({ length: MANY }, (_, i) => [i, across(L, 0, i), L.rows[0][0]]), place), [x, y, z] = spot(L, 0, i, 0, .3); return { at: [x, y * .7, z], r: phone ? .5 : .42, rise: 38, turn: -.2 }; },
    place: () => ({ at: [across(L, LAST, phone ? .7 : 1), L.rows[LAST][5], deep - (phone ? .8 : .42)], r: phone ? .95 : .75, rise: 46 }), rest: () => ({ at: foot(MANY - 1), r: .7, rise: 44, turn: -.16 }), ...views,
  };
  return (part, place) => { const view = all[part]?.(place); return view && { turn: 0, inner: [], ...view }; };
};

/* ---- The whole picture ---- */
// `eye`: what one looks at and how steeply; `fit`: how many units the box has to hold from top to bottom and across, and how many pixels the names need beside them; `rest`: how far beside the middle the line comes to rest: between two numbers of every row.
// Names: the part, the place on it where its line ends, and where the name stands, counted from the middle of the picture.
const LAYOUTS = {
  wide: (L) => ({ eye: L.eye, fit: { tall: 6, wide: 10.56, words: 234 }, rest: 0, names: [
    ['list', spot(L, 0, 0, -.5, -.1), [-3.75, -2.51]], ['pair', spot(L, 2, 0, -.5, 0), [-4.7, -.71]], ['half', spot(L, 3, 0, -.5, 0), [-4.7, .33]], ['sorted', spot(L, LAST, 0, -.5, 0), [-4.7, 1.41]], ['single', spot(L, 1, 7, .5, -.1), [5.0, -1.84]], ['merge', sign(L, 5, .96, .12), [5.0, -.05]],
    ['code', lift(L.eye).to(L.card[0] + .32, L.card[1] + CARD.tall, CARD.high), [5.2, 1.66]]] }),
  phone: (L) => ({ eye: L.eye, fit: { tall: 9.2, wide: 8.3, words: 4 }, rest: 0, names: [['list', spot(L, 0, 2, 0, -.5), [-2.2, -4.4]], ['single', spot(L, 1, 7, .5, -.5), [3.3, -4.4]], ['sorted', lift(L.eye).to(-2.7, frames(L, LAST)[0][3], L.rows[LAST][5]), [-2.45, 3.05]]] }),
};

export default {
  name: 'sort', page, parts: PARTS, own: OWN, action: 'Run it', story,
  layout(phone) { const L = plan(phone); let views; return { ...LAYOUTS[phone ? 'phone' : 'wide'](L), near: (...asked) => (views ??= near(L, phone))(...asked) }; },
  ground: (phone) => ({ bounds: plan(phone).bounds, heights: [0, .8], hole: [] }),
};
