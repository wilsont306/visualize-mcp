// The notebook's own marks, drawn in pencil and ink: a box round the formula and each button, a line under the
// title, the slider tracks, a ring round the chosen view, and the progress marks of the predictions (a tick, a cross,
// or a dash for one not tried yet). Each is an SVG path laid over its element (marked
// data-sketch="box|underline|track|ring|tick|cross|dash") and redrawn when the element changes size, so it always fits.
import { rng, noise1, hashSeed } from './sketch/random.js';

const NS = 'http://www.w3.org/2000/svg';
const PAD = 8; // the drawing may run this far past its element

// A hand-ruled line from a to b: it bows a little, wavers, and runs past both ends.
function ruled(a, b, rand, noise, { over = [2, 4], wobble = 0.7 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const dx = (b[0] - a[0]) / len;
  const dy = (b[1] - a[1]) / len;
  const o0 = over[0] * (0.5 + rand());
  const o1 = over[1] * (0.5 + rand());
  const bow = (rand() - 0.5) * Math.min(2.4, len * 0.02);
  const walk = rand() * 100;
  const n = Math.max(2, Math.ceil((len + o0 + o1) / 7));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const s = -o0 + ((len + o0 + o1) * i) / n;
    const f = Math.min(1, Math.max(0, s / len));
    const off = noise(walk + s / 26) * wobble + Math.sin(Math.PI * f) * bow;
    pts.push([a[0] + dx * s - dy * off, a[1] + dy * s + dx * off]);
  }
  return pts;
}

const d = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(x + PAD).toFixed(1)} ${(y + PAD).toFixed(1)}`).join('');

const KINDS = {
  box(w, h, rand, noise) {
    const c = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => [x + (rand() - 0.5) * 1.6, y + (rand() - 0.5) * 1.6]);
    return [0, 1, 2, 3].map((i) => d(ruled(c[i], c[(i + 1) % 4], rand, noise, { over: [3, 4] }))).join('');
  },
  underline(w, h, rand, noise) {
    return d(ruled([-2, h + 2], [w + 4, h], rand, noise, { over: [0, 2], wobble: 1 }));
  },
  track(w, h, rand, noise) {
    const y = h / 2;
    const ticks = [9, w - 9].map((x) => d(ruled([x, y - 5], [x, y + 5], rand, noise, { over: [0, 0], wobble: 0.3 })));
    return d(ruled([9, y], [w - 9, y], rand, noise, { over: [0, 0], wobble: 0.6 })) + ticks.join('');
  },
  ring(w, h, rand, noise) {
    const cx = w / 2;
    const cy = h / 2;
    const rx = w / 2 + 6;
    const ry = h / 2 + 4;
    const a0 = -2.4 + rand() * 0.6;
    const sweep = Math.PI * 2 + 0.5;
    const pts = [];
    const n = 48;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const a = a0 + sweep * k;
      const grow = 1 + 0.05 * k + noise(k * 6) * 0.02;
      pts.push([cx + Math.cos(a) * rx * grow, cy + Math.sin(a) * ry * grow]);
    }
    return d(pts);
  },
  // A quick pencil tick: a short stroke down, then a long one up and to the right.
  tick(w, h, rand, noise) {
    const turn = [w * 0.38, h * 0.92];
    return d(ruled([w * 0.05, h * 0.5], turn, rand, noise, { over: [0, 0], wobble: 0.3 })) + d(ruled(turn, [w * 0.98, h * 0.02], rand, noise, { over: [0, 1], wobble: 0.4 }));
  },
  cross(w, h, rand, noise) {
    const o = { over: [0, 1], wobble: 0.3 };
    return d(ruled([w * 0.12, h * 0.1], [w * 0.88, h * 0.9], rand, noise, o)) + d(ruled([w * 0.88, h * 0.1], [w * 0.12, h * 0.9], rand, noise, o));
  },
  dash(w, h, rand, noise) {
    return d(ruled([w * 0.15, h * 0.6], [w * 0.85, h * 0.6], rand, noise, { over: [0, 0], wobble: 0.3 }));
  },
};

export function createChrome() {
  const marks = new Map(); // element -> { svg, path, kind, seed }
  const observer = new ResizeObserver((entries) => {
    for (const e of entries) draw(e.target);
  });

  function draw(el) {
    const m = marks.get(el);
    if (!m) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h) return;
    const rand = rng(m.seed);
    const noise = noise1(rng(m.seed ^ 0x51ed), 61);
    m.svg.setAttribute('viewBox', `0 0 ${w + 2 * PAD} ${h + 2 * PAD}`);
    m.svg.setAttribute('width', w + 2 * PAD);
    m.svg.setAttribute('height', h + 2 * PAD);
    m.path.setAttribute('d', KINDS[m.kind](w, h, rand, noise));
  }

  function add(el) {
    if (marks.has(el)) return;
    const kind = el.dataset.sketch;
    if (!KINDS[kind]) throw new Error(`no sketch kind "${kind}"`);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', `sketch sketch-${kind}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(NS, 'path');
    svg.append(path);
    el.prepend(svg);
    marks.set(el, { svg, path, kind, seed: hashSeed(`${kind}:${el.id || el.textContent.trim().slice(0, 24)}`) });
    observer.observe(el);
    draw(el);
  }

  return {
    add,
    // Forgets an element that is leaving the page, such as an old slider's track.
    remove(el) {
      marks.delete(el);
      observer.unobserve(el);
    },
    // Adds every [data-sketch] element under root.
    scan(root) {
      for (const el of root.querySelectorAll('[data-sketch]')) add(el);
    },
  };
}
