// A lesson's diagram, drawn by hand in SVG: the model names a few shapes in a coordinate box and labels some of them;
// this traces each shape as a pencil line that wavers, overshoots its start and is gone over twice, shades regions
// with hatching, and writes each label in its shape, or by it with a leader line into it. The same diagram can be drawn
// again with other shapes lit (a step, a flashcard) or with some labels swapped for numbers (a label quiz). It is drawn
// a pixel for a pixel: the labels are the page's small text at every width, and the shapes take the room they leave.
import { rng, noise1, hashSeed } from './sketch/random.js';

const NS = 'http://www.w3.org/2000/svg';
const ASIDE = 7; // how wide a label in a side margin may be, in lines of its text
const OVER = 11; // and one above or below its shape, where two fit side by side in the column
const EDGE = 8; // px round the shapes, whose corners the hand runs past, and from a shape to a label above or below it
const CLEAR = 6; // px the words keep off every outline
const GAP = 14; // px from the shapes to a label in a margin, and between two labels side by side
const NEAR = 4; // px between two labels one above the other, and from the words to a leader line
const GROWN = 3; // how many times bigger the shapes may be than their lesson's own view would draw them
// The page's small text, about, until there is a page to measure it in: a line's height, how far down it the letters
// stand, and how wide some words are.
const PLAIN = { line: 20, base: 15, width: (words) => words.length * 7.3 };
let uid = 0;

const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

