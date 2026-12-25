// What happens in the picture when its slices are cut thinner: where everything that moves is at each moment, and what is said. Times are in seconds.
// First each slice sends a copy of itself over into the tray, where they add up. Then all are cut in two, four times: each new half slides until its left corner touches the curve, and so its strip in the tray gets longer or shorter. At last the lines between them melt away, and what is left is the area itself.
import { V, clamp, mix, smooth } from '../sheets.js';
import { AXIS, CUTS, EDGE, END, EXACT, FACE, FIRST, GAP, LEAF, LEAVES, STEEP, THIN, blue, boards, crown, height, plan, raised, slices, sum as adds, told, wall } from '../plans/area.js';

// When each step begins, what is said (of several, another one each time; where a phone needs two lines, \u00a0 keeps words on one of them), and the moment that shows it best, where it waits.
const STEPS = [
  [0, `Six slices add up to ${told(adds(FIRST))}`, 2.9], [3.1, 'Cut each in two, and they fit better', 4.9], [5.3, 'Again, and the gaps are half\u00a0as\u00a0big', 6.8], [7.1, 'Thinner and thinner, closer and closer', 9.5],
  [9.7, [`They close in\u00a0on\u00a0${told(EXACT)}: the integral`, 'The sign for it, ∫, is a long S for sum', 'Isaac Newton printed such slices in 1687'], 11],
];
// When the tray is emptied: as soon as the line is out of the way, for print does not move; when the copies set out, one after the other, and how long each is on its way; when the knives of each cut set out, when they are through and the
// halves begin to slide, and when those rest; when the lines melt away, from the left to the right; and when all of it goes back. SWAP: how long the numbers and squares on the slices, and the gaps between them, take to go, and at the end to come back.
const EMPTY = [.55, .9], FLY = [.85, .19, 1.05], CUT = [[3.1, 3.65, 4.5], [5.3, 5.7, 6.45], [7.1, 7.4, 8], [8.3, 8.55, 9.15]], MELT = [9.75, 10.65], BACK = [11.2, 12.2], SWAP = .35, LONG = BACK[1] + SWAP;
const PALE = [0, 0, .15, .45, .65], STUD = [1, .8, .55, 0, 0], BLADE = [.011, .009, .0085, .0085];   // after each cut: how pale the lines are, and how large the studs on the curve; and how broad its knives are: on a small screen, too, more than a dot
const fade = (u, h = 1) => u * (h ? .66 : .43);   // how pale a number is that has faded `u` of the way: at last as light as the slice it lies on, or, the 0, as the inner side of the wall; any paler, and one would see it again
const soft = (t, a, b) => smooth(a, b, t), even = (t, a, b) => clamp((t - a) / (b - a)), one = END / THIN;   // `one`: how wide the thinnest slice is

