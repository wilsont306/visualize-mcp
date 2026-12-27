// The parts of machines: gear, wheel, pulley, bolt and spring.
import { fewer, facing, fit, loft, merged, plate, rounded, thread, turned, wire } from './shapes.js';
import { HAIR, back, front, printed } from './plain.js';

const { PI, acos, ceil, cos, floor, hypot, max, min, round, sin, tan } = Math;
const TAU = 2 * PI;

// ---------- the gear ----------

// The size is the circle round the tips of the teeth. A tooth is one module high over the pitch circle, where two gears
// roll on each other, and one and a quarter under it. So the pitch circle is n / (n + 2) of the size.
export const pitchRadius = (size, n) => ((size / 2) * n) / (n + 2);
const LEAN = (20 * PI) / 180; // how far a tooth's flank leans
const PLAY = 0.05; // how much thinner a tooth is than its gap, in modules, so that meshing teeth don't rub

// Half of a tooth's angle at a radius, in a gear of module 1: cut as machines cut it, by a straight rack that rolls round
// the gear. It gives the true (involute) flank, and hollows out the foot where few teeth need it.
export function halfTooth(radius, n) {
  const pitch = n / 2;
  const half = (y) => PI / 4 - PLAY / 2 - y * tan(LEAN); // half of the rack's gap, y over the pitch line
  const widest = acos(min(1, (pitch - 1.25) / radius));
  let least = Infinity;
  for (let i = 0; i <= 120; i++) {
    const turn = -widest + (2 * widest * i) / 120;
    const gap = half(radius * cos(turn) - pitch);
    least = min(least, turn - (radius * sin(turn) - gap) / pitch);
  }
  return max(least, 0.004);
}

// The outline of a gear whose module is 1, anticlockwise from its first tooth, which points to +x: [radius, angle], as many
// points on every tooth. inset draws it in by that much, for the bevel.
function teeth(n, flank) {
  const [foot, tip] = [n / 2 - 1.25, n / 2 + 1];
  const side = Array.from({ length: flank + 1 }, (_, i) => {
    const r = foot + (tip - foot) * (i / flank);
    return [r, halfTooth(r, n)];
  });
  const one = [...side.map(([r, a]) => [r, -a]), ...[...side].reverse()];
  return Array.from({ length: n }, (_, k) => one.map(([r, a]) => [r, a + (k * TAU) / n])).flat();
}

// A flat outline drawn in by d on every side.
function drawnIn(points, d) {
  const n = points.length;
  return points.map(([x, y], i) => {
    const [a, b] = [points[(i + n - 1) % n], points[(i + 1) % n]];
    const [ax, ay, bx, by] = [x - a[0], y - a[1], b[0] - x, b[1] - y];
    const [la, lb] = [hypot(ax, ay) || 1, hypot(bx, by) || 1];
    const [nx, ny] = [-ay / la - by / lb, ax / la + bx / lb]; // to the left of the way: inward
    const l = hypot(nx, ny) || 1;
    const sharp = max(0.5, l / 2);
    return [x + (nx / l) * (d / sharp), y + (ny / l) * (d / sharp)];
  });
}

