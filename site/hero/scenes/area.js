// The area under a curve: what its parts are called and say, where their names stand, and how near one can go.
import { mix } from '../sheets.js';
import { EDGE, END, EXACT, FIRST, STEEP, THIN, height, marked, missed, over, places, plan, sight, slices, sum, told, wall } from '../plans/area.js';
import page from '../book/area.js';
import { story } from './area-story.js';

const PARTS = {
  curve: ['The curve', 'It says how tall each slice is'], slice: ['One slice', 'As tall as the curve at its left side'], missed: ['Missed', `${told(missed(FIRST))} in all: too short, for the curve still climbs`], over: ['Too much', `${told(over(FIRST))} in all: too tall, for the curve already falls`],
  sum: [`Six slices ${told(sum(FIRST))}`, 'All six put together; the first has no height'], exact: [`Exact area ${told(EXACT)}`, 'What slices without end would add up to'],
  next: ['The next cut', 'Twelve slices would fill this as well'], off: ['The next cut', 'Twelve slices would not have this corner'], gap: [`Off by ${told(EXACT - sum(FIRST))}`, `Missed ${told(missed(FIRST))}, too much ${told(over(FIRST))}`], leaf: ['A thin slice', `One of ${THIN}: their sum rounds to ${told(sum(THIN))}`], stud: ['Left side', 'Here a slice takes its height from the curve'],
};
// From far the small parts count as the one they belong to.
const OWN = { next: 'missed', off: 'over', gap: 'exact', leaf: 'slice', stud: 'curve' };

