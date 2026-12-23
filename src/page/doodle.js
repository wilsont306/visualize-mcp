// A lesson's diagram, drawn by hand in SVG: the model names a few shapes in a coordinate box and labels some of them;
// this traces each shape as a pencil line that wavers, overshoots its start and is gone over twice, shades regions
// with hatching, and writes the labels in the margins with a leader line to their shape. The same diagram can be drawn
// again with other shapes lit (a step, a flashcard) or with some labels swapped for numbers (a label quiz). It is drawn
// a pixel for a pixel: the labels are the page's small text at every width, and the shapes take the room they leave. In
// a column where the margins would leave too little (a phone), the labels move above and below their shapes.
import { rng, noise1, hashSeed } from './sketch/random.js';

const NS = 'http://www.w3.org/2000/svg';
const LEAST = 0.8; // the share of the size the shapes could have with no labels that the margins have to leave them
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

const boxesMeet = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
const grow = ([x0, y0, x1, y1], dx, dy = dx) => [x0 - dx, y0 - dy, x1 + dx, y1 + dy];

const LIFT = 6; // px a label is lifted off its shape at a time
const FAR = 180; // px off its shape at most, for a place no leader line runs through
const SHARES = [0.5, 0.25, 0.75, 0, 1]; // where along its shape's width a label is tried: its middle first

// The places a label may stand on these sides of its shape (above, below), working away from it, in the shapes' px: its
// box, over a point of the shape's width, or as near that as keeps it over the drawing (across px wide), off px from the
// shape; and leader, the line from it into the shape, length px long.
function* spots(l, sides, most, across, aim) {
  const { w, h } = l.over;
  const [x0, y0, x1, y1] = l.box;
  for (let off = EDGE; off <= most; off += LIFT) {
    for (const side of sides) {
      for (const share of SHARES) {
        const over = x0 + (x1 - x0) * share;
        const x = w > across ? (across - w) / 2 : Math.min(Math.max(over - w / 2, 0), across - w);
        const y = side === 'above' ? y0 - off - h : y1 + off;
        const from = [Math.min(Math.max(over, x + NEAR), x + w - NEAR), side === 'above' ? y + h : y];
        const into = aim(l.on, from);
        yield { side, off, box: [x, y, x + w, y + h], leader: [from, into], length: Math.hypot(from[0] - into[0], from[1] - into[1]) };
      }
    }
  }
}

// Gives each label that goes above or below its shape the clear place there with the shortest leader line: its words off
// every outline and off the labels placed before it, and no leader line through any words. The short names of small
// parts go first, so they sit by them: a wide shape's name can hang anywhere along it, and a long one reads well further
// off. Those are the labels asked for there, each on the side asked for, or on the other where that has no room, or else
// in a side margin. narrow: all of them, each on whichever side is nearer, and never in a margin. Returns the boxes.
function placeOver(labels, outlines, aim, across, down, narrow) {
  const placed = [];
  const crossed = (box) => outlines.some((o) => boxesMeet(o.box, box) && o.pts.some((p, i) => i > 0 && segmentHitsBox(o.pts[i - 1], p, box)));
  const asked = (l) => l.side === 'above' || l.side === 'below';
  const loose = (l) => l.box[2] - l.box[0] + l.over.w;
  for (const l of labels.filter((x) => narrow || asked(x)).sort((a, b) => loose(a) - loose(b))) {
    const first = asked(l) ? l.side : (l.box[1] + l.box[3]) / 2 < down / 2 ? 'above' : 'below';
    const other = first === 'above' ? 'below' : 'above';
    const look = (sides, most, ok) => {
      let best = null;
      for (const spot of spots(l, sides, most, across, aim)) {
        if (best && spot.off >= best.length) break; // no line from here on is shorter
        if (best && spot.length >= best.length) continue;
        if (!crossed(grow(spot.box, CLEAR)) && !placed.some((p) => boxesMeet(p.box, grow(spot.box, GAP, NEAR))) && ok(spot)) best = spot;
      }
      return best;
    };
    const unstruck = (spot) => !placed.some((p) => segmentHitsBox(...spot.leader, grow(p.box, NEAR)) || segmentHitsBox(...p.leader, grow(spot.box, NEAR)));
    // Past everything there is always room: where no place is free of leader lines, the nearest that is clear of the rest.
    l.place = narrow ? look([first, other], FAR, unstruck) ?? look([first, other], Infinity, () => true) : look([first], FAR, unstruck) ?? look([other], FAR, unstruck);
    l.side = l.place?.side ?? ((l.box[0] + l.box[2]) / 2 <= across / 2 ? 'left' : 'right');
    if (l.place) placed.push(l.place);
  }
  return placed.map((p) => p.box);
}

