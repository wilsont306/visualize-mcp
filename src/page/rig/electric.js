// The parts of electric things: coil, magnet, battery and bulb.
import { band, bar, fewer, fit, merged, rounded, roundRect, thread, turned, wire } from './shapes.js';
import { HAIR, arcOf, around, back, clearSolid, front, noShadow, printed, roundY, shine, wholeOrHidden } from './plain.js';

const { PI, abs, ceil, cos, floor, hypot, max, min, round, sin } = Math;
const TAU = 2 * PI;

// ---------- the coil ----------

// How a coil is wound: one layer of wire where its turns have room beside each other, up to four over each other in a flat
// one. The wire is as thick as the room lets it be, and no thicker than looks like wire.
function winding([x, y, z], n) {
  const wide = min(x, y);
  const enough = (z < 0.6 * wide ? 0.07 : 0.03) * wide; // a flat coil is wound thicker, to be seen as wire
  let best = null;
  for (let layers = 1; layers <= 4; layers++) {
    const per = ceil(n / layers);
    const slots = per + 1.5 + (layers > 1 ? 1 : 0); // half a turn more, and a place for the end that comes from inside
    const thick = min(z / slots, 0.085 * wide, (0.26 * wide) / layers);
    if (!best || (best.thick < enough && thick > best.thick * 1.25)) best = { layers, per, thick, extra: layers > 1 ? 1 : 0 };
  }
  return best;
}

// One turn as points round the middle, from the right side anticlockwise, each with its share of the turn: [x, y, share].
// fine: how many points a round turn has, or each corner of a square one.
function turnOf(square, hx, hy, corner, fine) {
  if (!square) return Array.from({ length: fine }, (_, i) => [hx * cos((i / fine) * TAU), hy * sin((i / fine) * TAU), i / fine]);
  const round = roundRect(2 * hx, 2 * hy, corner, fine);
  const all = [[hx, 0], ...round.slice(0, 2 * fine + 2), [-hx, 0], ...round.slice(2 * fine + 2)];
  const far = [0];
  all.forEach((p, i) => far.push(far[i] + hypot(all[(i + 1) % all.length][0] - p[0], all[(i + 1) % all.length][1] - p[1])));
  return all.map((p, i) => [...p, far[i] / far.at(-1)]);
}

// The coil's wire as one line, from its front end, up its right side, round and round anticlockwise as seen from the front,
// and down at its left side to its other end. Both ends come out at the bottom.
export function coilLine(p) {
  const [x, y, z] = p.size;
  const n = max(1, min(60, round(p.n ?? 10)));
  const square = p.kind === 'square';
  const { layers, per, thick, extra } = winding(p.size, n);
  const down = square ? min(0.07 * y, 2.2 * thick) : 0; // so far the ends stand out under a square coil
  const [hx, hy] = [(x - thick) / 2, (y - down - thick) / 2];
  const up = down / 2;
  const fine = square ? fewer(n > 45 ? 2 : n > 30 ? 3 : 5, 2) : fewer(max(16, min(44, floor((n > 25 ? 960 : 760) / n))), 8);
  const slots = z - thick;
  const back0 = layers % 2 ? extra : 0; // the free place is on the side where the last layer ends
  const front0 = layers % 2 ? 0 : extra;
  const [zFront, zBack] = [slots / 2 - front0 * thick, -slots / 2 + back0 * thick];
  const total = n + 0.5;
  const share = total / layers;
  const points = [];
  const put = (px, py, pz) => points.push([px, py + up, pz]);
  const at = (u) => {
    // which layer a moment of the winding is in, and how deep
    const layer = min(layers - 1, floor(u / share + 1e-9));
    const v = (u - layer * share) / share;
    const s = layer % 2 ? 1 - v : v;
    let deep = zFront + (zBack - zFront) * s;
    const inward = layer ? min(1, (u - layer * share) / 0.25) - 1 : 0; // it steps in over a quarter of a turn
    if (extra) {
      const last = max(0, (u - total + 0.3) / 0.3);
      deep += (layers % 2 ? -1 : 1) * thick * min(1, last);
    }
    return { deep, in: (layer + inward) * thick * 0.98 };
  };
  put(hx, -hy - down, zFront);
  if (!square) put(hx, -hy * 0.5, zFront);
  for (let turn = 0; turn <= n; turn++) {
    const shape = (inset) => turnOf(square, hx - inset, hy - inset, max(thick, 0.16 * min(hx, hy) * 2 - inset), fine);
    const outer = shape(0);
    outer.forEach(([, , s], i) => {
      if (turn === n && s > 0.5 + 1e-6) return;
      const here = at(turn + s);
      const [px, py] = here.in ? shape(here.in)[i] : outer[i];
      put(px, py, here.deep);
    });
  }
  const [left, , end] = points.at(-1);
  put(left, -hy * 0.5, end);
  put(left, -hy - down, end);
  return { points, thick };
}