// Words into lines no wider than most px (a longer word keeps its own line), and as even as they go: the narrowest lines
// that are no more of them.
function wrap(text, most, width) {
  const words = text.split(/\s+/).filter(Boolean);
  const into = (px) => {
    const lines = [];
    for (const word of words) {
      const longer = `${lines.at(-1)} ${word}`;
      if (lines.length && width(longer) <= px) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines;
  };
  let lines = into(most);
  for (let px = most - 4, less; (less = into(px)).length === lines.length && px > 0; px -= 4) lines = less;
  return lines;
}

// The ideal outline of a shape, as dense points in px, before the hand gets at it. closed: it comes back to its start.
function outline(s, S) {
  const P = ([x, y]) => [x * S, y * S];
  const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  if (s.kind === 'circle' || s.kind === 'ellipse') {
    const [cx, cy] = P(s.at);
    const [rx, ry] = s.kind === 'circle' ? [s.r * S, s.r * S] : [s.r[0] * S, s.r[1] * S];
    const n = Math.max(24, Math.ceil((rx + ry) / 3));
    return { pts: arc(cx, cy, rx, ry, 0, Math.PI * 2, n).slice(0, -1), closed: true };
  }
  if (s.kind === 'rect') {
    const [x, y] = P(s.at);
    const [w, h] = [s.size[0] * S, s.size[1] * S];
    const r = Math.min((s.corner ?? 0) * S, w / 2, h / 2);
    if (r < 1) return { pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], closed: true, corners: true };
    const q = Math.PI / 2;
    return {
      pts: [
        ...arc(x + w - r, y + r, r, r, -q, 0, 6),
        ...arc(x + w - r, y + h - r, r, r, 0, q, 6),
        ...arc(x + r, y + h - r, r, r, q, 2 * q, 6),
        ...arc(x + r, y + r, r, r, 2 * q, 3 * q, 6),
      ],
      closed: true,
    };
  }
  const pts = s.points.map(P);
  const closed = s.kind === 'region' || Boolean(s.closed);
  if (!s.curve || pts.length < 3) return { pts, closed, corners: true };
  // Catmull-Rom through the points.
  const ring = closed ? [pts.at(-1), ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts.at(-1)];
  const out = [];
  for (let i = 1; i < ring.length - 2; i++) {
    const [p0, p1, p2, p3] = [ring[i - 1], ring[i], ring[i + 1], ring[i + 2]];
    for (let k = 0; k < 10; k++) {
      const t = k / 10;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  if (!closed) out.push(pts.at(-1));
  return { pts: out, closed };
}

// The box round some points: [left, top, right, bottom].
const extent = (pts) => [Math.min, Math.max].flatMap((end) => [0, 1].map((d) => end(...pts.map((p) => p[d]))));

// The diagram without the blank its lesson left round the shapes, as the labels have room of their own here. The shapes
// are measured as they are drawn: a curve runs past its points.
function trimmed(block) {
  const [x0, y0, x1, y1] = extent(block.shapes.flatMap((s) => outline(s, 1).pts));
  const [w, h] = [Math.max(x1 - x0, block.view[0] / GROWN), Math.max(y1 - y0, block.view[1] / GROWN)];
  const move = ([x, y]) => [x - (x0 + x1 - w) / 2, y - (y0 + y1 - h) / 2];
  return { ...block, view: [w, h], shapes: block.shapes.map((s) => (s.points ? { ...s, points: s.points.map(move) } : { ...s, at: move(s.at) })) };
}

// Points spaced about every `step` px along a polyline.
function resample(pts, step = 5) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// One pass of the pencil along the points: it wavers sideways, and a closed outline runs on a little past its start.
function stroke(points, closed, rand, wobble) {
  let pts = closed ? [...points, points[0]] : points;
  pts = resample(pts);
  if (closed) {
    const over = Math.min(pts.length - 1, Math.max(2, Math.round(pts.length * 0.06)));
    pts = [...pts, ...pts.slice(1, over + 1)];
  }
  const noise = noise1(rand, 61);
  const walk = rand() * 50;
  return pts.map(([x, y], i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = noise(walk + i / 6) * wobble;
    return [x - ((b[1] - a[1]) / len) * off, y + ((b[0] - a[0]) / len) * off];
  });
}

// An outline with sharp corners is drawn an edge at a time, each running a little past its corners, like a ruled box.
function strokes(o, rand) {
  if (!o.corners) return [stroke(o.pts, o.closed, rand, 1.1)];
  const edges = [];
  const n = o.closed ? o.pts.length : o.pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = o.pts[i];
    const b = o.pts[(i + 1) % o.pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const run = (k) => Math.min(4, len * 0.15) * (0.4 + rand() * 0.8) * k;
    const start = i === 0 && !o.closed ? 0 : run(1);
    const end = i === n - 1 && !o.closed ? 0 : run(1);
    edges.push(stroke([[a[0] - ux * start, a[1] - uy * start], [b[0] + ux * end, b[1] + uy * end]], false, rand, 0.8));
  }
  return edges;
}

const d = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const closedD = (pts) => `${d(pts)}Z`;

// The point on a polyline nearest to p.
function nearest(pts, p) {
  let best = pts[0];
  let dist = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
    const q = [a[0] + vx * t, a[1] + vy * t];
    const dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (dd < dist) [dist, best] = [dd, q];
  }
  return best;
}

// ---- Keeping labels off the drawing -------------------------------------------------------------------------------

// Does the segment a-b pass through the box? They overlap, and the box's corners are not all on one side of it.
function segmentHitsBox([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) return false;
  const side = (x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  const [a, b, c, d] = [side(x0, y0), side(x1, y0), side(x0, y1), side(x1, y1)];
  return Math.min(a, b, c, d) <= 0 && Math.max(a, b, c, d) >= 0;
}

// The area of a closed outline, and whether a point is inside it (even-odd rule).
function area(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}
function inside([x, y], pts) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
// The point at a share of an open line's length.
function along(pts, share) {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = lens.reduce((a, b) => a + b, 0) * share;
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] && lens[i] > 0) {
      const t = left / lens[i];
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    left -= lens[i];
  }
  return pts.at(-1);
}
// Where an outline is first and last met by the line across it at v: an upright one (d 0), or a level one (d 1).
function met(pts, d, v) {
  const at = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    if ((a[d] - v) * (b[d] - v) <= 0) at.push(a[1 - d] + (a[d] === b[d] ? 0 : ((b[1 - d] - a[1 - d]) * (v - a[d])) / (b[d] - a[d])));
  }
  return [Math.min(...at), Math.max(...at)];
}

const within = (v, least, most) => Math.min(Math.max(v, least), most);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const boxesMeet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const grow = ([x0, y0, x1, y1], dx, dy = dx) => [x0 - dx, y0 - dy, x1 + dx, y1 + dy];
const apart = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
// Does the line a-b run through a shape, or along its edge?
const through = ([ax, ay], [bx, by], { mid: [mx, my], rough }) =>
  [1, 2, 3, 4, 5, 6, 7, 8, 9].some((k) => inside([(ax + ((bx - ax) * k) / 10) * 0.97 + mx * 0.03, (ay + ((by - ay) * k) / 10) * 0.97 + my * 0.03], rough));
// Do the lines a-b and c-d cross?
function cross([a, b], [c, d]) {
  const turn = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);
}