// Spreads labels that want to sit at y so they do not overlap, keeping them within [top, bottom].
function spread(items, top, bottom) {
  items.sort((a, b) => a.want - b.want);
  let y = top;
  for (const it of items) {
    it.y = Math.max(it.want - it.h / 2, y);
    y = it.y + it.h + NEAR;
  }
  let over = y - NEAR - bottom;
  for (let i = items.length - 1; i >= 0 && over > 0; i--) {
    const room = i === 0 ? items[i].y - top : items[i].y - (items[i - 1].y + items[i - 1].h + NEAR);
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
    const xs = o.pts.map((p) => p[0]);
    const ys = o.pts.map((p) => p[1]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const own = area(o.pts);
    const covered = [...forms].some(([other, f]) => other !== id && f.closed && area(f.pts) < own && inside(mid, f.pts));
    if (inside(mid, o.pts) && !covered) aims.set(id, mid);
  }
  return (id, from) => aims.get(id) ?? nearest(ideal.get(id), from);
}

// Where a diagram's labels go: its scale S (px per unit), the labels with their sides and their words in lines (aside: in
// a margin; over: above or below their shape, with their place there), every shape's outline in px (forms, and ideal:
// closed ones back to their start), aim(id, from) for leader lines, the shapes' width across, the margins left of them
// and over them (ML, MT), and the whole drawing's size W by H. narrow: every label above or below its shape. room: the
// column's width. type: the text the labels are in (without a page, PLAIN). numbered: the shapes whose labels are
// numbers, each in a disc.
export function layoutLabels(block, { scale: S, narrow = false, room = Infinity, type = PLAIN, numbered = [] }) {
  const [across, down] = block.view.map((v) => v * S);
  // Every shape's ideal outline, so labels can be kept off them and leader lines aimed into them.
  const forms = new Map(block.shapes.map((s) => [s.id, outline(s, S)]));
  const ideal = new Map([...forms].map(([id, o]) => [id, o.closed ? [...o.pts, o.pts[0]] : o.pts]));
  const boxes = new Map([...ideal].map(([id, pts]) => [id, extent(pts)]));
  const labels = (block.labels ?? []).map((l) => {
    const box = boxes.get(l.on);
    const number = numbered.indexOf(l.on) + 1;
    const inLines = (most) => {
      if (number) return { lines: [String(number)], w: type.line + NEAR, h: type.line + NEAR };
      const lines = wrap(l.text, Math.min(most * type.line, (room - GAP) / 2), type.width);
      return { lines, w: Math.max(...lines.map(type.width)), h: lines.length * type.line };
    };
    const side = l.side ?? ((box[0] + box[2]) / 2 <= across / 2 ? 'left' : 'right');
    return { ...l, number, side, box, aside: inLines(ASIDE), over: inLines(OVER) };
  });
  const aim = aimer(forms, ideal);
  const outlines = [...ideal].map(([id, pts]) => ({ pts, box: boxes.get(id) }));
  const tops = placeOver(labels, outlines, aim, across, down, narrow);
  const margin = (side) => Math.max(0, ...labels.filter((l) => l.side === side).map((l) => l.aside.w + GAP));
  const [ML, MR] = [Math.max(EDGE, margin('left'), ...tops.map((b) => -b[0])), Math.max(EDGE, margin('right'), ...tops.map((b) => b[2] - across))];
  let [MT, MB] = [Math.max(EDGE, ...tops.map((b) => -b[1])), Math.max(EDGE, ...tops.map((b) => b[3] - down))];
  // As tall as the labels down each side need.
  const stack = (side) => labels.filter((l) => l.side === side).reduce((sum, l) => sum + l.aside.h + NEAR, -NEAR);
  const more = Math.max(0, stack('left') - (MT + down + MB), stack('right') - (MT + down + MB)) / 2;
  [MT, MB] = [MT + more, MB + more];
  return { S, narrow, type, labels, forms, ideal, aim, across, ML, MT, W: ML + across + MR, H: MT + down + MB };
}

// The layout to draw in a column width px wide, and no more than height px tall: the one that draws the shapes the
// biggest. The labels keep their size, so the shapes give up what is over. They stand in the margins while that leaves
// the shapes LEAST of what they could have, and else above and below them.
export function fitLabels(diagram, { width, height, ...options }) {
  const block = trimmed(diagram);
  const [w, h] = block.view;
  const most = Math.min((width - 2 * EDGE) / w, (height - 2 * EDGE) / h); // with no labels
  const biggest = (narrow, tall = height) => {
    for (let scale = most; ; ) {
      const L = layoutLabels(block, { ...options, room: width, scale, narrow });
      const over = Math.max((L.W - width) / w, (L.H - tall) / h);
      if (over <= 0 || scale === most / 8) return L;
      scale = Math.max(Math.min(scale - over, scale * 0.97), most / 8);
    }
  };
  const full = biggest(false);
  if (full.W <= width && full.S >= LEAST * most) return full;
  // Where so many labels stand over each other that the shapes would be lost among them, it is as tall as it needs.
  const [held, free] = [biggest(true), biggest(true, Infinity)];
  const narrow = held.S < free.S / 2 ? free : held;
  return narrow.S > full.S ? narrow : full;
}

// The small text where a drawing stands, as layoutLabels takes it.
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
    const { type, labels, forms, aim, across, ML, MT, W, H } = L;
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
        const fill = svgEl('path', { d: closedD(o.pts), class: s.style === 'filled' ? 'fill solid' : 'fill' });
        if (s.style !== 'filled') fill.setAttribute('fill', `url(#${hatch})`);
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

    // Labels: side ones in the margins, spread so they do not overlap; the others in their place above or below their
    // shape. Each has a leader line into its shape, also right beside it: on a grid of parts, "just above" can mean
    // either of two. x: where its lines start, end or have their middle (anchor), and y the top of the first.
    const write = (l, { lines, w, h }, { x, y, anchor, from }) => {
      const g = svgEl('g', { class: `label${l.number ? ' numbered' : ''}`, 'data-label': l.on });
      const target = aim(l.on, [from[0] - ML, from[1] - MT]).map((v, i) => v + (i ? MT : ML));
      const rand = rng(hashSeed(`${seed}:label:${l.on}`));
      g.append(svgEl('path', { d: d(stroke([from, target], false, rand, 0.5)), class: 'leader' }));
      g.append(svgEl('circle', { cx: target[0].toFixed(1), cy: target[1].toFixed(1), r: 2, class: 'dot' }));
      if (l.number) g.append(svgEl('circle', { cx: x, cy: y + h / 2, r: w / 2, class: 'badge' }));
      const text = svgEl('text', { x, y: y + (h - lines.length * type.line) / 2 + type.base, 'text-anchor': anchor });
      lines.forEach((line, i) => {
        const span = svgEl('tspan', { x, dy: i ? type.line : 0 });
        span.textContent = line;
        text.append(span);
      });
      g.append(text);
      svg.append(g);
      marks.set(l.on, g);
    };
    for (const side of ['left', 'right']) {
      const items = labels.filter((l) => l.side === side).map((l) => ({ l, want: MT + (l.box[1] + l.box[3]) / 2, h: l.aside.h }));
      spread(items, 0, H);
      const edge = side === 'left' ? ML - GAP : ML + across + GAP;
      const out = side === 'left' ? -1 : 1;
      for (const { l, y, h } of items) write(l, l.aside, { x: l.number ? edge + (out * l.aside.w) / 2 : edge, y, anchor: l.number ? 'middle' : side === 'left' ? 'end' : 'start', from: [edge - out * (l.number ? 0 : NEAR), y + h / 2] });
    }
    for (const l of labels.filter((x) => x.place)) {
      const { box, leader } = l.place;
      write(l, l.over, { x: ML + (box[0] + box[2]) / 2, y: MT + box[1], anchor: 'middle', from: [ML + leader[0][0], MT + leader[0][1]] });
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