export function coil(p, kit) {
  const { points, thick } = coilLine(p);
  const sides = max(4, min(10, floor(3950 / points.length)));
  const g = new THREE.Group();
  g.add(kit.solid(fit([wire(points, thick / 2, { sides })], p.size)[0], kit.paint(p.tone ?? 'copper', { metal: 0.62, rough: 0.32 }), { line: 'fine', crease: 1.4 }));
  return g;
}

// ---------- the magnet ----------

const POLES = { N: 'north', S: 'south' };

export function magnet(p, kit) {
  const one = POLES[p.kind] ? p.kind : null;
  return arcOf(p) ? bentMagnet(p, kit, one) : barMagnet(p, kit, one);
}

const enamel = (kit, pole) => kit.paint(POLES[pole], { rough: 0.42, coat: 0.5 });

function barMagnet(p, kit, one) {
  const [x, y, z] = p.size;
  const wide = one ? x : x / 2;
  const r = min(0.09 * min(x, y, z) + 0.02 * min(wide, y), 0.2 * min(x, y, z), 0.3 * wide);
  const g = new THREE.Group();
  for (const [pole, side] of one ? [[one, 0]] : [['N', -1], ['S', 1]]) {
    const solid = bar(wide, y, z, r, { left: side < 1, right: side > -1 }).translate((side * wide) / 2, 0, 0);
    g.add(kit.solid(solid, enamel(kit, pole), { crease: 0.7 }));
    // its letter on each side that is wide enough for it
    const mid = (side * wide) / 2;
    const [fy, fz] = [y / 2 + HAIR * y, z / 2 + HAIR * z];
    const letter = (tall, spots) => g.add(printed(kit, pole, { high: 0.78 * min(tall, wide), color: 'pale', spots }));
    if (y > 0.12 * min(wide, z)) letter(y, [front(fz, mid), back(fz, mid)]);
    if (z > 0.12 * min(wide, y)) letter(z, [(u, v) => [mid + u, fy, -v], (u, v) => [mid + u, -fy, v]]);
  }
  return g;
}

// A magnet bent round the middle of its box, like a horseshoe or a shoe of a motor.
function bentMagnet(p, kit, one) {
  const [x, y, z] = p.size;
  const big = min(x, y);
  const hole = p.hole ?? 0.6;
  const { from, to } = arcOf(p);
  const mid = (from + to) / 2;
  const deep = z / big;
  const wide = (1 - hole) / 2;
  const r = (1 + hole) / 4;
  const across = cos((from + mid) / 2) - cos((mid + to) / 2); // below 0 where the first half lies further to -x
  const halves = one ? [[one, from, to]] : across > 1e-6 ? [['S', from, mid], ['N', mid, to]] : [['N', from, mid], ['S', mid, to]];
  const g = new THREE.Group();
  for (const [pole, a, b] of halves) {
    const solid = band(hole / 2, 0.5, deep, min(0.12 * wide, 0.14 * deep), { from: a, to: b, first: a === from, last: b === to, segs: 96 }).scale(x, y, big);
    g.add(kit.solid(solid, enamel(kit, pole), { crease: 0.6 }));
    // the letter stands near the pole's end in a whole horseshoe, and in the middle of one that is a single pole
    const at = one ? mid : pole === halves[0][0] ? a + min((b - a) / 2, (0.62 * wide) / r) : b - min((b - a) / 2, (0.62 * wide) / r);
    const spot = [r * cos(at) * x, r * sin(at) * y];
    const high = min(0.72 * wide, 0.9 * (b - a) * r) * big;
    const spots = [front(z / 2 + HAIR * z, ...spot), back(z / 2 + HAIR * z, ...spot)];
    if (z > 0.8 * high) {
      // and on its round outside: upright for who looks at it from the side, and as on a table for who looks from above
      const beside = abs(cos(at)) > abs(sin(at));
      const way = Math.sign(beside ? cos(at) : -sin(at));
      const onto = (along, deepIn) => {
        const a = at + (way * along) / (0.5 * big);
        return [0.5 * (1 + HAIR) * x * cos(a), 0.5 * (1 + HAIR) * y * sin(a), way * deepIn];
      };
      // not where it would be cut by the edge of what one sees as the model opens
      const half = high / 2 / (0.5 * big);
      const ways = [at - half, at, at + half].map((a) => [cos(a) / x, sin(a) / y, 0]);
      if (wholeOrHidden(kit, ways)) spots.push(beside ? (u, v) => onto(v, -u) : (u, v) => onto(u, v));
    }
    g.add(printed(kit, pole, { high, color: 'pale', fine: 2, spots }));
  }
  return g;
}

