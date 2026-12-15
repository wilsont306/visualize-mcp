// The energy bar: one strip of paper holding the scene's whole energy, painted in watercolour, one wash per store
// (kinetic, potential, elastic, heat). As the scene runs the washes trade width and the strip's length stays the same,
// because the total does. The values come from the template's track; the bar only paints them.
import { IDEAS, srgb } from './palette.js';
import { formatNumber as fmt, typeset } from '../core/format.js';
import { rng, hashSeed } from './sketch/random.js';

const HEIGHT = 30; // CSS px

// Smooth 2D value noise in [0, 1], from a seeded lattice that wraps.
function noise2(rand, cols = 48, rows = 6) {
  const v = Float32Array.from({ length: cols * rows }, rand);
  const at = (i, j) => v[(((j % rows) + rows) % rows) * cols + (((i % cols) + cols) % cols)];
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
    return a + (b - a) * sy;
  };
}

// A strip of watercolour wash in one colour, w by h device pixels: pigment settles unevenly, pools along the
// edges, and the paper's tooth shows through.
function paintWash(w, h, colour, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const img = g.createImageData(w, h);
  const rand = rng(seed);
  const blot = noise2(rand);
  const fine = noise2(rand, 160, 16);
  const [r, gr, b] = colour.map((c) => Math.round(c * 255));
  const scale = h / HEIGHT; // device px per CSS px
  for (let y = 0; y < h; y++) {
    const edge = Math.min(y, h - 1 - y) / scale; // CSS px from the nearer long edge
    const pool = 1 + 0.45 * Math.exp(-edge / 1.6);
    for (let x = 0; x < w; x++) {
      const cx = x / scale;
      const cy = y / scale;
      const a = (0.44 + 0.3 * blot(cx / 46, cy / 14) + 0.12 * fine(cx / 7, cy / 5)) * pool + (rand() - 0.5) * 0.07;
      const k = (y * w + x) * 4;
      img.data[k] = r;
      img.data[k + 1] = gr;
      img.data[k + 2] = b;
      img.data[k + 3] = Math.max(0, Math.min(255, a * 230));
    }
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

// root: the element to fill; energy: the template's { unit, stores, total? } (total names the bar's total when it
// is not the usual one, as an orbit's counted from its perigee); run: { track, horizon }; env: { colours (name ->
// CSS colour), font }.
export function createEnergyBar(root, energy, run, env) {
  const stores = energy.stores.map((s) => ({ ...s, colour: IDEAS[s.idea].colour }));
  const states = Array.from({ length: 121 }, (_, i) => run.track.at((run.horizon * i) / 120));
  const total = Math.max(0, ...states.map((st) => stores.reduce((sum, s) => sum + Math.max(0, st[s.key]), 0)));
  // A store's text: values under a millionth of the total are rounding noise and read 0 (see formatNumber).
  const valueText = (v) => typeset(`${fmt(v, total)} ${energy.unit}`);

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.height = `${HEIGHT}px`;
  const list = document.createElement('ul');
  list.className = 'stores';
  // Plain text, not live regions: these change every frame, and the page says what they read when it pauses.
  const values = [...stores, { label: energy.total ?? 'total', idea: 'total' }].map((s, i) => {
    const li = document.createElement('li');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.dataset.idea = s.idea;
    if (s.idea === 'total') sw.dataset.dash = '';
    if (s.hatch) sw.dataset.hatch = '';
    const value = document.createElement('span');
    value.className = 'value';
    // As wide as its widest reading in the run, so a changing number never rewraps the legend.
    const texts = i < stores.length ? states.map((st) => valueText(Math.max(0, st[s.key]))) : [valueText(total)];
    value.style.minWidth = `${Math.max(...texts.map((t) => t.length))}ch`;
    li.append(sw, `${s.label} `, value);
    list.append(li);
    return { value, shown: null };
  });
  root.append(canvas, list);
  values[stores.length].value.textContent = valueText(total);

  const ctx = canvas.getContext('2d');
  let washes = [];
  let width = 0;
  let pixelRatio = 1;
  let last = null;

  // Nothing is painted at width 0 (a hidden frame); the next real width paints it.
  function resize(w) {
    if (!w) return;
    width = w;
    pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * pixelRatio);
    canvas.height = Math.round(HEIGHT * pixelRatio);
    washes = stores.map((s, i) => paintWash(canvas.width, canvas.height, srgb(s.colour), hashSeed(s.key) + i));
    last = null;
  }

  function draw(st) {
    if (!width) return;
    const amounts = stores.map((s) => Math.max(0, st[s.key]));
    const key = amounts.map((v) => v.toPrecision(5)).join();
    if (key === last) return;
    last = key;
    const g = ctx;
    g.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    g.clearRect(0, 0, width, HEIGHT);
    const x0 = 2;
    const x1 = width - 2;
    const y0 = 4;
    const y1 = HEIGHT - 4;
    // The total: a dashed outline the washes always fill, because energy is neither made nor lost.
    g.strokeStyle = env.colours.ink;
    g.lineWidth = 1.2;
    g.setLineDash([5, 4]);
    g.strokeRect(x0 + 0.5, y0 - 2.5, x1 - x0 - 1, y1 - y0 + 5);
    g.setLineDash([]);
    if (total > 1e-12) {
      let x = x0 + 2;
      const room = x1 - x0 - 4;
      g.font = `14px ${env.font}`;
      g.textBaseline = 'middle';
      stores.forEach((s, i) => {
        const w = (room * amounts[i]) / total;
        if (w < 0.5) return;
        const gap = x > x0 + 2 ? 2 : 0; // a sliver of bare paper between washes
        const left = x + gap;
        const right = Math.min(x1 - 2, x + w);
        if (right > left) {
          g.drawImage(washes[i], left * pixelRatio, y0 * pixelRatio, (right - left) * pixelRatio, (y1 - y0) * pixelRatio, left, y0, right - left, y1 - y0);
          if (s.hatch) {
            // a second store of the same idea: pen hatching over the wash, so colour is not the only difference
            g.save();
            g.beginPath();
            g.rect(left, y0, right - left, y1 - y0);
            g.clip();
            g.strokeStyle = env.colours[IDEAS[s.idea].text];
            g.globalAlpha = 0.6;
            g.lineWidth = 1;
            g.beginPath();
            for (let hx = left - (y1 - y0); hx < right; hx += 5) {
              g.moveTo(hx, y1);
              g.lineTo(hx + (y1 - y0), y0);
            }
            g.stroke();
            g.restore();
          }
          // pigment gathers at the wet edge
          g.strokeStyle = env.colours[s.idea === 'heat' ? 'heatText' : s.colour];
          g.globalAlpha = 0.55;
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(right - 0.6, y0 + 1);
          g.lineTo(right - 0.6, y1 - 1);
          g.stroke();
          g.globalAlpha = 1;
          const label = s.label;
          if (right - left > g.measureText(label).width + 14) {
            g.fillStyle = env.colours.ink;
            g.fillText(label, left + 7, (y0 + y1) / 2 + 1);
          }
        }
        x += w;
      });
    }
    amounts.forEach((v, i) => {
      const text = valueText(v);
      if (values[i].shown !== text) {
        values[i].value.textContent = text;
        values[i].shown = text;
      }
    });
  }

  return {
    resize,
    draw,
    dispose() {
      root.replaceChildren();
    },
  };
}
