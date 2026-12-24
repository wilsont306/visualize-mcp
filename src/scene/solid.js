// From outlines to solids. The page is the plane z = 0, and the flat drawing IS the cut face: round parts are spun about their
// line, straight ones go back from it. So page and 3D can't disagree: with no depth at all, the solid is the drawing.
import { inside } from './shape.js';
import { bare, list } from './model.js';

const HALF = Math.PI;
const round = (way) => way === 'stand' || way === 'lie';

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
/** The stretches of a side that a test keeps, cut where the side meets other outlines. */
export function kept(s, loops, ok) {
  if (!loops.length) return [[0, 1]];
  const [ax, ay] = s.a;
  const dx = s.b[0] - ax;
  const dy = s.b[1] - ay;
  const [x0, x1] = [Math.min(ax, s.b[0]) - 1e-6, Math.max(ax, s.b[0]) + 1e-6];
  const [y0, y1] = [Math.min(ay, s.b[1]) - 1e-6, Math.max(ay, s.b[1]) + 1e-6];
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
  const at = ts.filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b).filter((t, i, all) => !i || t - all[i - 1] > 1e-6);
  const out = [];
  for (let i = 1; i < at.length; i++) {
    const m = (at[i - 1] + at[i]) / 2;
    if (!ok(ax + dx * m, ay + dy * m, s.n)) continue;
    if (out.length && out.at(-1)[1] === at[i - 1]) out.at(-1)[1] = at[i];
    else out.push([at[i - 1], at[i]]);
  }
  return out;
}
export const within = (g, x, y) => x >= g.b[0] && x <= g.b[2] && y >= g.b[1] && y <= g.b[3] && g.loops.some((l) => inside(l, x, y));
/** The spaces in a part. */
export const spacesIn = (pieces, g) =>
  pieces.filter((q) => q.empty && !q.hidden && (q.home === g || list(q.in).slice(1).some((id) => id === g.key || (bare(id) === g.id && (!g.copy || g.i === q.i)))));

/** How far back a space goes at a place on the page. */
function depthAt(q, x, y) {
  if (q.way === 'back') return q.far;
  if (q.way === 'pipe') return q.wide / 2;
  if (!round(q.way)) return 0;
  const lie = q.way === 'lie';
  const along = lie ? x : y;
  let r = 0;
  for (const l of q.loops)
    for (let i = 0; i < l.length; i++) {
      const [ax, ay] = lie ? l[i] : [l[i][1], l[i][0]];
      const b = l[(i + 1) % l.length];
      const [bx, by] = lie ? b : [b[1], b[0]];
      if (Math.min(ax, bx) > along + 1e-6 || Math.max(ax, bx) < along - 1e-6) continue;
      const t = Math.abs(bx - ax) < 1e-9 ? 0 : Math.min(1, Math.max(0, (along - ax) / (bx - ax)));
      r = Math.max(r, Math.abs(ay + (by - ay) * t - q.axis), Math.abs(ax - bx) < 1e-9 ? Math.abs(by - q.axis) : 0);
    }
  return Math.sqrt(Math.max(0, r * r - ((lie ? y : x) - q.axis) ** 2));
}