// ---------- the battery ----------

export function battery(p, kit) {
  const [x, y, z] = p.size;
  const d = min(x, z);
  const cap = min(0.07 * y, 0.17 * d); // the knob on the plus end
  const base = min(0.02 * y, 0.05 * d);
  const e = min(0.055 * d, 0.05 * y);
  const [low, high] = [-y / 2 + base, y / 2 - cap];
  const long = high - low;
  const split = high - 0.3 * long;
  const r = d / 2;
  const line = 0.018 * long; // the pale ring between the two colours
  const cell = turned(rounded([[0, low], [r, low, e], [r, split - line], [0, split - line]]), { segs: 56 });
  const plus = turned(rounded([[0, split], [r, split], [r, high, e], [0.62 * r, high], [0, high]]), { segs: 56 });
  const steel = merged(
    turned(rounded([[0, high - e], [0.34 * r, high - e], [0.34 * r, y / 2, 0.25 * cap], [0, y / 2]]), { segs: 40 }),
    turned([[0, split - 1.5 * line], [0.985 * r, split - 1.5 * line], [0.985 * r, split + 0.5 * line], [0, split + 0.5 * line]], { segs: 56 }),
    turned(rounded([[0, -y / 2], [0.7 * r, -y / 2, 0.4 * base], [0.7 * r, low + e], [0, low + e]]), { segs: 40 }),
  );
  fit([cell, plus, steel], p.size);
  const g = new THREE.Group();
  g.add(kit.solid(cell, kit.paint(p.tone ?? 'cell', { rough: 0.35, coat: 0.6 }), { crease: 0.6 }));
  g.add(kit.solid(plus, kit.paint('cellPlus', { metal: 0.62, rough: 0.34, coat: 0 }), { crease: 0.6 }));
  g.add(kit.solid(steel, kit.paint('metal', { metal: 0.62, rough: 0.34 }), { line: 'fine', crease: 0.6 }));
  // plus and minus on three sides, so that one of each shows from wherever one looks
  const signs = (at, { turns } = around(kit, x, z, 1)) => turns.map((turn) => roundY((x / 2) * (1 + HAIR), (z / 2) * (1 + HAIR), at, turn));
  const tall = min(0.27 * long, 0.62 * d);
  if (y < 0.7 * d) {
    // a flat cell has no room at its side: plus on its knob, minus under it
    const flat = { high: 0.36 * d, color: 'dark' };
    g.add(printed(kit, '+', { ...flat, spots: [(u, v) => [u, (y / 2) * (1 + HAIR), -v]] }));
    g.add(printed(kit, '–', { ...flat, spots: [(u, v) => [u, (-y / 2) * (1 + HAIR), v]] }));
    return g;
  }
  g.add(printed(kit, '+', { high: 1.25 * tall, color: 'dark', fine: 2, spots: signs((split + high) / 2 - 0.01 * long) }));
  g.add(printed(kit, '–', { high: 1.25 * tall, color: 'pale', fine: 2, spots: signs(low + 0.15 * long) }));
  if (p.print) {
    const room = around(kit, x, z, p.print.length);
    g.add(printed(kit, p.print, { high: min(0.34 * long, 0.7 * d), wide: (room.wide * (x + z)) / 4, color: 'pale', fine: 2, spots: signs(low + 0.44 * long, room) }));
  }
  return g;
}

// ---------- the bulb ----------

