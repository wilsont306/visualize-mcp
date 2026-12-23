// A lesson's diagram, drawn by hand in SVG: the model names a few shapes in a coordinate box and labels some of them;
// this traces each shape as a pencil line that wavers, overshoots its start and is gone over twice, shades regions
// with hatching, and writes the labels in the margins with a leader line to their shape. The same diagram can be drawn
// again with other shapes lit (a step, a flashcard) or with some labels swapped for numbers (a label quiz). In a column
// too narrow for its labels to be read (a phone), the labels move above and below their shapes, or into them, and are
// drawn bigger.
import { rng, noise1, hashSeed } from './sketch/random.js';
import { shapeBox } from '../lesson/check.js';

const NS = 'http://www.w3.org/2000/svg';
const FONT = 16; // label text, in px at full size, as measured
const DRAWN = 18; // and as drawn (lesson.html: .doodle text)
const READABLE = 13; // the smallest a label may show at, in px
const LINE = 18; // one label line
const WRAP_SIDE = 19; // characters on one line of a label in a side margin
const WRAP_TOP = 30; // and above or below a shape
const MARGIN = 150; // a side margin that holds labels
let uid = 0;

const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

// Words into lines of at most n characters (a longer word keeps its own line).
export function wrap(text, n) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > n) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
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

// The width of a line of label text in px as drawn, measured with the real font when there is a canvas to measure
// with. Otherwise an estimate: Patrick Hand averages about 0.37 of its size per character in ordinary text, and
// 0.42 of FONT comes to a little more than that at the drawn size (all capitals run to 0.6).
let ctx2d;
function textWidth(line) {
  try {
    ctx2d ??= document.createElement('canvas').getContext('2d');
    if (ctx2d) {
      ctx2d.font = `${DRAWN}px "Patrick Hand", "Comic Sans MS", cursive`;
      const w = ctx2d.measureText(line).width;
      if (w > 0) return w;
    }
  } catch {}
  return line.length * FONT * 0.42;
}

// Does the segment a-b pass through the box [x0, y0, x1, y1]? (Liang-Barsky clipping.)
function segmentHitsBox([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      if (t0 > t1) return false;
    }
  }
  return true;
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
// The middle of an outline's box.
const middle = (pts) => [0, 1].map((k) => (Math.min(...pts.map((p) => p[k])) + Math.max(...pts.map((p) => p[k]))) / 2);
// Does one closed outline hold another? They may share an edge, as a table and its rows do.
function holds(outer, inner) {
  const [cx, cy] = middle(inner.pts);
  return inner.pts.every(([x, y]) => inside([x + (cx - x) * 0.05, y + (cy - y) * 0.05], outer.pts));
}
// Is a closed shape filled in, with ink or hatching?
const isFilled = (s) => s.style === 'filled' || s.style === 'shaded' || s.kind === 'region';
// The point halfway along an open line.
function halfway(pts) {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = lens.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] && lens[i] > 0) {
      const t = left / lens[i];
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    left -= lens[i];
  }
  return pts.at(-1);
}

const boxesMeet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// Where an above or below label's text would sit, in the art's px: centred on its shape, just outside it, or lifted
// off further by off px (then a leader line reaches back to the shape). zoom: the label is drawn that much bigger.
function topBox(l, side, lines, off = 0, zoom = 1) {
  const tw = Math.max(...lines.map(textWidth)) * zoom;
  const cx = (l.box[0] + l.box[2]) / 2;
  const hh = lines.length * LINE * zoom;
  const [near, far] = [2 * zoom, 6 * zoom];
  if (side === 'above') return [cx - tw / 2 - near, l.box[1] - far - hh - off, cx + tw / 2 + near, l.box[1] - near - off];
  return [cx - tw / 2 - near, l.box[3] + near + off, cx + tw / 2 + near, l.box[3] + far + hh + off];
}

const LIFT = 6; // px a blocked label is lifted per try
const LIFTS = 30; // tries before it goes to a side margin