// ---- Where the labels go ------------------------------------------------------------------------------------------
// A label stands in its shape, or as near it as it can. Each way to set them all out has a price, in px of leader line:
// the length of its lines and, for whatever else makes a drawing harder to read, the length of line that is as bad. The
// cheapest is drawn.
const LAID = 10000; // a label on top of another
const STRUCK = 4000; // a line through a label, and each px that they are too wide for the column
const ASTRAY = 400; // a label in a shape that isn't its own
const THROUGH = 240; // a line through another labelled shape, or along its edge
const NEARER = 40; // a label right by another labelled shape, and farther from its own
const CROSSED = 40; // two lines that cross
const ASKED = 40; // a label on another side than its lesson asked for
const BROKEN = 24; // each line of a label past the fewest
const UNLIKE = 12; // of two shapes of a size, one with its label in it and one with it outside
const ASKEW = 0.4; // each px a line runs aslant, or a label stands aside of its line
const HIGHER = 1; // each px the drawing is taller than a picture
const SMALL = 900; // the shapes at half the size they would have with no labels

const SHARES = [0.5, 0.25, 0.75, 0, 1]; // where along its shape a label stands
const ENDS = [0.5, 0, 1]; // what of the label is there: its middle, or one of its ends
const STEPS = Array.from({ length: 10 }, (_, i) => i * (i + 6)); // px it is moved off, less at a time close by

// Tells at once whether there is ink in a box: a map of it in cells, each with the sum of those above and left of it.
function inkMap(outlines, view) {
  const cell = Math.max(...view) / 400;
  const [nx, ny] = view.map((v) => Math.ceil(v / cell) + 3);
  const at = (i, j) => j * (nx + 1) + i;
  const sum = new Int32Array(at(0, ny + 1));
  for (const pts of outlines) for (const [x, y] of resample(pts, cell / 2)) sum[at(Math.floor(x / cell) + 2, Math.floor(y / cell) + 2)] = 1;
  for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) sum[at(i, j)] += sum[at(i - 1, j)] + sum[at(i, j - 1)] - sum[at(i - 1, j - 1)];
  const corner = (v, n) => within(Math.floor(v / cell) + 1, 0, n);
  return ([x0, y0, x1, y1]) => {
    const [i0, j0, i1, j1] = [corner(x0, nx), corner(y0, ny), corner(x1 + cell, nx), corner(y1 + cell, ny)];
    return sum[at(i1, j1)] - sum[at(i0, j1)] - sum[at(i1, j0)] + sum[at(i0, j0)] > 0;
  };
}

// What the labels go by, in the drawing's own units: every shape with its outline (pts), its box and its middle, and the
// shapes it stands in; for one with a label, also the points round it that the label stands off (rim), by side. The
// label's line runs to the middle of a closed shape if that is clear (seen): well inside it, and neither near the edge of
// another shape nor in one that it stands in only partly. A shape more than twice its size is its ground, and does not
// count. Else, as in a case drawn round its parts, and for an open line, it runs to the rim itself, but not where another
// shape is, or it would be unclear which is meant.
function survey({ shapes, labels = [], view }) {
  const parts = shapes.map((s) => {
    const { pts: open, closed } = outline(s, 1);
    const pts = closed ? [...open, open[0]] : open;
    const box = extent(pts);
    const [w, h] = [box[2] - box[0], box[3] - box[1]];
    const rough = pts.length > 60 ? pts.filter((p, i) => i % 5 === 0) : pts; // enough to tell what is in it
    return { id: s.id, closed, solid: closed && s.style === 'filled', pts, rough, box, w, h, mid: [box[0] + w / 2, box[1] + h / 2], area: closed ? area(pts) : 0, named: labels.some((l) => l.on === s.id) };
  });
  // The shapes each stands in, whole or in part. Those that it only touches, as a table's rows do, are not among them.
  for (const p of parts) {
    const [over, outer] = [new Set(), new Set()];
    for (const q of parts.filter((x) => x !== p && x.closed && boxesMeet(p.box, x.box))) {
      const share = p.rough.filter((pt) => inside(pt.map((v, d) => v + (p.mid[d] - v) * 0.05), q.rough)).length / p.rough.length;
      if (share) over.add(q);
      if (share === 1 && p.area < q.area) outer.add(q);
    }
    Object.assign(p, { over, outer, solid: p.solid || [...outer].some((q) => q.solid) });
  }
  for (const p of parts.filter((q) => q.named)) {
    const others = parts.filter((q) => q !== p);
    p.holds = others.some((q) => q.outer.has(p));
    const covers = (q, a) => q.closed && q.area < p.area && inside(a, q.rough);
    const clear = (q) => distance(nearest(q.pts, p.mid), p.mid) > Math.min(p.w, p.h) / 8;
    p.seen = p.closed && inside(p.mid, p.rough) && clear(p) && others.every((q) => !q.closed || q.area > 2 * p.area || (clear(q) && (p.outer.has(q) || !inside(p.mid, q.rough))));
    const close = Math.max(...view) / 40;
    const alone = (points) => {
      const free = points.filter((a) => !others.some((q) => covers(q, a) || (apart([...a, ...a], q.box) < close && distance(nearest(q.pts, a), a) < close)));
      return p.seen || !free.length ? points : free;
    };
    if (p.closed) {
      const [x0, y0, x1, y1] = p.box;
      const across = SHARES.map((t) => x0 * (1 - t) + x1 * t).map((x) => [x, met(p.pts, 0, x)]);
      const down = SHARES.map((t) => y0 * (1 - t) + y1 * t).map((y) => [y, met(p.pts, 1, y)]);
      p.rim = { above: alone(across.map(([x, [y]]) => [x, y])), below: alone(across.map(([x, [, y]]) => [x, y])), left: alone(down.map(([y, [x]]) => [x, y])), right: alone(down.map(([y, [, x]]) => [x, y])) };
    } else {
      const points = alone(SHARES.slice(0, 3).map((t) => along(p.pts, t)));
      p.rim = { above: points, below: points, left: points, right: points };
    }
  }
  return { parts, inked: inkMap(parts.map((p) => p.pts), view) };
}

