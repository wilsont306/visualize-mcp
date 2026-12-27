// A lesson's diagram, drawn by hand in SVG: the model names a few shapes in a coordinate box and labels some of them;
// this traces each shape as a pencil line that wavers, overshoots its start and is gone over twice, shades regions
// with hatching, and writes each label in its shape, or by it with a leader line into it. The same diagram can be drawn
// again with other shapes lit (a step, a flashcard) or with some labels swapped for numbers (a label quiz). It is drawn
// a pixel for a pixel: the labels are the page's small text at every width, and the shapes take the room they leave.
import { rng, noise1, hashSeed } from './sketch/random.js';
import { MEASURE } from './formula.js';

const NS = 'http://www.w3.org/2000/svg';
const ASIDE = 7; // how wide a label in a side margin may be, in lines of its text
const OVER = 11; // and one above or below its shape, where two fit side by side in the column
const EDGE = 8; // px round the shapes, whose corners the hand runs past, and from a shape to a label above or below it
const CLEAR = 6; // px the words keep off every outline
const RIM = 3; // px round boxes and arrows where a name needs the room
const INSET = 5; // px at least from the words in a shape to its sides
const GAP = 14; // px from the shapes to a label in a margin, and between two labels side by side
const NEAR = 4; // px between two labels one above the other, and from the words to a leader line
const BESIDE = 5; // how near a box, in the units of a view 160 wide, an arrow ends that goes to it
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

