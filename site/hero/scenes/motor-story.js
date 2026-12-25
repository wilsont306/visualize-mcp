// What happens in the motor when it is switched on, step by step: how far the current has come, how the coil is pushed, how far it has turned, and where one looks from. Times are in seconds, angles go with the clock.
import { TAU, V, between, clamp, mix, smooth } from '../sheets.js';
import { BEND, LEAD, LOOPS, POINTS, ROTOR, SHARE, UP, WIRES, around, arrow, carried, current, edges, field, flow, half, link, nth, outside, place, plan, push, pushed, shaft, spin, strand, turned } from '../plans/motor.js';

const RAD = TAU / 360, SIDES = [1, -1];
const soft = (t, a, b) => smooth(a, b, t), even = (t, a, b) => clamp((t - a) / (b - a)), size = ([a, b]) => Math.hypot(a, b);

/* ---- How it turns ---- */
// From rest it is pushed as hard at every angle as the plan says, and nothing brakes it: so it gathers speed all the way, and only for a moment, when the coil stands upright, it swings on by itself. ANGLES: how far it has turned after so many beats of its own time.
const PULL = 1.1, TURNS = 3, BEAT = 1 / 120, ANGLES = [0]; for (let a = 0, v = 0; a < TURNS * TAU;) { v += PULL * pushed(1, a).by * flow(a) * BEAT; ANGLES.push(a += v * BEAT); }
const takes = (a) => { const i = ANGLES.findIndex((b) => b >= a), b = ANGLES[i - 1]; return (i - 1 + (a - b) / (ANGLES[i] - b)) * BEAT; }, reached = (s) => { const i = Math.min(ANGLES.length - 2, Math.floor(s / BEAT)); return mix(ANGLES[i], ANGLES[i + 1], s / BEAT - i); };
// The film of it: its first turn over the top is shown slower (SLOW), then within a second at its own pace; and in the last seconds (REST) the film, not the motor, comes to a halt, there where it began.
const START = 7, SLOW = .62, REST = 2.4, OVER = 132 * RAD, top = START + takes(OVER) / SLOW, all = takes(TURNS * TAU), whole = top + 1 + all - REST / 2 - takes(OVER) - (1 + SLOW) / 2, LAST = whole + REST;
const film = (t) => { const u = t - top; return t < START ? 0 : u < 0 ? (t - START) * SLOW : u < 1 ? takes(OVER) + u * SLOW + u * u * (1 - SLOW) / 2 : t < whole ? takes(OVER) + (1 + SLOW) / 2 + u - 1 : all - (LAST - Math.min(t, LAST)) ** 2 / 2 / REST; }, turnedBy = (t) => (t < LAST ? reached(film(t)) : TURNS * TAU);
const at = (degrees) => START + takes(degrees * RAD) / SLOW;

// When each step begins, what is said (where a phone needs two lines, \u00a0 keeps words on one of them), and the moment that shows it best, where it waits. From the fourth on it is one movement: there each begins where the one before it waits.
const STEPS = [
  [0, 'Current comes in through a brush', 2.4], [2.4, 'Cross: it goes away. Dot: it comes back', 5.2], [5.2, 'The field pushes one side up, one down', 6.8],
  [6.8, 'So it turns, and the push gets weaker', at(48)], [at(48), 'Upright: no push, but it swings on', at(90)], [at(90), 'The gap has passed: the current is swapped', at(132)], [at(132), 'So the push goes on the same way round', LAST],
], END = LAST + 1;
const LIT = .8;                         // how yellow that is which the current has come to