// The ways to set some words in lines: in one, in two and so on, each as even as it goes.
function settings(text, type) {
  const ways = [];
  for (let most = type.width(text); ; most = ways.at(-1).w - 1) {
    const lines = wrap(text, most, type.width);
    if (lines.length === ways.at(-1)?.lines.length) return ways; // its longest word goes no narrower
    ways.push({ lines, w: Math.max(0, ...lines.map(type.width)), h: lines.length * type.line });
  }
}

// A label's place in its own shape, at S px a unit: as near the middle as it is clear of all ink and of other shapes.
// None in one that is solid, or has shapes of its own in it.
function placeIn({ part, number, ways }, { parts, inked }, S) {
  if (!part.closed || part.solid || part.holds) return null;
  const others = parts.filter((p) => p !== part && p.closed && !part.outer.has(p));
  for (const way of ways) {
    // Letters are lower than their line, so they have room of their own over and under them. A number's disc has none.
    const [dx, dy] = [way.w / 2 + CLEAR, way.h / 2 + (number ? CLEAR : 0)].map((v) => v / S);
    for (const down of [0.5, 0.4, 0.6, 0.3, 0.7]) {
      for (const across of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const mid = [part.box[0] + part.w * across, part.box[1] + part.h * down];
        if (!inside(mid, part.rough) || inked(grow([...mid, ...mid], dx, dy)) || others.some((p) => inside(mid, p.rough))) continue;
        const [x, y] = [mid[0] * S - way.w / 2, mid[1] * S - way.h / 2];
        return { ...way, side: 'in', box: [x, y, x + way.w, y + way.h], leader: null, cost: 0 };
      }
    }
  }
  return null;
}