// Picks a place for each label so its text crosses no shape's outline and no other label. A label asked for above or
// below keeps its place when that is clear; else it is lifted away from its shape, a little at a time, until it is
// clear (and gets a leader line back to the shape); else the same on the other side; else it goes to a side margin,
// where labels are spread apart with leader lines. Side labels stay where asked. Each label left above or below gets
// place: { box, off }, so the margins can make room for it.
function placeLabels(labels, paths, w, S) {
  const placed = [];
  const clear = (box) => !placed.some((b) => boxesMeet(b, box)) && ![...paths.values()].some((pts) => pts.some((p, i) => i > 0 && segmentHitsBox(pts[i - 1], p, box)));
  for (const l of labels) {
    if (l.side !== 'above' && l.side !== 'below') continue;
    const lines = wrap(l.text, WRAP_TOP);
    let found = null;
    for (const side of [l.side, l.side === 'above' ? 'below' : 'above']) {
      for (let k = 0; k <= LIFTS && !found; k++) {
        const box = topBox(l, side, lines, k * LIFT);
        if (clear(box)) found = { side, box, off: k * LIFT };
      }
      if (found) break;
    }
    if (found) {
      l.side = found.side;
      l.place = found;
      placed.push(found.box);
    } else l.side = (l.box[0] + l.box[2]) / 2 <= (w * S) / 2 ? 'left' : 'right';
  }
  return placed;
}

const NARROW_LIFTS = 60; // tries, in a narrow column, before a label may sit where a leader line crosses it
const CLEAR = 6; // px a narrow label keeps off the outlines, which the hand overshoots at corners
const APART = 4; // px between narrow labels, at full size: a line of the font stands taller than LINE
const SNUG = 2; // px a label inside its shape keeps off the outlines, beside the room there is round a line's letters
const ROOMY = 8; // and when that is plenty, so it is not wrapped further
const BADGE = 11; // the radius of a number's circle (a label quiz)

const crossed = (ideal, [x0, y0, x1, y1], by) => [...ideal.values()].some((pts) => pts.some((p, i) => i > 0 && segmentHitsBox(pts[i - 1], p, [x0 - by, y0 - by, x1 + by, y1 + by])));

// In a narrow column every label goes above or below its shape, since side margins would make the diagram too wide
// to read, and is drawn zoom times its full size. Each takes the nearest clear place on either side (a side label
// tries first the side nearer its shape), lifted away from its shape a little at a time if need be: clear of every
// outline, of the labels placed before it (placed, to start with) and of their leader lines, with its own leader line
// crossing none of them. The narrowest go first, so short names sit by their parts, and long ones, which read well
// further off, move. Returns each label's place: { side, box, off, leader }.
function placeRound(labels, placed, { ideal, aim }, artH, zoom) {
  placed = [...placed];
  const places = new Map();
  const wide = (l) => Math.max(...wrap(l.text, WRAP_TOP).map(textWidth));
  for (const l of [...labels].sort((a, b) => wide(a) - wide(b))) {
    const lines = wrap(l.text, WRAP_TOP);
    const first = l.side === 'above' || l.side === 'below' ? l.side : (l.box[1] + l.box[3]) / 2 < artH / 2 ? 'above' : 'below';
    const sides = [first, first === 'above' ? 'below' : 'above'];
    const spot = (side, k) => {
      const box = topBox(l, side, lines, k * LIFT * zoom, zoom);
      const from = [(box[0] + box[2]) / 2, side === 'above' ? box[3] : box[1]];
      return { side, box, off: k * LIFT * zoom, leader: [from, aim(l.on, from)] };
    };
    let found = null;
    let fallback = null; // clear of outlines and labels, though a leader line crosses it
    for (let k = 0; k < 1000 && !found && !(fallback && k > NARROW_LIFTS); k++) {
      for (const side of sides) {
        const at = spot(side, k);
        const [x0, y0, x1, y1] = at.box;
        const room = APART * zoom;
        if (crossed(ideal, at.box, CLEAR) || placed.some((p) => boxesMeet(p.box, [x0 - room, y0 - room, x1 + room, y1 + room]))) continue;
        fallback ??= at;
        if (placed.some((p) => segmentHitsBox(...at.leader, p.box) || (p.leader && segmentHitsBox(...p.leader, at.box)))) continue;
        found = at;
        break;
      }
    }
    places.set(l, found ?? fallback ?? spot(first, 0));
    placed.push(places.get(l));
  }
  return places;
}