function layout(phone) {
  const L = plan(phone), { high, tray } = L, { rim } = wall(L), all = slices(FIRST), on = places(L, L.graph), at = places(L, L.sums), box = (u, v, h) => (L.lying ? at(u, v, h) : at(v, u, h)), spot = (of, x, y, h) => { const [X, Z] = of(x, y, h); return [X, h, Z]; };
  // Up close one looks from a little lower, so that the fronts and walls show, and from a `side`: 0 is straight from the front, 1 as from far. `r` counts in the measure of the wide picture. `inner`: a smaller part, the place on it, and how far from there its name stands, as one sees it.
  const S = L.graph[2] / plan(false).graph[2], look = (p, r, side, inner = []) => {
    const { rise, turn } = sight(L, p), [a, b] = [(rise - 8) * Math.PI / 180, turn * side], along = (q, ...way) => way.reduce((s, v, i) => s + v * (q[i] - p[i]), 0) / (r * S);
    return { at: p, r: r * S, rise: rise - 8, turn: b, inner: inner.map(([part, q, x, y]) => [part, q, [along(q, Math.cos(b), 0, -Math.sin(b)) + x, along(q, Math.sin(a) * Math.sin(b), -Math.cos(a), Math.sin(a) * Math.cos(b)) + y]]) };
  };
  // One can go up to every slice, and to all that belongs to it: its left side, a thin slice of it, what it misses or has too much, and there the next cut. Of each: which slices have it; how high on the page one looks, how far from the slice's left side and higher than that, and from how near; and the smaller parts on it.
  const climbs = all.filter(({ x }) => x < STEEP), falls = all.filter(({ x }) => x >= STEEP), half = ({ x, w }) => height(x + w / 2), corner = (s) => (s.h + half(s)) / 2, thin = (s) => mix(...marked(s), .5), end = (s) => Math.min(s.h, height(thin(s)));
  const left = (s) => ['stud', rim(s.x), ...(s.x > STEEP ? [.2, -.1] : phone ? [-.05, -.3] : [-.2, -.2])], leaf = (s) => ['leaf', spot(on, thin(s), end(s) * .85, high), ...(s.x < STEEP ? [.3, 0] : [-.3, .1])], cut = (part, x, y, h) => (s) => [[part, spot(on, s.x + .44, half(s), h), x, y]];
  const each = {
    slice: [all, ({ h }) => Math.max(.15, h / 2, h - .5), phone ? [.25, .3, 1.35] : [0, 0, 1], (s) => (s.h ? [left(s), leaf(s)] : [left(s)])], stud: [all, ({ h }) => h, phone ? [.23, 0, .6] : [.1, -.06, .57]], leaf: [all.slice(1), end, phone ? [.234, -.1, .4] : [.2, 0, .6]],
    missed: [climbs, corner, phone ? [.4, .1, 1] : [.15, -.15, .95], cut('next', -.2, -.25, high)], next: [climbs, corner, phone ? [.3, .1, .4] : [.27, .05, .4]],
    over: [falls, corner, phone ? [.4, -.1, .8] : [0, -.4, .88], cut('off', .15, .2, high + L.over)], off: [falls, corner, phone ? [.36, 0, .44] : [.2, .05, .45]],
  };
  // The tray one sees from farther to the left: then the graph lies below it, and not under what is said.
  const gap = ['gap', spot(box, 3.33, .7, tray), ...(phone ? [-.2, -.2] : [.3, -.15])], into = ([u, v, r], ...inner) => look(spot(box, u, v, tray), r, 1.5, inner);
  const views = {
    curve: phone ? look(spot(on, 1.45, .9, high), 2.1, .5, [left(all[2])]) : look(spot(on, 1.2, 1.45, high), 1.75, .5, [left(all[2])]),
    sum: into(phone ? [1.7, .5, 3.4] : [1.35, .65, 1.85], gap), exact: into(phone ? [2.5, .6, 2.2] : [2.75, .55, .95], gap), gap: into(phone ? [3.25, .5, .7] : [3.2, .5, .65]),
  };
  // Which slice is meant says the place: they all stand upright, so that it only counts how far to the right it is.
  const [from, to] = [0, END].map((x) => on(x, 0, high)[0]), near = (part, [X]) => {
    if (views[part]) return views[part]; const [of, y, [dx, dy, r], inner] = each[part], x = (X - from) / (to - from) * END, off = (s) => Math.abs(s.x + (part === 'stud' ? 0 : s.w / 2) - x), one = of.reduce((a, b) => (off(b) < off(a) ? b : a));
    return look(spot(on, one.x + dx, y(one) + dy, high), r, .5, inner?.(one));
  };
  return {
    eye: L.eye, fit: phone ? { tall: 8.1, wide: 7, words: 0 } : { tall: 5.9, wide: 13, words: 130 }, rest: phone ? 0 : -2.27, near,
    names: [
      ...(phone ? [['missed', spot(on, 1.28, 1.1, .1), [-.75, -2.5]]] : [['curve', rim(1.3), [-3.45, -1.82]], ['missed', spot(on, 1.33, 1.12, .1), [-3.45, -1.24]], ['slice', spot(on, 1.2, .72, high), [-3.45, -.66]]]), ['over', spot(on, 2.65, 1.45, high + L.over), phone ? [1.85, -3.4] : [.68, -2.61]],
      ['sum', spot(box, ...(phone ? [1.3, .84] : [2.47, .91]), tray), phone ? [-1.35, .85] : [5, -1.04]], ['exact', spot(box, EXACT, phone ? .97 : 1, tray + EDGE), phone ? [2.62, .85] : [5, -2.24]],
    ],
  };
}
export default {
  name: 'area', page, parts: PARTS, own: OWN, action: 'Cut it thinner', story, layout,
  ground(phone) {
    const L = plan(phone), on = places(L, L.graph), at = places(L, L.sums), [U, V] = L.lying ? [EXACT, 1] : [1, EXACT], line = Array.from({ length: 121 }, (_, i) => on(END - i * END / 120, height(END - i * END / 120)));
    return { bounds: L.bounds, heights: [-.1, L.high + L.over + .1], hole: [line, [at(0, 0), at(0, V), at(U, V), at(U, 0)]], square: L.square };
  },
};