// Words into lines no wider than most px (a longer word keeps its own line, and a number has its unit with it), and as even
// as they go: the narrowest lines that are no more of them.
const WORDS = new RegExp(`${MEASURE}\\S*|\\S+`, 'gu');
function wrap(text, most, width) {
  const words = text.match(WORDS) ?? [];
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

// Boxes joined by arrows say who leads to whom: such a drawing may be taller than its lesson has it, for words to fit in
// its boxes. Any other shape keeps its proportions, as they may mean something.
function isLoose({ shapes }) {
  const parts = shapes.map((s) => ({ s, o: outline(s, 1) })).map(({ s, o: { pts, closed } }) => ({ kind: s.kind, closed, pts: closed ? [...pts, pts[0]] : pts }));
  const boxes = parts.filter((p) => p.closed);
  const by = (a) => boxes.filter((b) => distance(nearest(b.pts, a), a) < BESIDE);
  const joins = parts.filter((p) => !p.closed).map(({ pts }) => [by(pts[0]), by(pts.at(-1))]);
  return boxes.every((b) => b.kind === 'rect') && joins.every(([a, b]) => a.length || b.length) && joins.some(([a, b]) => b.some((q) => !a.includes(q)) && a.length);
}
const taller = (block, up) => {
  const move = ([x, y]) => [x, y * up];
  return { ...block, view: move(block.view), shapes: block.shapes.map((s) => (s.points ? { ...s, points: s.points.map(move) } : { ...s, at: move(s.at), ...(s.size && { size: move(s.size) }) })) };
};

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

// To set the labels out, the tests here run up to a million times: they read a point by its index, which is quicker than
// taking it apart.

// On which side of the line a-b a point is.
const turn = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
// Does the segment a-b pass through the box? They overlap, and the box's corners are not all on one side of it.
function segmentHitsBox(a, b, box) {
  if (Math.max(a[0], b[0]) < box[0] || Math.min(a[0], b[0]) > box[2] || Math.max(a[1], b[1]) < box[1] || Math.min(a[1], b[1]) > box[3]) return false;
  const p = turn(a, b, box[0], box[1]);
  const q = turn(a, b, box[2], box[1]);
  const r = turn(a, b, box[0], box[3]);
  const s = turn(a, b, box[2], box[3]);
  return Math.min(p, q, r, s) <= 0 && Math.max(p, q, r, s) >= 0;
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
function inside(p, pts) {
  const x = p[0];
  const y = p[1];
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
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
const distance = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2); // Math.hypot takes many times as long
const boxesMeet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const grow = ([x0, y0, x1, y1], dx, dy = dx) => [x0 - dx, y0 - dy, x1 + dx, y1 + dy];
const apart = (a, b) => Math.sqrt(Math.max(0, a[0] - b[2], b[0] - a[2]) ** 2 + Math.max(0, a[1] - b[3], b[1] - a[3]) ** 2);
// Is a point in a shape?
const isIn = (p, { box, rough }) => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3] && inside(p, rough);
// Does the line a-b run through a shape, or along its edge? It is tried at points near enough together to meet a dot too.
function through(a, b, shape) {
  const { mid } = shape;
  const n = within(Math.ceil((3 * distance(a, b)) / Math.min(shape.w, shape.h)), 10, 100);
  for (let k = 1; k < n; k++) if (isIn([(a[0] + ((b[0] - a[0]) * k) / n) * 0.97 + mid[0] * 0.03, (a[1] + ((b[1] - a[1]) * k) / n) * 0.97 + mid[1] * 0.03], shape)) return true;
  return false;
}
// How much of the line a-b is in a shape, about.
function runIn(a, b, shape) {
  let n = 0;
  for (let k = 0; k < 12; k++) if (isIn([a[0] + ((b[0] - a[0]) * (k + 0.5)) / 12, a[1] + ((b[1] - a[1]) * (k + 0.5)) / 12], shape)) n += 1;
  return (distance(a, b) * n) / 12;
}
// Do the lines a-b and c-d cross? Each has the other's ends on two sides.
const splits = (a, b, c, d) => Math.sign(turn(a, b, c[0], c[1])) !== Math.sign(turn(a, b, d[0], d[1]));
const cross = (a, b, c, d) => splits(a, b, c, d) && splits(c, d, a, b);

// Does the line a-b run over an arrow, or another open line?
const crosses = (a, b, { pts }) => pts.some((q, i) => i > 0 && cross(a, b, pts[i - 1], q));

// How far a point is from the stretch a-b.
function offLine(p, a, b) {
  const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
  return distance(p, [a[0] + vx * t, a[1] + vy * t]);
}
// How far a box is from an open line.
function offBox(box, pts) {
  let least = Infinity;
  for (let i = 1; i < pts.length && least; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    if (segmentHitsBox(a, b, box)) return 0;
    for (const p of [a, b]) least = Math.min(least, apart([...p, ...p], box));
    for (const p of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) least = Math.min(least, offLine(p, a, b));
  }
  return least;
}

// ---- Where the labels go ------------------------------------------------------------------------------------------
// A label stands in its shape, or as near it as it can. Each way to set them all out has a price, in px of leader line:
// the length of its lines and, for whatever else makes a drawing harder to read, the length of line that is as bad. The
// cheapest is drawn.
const LAID = 10000; // a label on top of another
const STRUCK = 4000; // a line through a label, and each px that they are too wide for the column
const ASTRAY = 400; // a label in a shape that isn't its own
const THROUGH = 240; // a line through another labelled shape or arrow, or along the edge of one
const LEFT = 30; // the name of what stands in a shape, outside that shape and not on the side its lesson asked for
const DEEP = 40; // px that its line may run in that shape; each one more is as bad as another px of line
const NEARER = 130; // a label right by another labelled shape or arrow, and farther from its own: it would read as that one's
const CROSSED = 40; // two lines that cross
const ASKED = 40; // a label on another side than its lesson asked for
const ASTRAY_END = 220; // the name of a line that isn't at the end its lesson asked for
const SAME_END = 20; // so much less, where it is by that end after all
const AMID = 30; // the name of a slanting line, or of an axis, along it and not at an end
const FLUSH = 6; // the name of another level or upright line at its end, not over its middle
const FAR = 80; // the name of a line, or of a dot, that is not right by it
const STRETCHED = 60; // boxes and arrows drawn twice as tall as their lesson has them
const BROKEN = 24; // each line of a label past the fewest
const UNLIKE = 12; // of two shapes of a size, one with its label in it and one with it outside, or on more lines
const ASKEW = 0.4; // each px a line runs aslant, or a label stands aside of its line
const OUTSIDE = 60; // the name of a box with arrows, outside it
const SHRUNK = 240; // a drawing that is shown smaller for the names in its boxes
const SIDEWAYS = 300; // a drawing of boxes and arrows wider than its column, to scroll
const HIGHER = 1; // each px the drawing is taller than a picture
const SMALL = 1100; // the shapes at half the size they would have with no labels
// How much looking a drawing gets: past so many times that a label's place was held against another label or a shape, the
// cheapest way so far is drawn. Up to a dozen labels are done long before that; 40 would take minutes on a phone.
const MOST = 1000000;
const DEAR = 100; // what the labels cost past what each would by itself, for them to be tried in so many more orders (MIXED)
const MIXED = 4;
const WORSE = 16; // what one costs past its cheapest place, for the others to make room for it there, in so many places (TRIES)
const TRIES = 3;

const SHARES = [0.5, 0.25, 0.75, 0, 1]; // where along its shape a label stands, and what of it is over the middle one
const ENDS = [0.5, 0, 1]; // what of the label is there: its middle, or one of its ends
const BY = 16; // px at most from a line to its name, for the two to read as one without a pointer
const SAME = 14; // px between two points of a shape for them to be two places for its name
const TALLER = [1, 1.25, 1.5, 1.8, 2.2]; // how many times as tall boxes and arrows may be drawn, so that their words fit in them
const TALLEST = 1.25; // and how much taller than a picture that makes the drawing at most
const WIDER = [1.05, 1.1, 1.15, 1.3, 1.5, 1.75, 2]; // and how many times as wide as the column, where they fit in no other way
const SHOWN_SMALLER = 1.15; // up to so much wider, the whole is shown that much smaller and not cut off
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

// Where an open line can be named at an end of it, as the axes and the lines of a graph are. tips: by side, the point where
// it goes farthest that way; a level line has none above and below, nor an upright one left and right (lies). ends: those
// of its two ends that are free. None is where another shape is, or where another line begins or ends as well, as two
// axes do: it would be unclear which is meant. It may be on the middle of another line, as the mark of a value on an axis
// is. slants: it is best named at an end: a slanting line, a curve, or an axis (a level or an upright line that meets one
// of the other kind end to end).
function endsOf(p, others, close) {
  const last = (q) => [q.pts[0], q.pts.at(-1)];
  const at = (a, q) => last(q).some((b) => distance(a, b) < close);
  const free = (a) => !others.some((q) => (q.closed ? (!p.outer.has(q) && inside(a, q.rough)) || distance(nearest(q.pts, a), a) < close : at(a, q)));
  const level = (q) => q.h <= q.w / 4;
  const upright = (q) => q.w <= q.h / 4;
  // The middle one of those that are about as far that way.
  const farthest = (d, way) => {
    const edge = p.box[way < 0 ? d : d + 2];
    const most = p.pts.filter((a) => Math.abs(a[d] - edge) <= (d ? p.h : p.w) / 50);
    return most[most.length >> 1];
  };
  const tips = { above: !level(p) && farthest(1, -1), below: !level(p) && farthest(1, 1), left: !upright(p) && farthest(0, -1), right: !upright(p) && farthest(0, 1) };
  for (const side of Object.keys(tips)) if (!tips[side] || !free(tips[side])) delete tips[side];
  const lies = level(p) || upright(p);
  const axis = lies && others.some((q) => !q.closed && (level(p) ? upright(q) : level(q)) && last(p).some((a) => at(a, q)));
  return { tips, ends: last(p).filter(free), lies, slants: Object.keys(tips).length > 0 && (axis || !lies) };
}

// What the labels go by, in the drawing's own units: every shape with its outline (pts), its box and its middle, and the
// shapes it stands in; for one with a label, also the points round it that the label stands off (rim), by side. The
// label's line runs to the middle of a closed shape if that is clear (seen): well inside it, and neither near the edge of
// another shape nor in one that it stands in only partly. A shape more than twice its size is its ground, and does not
// count. Else, as with a shape round others, whose middle is between them, and with an open line, it runs to the rim itself,
// but not where another shape is, or it would be unclear which is meant.
function survey({ shapes, labels = [], view }) {
  const parts = shapes.map((s) => {
    const { pts: open, closed } = outline(s, 1);
    const pts = closed ? [...open, open[0]] : open;
    const box = extent(pts);
    const [w, h] = [box[2] - box[0], box[3] - box[1]];
    const rough = pts.length > 60 ? pts.filter((p, i) => i % 5 === 0 || i === pts.length - 1) : pts; // enough to tell what is in it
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
    p.seen = p.closed && !p.holds && inside(p.mid, p.rough) && clear(p) && others.every((q) => !q.closed || q.area > 2 * p.area || (clear(q) && (p.outer.has(q) || !inside(p.mid, q.rough))));
    const close = Math.max(...view) / 40;
    p.rooms = [...p.outer].filter((q) => distance(nearest(q.pts, p.mid), p.mid) > close); // the shapes it is in: a wall of one is not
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
      Object.assign(p, endsOf(p, others, close));
    }
  }
  return { parts, view, inked: inkMap(parts.map((p) => p.pts), view) };
}

// The ways to set some words in lines: in one, in two and so on, each as even as it goes. A few letters stay on one.
function settings(text, type) {
  const ways = [];
  for (let most = type.width(text); ; most = ways.at(-1).w - 1) {
    const lines = wrap(text, most, type.width);
    if (lines.length === ways.at(-1)?.lines.length) return ways; // its longest word goes no narrower
    ways.push({ lines, w: Math.max(0, ...lines.map(type.width)), h: lines.length * type.line });
    if (most < 2 * type.line) return ways;
  }
}

// A label's place in its own shape, at S px a unit: as near the middle as it is clear of all ink and of other shapes.
// None in one that is solid, or has shapes of its own in it.
function placeIn({ part, number, ways, others }, inked, S) {
  if (!part.closed || part.solid || part.holds) return null;
  for (const way of ways) {
    // Letters are lower than their line, so they have room of their own over and under them. A number's disc has none.
    const [dx, dy] = [way.w / 2 + (number ? CLEAR : INSET), way.h / 2 + (number ? CLEAR : 0)].map((v) => v / S);
    for (const down of [0.5, 0.4, 0.6, 0.3, 0.7]) {
      for (const across of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const mid = [part.box[0] + part.w * across, part.box[1] + part.h * down];
        if (!inside(mid, part.rough) || inked(grow([...mid, ...mid], dx, dy)) || others.some((p) => inside(mid, p.rough))) continue;
        const [x, y] = [mid[0] * S - way.w / 2, mid[1] * S - way.h / 2];
        return { way, side: 'in', x, y, leader: null, least: 0 };
      }
    }
  }
  return null;
}

// A label's places by its shape: those clear of ink, and a row for each label over and under the drawing, where there is
// always room. Each has the price it has by itself (least), and they come by it, the cheapest first. A line's name has no
// pointer where it is right by it. S: px a unit. across, down: the shapes' size. slack: the px of the column that they
// leave.
function placesBy({ part, side: asked, over, aside }, inked, { S, across, down, slack, line, rows, rim: edge, outside }) {
  const px = ([x, y]) => [x * S, y * S];
  const rim = Object.fromEntries(Object.entries(part.rim).map(([side, points]) => [side, points.map(px)]));
  const mid = px(part.mid);
  const drawn = part.closed ? null : part.rough.map(px);
  const dot = part.closed && Math.max(part.w, part.h) * S < line; // smaller than its letters
  const tips = Object.fromEntries(Object.entries(part.tips ?? {}).map(([side, tip]) => [side, px(tip)]));
  const wanted = part.tips?.[asked] && part.ends.includes(part.tips[asked]) ? tips[asked] : null; // the end that its lesson asks for
  // What it costs that the label is on this side, and there: at a tip or an end of its line, or not (at).
  const misplaced = (side, point, at) => {
    if (wanted) return side === asked && at === 'tip' ? 0 : ASTRAY_END - (distance(point, wanted) < 1 ? SAME_END : 0);
    return (asked && asked !== side ? ASKED : 0) + (at ? (part.slants ? 0 : FLUSH) : part.slants ? AMID : 0);
  };
  // What it costs that a name stands outside a shape that its own is in. ends: those of its line outside its own shape.
  const leaving = (way, side, x, y, ends) => part.rooms.reduce((sum, room) => {
    if (isIn([(x + way.w / 2) / S, (y + way.h / 2) / S], room)) return sum;
    return sum + (side === asked ? 0 : LEFT) + (ends ? Math.max(0, S * runIn(...ends.map((p) => p.map((v) => v / S)), room) - DEEP) : 0);
  }, 0);
  const place = (way, side, point, x, y, at) => {
    const price = misplaced(side, point, at) + way.more * BROKEN + (part.closed && !part.holds ? outside : 0);
    const gap = drawn && offBox([x, y, x + way.w, y + way.h], drawn);
    if (drawn && gap <= BY) return { way, side, x, y, leader: null, gap, least: price + Math.max(0, gap - EDGE) + leaving(way, side, x, y) };
    const to = part.seen ? mid : point;
    // Its line starts at the edge that faces the shape, right across from where it runs to if it can.
    const level = side === 'left' || side === 'right';
    const from = level ? [side === 'left' ? x + way.w + NEAR : x - NEAR, within(to[1], y + line / 2, y + way.h - line / 2)] : [within(to[0], x + NEAR, x + way.w - NEAR), side === 'above' ? y + way.h : y];
    const till = part.seen ? rim[side].reduce((best, p) => (distance(p, from) < distance(best, from) ? p : best)) : to;
    const length = distance(till, from);
    const askew = level ? Math.abs(from[1] - to[1]) + Math.abs(y + way.h / 2 - from[1]) / 2 : Math.abs(from[0] - to[0]) + Math.abs(x + way.w / 2 - from[0]) / 2;
    return { way, side, x, y, leader: [from, to], least: length + askew * ASKEW + price + (drawn || (dot && length > BY) ? FAR : 0) + leaving(way, side, x, y, [from, till]) };
  };
  const [near, past] = [[], []];
  const add = (way, side, point, x, y, at) => {
    if (Math.max(edge, -x) + Math.max(edge, x + way.w - across) > slack + 0.01) return false;
    if (inked([(x - CLEAR) / S, (y - CLEAR) / S, (x + way.w + CLEAR) / S, (y + way.h + CLEAR) / S])) return false;
    return near.push(place(way, side, point, x, y, at));
  };
  // The first three clear places on a way out from the shape.
  const walk = (values, at) => values.reduce((found, v) => (found < 3 && at(v) ? found + 1 : found), 0);
  // The points a label may stand off, but for those that are all but the same.
  const points = (side) => rim[side].filter((p, i) => !rim[side].slice(0, i).some((q) => distance(p, q) < SAME));
  // x moved so that the label is in the column, whose spare room may be at one side (most: slack) or at both.
  const kept = (x, w, most) => (w > across + 2 * most ? (across - w) / 2 : within(x, -most, across + most - w));
  // From a line its name is as far at every side, and each of its ends has places of its own.
  const [off, ends] = [drawn ? EDGE : GAP, part.lies ? part.ends.map(px) : []];
  for (const side of ['above', 'below']) {
    const y = (way, from, step) => (side === 'above' ? from - EDGE - step - way.h : from + EDGE + step);
    const stand = (way, point, share, at) => {
      const x = point[0] - NEAR - (way.w - 2 * NEAR) * share;
      walk(STEPS.map((step) => y(way, point[1], step)), (down) => add(way, side, point, kept(x, way.w, slack - edge), down, at));
    };
    for (const way of over) {
      points(side).forEach((point, i) => (i ? ENDS : SHARES).forEach((share) => stand(way, point, share)));
      if (tips[side]) for (const share of ENDS) stand(way, tips[side], share, 'tip');
      else for (const end of ends) stand(way, end, end[0] < mid[0] ? 0 : 1, 'end');
    }
    const [[way], [point]] = [over, rim[side]];
    for (let i = 0; i < rows.many; i++) past.push(place(way, side, point, kept(point[0] - way.w / 2, way.w, slack - edge), y(way, side === 'above' ? 0 : down, i * rows.high)));
  }
  for (const side of ['left', 'right']) {
    const x = (way, from, step) => (side === 'left' ? from - off - step - way.w : from + off + step);
    const stand = (way, point, shares, at) => {
      const xs = STEPS.map((step) => x(way, point[0], step)).filter((v) => at || (v >= -EDGE && v + way.w <= across + EDGE));
      for (const share of shares) walk(xs, (from) => add(way, side, point, from, point[1] - way.h * share, at));
    };
    for (const way of aside) {
      for (const point of points(side)) {
        // Among the shapes, or in the margin past them all: level with its point, or a little up or down.
        stand(way, point, ENDS);
        for (const step of STEPS.flatMap((v) => [v, -v])) add(way, side, point, x(way, side === 'left' ? 0 : across, 0), point[1] - way.h / 2 + step);
      }
      if (tips[side]) stand(way, tips[side], ENDS, 'tip');
      else for (const end of ends) stand(way, end, [end[1] < mid[1] ? 0 : 1], 'end');
    }
  }
  // Beside a slanting line, at either hand and as near to it as may be.
  if (drawn && !part.lies) {
    for (const point of points('above')) {
      const k = drawn.findIndex((q, i) => i > 0 && offLine(point, drawn[i - 1], q) < 0.5);
      if (k < 0) continue;
      const long = distance(drawn[k - 1], drawn[k]);
      const [nx, ny] = [(drawn[k][1] - drawn[k - 1][1]) / long, (drawn[k - 1][0] - drawn[k][0]) / long];
      for (const [dx, dy] of [[nx, ny], [-nx, -ny]]) {
        const sides = [dy < 0 ? 'above' : 'below', dx < 0 ? 'left' : 'right'];
        const side = sides.includes(asked) ? asked : sides[Math.abs(dy) < Math.abs(dx) ? 1 : 0];
        for (const way of side === 'above' || side === 'below' ? over : aside) {
          const out = EDGE + (Math.abs(dx) * way.w + Math.abs(dy) * way.h) / 2;
          walk([0, 3, 6], (step) => add(way, side, point, point[0] + dx * (out + step) - way.w / 2, point[1] + dy * (out + step) - way.h / 2));
        }
      }
    }
  }
  return [...near, ...past].sort((a, b) => a.least - b.least);
}

// What a place costs, with which shapes the label is in or by, and which its line runs through. Words don't show on a
// solid shape, so none of them is there.
function priced({ box: [x0, y0, x1, y1], side, leader, least }, { part, others }, { S, line, solid }) {
  if (side === 'in') return least;
  const box = [x0 / S, y0 / S, x1 / S, y1 / S];
  const mid = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  if (solid.some((p) => isIn(mid, p))) return Infinity;
  const [from, to] = leader ? leader.map(([x, y]) => [x / S, y / S]) : [mid, mid];
  // Lines that meet in its shape, as in a point of a graph, are not in the way of the line to it.
  const short = Math.min(0.5, (part.closed ? Math.min(part.w, part.h) / 2 + 2 / S : 0) / (distance(from, to) || 1));
  const till = [to[0] + (from[0] - to[0]) * short, to[1] + (from[1] - to[1]) * short];
  const near = line / S;
  const off = (p) => (p.closed ? apart(box, p.box) : offBox(box, p.rough));
  const own = Math.min(near, off(part) - 1 / S); // as near to another is no nearer: a value is named where its line meets the axis
  // Right by its arrow it is the arrow's name, also with the shapes that the arrow joins a little nearer at either end of it.
  const beside = own - (leader ? 0 : EDGE / S);
  const whole = [Math.min(box[0], to[0]) - near, Math.min(box[1], to[1]) - near, Math.max(box[2], to[0]) + near, Math.max(box[3], to[1]) + near]; // the label with its line, and what is near it
  let cost = least;
  for (const p of others) {
    if (!boxesMeet(whole, p.box)) continue;
    if (p.closed && isIn(mid, p) && (part.closed || !part.over.has(p))) cost += ASTRAY; // an arrow from one shape to another has its name in either
    if (!p.named || part.over.has(p)) continue;
    if (leader && segmentHitsBox(from, to, grow(p.box, 0.01)) && (p.closed ? through(from, to, p) : crosses(from, till, p))) cost += THROUGH;
    if (off(p) < (p.closed ? beside : own)) cost += NEARER;
  }
  return cost;
}

// Makes a place ready to be held against others. Most never are, so it is done when one is first looked at. of: its
// label. reach: how far past the shapes it is, on the left, over them, on the right and under them. words: its box with a
// little room round it. around: what it keeps free of other words. whole: that and its line. cost: see priced().
function ready(p, name, size) {
  const { x, y, way: { w, h }, leader } = p;
  p.of = name;
  p.box = [x, y, x + w, y + h];
  p.reach = [Math.max(size.rim, -x), Math.max(size.rim, -y), Math.max(size.rim, x + w - size.across), Math.max(size.rim, y + h - size.down)];
  p.words = grow(p.box, NEAR);
  p.around = grow(p.box, GAP, NEAR);
  const to = leader ? leader[1] : [x, y];
  p.whole = [Math.min(p.around[0], to[0]), Math.min(p.around[1], to[1]), Math.max(p.around[2], to[0]), Math.max(p.around[3], to[1])];
  p.cost = priced(p, name, size);
}

// How far past the shapes some places reach together, and the price of what two such sets take that isn't there.
function margins(places, { rim }) {
  const most = [rim, rim, rim, rim];
  for (const p of places) for (let i = 0; i < 4; i++) most[i] = Math.max(most[i], p.reach[i]);
  return most;
}
const lack = (a, b, { slack, down, tall }) => STRUCK * Math.max(0, Math.max(a[0], b[0]) + Math.max(a[2], b[2]) - slack - 0.01) + HIGHER * Math.max(0, Math.max(a[1], b[1]) + down + Math.max(a[3], b[3]) - tall);

// The price of two labels where they stand.
function clash(a, b) {
  const unlike = a.of.like.has(b.of.on) && (a.side === 'in' ? b.side !== 'in' : b.side === 'in' || a.way.lines.length !== b.way.lines.length) ? UNLIKE : 0;
  if (!boxesMeet(a.whole, b.whole)) return unlike;
  if (boxesMeet(a.box, b.around)) return LAID;
  const struck = (p, q) => (p.leader && segmentHitsBox(p.leader[0], p.leader[1], q.words) ? STRUCK : 0);
  return struck(a, b) + struck(b, a) + (a.leader && b.leader && cross(a.leader[0], a.leader[1], b.leader[0], b.leader[1]) ? CROSSED : 0) + unlike;
}

// What a place costs with the rest where they are, or enough of it to tell that it is no cheaper than low. own: the part
// of it that is the same whoever is there. Whoever makes it too dear goes to the front: they are likely in the way of the
// next place too.
function among(p, rest, own, low, work) {
  let cost = own;
  for (let k = 0; cost < low && k < rest.length; k++) {
    const q = rest[k];
    cost += clash(p, q);
    work.done += 1;
    if (cost >= low) {
      rest[k] = rest[0];
      rest[0] = q;
    }
  }
  return cost;
}

// The cheapest of a label's places with the rest where they are; the one it has (now), if none is cheaper.
function cheapest(name, now, rest, size, work) {
  const taken = margins(rest, size);
  const before = lack(taken, taken, size);
  const own = (p) => p.cost + lack(taken, p.reach, size) - before;
  let pick = now;
  let low = now ? among(now, rest, own(now), Infinity, work) : Infinity;
  for (const p of name.places) {
    if (p.least >= low) break;
    if (!p.of) {
      ready(p, name, size);
      work.done += name.others.length;
    }
    if (p === now) continue;
    const cost = among(p, rest, own(p), low, work);
    if (cost < low) [pick, low] = [p, cost];
  }
  return pick;
}

// Gives each label one of its places so that they cost the least together. The first gets its best, the next its best
// with that one there, and so on; then each is placed again as the others now stand, until none finds a better place.
// What comes out depends on who goes first (by), so it is tried in a few ORDERS: those with no place in their own shape
// first, the smallest first; then from the top, the bottom, the left, the right.
const ORDERS = [(n) => (n.own ? Infinity : n.part.w), (n) => n.part.mid[1], (n) => -n.part.mid[1], (n) => n.part.mid[0], (n) => -n.part.mid[0]];
function settle(names, by, size, work) {
  const at = names.map(() => null);
  const order = names.map((n, i) => i).sort((a, b) => by(names[a]) - by(names[b]) || a - b);
  const most = work.done + MOST / 2; // that no order has it all
  // still: how many in a row have kept their places. Each has six goes at most.
  for (let go = 0, still = 0; still < names.length && go < 6 * names.length && (go < names.length || work.done < most); go++) {
    const i = order[go % names.length];
    const pick = cheapest(names[i], at[i], at.filter((p, k) => p && k !== i), size, work);
    still = at[i] === pick ? still + 1 : 1;
    at[i] = pick;
  }
  return totalled(at, size);
}
// What they cost together, where they are.
function totalled(at, size) {
  const taken = margins(at, size);
  const cost = at.reduce((sum, p, i) => at.slice(0, i).reduce((more, q) => more + clash(p, q), sum + p.cost), lack(taken, taken, size));
  return { cost, at, taken };
}

// One label may be badly off as another stands where it would go, though there is room for that one elsewhere: neither
// moves by itself. So whoever is worst off gets one of its good places, those in its way make room for it, and where that
// comes close to what they cost so far (L), the rest move up as well.
function shoved(names, L, size, work) {
  const over = (i) => L.at[i].cost - names[i].places[0].least;
  for (const i of names.map((n, k) => k).filter((k) => over(k) > WORSE).sort((a, b) => over(b) - over(a))) {
    const now = L.at[i];
    const tried = [now];
    for (const p of names[i].places) {
      if (p.least >= now.cost || tried.length > TRIES || work.done > MOST) break;
      if (!p.of) ready(p, names[i], size);
      if (p.cost >= now.cost || tried.some((q) => q.way === p.way && Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) < size.line)) continue;
      tried.push(p);
      const at = L.at.map((q, k) => (k === i ? p : q));
      const place = (k) => {
        at[k] = cheapest(names[k], at[k], at.filter((q, j) => j !== k), size, work);
      };
      const rest = at.map((q, k) => k).filter((k) => k !== i);
      const inWay = rest.filter((k) => clash(at[k], p));
      inWay.forEach(place);
      let found = totalled(at, size);
      if (found.cost >= L.cost && found.cost < L.cost + DEAR) {
        [...rest, ...inWay].forEach(place);
        found = totalled(at, size);
      }
      work.done += at.length ** 2;
      if (found.cost < L.cost) return shoved(names, found, size, work);
    }
  }
  return L;
}