export function bulb(p, kit) {
  const [x, y, z] = p.size;
  const d = min(x, z);
  const lit = p.tone === 'yellow';
  const foot = -y / 2;
  const screw = min(0.27 * y, 0.5 * d); // from the bottom contact to the glass
  const neck = 0.215 * d;
  const tip = 0.22 * screw;
  const from = foot + screw;
  const tall = min(0.5 * d, 0.36 * y); // half the height of the glass ball
  const mid = y / 2 - tall;
  // the glass: a neck that swells into a ball
  const start = -0.62;
  const [rx, ry] = [0.5 * d * cos(start), mid + tall * sin(start)];
  const throat = Array.from({ length: 8 }, (_, i) => {
    const u = i / 8;
    const s = u * u * (3 - 2 * u);
    return [neck * 0.95 + (rx - neck * 0.95) * (0.25 * u * u + 0.75 * s * u), from - 0.06 * screw + (ry - from + 0.06 * screw) * u];
  });
  const round = Array.from({ length: 19 }, (_, i) => {
    const a = start + (PI / 2 - start) * (i / 18);
    return [i === 18 ? 0 : 0.5 * d * cos(a), mid + tall * sin(a)];
  });
  const glass = turned([[0, from - 0.06 * screw], ...throat, ...round], { segs: 56 });
  // the screw cap of brass, on a dark foot with its contact
  const pitch = (screw - tip) / 4.2;
  const brass = merged(
    thread({ low: foot + tip, high: from - 0.1 * screw, root: 0.86 * neck, crest: neck, tip: 0.8 * neck, pitch, segs: 32, soft: true }),
    turned(rounded([[0, from - 0.12 * screw], [neck, from - 0.12 * screw], [1.04 * neck, from + 0.02 * screw, 0.02 * d], [0, from + 0.02 * screw]]), { segs: 40 }),
    turned(rounded([[0, foot], [0.34 * neck, foot, 0.08 * neck], [0.34 * neck, foot + 0.6 * tip], [0, foot + 0.6 * tip]]), { segs: 24 }),
  );
  const dark = turned(rounded([[0, foot + 0.35 * tip], [0.4 * neck, foot + 0.35 * tip], [0.8 * neck, foot + 1.05 * tip], [0, foot + 1.05 * tip]]), { segs: 32 });
  // inside: a glass stem, two holders, and between them the filament, a small coil of its own
  const stem = from + 0.35 * (mid - from);
  const wide = 0.17 * d;
  const at = mid + 0.12 * tall;
  const w = 0.011 * d;
  const holders = [-1, 1].map((s) => wire([[s * 0.05 * d, from, 0], [s * 0.05 * d, stem, 0], [s * 0.09 * d, stem + 0.3 * (at - stem), 0], [s * wide, at, 0]], w, { sides: 6 }));
  const fine = fewer(120, 60);
  const curl = Array.from({ length: fine + 1 }, (_, i) => {
    const u = i / fine;
    const a = u * 7 * TAU;
    const r = 0.036 * d * min(1, 12 * u, 12 * (1 - u));
    return [(2 * u - 1) * wide, at + 0.07 * d * sin(u * PI) + r * sin(a), r * cos(a)];
  });
  const filament = wire(curl, lit ? 0.0125 * d : 0.0095 * d, { sides: 6 });
  const post = turned(rounded([[0, from - 0.05 * screw], [0.085 * d, from - 0.05 * screw], [0.045 * d, stem, 0.02 * d], [0, stem]]), { segs: 20 });
  const wires = lit ? [merged(holders), filament] : [merged(filament, holders)];
  fit([glass, brass, dark, post, ...wires], p.size);
  const g = new THREE.Group();
  g.add(kit.solid(dark, kit.paint('ink', { rough: 0.5 }), { line: null, crease: 0.8 }));
  g.add(noShadow(kit.solid(wires[0], kit.paint('copper', { metal: 0, rough: 0.5 }), { line: null, crease: 1.4 })));
  if (lit) g.add(noShadow(kit.solid(filament, kit.paint('move', { rough: 0.4 }), { line: 'fine', crease: 1.4 })));
  g.add(noShadow(kit.solid(post, kit.paint('paper', { rough: 0.3 }), { line: 'fine', crease: 0.7 })));
  g.add(kit.solid(brass, kit.paint('brass', { metal: 0.62, rough: 0.32 }), { crease: 0.7 }));
  g.add(clearSolid(kit, glass, kit.paint(lit ? 'yellow' : 'glass', { rough: 0.08, coat: 1, clear: lit ? 0.45 : 0.32 }), { crease: 0.7 }));
  // where a window shines in the glass
  g.add(shine((u, v) => {
    const a = 0.12 + 0.62 * v;
    const b = -0.62 + 0.13 * u;
    const r = 0.47 * d * cos(a);
    return [r * sin(b) * (x / d), mid + 0.94 * tall * sin(a), r * cos(b) * (z / d)];
  }));
  return g;
}
