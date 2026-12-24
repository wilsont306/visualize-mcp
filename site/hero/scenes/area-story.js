// What happens in the picture when its slices are cut thinner: where everything that moves is at each moment, and what is said. Times are in seconds.
// First each slice sends a copy of itself over into the tray, where they add up. Then all are cut in two, four times: each new half slides until its left corner touches the curve, and so its strip in the tray gets longer or shorter.
import { V, clamp, mix, smooth } from '../sheets.js';
import { AXIS, CUTS, EDGE, END, FACE, FIRST, GAP, LEAF, LEAVES, STEEP, THIN, blue, boards, crown, height, plan, raised, slices, told, wall } from '../plans/area.js';

// When each step begins, what is said (of several, another one each time), and the moment of it that shows it best, for those who want no movement.
const STEPS = [
  [0, 'Six slices add up to 3.281', 2.4], [2.6, 'Cut each in two, and they fit better', 4.4], [4.8, 'Again, and half as much is missed', 6.3], [6.6, 'Thinner and thinner, closer and closer', 9],
  [9.4, ['They close in on 3.375, the exact area', 'That exact number is called the integral', 'The sign for it, ∫, is a long S for sum', 'Isaac Newton printed such slices in 1687'], 11],
], LONG = 13.5;
// When the tray is empty; when the copies set out, one after the other, and how long each is on its way; when the knives of each cut set out, when they are through and the halves begin to slide, and when those rest; and when all of it goes back.
const EMPTY = .4, FLY = [.35, .19, 1.05], CUT = [[2.6, 3.15, 4], [4.8, 5.2, 5.95], [6.6, 6.9, 7.5], [7.8, 8.05, 8.65]], BACK = [12.4, 13.4], SWAP = .35;   // SWAP: how long the numbers and squares on the slices, and the gaps between them, take to go
const PALE = [0, 0, .15, .45, .65], STUD = [1, .8, .55, 0, 0], BLADE = [.011, .008, .005, .0035];   // after each cut: how pale the lines are, and how large the studs on the curve; and how broad its knives are
const fade = (u, h = 1) => u * (h ? .66 : .43);   // how pale a number is that has faded `u` of the way: at last as light as the slice it lies on, or, the 0, as the inner side of the wall; any paler, and one would see it again
const soft = (t, a, b) => smooth(a, b, t), even = (t, a, b) => clamp((t - a) / (b - a)), one = END / THIN;   // `one`: how wide the thinnest slice is

