// Live graphs on graph paper, drawn by hand on a canvas. Every value plotted is the template's own: its track is
// sampled once per scene, and each frame only inks the curves up to the current time and moves the marker. Under
// each graph sits a table of the same samples, for anyone who cannot see the curves.
import { IDEAS } from './palette.js';
import { formatNumber as fmt, typeset } from '../core/format.js';
import { rng, noise1, hashSeed } from './sketch/random.js';

const SAMPLES = 241;
const TABLE_ROWS = 11;

// The smallest of 1, 2, 2.5 or 5 times a power of ten that is at least min.
export function niceStep(min) {
  const p = 10 ** Math.floor(Math.log10(min));
  for (const k of [1, 2, 2.5, 5]) if (k * p >= min * (1 - 1e-9)) return k * p;
  return 10 * p;
}

// Whole major squares covering [min, max] at this step: the first line's value and how many squares.
function span(min, max, step) {
  const lo = Math.floor(min / step + 1e-9) * step;
  return { lo, step, count: Math.max(1, Math.ceil((max - lo) / step - 1e-9)) };
}

function fit(min, max, room) {
  let step = niceStep(Math.max((max - min) / room, 1e-12));
  let s = span(min, max, step);
  while (s.count > room) {
    step = niceStep(step * 1.001);
    s = span(min, max, step);
  }
  return s;
}

// Squared graph paper: tries a few square sizes and keeps the one that gives the data the most room. With one
// scale (x and y in the same unit) the shape of the curve is true.
function layout(w, h, xr, yr, oneScale) {
  let best = null;
  for (let minor = 12; minor >= 7; minor -= 0.5) {
    const major = 5 * minor;
    const rx = Math.floor(w / major);
    const ry = Math.floor(h / major);
    if (rx < 1 || ry < 1) continue;
    let ax = fit(xr[0], xr[1], rx);
    let ay = fit(yr[0], yr[1], ry);
    if (oneScale) {
      const step = Math.max(ax.step, ay.step);
      ax = span(xr[0], xr[1], step);
      ay = span(yr[0], yr[1], step);
      if (ax.count > rx || ay.count > ry) continue;
    }
    const used = (((xr[1] - xr[0]) / ax.step) * major * ((yr[1] - yr[0]) / ay.step) * major) / (w * h);
    if (!best || used > best.used * 1.04) best = { minor, major, ax, ay, used };
  }
  return best;
}

// The decimals that write every multiple of a nice step exactly: one for 0.5, two for 0.25.
function decimals(step) {
  let d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  while (d < 15 && Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) > 1e-6 * step * 10 ** d) d++;
  return d;
}

// Tick text as a hand writes it: the digits the step needs, no trailing zeros, powers of ten for big numbers.
export function tickText(v, step) {
  if (Math.abs(v) < step * 1e-6) return '0';
  if (Math.abs(v) >= 1e5) {
    const lead = Math.floor(Math.log10(step) + 1e-9);
    const digits = Math.floor(Math.log10(Math.abs(v))) - lead + decimals(step / 10 ** lead);
    const [mantissa, power] = v.toExponential(Math.max(0, digits)).split('e');
    return `${Number(mantissa)}e${Number(power)}`;
  }
  return String(Number(v.toFixed(decimals(step))));
}

const withUnit = (label, unit) => (unit ? `${label} (${unit})` : label);

