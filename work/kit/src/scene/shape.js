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
  const beyond = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const at = (i) => (closed ? points[(i + n) % n] : i < 0 ? beyond(points[0], points[1]) : i >= n ? beyond(points[n - 1], points[n - 2]) : points[i]);
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t = [0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.max(1e-6, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])));
    const along = (a, b, ta, tb, u) => [0, 1].map((d) => (a[d] * (tb - u) + b[d] * (u - ta)) / (tb - ta));
    for (let k = 0; k < per; k++) {
      const u = mix(t[1], t[2], k / per);
      const [a, b, c] = [0, 1, 2].map((j) => along(p[j], p[j + 1], t[j], t[j + 1], u));
      out.push(along(along(a, b, t[0], t[2], u), along(b, c, t[1], t[3], u), t[1], t[2], u));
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
  for (let i = 1; i < along.length; i++) {
    const [a, b] = [along[i - 1], along[i]];
    // Between two corners both halves run straight, so two places on the way tell how wide it is at the ends.
    const wide = [0.25, 0.75].map((t) => {
      const h = mix(a, b, t);
      const at = pts.flatMap((p, k) => {
        const q = pts[(k + 1) % pts.length];
        return p[1] > h !== q[1] > h ? [mix(p[0], q[0], (h - p[1]) / (q[1] - p[1]))] : [];
      });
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