export function story(phone) {
  const L = plan(phone), wayIn = outside(L, -1).length, wayOut = outside(L, 1).length;

  /* What turns, thing by thing: how each lies at rest, and where the plan takes it */
  const square = ([u, v], r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [u + a, v + b]), about = (points, k) => { const c = [0, 1].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length); return points.map((p) => p.map((v, i) => mix(c[i], v, k))); };
  const wires = WIRES.map(({ side, at: c }) => ({ side, c, go: carried(L, square(c, .1), UP.coil) })), rigid = (points, h) => { const go = carried(L, points, h); return (by, k = 1) => (k > .01 ? { m: go(about(points, k).map((p) => turned(p, by))) } : null); };
  const halves = SIDES.map((side) => rigid(half(side).outer, UP.ring)), axle = rigid(shaft().outer, UP.shaft), arcs = SIDES.map((side) => { const [r, from, to] = spin(side); return rigid(around(r, from, to, .1, .3, .3).outer, UP.core); });
  // The push on a side of the coil. Its arrow begins at the front end of the wires, and where the field ends it stays behind and lets them pass; it points where they are pushed, and is as long as that is strong.
  const pushes = SIDES.map((side) => {
    const [from, to] = push(side), out = arrow([from, to], .17, .38, .42).outer, go = carried(L, out, UP.push), long = size([to[0] - from[0], to[1] - from[1]]), r = size(from), rest = Math.atan2(from[1], from[0]), way = Math.atan2(to[1] - from[1], to[0] - from[0]);
    return (by, k = 1) => {
      const { push: f } = pushed(side, by), s = size(f) * flow(by) * k; if (s < .06) return null; const past = Math.round(by / (TAU / 2)) * TAU / 2, ahead = by - past, a = rest + past + .6 * ahead - .4 * Math.sqrt(ahead * ahead + .01) + .04, spot = [r * Math.cos(a), r * Math.sin(a)], turn = Math.atan2(f[1], f[0]) - way;
      return { m: go(out.map(([u, v]) => { const [x, y] = turned([(u - from[0]) * s, (v - from[1]) * s], turn); return [spot[0] + x, spot[1] + y]; })), tip: [spot[0] + long * s * Math.cos(turn + way), spot[1] + long * s * Math.sin(turn + way)], from: spot };
    };
  });
  // A turn of the coil was cut at the points `was`, each a thing of its own, and they have gone to `now`: every piece of it, round as it is, is turned as the wire itself is there. In the bends at its ends that is as it is where they end.
  const along = (was, now, lit) => { const n = now.length - 1, way = (l, i) => { const k = clamp(i, BEND, n - BEND), [a, b] = [l[k - 1], l[k + 1]]; return Math.atan2(b[2] - a[2], b[0] - a[0]); }; return now.map(([x, , z], i) => { const turn = way(now, i) - way(was, i), c = Math.cos(turn), s = Math.sin(turn), [a, , b] = was[i]; return { p: V(x - a * c + b * s, 0, z - a * s - b * c), turn, lit: lit(i / n) }; }); };
  const loops = LOOPS.map((row) => row.map((loop) => ({ loop, was: strand(L, loop) }))), links = SIDES.map((side) => link(side).map(({ p, h }) => rigid(square(p, .05), h)));

  /* How far the current has come before anything turns: each piece of its way lights up from one moment to another, those on the way in first, then the coil, then the way out. After the second step only its way in stays marked. */
  const WAY = { wire: [.35, 1.65], spring: [1.6, 1.8], brush: [1.75, 1.95], half: [1.9, 2.15], link: [2.5, 2.9], turns: [2.8, 4.2], back: [4.1, 4.45], other: [4.4, 4.6], under: [4.55, 4.7], last: [4.65, 4.8], out: [4.7, 5.15] }, lit = (t, name, s = 0) => { const [a, b] = WAY[name], from = mix(a, b, s * .85); return LIT * soft(t, from, from + (b - a) * .15 + .08); };
  const fades = (t) => 1 - soft(t, 5.3, 5.9), off = (t) => 1 - soft(t, 0, .3);   // … and what is on at rest goes out first

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told: then the motor runs, and nothing is marked.
    put(light, t) {
      const told = t !== undefined && t < END, turns = told && t >= START, by = told ? turnedBy(t) : 0, on = turns ? flow(by) : 1, home = told ? soft(t, LAST, END) : 1, stay = told ? fades(t) : 0;
      // How far each wire, each half of the ring and so on is lit: first as the current comes to it, and later what it comes in by
      const now = (name, s) => (told ? lit(t, name, s) : 0), enters = (side) => (told && current(side, by) < 0 ? LIT * on * (1 - home) : 0), marked = (side, name, back, s) => (told && t < START ? Math.max(now(side > 0 ? name : back, s) * (side > 0 ? 1 : stay), 0) : enters(side));
      const sign = (side) => (told && t < START ? off(t) + (current(side) < 0 ? soft(t, 2.9, 3.2) : soft(t, 3.9, 4.2)) : on), things = [];
      SIDES.forEach((side, i) => {
        things[ROTOR.ring + i] = { ...halves[i](by), lit: marked(side, 'half', 'other') }; things[ROTOR.spin + i] = arcs[i](by, told ? off(t) + soft(t, START, START + .8) : 1); things[ROTOR.push + i] = pushes[i](by, told && t < START ? off(t) + soft(t, 5.9, 6.6) : 1);
        links[i].forEach((piece, k) => { const s = k / (LEAD - 1); things[ROTOR.lead + i * LEAD + k] = { ...piece(by), lit: marked(side, 'link', 'back', side > 0 ? s : 1 - s) }; });
      });
      things[ROTOR.shaft] = axle(by); wires.forEach(({ side, c, go }, i) => {
        const spot = turned(c, by), k = sign(side), way = current(side, by); things[ROTOR.wire + i] = { m: go(square(spot, .1)), lit: told && t < START ? now('turns', side > 0 ? 0 : 1) * stay : 0 }; const one = k > .02 ? { m: go(square(spot, .1 * k)) } : null; things[ROTOR.dot + i] = way > 0 ? one : null; things[ROTOR.cross + i] = way < 0 ? one : null;
      });
      light.put('rotor', things); let edge = [];
      loops.forEach((row, i) => { const list = []; row.forEach(({ loop, was }, k) => { const line = strand(L, loop, by); along(was, line, (s) => (told && t < START ? now('turns', s) * stay : 0)).forEach((one, j) => { list[k * POINTS + j] = one; }); edge.push(edges(L, line).map(([a, b]) => between(a, b))); }); light.put(`turns ${i}`, list); });
      for (let i = 0; i < edge.length; i += SHARE) light.put(`edges ${i / SHARE}`, edge.slice(i, i + SHARE).flat());
      // The way outside: the points of the wire, the arrow on it, the spring and the brush
      const first = told ? (t < START ? 1 : on * (1 - home)) : 0, keep = told ? Math.max(stay, .0) : 0; light.put('way in', [...Array.from({ length: wayIn }, (_, i) => ({ lit: now('wire', 1 - i / (wayIn - 1)) * keep })), { lit: now('wire', .4) * keep }, { lit: now('spring') * keep }, { lit: now('brush') * first }]);
      light.put('way out', [...Array.from({ length: wayOut }, (_, i) => ({ lit: now('out', i / (wayOut - 1)) * keep })), { lit: now('out', .6) * keep }, { lit: now('last') * keep }, { lit: now('under') * keep }]);
    },
    // Where one looks at `t`: from one step's place to the next one's
    view(t) {
      const i = STEPS.findLastIndex(([from]) => t >= from), on = (u, v, h) => place(L, [u, v], h), all = [
        { at: on(.42, -1.18, .6), r: 1.12, rise: 56, turn: -.1 }, { at: on(0, .2, 0), r: 1.95, rise: 47 }, { at: on(0, 0, .3), r: 2.02 }, { at: on(0, 0, .3), r: 1.95 }, { at: on(0, -.5, .5), r: 1.35 }, { at: on(0, -.35, .5), r: 1.6 }, { at: on(0, 0, .3), r: 1.95, whole: 1 },
      ], b = { rise: 60, turn: 0, whole: 0, ...all[i] }, a = { rise: 60, turn: 0, whole: 0, ...all[Math.max(0, i - 1)] }, v = i ? soft(t, STEPS[i][0], STEPS[i][0] + (i === 6 ? 2 : 1.1)) : 1;
      return { at: a.at.map((c, k) => mix(c, b.at[k], v)), r: Math.exp(mix(Math.log(a.r), Math.log(b.r), v)), rise: mix(a.rise, b.rise, v), turn: mix(a.turn, b.turn, v), whole: mix(a.whole, b.whole, v) };
    },
    names() { return []; },
  };
}
