// Outlines on the page: closed loops of points, counter-clockwise, y up. Nothing here knows about pictures or 3D.
const RAD = Math.PI / 180;
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const arc = (cx, cy, rx, ry, from, to, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(from, to, i / n) * RAD;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
export function box(x0, y0, x1, y1, corner = 0, n = 6) {
  const r = Math.min(corner, (x1 - x0) / 2, (y1 - y0) / 2);
  if (!(r > 0)) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return [...arc(x1 - r, y0 + r, r, r, -90, 0, n), ...arc(x1 - r, y1 - r, r, r, 0, 90, n), ...arc(x0 + r, y1 - r, r, r, 90, 180, n), ...arc(x0 + r, y0 + r, r, r, 180, 270, n)];
}
export const oval = (cx, cy, w, h, n = 48) => arc(cx, cy, w / 2, h / 2, 0, 360, n).slice(0, -1);

/** A soft line through all the points (Catmull-Rom, centripetal, so it never loops). */
export function curve(points, closed, per = 6) {
  const n = points.length;
  if (n < 3) return points;
  const beyond = (a, b) => a.map((c, d) => 2 * c - b[d]);
  const at = (i) => (closed ? points[(i + n) % n] : i < 0 ? beyond(points[0], points[1]) : i >= n ? beyond(points[n - 1], points[n - 2]) : points[i]);
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t = [0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.max(1e-6, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])));
    const along = (a, b, i, j, u) => (a * (t[j] - u) + b * (u - t[i])) / (t[j] - t[i]);
    for (let k = 0; k < per; k++) {
      const u = mix(t[1], t[2], k / per);
      out.push(p[0].map((_, d) => {
        const b = along(p[1][d], p[2][d], 1, 2, u);
        return along(along(along(p[0][d], p[1][d], 0, 1, u), b, 0, 2, u), along(b, along(p[2][d], p[3][d], 2, 3, u), 1, 3, u), 1, 2, u);
      }));
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}
/** A soft outline through all its points, but a foot stays flat: two neighbours that are the lowest and equally low. */
export function soft(points, per) {
  const low = Math.min(...points.map((p) => p[1]));
  const near = low + 1e-3 * (Math.max(...points.map((p) => p[1])) - low);
  const i = points.findIndex((p, k) => p[1] < near && points[(k + 1) % points.length][1] < near);
  return i < 0 ? curve(points, true, per) : curve([...points.slice(i + 1), ...points.slice(0, i + 1)], false, per);
}

/** At each point of a line, how its left edge lies there if the line is 1 wide to that side: corners are mitred. */
export function bends(run) {
  const way = (a, b) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  };
  return run.map((p, i) => {
    const u = i ? way(run[i - 1], p) : way(p, run[1]);
    const v = i + 1 < run.length ? way(p, run[i + 1]) : u;
    const m = [-(u[1] + v[1]), u[0] + v[0]];
    const d = Math.hypot(...m) || 1;
    const k = Math.min(2, 1 / Math.max(0.3, (m[0] * -u[1] + m[1] * u[0]) / d)) / d;
    return [m[0] * k, m[1] * k];
  });
}
/** The outline of a line that is `wide` wide. Its ends are flat. */
export function ribbon(run, wide) {
  const side = bends(run);
  const edge = (r) => run.map(([x, y], i) => [x + side[i][0] * r, y + side[i][1] * r]);
  return [...edge(-wide / 2), ...edge(wide / 2).reverse()];
}