// A text's ways to break into lines: on one, on two as even as they come, and so on.
function wraps(text) {
  const ways = [];
  for (let n = text.length; n > 0; n--) {
    const lines = wrap(text, n);
    ways[lines.length] = lines;
  }
  return ways.filter(Boolean);
}

// A label's place in the middle of its own shape, or null where it can't be read as that shape's name: it does not fit
// there clear of every outline, the shape is filled in or stands on one that is, or another shape has that middle. It
// is wrapped so it has the most room round it, and a number in its circle would fit there too.
function placeWithin(l, { shapes, forms, ideal }, zoom) {
  const own = forms.get(l.on);
  const [cx, cy] = middle(own.pts);
  const under = shapes.filter((s) => forms.get(s.id).closed && inside([cx, cy], forms.get(s.id).pts));
  if (!under.some((s) => s.id === l.on) || under.some((s) => isFilled(s) || (s.id !== l.on && !holds(forms.get(s.id), own)))) return null;
  let place = null;
  let most = SNUG - 1;
  for (const lines of wraps(l.text)) {
    const w = Math.max(2 * BADGE, ...lines.map(textWidth)) * zoom;
    const h = Math.max(2 * BADGE, lines.length * LINE) * zoom;
    const box = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
    let room = 0;
    while (room < ROOMY && !crossed(ideal, box, room + 1)) room++;
    if (room > most) [place, most] = [{ side: 'in', box, lines }, room];
  }
  return place;
}

// Does a label's leader line run through a shape that isn't its own, so that it seems to name that one? Not one it only
// touches, nor one that holds its own or stands in it, nor an arrow or a path: those are lines, to be crossed.
function strays(l, { leader }, { shapes, forms }) {
  const own = forms.get(l.on);
  const line = resample(leader, 2);
  const runsThrough = (pts) => line.some(([x, y]) => [[x - 2, y], [x + 2, y], [x, y - 2], [x, y + 2]].every((p) => inside(p, pts)));
  return shapes.some((s) => {
    const o = forms.get(s.id);
    return s.kind !== 'arrow' && s.kind !== 'path' && runsThrough(o.pts) && !holds(o, own) && !holds(own, o);
  });
}

// Where the labels go in a narrow column: round their shapes. If that has one stray that fits inside its own shape, it
// goes in there, and so does every other that fits, so the diagram reads as one; the rest go round their shapes again.
// art: the shapes, their outlines (forms, ideal) and where leader lines aim. Returns the boxes of the labels.
function placeNarrow(labels, art, artH, zoom) {
  let places = placeRound(labels, [], art, artH, zoom);
  if (labels.some((l) => strays(l, places.get(l), art) && placeWithin(l, art, zoom))) {
    const within = new Map(labels.map((l) => [l, placeWithin(l, art, zoom)]).filter(([, place]) => place));
    places = new Map([...within, ...placeRound(labels.filter((l) => !within.has(l)), [...within.values()], art, artH, zoom)]);
  }
  for (const [l, place] of places) [l.place, l.side] = [place, place.side];
  return [...places.values()].map((p) => p.box);
}

// Spreads labels that want to sit at y so they do not overlap, keeping them within [top, bottom].
function spread(items, top, bottom) {
  items.sort((a, b) => a.want - b.want);
  let y = top;
  for (const it of items) {
    it.y = Math.max(it.want - it.h / 2, y);
    y = it.y + it.h + 4;
  }
  let over = y - 4 - bottom;
  for (let i = items.length - 1; i >= 0 && over > 0; i--) {
    const room = i === 0 ? items[i].y - top : items[i].y - (items[i - 1].y + items[i - 1].h + 4);
    const move = Math.min(over, Math.max(0, room));
    for (let k = i; k < items.length; k++) items[k].y -= move;
    over -= move;
  }
}

