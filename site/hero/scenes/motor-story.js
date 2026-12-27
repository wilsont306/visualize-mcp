// What happens in the motor when it is switched on, step by step: how far the current has come, how the coil is pushed, how far it has turned, and where one looks from. Times are in seconds, angles go with the clock.
import { TAU, V, between, clamp, mix, smooth } from '../sheets.js';
import { BEND, LEAD, LOOPS, POINTS, PUSH, ROTOR, SHARE, UP, WIRES, around, arrow, bends, carried, current, edges, flow, half, link, outside, place, plan, push, pushed, rule, shaft, sign, spin, strand, turned } from '../plans/motor.js';

const RAD = TAU / 360, SIDES = [1, -1], soft = (t, a, b) => smooth(a, b, t);

/* ---- How it turns ---- */
// From rest it is pushed as hard at every angle as the plan says, and nothing brakes it: so it gathers speed all the way, and only for a moment, when the coil stands upright, it swings on by itself. ANGLES: how far it has turned after so many beats of its own time.
const PULL = 1.1, TURNS = 3, BEAT = 1 / 120, ANGLES = [0]; for (let a = 0, v = 0; a < TURNS * TAU;) { v += PULL * pushed(1, a).by * flow(a) * BEAT; ANGLES.push(a += v * BEAT); }
const takes = (a) => { const i = ANGLES.findIndex((b) => b >= a), b = ANGLES[i - 1]; return (i - 1 + (a - b) / (ANGLES[i] - b)) * BEAT; }, reached = (s) => { const i = Math.min(ANGLES.length - 2, Math.floor(s / BEAT)); return mix(ANGLES[i], ANGLES[i + 1], s / BEAT - i); };
// The film of it: its first turn over the top is shown slower (SLOW), then within a second at its own pace; and in the last seconds (REST) the film, not the motor, comes to a halt, there where it began.
const START = 7, SLOW = .62, REST = 2.4, OVER = takes(132 * RAD), ALL = takes(TURNS * TAU), TOP = START + OVER / SLOW, HALT = TOP + 1 + ALL - REST / 2 - OVER - (1 + SLOW) / 2, LAST = HALT + REST;
const film = (t) => { const u = t - TOP; return t < START ? 0 : u < 0 ? (t - START) * SLOW : u < 1 ? OVER + u * SLOW + u * u * (1 - SLOW) / 2 : t < HALT ? OVER + (1 + SLOW) / 2 + u - 1 : ALL - (LAST - t) ** 2 / 2 / REST; };
export const turnedBy = (t) => (t < LAST ? reached(film(t)) : TURNS * TAU); const at = (degrees) => START + takes(degrees * RAD) / SLOW;

