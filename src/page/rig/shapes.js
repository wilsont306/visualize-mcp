// The solids the parts of a 3D model are made of, as closed surfaces with their faces outward: one skin stretched over
// rows of points (a turned body, a bent bar, a wire along a path, a screw's thread), and what fits them to a box.
// Points are plain [x, y, z]. THREE is the page's global.

const { PI, abs, cos, hypot, max, min, sin } = Math;
const TAU = 2 * PI;

// ---------- how fine ----------

// A model of many parts is made of fewer pieces: what is made inside of finely(share, make) has only that share of them, round and
// along. fewer: so many of a number, and never less than least.
let share = 1;
export function finely(much, make) {
  share = much;
  try {
    return make();
  } finally {
    share = 1;
  }
}
export const fewer = (n, least) => max(min(n, least), Math.round(n * share));

// ---------- one skin over rows of points ----------

// Rows of equally many points, each row a closed round, joined to a solid. A row of one point is a tip. The first and the
// last row are closed with a flat end, or joined to each other where ring is set.
export function loft(rows, { ring = false } = {}) {
  const pos = [];
  const starts = [];
  for (const row of rows) {
    starts.push(pos.length / 3);
    for (const p of row) pos.push(p[0], p[1], p[2]);
  }
  const index = [];
  const face = (a, b, c) => a !== b && b !== c && a !== c && index.push(a, b, c);
  const join = (i, j) => {
    const n = max(rows[i].length, rows[j].length);
    const at = (row, k) => starts[row] + (rows[row].length === 1 ? 0 : k % n);
    for (let k = 0; k < n; k++) {
      face(at(i, k), at(j, k), at(i, k + 1));
      face(at(i, k + 1), at(j, k), at(j, k + 1));
    }
  };
  for (let i = 0; i + 1 < rows.length; i++) join(i, i + 1);
  if (ring) join(rows.length - 1, 0);
  else {
    for (const [i, turned] of [[0, false], [rows.length - 1, true]]) {
      const row = rows[i];
      if (row.length === 1) continue;
      const middle = pos.length / 3;
      pos.push(...[0, 1, 2].map((a) => row.reduce((sum, p) => sum + p[a], 0) / row.length));
      row.forEach((_, k) => {
        const a = starts[i] + k;
        const b = starts[i] + ((k + 1) % row.length);
        if (turned) face(middle, b, a);
        else face(middle, a, b);
      });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return outward(geo);
}

// How much space a closed surface holds: below 0 where its faces look inward.
export function volume(geo) {
  const p = geo.attributes.position.array;
  const at = geo.index ? geo.index.array : p.map((_, i) => i).subarray(0, p.length / 3);
  let sum = 0;
  for (let i = 0; i < at.length; i += 3) {
    const [a, b, c] = [at[i] * 3, at[i + 1] * 3, at[i + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return sum / 6;
}

function outward(geo) {
  if (volume(geo) < 0) {
    const at = geo.index.array;
    for (let i = 0; i < at.length; i += 3) [at[i + 1], at[i + 2]] = [at[i + 2], at[i + 1]];
  }
  return geo;
}

// Several solids of one paint as one, so that they are drawn at once.
export function merged(...geos) {
  const all = geos.flat().filter(Boolean);
  if (all.length === 1) return all[0];
  const pos = [];
  const index = [];
  for (const g of all) {
    const from = pos.length / 3;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
    if (g.index) for (const i of g.index.array) index.push(from + i);
    else for (let i = 0; i < p.count; i++) index.push(from + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return geo;
}

// Moves and stretches the solids of a part together, so that they fill its box to the last bit.
export function fit(geos, [x, y, z]) {
  const box = new THREE.Box3();
  for (const g of geos) box.union(new THREE.Box3().setFromBufferAttribute(g.attributes.position));
  const mid = box.getCenter(new THREE.Vector3());
  const now = box.getSize(new THREE.Vector3());
  for (const g of geos) g.translate(-mid.x, -mid.y, -mid.z).scale(x / now.x, y / now.y, z / now.z);
  return geos;
}

// ---------- outlines ----------

// An outline [a, b, radius?] with its corners rounded, each by its own radius (or as much of it as there is room for).
export function rounded(points, { closed = false, steps: most = 4 } = {}) {
  const steps = fewer(most, 1);
  const n = points.length;
  return points.flatMap((p, i) => {
    const r = p[2] ?? 0;
    if (!r || (!closed && (i === 0 || i === n - 1))) return [[p[0], p[1]]];
    const way = (q) => {
      const l = hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return { l, x: (q[0] - p[0]) / l, y: (q[1] - p[1]) / l };
    };
    const a = way(points[(i + n - 1) % n]);
    const b = way(points[(i + 1) % n]);
    const half = Math.acos(max(-1, min(1, a.x * b.x + a.y * b.y))) / 2;
    if (half > 1.55) return [[p[0], p[1]]];
    const back = min(r / Math.tan(half), a.l * 0.49, b.l * 0.49); // from the corner to where the round begins
    const radius = back * Math.tan(half);
    const [mx, my] = [a.x + b.x, a.y + b.y];
    const ml = hypot(mx, my) || 1;
    const far = radius / sin(half);
    const [cx, cy] = [p[0] + (mx / ml) * far, p[1] + (my / ml) * far];
    const from = Math.atan2(p[1] + a.y * back - cy, p[0] + a.x * back - cx);
    let turn = Math.atan2(p[1] + b.y * back - cy, p[0] + b.x * back - cx) - from;
    turn -= TAU * Math.round(turn / TAU);
    return Array.from({ length: steps + 1 }, (_, k) => [cx + radius * cos(from + (turn * k) / steps), cy + radius * sin(from + (turn * k) / steps)]);
  });
}

// A rectangle w wide and h high with round corners, as a closed round of points about the middle.
export function roundRect(w, h, r, steps = 4) {
  const q = min(r, w / 2.001, h / 2.001);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], c) =>
    Array.from({ length: steps + 1 }, (_, k) => {
      const a = ((c + k / steps) * PI) / 2;
      return [sx * (w / 2 - q) + q * cos(a), sy * (h / 2 - q) + q * sin(a)];
    }));
}

// ---------- solids ----------

// A bar along x with round edges. Its two ends are rounded too, or cut off flat where another bar goes on.
export function bar(w, h, d, r, { left = true, right = true, steps: most = 3 } = {}) {
  const steps = fewer(most, 1);
  const q = min(r, w / 2.01, h / 2.01, d / 2.01);
  const row = (x, inset) => roundRect(d - 2 * inset, h - 2 * inset, max(q - inset, q * 0.02), steps).map(([z, y]) => [x, y, z]);
  const round = Array.from({ length: steps + 1 }, (_, k) => {
    const a = (k / steps) * (PI / 2);
    return [q * (1 - sin(a)), q * (1 - cos(a))]; // how far in from the end, how much smaller
  }).reverse();
  const start = left ? round.map(([x, inset]) => row(-w / 2 + x, q - inset === 0 ? inset : inset)) : [row(-w / 2, 0)];
  const end = right ? [...round].reverse().map(([x, inset]) => row(w / 2 - x, inset)) : [row(w / 2, 0)];
  return loft([...start, ...end]);
}

// A body turned on a lathe about y: its outline [radius, y] from the bottom to the top, or closed for a ring.
export function turned(outline, { segs: most = 48, ring = false } = {}) {
  const segs = fewer(most, 12);
  return loft(outline.map(([r, y]) => (r < 1e-6 ? [[0, y, 0]] : around(segs, (a) => [r * cos(a), y, r * sin(a)]))), { ring });
}
const around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));

// What is turned about y, laid so that it faces z.
export const facing = (geo) => geo.rotateX(PI / 2);

// A band round z between two radii, deep in z, with round edges: whole, or from one angle to another. Its two ends are rounded
// too, or cut off flat where another band goes on.
export function band(r0, r1, deep, round, { from = 0, to = TAU, first = true, last = true, segs: most = 72 } = {}) {
  const segs = fewer(most, 24);
  const mid = (r0 + r1) / 2;
  const wide = r1 - r0;
  const q = min(round, wide / 2.01, deep / 2.01);
  const row = (a, inset) => roundRect(wide - 2 * inset, deep - 2 * inset, max(q - inset, q * 0.02), fewer(3, 1)).map(([r, z]) => [(mid + r) * cos(a), (mid + r) * sin(a), z]);
  const whole = to - from > TAU - 1e-6;
  if (whole) return loft(around(segs, (a) => row(a, 0)), { ring: true });
  const n = max(2, Math.ceil((segs * (to - from)) / TAU));
  const off = min(q / mid, (to - from) / 4);
  const ends = [[0, q], [0.076, 0.617 * q], [0.293, 0.293 * q], [0.617, 0.076 * q], [1, 0]]; // a quarter round
  return loft([
    ...(first ? ends.map(([u, inset]) => row(from + off * u, inset)) : [row(from, 0)]),
    ...Array.from({ length: n - 1 }, (_, i) => row(from + off + ((to - from - 2 * off) * (i + 1)) / n, 0)),
    ...(last ? [...ends].reverse().map(([u, inset]) => row(to - off * u, inset)) : [row(to, 0)]),
  ]);
}

// A round wire through points close to each other. Its ends are cut flat with the edge taken off.
export function wire(points, r, { sides: most = 8, closed = false } = {}) {
  const sides = fewer(most, 4);
  const n = points.length;
  const unit = (v) => {
    const l = hypot(...v) || 1;
    return v.map((c) => c / l);
  };
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const way = points.map((_, i) => unit(minus(points[closed ? (i + 1) % n : min(n - 1, i + 1)], points[closed ? (i + n - 1) % n : max(0, i - 1)])));
  // the first side of the wire is any square to its way; each next one is the last, turned as little as can be
  const least = [0, 1, 2].reduce((a, b) => (abs(way[0][b]) < abs(way[0][a]) ? b : a));
  let side = unit(cross(way[0], [0, 1, 2].map((i) => (i === least ? 1 : 0))));
  const row = (p, t, thick) => {
    const up = cross(t, side);
    return around(sides, (a) => [0, 1, 2].map((i) => p[i] + thick * (cos(a) * side[i] + sin(a) * up[i])));
  };
  const rows = [];
  points.forEach((p, i) => {
    const t = way[i];
    const along = side[0] * t[0] + side[1] * t[1] + side[2] * t[2];
    side = unit(minus(side, t.map((c) => c * along)));
    if (closed || (i > 0 && i < n - 1)) return rows.push(row(p, t, r));
    const inward = i ? -1 : 1;
    const edge = [row(p, t, r * 0.72), row(p.map((c, k) => c + inward * t[k] * r * 0.28), t, r)];
    rows.push(...(i ? edge.reverse() : edge));
  });
  return loft(rows, { ring: closed });
}

// A screw's thread about y, from low to high: right-handed, crest and root by turns, its first turn running out to a
// plain end of radius `tip`, its last one into a neck of the crest's width. soft: round like a bulb's, not cut sharp.
export function thread({ low, high, root, crest, tip = root, pitch, segs: most = 28, soft = false, run = pitch }) {
  const segs = fewer(most, 12);
  const per = soft ? 6 : 2;
  const turns = (high - low) / pitch;
  const shape = (u) => (soft ? 0.5 + 0.5 * cos(u * TAU) : 1 - abs((((u % 1) + 1) % 1) * 2 - 1));
  const rows = [];
  for (let j = -per - 1; j <= Math.ceil(turns * per) + 1; j++) {
    rows.push(around(segs, (a, i) => {
      const u = j / per + i / segs;
      const y = max(low, min(high, low + u * pitch));
      let r = root + (crest - root) * shape(u + (soft ? 0 : 0.5));
      r = min(r, tip + ((y - low) / (run * 0.6)) * (crest - tip + 1e-9)); // the point is taken off
      r = max(r, crest - ((high - y) / (run * 0.5)) * (crest - root));
      return [r * sin(a), y, r * cos(a)];
    }));
  }
  // The rows wind round as one: after a whole turn a row goes on as the next but `per` one.
  const pos = [];
  const index = [];
  const count = rows.length;
  for (const row of rows) for (const p of row) pos.push(...p);
  const at = (j, i) => (i < segs ? j * segs + i : min(count - 1, j + per) * segs + (i - segs));
  const here = (k) => [pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]];
  const same = (a, b) => hypot(...here(a).map((c, k) => c - here(b)[k])) < 1e-7 * max(1, crest);
  const face = (a, b, c) => !same(a, b) && !same(b, c) && !same(a, c) && index.push(a, b, c);
  for (let j = 0; j + 1 < count; j++) {
    for (let i = 0; i < segs; i++) {
      face(at(j, i), at(j, i + 1), at(j + 1, i));
      face(at(j, i + 1), at(j + 1, i + 1), at(j + 1, i));
    }
  }
  // the two ends, flat
  for (const [y, r, up] of [[low, tip, false], [high, crest, true]]) {
    const first = pos.length / 3;
    pos.push(0, y, 0);
    for (let i = 0; i < segs; i++) pos.push(r * sin((i / segs) * TAU), y, r * cos((i / segs) * TAU));
    for (let i = 0; i < segs; i++) {
      const [a, b] = [first + 1 + i, first + 1 + ((i + 1) % segs)];
      if (up) index.push(first, a, b);
      else index.push(first, b, a);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return outward(geo);
}

// A flat plate about z with round holes [x, y, radius] in it, between two radii.
export function plate(r0, r1, deep, holes, { segs: most = 48 } = {}) {
  const segs = fewer(most, 16);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r1, 0, TAU, false);
  for (const [x, y, r] of [[0, 0, r0], ...holes]) {
    const hole = new THREE.Path();
    hole.absarc(x, y, r, 0, TAU, true);
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: Math.round(segs / 2) });
  geo.translate(0, 0, -deep / 2);
  for (const name of ['uv', 'normal']) geo.deleteAttribute(name);
  return geo;
}

// A ball that fills a box.
export function ball([x, y, z], most = 48) {
  const rows = fewer(most / 2, 8);
  const segs = 2 * rows;
  return turned(Array.from({ length: rows + 1 }, (_, i) => {
    const a = (i / rows - 0.5) * PI;
    return [i % rows ? 0.5 * cos(a) : 0, 0.5 * sin(a)];
  }), { segs }).scale(x, y, z);
}