// A label's places by its shape, at S px a unit: those clear of ink, the cheapest first (near), and a row for each label
// over and under the drawing, where there is always room (past). across, down: the shapes' size. slack: the px of the
// column that they leave.
function placesBy({ part, side: asked, over, aside }, inked, S, { across, down, slack, line, rows }) {
  const px = ([x, y]) => [x * S, y * S];
  const rim = Object.fromEntries(Object.entries(part.rim).map(([side, points]) => [side, points.map(px)]));
  const place = (way, side, point, x, y) => {
    const box = [x, y, x + way.w, y + way.h];
    const to = part.seen ? px(part.mid) : point;
    // Its line starts at the edge that faces the shape, right across from where it runs to if it can.
    const d = side === 'above' || side === 'below' ? 0 : 1;
    const from = d ? [side === 'left' ? box[2] + NEAR : x - NEAR, within(to[1], y + line / 2, box[3] - line / 2)] : [within(to[0], x + NEAR, box[2] - NEAR), side === 'above' ? box[3] : y];
    const length = part.seen ? Math.min(...rim[side].map((p) => distance(p, from))) : distance(to, from);
    const askew = Math.abs(from[d] - to[d]) + Math.abs((box[d] + box[d + 2]) / 2 - from[d]) / 2;
    return { ...way, side, box, leader: [from, to], cost: length + askew * ASKEW + (asked && asked !== side ? ASKED : 0) + way.more * BROKEN };
  };
  const [near, past] = [[], []];
  const add = (way, side, point, x, y) => {
    if (Math.max(EDGE, -x) + Math.max(EDGE, x + way.w - across) > slack + 0.01) return false;
    if (inked([(x - CLEAR) / S, (y - CLEAR) / S, (x + way.w + CLEAR) / S, (y + way.h + CLEAR) / S])) return false;
    return near.push(place(way, side, point, x, y));
  };
  // The first three clear places on a way out from the shape.
  const walk = (values, at) => values.reduce((found, v) => (found < 3 && at(v) ? found + 1 : found), 0);
  // The points a label may stand off, but for those that are all but the same.
  const points = (side) => rim[side].filter((p, i) => !rim[side].slice(0, i).some((q) => distance(p, q) < 24));
  // x moved so that the label is in the column, whose spare room may be at one side (most: slack) or at both.
  const kept = (x, w, most) => (w > across + 2 * most ? (across - w) / 2 : within(x, -most, across + most - w));
  for (const side of ['above', 'below']) {
    const y = (way, edge, step) => (side === 'above' ? edge - EDGE - step - way.h : edge + EDGE + step);
    for (const way of over) for (const point of points(side)) for (const share of ENDS) {
      const x = point[0] - NEAR - (way.w - 2 * NEAR) * share;
      const ys = STEPS.map((step) => y(way, point[1], step));
      walk(ys, (at) => add(way, side, point, kept(x, way.w, slack - EDGE), at));
    }
    const [[way], [point]] = [over, rim[side]];
    for (let i = 0; i < rows.many; i++) past.push(place(way, side, point, kept(point[0] - way.w / 2, way.w, slack - EDGE), y(way, side === 'above' ? 0 : down, i * rows.high)));
  }
  for (const side of ['left', 'right']) {
    const x = (way, edge, step) => (side === 'left' ? edge - GAP - step - way.w : edge + GAP + step);
    for (const way of aside) for (const point of points(side)) {
      // Among the shapes, or in the margin past them all: level with its point, or a little up or down.
      const xs = STEPS.map((step) => x(way, point[0], step)).filter((v) => v >= -EDGE && v + way.w <= across + EDGE);
      for (const share of ENDS) walk(xs, (at) => add(way, side, point, at, point[1] - way.h * share));
      for (const step of STEPS.flatMap((v) => [v, -v])) add(way, side, point, x(way, side === 'left' ? 0 : across, 0), point[1] - way.h / 2 + step);
    }
  }
  return { near: near.sort((a, b) => a.cost - b.cost), past };
}

// All those places, the cheapest first, once it counts too which shapes the label is in or by, and which its line runs
// through. Words don't show on a solid shape, so none of them is there.
function priced({ part, near, past }, { parts }, S, line) {
  const others = parts.filter((p) => p !== part && p.closed && !part.outer.has(p));
  const places = [];
  for (const place of [...near, ...past]) {
    const box = place.box.map((v) => v / S);
    const [from, to] = place.leader.map((p) => p.map((v) => v / S));
    const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const isIn = (p) => mid.every((v, d) => v > p.box[d] && v < p.box[d + 2]) && inside(mid, p.rough);
    if (parts.some((p) => p.solid && isIn(p))) continue;
    for (const p of others) {
      if (isIn(p)) place.cost += ASTRAY;
      if (!p.named || part.over.has(p)) continue;
      if (segmentHitsBox(from, to, p.box) && through(from, to, p)) place.cost += THROUGH;
      if (apart(box, p.box) < Math.min(line / S, apart(box, part.box))) place.cost += NEARER;
    }
    places.push(place);
  }
  return places.sort((a, b) => a.cost - b.cost);
}