// Where a label's leader line ends, so it is plain which part it names: the middle of a closed shape, or the middle
// of an open line. A closed shape whose middle falls inside a smaller shape (a case drawn round its parts) is aimed at
// instead from its nearest edge, as is any shape whose middle is outside it. forms: shape id -> its outline in px;
// ideal: the same as points that come back to their start.
function aimer(forms, ideal) {
  const aims = new Map();
  for (const [id, o] of forms) {
    if (!o.closed) {
      aims.set(id, halfway(o.pts));
      continue;
    }
    const mid = middle(o.pts);
    const own = area(o.pts);
    const covered = [...forms].some(([other, f]) => other !== id && f.closed && area(f.pts) < own && inside(mid, f.pts));
    if (inside(mid, o.pts) && !covered) aims.set(id, mid);
  }
  return (id, from) => aims.get(id) ?? nearest(ideal.get(id), from);
}

// Where a diagram's labels go: its scale S (px per unit), the labels with their sides (and, above, below or in their
// shapes, their place), every shape's outline in px (forms, and ideal: closed ones back to their start), the boxes of
// the labels with a place, aim(id, from) for leader lines, and the margins round the art that hold the labels, with the
// whole drawing's size W by H. narrow: no label in a side margin, each drawn zoom times its full size. No DOM needed
// (the text is measured with the real font when there is a canvas), so it can be tested on its own.
export function layoutLabels(block, { zoom = 1, narrow = false } = {}) {
  const [w, h] = block.view;
  const S = Math.min(480 / w, 340 / h, 8);
  const labels = (block.labels ?? []).map((l) => {
    const shape = block.shapes.find((s) => s.id === l.on);
    const [x0, y0, x1, y1] = shapeBox(shape);
    const side = l.side ?? ((x0 + x1) / 2 <= w / 2 ? 'left' : 'right');
    return { ...l, side, box: [x0 * S, y0 * S, x1 * S, y1 * S] };
  });
  // Every shape's ideal outline, so labels can be kept off them and leader lines aimed into them.
  const forms = new Map(block.shapes.map((s) => [s.id, outline(s, S)]));
  const ideal = new Map([...forms].map(([id, o]) => [id, o.closed ? [...o.pts, o.pts[0]] : o.pts]));
  const aim = aimer(forms, ideal);
  const tops = narrow ? placeNarrow(labels, { shapes: block.shapes, forms, ideal, aim }, h * S, zoom) : placeLabels(labels, ideal, w, S);
  const has = (side) => labels.some((l) => l.side === side);
  const ML = Math.max(has('left') ? MARGIN : 14, 8 - Math.min(0, ...tops.map((b) => b[0])));
  const MR = Math.max(has('right') ? MARGIN : 14, 8 + Math.max(w * S, ...tops.map((b) => b[2])) - w * S);
  const MT = Math.max(14, 8 - Math.min(0, ...tops.map((b) => b[1])));
  const MB = Math.max(14, 8 + Math.max(h * S, ...tops.map((b) => b[3])) - h * S);
  return { S, zoom, narrow, labels, forms, ideal, tops, aim, ML, MR, MT, MB, W: ML + w * S + MR, H: MT + h * S + MB };
}

// The size a layout's labels show at, in px, drawn in a column width px wide: a diagram is never drawn bigger than
// full size, nor (with its labels in the margins) taller than 420px (lesson.html: .doodle).
export const shownAt = (L, width) => DRAWN * L.zoom * Math.min(1, width / L.W, L.narrow ? 1 : 420 / L.H);

// The layout to draw in a column width px wide (0: not known yet). The full one when its labels can be read there;
// else a narrow one, its labels zoomed (in steps of 0.05) until they show at READABLE px or more. layoutFor(options)
// gives a layout, so a caller can keep the ones made.
export function fitLabels(block, width, layoutFor = (options) => layoutLabels(block, options)) {
  const full = layoutFor({});
  if (!(width > 0) || shownAt(full, width) >= READABLE) return full;
  let zoom = 1;
  let L = layoutFor({ zoom, narrow: true });
  for (let k = 0; k < 8 && zoom < 3 && shownAt(L, width) < READABLE; k++) {
    zoom = Math.ceil(zoom * (READABLE / shownAt(L, width)) * 20) / 20;
    L = layoutFor({ zoom, narrow: true });
  }
  return L;
}