/** Of many points which ones lie nearer than `reach` to a place: gives beside(p), their numbers from the first to the last. */
export function finder(points, reach) {
  const cells = new Map();
  const of = (c) => Math.floor(c / reach);
  points.forEach(([x, y], i) => {
    const key = `${of(x)} ${of(y)}`;
    if (cells.has(key)) cells.get(key).push(i);
    else cells.set(key, [i]);
  });
  return ([x, y]) => {
    const found = [];
    for (let a = of(x) - 1; a <= of(x) + 1; a++) for (let b = of(y) - 1; b <= of(y) + 1; b++) for (const i of cells.get(`${a} ${b}`) ?? []) if (Math.hypot(points[i][0] - x, points[i][1] - y) < reach) found.push(i);
    return found.sort((a, b) => a - b);
  };
}
/** How far along its way each point of a line is. */
export function ways(run) {
  let sum = 0;
  return run.map(([x, y], i) => (sum += i ? Math.hypot(x - run[i - 1][0], y - run[i - 1][1]) : 0));
}
/** The point a share t of the way along a line. */
export function pointAlong(run, t) {
  const far = run.slice(1).map((p, i) => Math.hypot(p[0] - run[i][0], p[1] - run[i][1]));
  let left = t * far.reduce((a, b) => a + b, 0);
  for (let i = 0; i < far.length; i++) {
    if (left > far[i] && i < far.length - 1) {
      left -= far[i];
      continue;
    }
    const k = left / (far[i] || 1);
    return run[i].map((c, d) => c + (run[i + 1][d] - c) * k);
  }
}

// ---- What an outline is behind the page
/** How far something round reaches one way, v from its middle the other way; r: how far its flat sides, or all of it, are from the middle.
 *  sides: so many flat ones, none for a true circle. deep: it is asked how far back it goes, else how far to the side. */
export function chord(sides, r, v, deep) {
  if (!sides) return Math.sqrt(Math.max(0, r * r - v * v));
  let far = Infinity;
  for (let i = 0; i < sides; i++) {
    const a = (2 * Math.PI * i) / sides;
    const [to, off] = deep ? [Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a)];
    if (to > 1e-6) far = Math.min(far, (r - v * off) / to);
  }
  return Math.max(0, far);
}
/** How far a place is from the middle of something round, u to the side and w back: as far as the flat side that it lies on, if it has sides. */
export function ringAt(sides, u, w) {
  if (!sides) return Math.sqrt(u ** 2 + w * w);
  let far = 0;
  for (let i = 0; i < sides; i++) far = Math.max(far, u * Math.cos((2 * Math.PI * i) / sides) + w * Math.sin((2 * Math.PI * i) / sides));
  return far;
}
const bags = new WeakMap();
/** An outline blown up like a bag. Of places along it: p, the way out n, and r (evened, near and own), how large the largest circle is that lies in the outline
 *  and touches it there. From p a quarter of such a circle goes back, to the middle of it: so a thing is as deep everywhere as it is wide. */