export function story(phone) {
  const L = plan(phone), { high, tray, lying } = L, graph = boards(L), sums = boards(L, L.sums), { rim, tall, far, last } = wall(L), all = [...LEAF.keys()], six = slices(FIRST);
  const strip = (a, b, across = 1) => (lying ? sums.box(a, b, across, tray) : sums.box(0, across, b, tray, a)), order = (l) => (lying ? l : [...l].reverse());   // a piece of the tray, from a to b of what is added up there; and the slices as they lie in it
  const onTop = ({ size }) => size[1] > tray - AXIS - 1e-6;   // whether one sees a piece of the tray from above: one that lies only behind the front is lower
  const upright = ({ p, size: [a, b] }, foot) => ({ p: V(p.x, AXIS, foot + FACE - .001), size: [a, b, .001] }), before = (b, d) => ({ ...b, size: [b.size[0], b.size[1], b.size[2] + d] }), over = ({ p, size: [a, b, c] }) => ({ p, size: [a, b + .003, c + .003] });   // the front of a box; a box that reaches a little farther to the front; and one that lies on another
  // Boxes side by side, from left to right: each reaches as far as the next one begins, for a higher one begins farther to the right where it stands, and a little into it, so that nothing shows between them.
  const flush = (l) => l.map((b, i) => ({ ...b, size: [Math.max(b.size[0], (l[i + 1]?.p.x ?? b.p.x) - b.p.x) + .001, b.size[1], b.size[2]] }));
  // After each cut: how high the slice of each of the thinnest leaves is on the page, and how high it stands: below the wall, which is low near its left end. As long as studs cover their corners, all from the first old one on stand equally high.
  const after = CUTS.map((n, k) => { const l = slices(n), of = (j) => l[Math.floor(j * n / THIN)]; return { y: all.map((j) => of(j).h), high: all.map((j) => { const { x } = of(j); return STUD[k] && x >= END / FIRST ? high : tall(x); }) }; });

  // How far it has been cut, from 0, six slices, to 4, ninety-six: `k` cuts, and `u` of the next one; `n`: how many slices there are, `y` and `high`: how high that of a leaf is by now, on the page and where it stands; `pale(i)`: how pale the line at the left of slice i is: one between two new halves comes up bit by bit; `melted`: up to which part of the way no lines are left
  function cut(t) {
    const c = t < BACK[0] ? CUT.reduce((s, [, a, b]) => s + soft(t, a, b), 0) : 4 * (1 - soft(t, ...BACK)), k = Math.min(3, Math.floor(c)), u = c - k, by = (l) => mix(l[k], l[k + 1], u), of = (what) => (j) => mix(after[k][what][j], after[k + 1][what][j], u);
    return { k, u, n: CUTS[u ? k + 1 : k], y: of('y'), high: of('high'), by, melted: even(t, ...MELT) * (1 - soft(t, BACK[0], BACK[0] + SWAP)), pale: (i) => (u && i % 2 ? mix(1, by(PALE), soft(u, 0, .4)) : by(PALE)) };
  }
  // The copies as the tray gets them: the slice, and how far it has come
  const copies = (t) => order(six.map((s, i) => ({ ...s, i })).filter(({ h }) => h)).map((s, q) => ({ ...s, u: even(t, FLY[0] + q * FLY[1], FLY[0] + q * FLY[1] + FLY[2]) }));

  // The slices, side by side: leaves, each as high as its slice is by now, out to where their fronts stand; those fronts; and the lines at the ends of the slices and between them. `open`: how much of the gaps between the first ones is still there, on whose sides the lines then run.
  function stand(light, { n, y, high: h, by, pale, melted }, open) {
    const w = END / n, per = THIN / n, g = GAP * open, there = Array.from({ length: n }, (_, i) => ({ i, x: i * w, y: y(i * per), h: h(i * per) })).filter((s) => s.y > .001);
    const leaves = flush(all.filter((j) => j * one < STEEP && y(j) > .001).map((j) => ({ ...graph.box(j * one, (j + 1) * one, y(j), h(j)), c: LEAF[j] }))), between = [[STEEP, STEEP + GAP], [2.5 - GAP, 2.5 + GAP]].map(([a, b]) => ({ ...graph.box(a, b, height(b), high), c: LEAF[Math.floor(b / one)] })); light.put('leaves', leaves.concat(between).map((b) => before(b, FACE)));   // `between`: the first gaps on the falling side, where the slices stay as they are
    const low = there.filter(({ h }) => h < high - .002); light.put('fronts', flush([...low.map(({ x, y, h }) => graph.box(x, x + w, y, h)), graph.box(low.length ? low.at(-1).x + w : END / FIRST, last, 1, high)]).map((b) => upright(b, graph.foot)));
    const line = (x, { y, h }, pale) => { const { p, size: [, b, c] } = graph.box(x, x, Math.min(y, height(x)), h); return { p: V(p.x, AXIS + .05, p.z), size: [0, b - .05, c + FACE], pale }; };   // they end just over the axis, across which they would lie
    const lined = there.filter(({ x }) => x >= melted * END); light.put('ends', lined.filter(({ x }) => x < STEEP).map(({ x, y, h }) => ({ ...graph.box(x + g, x + w - g, y, h), pale: by(PALE) }))); light.put('sides', lined.flatMap((s) => [line(s.x + g, s, pale(s.i)), ...(open && s.x + w < END ? [line(s.x + w - g, s, 0)] : [])]).filter(({ size }) => size[1] > 0));
    light.put('slots', open ? six.slice(1).flatMap(({ x, h }, i) => [[x - g, x, Math.min(six[i].h, h)], [x, x + g, h]]).filter(([, , y]) => y).map(([a, b, y]) => over(graph.box(a, b, y, high))) : null);
    const [side] = graph.on(END / FIRST + GAP, 0, high); light.put('beside', open ? [{ p: V(side * (1 - open), 0, 0), size: [open, 1, 1] }] : null);
  }
  // Between two slices a stud marks where the second one touches the curve; those of the new halves come up when they do. Where the wall climbs, a stud rests on the higher side of it. A small one is pale, for it is hardly more than its dark edge.
  const studs = (light, { k, u, n, by }) => light.put('studs', slices(n).map(({ x }, i) => { const size = u && i % 2 ? STUD[k + 1] * soft(u, .6, 1) : by(STUD), [, y] = rim(x + .035 * size), [a, b] = graph.on(x, height(x), y + .06); return { p: V(a, y, b), size, pale: clamp(1 - size * 2) }; }).filter(({ size }) => size));
  // What is too much: at a cut all of it gets a little lower, and the corners that no longer belong to it sink into the page.
  function shed(light, { k, u }) {
    const y = mix(crown(L, k), crown(L, k + 1), u), next = u ? k + 1 : k, list = []; list[next] = raised(L, crown(L, next), y);
    if (u && u < 1) { const off = list[CUTS.length + k] = raised(L, crown(L, k), y); off.size[1] *= 1 - u; } light.put('over', list);
  }
  // The tray: the leaves of all slices that `lie` in it, one behind the other, a line at the end of each slice, and what is below: the body. `open`: how much of the gaps is there.
  function fill(light, { n, y, pale, melted }, lie, open) {
    let sum = 0; const per = THIN / n, g = GAP * open, ends = [], leaves = order(all).flatMap((j) => { const from = sum, i = (lying ? j + 1 : j) / per; if (!lie(j) || y(j) < .001) return []; sum += one * y(j); if (i % 1 === 0 && sum >= melted * EXACT) ends.push([sum, pale(i)]); return { ...strip(from, sum), c: LEAF[j] }; });
    light.put('strips', flush(leaves.filter(onTop)).map((b) => before(b, lying ? FACE : .001))); light.put('joints', ends.flatMap(([b, pale]) => (open ? [b - g, b + g].filter((m) => m < sum) : [b]).map((m) => ({ ...before(strip(m, m), lying ? FACE : 0), pale }))).filter(onTop));
    light.put('gaps', open ? ends.map(([b]) => over(strip(b - g, Math.min(b + g, sum)))) : null); const { p, size: [a, b, c] } = strip(0, sum - g); light.put('body', sum ? [{ p, size: [a, b - .003, c + FACE] }] : null);
  }
  // The copies on their way: off the slice, over, and down into the tray, where each fills its place. Each brings its number, which stays until the first cut. `full`: how high the strips still are that lie in the tray at first.
  function fly(light, t, full, gone) {
    let sum = 0; const plates = [], words = [], up = crown(L, 0) + .03; for (const { x, w, h, i, u } of copies(t)) {
      const [l, far] = graph.on(x + GAP, h, up), [r, near] = graph.on(x + w - GAP, 0, up), { p, size } = strip(sum, sum += w * h), e = soft(u, .06, .84), top = mix(up, tray, soft(u, .4, 1)) + .45 * Math.sin(Math.PI * soft(u, 0, 1)), thick = mix(.05, tray - AXIS, soft(u, .82, 1)), [a, b, wide, deep] = [[l, p.x], [far, p.z], [r - l, size[0]], [near - far, size[2]]].map((v) => mix(...v, e));
      if (u > 0 && u < 1) plates.push({ p: V(a, top - thick, b), size: [wide, thick, deep], c: blue(w * h) }); if (u ? gone < 1 : tray * full > AXIS) words[i] = u ? { p: V(a - p.x + (wide - size[0]) / 2, top - tray, b - p.z + (deep - size[2]) / 2), pale: fade(gone) } : { p: V(0, tray * (full - 1)), pale: fade(1 - full) };
    }
    light.put('plates', plates); if (!lying) light.put('areas', words);
  }
  // The knives: yellow lines from the foot of each slice to its end, over the wall, and across its strip in the tray where that is broad enough to show one; `q` of the way, and `g` broad to each side
  function slit(light, k, q, g) {
    let sum = 0; const y = crown(L, k) + .01, l = slices(CUTS[k]).filter(({ h }) => h), r = g * (lying ? 1 : 1.4), across = order(l).flatMap(({ w, h }) => { const m = sum + w * h / 2; sum += w * h; return w * h > r * 4 ? strip(m - r, m + r, q) : []; }).filter(onTop).map(({ p, size: [a, b, c] }) => ({ p, size: [a, b + .012, c] }));
    const along = l.map(({ x, w, h }) => graph.box(x + w / 2 - g, x + w / 2 + g, Math.min(q * h, height(x + w / 2)), high + EDGE - .005)), over = l.filter(({ x }) => x >= STEEP).flatMap(({ x, w, h }) => { const m = x + w / 2, [a, z] = graph.on(m - g, q * h, y), [b] = graph.on(m + g, 0, y), near = far(a); return z < near ? [{ p: V(a, AXIS, z), size: [b - a, y - AXIS, near - z] }] : []; });
    light.put('knives', [...along.map((b) => before(b, FACE * 2)), ...over, ...across.map((b) => before(b, lying ? FACE * 2 : 0))]);
  }
  return {
    end: LONG, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`. When nothing is told, and at the end, all is as at the beginning.
    put(light, t = 0) {
      if (t >= LONG) t = 0; const now = cut(t), begun = t > CUT[0][0], back = t > BACK[1], full = 1 - soft(t, ...EMPTY), gone = soft(t, CUT[0][0], CUT[0][0] + SWAP) * (1 - soft(t, BACK[1], LONG)), landed = copies(t).filter(({ u }) => u === 1).map(({ i }) => i), sinks = full ? [{ size: [1, full, 1] }] : null;
      light.put('six', begun ? null : [{}]); light.put('squares', gone < 1 ? [{ pale: gone }] : null); light.put('heights', gone < 1 ? six.map(({ h }) => ({ pale: fade(gone, h) })) : null); light.put('five', sinks); light.put('marks', back ? [{ pale: gone }] : sinks); studs(light, now); shed(light, now); fly(light, t, full, gone);
      if (begun) stand(light, now, 1 - gone); else { for (const name of ['leaves', 'fronts', 'ends', 'sides', 'slots']) light.put(name, null); light.put('beside', [{}]); } fill(light, now, (j) => begun || landed.includes(Math.floor(j / LEAVES)), back ? 1 - gone : 0);
      const i = CUT.findIndex(([a, b]) => t >= a && t < b + .3), [a, b] = CUT[i] ?? []; if (i < 0) light.put('knives', null); else slit(light, i, soft(t, a, b), BLADE[i] * (1 - soft(t, b, b + .3)));
    },
    // One stands a little farther off, so that the way back and what is said lie over nothing.
    view: () => (phone ? { farther: 1.04 } : { farther: 1.18, aside: [.055, 0] }),
    // Of the two names beside the tray one counts along, until there are no slices any more.
    names(t) {
      if (t >= MELT[0]) return [{ part: 'exact', lit: true }];
      const { n, y } = cut(t), full = all.reduce((s, j) => s + one * y(j), 0), lies = t < CUT[0][0] ? copies(t).reduce((s, { w, h, u }) => s + w * h * soft(u, .9, 1), full * (1 - soft(t, ...EMPTY))) : full;   // what lies in the tray
      return [{ part: 'sum', says: `${n === FIRST ? 'Six' : n} slices ${told(lies)}`, lit: true }, { part: 'exact' }];
    },
  };
}