export function gear(p, kit) {
  const [x, y, z] = p.size;
  const n = max(6, min(80, round(p.n ?? 16)));
  const m = 1 / (n + 2); // the module, in a gear whose tips lie on a circle 1 wide
  const deep = z / min(x, y); // all in shares of the width
  const foot = 0.5 - 2.25 * m;
  const flank = fewer(max(2, min(9, round(110 / n))), 1);
  const thick = 0.84 * deep; // the teeth; the hub stands out a little on both sides
  const outer = teeth(n, flank).map(([r, a]) => [r * m * cos(a), r * m * sin(a)]);
  const bevel = min(0.14 * m, 0.12 * thick);
  const inner = drawnIn(outer, bevel);
  const bore = max(0.2 * foot, 0.035);
  const hub = min(max(1.9 * bore, 0.3 * foot), 0.72 * foot);
  const rim = foot - max(1.7 * m, 0.13 * foot); // the inside of the rim the teeth stand on
  const flat = (points, h) => points.map(([a, b]) => [a, b, h]);
  const web = rim - hub > 0.16 * foot;
  const within = (r, h) => outer.map(([a, b]) => {
    const l = hypot(a, b);
    return [(a / l) * r, (b / l) * r, h];
  });
  const h = thick / 2;
  const inside = web ? rim : (bore + hub) / 2;
  const e = min(0.25 * bevel + 0.004, 0.2 * thick);
  // the inside of the rim, its edges taken off unless the teeth are so many that nobody would see it
  const edge = (side) => (n > fewer(40, 0) ? [within(inside, side * h)] : [within(inside + e, side * h), within(inside, side * (h - e))]);
  const pieces = [
    loft([flat(outer, h - bevel), flat(inner, h), ...edge(1), ...edge(-1).reverse(), flat(inner, -h), flat(outer, bevel - h)], { ring: true }),
    facing(turned(rounded([[bore, -deep / 2], [hub, -deep / 2, 0.12 * hub], [hub, deep / 2, 0.12 * hub], [bore, deep / 2]], { closed: true, steps: 2 }), { segs: 40, ring: true })),
  ];
  if (web) {
    // the web between hub and rim, with round holes in it where there is room and no letters
    const mid = (hub + rim) / 2;
    const r = 0.3 * (rim - hub);
    const count = r > 0.05 && !p.print ? min(8, max(3, floor((TAU * mid) / (3.1 * r)))) : 0;
    const holes = Array.from({ length: count }, (_, i) => {
      const a = ((i + 0.5) * TAU) / count;
      return [mid * cos(a), mid * sin(a), r];
    });
    pieces.push(plate(hub - 0.02, rim + 0.4 * (foot - rim), 0.4 * deep, holes, { segs: 32 }));
  }
  const tone = p.tone ?? 'brass';
  const big = min(x, y);
  const g = new THREE.Group();
  g.add(kit.solid(merged(pieces).scale(x, y, big), kit.paint(tone, { rough: 0.42, coat: 0.25 }), { crease: 0.45 }));
  // a lining in the bore, of another metal
  const lining = facing(turned(rounded([[0.68 * bore, -deep * 0.5], [bore * 1.01, -deep * 0.5], [bore * 1.01, deep * 0.5], [0.68 * bore, deep * 0.5]], { closed: true }), { segs: 32, ring: true })).scale(x, y, big);
  g.add(kit.solid(lining, kit.paint(tone === 'metal' ? 'brass' : 'metal'), { line: 'fine', crease: 0.5 }));
  if (p.print) {
    const r = web ? (rim + foot) / 2 : (hub + foot) / 2;
    const room = foot - (web ? hub : hub);
    const at = web && room > 0 ? (hub + rim) / 2 : r;
    const face = web ? 0.2 * deep : h;
    g.add(printed(kit, p.print, { high: 0.62 * room * big, wide: 0.8 * at * big, color: kit.inkOn(tone), spots: [front(z * (face / deep + HAIR), 0, at * y), back(z * (face / deep + HAIR), 0, at * y)] }));
  }
  return g;
}

// ---------- the wheel ----------