/* ---- Its steps ---- */
// When each begins, what is said, and the moment that shows it best, where it waits. From the fourth on it is one movement: there each begins where the one before it waits.
const STEPS = [
  [0, 'Current comes in through a brush', 2.4], [2.4, 'It goes away at the cross, back at the dot', 5.2], [5.2, 'The field pushes one side up, one down', 6.8],
  [6.8, 'So it turns, and the push gets weaker', at(42)], [at(42), 'Upright it gets no push, but swings on', at(90)], [at(90), 'Past the gap, the current is swapped', at(132)], [at(132), ['So the push goes on the same way round', 'Most motors have several coils, not one'], LAST],
], END = LAST + 1, step = (t) => Math.max(0, STEPS.findLastIndex(([from]) => t > from));   // `step`: the one that is told then; where one waits it is still the one before
// Where one looks from in each: which place of the plan is in the middle, how much one sees around it, and how steeply and from which side one looks. The last one is the whole picture.
const SIGHTS = {
  wide: [{ to: [.5, -.8], r: 1.34, rise: 56, turn: -.1 }, { to: [.55, .15], r: 2.02, rise: 47 }, { to: [.55, 0], r: 2.14 }, { to: [.55, 0], r: 2.14 }, { to: [-.4, 0], r: 1.68 }, { to: [-.4, 0], r: 1.68 }, { to: [0, 0], r: 2, whole: 1 }],
  phone: [{ to: [.3, -.85], r: 1.36, rise: 56, turn: -.1 }, { to: [0, .2], r: 2.55, rise: 47 }, { to: [0, 0], r: 2.55 }, { to: [0, 0], r: 2.55 }, { to: [0, -.1], r: 1.84 }, { to: [0, -.4], r: 1.84 }, { to: [0, 0], r: 2, whole: 1 }],
};
// When the current comes to each piece of its way, before anything turns: from the plus to the upper brush, through the ring and the coil, and back to the minus. LIT: how yellow it is where the current has come to
const LIT = .8, WAY = { wire: [.35, 1.65], spring: [1.6, 1.8], brush: [1.75, 1.95], half: [1.9, 2.1], link: [2.5, 2.9], turns: [2.8, 4.2], 'link back': [4.1, 4.45], 'half back': [4.4, 4.6], 'brush back': [4.55, 4.7], 'spring back': [4.65, 4.8], 'wire back': [4.7, 5.15] };
const comes = (t, name, s = 0) => { const [a, b] = WAY[name], from = mix(a, b, s * .85); return LIT * soft(t, from, from + (b - a) * .15 + .08); };   // `s`: how far along the piece, from 0 to 1