export const bag = (l) => bagged(l).ring;
function bagged(l) {
  if (!bags.has(l)) bags.set(l, { ring: blown(l), deep: null });
  return bags.get(l);
}
function blown(l) {
  const next = (i, all) => all[(i + 1) % all.length];
  const long = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const most = l.reduce((sum, p, i) => sum + long(p, next(i, l)), 0) / 60;
  // Not more places than it needs: one after each little turn or stretch, and on a long side some on the way.
  let turn = Infinity;
  let run = 0;
  const kept = l.filter((p, i) => {
    const [a, b] = [l.at(i - 1), next(i, l)];
    turn += Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / (long(a, p) * long(p, b) || 1);
    run += long(a, p);
    if (turn < 0.1 && run < most) return false;
    turn = run = 0;
    return true;
  });
  const dots = kept.flatMap((p, i) => {
    const n = Math.ceil(long(p, next(i, kept)) / most);
    return Array.from({ length: n }, (_, k) => [0, 1].map((d) => mix(p[d], next(i, kept)[d], k / n)));
  });
  const out = dots.map((p, i) => {
    const [a, b] = [dots.at(i - 1), next(i, dots)].map((q, k) => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return k ? [(q[1] - p[1]) / d, (p[0] - q[0]) / d] : [(p[1] - q[1]) / d, (q[0] - p[0]) / d];
    });
    const d = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    return { p, n: [(a[0] + b[0]) / d, (a[1] + b[1]) / d] };
  });
  const [xs, ys] = [0, 1].map((d) => Float64Array.from(dots, (p) => p[d])); // every place asks all others
  for (const o of out) {
    const [x, y] = o.p;
    const [nx, ny] = o.n;
    let r = Infinity;
    for (let i = 0; i < xs.length; i++) {
      const dx = xs[i] - x;
      const dy = ys[i] - y;
      const in_ = -dx * nx - dy * ny;
      if (in_ > 1e-4 * most) r = Math.min(r, (dx * dx + dy * dy) / (2 * in_));
    }
    o.r = r === Infinity ? 0 : r;
  }
  // From one place to the next the circle can be much larger all at once, and there would be a step in the bag. So each takes after those
  // beside it, but hardly grows by that: in a narrow tip there is no room, and the way in would come out again on the other side.
  // own: as it was. near: evened too, but never more than its own. Near the outline that counts, or the ways in from two places would cross there.
  const n = out.length;
  const by = Math.max(1, Math.round(n / 16));
  const evened = (all) => {
    let sum = 0;
    for (let k = -by; k <= by; k++) sum += all.at(k % n);
    return all.map((_, i) => {
      const mean = sum / (2 * by + 1);
      sum += all[(i + by + 1) % n] - all.at((i - by) % n);
      return mean;
    });
  };
  const own = out.map((o) => o.r);
  const least = own.map((r, i) => {
    for (let k = i - by; k <= i + by; k++) r = Math.min(r, own.at(k % n));
    return r;
  });
  const near = evened(least);
  evened(evened(own)).forEach((r, i) => Object.assign(out[i], { r: Math.min(r, ROOM * own[i]), near: near[i], own: own[i] }));
  return out;
}
const ROOM = 1.3; // so many times its own circle at most
const GRID = 44;
/** A bag as a landscape: the square of how deep it is (deep), and how that rises to the right and up, at places in rows and columns over it. */
function landscape(l) {
  const [x0, y0, x1, y1] = bounds([l]);
  const [w, h] = [x1 - x0, y1 - y0].map((c) => c / (GRID - 5) || 1);
  const size = GRID * GRID;
  let deep = new Float64Array(size).fill(-Infinity);
  for (const { p, n, own: r } of bag(l)) {
    const [a, b] = [p[0] - n[0] * r - x0 + 2 * w, p[1] - n[1] * r - y0 + 2 * h];
    for (let j = 0, o = 0; j < GRID; j++) {
      const left = r * r - (j * h - b) ** 2;
      for (let i = 0; i < GRID; i++, o++) {
        const d = left - (i * w - a) ** 2;
        if (d > deep[o]) deep[o] = d;
      }
    }
  }
  /** Of every place what those before and after it give: beside it (step 1), or below and above (step GRID). At the edge the last one counts again. */
  const beside = (from, step, each) => {
    const to = new Float64Array(size);
    for (let o = 0; o < size; o++) {
      const at = step === 1 ? o % GRID : (o / GRID) | 0;
      to[o] = each(from[at ? o - step : o], from[o], from[at < GRID - 1 ? o + step : o]);
    }
    return to;
  };
  // Where the circles of two sides meet there is a fold. Nothing that grew has one. But a narrow tip would be gone with it, so of that most is kept.
  const sharp = deep;
  const soft = (a, b, c) => (a + 2 * b + c) / 4;
  for (let pass = 0; pass < 4; pass++) deep = beside(beside(deep, 1, soft), GRID, soft);
  deep = deep.map((d, o) => Math.max(d, 0.8 * sharp[o]));
  const rise = (a, b, c) => (c - a) / 4; // half of it: so much does half the square rise
  const [right, up] = [beside(deep, 1, rise), beside(deep, GRID, rise)];
  return { x: x0 - 2 * w, y: y0 - 2 * h, w, h, deep, right, up, most: Math.sqrt(deep.reduce((a, b) => Math.max(a, b), 1e-12)) };
}
/** What a landscape has at a place. */
function lookUp(from, { x, y, w, h }, px, py) {
  const a = Math.max(0, Math.min(GRID - 1.001, (px - x) / w));
  const b = Math.max(0, Math.min(GRID - 1.001, (py - y) / h));
  const [i, j] = [a | 0, b | 0];
  const o = j * GRID + i;
  const low = from[o] + (from[o + 1] - from[o]) * (a - i);
  return low + (from[o + GRID] + (from[o + GRID + 1] - from[o + GRID]) * (a - i) - low) * (b - j);
}
const landOf = (l) => (bagged(l).deep ??= landscape(l));
/** How deep a bag is at a place on the page; and at its deepest. */
export function bagAt(loops, x, y) {
  let most = 0;
  for (const l of loops) most = Math.max(most, lookUp(landOf(l).deep, landOf(l), x, y));
  return Math.sqrt(most);
}
export const deepest = (loops) => loops.reduce((m, l) => Math.max(m, landOf(l).most), 1e-6);
/** The way out of a bag there, behind the page: [right, up, back], as long as it comes. squash: how deep it is, for how wide. */
export function outOf(l, x, y, squash) {
  const land = landOf(l);
  return [(-lookUp(land.right, land, x, y) * squash) / land.w, (-lookUp(land.up, land, x, y) * squash) / land.h, Math.sqrt(Math.max(0, lookUp(land.deep, land, x, y)))];
}