export function wheel(p, kit) {
  const [x, y, z] = p.size;
  const big = min(x, y);
  const deep = z / big;
  const n = max(3, min(36, round(p.n ?? 8)));
  const tyre = min(0.085, 0.7 * deep + 0.02); // from the ground to the rim
  const inner = 0.5 - tyre;
  const w = deep / 2;
  const lip = 0.035;
  // the tyre: rounded, with two grooves all the way round
  const groove = 0.012;
  const tread = [[inner, -0.8 * w], [inner + 0.35 * tyre, -w, 0.2 * tyre], [0.5 - 0.3 * tyre, -w, 0.2 * tyre], [0.5, -0.62 * w, 0.2 * tyre], [0.5, -0.36 * w], [0.5 - groove, -0.3 * w], [0.5 - groove, -0.2 * w], [0.5, -0.14 * w]];
  const outline = rounded([...tread, ...tread.map(([r, h, q]) => [r, -h, q]).reverse()], { closed: true, steps: 2 });
  const rubber = facing(turned(outline, { segs: 72, ring: true })).scale(x, y, big);
  // the rim, the spokes and the hub
  const hub = 0.085;
  const spoke = max(0.012, min(0.03, (1.1 * hub) / n + 0.012));
  const pieces = [
    facing(turned(rounded([[inner - lip, -0.62 * w], [inner - 0.3 * lip, -0.86 * w, 0.01], [inner + 0.2 * tyre, -0.86 * w], [inner + 0.2 * tyre, 0.86 * w], [inner - 0.3 * lip, 0.86 * w, 0.01], [inner - lip, 0.62 * w]], { closed: true, steps: 2 }), { segs: 60, ring: true })),
  ];
  if (!p.print) pieces.push(facing(turned(rounded([[0.36 * hub, -w], [hub, -w, 0.12 * hub], [hub, w, 0.12 * hub], [0.36 * hub, w]], { closed: true }), { segs: 40, ring: true })));
  const thickness = min(spoke, 0.5 * w);
  for (let i = 0; i < n; i++) {
    const a = PI / 2 + (i * TAU) / n;
    const at = (r) => [r * cos(a), r * sin(a), 0];
    pieces.push(wire([at(0.9 * hub), at(inner - 0.6 * lip)], thickness, { sides: n > 24 ? 5 : n > 16 ? 8 : 10 }));
  }
  const g = new THREE.Group();
  const tone = p.tone ?? 'accent';
  g.add(kit.solid(rubber, kit.paint('ink', { rough: 0.85, coat: 0 }), { crease: 0.55 }));
  g.add(kit.solid(merged(pieces).scale(x, y, big), kit.paint(tone, { rough: 0.4, coat: 0.4 }), { crease: 0.6, line: 'fine' }));
  if (p.print) {
    // a small round shield in the place of the hub carries the letters
    const r = 0.19;
    g.add(kit.solid(facing(turned(rounded([[0, -w], [r, -w, 0.02], [r, w, 0.02], [0, w]]), { segs: 48 })).scale(x, y, big), kit.paint('paper'), { line: 'fine', crease: 0.6 }));
    g.add(printed(kit, p.print, { high: 0.24 * big, wide: 0.3 * big, color: 'dark', spots: [front(z / 2 + HAIR * big), back(z / 2 + HAIR * big)] }));
  }
  return g;
}

// ---------- the pulley ----------

// The rope lies in the groove: its bottom is 0.78 of the size.
export const GROOVE = 0.78;

export function pulley(p, kit) {
  const [x, y, z] = p.size;
  const big = min(x, y);
  const w = z / big / 2;
  const low = GROOVE / 2;
  const inner = 0.31;
  const hub = 0.12;
  const bore = 0.055;
  // the groove, round at its bottom
  const groove = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8 - 0.5) * PI;
    return [low + 0.075 * (1 - cos(a)), 0.55 * w * sin(a)];
  });
  const edge = min(0.012, 0.2 * w);
  const pieces = [
    facing(turned(rounded([[inner, -0.8 * w, 0.01], [inner + 0.02, -w, 0.01], [0.5, -w, edge], [0.5, -0.72 * w, edge], ...groove, [0.5, 0.72 * w, edge], [0.5, w, edge], [inner + 0.02, w, 0.01], [inner, 0.8 * w, 0.01]], { closed: true, steps: 2 }), { segs: 72, ring: true })),
    plate(hub - 0.01, inner + 0.03, 0.8 * w, Array.from({ length: 5 }, (_, i) => [0.215 * cos(PI / 2 + (i * TAU) / 5), 0.215 * sin(PI / 2 + (i * TAU) / 5), 0.058]), { segs: 36 }),
    facing(turned(rounded([[bore, -w], [hub, -w, 0.012], [hub, w, 0.012], [bore, w]], { closed: true }), { segs: 40, ring: true })),
  ];
  const tone = p.tone ?? 'blue';
  const lining = facing(turned([[0.65 * bore, -w], [1.01 * bore, -w], [1.01 * bore, w], [0.65 * bore, w]], { segs: 32, ring: true })).scale(x, y, big);
  const g = new THREE.Group();
  g.add(kit.solid(merged(pieces).scale(x, y, big), kit.paint(tone, { rough: 0.42, coat: 0.35 }), { crease: 0.5 }));
  g.add(kit.solid(lining, kit.paint(tone === 'metal' ? 'brass' : 'metal'), { line: 'fine', crease: 0.5 }));
  return g;
}

