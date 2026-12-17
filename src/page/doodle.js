// A lesson's diagram, drawn by hand in SVG: the model names a few shapes in a coordinate box and labels some of them;
// this traces each shape as a pencil line that wavers, overshoots its start and is gone over twice, shades regions
// with hatching, and writes the labels in the margins with a leader line to their shape. The same diagram can be drawn
// again with other shapes lit (a step, a flashcard) or with some labels swapped for numbers (a label quiz).
import { rng, noise1, hashSeed } from './sketch/random.js';
import { shapeBox } from '../lesson/check.js';

const NS = 'http://www.w3.org/2000/svg';
const FONT = 16; // label text, in px at full size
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

// Draws a diagram block. lit: shape ids to light up; numbered: shape ids whose labels become numbers 1, 2, ... in
// that order (a label quiz). Returns the svg and highlight(ids), which lights other shapes without redrawing.
export function drawDiagram(block, { lit = [], numbered = [], seed = '' } = {}) {
  const [w, h] = block.view;
  const S = Math.min(480 / w, 340 / h, 8);
  const labels = (block.labels ?? []).map((l) => {
    const shape = block.shapes.find((s) => s.id === l.on);
    const [x0, y0, x1, y1] = shapeBox(shape);
    const side = l.side ?? ((x0 + x1) / 2 <= w / 2 ? 'left' : 'right');
    return { ...l, side, box: [x0 * S, y0 * S, x1 * S, y1 * S] };
  });
  const has = (side) => labels.some((l) => l.side === side);
  const ML = has('left') ? MARGIN : 14;
  const MR = has('right') ? MARGIN : 14;
  const topLines = Math.max(0, ...labels.filter((l) => l.side === 'above').map((l) => wrap(l.text, WRAP_TOP).length));
  const bottomLines = Math.max(0, ...labels.filter((l) => l.side === 'below').map((l) => wrap(l.text, WRAP_TOP).length));
  const MT = 14 + topLines * LINE;
  const MB = 14 + bottomLines * LINE;
  const W = ML + w * S + MR;
  const H = MT + h * S + MB;

  const svg = svgEl('svg', { viewBox: `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`, class: 'doodle', role: 'img' });
  svg.style.maxWidth = `${Math.ceil(W)}px`;
  const named = labels.map((l) => l.text).join(', ');
  svg.setAttribute('aria-label', `${block.title ?? 'Diagram'}${named ? `. Labelled parts: ${named}` : ''}`);
  const hatch = `hatch-${++uid}`;
  const defs = svgEl('defs');
  const pattern = svgEl('pattern', { id: hatch, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  pattern.append(svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6, class: 'hatch-line' }));
  defs.append(pattern);
  svg.append(defs);
  const art = svgEl('g', { transform: `translate(${ML} ${MT})` });
  svg.append(art);

  const groups = new Map(); // shape id -> its <g>
  const outlines = new Map(); // shape id -> its ideal points, for leader lines
  block.shapes.forEach((s) => {
    const rand = rng(hashSeed(`${seed}:${block.id}:${s.id}`));
    const o = outline(s, S);
    outlines.set(s.id, o.closed ? [...o.pts, o.pts[0]] : o.pts);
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

  // Labels: side ones in the margins, spread so they do not overlap, each with a leader line to its shape; above and
  // below ones centred on their shape. A numbered label shows its number in place of its text.
  const marks = new Map(); // shape id -> its label's <g>
  const number = (id) => numbered.indexOf(id) + 1;
  const textNode = (lines, x, y, anchor) => {
    const t = svgEl('text', { x, y, 'text-anchor': anchor });
    lines.forEach((line, i) => {
      const span = svgEl('tspan', { x, dy: i ? LINE : 0 });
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
      const target = nearest(outlines.get(it.l.on), [x - ML, midY - MT]).map((v, i) => v + (i ? MT : ML));
      const from = [side === 'left' ? x + 5 : x - 5, midY];
      const rand = rng(hashSeed(`${seed}:label:${it.l.on}`));
      g.append(svgEl('path', { d: d(stroke([from, target], false, rand, 0.5)), class: 'leader' }));
      g.append(svgEl('circle', { cx: target[0].toFixed(1), cy: target[1].toFixed(1), r: 1.8, class: 'dot' }));
      if (number(it.l.on)) g.append(svgEl('circle', { cx: side === 'left' ? x - 6 : x + 6, cy: midY, r: 11, class: 'badge' }));
      g.append(textNode(it.lines, number(it.l.on) ? (side === 'left' ? x - 6 : x + 6) : x, it.y + FONT - 2, number(it.l.on) ? 'middle' : side === 'left' ? 'end' : 'start'));
      svg.append(g);
      marks.set(it.l.on, g);
    }
  }
  for (const l of labels.filter((x) => x.side === 'above' || x.side === 'below')) {
    const lines = number(l.on) ? [String(number(l.on))] : wrap(l.text, WRAP_TOP);
    const cx = ML + (l.box[0] + l.box[2]) / 2;
    const y = l.side === 'above' ? MT + l.box[1] - 8 - (lines.length - 1) * LINE : MT + l.box[3] + FONT + 4;
    const g = svgEl('g', { class: `label${number(l.on) ? ' numbered' : ''}`, 'data-label': l.on });
    if (number(l.on)) g.append(svgEl('circle', { cx, cy: y - 5, r: 11, class: 'badge' }));
    g.append(textNode(lines, cx, y, 'middle'));
    svg.append(g);
    marks.set(l.on, g);
  }

  function highlight(ids = []) {
    for (const [id, g] of groups) g.classList.toggle('lit', ids.includes(id));
    for (const [id, g] of marks) g.classList.toggle('lit', ids.includes(id));
  }
  highlight(lit);
  return { svg, highlight };
}