// Gives each label one of its places so that they cost the least together. The first gets its best, the next its best
// with that one there, and so on; then each is placed again as the others now stand, until none finds a better place.
// What comes out depends on who goes first, so it is tried in a few orders.
function settle(names, { across, down, slack, tall }) {
  // How far past the shapes each place reaches: on the left, over them, on the right and under them.
  const reach = ([x0, y0, x1, y1]) => [-x0, -y0, x1 - across, y1 - down].map((v) => Math.max(EDGE, v));
  for (const n of names) for (const p of n.places) Object.assign(p, { of: n, reach: reach(p.box), words: grow(p.box, NEAR), around: grow(p.box, GAP, NEAR) });
  const margins = (places) => places.reduce((m, p) => m.map((v, i) => Math.max(v, p.reach[i])), [EDGE, EDGE, EDGE, EDGE]);
  // The price of what two sets of margins take together that isn't there.
  const lack = (a, b) => STRUCK * Math.max(0, Math.max(a[0], b[0]) + Math.max(a[2], b[2]) - slack - 0.01) + HIGHER * Math.max(0, Math.max(a[1], b[1]) + down + Math.max(a[3], b[3]) - tall);
  const struck = (a, b) => (a.leader && segmentHitsBox(a.leader[0], a.leader[1], b.words) ? STRUCK : 0);
  const clash = (a, b) => {
    if (boxesMeet(a.box, b.around)) return LAID;
    if (a.leader && b.leader) return struck(a, b) + struck(b, a) + (cross(a.leader, b.leader) ? CROSSED : 0);
    return struck(a, b) + struck(b, a) + (a.leader !== b.leader && a.of.like.includes(b.of) ? UNLIKE : 0);
  };
  let best = { cost: Infinity };
  // Those with no place in their own shape first, the smallest first; then from the top, the bottom, the left, the right.
  for (const by of [(n) => (n.own ? Infinity : n.part.w), (n) => n.part.mid[1], (n) => -n.part.mid[1], (n) => n.part.mid[0], (n) => -n.part.mid[0]]) {
    const at = names.map(() => null);
    const order = names.map((n, i) => i).sort((a, b) => by(names[a]) - by(names[b]) || a - b);
    for (let round = 0, moved = true; moved && round < 6; round++) {
      moved = false;
      for (const i of order) {
        const rest = at.filter((p, k) => p && k !== i);
        const taken = margins(rest);
        const before = lack(taken, taken);
        let [pick, low] = [null, Infinity];
        for (const p of names[i].places) {
          if (p.cost >= low) break;
          let cost = p.cost + lack(taken, p.reach) - before;
          for (let k = 0; cost < low && k < rest.length; k++) cost += clash(p, rest[k]);
          if (cost < low) [pick, low] = [p, cost];
        }
        moved ||= at[i] !== pick;
        at[i] = pick;
      }
    }
    const taken = margins(at);
    const cost = at.reduce((sum, p, i) => at.slice(0, i).reduce((more, q) => more + clash(p, q), sum + p.cost), lack(taken, taken));
    if (cost < best.cost) best = { cost, at, taken };
  }
  return best;
}

// Where a diagram's labels go in a column width px wide, by a picture's height px: the scale S of its shapes, in px a
// unit, every shape's outline in px (forms, and ideal: closed ones back to their start), and the labels, each with its
// words in lines, their box, their side of the shape (or 'in' it) and their leader line, all from the shapes' corner,
// which is ML, MT into the drawing; and the drawing's size W by H. type: the text they are in (without a page, PLAIN).
// numbered: the shapes whose labels are numbers, each in a disc.
export function fitLabels(diagram, { width, height, type = PLAIN, numbered = [] }) {
  const block = trimmed(diagram);
  const { shapes, labels = [], view: [w, h] } = block;
  const plan = survey(block);
  const names = labels.map((l) => {
    const number = numbered.indexOf(l.on) + 1;
    const ways = number ? [{ lines: [String(number)], w: type.line + NEAR, h: type.line + NEAR }] : settings(l.text, type);
    return { ...l, number, ways, part: plan.parts.find((p) => p.id === l.on) };
  });
  // A word that is wider than the column makes it wider, and the drawing is shown smaller.
  const room = Math.max(width, ...names.map((n) => n.ways.at(-1).w + 2 * EDGE));
  for (const n of names) {
    const fit = (most) => {
      const some = n.ways.filter((way) => way.w <= most);
      return (some.length ? some : n.ways.slice(-1)).slice(0, 3).map((way, more) => ({ ...way, more }));
    };
    n.over = fit(Math.min(OVER * type.line, room - 2 * EDGE));
    n.aside = fit(Math.min(ASIDE * type.line, room / 2));
    const near = (a, b) => Math.abs(a - b) <= a / 10;
    n.like = names.filter((m) => m !== n && !m.number === !n.number && m.part.closed === n.part.closed && near(n.part.w, m.part.w) && near(n.part.h, m.part.h));
  }
  const rows = { many: names.length, high: Math.max(0, ...names.map((n) => n.over[0].h)) + NEAR + 1 };
  const most = Math.min((width - 2 * EDGE) / w, (height - 2 * EDGE) / h); // the scale with no labels
  let best = { cost: Infinity };
  for (let share = 1; share > 0.1; share -= 0.05) {
    const small = SMALL * (1 / share - 1);
    if (small >= best.cost) break;
    const S = most * share;
    const size = { across: w * S, down: h * S, slack: room - w * S, tall: height, line: type.line, rows };
    for (const n of names) Object.assign(n, { own: placeIn(n, plan, S) }, placesBy(n, plan.inked, S, size));
    // Each in its best place, whatever the others do, would cost this much. Where that is too much, on to the next size.
    const least = names.reduce((sum, n) => sum + (n.own ? 0 : (n.near[0] ?? n.past[0]).cost), small);
    if (least >= best.cost) continue;
    for (const n of names) n.places = [...(n.own ? [n.own] : []), ...priced(n, plan, S, type.line)];
    const L = settle(names, size);
    if (L.cost + small < best.cost) best = { ...L, cost: L.cost + small, S, share, size };
  }
  const { S, share, cost, at, taken: [ML, MT, MR, MB], size: { across, down } } = best;
  const forms = new Map(shapes.map((s) => [s.id, outline(s, S)]));
  const ideal = new Map([...forms].map(([id, o]) => [id, o.closed ? [...o.pts, o.pts[0]] : o.pts]));
  const set = names.map(({ on, text, number }, i) => {
    const { lines, side, box, leader } = at[i];
    return { on, text, number, lines, side, box, leader };
  });
  return { S, share, type, labels: set, forms, ideal, ML, MT, W: Math.min(ML + across + MR, room), H: MT + down + MB };
}