export function story(phone) {
  const L = plan(phone), sights = SIGHTS[phone ? 'phone' : 'wide'].map(({ to, rise = 60, turn = 0, whole = 0, r }) => ({ at: place(L, to, .3), r, rise, turn, whole })), points = [-1, 1].map((end) => outside(L, end).length);

  /* What turns, thing by thing: how each lies at rest, and where the plan takes it */
  // Something flat that lies so high up, within these places of the plan: where it is when all has turned so far, and `k` times as large
  const rigid = (within, h) => { const go = carried(L, within, h), c = [0, 1].map((i) => within.reduce((s, p) => s + p[i], 0) / within.length); return (by, k = 1) => (k > .01 ? { m: go(within.map((p) => turned(p.map((v, i) => mix(c[i], v, k)), by))) } : null); }, square = ([u, v], r, turn = 0) => [[-r, -r], [r, -r], [r, r], [-r, r]].map((p) => turned(p, turn)).map(([a, b]) => [u + a, v + b]);
  const halves = SIDES.map((side) => rigid(half(side).outer, UP.ring)), axle = rigid(shaft().outer, UP.shaft), arcs = SIDES.map((side) => rigid(around(...spin(side)).outer, UP.spin));
  // The end of a wire goes along, but does not turn. The sign on it, a dot or a cross, turns only with the reader when he goes round it: so a cross always looks like a cross to him, and never like a plus. `signs`: where each is, and how large, or null; `round`: how far he has gone
  const wires = WIRES.map(({ side, at }) => { const go = carried(L, square(at, .1), UP.coil); return { side, at, go: (to, k = 1, turn = 0) => (k > .01 ? { m: go(square(to, .1 * k, turn)) } : null) }; }), signs = []; let round = 0, large = 0; const write = (light) => light.put('signs', signs.map((one, i) => one && wires[i % WIRES.length].go(one.to, one.k, -round)));
  const links = SIDES.map((side) => link(side).map(({ p, h }) => rigid(square(p, .05), h))), heads = [-1, 1].map((end) => { const { at, h } = sign(L, end); return rigid(square(at, .17), h); });
  // The push on a side of the coil. Its arrow begins at the front end of the wires; when they come on it stays behind and stands aside, farther out, where nothing covers it. It points where they are pushed, and is as long as that is strong, but not as much thinner. `tail`: where it begins
  const pushes = SIDES.map((side) => {
    const [from, to] = push(side), out = arrow([from, to], ...PUSH).outer, go = carried(L, out, UP.push), r = Math.hypot(...from), rest = Math.atan2(from[1], from[0]), way = Math.atan2(to[1] - from[1], to[0] - from[0]);
    return (by, k = 1) => {
      const { push: f } = pushed(side, by), s = Math.hypot(...f) * flow(by) * k; if (s < .12) return null;
      const past = Math.round(by / TAU * 2) * TAU / 2, ahead = by - past, w = rest + past + .58 * ahead - .42 * Math.sqrt(ahead * ahead + .01) + .042, far = mix(r, 2.05, smooth(0, .7, ahead)), turn = Math.atan2(f[1], f[0]) - way, on = ([u, v]) => { const [x, y] = turned([(u - from[0]) * Math.sqrt(s), (v - from[1]) * s], turn); return [far * Math.cos(w) + x, far * Math.sin(w) + y]; };
      return { m: go(out.map(on)), tail: on([from[0], mix(from[1], to[1], .07)]) };
    };
  });
  // A turn of the coil was cut at the points `was`, each a thing of its own, and they have gone to `now`: every piece of it, round as it is, is turned as the wire itself is there. In the bends at its ends that is as it is where they end.
  const loops = LOOPS.map((row) => row.map((loop) => ({ loop, was: strand(L, loop) }))), heading = (l, i) => { const k = clamp(i, BEND, POINTS - 1 - BEND), [a, b] = [l[k - 1], l[k + 1]]; return Math.atan2(b[2] - a[2], b[0] - a[0]); };
  const along = (was, now, lit) => now.map(([x, , z], i) => { const turn = heading(now, i) - heading(was, i), c = Math.cos(turn), s = Math.sin(turn), [a, , b] = was[i]; return { p: V(x - a * c + b * s, 0, z - a * s - b * c), turn, lit: lit(i / (POINTS - 1)) }; });

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told: then the motor runs, and nothing is marked.
    put(light, t) {
      const told = t !== undefined && t < END, turns = told && t >= START, begins = told && !turns, by = told ? turnedBy(t) : 0, on = turns ? flow(by) : 1;   // `on`: how much of the current flows
      // What is there at rest goes out first, and comes again when it is its turn (`from`, `to`). How far a piece of the way is lit: all of it when the current has come to it, and from the third step on (`stay`) only what it comes in by. That is one half of the ring with its wire, and after the swap the other one.
      const shown = (from, to) => (begins ? 1 - soft(t, 0, .3) + soft(t, from, to) : 1), stay = begins ? 1 - soft(t, 5.3, 5.9) : 0, first = told ? on * (1 - soft(t, LAST, END)) : 0, lit = (name, s) => (stay && comes(t, name, s) * stay), enters = (side, name, s) => (turns ? (current(side, by) < 0 ? LIT * first : 0) : !told ? 0 : side > 0 ? comes(t, name, s) : lit(`${name} back`, 1 - s));
      const things = []; things[ROTOR.shaft] = axle(by); things[ROTOR.sleeve] = {};
      for (const [i, side] of SIDES.entries()) {
        things[ROTOR.ring + i] = { ...halves[i](by), lit: enters(side, 'half', .5) }; things[ROTOR.push + i] = pushes[i](by, shown(5.9, 6.6)); things[ROTOR.spin + i] = arcs[i](0, told ? shown(START, START) + (turns ? soft(t, START, START + .8) - 1 : 0) : 1);
        links[i].forEach((piece, k) => { things[ROTOR.lead + i * LEAD + k] = { ...piece(by), lit: enters(side, 'link', k / (LEAD - 1)) }; });
      }
      wires.forEach(({ side, at, go }, i) => { const to = turned(at, by), way = current(side, by), one = { to, k: on * (current(side) < 0 ? shown(2.9, 3.2) : shown(3.9, 4.2)) }; things[ROTOR.wire + i] = { ...go(to), lit: lit('turns', side > 0 ? 0 : 1) }; signs[i] = way > 0 ? one : null; signs[WIRES.length + i] = way < 0 ? one : null; });
      light.put('rotor', things); write(light);
      const lines = loops.flatMap((row, i) => { const now = row.map(({ loop }) => strand(L, loop, by)); light.put(`turns ${i}`, row.flatMap(({ was }, k) => along(was, now[k], (s) => lit('turns', s)))); return now; });
      for (let i = 0; i < lines.length; i += SHARE) light.put(`edges ${i / SHARE}`, lines.slice(i, i + SHARE).flatMap((line) => edges(L, line).map(([a, b]) => between(a, b)))); light.put('bends', lines.flatMap((line) => bends(L, line).map((p) => ({ p }))));
      // Outside, both ways are numbered from the brush: the points of the wire, the spring and the brush. The arrow head on each comes with the current, and goes with it.
      const [a, b] = points.map((n, i) => Array.from({ length: n }, (_, k) => (i ? lit('wire back', k / (n - 1)) : lit('wire', 1 - k / (n - 1))))); light.put('outside', [...a, lit('spring'), told ? comes(t, 'brush') * first : 0, ...b, lit('spring back'), lit('brush back')].map((lit) => ({ lit })));
      light.put('heads', [['wire', .4], ['wire back', .6]].map(([name, s], i) => { const head = heads[i](0, begins ? 1 - soft(t, 0, .3) + comes(t, name, s) / LIT : on); return head && { ...head, lit: lit(name, s) }; }));
      light.mark('field', { lit: begins ? .9 * soft(t, 5.3, 5.6) * (1 - soft(t, 6, 6.5)) : 0 });
    },
    // The three arrows at right angles are only there where one looks at them. On the way they grow out of the place where they meet.
    face(light, turn, shows = 0) { if (turn !== round) { round = turn; write(light); } const size = smooth(.5, 1, shows); if (size !== large) { large = size; light.put('three', size ? SIDES.map((side) => ({ p: V(...rule(L, side).at).multiplyScalar(1 - size), size })) : null); } },
    // Where one looks at `t`: from one step's place to the next one's
    view(t) {
      const i = step(t), a = sights[Math.max(0, i - 1)], b = sights[i], [from] = STEPS[i], s = i ? soft(t, from, from + (b.whole ? 2 : 1.1)) : 1, { at, ...rest } = b;
      return { at: at.map((v, k) => mix(a.at[k], v, s)), ...Object.fromEntries(Object.keys(rest).map((k) => [k, mix(a[k], b[k], s)])) };
    },
    // The names in a step: the place on the plan where the line of each ends, how high, and where it stands, from the middle of what one sees: over what has no lines, or beside the motor; on a phone some stand under it, and the push has its name only when its arrow is short enough for that.
    names(t) {
      const i = step(t), by = turnedBy(t), arrow = pushes[0](by, by ? 1 : soft(t, 5.9, 6.6))?.tail, side = phone ? [1.7, 2.6] : [2.8, 1.5]; if (t < STEPS[i][0] + .5) return [];
      const all = [
        [['brush', [-.08, -.96], UP.brush, phone ? [-.6, 0] : [-.75, .05]]], phone ? [] : [['back', [-.7, 1.62], -.3, [-3.7, 1.75]]], [['field', [-1.84, 1], UP.coil + .09, phone ? [-1.6, 2.6] : [-3.7, 1.25]], ...(phone ? [] : [['push', arrow, UP.push, side]])],
        [['push', arrow, UP.push, side]], [['gap', [0, -.54], .5, phone ? [.3, -.65] : [.55, -.8]]], [['commutator', turned([-.06, .55], by), UP.ring, phone ? [-.39, -1.51] : [-2.7, -.4]]], [],
      ][i];
      return all.filter(([, p]) => p).map(([part, p, h, to]) => ({ part, at: place(L, p, h), to, free: true }));
    },
  };
}