export function story(phone) {
  const L = plan(phone), { high, tray, lying } = L, graph = boards(L), sums = boards(L, L.sums), { rim, tall, far } = wall(L), all = [...LEAF.keys()], six = slices(FIRST);
  const strip = (a, b, across = 1) => (lying ? sums.box(a, b, across, tray) : sums.box(0, across, b, tray, a)), order = (l) => (lying ? l : [...l].reverse());   // a piece of the tray, from a to b of what is added up there; and the slices as they lie in it
  const onTop = ({ size }) => size[1] > tray - AXIS - 1e-6;   // whether one sees a piece of the tray from above: one that lies only behind the front is lower
  const upright = ({ p, size: [a, b] }, foot) => ({ p: V(p.x, AXIS, foot + FACE - .001), size: [a, b, .001] }), before = (b, d) => ({ ...b, size: [b.size[0], b.size[1], b.size[2] + d] });   // the front of a box; and a box that reaches a little farther to the front
  // Boxes side by side, from left to right: each reaches as far as the next one begins, for a higher one begins farther to the right where it stands, and a little into it, so that nothing shows between them.
  const flush = (l) => l.map((b, i) => ({ ...b, size: [Math.max(b.size[0], (l[i + 1]?.p.x ?? b.p.x) - b.p.x) + .001, b.size[1], b.size[2]] }));
  // After each cut: how high the slice of each of the thinnest leaves is on the page, and how high it stands: below the wall, which is low near its left end. As long as studs cover their corners, all from the first old one on stand equally high.
  const after = CUTS.map((n, k) => { const l = slices(n), of = (j) => l[Math.floor(j * n / THIN)]; return { y: all.map((j) => of(j).h), high: all.map((j) => { const { x } = of(j); return STUD[k] && x >= END / FIRST ? high : tall(x); }) }; });

  // How far it has been cut, from 0, six slices, to 4, ninety-six: `k` cuts, and `u` of the next one; `n`: how many slices there are, `y` and `high`: how high that of a leaf is by now, on the page and where it stands
  function cut(t) {
    const c = t < BACK[0] ? CUT.reduce((s, [, a, b]) => s + soft(t, a, b), 0) : 4 * (1 - soft(t, ...BACK)), k = Math.min(3, Math.floor(c)), u = c - k, by = (l) => mix(l[k], l[k + 1], u), of = (what) => (j) => mix(after[k][what][j], after[k + 1][what][j], u);
    return { k, u, n: CUTS[u ? k + 1 : k], y: of('y'), high: of('high'), by };
  }
  // The copies as the tray gets them: the slice, and how far it has come
  const copies = (t) => order(six.map((s, i) => ({ ...s, i })).filter(({ h }) => h)).map((s, q) => ({ ...s, u: even(t, FLY[0] + q * FLY[1], FLY[0] + q * FLY[1] + FLY[2]) }));

  // The slices, side by side: leaves, each as high as its slice is by now, out to where their fronts stand; those fronts; and the lines at the ends of the slices and between them. `open`: how much of the gaps between the first ones is still there.
  function stand(light, { n, y, high: h, by }, open) {
    const w = END / n, per = THIN / n, there = Array.from({ length: n }, (_, i) => ({ x: i * w, y: y(i * per), h: h(i * per) })).filter((s) => s.y > .001), between = [[STEEP, STEEP + GAP], [2.5 - GAP, 2.5 + GAP]], pale = by(PALE);   // `between`: the first gaps on the falling side, where the slices stay as they are
    const leaves = flush(all.filter((j) => j * one < STEEP && y(j) > .001).map((j) => ({ ...graph.box(j * one, (j + 1) * one, y(j), h(j)), c: LEAF[j] }))); light.put('leaves', leaves.concat(between.map(([a, b]) => ({ ...graph.box(a, b, height(b), high), c: LEAF[Math.floor(b / one)] }))).map((b) => before(b, FACE)));
    const low = there.filter(({ h }) => h < high - .002); light.put('fronts', [...flush([...low.map(({ x, y, h }) => graph.box(x, x + w, y, h)), graph.box(low.length ? low.at(-1).x + w : END / FIRST, STEEP, 1, high)]), ...between.map(([a, b]) => graph.box(a, b, 1, high))].map((b) => upright(b, graph.foot)));
    light.put('ends', there.filter(({ x }) => x < STEEP).map(({ x, y, h }) => ({ ...graph.box(x, x + w, y, h), pale }))); light.put('sides', there.map(({ x, y, h }) => { const { p, size: [a, b, c] } = graph.box(x, x + w, Math.min(y, height(x)), h); return { p: V(p.x, AXIS + .05, p.z), size: [a, b - .05, c + FACE], pale }; }).filter(({ size }) => size[1] > 0));   // the lines between them end just over the axis, across which they would lie
    let sum = 0; const gaps = six.slice(1).map(({ x, h }) => graph.box(x - GAP * open, x + GAP * open, Math.min(h, height(x - .5)) || h, high)).concat(order(six).slice(0, -2).map(({ w, h }) => { sum += w * h; return strip(sum - GAP * open, sum + GAP * open); }));
    light.put('slots', open ? gaps.map(({ p, size: [a, b, c] }) => ({ p, size: [a, b + .003, c + .003] })) : null);
  }
  // Between two slices a stud marks where the second one touches the curve; those of the new halves come up when they do. Where the wall climbs, a stud rests on the higher side of it. A small one is pale, for it is hardly more than its dark edge.
  const studs = (light, { k, u, n, by }) => light.put('studs', slices(n).map(({ x }, i) => { const size = u && i % 2 ? STUD[k + 1] * soft(u, .6, 1) : by(STUD), [, y] = rim(x + .035 * size), [a, b] = graph.on(x, height(x), y + .06); return { p: V(a, y, b), size, pale: clamp(1 - size * 2) }; }).filter(({ size }) => size));
  // What is too much: at a cut all of it gets a little lower, and the corners that no longer belong to it sink into the page.
  function shed(light, { k, u }) {
    const y = mix(crown(L, k), crown(L, k + 1), u), next = u ? k + 1 : k, list = []; list[next] = raised(L, crown(L, next), y);
    if (u && u < 1) { const off = list[CUTS.length + k] = raised(L, crown(L, k), y); off.size[1] *= 1 - u; } light.put('over', list);
  }
  // The tray: the leaves of all slices that `lie` in it, one behind the other, a line at the end of each slice, and what is below: the body.
  function fill(light, { n, y, by }, lie) {
    let sum = 0; const per = THIN / n, ends = [0], leaves = order(all).flatMap((j) => { const from = sum; if (!lie(j) || y(j) < .001) return []; sum += one * y(j); if ((lying ? j + 1 : j) % per === 0) ends.push(sum); return { ...strip(from, sum), c: LEAF[j] }; });
    light.put('strips', flush(leaves.filter(onTop)).map((b) => before(b, lying ? FACE : .001))); light.put('joints', ends.slice(1).map((b, i) => ({ ...before(strip(ends[i], b), lying ? FACE : 0), pale: by(PALE) })).filter(onTop)); const { p, size: [a, b, c] } = strip(0, sum); light.put('body', sum ? [{ p, size: [a, b - .003, c + FACE] }] : null);
  }
  // The copies on their way: off the slice, over, and down into the tray, where each fills its place. Each brings its number, which stays until the first cut. `full`: how high the strips still are that lie in the tray at first.
  function fly(light, t, full, gone) {
    let sum = 0; const plates = [], words = [], up = crown(L, 0) + .03; for (const { x, w, h, i, u } of copies(t)) {
      const [l, far] = graph.on(x + GAP, h, up), [r, near] = graph.on(x + w - GAP, 0, up), { p, size } = strip(sum, sum += w * h), e = soft(u, .06, .84), top = mix(up, tray, soft(u, .4, 1)) + .45 * Math.sin(Math.PI * soft(u, 0, 1)), thick = mix(.05, tray - AXIS, soft(u, .82, 1)), [a, b, wide, deep] = [[l, p.x], [far, p.z], [r - l, size[0]], [near - far, size[2]]].map((v) => mix(...v, e));
      if (u > 0 && u < 1) plates.push({ p: V(a, top - thick, b), size: [wide, thick, deep], c: blue(w * h) }); if (u ? gone < 1 : tray * full > AXIS) words[i] = u ? { p: V(a - p.x + (wide - size[0]) / 2, top - tray, b - p.z + (deep - size[2]) / 2), pale: fade(gone) } : { p: V(0, tray * (full - 1)), pale: fade(1 - full) };
    }
    light.put('plates', plates); if (!lying) light.put('areas', words);
  }
  // The knives: yellow lines from the foot of each slice to its end, over the wall, and across its strip in the tray; `q` of the way, and `g` broad to each side
  function slit(light, k, q, g) {
    let sum = 0; const y = crown(L, k) + .01, l = slices(CUTS[k]).filter(({ h }) => h), across = order(l).map(({ w, h }) => { const m = sum + w * h / 2, r = g * (lying ? 1 : 1.4); sum += w * h; return strip(m - r, m + r, q); }).filter(onTop).map(({ p, size: [a, b, c] }) => ({ p, size: [a, b + .012, c] }));
    const along = l.map(({ x, w, h }) => graph.box(x + w / 2 - g, x + w / 2 + g, Math.min(q * h, height(x + w / 2)), high + EDGE - .005)), over = l.filter(({ x }) => x >= STEEP).flatMap(({ x, w, h }) => { const m = x + w / 2, [a, z] = graph.on(m - g, q * h, y), [b] = graph.on(m + g, 0, y), near = far(a); return z < near ? [{ p: V(a, AXIS, z), size: [b - a, y - AXIS, near - z] }] : []; });
    light.put('knives', [...along.map((b) => before(b, FACE * 2)), ...over, ...across.map((b) => before(b, lying ? FACE * 2 : 0))]);
  }
  return {
    end: LONG, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`. When nothing is told, and at the end, all is as at the beginning.
    put(light, t = 0) {
      if (t > BACK[1]) t = 0; const now = cut(t), begun = t > CUT[0][0], full = 1 - soft(t, .05, EMPTY), gone = soft(t, CUT[0][0], CUT[0][0] + SWAP) * (1 - soft(t, BACK[1] - SWAP, BACK[1])), landed = copies(t).filter(({ u }) => u === 1).map(({ i }) => i);
      light.put('six', begun ? null : [{}]); light.put('squares', gone < 1 ? [{ pale: gone }] : null); light.put('heights', gone < 1 ? six.map(({ h }) => ({ pale: fade(gone, h) })) : null); light.put('five', full ? [{ size: [1, full, 1] }] : null); studs(light, now); shed(light, now); fly(light, t, full, gone);
      if (begun) stand(light, now, 1 - gone); else for (const name of ['leaves', 'fronts', 'ends', 'sides', 'slots']) light.put(name, null); fill(light, now, (j) => begun || landed.includes(Math.floor(j / LEAVES)));
      const i = CUT.findIndex(([a, b]) => t >= a && t < b + .3), [a, b] = CUT[i] ?? []; if (i < 0) light.put('knives', null); else slit(light, i, soft(t, a, b), BLADE[i] * (1 - soft(t, b, b + .3)));
    },
    // One stands a little farther off, so that the way back and what is said lie over nothing.
    view: () => (phone ? { farther: 1.04 } : { farther: 1.18, aside: [.055, 0] }),
    // The two names beside the tray stay, and one of them counts along.
    names(t) {
      const { n, y } = cut(t), full = all.reduce((s, j) => s + one * y(j), 0), lies = t < CUT[0][0] ? copies(t).reduce((s, { w, h, u }) => s + w * h * soft(u, .9, 1), full * (1 - soft(t, .05, EMPTY))) : full;   // what lies in the tray
      return [{ part: 'sum', says: `${n === FIRST ? 'Six' : n} slices ${told(lies)}`, lit: true }, { part: 'exact' }];
    },
  };
}