// The small text where a drawing stands, as fitLabels takes it.
let ctx2d;
function typeAt(node) {
  const style = getComputedStyle(node);
  const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx2d ??= document.createElement('canvas').getContext('2d');
  const measured = (words) => {
    ctx2d.font = font;
    return ctx2d.measureText(words);
  };
  const line = parseFloat(style.lineHeight);
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = measured('x');
  const widths = new Map();
  const width = (words) => widths.get(words) ?? widths.set(words, measured(words).width).get(words);
  return { line, base: (line - up - down) / 2 + up, width };
}

// The drawings made since the page was last measured. Each is drawn once it is laid out, which is late for a part that
// is brought into view as soon as it is in the page: those that are in it by now are drawn here.
const made = new Set();
export function fitDrawings() {
  for (const fit of made) fit();
  made.clear();
}

// Draws a diagram block. lit: shape ids to light up; numbered: shape ids whose labels become numbers 1, 2, ... in
// that order (a label quiz). Returns the drawing (svg), in the box it measures its column by, and highlight(ids), which
// lights other shapes without redrawing.
export function drawDiagram(block, { lit = [], numbered = [], seed = '' } = {}) {
  const svg = svgEl('svg', { class: 'doodle', role: 'img' });
  const named = (block.labels ?? []).map((l) => (numbered.includes(l.on) ? String(numbered.indexOf(l.on) + 1) : l.text));
  svg.setAttribute('aria-label', `${block.title ?? 'Diagram'}${named.length ? `. Labelled parts: ${named.join(', ')}` : ''}`);
  const hatch = `hatch-${++uid}`;
  const groups = new Map(); // shape id -> its <g>
  const marks = new Map(); // shape id -> its label's <g>
  let on = lit;

  function render(L) {
    const { type, labels, forms, ML, MT, W, H } = L;
    svg.setAttribute('viewBox', `0 0 ${Math.ceil(W)} ${Math.ceil(H)}`);
    svg.style.maxWidth = `${Math.ceil(W)}px`; // no bigger than drawn, a pixel for a pixel
    groups.clear();
    marks.clear();
    const defs = svgEl('defs');
    const pattern = svgEl('pattern', { id: hatch, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    pattern.append(svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'hatch-line' }));
    defs.append(pattern);
    const art = svgEl('g', { transform: `translate(${ML} ${MT})` });
    svg.replaceChildren(defs, art);

    block.shapes.forEach((s) => {
      const rand = rng(hashSeed(`${seed}:${block.id}:${s.id}`));
      const o = forms.get(s.id);
      const g = svgEl('g', { class: `shape ${s.style ?? 'plain'} ${s.kind}`, 'data-shape': s.id });
      const fillable = o.closed && (s.style === 'filled' || s.style === 'shaded' || s.kind === 'region');
      if (fillable) {
        // The hatching stops round the words that stand on it.
        const solid = s.style === 'filled';
        const words = solid ? [] : labels.filter((l) => !l.number && inside([(l.box[0] + l.box[2]) / 2, (l.box[1] + l.box[3]) / 2], o.pts)).map((l) => grow(l.box, NEAR, 0));
        const holes = words.map(([x0, y0, x1, y1]) => closedD([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]));
        const fill = svgEl('path', { d: [closedD(o.pts), ...holes].join(''), 'fill-rule': 'evenodd', class: solid ? 'fill solid' : 'fill' });
        if (!solid) fill.setAttribute('fill', `url(#${hatch})`);
        g.append(fill);
      }
      // Gone over twice: a firm line, then a lighter one a little off it.
      for (const [pass, cls] of [[0, 'line'], [1, 'line again']]) {
        for (const pts of strokes(o, rand)) {
          const p = svgEl('path', { d: d(pass ? pts.map(([x, y]) => [x + (rand() - 0.5) * 1.2, y + (rand() - 0.5) * 1.2]) : pts), class: cls });
          g.append(p);
        }
      }
      if (s.kind === 'arrow') {
        const pts = o.pts;
        const tip = pts.at(-1);
        let k = pts.length - 2;
        while (k > 0 && Math.hypot(tip[0] - pts[k][0], tip[1] - pts[k][1]) < 8) k--;
        const a = Math.atan2(tip[1] - pts[k][1], tip[0] - pts[k][0]);
        for (const turn of [-0.45, 0.45]) {
          const back = [tip[0] - Math.cos(a + turn) * 11, tip[1] - Math.sin(a + turn) * 11];
          g.append(svgEl('path', { d: d(stroke([back, tip], false, rand, 0.4)), class: 'line' }));
        }
      }
      art.append(g);
      groups.set(s.id, g);
    });

    // The labels, each in its place, with a line into its shape unless it stands in it.
    for (const l of labels) {
      const [x0, y0, x1, y1] = l.box;
      const g = svgEl('g', { class: `label${l.number ? ' numbered' : ''}`, 'data-label': l.on });
      if (l.leader) {
        const [from, target] = l.leader.map(([x, y]) => [ML + x, MT + y]);
        const rand = rng(hashSeed(`${seed}:label:${l.on}`));
        g.append(svgEl('path', { d: d(stroke([from, target], false, rand, 0.5)), class: 'leader' }));
        g.append(svgEl('circle', { cx: target[0].toFixed(1), cy: target[1].toFixed(1), r: 2, class: 'dot' }));
      }
      const anchor = l.number || l.side === 'in' || l.side === 'above' || l.side === 'below' ? 'middle' : l.side === 'left' ? 'end' : 'start';
      const x = ML + (anchor === 'middle' ? (x0 + x1) / 2 : anchor === 'end' ? x1 : x0);
      if (l.number) g.append(svgEl('circle', { cx: x, cy: MT + (y0 + y1) / 2, r: (x1 - x0) / 2, class: 'badge' }));
      const text = svgEl('text', { x, y: MT + y0 + (y1 - y0 - l.lines.length * type.line) / 2 + type.base, 'text-anchor': anchor });
      l.lines.forEach((line, i) => {
        const span = svgEl('tspan', { x, dy: i ? type.line : 0 });
        span.textContent = line;
        text.append(span);
      });
      g.append(text);
      svg.append(g);
      marks.set(l.on, g);
    }
    highlight(on);
  }

  function highlight(ids = []) {
    on = ids;
    for (const [id, g] of groups) g.classList.toggle('lit', ids.includes(id));
    for (const [id, g] of marks) g.classList.toggle('lit', ids.includes(id));
  }

  // It fits its column: drawn once it is laid out, before it is painted, and again whenever the column's width, the
  // height a picture may have or its small text changes (full screen and back, the Text and Font settings, a font that
  // comes late). Two boxes out of sight tell: one as wide as the column, and in it the labels' words, as tall as a
  // picture may be. The drawing changes the size of neither, so it never sets itself off.
  const words = document.createElement('span');
  words.textContent = named.join(' ');
  const ruler = Object.assign(document.createElement('div'), { className: 'ruler' });
  ruler.append(words);
  const box = Object.assign(document.createElement('div'), { className: 'drawing' });
  box.append(svg, ruler);
  let drawn = '';
  const fit = () => {
    const width = Math.floor(ruler.getBoundingClientRect().width);
    const height = words.offsetHeight;
    const now = `${width} ${words.offsetWidth} ${height}`;
    if (width <= 2 * EDGE || now === drawn) return;
    drawn = now;
    render(fitLabels(block, { width, height, type: typeAt(ruler), numbered }));
  };
  made.add(fit);
  const sizes = new ResizeObserver(fit);
  sizes.observe(ruler);
  sizes.observe(words);
  return { svg: box, highlight };
}