// Where a diagram's labels go in a column width px wide, by a picture's height px: the scale S of its shapes, in px a
// unit, every shape's outline in px (forms, and ideal: closed ones back to their start), and the labels, each with its
// words in lines, their box, their side of the shape (or 'in' it) and their leader line, with a dot where it ends in the
// shape, all from the shapes' corner, which is ML, MT into the drawing; and the drawing's size W by H. Where the names of
// boxes with arrows fit in no other way it is by times as wide as the column: it is shown that much smaller, or it scrolls
// (sideways). type: the text they are in (without a page, PLAIN). numbered: the shapes whose labels are numbers, each in a
// square. compared: how much looking it took (see MOST).
export function fitLabels(diagram, { width, height, type = PLAIN, numbered = [] }) {
  const given = trimmed(diagram);
  const words = (given.labels ?? []).map((l, i) => {
    const number = numbered.indexOf(l.on) + 1;
    return { ...l, i, number, ways: number ? [{ lines: [String(number)], w: type.line + NEAR, h: type.line + NEAR }] : settings(l.text, type) };
  });
  if (!isLoose(given)) return layOut([given], words, { width, height, type });
  // Boxes and arrows: how many of the names fit in their boxes, in drawings so many px across and so many times as tall.
  // Boxes that make room for a name beside them have the less room for their own, so that counts too.
  const tall = TALLER.map((up) => taller(given, up)).filter((block, i) => !i || (width - 2 * RIM) * block.view[1] / block.view[0] <= TALLEST * height);
  const plans = tall.map(survey);
  const held = (plan, across, rim = RIM) => words.filter((n) => placeIn(nameIn(plan, n), plan.inked, (across - 2 * rim) / plan.view[0])).length;
  const both = (plan, across) => held(plan, across) + held(plan, across * 0.85);
  const best = (across) => plans.reduce((at, plan, i) => (both(plan, across) > both(plans[at], across) ? i : at), 0);
  const fit = (across, rim) => held(plans[best(across)], across, rim);
  const at = (across, under) => layOut([...new Set([0, best(across)])].map((i) => tall[i]), words, { width: across, height: height * across / width, type, rim: fit(across, EDGE) < fit(across) ? RIM : EDGE, outside: OUTSIDE, under });
  const most = fit(WIDER.at(-1) * width);
  if (fit(width) >= most) return at(width);
  // The names fit in a wider drawing. It is as little wider as it takes, and drawn if they aren't as well off beside
  // their boxes in the column.
  const by = WIDER.find((v) => fit(v * width) >= most);
  const wide = at(by * width);
  return at(width, wide.cost + (by > SHOWN_SMALLER ? SIDEWAYS : SHRUNK)) ?? { ...wide, by, sideways: by > SHOWN_SMALLER };
}
const nameIn = (plan, n) => {
  const part = plan.parts.find((p) => p.id === n.on);
  return { ...n, part, others: plan.parts.filter((p) => p !== part && (p.closed || p.named) && !part.outer.has(p)) };
};

