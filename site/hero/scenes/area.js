// The area under a curve: what its parts are called and say, where their names stand, and how near one can go.
import { EDGE, END, EXACT, FIRST, THIN, height, missed, over, places, plan, sight, sum, told } from '../plans/area.js';
import { story } from './area-story.js';

const PARTS = {
  curve: ['The curve', 'It says how tall each slice is'], slice: ['One slice', 'As tall as the curve at its left side'], missed: ['Missed', `${told(missed(FIRST))} in all: too short, for the curve still climbs`], over: ['Too much', `${told(over(FIRST))} in all: too tall, for the curve already falls`],
  sum: [`Six slices ${told(sum(FIRST))}`, 'All six put together; the first has no height'], exact: [`Exact area ${told(EXACT)}`, 'What slices without end would add up to'],
  next: ['The next cut', 'Twelve slices would fill this as well'], off: ['The next cut', 'Twelve slices would not have this corner'], gap: [`Off by ${told(EXACT - sum(FIRST))}`, `Missed ${told(missed(FIRST))}, too much ${told(over(FIRST))}`], leaf: ['A thin slice', `One of ${THIN}: their sum rounds to ${told(sum(THIN))}`], stud: ['Left side', 'Here a slice takes its height from the curve'],
};
// From far the small parts count as the one they belong to.
const OWN = { next: 'missed', off: 'over', gap: 'exact', leaf: 'slice', stud: 'curve' };

function layout(phone) {
  const L = plan(phone), { high, tray } = L, wall = high + EDGE, on = places(L, L.graph), at = places(L, L.sums), box = (u, v, h) => (L.lying ? at(u, v, h) : at(v, u, h)), spot = (of, x, y, h) => { const [X, Z] = of(x, y, h); return [X, h, Z]; };
  const edge = spot(on, 1, height(1), wall), leaf = spot(on, 1.234, .55, high), gap = spot(box, 3.33, .7, tray);
  // Up close one looks from a little lower, and more from the front, so that the fronts and walls show. `r` counts in the measure of the wide picture; `inner`: a smaller part, the place on it, and where its name stands, on a wide screen and on a phone
  const S = L.graph[2] / plan(false).graph[2], near = (p, r, inner = [], { rise, turn } = sight(L, p)) => ({ at: p, r: r * S, rise: rise - 8, turn: turn / 2, inner: inner.map(([part, at, ...to]) => [part, at, to[+phone]]) });
  const views = {
    curve: near(spot(on, 1.55, 1.35, high), 1.75, [['stud', edge, [-1.1, -.5], [-.5, -.5]]]), stud: near(edge, .55),
    slice: near(spot(on, 1.06, .45, high), 1.3, [['leaf', leaf, [1.35, -.1], [.3, .1]], ['stud', edge, [-.62, -.9], [-.5, -.75]]]), leaf: near(leaf, .4),
    missed: near(spot(on, 1.25, phone ? 1.11 : 1.27, high / 2), phone ? .9 : .95, [['next', spot(on, 1.36, height(1.25), high), [1.1, .05], [-.28, -.42]]]), next: near(spot(on, 1.3, 1.2, high / 2), .55),
    over: near(spot(on, 2.7, 1.1, high), 1.2, [['off', spot(on, ...(phone ? [2.75, 1.36] : [2.96, height(2.75)]), high + L.over), [1.02, 1.15], [.3, -.85]]]), off: near(spot(on, ...(phone ? [2.85, 1.2] : [2.98, 1.27]), high + L.over), phone ? .7 : .75),
    sum: near(spot(box, 1.69, phone ? .67 : .3, tray), phone ? 3.5 : 2.5, [['gap', gap, [.7, -.85], [.9, .62]]]), exact: near(spot(box, ...(phone ? [2.45, .6] : [2.75, .75]), tray), phone ? 2.4 : 1.25, [['gap', gap, [1, -.85], [.5, .75]]]), gap: near(spot(box, 3.2, .5, tray), .5),
  };
  return {
    eye: L.eye, fit: phone ? { tall: 8.1, wide: 7, words: 0 } : { tall: 5.9, wide: 13, words: 130 }, rest: phone ? 0 : -2.27, near: (part) => views[part],
    names: phone ? [['missed', spot(on, 1.28, 1.1, .1), [-.75, -2.5]], ['over', spot(on, 2.42, 1.86, high), [1.92, -3.4]], ['sum', spot(box, 1.3, .84, tray), [-1.35, .85]], ['exact', spot(box, EXACT, .97, tray + EDGE), [2.62, .85]]]
      : [['missed', spot(on, 1.33, 1.12, .1), [-3.45, -1.66]], ['slice', spot(on, 1.2, .72, high), [-3.5, -.96]], ['over', spot(on, 2.42, 1.86, high), [.42, -2.61]], ['sum', spot(box, 2.47, .91, tray), [5, -1.04]], ['exact', spot(box, EXACT, 1, tray + EDGE), [5, -2.24]]],
  };
}
export default {
  name: 'area', parts: PARTS, own: OWN, action: 'Cut it thinner', story, layout,
  ground(phone) {
    const L = plan(phone), on = places(L, L.graph), at = places(L, L.sums), [U, V] = L.lying ? [EXACT, 1] : [1, EXACT], line = Array.from({ length: 121 }, (_, i) => on(END - i * END / 120, height(END - i * END / 120)));
    return { bounds: L.bounds, heights: [-.1, L.high + L.over + .1], hole: [line, [at(0, 0), at(0, V), at(U, V), at(U, 0)]], square: L.square };
  },
};