export const area = (l) => l.reduce((s, p, i) => s + p[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * p[1], 0) / 2;
export const wind = (l) => (area(l) < 0 ? [...l].reverse() : l);
export function inside(l, x, y) {
  let c = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const [xi, yi] = l[i];
    const [xj, yj] = l[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** left, bottom, right, top */
export function bounds(loops) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const l of loops)
    for (const [x, y] of l) {
      if (x < b[0]) b[0] = x;
      if (y < b[1]) b[1] = y;
      if (x > b[2]) b[2] = x;
      if (y > b[3]) b[3] = y;
    }
  return b;
}
/** The lowest and the highest point of an outline above a place x. */
export function reach(l, x) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < l.length; i++) {
    const [ax, ay] = l[i];
    const [bx, by] = l[(i + 1) % l.length];
    if (Math.min(ax, bx) > x || Math.max(ax, bx) < x) continue;
    const y = ax === bx ? [ay, by] : [mix(ay, by, (x - ax) / (bx - ax))];
    lo = Math.min(lo, ...y);
    hi = Math.max(hi, ...y);
  }
  return [lo, hi];
}
/** A round outline whose halves differ a little, made the same on both sides of its line: halfway between them. lie: that line is level. */
export function evened(l, axis, lie) {
  const pts = lie ? l.map(([x, y]) => [y, x]) : l; // [across the line, along it]
  const along = [...new Set(pts.map((p) => p[1]))].sort((a, b) => a - b);
  const right = [];
  // Which sides run through each stretch between two heights: a long outline has many of both.
  const rank = new Map(along.map((h, i) => [h, i]));
  const through = along.map(() => []);
  pts.forEach((p, k) => {
    const q = pts[(k + 1) % pts.length];
    const [i, j] = [rank.get(p[1]), rank.get(q[1])];
    for (let n = Math.min(i, j) + 1; n <= Math.max(i, j); n++) through[n].push([p, q]);
  });
  for (let i = 1; i < along.length; i++) {
    const [a, b] = [along[i - 1], along[i]];
    // Between two corners both halves run straight, so two places on the way tell how wide it is at the ends.
    const wide = [0.25, 0.75].map((t) => {
      const h = mix(a, b, t);
      const at = through[i].flatMap(([p, q]) => (p[1] > h !== q[1] > h ? [mix(p[0], q[0], (h - p[1]) / (q[1] - p[1]))] : []));
      return at.length > 2 ? NaN : (Math.max(axis, ...at) - Math.min(axis, ...at)) / 2;
    });
    if (wide.some(Number.isNaN)) return l; // more than one stretch across: no simple bowl or bottle
    right.push([axis + Math.max(0, wide[0] - (wide[1] - wide[0]) / 2), a], [axis + Math.max(0, wide[1] + (wide[1] - wide[0]) / 2), b]);
  }
  const all = [...right, ...right.map(([r, h]) => [2 * axis - r, h]).reverse()];
  const out = all.filter((p, i) => Math.hypot(p[0] - all.at(i - 1)[0], p[1] - all.at(i - 1)[1]) > 1e-6);
  return wind(lie ? out.map(([r, h]) => [h, r]) : out);
}
/** What of an outline lies under a level y: what a liquid fills. */
export function under(l, y) {
  const out = [];
  for (let i = 0; i < l.length; i++) {
    const a = l[i];
    const b = l[(i + 1) % l.length];
    if (a[1] <= y) out.push(a);
    if (a[1] <= y !== b[1] <= y) out.push([mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])), y]);
  }
  return out;
}