// root: an empty element to fill; def: one of the template's graphs; run: { track, horizon }; env: { colours
// (name -> CSS colour), font (font-family), seek(t) }.
export function createGraph(root, def, run, env) {
  const series = def.series.map((s) => ({
    ...s,
    colour: env.colours[IDEAS[s.idea].colour],
    dash: s.dash || s.idea === 'total' ? [7, 5] : [],
    values: new Float64Array(SAMPLES),
  }));
  const times = new Float64Array(SAMPLES);
  const xs = new Float64Array(SAMPLES);
  const isTime = def.x.key === 't';
  const sample = (end) => {
    for (let i = 0; i < SAMPLES; i++) {
      const t = i === SAMPLES - 1 ? end : (end * i) / (SAMPLES - 1); // (end·240)/240 can fall a hair short of end
      const st = run.track.at(t);
      times[i] = t;
      xs[i] = st[def.x.key];
      for (const s of series) s.values[i] = st[s.key];
    }
  };
  sample(run.horizon);
  if (!isTime) {
    // Against anything but time, a rest at the end (a ball that has landed) is one point over and over, so the
    // samples stop at the first of it and spend themselves on the motion.
    const same = (i, j) => xs[i] === xs[j] && series.every((s) => s.values[i] === s.values[j]);
    let rest = SAMPLES - 1;
    while (rest > 0 && same(rest - 1, rest)) rest--;
    if (rest > 0 && rest < SAMPLES - 1) sample(times[rest]);
  }
  const range = (arr) => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of arr) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return [lo, hi];
  };
  const xr = range(xs);
  let yr = series.map((s) => range(s.values)).reduce((a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1])]);
  const xScale = Math.max(Math.abs(xr[0]), Math.abs(xr[1]));
  const yScale = Math.max(Math.abs(yr[0]), Math.abs(yr[1]));
  if (xr[0] > 0) xr[0] = 0;
  if (yr[0] > 0) yr[0] = 0;
  if (yr[1] < 0) yr[1] = 0;
  if (yr[1] - yr[0] < 1e-9 * Math.max(1, Math.abs(yr[1]))) {
    const c = yr[1];
    const d = Math.abs(c) > 0 ? Math.abs(c) * 0.1 : 1;
    yr = [c - d, c + d];
  }
  // A path that barely moves sideways (straight up: x is rounding noise) gets a 1-unit-wide x axis.
  if (xr[1] - xr[0] < 1e-9 * Math.max(1, xScale, yr[1] - yr[0])) xr[1] = xr[0] + 1;
  const oneScale = !isTime && def.x.unit === def.y.unit;

  // The DOM: title, legend, plot and table.
  const title = document.createElement('figcaption');
  title.className = 'graph-title';
  title.textContent = def.title;
  root.append(title);
  if (series.length > 1) {
    const legend = document.createElement('ul');
    legend.className = 'legend';
    for (const s of series) {
      const li = document.createElement('li');
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.dataset.idea = s.idea;
      if (s.dash.length) sw.dataset.dash = '';
      li.append(sw, s.label);
      legend.append(li);
    }
    root.append(legend);
  }
  const plot = document.createElement('div');
  plot.className = 'plot';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.hidden = true;
  plot.append(canvas, tip);
  root.append(plot);
  root.append(table());

  const ctx = canvas.getContext('2d');
  const paper = document.createElement('canvas'); // the parts that do not move, drawn once per size
  const pctx = paper.getContext('2d');
  const seed = hashSeed(def.title);
  let box = null; // the layout in CSS px
  let shown = { t: NaN, hover: -2 };
  let hover = -1;
  let scrubbing = false;
  let pixelRatio = 1;

  function table() {
    const details = document.createElement('details');
    details.className = 'values';
    const summary = document.createElement('summary');
    summary.textContent = `Table of values: ${def.title}`;
    const tbl = document.createElement('table');
    const caption = document.createElement('caption');
    caption.className = 'sr-only';
    caption.textContent = def.title;
    const head = document.createElement('tr');
    // One series: its column is the y axis itself.
    for (const text of [withUnit(def.x.label, def.x.unit), ...series.map((s) => withUnit(series.length === 1 ? def.y.label : s.label, def.y.unit))]) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = text;
      head.append(th);
    }
    const thead = document.createElement('thead');
    thead.append(head);
    const tbody = document.createElement('tbody');
    for (let r = 0; r < TABLE_ROWS; r++) {
      const i = Math.round((r * (SAMPLES - 1)) / (TABLE_ROWS - 1));
      const tr = document.createElement('tr');
      for (const [j, v] of [xs[i], ...series.map((s) => s.values[i])].entries()) {
        const cell = document.createElement(j === 0 ? 'th' : 'td'); // each row is named by its x
        if (j === 0) cell.scope = 'row';
        cell.textContent = typeset(fmt(v, j === 0 ? xScale : yScale));
        tr.append(cell);
      }
      tbody.append(tr);
    }
    tbl.append(caption, thead, tbody);
    // Only the table scrolls, so the summary's focus ring is never clipped.
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    scroll.append(tbl);
    details.append(summary, scroll);
    return details;
  }

  const font = (size) => `${size}px ${env.font}`;
  const toX = (v) => box.x0 + ((v - box.ax.lo) / box.ax.step) * box.major;
  const toY = (v) => box.y0 - ((v - box.ay.lo) / box.ay.step) * box.major;

  // At width 0 (a hidden frame) there is nothing to lay out; the next real width does it.
  function resize(width) {
    if (!width) return;
    pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    pctx.font = font(13);
    const ticksWide = Math.max(...[yr[0], yr[1]].map((v) => pctx.measureText(typeset(tickText(v, niceStep(Math.abs(yr[1] - yr[0]) / 4)))).width));
    const left = Math.ceil(Math.max(30, ticksWide + 12));
    const xLabel = withUnit(def.x.label, def.x.unit);
    // Room on the right for the arrowhead, and for the curves' names where the graph is wide enough to spare it.
    pctx.font = font(14);
    const names = series.length > 1 ? Math.max(...series.map((s) => pctx.measureText(s.label).width)) + 40 : 0;
    const direct = names > 0 && width >= 420;
    const right = direct ? Math.ceil(names) : 20;
    const top = 24;
    const bottom = 24;
    const plotW = Math.max(80, width - left - right);
    let plotH;
    if (oneScale) plotH = Math.min(240, Math.max(96, plotW * ((yr[1] - yr[0]) / (xr[1] - xr[0])) * 1.25 + 24));
    else plotH = Math.min(220, Math.max(130, width * 0.36));
    const L = layout(plotW, plotH, xr, yr, oneScale);
    if (!L) return;
    const height = top + Math.max(L.ay.count * L.major, plotH) + bottom;
    box = { ...L, x0: left, y0: top + L.ay.count * L.major, w: width, h: height, top, xLabel, direct };
    canvas.style.height = `${height}px`;
    for (const c of [canvas, paper]) {
      c.width = Math.round(width * pixelRatio);
      c.height = Math.round(height * pixelRatio);
    }
    drawPaper();
    shown = { t: NaN, hover: -2 };
  }

  // Wobbling ink line from (x0, y0) to (x1, y1), as a hand rules it.
  function handLine(g, noise, walk, x0, y0, x1, y1, amp = 0.55) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.ceil(len / 6));
    const nx = -(y1 - y0) / len;
    const ny = (x1 - x0) / len;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const o = noise(walk + (f * len) / 34) * amp * Math.sin(Math.PI * Math.min(1, f * 4, (1 - f) * 4) * 0.5);
      const x = x0 + (x1 - x0) * f + nx * o;
      const y = y0 + (y1 - y0) * f + ny * o;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }

  function head(g, x, y, angle, size = 7) {
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(x, y);
      g.lineTo(x + size * Math.cos(angle + Math.PI - s * 0.42), y + size * Math.sin(angle + Math.PI - s * 0.42));
    }
    g.stroke();
  }

  function drawPaper() {
    const g = pctx;
    const { x0, y0, major, minor, ax, ay, w, h } = box;
    const noise = noise1(rng(seed), 97);
    g.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    g.clearRect(0, 0, w, h);
    // The squares, aligned with the axes' major lines, filling the canvas and fading at its edges.
    g.lineWidth = 1;
    const cols = Math.ceil(w / minor) + 2;
    const rows = Math.ceil(h / minor) + 2;
    const gx = x0 - Math.ceil(x0 / minor) * minor;
    const gy = y0 - Math.ceil(y0 / minor) * minor;
    for (const [kind, colour, alpha] of [['minor', env.colours.grid, 0.42], ['major', env.colours.gridMajor, 0.7]]) {
      g.strokeStyle = colour;
      g.globalAlpha = alpha;
      g.beginPath();
      for (let i = 0; i < cols; i++) {
        const x = gx + i * minor;
        const isMajor = Math.abs(((x - x0) / major) - Math.round((x - x0) / major)) < 1e-6;
        if ((kind === 'major') !== isMajor) continue;
        g.moveTo(Math.round(x) + 0.5, 0);
        g.lineTo(Math.round(x) + 0.5, h);
      }
      for (let j = 0; j < rows; j++) {
        const y = gy + j * minor;
        const isMajor = Math.abs(((y0 - y) / major) - Math.round((y0 - y) / major)) < 1e-6;
        if ((kind === 'major') !== isMajor) continue;
        g.moveTo(0, Math.round(y) + 0.5);
        g.lineTo(w, Math.round(y) + 0.5);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    for (const [ax0, ay0, ax1, ay1, edge] of [[0, 0, w, 0, 18 / w], [0, 0, 0, h, 10 / h]]) {
      const fade = g.createLinearGradient(ax0, ay0, ax1, ay1);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(edge, 'rgba(0,0,0,1)');
      fade.addColorStop(1 - edge, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade;
      g.fillRect(0, 0, w, h);
    }
    g.globalCompositeOperation = 'source-over';

    // Axes in ink: y at the left, x along zero when zero is in range.
    const xEnd = x0 + ax.count * major;
    const yTop = y0 - ay.count * major;
    const zeroY = ay.lo < 0 && ay.lo + ay.count * ay.step > 0 ? toY(0) : y0;
    g.strokeStyle = env.colours.ink;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    handLine(g, noise, 3, x0, y0 + 4, x0, yTop - 10);
    head(g, x0, yTop - 10, -Math.PI / 2);
    handLine(g, noise, 41, x0 - 4, zeroY, xEnd + 12, zeroY);
    head(g, xEnd + 12, zeroY, 0);

    // Ticks and their numbers in pencil.
    g.lineWidth = 1.2;
    g.font = font(13);
    g.fillStyle = env.colours.graphiteText;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    for (let j = 0; j <= ay.count; j++) {
      const v = ay.lo + j * ay.step;
      const y = toY(v);
      g.beginPath();
      g.moveTo(x0 - 4, y);
      g.lineTo(x0 + 3, y);
      g.stroke();
      g.fillText(typeset(tickText(v, ay.step)), x0 - 7, y);
    }
    // The x axis's name ends the row of numbers under the arrow's tip; numbers it would touch are left out.
    g.font = font(15);
    const nameLeft = xEnd + 14 - g.measureText(box.xLabel).width;
    g.font = font(13);
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const every = Math.ceil(26 / major + g.measureText(typeset(tickText(ax.lo + ax.count * ax.step, ax.step))).width / major);
    for (let i = 0; i <= ax.count; i++) {
      const v = ax.lo + i * ax.step;
      const x = toX(v);
      g.beginPath();
      g.moveTo(x, zeroY - 3);
      g.lineTo(x, zeroY + 4);
      g.stroke();
      const text = typeset(tickText(v, ax.step * every)); // only every `every`-th tick is numbered, so no trailing zeros
      const clear = x + g.measureText(text).width / 2 < nameLeft - 8;
      if (i % every === 0 && clear && !(i === 0 && zeroY === y0)) g.fillText(text, x, y0 + 5);
    }
    if (zeroY === y0) g.fillText('0', x0 - 1, y0 + 5);

    // Axis names in ink.
    g.fillStyle = env.colours.ink;
    g.font = font(15);
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.fillText(box.xLabel, xEnd + 14, y0 + 7);
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.fillText(withUnit(def.y.label, def.y.unit), x0 + 6, yTop - 6);

    // The whole run in pencil, faint: where each curve is going.
    g.lineWidth = 1.25;
    g.globalAlpha = 0.5;
    for (const s of series) {
      g.strokeStyle = env.colours.graphite;
      g.setLineDash(s.dash);
      curve(g, s, SAMPLES - 1);
    }
    g.setLineDash([]);
    g.globalAlpha = 1;

    // Names past the arrow's tip, level with where each curve ends, kept off the axis and 16 px apart.
    if (box.direct) {
      g.font = font(14);
      const nameX = xEnd + 20;
      const ends = series.map((s) => ({ s, y: toY(s.values[SAMPLES - 1]) }));
      for (const e of ends) if (Math.abs(e.y - zeroY) < 9) e.y = zeroY - 9;
      ends.sort((a, b) => a.y - b.y);
      for (let i = ends.length - 2; i >= 0; i--) ends[i].y = Math.min(ends[i].y, ends[i + 1].y - 16);
      const under = 8 - ends[0].y;
      if (under > 0) for (const e of ends) e.y += under;
      g.textBaseline = 'middle';
      for (const e of ends) {
        g.strokeStyle = e.s.colour;
        g.lineWidth = 2;
        g.setLineDash(e.s.dash.length ? [4, 3] : []);
        g.beginPath();
        g.moveTo(nameX, e.y);
        g.lineTo(nameX + 12, e.y);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = env.colours.ink;
        g.fillText(e.s.label, nameX + 16, e.y);
      }
    }
  }

  // Draws samples 0..last of a series as one path, then on to (tailX, tailY) if given.
  function curve(g, s, last, tailX, tailY) {
    g.beginPath();
    for (let i = 0; i <= last; i++) {
      const x = toX(xs[i]);
      const y = toY(s.values[i]);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    if (tailX !== undefined) g.lineTo(tailX, tailY);
    g.stroke();
  }

  function draw(t, st) {
    if (!box || (t === shown.t && hover === shown.hover)) return;
    shown = { t, hover };
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(paper, 0, 0);
    g.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    // The run so far, inked in each idea's colour, ending at the state now.
    let last = 0;
    while (last < SAMPLES - 1 && times[last + 1] <= t) last++;
    const nowX = toX(st[def.x.key]);
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const s of series) {
      g.strokeStyle = s.colour;
      g.setLineDash(s.dash);
      curve(g, s, last, nowX, toY(st[s.key]));
    }
    g.setLineDash([]);
    if (isTime) {
      g.strokeStyle = env.colours.graphite;
      g.lineWidth = 1;
      g.setLineDash([3, 4]);
      g.beginPath();
      g.moveTo(nowX, box.y0);
      g.lineTo(nowX, box.y0 - box.ay.count * box.major);
      g.stroke();
      g.setLineDash([]);
    }
    for (const s of series) dot(g, nowX, toY(st[s.key]), s.colour);

    if (hover >= 0) {
      const x = toX(xs[hover]);
      g.strokeStyle = env.colours.ink;
      g.lineWidth = 1;
      g.setLineDash([2, 3]);
      g.beginPath();
      g.moveTo(x, box.y0);
      g.lineTo(x, box.y0 - box.ay.count * box.major);
      g.stroke();
      g.setLineDash([]);
      for (const s of series) {
        g.beginPath();
        g.arc(x, toY(s.values[hover]), 4, 0, Math.PI * 2);
        g.strokeStyle = s.colour;
        g.lineWidth = 2;
        g.stroke();
      }
    }
  }

  function dot(g, x, y, colour) {
    g.beginPath();
    g.arc(x, y, 4.5, 0, Math.PI * 2);
    g.fillStyle = colour;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = env.colours.paper;
    g.stroke();
  }

  // Hover: a crosshair and the values at the nearest sample. Pressing (or dragging) moves the time there. On a time
  // graph that is the nearest time; on a path (y against x) the nearest point, so a straight-up throw, whose
  // samples share one x, still reads in time order. Ties go to the earlier sample.
  function nearest(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const px = clientX - r.left;
    const py = clientY - r.top;
    const far = (i) => (isTime ? Math.abs(toX(xs[i]) - px) : Math.min(...series.map((s) => Math.hypot(toX(xs[i]) - px, toY(s.values[i]) - py))));
    let best = 0;
    let bestFar = far(0);
    for (let i = 1; i < SAMPLES; i++) {
      const d = far(i);
      if (d < bestFar) [best, bestFar] = [i, d];
    }
    return best;
  }

  function showTip(i) {
    tip.replaceChildren();
    const headLine = document.createElement('div');
    headLine.className = 'tip-head';
    headLine.textContent = typeset(`${def.x.label} = ${fmt(xs[i], xScale)}${def.x.unit ? ` ${def.x.unit}` : ''}`);
    tip.append(headLine);
    for (const s of series) {
      const row = document.createElement('div');
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.dataset.idea = s.idea;
      if (s.dash.length) sw.dataset.dash = '';
      row.append(sw, typeset(`${s.label} ${fmt(s.values[i], yScale)}${def.y.unit ? ` ${def.y.unit}` : ''}`));
      tip.append(row);
    }
    tip.hidden = false;
    const x = toX(xs[i]);
    const onRight = x < box.w * 0.6;
    tip.style.left = onRight ? `${x + 12}px` : '';
    tip.style.right = onRight ? '' : `${box.w - x + 12}px`;
    tip.style.top = `${box.top}px`;
  }

  function onMove(e) {
    if (!box) return;
    hover = nearest(e.clientX, e.clientY);
    showTip(hover);
    // A graph that stops where the motion comes to rest ends at that rest, which lasts to the end of the run.
    if (scrubbing) env.seek(hover === SAMPLES - 1 ? run.horizon : times[hover]);
    env.wake();
  }
  function onLeave() {
    hover = -1;
    tip.hidden = true;
    env.wake();
  }
  function onDown(e) {
    if (!box) return;
    scrubbing = true;
    canvas.setPointerCapture(e.pointerId);
    onMove(e);
  }
  function onUp(e) {
    if (scrubbing) env.release(); // a scrub let go, as a slider let go, tells the host once
    scrubbing = false;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  }
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  return {
    resize,
    draw,
    dispose() {
      root.replaceChildren();
    },
  };
}
