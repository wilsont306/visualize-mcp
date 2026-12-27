// What lies where on the flat page, in dots.
import { inside, mix } from './shape.js';
import { inked, isIn, present } from './model.js';

/** For each row of dots: where a set of outlines begins and ends. */
export function spans(loops, W, H, f) {
  // Where the sides cross the middle of each row. Each side is only met in the rows it crosses.
  const rows = [];
  let top = H;
  for (const l of loops)
    for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const a = l[j];
      const b = l[i];
      const first = Math.max(0, Math.ceil(Math.min(a[1], b[1]) - 0.5));
      const last = Math.min(H, Math.ceil(Math.max(a[1], b[1]) - 0.5));
      if (first < last && first < top) top = first;
      for (let r = first; r < last; r++) (rows[r] ??= []).push(a[0] + ((b[0] - a[0]) * (r + 0.5 - a[1])) / (b[1] - a[1]));
    }
  for (let r = top; r < rows.length; r++) {
    const xs = rows[r];
    if (!xs) continue;
    if (xs.length > 2) xs.sort((a, b) => a - b);
    else if (xs[0] > xs[1]) xs.reverse();
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.max(0, Math.ceil(xs[i] - 0.5));
      const b = Math.min(W - 1, Math.floor(xs[i + 1] - 0.5));
      if (b >= a) f(r, a, b);
    }
  }
}

const has = (g, x, y) => x >= g.b[0] && x <= g.b[2] && y >= g.b[1] && y <= g.b[3] && g.loops.some((l) => inside(l, x, y));
/** Whether two outlines cross where there is a wall round the second, which is a space. walls: what that space is in. */
function through(g, q, walls) {
  for (const l of g.loops)
    for (const m of q.loops)
      for (let i = 0; i < l.length; i++)
        for (let j = 0; j < m.length; j++) {
          const [a, b, c, d] = [l[i], l[(i + 1) % l.length], m[j], m[(j + 1) % m.length]];
          const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
          const k = ux * vy - uy * vx;
          if (Math.abs(k) < 1e-12) continue;
          const s = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / k;
          const t = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / k;
          if (s < 0 || s > 1 || t < 0 || t > 1) continue;
          const out = 1e-3 / Math.hypot(vx, vy); // a step out of the space
          const [x, y] = [c[0] + vx * t + vy * out, c[1] + vy * t - vx * out];
          if (walls.some((w) => has(w, x, y))) return true;
        }
  return false;
}
/** Whether a part lies in a space that it doesn't name: a stage has moved it there, or it only stands there. walls: what the space is in; open: what spaces the part has itself. */
function lies(g, q, walls, open) {
  if (g.b[0] >= q.b[2] || g.b[2] <= q.b[0] || g.b[1] >= q.b[3] || g.b[3] <= q.b[1]) return false;
  let all = 0;
  let there = 0;
  for (let a = 0; a < 9; a++)
    for (let b = 0; b < 9; b++) {
      const [x, y] = [mix(g.b[0], g.b[2], (a + 0.5) / 9), mix(g.b[1], g.b[3], (b + 0.5) / 9)];
      if (!has(g, x, y) || open.some((o) => has(o, x, y))) continue;
      all++;
      if (has(q, x, y)) there++;
    }
  return there > all / 2 || ((there > 0 || g.loops.flat().some(([x, y]) => has(q, x, y))) && !through(g, q, walls));
}
const orders = new WeakMap(); // the drawing, the page and the names all ask for the order of a moment
/** In which order the parts lie on the page (their places in the list): that of the list, but what is in a space after the space,
 *  wherever it stands in the list, and a liquid before the other things in its space, because they push it away. */
export function order(pieces) {
  if (!orders.has(pieces)) orders.set(pieces, ordered(pieces));
  return orders.get(pieces);
}
function ordered(pieces) {
  const holders = pieces.map((g) => pieces.flatMap((q, j) => (isIn(g, q) ? [j] : [])));
  const holds = (j, i) => holders[i].some((k) => k === j || holds(j, k));
  const first = holders.map((l) => new Set(l)); // for each part what has to lie there before it
  const solid = pieces.map((g) => !g.empty && !g.hidden && !g.back && g.shape !== 'fill' && !inked(g));
  pieces.forEach((q, j) => {
    if (!q.empty || q.hidden || q.back) return;
    const walls = holders[j].map((k) => pieces[k]);
    const under = [j, ...pieces.flatMap((g, k) => (g.shape === 'fill' && g.home === q ? [k] : []))];
    pieces.forEach((g, i) => {
      if (!solid[i] || holds(i, j)) return;
      // What is in something that is in the space comes after that anyway.
      if (holders[i].includes(j) || (!holds(j, i) && lies(g, q, walls, pieces.filter((o, k) => o.empty && holders[k].includes(i))))) for (const k of under) first[i].add(k);
    });
  });
  const out = [];
  const left = new Set(pieces.keys());
  const done = new Set();
  while (left.size) {
    let next = null;
    for (const i of left) if ([...first[i]].every((k) => done.has(k))) { next = i; break; }
    next ??= left.values().next().value; // two that wait for each other
    left.delete(next);
    done.add(next);
    out.push(next);
  }
  return out;
}
/** Whose part is in each dot of the page (0: nobody's): of the cut, and before that what lies behind it and shows beside it; cut: of the cut alone. A space opens only what it is in, and a liquid takes only what is open: no solid part is ever lost under them, and outside its walls a space is nothing. */
export function flatWho(pieces, v, out = new Uint8Array(v.W * v.H), cut = false) {
  const deep = (g) => (g.path?.rear ? g.path : g).back; // what goes along a line is on it all the way, however it bends
  const first = cut ? [] : pieces.flatMap((g, i) => (g.rear ? [i] : [])).sort((a, b) => deep(pieces[b]) - deep(pieces[a]));
  for (const i of [...first, ...order(pieces).filter((i) => !pieces[i].back)]) {
    const g = pieces[i];
    if (!present(g) || inked(g)) continue;
    const soft = g.empty || g.shape === 'fill';
    const free = soft && Uint8Array.from([!g.empty, ...pieces.map((q) => q.empty || (g.empty ? isIn(g, q) : q.shape === 'fill'))]);
    for (const l of g.loops)
      spans([l.map(([x, y]) => v.px(x, y))], v.W, v.H, (r, a, b) => {
        if (!soft) out.fill(i + 1, r * v.W + a, r * v.W + b + 1);
        else for (let o = r * v.W + a; o <= r * v.W + b; o++) if (free[out[o]]) out[o] = i + 1;
      });
  }
  return out;
}