// blocks: the drawing as it is and, where it may be, taller. words: its labels, each with the ways to set it in lines.
// rim: px round the shapes. outside: what a name outside its shape costs. Null if there is no way that costs less than under.
function layOut(blocks, wordsOf, { width, height, type, rim = EDGE, outside = 0, under = Infinity }) {
  const { shapes, view: [w, h] } = blocks[0];
  // A word that is wider than the column makes it wider, and the drawing is shown smaller.
  const room = Math.max(width, ...wordsOf.map((n) => n.ways.at(-1).w + 2 * EDGE));
  const fit = (ways, most) => {
    const some = ways.filter((way) => way.w <= most);
    return (some.length ? some : ways.slice(-1)).slice(0, 3).map((way, more) => ({ ...way, more }));
  };
  const most = Math.min((width - 2 * rim) / w, (height - 2 * rim) / h); // the scale with no labels
  // Each comes in several sizes.
  const forms = blocks.map((block) => {
    const plan = survey(block);
    const names = wordsOf.map((n) => ({ ...nameIn(plan, n), over: fit(n.ways, Math.min(OVER * type.line, room - 2 * EDGE)), aside: fit(n.ways, Math.min(ASIDE * type.line, room / 2)) }));
    const near = (a, b) => Math.abs(a - b) <= a / 10;
    for (const n of names) n.like = new Set(names.filter((m) => m !== n && !m.number === !n.number && m.part.closed === n.part.closed && near(n.part.w, m.part.w) && near(n.part.h, m.part.h)).map((m) => m.on));
    const form = { block, plan, names, solid: plan.parts.filter((p) => p.solid), sizes: [] };
    for (let share = 1; share > 0.1; share -= 0.05) form.sizes.push({ form, S: most * share, share, rim, outside, small: SMALL * (1 / share - 1) + STRETCHED * (block.view[1] / h - 1), orders: [...ORDERS] });
    return form;
  });
  const rows = { many: wordsOf.length, high: Math.max(0, ...forms[0].names.map((n) => n.over[0].h)) + NEAR + 1 };
  const work = { done: 0 };
  let best = { cost: under };
  const keep = (size, L) => {
    if (size.form !== forms[0] && L.taken[1] + size.down + L.taken[3] > TALLEST * height) return;
    if (!size.low || L.cost < size.low.cost) size.low = L;
    if (L.cost + size.small < best.cost) best = { ...L, cost: L.cost + size.small, size };
  };
  // Sets the labels out with the shapes at one size, in as many of the orders that are left for it, as long as that can
  // still be the cheapest.
  const look = (size, many) => {
    if (!size) return;
    const { S, small, form: { names, plan, solid } } = size;
    for (const by of size.orders.splice(0, many)) {
      if (small >= best.cost || (best.at && work.done > MOST)) return;
      if (!size.names) {
        const [across, down] = plan.view.map((v) => v * S);
        Object.assign(size, { across, down, slack: room - across, tall: height, line: type.line, rows, solid });
        const owns = names.map((n) => placeIn(n, plan.inked, S));
        size.names = names.map((n, i) => {
          // Those asked to one side are in their shapes only when all of them are, and their shapes are of one size: under
          // the bars of a chart they are its axis, and in the bars that have room they would read as values.
          const apart = n.side && !n.number && names.some((m, k) => m.side === n.side && (!owns[k] || (m !== n && !n.like.has(m.on))));
          const own = apart ? null : owns[i];
          return { ...n, own, places: [...(own ? [own] : []), ...placesBy(n, plan.inked, size)] };
        });
        // Each in its best place, whatever the others do, would cost this much.
        size.least = size.names.reduce((sum, n) => sum + n.places[0].least, small);
      }
      if (size.least >= best.cost) return;
      keep(size, settle(size.names, by, size, work));
    }
  };
  // Where the labels cost much more than each would by itself, one may have come off badly as the others had the room that
  // it needs: at the three sizes that came out cheapest they make room for it, and go in MIXED more orders.
  const mend = () => {
    const sizes = forms.flatMap((f) => f.sizes).filter((size) => size.low).sort((a, b) => a.low.cost + a.small - b.low.cost - b.small);
    for (const size of sizes.slice(0, 3)) {
      if (size.least < best.cost && size.low.cost + size.small < best.cost + 2 * DEAR) keep(size, shoved(size.names, size.low, size, work));
      for (let go = 1; go <= MIXED && size.low.cost + size.small > size.least + DEAR && size.least < best.cost && work.done <= MOST; go++) {
        const random = rng(go);
        const turn = wordsOf.map(() => random());
        keep(size, settle(size.names, (n) => turn[n.i], size, work));
      }
    }
  };
  // First a few sizes far apart, in one order each; then the best of them and those next to it, in every order; then all
  // the rest. So a drawing with many labels has had the sizes that suit it by the time the looking ends.
  for (const { sizes } of [...forms].reverse()) for (const i of [0, 5, 10, 13, 15]) look(sizes[i], 1);
  const { form: found, share: shown } = best.size ?? forms[0].sizes[0];
  const at = (sizes) => Math.max(0, sizes.findIndex((size) => size.share === shown));
  for (const { sizes } of [found, ...forms.filter((f) => f !== found)]) for (const i of [0, 1, -1, 2, -2]) look(sizes[at(sizes) + i], ORDERS.length);
  for (const { sizes } of forms) for (const size of sizes) look(size, ORDERS.length);
  mend();
  if (!best.at) return null;
  const { at: places, taken: [ML, MT, MR, MB], size } = best;
  const { S, share, across, down, form } = size;
  const outlines = new Map(form.block.shapes.map((s) => [s.id, outline(s, S)]));
  const ideal = new Map([...outlines].map(([id, o]) => [id, o.closed ? [...o.pts, o.pts[0]] : o.pts]));
  const set = wordsOf.map(({ on, text, number }, i) => {
    const { way: { lines }, side, box, leader } = places[i];
    return { on, text, number, lines, side, box, leader, dot: Boolean(leader) && size.names[i].part.seen };
  });
  // The shapes that stand whole in one of solid ink, and all that each stands in.
  const inInk = new Map();
  for (const p of form.plan.parts) {
    const inks = [...p.outer].filter((q) => shapes.find((s) => s.id === q.id).style === 'filled').sort((a, b) => a.area - b.area);
    if (inks.length) inInk.set(p.id, { ink: inks[0].id, all: [...p.outer].map((q) => q.id) }); // ink: the nearest round it
  }
  return { cost: best.cost, S, share, inInk, compared: work.done, type, labels: set, forms: outlines, ideal, ML, MT, W: Math.min(ML + across + MR, room), H: MT + down + MB };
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

// How wide a drawing is for its height, without its words.
export function shapeOf({ shapes }) {
  const [x0, y0, x1, y1] = extent(shapes.flatMap((s) => outline(s, 1).pts));
  return (x1 - x0) / Math.max(1, y1 - y0);
}

// The two short lines of an arrow's head, each from its back to the tip.
function headOf(pts) {
  const tip = pts.at(-1);
  let k = pts.length - 2;
  while (k > 0 && Math.hypot(tip[0] - pts[k][0], tip[1] - pts[k][1]) < 8) k--;
  const a = Math.atan2(tip[1] - pts[k][1], tip[0] - pts[k][0]);
  return [-0.45, 0.45].map((turn) => [[tip[0] - Math.cos(a + turn) * 11, tip[1] - Math.sin(a + turn) * 11], tip]);
}

// The last layout of each diagram, and what it was laid out for: every card of a deck may show the same one.
const laid = new WeakMap();

const FADE = 32; // px at an edge of a drawing that scrolls (CSS: .pan)

// Draws a diagram block. lit: shape ids to light up; numbered: shape ids whose labels become numbers 1, 2, ... in
// that order (a label quiz); hidden: shape ids whose labels say "?" until they may be told, in the room the words will
// take, so that nothing moves then. Returns the drawing (svg), in the box it measures its column by, highlight(ids, sight),
// which lights other shapes without redrawing and has those in sight (sight, if not the lit ones) where it scrolls, tell(),
// which puts the hidden labels' words in, and wide: whether it is more than twice as wide as high, which half a card makes
// too small.
export function drawDiagram(block, { lit = [], numbered = [], hidden = [], seed = '' } = {}) {
  const svg = svgEl('svg', { class: 'doodle', role: 'img' });
  const named = (block.labels ?? []).map((l) => (numbered.includes(l.on) ? String(numbered.indexOf(l.on) + 1) : l.text));
  const describe = () => {
    const said = named.filter((_, i) => !hidden.includes(block.labels[i].on));
    const kept = named.length - said.length;
    svg.setAttribute('aria-label', [block.title ?? 'Diagram', said.length && `${said.length > 1 ? 'The labelled parts are' : 'The labelled part is'} ${said.join(', ')}`, kept && `${kept === 1 ? '1 part is' : `${kept} parts are`} marked with a question mark`].filter(Boolean).join('. '));
  };
  describe();
  const hatch = `hatch-${++uid}`;
  const groups = new Map(); // shape id -> its <g>
  const marks = new Map(); // shape id -> its label's <g>
  let on = [lit];

  function render(L) {
    const { type, labels, forms, inInk, ML, MT, W, H } = L;
    svg.setAttribute('viewBox', `0 0 ${Math.ceil(W)} ${Math.ceil(H)}`);
    svg.style.maxWidth = `${Math.ceil(W)}px`; // no bigger than drawn, a pixel for a pixel
    svg.style.width = L.sideways ? svg.style.maxWidth : '';
    box.classList.toggle('sideways', L.sideways === true);
    groups.clear();
    marks.clear();
    const defs = svgEl('defs');
    const pattern = svgEl('pattern', { id: hatch, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    pattern.append(svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'hatch-line' }));
    defs.append(pattern);
    const art = svgEl('g', { transform: `translate(${ML} ${MT})` });
    svg.replaceChildren(defs, art);

    // In the lesson's order, but a shape inside one of solid ink comes after it, or the ink would hide it.
    const drawShape = (s) => {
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
        for (const side of headOf(o.pts)) g.append(svgEl('path', { d: d(stroke(side, false, rand, 0.4)), class: 'line' }));
      }
      art.append(g);
      // What stands on this ink has a patch of the paper under it, a little larger than itself, so that its own ink shows. All
      // the patches come before any of that ink: none is on another shape's.
      for (const p of block.shapes.filter((p) => inInk.get(p.id)?.ink === s.id)) {
        const { closed, pts } = forms.get(p.id);
        for (const line of [pts, ...(p.kind === 'arrow' ? headOf(pts) : [])]) art.append(svgEl('path', { d: closed ? closedD(line) : d(line), class: closed ? 'patch' : 'patch open' }));
      }
      groups.set(s.id, g);
    };
    let waiting = [...block.shapes];
    while (waiting.length) {
      const next = waiting.find((s) => !(inInk.get(s.id)?.all ?? []).some((id) => waiting.some((o) => o.id === id)));
      drawShape(next);
      waiting = waiting.filter((s) => s !== next);
    }

    // The labels, each in its place, with a line to its shape unless it stands in it or, a line's name, right by it.
    for (const l of labels) {
      const [x0, y0, x1, y1] = l.box;
      const g = svgEl('g', { class: `label${l.number ? ' numbered' : ''}`, 'data-label': l.on });
      if (l.leader) {
        const [from, target] = l.leader.map(([x, y]) => [ML + x, MT + y]);
        const rand = rng(hashSeed(`${seed}:label:${l.on}`));
        g.append(svgEl('path', { d: d(stroke([from, target], false, rand, 0.5)), class: 'leader' }));
        // Only in its shape: on a line, as on the outline of what stands round others, a dot would read as a point of it.
        if (l.dot) g.append(svgEl('circle', { cx: target[0].toFixed(1), cy: target[1].toFixed(1), r: 2, class: 'dot' }));
      }
      const anchor = l.number || l.side === 'in' || l.side === 'above' || l.side === 'below' ? 'middle' : l.side === 'left' ? 'end' : 'start';
      const x = ML + (anchor === 'middle' ? (x0 + x1) / 2 : anchor === 'end' ? x1 : x0);
      // In a square: a number in a ring is one to press on this page.
      if (l.number) g.append(svgEl('rect', { x: ML + x0, y: MT + y0, width: x1 - x0, height: y1 - y0, rx: 4, class: 'badge' }));
      const lines = hidden.includes(l.on) ? ['?'] : l.lines;
      const text = svgEl('text', { x, y: MT + y0 + (y1 - y0 - lines.length * type.line) / 2 + type.base, 'text-anchor': anchor });
      lines.forEach((line, i) => {
        const span = svgEl('tspan', { x, dy: i ? type.line : 0 });
        span.textContent = line;
        text.append(span);
      });
      g.append(text);
      svg.append(g);
      marks.set(l.on, g);
    }
    highlight(...on);
  }

  function highlight(ids = [], sight = ids) {
    on = [ids, sight];
    for (const [id, g] of groups) g.classList.toggle('lit', ids.includes(id));
    for (const [id, g] of marks) g.classList.toggle('lit', ids.includes(id));
    if (shown?.sideways && sight.length) uncover(sight);
  }

  // A drawing wider than its column scrolls sideways (.pan), and fades at an edge while there is more of it past that. The
  // parts in play come into sight, clear of the fade, and their labels with them where there is room.
  const beyond = () => (shown?.sideways ? [pan.scrollLeft, pan.scrollWidth - pan.clientWidth - pan.scrollLeft] : [0, 0]);
  const edge = () => beyond().forEach((px, i) => box.classList.toggle(['before', 'more'][i], px > 1));
  function uncover(ids) {
    const { left, width } = pan.getBoundingClientRect();
    const span = (...of) => {
      const parts = ids.flatMap((id) => of.map((g) => g.get(id))).filter(Boolean).map((g) => g.getBoundingClientRect());
      return [Math.min(...parts.map((r) => r.left)) - left, Math.max(...parts.map((r) => r.right)) - left];
    };
    const room = width - 2 * FADE;
    const labelled = span(groups, marks);
    const [from, to] = labelled[1] - labelled[0] > room ? span(groups) : labelled;
    const [before, after] = beyond().map((px) => Math.min(px, FADE));
    if (from < before || to > width - after) pan.scrollLeft += to - from > room ? from - FADE : (from + to - width) / 2;
  }

  // It fits its column: drawn once it is laid out, before it is painted, and again whenever the column's width, the
  // height a picture may have or its small text changes (full screen and back, the Text and Font settings, a font that
  // comes late). Two boxes out of sight tell: one as wide as the column, and in it the labels' words, as tall as a
  // picture may be. The drawing changes the size of neither, so it never sets itself off.
  const words = document.createElement('span');
  words.textContent = named.join(' ');
  const ruler = Object.assign(document.createElement('div'), { className: 'ruler' });
  ruler.append(words);
  const pan = Object.assign(document.createElement('div'), { className: 'pan' });
  const box = Object.assign(document.createElement('div'), { className: 'drawing' });
  pan.append(svg);
  box.append(pan, ruler);
  pan.addEventListener('scroll', edge, { passive: true });
  let drawn = '';
  let shown = null; // the layout this drawing has; laid may hold another one's by now
  const fit = () => {
    const width = Math.floor(ruler.getBoundingClientRect().width);
    const height = words.offsetHeight;
    const now = `${width} ${words.offsetWidth} ${height}`;
    if (width <= 2 * EDGE || now === drawn) return;
    drawn = now;
    const key = `${now} ${numbered}`;
    if (laid.get(block)?.key !== key) laid.set(block, { key, L: fitLabels(block, { width, height, type: typeAt(ruler), numbered }) });
    shown = laid.get(block).L;
    render(shown);
    edge();
  };
  made.add(fit);
  const sizes = new ResizeObserver(fit);
  sizes.observe(ruler);
  sizes.observe(words);
  const tell = () => {
    if (!hidden.length) return;
    hidden = [];
    describe();
    if (shown) render(shown);
  };
  return { svg: box, highlight, tell, wide: shapeOf(block) > 2 };
}