// Diagrams fit the width of their column: once first laid out (before they are painted), and again whenever the frame
// changes width.
const fitted = new Set();
let resizing = false;
function columnWidth(svg) {
  const box = svg.parentElement;
  if (!box) return 0;
  const cs = getComputedStyle(box);
  return Math.max(0, box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
}
function follow(d) {
  if (typeof ResizeObserver !== 'function') return;
  const ro = new ResizeObserver(() => {
    const width = columnWidth(d.svg);
    if (!width) return;
    ro.disconnect(); // before the redraw, which would otherwise resize what it observes, in a loop
    fitted.add(d);
    d.fit(width, true);
  });
  ro.observe(d.svg);
  if (resizing) return;
  resizing = true;
  window.addEventListener('resize', () => {
    for (const each of fitted) {
      if (!each.svg.isConnected) fitted.delete(each);
      else {
        const width = columnWidth(each.svg);
        if (width) each.fit(width, false);
      }
    }
  });
}

// Draws a diagram block. lit: shape ids to light up; numbered: shape ids whose labels become numbers 1, 2, ... in
// that order (a label quiz). Returns the svg and highlight(ids), which lights other shapes without redrawing.
export function drawDiagram(block, { lit = [], numbered = [], seed = '' } = {}) {
  const [w, h] = block.view;
  const svg = svgEl('svg', { class: 'doodle', role: 'img' });
  const named = (block.labels ?? []).map((l) => l.text).join(', ');
  svg.setAttribute('aria-label', `${block.title ?? 'Diagram'}${named ? `. Labelled parts: ${named}` : ''}`);
  const hatch = `hatch-${++uid}`;
  const groups = new Map(); // shape id -> its <g>
  const marks = new Map(); // shape id -> its label's <g>
  const number = (id) => numbered.indexOf(id) + 1;
  let on = lit;
  let shown = null;

  function render(L) {
    shown = L;
    const { S, labels, forms, aim, ML, MT, W, H, zoom: z } = L;
    svg.setAttribute('viewBox', `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
    svg.style.maxWidth = `${Math.ceil(W)}px`;
    svg.style.maxHeight = L.narrow ? 'none' : ''; // a narrow layout is as tall as its labels need
    svg.style.setProperty('--dz', String(z)); // label text, zoom times its full size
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
      if (o.closed && isFilled(s)) {
        const fill = svgEl('path', { d: closedD(o.pts), class: s.style === 'filled' ? 'fill solid' : 'fill' });
        if (s.style !== 'filled') fill.setAttribute('fill', `url(#${hatch})`);
        g.append(fill);
      }
      // Gone over twice: a firm line, then a lighter one a little off it.
      for (const [pass, cls] of [[0, 'line'], [1, 'line again']]) {
        for (const pts of strokes(o, rand)) {
          const p = svgEl('path', { d: d(pass ? pts.map(([x, y]) => [x + (rand() - 0.5) * 1.2, y + (rand() - 0.5) * 1.2]) : pts), class: cls, pathLength: 1 });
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
          g.append(svgEl('path', { d: d(stroke([back, tip], false, rand, 0.4)), class: 'line', pathLength: 1 }));
        }
      }
      art.append(g);
      groups.set(s.id, g);
    });

    // Labels: side ones in the margins, spread so they do not overlap; above and below ones centred on their shape;
    // each with a leader line into it, but for those that stand in it. A numbered label shows its number in place of
    // its text.
    const textNode = (lines, x, y, anchor) => {
      const t = svgEl('text', { x, y, 'text-anchor': anchor });
      lines.forEach((line, i) => {
        const span = svgEl('tspan', { x, dy: i ? LINE * z : 0 });
        span.textContent = line;
        t.append(span);
      });
      return t;
    };
    for (const side of ['left', 'right']) {
      const items = labels
        .filter((l) => l.side === side)
        .map((l) => {
          const lines = number(l.on) ? [String(number(l.on))] : wrap(l.text, WRAP_SIDE);
          return { l, lines, want: MT + (l.box[1] + l.box[3]) / 2, h: lines.length * LINE };
        });
      spread(items, 6, H - 6);
      for (const it of items) {
        const g = svgEl('g', { class: `label${number(it.l.on) ? ' numbered' : ''}`, 'data-label': it.l.on });
        const x = side === 'left' ? ML - 14 : ML + w * S + 14;
        const midY = it.y + it.h / 2;
        const target = aim(it.l.on, [x - ML, midY - MT]).map((v, i) => v + (i ? MT : ML));
        const from = [side === 'left' ? x + 5 : x - 5, midY];
        const rand = rng(hashSeed(`${seed}:label:${it.l.on}`));
        g.append(svgEl('path', { d: d(stroke([from, target], false, rand, 0.5)), class: 'leader' }));
        g.append(svgEl('circle', { cx: target[0].toFixed(1), cy: target[1].toFixed(1), r: 1.8, class: 'dot' }));
        if (number(it.l.on)) g.append(svgEl('circle', { cx: side === 'left' ? x - 6 : x + 6, cy: midY, r: BADGE, class: 'badge' }));
        g.append(textNode(it.lines, number(it.l.on) ? (side === 'left' ? x - 6 : x + 6) : x, it.y + FONT - 2, number(it.l.on) ? 'middle' : side === 'left' ? 'end' : 'start'));
        svg.append(g);
        marks.set(it.l.on, g);
      }
    }
    for (const l of labels.filter((x) => x.place)) {
      const { side, box } = l.place;
      const lines = number(l.on) ? [String(number(l.on))] : (l.place.lines ?? wrap(l.text, WRAP_TOP));
      const cx = ML + (box[0] + box[2]) / 2;
      const g = svgEl('g', { class: `label${number(l.on) ? ' numbered' : ''}`, 'data-label': l.on });
      let foot; // of its first line
      let hub; // the middle of a number's circle
      if (side === 'in') {
        hub = MT + (box[1] + box[3]) / 2;
        foot = hub + (FONT - 2 - (lines.length * LINE) / 2) * z;
      } else {
        const top = MT + box[1] + (number(l.on) ? (box[3] - box[1] - LINE * z) / 2 : 0);
        [foot, hub] = [top + (FONT + 1) * z, top + (FONT - 6) * z];
        // A leader line from the label's near edge into its shape (also when it sits right by the shape: on a grid of
        // parts, "just above" can mean either of two).
        const from = [cx, side === 'above' ? MT + box[3] : MT + box[1]];
        const target = aim(l.on, [from[0] - ML, from[1] - MT]).map((v, i) => v + (i ? MT : ML));
        const rand = rng(hashSeed(`${seed}:label:${l.on}`));
        g.append(svgEl('path', { d: d(stroke([from, target], false, rand, 0.5)), class: 'leader' }));
        g.append(svgEl('circle', { cx: target[0].toFixed(1), cy: target[1].toFixed(1), r: 1.8 * z, class: 'dot' }));
      }
      if (number(l.on)) g.append(svgEl('circle', { cx, cy: hub, r: BADGE * z, class: 'badge' }));
      g.append(textNode(lines, cx, foot, 'middle'));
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

  const made = new Map(); // the layouts made, by zoom ('full' for the full one)
  const layoutFor = (options) => {
    const key = options.narrow ? options.zoom : 'full';
    if (!made.has(key)) made.set(key, layoutLabels(block, options));
    return made.get(key);
  };
  render(layoutFor({}));
  follow({
    svg,
    fit(width, first) {
      const L = fitLabels(block, width, layoutFor);
      if (L === shown) return;
      if (!first) svg.classList.remove('fresh'); // a diagram already seen is not inked in again
      render(L);
    },
  });
  return { svg, highlight };
}
