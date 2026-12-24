// From outlines to solids. The page is the plane z = 0, and the flat drawing IS the cut face: round parts are spun about their
// line, straight ones go back from it. So page and 3D can't disagree: with no depth at all, the solid is the drawing.
import { bends, inside, mix } from './shape.js';
import { inked, present } from './model.js';
import { isIn, order } from './raster.js';

const HALF = Math.PI;
const round = (way) => way === 'stand' || way === 'lie';
const NEAR = 1e-3; // just inside or just outside a wall
const PAST = 0.012; // so far the walls of two spaces go past each other where they meet: ending on the same line they would leave cracks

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
const within = (g, x, y) => x >= g.b[0] && x <= g.b[2] && y >= g.b[1] && y <= g.b[3] && g.loops.some((l) => inside(l, x, y));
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
/** Whether a part goes through a place that lies so deep behind the page. less: as if it were so much thinner. */
function reaches(q, x, y, deep, less = 0) {
  if (q.way === 'stand') return within(q, q.axis + Math.hypot(x - q.axis, deep) + less, y);
  if (q.way === 'lie') return within(q, x, q.axis + Math.hypot(y - q.axis, deep) + less);
  if (q.way === 'pipe') return Math.abs(deep) < q.wide / 2 - less && Math.hypot(off(q.run, x, y), deep) < q.wide / 2 - less;
  return q.way === 'back' && deep + less < q.far && within(q, x, y);
}
/** Whether there is something of a part behind a place on the page: a straight one counts as if it had no end, for no wall is missing where a space is deeper than it. */
const behind = (g, x, y, deep) => (g.way === 'back' ? within(g, x, y) : reaches(g, x, y, deep));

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
   *  along the page. even: it is the same for every k, because it all turns about one line. */
  function wall(ts, ks, long, at, inward, open, even = false) {
    const last = ks.length - 1;
    // An opening is widest at the page, and a wall leaves what it is in where it is furthest from the page.
    const some = even ? [ks[0]] : [...new Set([0, last, last >> 1, last >> 2, (3 * last) >> 2])].map((i) => ks[i]);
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
      if (!open || !some.some((k) => open(at((t0 + t1) / 2, k)))) {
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
  const steps = (end, n) => Array.from({ length: n + 1 }, (_, i) => (end * i) / n);
  const loopsOf = (l) => l.flatMap((q) => q.loops);
  /** Spun about an upright (stand) or a level (lie) line: all round, or its back half. others: what can open it. */
  function spin({ loops, way, axis }, whole, inward, others, open) {
    const even = others.every((q) => q.way === way && Math.abs(q.axis - axis) < 1e-6);
    const all = loopsOf(others);
    const u = way === 'lie' ? 1 : 0;
    const other = ([x, y]) => (u ? [x, 2 * axis - y] : [2 * axis - x, y]); // the same place on the other side of the line
    const widest = loops.reduce((most, l) => l.reduce((m, p) => Math.max(m, p[u] - axis), most), 0);
    const ks = steps(whole ? 2 * HALF : HALF, turns(widest) * (whole ? 2 : 1)); // as many all the way up, or its strips would not meet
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
          return u ? [h, axis + r * c, -r * d, n, m * c, -m * d] : [axis + r * c, h, -r * d, m * c, n, -m * d];
        };
        const ts = !all.length ? [0, 1] : even ? cuts(a, b, all) : inOrder([...cuts(a, b, all), ...cuts(other(a), other(b), all)]);
        wall(ts, ks, Math.hypot(b[0] - a[0], b[1] - a[1]), at, inward, all.length && open, even);
      }
  }
  /** Straight back from the page. */
  function push({ loops, far }, inward, others, open) {
    const all = loopsOf(others);
    for (const l of loops)
      for (const { a, b, d, na, nb } of sides(l))
        wall(all.length ? cuts(a, b, all) : [0, 1], [0, far], d, (f, z) => [mix(a[0], b[0], f), mix(a[1], b[1], f), -z, mix(na[0], nb[0], f), mix(na[1], nb[1], f), 0], inward, all.length && open);
  }
  /** A round pipe along a line, all of it or its back half; inward: a channel. */
  function sweep({ run, wide }, whole, inward, others, open) {
    const r = wide / 2;
    const ks = steps(whole ? 2 * HALF : HALF, turns(r) * (whole ? 2 : 1));
    const all = loopsOf(others);
    const side = edgesOf(run);
    for (let i = 1; i < run.length; i++) {
      const [p, q, v, w] = [run[i - 1], run[i], side[i - 1], side[i]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const n = [(p[1] - q[1]) / long, (q[0] - p[0]) / long];
      const [m, o] = [v, w].map((e) => (Math.hypot(...e) < 1.1 ? e : n)); // a soft bend looks soft, a sharp one sharp
      const at = (f, k) => {
        const [c, d] = [Math.cos(k), Math.sin(k)];
        return [mix(p[0], q[0], f) + mix(v[0], w[0], f) * r * c, mix(p[1], q[1], f) + mix(v[1], w[1], f) * r * c, -r * d, mix(m[0], o[0], f) * c, mix(m[1], o[1], f) * c, -d];
      };
      const ts = all.length ? inOrder([0, HALF].flatMap((k) => cuts(at(0, k), at(1, k), all))) : [0, 1];
      wall(ts, ks, long, at, inward, all.length && open);
    }
    // Its two ends: of a pipe the ring round its bore, of a channel what closes it where it stops in the middle of something.
    for (const [i, s] of [[0, -1], [run.length - 1, 1]]) {
      const [[x, y], [a, b]] = [run[i], side[i]];
      wall([0, 1], ks, 0, (f, k) => [x + a * r * f * Math.cos(k), y + b * r * f * Math.cos(k), -r * f * Math.sin(k), b * s, -a * s, 0], inward, all.length && open);
    }
  }
  function coil(g) {
    const [windings, steps, sidesOf] = [6, ...(close ? [32, 9] : turns(1) > 5 ? [10, 5] : [5, 3])];
    const wire = Math.min(g.w * 0.07, g.h / 16);
    const r = g.w / 2 - wire;
    const ring = (i) => {
      const k = (i / steps) * 2 * HALF;
      const c = [g.cx + r * Math.cos(k), g.b[1] + wire + ((g.h - 2 * wire) * i) / (windings * steps), r * Math.sin(k)];
      return Array.from({ length: sidesOf }, (_, j) => {
        const m = (j / sidesOf) * 2 * HALF;
        const d = [Math.cos(k) * Math.cos(m), Math.sin(m), Math.sin(k) * Math.cos(m)];
        return [c.map((v, q) => v + d[q] * wire), d];
      });
    };
    let last = ring(0);
    for (let i = 1; i <= windings * steps; i++) {
      const now = ring(i);
      for (let j = 0; j < sidesOf; j++) {
        const four = [last[j], last[(j + 1) % sidesOf], now[(j + 1) % sidesOf], now[j]];
        quad(...four.map((v) => v[0]), ...four.map((v) => v[1]));
      }
      last = now;
    }
    const end = [g.cx + r, g.b[3] - wire, 0];
    if (close) last.forEach(([p], j) => quad(end, p, last[(j + 1) % sidesOf][0], end, ...Array(4).fill([0, 0, 1]))); // else one looks into the wire
  }

  const turn = new Map(order(pieces).map((i, n) => [pieces[i], n])); // what comes later takes the place of what was there, as on the page
  const touch = (g, q) => q.b[0] < g.b[2] && q.b[2] > g.b[0] && q.b[1] < g.b[3] && q.b[3] > g.b[1];
  for (const [i, g] of pieces.entries()) {
    if (!present(g) || g.empty || inked(g)) continue;
    yield;
    id = tone = i + 1;
    ({ rise, back } = g);
    const holes = spacesIn(pieces, g);
    const over = pieces.filter((h) => h !== g && present(h) && !h.empty && !inked(h) && h.shape !== 'fill' && turn.get(h) > turn.get(g) && touch(g, h));
    // Where something hollow goes through this part, there is nothing of this part inside it.
    const bores = pieces.filter((q) => q.empty && !q.hidden && !holes.includes(q) && touch(g, q) && over.some((h) => isIn(q, h)));
    // Between two liquids that are one there is no wall, not even where one stands a hair higher.
    const joined = g.shape === 'fill' ? pieces.filter((q) => q !== g && q.shape === 'fill' && q.tone === g.tone && present(q)) : [];
    const others = [...holes, ...bores, ...joined];
    const open = ([x, y, z, a, b, c]) => {
      const goes = (q) => reaches(q, x - a * NEAR, y - b * NEAR, c * NEAR - z);
      return holes.some(goes) || bores.some(goes) || joined.some((q) => reaches(q, x + a * NEAR, y + b * NEAR - (Math.abs(b) < 0.5 ? 0 : 0.03), -z - c * NEAR));
    };
    const whole = !g.cut && g.way !== 'back'; // of a straight part there is nothing before the page
    if (g.way === 'coil') coil(g);
    else if (g.way === 'pipe') sweep(g, whole, false, others, open);
    else if (round(g.way)) spin(g, whole, false, others, open);
    else push(g, false, others, open);
    if (g.cut || g.way === 'back') {
      const before = (q) => present(q) && !inked(q) && !q.back && !holes.includes(q) && touch(g, q);
      face(-g.back, g, null, [...holes, ...(g.back ? [] : pieces.slice(i + 1).filter(before))], !g.back);
    }
    for (const q of [...holes, ...bores]) {
      // The walls of a space, seen through the cut: only where there is something behind them, and no other space. A bore has
      // them here where it sticks out of its own part: a shell closes the air that is drawn too wide for the egg white.
      id = pieces.indexOf(q) + 1;
      const rest = [...holes, ...bores].filter((o) => o !== q);
      const walls = over.filter((h) => isIn(q, h)); // it goes on through these: there the wall is theirs
      const about = [g, ...rest, ...walls];
      const gone = ([x, y, z, a, b, c]) => {
        const [px, py, deep] = [x + a * NEAR, y + b * NEAR, -z - c * NEAR];
        return !behind(g, px, py, deep) || rest.some((o) => reaches(o, px, py, deep, PAST)) || walls.some((h) => behind(h, px, py, deep));
      };
      if (q.way === 'pipe') sweep(q, false, true, about, gone);
      else if (round(q.way)) spin(q, whole, true, about, gone);
      else {
        push(q, true, about, gone);
        face((-q.far - g.back) * rise, q, g, walls);
      }
    }
  }
  return { pos, nor, who, paint, faces, count };
}
