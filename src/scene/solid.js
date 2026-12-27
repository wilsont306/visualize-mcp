// From outlines to solids. The page is the plane z = 0, and the flat drawing IS the cut face: round parts are spun about their
// line, straight ones go back from it. So page and 3D can't disagree: with no depth at all, the solid is the drawing.
import { bag, bagAt, bends, bounds, chord, deepest, inside, mix, outOf, ringAt } from './shape.js';
import { inked, isIn, present } from './model.js';
import { order } from './raster.js';

const HALF = Math.PI;
const steps = (end, n) => Array.from({ length: n + 1 }, (_, i) => (end * i) / n);
const round = (way) => way === 'stand' || way === 'lie';
const NEAR = 1e-3; // just inside or just outside a wall
const PAST = 0.012; // so far the walls of two spaces go past each other where they meet: ending on the same line they would leave cracks
const SOFT = 0.03; // and those of bags, whose walls are less exact

/** Each side of an outline with the way its ends face: soft where the outline bends a little, sharp at a corner. */
export function sides(l) {
  const e = l
    .map((a, i) => {
      const b = l[(i + 1) % l.length];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { a, b, d, n: [(b[1] - a[1]) / (d || 1), (a[0] - b[0]) / (d || 1)] };
    })
    .filter((s) => s.d > 1e-6);
  const softly = (m, n) => {
    if (m[0] * n[0] + m[1] * n[1] < 0.8) return n;
    const d = Math.hypot(m[0] + n[0], m[1] + n[1]);
    return [(m[0] + n[0]) / d, (m[1] + n[1]) / d];
  };
  return e.map((s, i) => ({ ...s, na: softly(e.at(i - 1).n, s.n), nb: softly(e[(i + 1) % e.length].n, s.n) }));
}
/** Where a line from a to b meets outlines, from 0 to 1, with both ends. */
function cuts(a, b, loops) {
  const [ax, ay] = a;
  const dx = b[0] - ax;
  const dy = b[1] - ay;
  const [x0, x1] = [Math.min(ax, b[0]) - 1e-6, Math.max(ax, b[0]) + 1e-6];
  const [y0, y1] = [Math.min(ay, b[1]) - 1e-6, Math.max(ay, b[1]) + 1e-6];
  const len = dx * dx + dy * dy;
  const ts = [0, 1];
  for (const l of loops)
    for (let i = 0; i < l.length; i++) {
      const p = l[i];
      const q = l[(i + 1) % l.length];
      if (Math.max(p[0], q[0]) < x0 || Math.min(p[0], q[0]) > x1 || Math.max(p[1], q[1]) < y0 || Math.min(p[1], q[1]) > y1) continue;
      for (const v of [p, q]) if (Math.abs((v[0] - ax) * dy - (v[1] - ay) * dx) < 1e-6 * Math.sqrt(len)) ts.push(((v[0] - ax) * dx + (v[1] - ay) * dy) / len);
      const d = dx * (q[1] - p[1]) - dy * (q[0] - p[0]);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((p[0] - ax) * dy - (p[1] - ay) * dx) / d;
      if (u >= -1e-9 && u <= 1 + 1e-9) ts.push(((p[0] - ax) * (q[1] - p[1]) - (p[1] - ay) * (q[0] - p[0])) / d);
    }
  return inOrder(ts);
}
const inOrder = (ts) => ts.filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b).filter((t, i, all) => !i || t - all[i - 1] > 1e-6);
const BANDS = 24;
const bands = new WeakMap(); // of an outline with many corners which sides there are at which height: asked for many thousand times
function banded(l) {
  const low = Math.min(...l.map((p) => p[1]));
  const high = Math.max(...l.map((p) => p[1]));
  const of = (y) => Math.max(0, Math.min(BANDS - 1, Math.floor(((y - low) / (high - low || 1)) * BANDS)));
  const rows = Array.from({ length: BANDS }, () => []);
  l.forEach((p, i) => {
    const q = l.at(i - 1);
    if (p[1] === q[1]) return;
    for (let r = of(Math.min(p[1], q[1])); r <= of(Math.max(p[1], q[1])); r++) rows[r].push(p[0], p[1], q[0], q[1]);
  });
  return { of, rows };
}
/** The same as inside(). */
function holds(l, x, y) {
  if (l.length < 2 * BANDS) return inside(l, x, y);
  if (!bands.has(l)) bands.set(l, banded(l));
  const { of, rows } = bands.get(l);
  const row = rows[of(y)];
  let c = false;
  for (let i = 0; i < row.length; i += 4) if (row[i + 1] > y !== row[i + 3] > y && x < ((row[i + 2] - row[i]) * (y - row[i + 1])) / (row[i + 3] - row[i + 1]) + row[i]) c = !c;
  return c;
}
const within = (g, x, y) => x >= g.b[0] && x <= g.b[2] && y >= g.b[1] && y <= g.b[3] && g.loops.some((l) => holds(l, x, y));
/** The spaces in a part. */
export const spacesIn = (pieces, g) => pieces.filter((q) => q.empty && !q.hidden && isIn(q, g));

