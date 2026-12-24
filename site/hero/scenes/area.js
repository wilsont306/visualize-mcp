// The area under a curve: what its parts are called and say, where their names stand, and how near one can go.
import { EDGE, END, EXACT, FIRST, THIN, height, missed, over, places, plan, sight, sum, told } from '../plans/area.js';

const PARTS = {
  curve: ['The curve', 'It says how tall each slice is'], slice: ['One slice', 'As tall as the curve at its left edge'], missed: ['Missed', `${told(missed(FIRST))} in all: too short, for the curve still climbs`], over: ['Too much', `${told(over(FIRST))} in all: too tall, for the curve already falls`],
  sum: [`Six slices ${told(sum(FIRST))}`, 'All six put together; the first has no height'], exact: [`Exact area ${told(EXACT)}`, 'What slices without end would add up to'],
  next: ['The next cut', 'Twelve slices would fill this as well'], off: ['The next cut', 'Twelve slices would not have this corner'], gap: [`Off by ${told(EXACT - sum(FIRST))}`, `Missed ${told(missed(FIRST))}, too much ${told(over(FIRST))}`], leaf: ['A thin slice', `One of ${THIN}: their sum rounds to ${told(sum(THIN))}`], stud: ['Left edge', 'Here a slice takes its height from the curve'],
};
// From far the small parts count as the one they belong to.
const OWN = { next: 'missed', off: 'over', gap: 'exact', leaf: 'slice', stud: 'curve' };

function layout(phone) {
  const L = plan(phone), { high, tray } = L, wall = high + EDGE, on = places(L, L.graph), at = places(L, L.sums), box = (u, v, h) => (L.lying ? at(u, v, h) : at(v, u, h)), spot = (of, x, y, h) => { const [X, Z] = of(x, y, h); return [X, h, Z]; };
  const edge = spot(on, 1, height(1), wall), leaf = spot(on, 1.234, .55, high), gap = spot(box, 3.33, .7, tray);
  // Up close one looks from a little lower, and more from the front, so that the fronts and walls show. `r` counts in the measure of the wide picture; `inner`: a smaller part, the place on it, and where its name stands, on a wide screen and on a phone
  const S = L.graph[2] / plan(false).graph[2], near = (p, r, inner = [], { rise, turn } = sight(L, p)) => ({ at: p, r: r * S, rise: rise - 8, turn: turn / 2, inner: inner.map(([part, at, ...to]) => [part, at, to[+phone]]) });
  return {
    eye: L.eye, fit: phone ? { tall: 7.5, wide: 7, words: 0 } : { tall: 6.3, wide: 12.3, words: 130 }, rest: phone ? -.15 : -2.27, parts: PARTS, own: OWN,
    names: phone ? [['missed', spot(on, 1.28, 1.1, .1), [-.75, -2.62]], ['over', spot(on, 2.42, 1.86, high), [1.3, -3.4]], ['sum', spot(box, 1.3, .84, tray), [-1.35, 1.0]], ['exact', spot(box, EXACT, .97, tray + EDGE), [2.62, 1.0]]]
      : [['missed', spot(on, 1.33, 1.12, .1), [-3.45, -1.6]], ['slice', spot(on, 1.15, .72, high), [-4.05, -.62]], ['over', spot(on, 2.42, 1.86, high), [.42, -2.72]], ['sum', spot(box, 3.13, .86, tray), [5, -1.1]], ['exact', spot(box, EXACT, 1, tray + EDGE), [5, -2.3]]],
    near: {
      curve: near(spot(on, 1.55, 1.35, high), 1.75, [['stud', edge, [-1.1, -.5], [-.5, -.5]]]), stud: near(edge, .55),
      slice: near(spot(on, 1.06, .45, high), 1.3, [['leaf', leaf, [1.35, -.1], [.3, .1]], ['stud', edge, [-.8, -1.35], [-.5, -.75]]]), leaf: near(leaf, .4),
      missed: near(spot(on, 1.25, 1.27, high / 2), .95, [['next', spot(on, 1.36, height(1.25), high), [1.1, .75], [-.28, -.42]]]), next: near(spot(on, 1.3, 1.2, high / 2), .55),
      over: near(spot(on, 2.7, 1.1, high), 1.2, [['off', spot(on, ...(phone ? [2.75, 1.36] : [2.96, height(2.75)]), high + L.over), [1.02, 1.15], [.3, -.85]]]), off: near(spot(on, 2.85, 1.2, high + L.over), .7),
      sum: near(spot(box, phone ? 2.15 : 1.75, .5, tray), phone ? 2.5 : 2.2, [['gap', gap, [2, -1.6], [.9, -1.2]]]), exact: near(spot(box, phone ? 2.95 : 2.6, .5, tray), phone ? 1.75 : 1.3, [['gap', gap, [1.6, -.9], [.3, -.93]]]), gap: near(spot(box, 3.2, .5, tray), .5),
    },
  };
}
export default {
  name: 'area', action: 'Cut it thinner', layout,
  ground(phone) {
    const L = plan(phone), on = places(L, L.graph), at = places(L, L.sums), [U, V] = L.lying ? [EXACT, 1] : [1, EXACT], line = Array.from({ length: 121 }, (_, i) => on(END - i * END / 120, height(END - i * END / 120)));
    return { bounds: L.bounds, high: L.high + L.over, hole: [line, [at(0, 0), at(0, V), at(U, V), at(U, 0)]], square: L.square };
  },
};