// ---------- the bolt ----------

export function bolt(p, kit) {
  const [x, y, z] = p.size;
  const d = min(x, z);
  const tall = min(0.42 * d, 0.34 * y); // the head
  const washer = 0.2 * tall;
  const shank = 0.275 * d; // half as thick as the head is wide
  const top = y / 2;
  const under = top - tall;
  // the hexagon, its top edge taken off all round, which gives the curved line on each side
  const wide = 0.455 * d;
  const at = (a) => (wide * cos(PI / 6)) / cos((((a % (PI / 3)) + PI / 3) % (PI / 3)) - PI / 6);
  const row = (f) => Array.from({ length: 72 }, (_, i) => f((i / 72) * TAU));
  const flat = 0.86 * wide;
  const hexagon = loft([
    row((a) => [at(a) * cos(a), under + 0.5 * washer, at(a) * sin(a)]),
    row((a) => [at(a) * cos(a), top - (at(a) - flat) * 0.62, at(a) * sin(a)]),
    row((a) => [flat * cos(a), top, flat * sin(a)]),
  ]);
  const flange = turned(rounded([[0, under], [d / 2, under, 0.3 * washer], [d / 2, under + washer, 0.4 * washer], [0.8 * wide, under + 1.15 * washer], [0, under + 1.15 * washer]]), { segs: 64 });
  // a plain neck under the head, then the thread
  const long = y - tall;
  const neck = min(0.16 * long, 0.4 * d);
  const pitch = max(0.125 * d, long / 45);
  const screw = thread({ low: -y / 2, high: under - neck, root: shank - 0.6 * pitch, crest: shank, tip: shank - 0.7 * pitch, pitch, segs: 32 });
  const collar = turned([[0, under - neck - 0.001 * d], [shank, under - neck], [shank, under + 0.3 * washer], [0, under + 0.3 * washer]], { segs: 32 });
  const solids = fit([merged(hexagon, flange, screw, collar)], p.size);
  const g = new THREE.Group();
  g.add(kit.solid(solids[0], kit.paint(p.tone ?? 'metal', { rough: 0.36, coat: 0.1 }), { crease: 0.42 }));
  return g;
}

// ---------- the spring ----------

// A spring's line: n turns that climb, and at each end most of a turn that lies flat, so that it can stand. It is given for
// a length and its thickness, as points with how far each goes along when the spring is pulled longer (0 its foot, 1 its top).
export function springLine(rx, rz, long, thick, n) {
  const flat = 0.8;
  const total = n + 2 * flat;
  const per = fewer(max(14, min(32, floor(560 / total))), 8);
  const count = ceil(total * per);
  return Array.from({ length: count + 1 }, (_, i) => {
    const u = (i / count) * total;
    const a = u * TAU;
    const share = min(1, max(0, (u - flat) / n));
    const base = min(u, flat) / flat + max(0, u - flat - n) / flat; // the flat turns climb by a little less than the wire
    const y = -long / 2 + thick / 2 + share * (long - thick * (1 + 2 * 0.5)) + 0.5 * thick * base;
    return { at: [rx * sin(a), y, rz * cos(a)], share };
  });
}

export function spring(p, kit) {
  const [x, y, z] = p.size;
  const n = max(2, min(40, round(p.n ?? 7)));
  const wide = min(x, z);
  const thick = min(0.13 * wide, (0.55 * y) / (n + 2));
  const line = springLine((x - thick) / 2, (z - thick) / 2, y, thick, n);
  const sides = max(5, min(10, floor(3900 / line.length)));
  const g = new THREE.Group();
  g.add(kit.solid(fit([wire(line.map((q) => q.at), thick / 2, { sides })], p.size)[0], kit.paint(p.tone ?? 'metal', { rough: 0.3 }), { line: 'fine', crease: 1.4 }));
  return g;
}