const edges = new WeakMap(); // how the corners of a pipe lie is asked for again and again
const edgesOf = (run) => edges.get(run) ?? edges.set(run, bends(run)).get(run);
/** How far a place on the page is from the middle line of a pipe, measured across the stretch it lies beside. */
function off(run, x, y) {
  const side = edgesOf(run);
  const after = (i) => (x - run[i][0]) * side[i][1] >= (y - run[i][1]) * side[i][0];
  let least = Infinity;
  for (let i = 1; i < run.length; i++) {
    if (!after(i - 1) || after(i)) continue;
    const [dx, dy] = [run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]];
    least = Math.min(least, Math.abs((x - run[i][0]) * dy - (y - run[i][1]) * dx) / Math.hypot(dx, dy));
  }
  return least;
}
/** A liquid in a room that lies, in a bag or in a pipe isn't round with it: its surface is level. */
const level = (g) => g.shape === 'fill' && ['lie', 'all', 'pipe'].includes(g.home.way);
/** How far something round goes back from a place on the page. */
function roundAt(g, x, y) {
  if (g.way === 'pipe') return Math.sqrt(Math.max(0, (g.wide / 2) ** 2 - off(g.run, x, y) ** 2));
  if (g.way === 'all') return g.squash * bagAt(g.loops, x, y);
  const [u, v] = g.way === 'stand' ? [1, 0] : [0, 1]; // along its line, and across it
  const [along, across] = u ? [y, x] : [x, y];
  let r = 0; // how wide it is there
  for (const l of g.loops)
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [a, b] = [l[j], l[i]];
      if (a[u] > along !== b[u] > along) r = Math.max(r, Math.abs(a[v] + ((b[v] - a[v]) * (along - a[u])) / (b[u] - a[u]) - g.axis));
    }
  return chord(g.sides, r, across - g.axis, true);
}
/** How far such a liquid goes back: to the round wall of its room. */
const depthAt = ({ home }, x, y) => roundAt(home, x, y);
/** From how far behind the page to how far behind it something is at a place on it, where it shows. */
export function reachBack(g, x, y) {
  if (g.way === 'back') return [g.back, g.back + g.far];
  const half = g.way === 'coil' ? g.w / 2 : roundAt(g, x, y);
  let middle = g.back;
  if (g.run?.[0].length > 2) {
    // Of a pipe that goes back on its way: where the nearest place of its line is.
    let least = Infinity;
    for (let i = 1; i < g.run.length; i++) {
      const [a, b] = [g.run[i - 1], g.run[i]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const far = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (far < least) [least, middle] = [far, g.back + mix(a[2], b[2], t)];
    }
  }
  return [middle - (g.cut ? 0 : half), middle + half];
}
/** Whether a part goes through a place that lies so deep behind the page. One in a row behind begins further back. less: as if it were so much thinner. */
function reaches(q, x, y, deep, less = 0) {
  const own = deep - q.back;
  if (level(q)) return within(q, x, y) && Math.abs(own) < depthAt(q, x, y) - less;
  // Asked for many thousand times in a frame: first what tells most of them apart, and no Math.hypot, which is slow.
  if (q.way === 'stand') return y >= q.b[1] && y <= q.b[3] && within(q, q.axis + ringAt(q.sides, x - q.axis, own) + less, y);
  if (q.way === 'lie') return x >= q.b[0] && x <= q.b[2] && within(q, x, q.axis + ringAt(q.sides, y - q.axis, own) + less);
  if (q.way === 'all') return within(q, x, y) && (Math.abs(own) < 2 * NEAR || bagAt(q.loops, x, y) * q.squash - less > Math.abs(own));
  if (q.way === 'pipe') return Math.abs(own) < q.wide / 2 - less && x > q.b[0] - 0.1 && x < q.b[2] + 0.1 && y > q.b[1] - 0.1 && y < q.b[3] + 0.1 && Math.hypot(off(q.run, x, y), own) < q.wide / 2 - less;
  return q.way === 'back' && own + less < q.far && (!q.back || own > -2 * NEAR) && within(q, x, y);
}
/** Whether there is something of a part behind a place on the page: a straight one counts as if it had no end, for no wall is missing where a space is deeper than it. */
const behind = (g, x, y, deep) => (g.way === 'back' ? within(g, x, y) : reaches(g, x, y, deep));

/** Where on the way back something begins, is widest and ends; and where a round one meets the one behind it, for there a thin edge is left between them. */
function depths(q) {
  if (q.way === 'back') return [q.back, q.back + q.far];
  const r = q.way === 'pipe' ? q.wide / 2 : q.way === 'all' ? deepest(q.loops) * q.squash : q.way === 'lie' ? Math.max(q.b[3] - q.axis, q.axis - q.b[1]) : Math.max(q.b[2] - q.axis, q.axis - q.b[0]);
  const far = q.sides ? chord(q.sides, r, 0, true) : r;
  return [q.back - far, q.back, ...(q.behind && q.behind < 2 * r ? [q.back + q.behind / 2] : []), q.back + far];
}

/** The outline of a part so deep behind the page: a round one is narrower there than in the cut. */
function section(g, deep) {
  if (g.way === 'all' && deep > 0)
    return g.loops.map((l) => bag(l).map(({ p, n, r }) => {
      const in_ = r - Math.sqrt(Math.max(0, r * r - (deep / g.squash) ** 2));
      return [p[0] - n[0] * in_, p[1] - n[1] * in_];
    }));
  if (!round(g.way) || deep <= 0) return g.loops;
  const u = g.way === 'lie' ? 1 : 0;
  const nearer = (p) => {
    const r = p[u] - g.axis;
    const at = g.axis + Math.sign(r) * chord(g.sides, Math.abs(r), deep);
    return u ? [p[0], at] : [at, p[1]];
  };
  return g.loops.map((l) => l.flatMap((a, i) => steps(1, 12).slice(0, -1).map((k) => nearer([0, 1].map((c) => mix(a[c], l[(i + 1) % l.length][c], k))))));
}
/** Whether two parts can touch each other at all: their boxes do, within a hair, also on the way back. */
function meet(g, q) {
  const [a, b] = [depths(g), depths(q)];
  return [0, 1].every((i) => g.b[i] < q.b[i + 2] + 0.1 && q.b[i] < g.b[i + 2] + 0.1) && a[0] < b.at(-1) + 0.1 && b[0] < a.at(-1) + 0.1;
}
/** Where something in another row can open what is round about a line: how near to that line it comes and how far from it it goes, and between which angles. */
function ring(q, way, axis, back) {
  const u = way === 'lie' ? 1 : 0;
  const [from, to] = [q.b[u] - axis, q.b[u + 2] - axis];
  if (q.about === way) {
    const [x, z, r] = [(from + to) / 2, q.back - back, (to - from) / 2];
    const far = Math.hypot(x, z);
    const half = Math.asin(Math.min(1, r / far));
    const [, , edge] = depths(q).length > 3 ? depths(q) : [];
    const thin = edge ? [-1, 1].map((k) => [x + k * Math.sqrt(r * r - (q.behind / 2) ** 2), edge - back]) : [];
    return { far: [far - r, far + r, ...thin.map((p) => Math.hypot(...p))], turn: [...[-half, 0, half].map((k) => Math.atan2(z, x) + k), ...thin.map((p) => Math.atan2(p[1], p[0]))] };
  }
  const corners = depths(q).flatMap((d) => [from, to].map((x) => [x, d - back]));
  return { far: corners.map(([x, z]) => Math.hypot(x, z)), turn: corners.map(([x, z]) => Math.atan2(z, x)) };
}

export const WINDINGS = 6;
/** The wire of a spring. thick: half as much as it is; at(w): the middle of it, w windings from where it begins. */
export function wire(g) {
  const thick = Math.min(g.w * 0.07, g.h / 16);
  const r = g.w / 2 - thick;
  return { thick, at: (w) => [g.cx + r * Math.cos(w * 2 * HALF), g.b[1] + thick + ((g.h - 2 * thick) * w) / WINDINGS, r * Math.sin(w * 2 * HALF)] };
}

/** pieces: one moment of the model. turns(r): facets to a half circle. close: from near, with springs finer. Goes on part by part. Gives the walls (four corners each, with the way they face), the flat faces, and whose each is. */
export function* solids(pieces, turns, close) {
  let size = 512;
  let count = 0;
  let pos = new Float32Array(size * 12);
  let nor = new Float32Array(size * 12);
  let who = new Uint8Array(size);
  let paint = new Uint8Array(size);
  let id = 0; // whose the next wall is, and whose colour it has: a space's wall has the colour of the part it is in
  let tone = 0;
  let back = 0;
  let rise = 1;
  let turned = null; // of a copy in a circle: how it comes from the cut to its own place
  const faces = [];
  const twice = (a) => {
    const b = new a.constructor(a.length * 2);
    b.set(a);
    return b;
  };
  const put = (o, p, n) => {
    pos[o] = p[0];
    pos[o + 1] = p[1];
    pos[o + 2] = (p[2] - back) * rise;
    nor[o] = n[0];
    nor[o + 1] = n[1];
    nor[o + 2] = n[2];
    if (!turned) return;
    const { u, axis, cos, sin, out } = turned;
    const [a, z] = [p[u] - axis, p[2] - back];
    pos[o + u] = axis + a * cos + z * sin;
    pos[o + 2] = (z * cos - (a - out) * sin) * rise - out * sin - turned.back; // what comes or goes does so in its own place
    nor[o + u] = n[u] * cos + n[2] * sin;
    nor[o + 2] = n[2] * cos - n[u] * sin;
  };
  const quad = (a, b, c, d, na, nb, nc, nd) => {
    if (count === size) {
      size *= 2;
      [pos, nor, who, paint] = [pos, nor, who, paint].map(twice);
    }
    const o = count * 12;
    put(o, a, na);
    put(o + 3, b, nb);
    put(o + 6, c, nc);
    put(o + 9, d, nd);
    who[count] = id;
    paint[count++] = tone;
  };
  /** A flat face: a part's outline, only where it lies in `and`, less the outlines in `less`. page: it lies in the page itself. */
  const face = (z, g, and, less, page = false) => faces.push({ who: id, paint: tone, z, g, and, less, page });

  /** A piece of wall. f runs along the page, from 0 to 1, and k (one of ks) away from it, backwards. at(f, k) gives a place on
   *  it and the way it faces outwards, six numbers; inward: it is the wall of a space, seen from in there. open says where
   *  something goes through it: there the wall is left out, right up to the edge of the opening. ts: where that can change
   *  along the page. even: it is the same for every k, because it all turns about one line. rows: something of it lies in another row. */
  function wall(ts, ks, long, at, inward, open, { even = false, rows = false } = {}) {
    const last = ks.length - 1;
    // An opening is widest at the page, and a wall leaves what it is in where it is furthest from the page. In another row it can be anywhere.
    const some = even ? [ks[0]] : rows ? ks : [...new Set([0, last, last >> 1, last >> 2, (3 * last) >> 2])].map((i) => ks[i]);
    const sg = inward ? -1 : 1;
    const corner = (f, k) => {
      const p = at(f, k);
      return [[p[0], p[1], p[2]], [sg * p[3], sg * p[4], sg * p[5]]];
    };
    const sheet = (l) => {
      for (let i = 2; i < l.length; i += 2) {
        const four = [l[0], l[i - 1], l[i], l[Math.min(i + 1, l.length - 1)]];
        quad(...four.map((c) => c[0]), ...four.map((c) => c[1]));
      }
    };
    for (let i = 1; i < ts.length; i++) {
      const [t0, t1] = [ts[i - 1], ts[i]];
      // Where all turns about one line, it is the same from end to end. Elsewhere it can begin on the way: a shaft in a lying log comes out lower behind the page.
      const along = even ? [0.5] : [0.5, NEAR, 1 - NEAR];
      if (!open || !some.some((k) => along.some((f) => open(at(mix(t0, t1, f), k))))) {
        let [a, b] = [corner(t0, ks[0]), corner(t1, ks[0])];
        for (let j = 1; j < ks.length; j++) {
          const [c, d] = [corner(t0, ks[j]), corner(t1, ks[j])];
          quad(a[0], b[0], d[0], c[0], a[1], b[1], d[1], c[1]);
          [a, b] = [c, d];
        }
        continue;
      }
      if (even) continue;
      const parts = Math.max(1, Math.min(8, Math.ceil((t1 - t0) * long * turns(1))));
      const row = (f) => ({ f, gone: ks.map((k) => open(at(f, k))) });
      // The place between one that is open and one that isn't where the opening ends.
      const edge = (a, b) => {
        for (let q = 0; q < 8; q++) {
          const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (open(at(...m))) a = m;
          else b = m;
        }
        return corner(...b);
      };
      let here = row(mix(t0, t1, NEAR));
      for (let s = 1; s <= parts; s++) {
        const next = row(mix(t0, t1, s < parts ? (1 - Math.cos((HALF * s) / parts)) / 2 : 1 - NEAR)); // closer at both ends, where a round opening bends most
        for (let j = 1; j < ks.length; j++) {
          if (here.gone[j - 1] && here.gone[j] && next.gone[j - 1] && next.gone[j]) continue;
          const four = [[here, j - 1], [next, j - 1], [next, j], [here, j]].map(([r, o]) => ({ on: [r.f, ks[o]], gone: r.gone[o] }));
          const l = [];
          four.forEach((a, c) => {
            const b = four[(c + 1) % 4];
            if (!a.gone) l.push(corner(...a.on));
            if (a.gone !== b.gone) l.push(a.gone ? edge(a.on, b.on) : edge(b.on, a.on));
          });
          sheet(l);
        }
        here = next;
      }
    }
  }
  const loopsOf = (l) => l.flatMap((q) => q.loops);
  /** Spun about an upright (stand) or a level (lie) line: all round, or its back half. others: what can open it. */
  function* spin({ loops, way, axis, sides: flat }, whole, inward, others, open) {
    const even = others.every((q) => q.way === way && q.sides === flat && Math.abs(q.axis - axis) < 1e-6 && q.back === back);
    const all = loopsOf(others);
    const u = way === 'lie' ? 1 : 0;
    const other = ([x, y]) => (u ? [x, 2 * axis - y] : [2 * axis - x, y]); // the same place on the other side of the line
    const widest = loops.reduce((most, l) => l.reduce((m, p) => Math.max(m, p[u] - axis), most), 0);
    const end = whole ? 2 * HALF : HALF;
    const soft = steps(end, turns(widest) * (whole ? 2 : 1)); // as many all the way up, or its strips would not meet
    // One with flat sides has a corner after each: there one side ends and the next begins, each facing its own way.
    const side = (2 * HALF) / flat;
    const corners = flat ? Array.from({ length: flat }, (_, i) => (i + 0.5) * side).filter((k) => k < end).flatMap((k) => [k - 1e-4, k + 1e-4]) : [];
    const regular = !flat ? soft : [0, ...corners, ...(others.length ? soft : []), end].sort((a, b) => a - b);
    const rows = others.filter((q) => q.back !== back).map((q) => ring(q, way, axis, back));
    const ks = rows.length ? inOrder([0, 1, ...[...regular, ...rows.flatMap((q) => q.turn)].map((k) => k / end)]).map((k) => k * end) : regular;
    for (const l of loops)
      for (const s of sides(l)) {
        let { a, b, na, nb } = s;
        const ra = a[u] - axis;
        const rb = b[u] - axis;
        if (ra <= 1e-6 && rb <= 1e-6) continue; // the other half comes by itself
        if (ra < 0 || rb < 0) {
          const k = -ra / (rb - ra);
          const m = [mix(a[0], b[0], k), mix(a[1], b[1], k)];
          if (ra < 0) [a, na] = [m, s.n];
          else [b, nb] = [m, s.n];
        }
        const at = (f, k) => {
          const [r, h, m, n] = [mix(a[u], b[u], f) - axis, mix(a[1 - u], b[1 - u], f), mix(na[u], nb[u], f), mix(na[1 - u], nb[1 - u], f)];
          const [c, d] = [Math.cos(k), Math.sin(k)];
          if (flat) {
            const to = Math.round(k / side) * side; // the way its side faces
            const [e, f, g] = [r / Math.cos(k - to), Math.cos(to), Math.sin(to)];
            return u ? [h, axis + e * c, -e * d, n, m * f, -m * g] : [axis + e * c, h, -e * d, m * f, n, -m * g];
          }
          return u ? [h, axis + r * c, -r * d, n, m * c, -m * d] : [axis + r * c, h, -r * d, m * c, n, -m * d];
        };
        const wide = b[u] - a[u];
        const ringed = Math.abs(wide) > 1e-6 ? rows.flatMap((q) => q.far.map((d) => (d + axis - a[u]) / wide)) : [];
        const ts = !all.length ? [0, 1] : even ? cuts(a, b, all) : inOrder([...cuts(a, b, all), ...cuts(other(a), other(b), all), ...ringed]);
        wall(ts, ks, Math.hypot(b[0] - a[0], b[1] - a[1]), at, inward, all.length && open, { even, rows: rows.length > 0 });
        yield;
      }
  }
  /** Round on every side, like a bag: all of it, or its back half. */
  function* blow({ loops, squash }, whole, inward, others, open) {
    const all = loopsOf(others);
    // A little past the middle: the ways in from two sides don't meet in one point there.
    const ks = [...steps(HALF / 2, Math.ceil(turns(deepest(loops)) / 2)), HALF / 2 + 0.35];
    if (whole) ks.unshift(...ks.slice(1).map((k) => -k).reverse());
    for (const l of loops) {
      yield;
      const ring = bag(l);
      /** A place on it before (side -1) or behind the page, and the way out there. edge: how near it is to the page, from 1 to 0, and how deep its own circle says that it is. */
      const on = (x, y, side, edge = 0, own = 0) => {
        const out = outOf(l, x, y, squash);
        const long = Math.sqrt(out[0] ** 2 + out[1] ** 2 + out[2] ** 2) || 1;
        return [x, y, -side * squash * mix(out[2], own, edge), out[0] / long, out[1] / long, (-side * out[2]) / long];
      };
      for (const [i, a] of ring.entries()) {
        if (i % 12 === 11) yield;
        const b = ring[(i + 1) % ring.length];
        const at = (f, k) => {
          const edge = Math.max(0, 1 - Math.abs(k) / 0.6);
          const r = mix(mix(a.r, b.r, f), mix(a.near, b.near, f), Math.min(1, 2 * edge));
          const [x, y] = [0, 1].map((c) => mix(a.p[c], b.p[c], f) - mix(a.n[c], b.n[c], f) * r * (1 - Math.cos(k)));
          return on(x, y, k < 0 ? -1 : 1, edge, r * Math.sin(Math.abs(k)));
        };
        wall(all.length ? cuts(a.p, b.p, all) : [0, 1], ks, Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), at, inward, all.length && open, { rows: true });
      }
      yield;
      // Where three sides meet, a gap can be left between them in the middle. The same once more in squares closes it, but for the back, which nobody sees.
      if (!whole && !inward) continue;
      const [x0, y0, x1, y1] = bounds([l]);
      const n = Math.max(20, Math.min(28, 3 * turns(deepest([l]))));
      const least = 0.25 * squash * deepest([l]);
      for (const side of whole ? [1, -1] : [1]) {
        const grid = Array.from({ length: (n + 1) ** 2 }, (_, i) => {
          const p = on(mix(x0, x1, (i % (n + 1)) / n), mix(y0, y1, Math.floor(i / (n + 1)) / n), side);
          return Math.abs(p[2]) > least && holds(l, p[0], p[1]) && !(all.length && open(p)) && [p, p.slice(3).map((c) => (inward ? -c : c))];
        });
        for (let i = 0; i < n * (n + 1); i++) {
          const four = [grid[i], grid[i + 1], grid[i + n + 2], grid[i + n + 1]];
          if (i % (n + 1) < n && four.every(Boolean)) quad(...four.map((q) => q[0]), ...four.map((q) => q[1]));
        }
      }
    }
  }
  /** Straight back from the page. */
  function* push({ loops, far }, inward, others, open) {
    const all = loopsOf(others);
    // Where openings lie one behind the other, each begins and ends somewhere on the way back.
    const rows = others.some((q) => q.back !== back);
    const ks = rows ? inOrder([0, 1, ...others.flatMap(depths).map((d) => (d - back) / far)]).map((k) => k * far) : [0, far];
    for (const l of loops)
      for (const { a, b, d, na, nb } of sides(l)) {
        wall(all.length ? cuts(a, b, all) : [0, 1], ks, d, (f, z) => [mix(a[0], b[0], f), mix(a[1], b[1], f), -z, mix(na[0], nb[0], f), mix(na[1], nb[1], f), 0], inward, all.length && open, { rows });
        yield;
      }
  }
  /** A liquid whose surface is level in something round: from every place of its outline back to the room's wall. */
  function* pool(g, whole, others, open) {
    const all = loopsOf(others);
    const ks = [...(whole ? [-1] : []), ...(all.length ? steps(1, 12) : [0, 1])];
    const bend = steps(HALF, 16).map((k) => (1 - Math.cos(k)) / 2); // closer at both ends, where it bends most
    for (const l of g.loops)
      for (const { a, b, d, na, nb } of sides(l)) {
        const place = (f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)];
        if ([0.02, 0.5, 0.98].every((f) => depthAt(g, ...place(f)) < 0.02)) continue; // it lies on the room's wall
        const u = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? 0 : 1;
        const corners = loopsOf([g.home]).flatMap((m) => m.flatMap((p) => [-NEAR, NEAR].map((e) => (p[u] + e - a[u]) / (b[u] - a[u]))));
        const at = (f, k) => {
          const [x, y] = place(f);
          const far = depthAt(g, ...place(Math.max(1e-4, Math.min(1 - 1e-4, f))));
          return [x, y, -k * (far && far + 0.03), mix(na[0], nb[0], f), mix(na[1], nb[1], f), 0]; // a hair into the wall, or between the two a crack would show
        };
        wall(inOrder([...bend, ...corners, ...(all.length ? cuts(a, b, all) : [])]), ks, d, at, false, all.length && open, { rows: true });
        yield;
      }
  }
  /** A round pipe along a line, all of it or its back half; inward: a channel. */
  function* sweep({ run, wide }, whole, inward, others, open) {
    const r = wide / 2;
    const ks = steps(whole ? 2 * HALF : HALF, turns(r) * (whole ? 2 : 1));
    const rows = others.some((q) => q.back !== back);
    const all = loopsOf(others);
    const side = edgesOf(run);
    // Of one that goes back on its way: the way from its middle to its far side, at each corner.
    const sunk = run[0].length > 2 && run.map((_, i) => {
      const [x, y, z] = run[Math.min(run.length - 1, i + 1)].map((c, j) => c - run[Math.max(0, i - 1)][j]);
      const [m, n] = side[i].map((c) => c / (Math.hypot(...side[i]) || 1));
      const far = [-z * n, z * m, y * m - x * n];
      return far.map((c) => c / (Math.hypot(...far) || 1));
    });
    for (let i = 1; i < run.length; i++) {
      const [p, q, v, w] = [run[i - 1], run[i], side[i - 1], side[i]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const n = [(p[1] - q[1]) / long, (q[0] - p[0]) / long];
      const [m, o] = [v, w].map((e) => (Math.hypot(...e) < 1.1 ? e : n)); // a soft bend looks soft, a sharp one sharp
      const at = (f, k) => {
        const [c, d] = [Math.cos(k), Math.sin(k)];
        if (sunk) {
          const far = sunk[i].map((e, j) => mix(sunk[i - 1][j], e, f));
          const [x, y] = [mix(v[0], w[0], f) * c, mix(v[1], w[1], f) * c];
          const [a, b] = [mix(m[0], o[0], f) * c, mix(m[1], o[1], f) * c];
          return [mix(p[0], q[0], f) + (x + far[0] * d) * r, mix(p[1], q[1], f) + (y + far[1] * d) * r, far[2] * d * r - mix(p[2], q[2], f), a + far[0] * d, b + far[1] * d, far[2] * d];
        }
        return [mix(p[0], q[0], f) + mix(v[0], w[0], f) * r * c, mix(p[1], q[1], f) + mix(v[1], w[1], f) * r * c, -r * d, mix(m[0], o[0], f) * c, mix(m[1], o[1], f) * c, -d];
      };
      const ts = all.length ? inOrder([0, HALF].flatMap((k) => cuts(at(0, k), at(1, k), all))) : [0, 1];
      wall(ts, ks, long, at, inward, all.length && open, { rows });
      yield;
    }
    // Its two ends: of a pipe the ring round its bore, of a channel what closes it where it stops in the middle of something.
    for (const [i, s] of [[0, -1], [run.length - 1, 1]]) {
      const [[x, y, z = 0], [a, b]] = [run[i], side[i]];
      const [e, g, h] = sunk ? sunk[i] : [0, 0, -1];
      const on = sunk ? [b * h, -a * h, a * g - b * e].map((c) => -c * s) : [b * s, -a * s, 0];
      wall([0, 1], ks, others.some((q) => q.way === 'all') ? 4 * r : 0, (f, k) => [x + (a * Math.cos(k) + e * Math.sin(k)) * r * f, y + (b * Math.cos(k) + g * Math.sin(k)) * r * f, h * r * f * Math.sin(k) - z, ...on], inward, all.length && open, { rows });
    }
  }
  function coil(g) {
    const [steps, sidesOf] = close ? [32, 9] : turns(1) > 5 ? [10, 5] : [5, 3];
    const { thick, at } = wire(g);
    const ring = (i) => {
      const k = (i / steps) * 2 * HALF;
      const c = at(i / steps);
      return Array.from({ length: sidesOf }, (_, j) => {
        const m = (j / sidesOf) * 2 * HALF;
        const d = [Math.cos(k) * Math.cos(m), Math.sin(m), Math.sin(k) * Math.cos(m)];
        return [c.map((v, q) => v + d[q] * thick), d];
      });
    };
    let last = ring(0);
    for (let i = 1; i <= WINDINGS * steps; i++) {
      const now = ring(i);
      for (let j = 0; j < sidesOf; j++) {
        const four = [last[j], last[(j + 1) % sidesOf], now[(j + 1) % sidesOf], now[j]];
        quad(...four.map((v) => v[0]), ...four.map((v) => v[1]));
      }
      last = now;
    }
    const end = at(WINDINGS);
    if (close) last.forEach(([p], j) => quad(end, p, last[(j + 1) % sidesOf][0], end, ...Array(4).fill([0, 0, 1]))); // else one looks into the wire
  }

  const turn = new Map(order(pieces).map((i, n) => [pieces[i], n])); // what comes later takes the place of what was there, as on the page
  const touch = (g, q) => q.b[0] < g.b[2] && q.b[2] > g.b[0] && q.b[1] < g.b[3] && q.b[3] > g.b[1];
  /** The two ends of something straight, as walls: a copy in a circle can show either. */
  function caps({ loops, far }) {
    const ys = [...new Set(loops.flat().map((p) => p[1]))].sort((a, b) => a - b);
    ys.slice(1).forEach((top, i) => {
      const low = ys[i];
      const rows = loops.flatMap((l) => l.flatMap((a, j) => {
        const b = l[(j + 1) % l.length];
        if (Math.min(a[1], b[1]) > low || Math.max(a[1], b[1]) < top || a[1] === b[1]) return [];
        return [[low, top].map((y) => mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])))];
      })).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      for (let j = 1; j < rows.length; j += 2)
        for (const [z, n] of [[0, [0, 0, 1]], [-far, [0, 0, -1]]]) quad([rows[j - 1][0], low, z], [rows[j][0], low, z], [rows[j][1], top, z], [rows[j - 1][1], top, z], n, n, n, n);
    });
  }
  for (const [i, g] of pieces.entries()) {
    if (!present(g) || g.empty || inked(g)) continue;
    yield;
    id = tone = i + 1;
    ({ rise, back } = g);
    if (g.turn) {
      // One in a circle is made as it is drawn, and turned to its place.
      const { flat } = (turned = g.turn);
      back = flat.way === 'back' ? -flat.far / 2 : 0;
      if (flat.way === 'coil') coil(flat);
      else if (flat.way === 'pipe') yield* sweep(flat, true, false, []);
      else if (flat.way === 'all') yield* blow(flat, true, false, []);
      else if (round(flat.way)) yield* spin(flat, true, false, []);
      else {
        yield* push(flat, false, []);
        caps(flat);
      }
      turned = null;
      continue;
    }
    const holes = spacesIn(pieces, g);
    const over = pieces.filter((h) => h !== g && present(h) && !h.empty && !inked(h) && h.shape !== 'fill' && turn.get(h) > turn.get(g) && touch(g, h));
    // Where something hollow goes through this part, there is nothing of this part inside it.
    const bores = pieces.filter((q) => q.empty && !q.hidden && !holes.includes(q) && touch(g, q) && over.some((h) => isIn(q, h)));
    // Between two liquids that are one there is no wall, not even where one stands a hair higher.
    const joined = g.shape === 'fill' ? pieces.filter((q) => q !== g && q.shape === 'fill' && q.tone === g.tone && present(q) && meet(g, q)) : [];
    const even = new Set(joined.filter((q) => Math.abs(q.b[3] - g.b[3]) < 0.03 && pieces.indexOf(q) > i)); // of two that stand equally high the first keeps its surface, or there would be none
    const others = [...holes, ...bores, ...joined];
    const open = ([x, y, z, a, b, c]) => {
      const goes = (q) => reaches(q, x - a * NEAR, y - b * NEAR, g.back - z + c * NEAR);
      return holes.some(goes) || bores.some(goes) || joined.some((q) => !(b > 0.5 && even.has(q)) && reaches(q, x + a * NEAR, y + b * NEAR - (Math.abs(b) < 0.5 ? 0 : 0.03), g.back - z - c * NEAR));
    };
    const whole = !g.cut && g.way !== 'back'; // of a straight part there is nothing before the page
    if (g.way === 'coil') coil(g);
    else if (g.way === 'pipe') yield* sweep(g, whole, false, others, open);
    else if (level(g)) yield* pool(g, !g.cut, others, open);
    else if (g.way === 'all') yield* blow(g, whole, false, others, open);
    else if (round(g.way)) yield* spin(g, whole, false, others, open);
    else yield* push(g, false, others, open);
    if (g.cut || g.way === 'back') {
      const before = (q) => present(q) && !inked(q) && !q.back && !holes.includes(q) && touch(g, q);
      face(-g.back, g, null, [...holes.filter((q) => q.back <= g.back), ...(g.back ? [] : pieces.slice(i + 1).filter(before))], !g.back);
    }
    for (const q of [...holes, ...bores]) {
      // The walls of a space, seen through the cut: only where there is something behind them, and no other space. A bore has
      // them here where it sticks out of its own part: a shell closes the air that is drawn too wide for the egg white.
      yield;
      id = pieces.indexOf(q) + 1;
      back = q.back;
      const rest = [...holes, ...bores].filter((o) => o !== q && meet(o, q));
      const walls = over.filter((h) => isIn(q, h)); // it goes on through these: there the wall is theirs
      const about = [g, ...rest, ...walls];
      const gone = ([x, y, z, a, b, c]) => {
        const [px, py, deep] = [x + a * NEAR, y + b * NEAR, q.back - z - c * NEAR];
        return !behind(g, px, py, deep) || rest.some((o) => reaches(o, px, py, deep, q.way === 'all' || o.way === 'all' ? SOFT : PAST)) || walls.some((h) => (h.way === 'all' ? reaches(h, px, py, deep, SOFT) : behind(h, px, py, deep)));
      };
      const full = q.back > g.back; // in a row behind it isn't cut
      if (q.way === 'pipe') yield* sweep(q, full, true, about, gone);
      else if (q.way === 'all') yield* blow(q, whole || full, true, about, gone);
      else if (round(q.way)) yield* spin(q, whole || full, true, about, gone);
      else {
        yield* push(q, true, about, gone);
        const [end, ...less] = [g, ...walls].map((h) => ({ loops: section(h, q.back + q.far - h.back) }));
        face((-q.far - q.back) * rise, q, end, less);
      }
    }
  }
  return { pos, nor, who, paint, faces, count };
}