/** pieces: one moment of the model. turns(r): facets to a half circle. Gives the walls (four corners each, with the way they face), the flat faces, and whose each is. */
export function solids(pieces, turns) {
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

  /** Spun about an upright (stand) or a level (lie) line: all round, or its back half. */
  function spin(loops, way, axis, whole, inward, clip, ok) {
    const u = way === 'lie' ? 1 : 0;
    const sg = inward ? -1 : 1;
    const end = whole ? 2 * HALF : HALF;
    const place = u ? (v, r, k) => [v[0], axis + r * Math.cos(k), -r * Math.sin(k)] : (v, r, k) => [axis + r * Math.cos(k), v[1], -r * Math.sin(k)];
    const facing = u ? (m, k) => [sg * m[0], sg * m[1] * Math.cos(k), -sg * m[1] * Math.sin(k)] : (m, k) => [sg * m[0] * Math.cos(k), sg * m[1], -sg * m[0] * Math.sin(k)];
    for (const l of loops)
      for (const s of sides(l)) {
        let { a, b, na, nb } = s;
        const ra = a[u] - axis;
        const rb = b[u] - axis;
        if (ra <= 1e-6 && rb <= 1e-6) continue; // the other half comes by itself
        if (ra < 0 || rb < 0) {
          const k = -ra / (rb - ra);
          const m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
          if (ra < 0) [a, na] = [m, s.n];
          else [b, nb] = [m, s.n];
        }
        const at = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        for (const [f0, f1] of kept({ a, b, n: s.n }, clip, ok)) {
          const p = at(f0);
          const q = at(f1);
          const rp = Math.max(0, p[u] - axis);
          const rq = Math.max(0, q[u] - axis);
          const n = turns(Math.max(rp, rq)) * (whole ? 2 : 1);
          for (let i = 0; i < n; i++) {
            const k0 = (end * i) / n;
            const k1 = (end * (i + 1)) / n;
            quad(place(p, rp, k0), place(q, rq, k0), place(q, rq, k1), place(p, rp, k1), facing(na, k0), facing(nb, k0), facing(nb, k1), facing(na, k1));
          }
        }
      }
  }
  /** Straight, from the page to z1. spaces: what opens this side, so that behind the opening it goes on. */
  function push(loops, z1, inward, clip, ok, spaces = []) {
    const sg = inward ? -1 : 1;
    const turned = (n) => [n[0] * sg, n[1] * sg, 0];
    for (const l of loops)
      for (const s of sides(l)) {
        const at = (f) => [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f];
        const whole = kept(s, clip, ok);
        for (const [f0, f1] of whole) quad([...at(f0), 0], [...at(f1), 0], [...at(f1), z1], [...at(f0), z1], turned(s.na), turned(s.nb), turned(s.nb), turned(s.na));
        if (!spaces.length) continue;
        const far = (f) => {
          const [x, y] = at(f);
          return Math.min(-z1, Math.max(0, ...spaces.filter((q) => within(q, x - s.n[0] * 1e-3, y - s.n[1] * 1e-3)).map((q) => depthAt(q, x, y))));
        };
        let last = 0;
        for (const [f0, f1] of [...whole, [1, 1]]) {
          const steps = f0 - last > 1e-6 ? turns(1) : 0;
          for (let i = 0; i < steps; i++) {
            const g0 = last + ((f0 - last) * i) / steps;
            const g1 = last + ((f0 - last) * (i + 1)) / steps;
            const d0 = far(g0 + 1e-4);
            const d1 = far(g1 - 1e-4);
            if (Math.min(d0, d1) < -z1 - 1e-6) quad([...at(g0), -d0], [...at(g1), -d1], [...at(g1), z1], [...at(g0), z1], ...Array(4).fill([...s.n, 0]));
          }
          last = f1;
        }
      }
  }
  /** A round pipe along a line, all of it or its back half; inward: a channel. */
  function sweep(run, r, whole, inward, ok = () => true) {
    const n = turns(r) * (whole ? 2 : 1);
    const end = whole ? 2 * HALF : HALF;
    const sg = inward ? -1 : 1;
    const dir = run.map((p, i) => {
      const a = run[Math.max(0, i - 1)];
      const b = run[Math.min(run.length - 1, i + 1)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    });
    const at = (i, k) => [run[i][0] - dir[i][1] * r * Math.cos(k), run[i][1] + dir[i][0] * r * Math.cos(k), -r * Math.sin(k)];
    const facing = (i, k) => [-sg * dir[i][1] * Math.cos(k), sg * dir[i][0] * Math.cos(k), -sg * Math.sin(k)];
    for (let i = 0; i + 1 < run.length; i++) {
      if (!ok((run[i][0] + run[i + 1][0]) / 2, (run[i][1] + run[i + 1][1]) / 2)) continue;
      for (let j = 0; j < n; j++) {
        const k0 = (end * j) / n;
        const k1 = (end * (j + 1)) / n;
        quad(at(i, k0), at(i, k1), at(i + 1, k1), at(i + 1, k0), facing(i, k0), facing(i, k1), facing(i + 1, k1), facing(i + 1, k0));
      }
    }
    if (inward) return;
    for (const [i, s] of [[0, -1], [run.length - 1, 1]])
      for (let j = 0; j < n; j += 2) quad([...run[i], 0], at(i, (end * j) / n), at(i, (end * (j + 1)) / n), at(i, (end * Math.min(n, j + 2)) / n), ...Array(4).fill([dir[i][0] * s, dir[i][1] * s, 0]));
  }
  function coil(g) {
    const fine = turns(1) > 5;
    const [windings, steps, sidesOf] = [6, fine ? 10 : 5, fine ? 5 : 3];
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
  }

  const near = 1e-3; // just inside or just outside a side
  pieces.forEach((g, i) => {
    if (g.hidden || g.empty || g.shape === 'arrow') return;
    id = tone = i + 1;
    ({ rise, back } = g);
    const holes = spacesIn(pieces, g);
    const inner = round(g.way) ? holes.filter((q) => q.way === g.way && Math.abs(q.axis - g.axis) < 1e-6) : g.way === 'back' ? holes : [];
    const clip = inner.flatMap((q) => q.loops);
    const ok = (x, y, n) => !inner.some((q) => within(q, x - n[0] * near, y - n[1] * near));
    const whole = !g.cut;
    if (g.way === 'coil') coil(g);
    else if (g.way === 'pipe') sweep(g.run, g.wide / 2, whole, false);
    else if (round(g.way)) spin(g.loops, g.way, g.axis, whole, false, clip, ok);
    else push(g.loops, -g.far, false, clip, ok, inner);
    if (g.cut || g.way === 'back') {
      const over = (q) => !q.hidden && q.shape !== 'arrow' && !q.back && !holes.includes(q) && q.b[0] < g.b[2] && q.b[2] > g.b[0] && q.b[1] < g.b[3] && q.b[3] > g.b[1];
      face(-g.back, g, null, [...holes, ...(g.back ? [] : pieces.slice(i + 1).filter(over))], !g.back);
    }
    for (const q of holes) {
      // The walls of a space, seen through the cut.
      id = pieces.indexOf(q) + 1;
      const rest = holes.filter((o) => o !== q);
      const others = [...g.loops, ...rest.flatMap((o) => o.loops)];
      const shows = (x, y, n) => within(g, x + n[0] * near, y + n[1] * near) && !rest.some((o) => within(o, x + n[0] * near, y + n[1] * near));
      if (q.way === 'pipe') sweep(q.run, q.wide / 2, false, true, (x, y) => within(g, x, y));
      else if (round(q.way)) spin(q.loops, q.way, q.axis, whole, true, others, shows);
      else {
        push(q.loops, -q.far, true, others, shows);
        face((-q.far - g.back) * rise, q, g, []);
      }
    }
  });
  return { pos, nor, who, paint, faces, count };
}
