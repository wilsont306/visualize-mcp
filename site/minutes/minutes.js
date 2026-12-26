// Minute 0 to minute 7: a few pieces of the cell lesson, one on a screen. What it says stands in index.html and words.js, the drawings in draw.js.
import { cell, grain, layers, name, plan, sheet, stack, vesicles } from './draw.js';
import { CELLS, FIRST, PICKS, STEPS, STOPS } from './words.js';

const part = document.querySelector('.minutes'), heard = document.getElementById('heard'), calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 700px)');
const element = (tag, props, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const tell = (words) => { heard.textContent = ''; requestAnimationFrame(() => { heard.textContent = words; }); };
const mark = (right) => { const e = element('i', { className: right ? 'mark right' : 'mark' }); e.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${right ? 'M3.5 8.500 6.700 11.500 12.500 5' : 'M4.500 4.500l7 7M11.500 4.500l-7 7'}"/></svg>`; return e; };
const cite = ([title, href]) => element('a', { className: 'cite', href, target: '_blank', rel: 'noopener' }, element('i', { className: 'leaf' }), title);

// Each drawing is made as large as its place, and again when that gets another size
function draws(box, paint) {
  let was = ''; const run = () => { const { clientWidth: w, clientHeight: h } = box; if (!w || was === `${w} ${h}`) return; was = `${w} ${h}`; paint(w, h, phone.matches ? 'phone' : 'wide'); };
  new ResizeObserver(run).observe(box); return () => { was = ''; run(); };
}

/* ---- A question with its answers: what was picked gets the reason for just that ---- */
function answers(group, { answer, why, source }, solved = () => {}) {
  const all = [...group.querySelectorAll('button')], reason = element('div', { className: 'reason' });
  for (const [i, button] of all.entries()) button.addEventListener('click', () => {
    if (group.dataset.done) return; const right = i === answer;
    if (!button.querySelector('.mark')) button.append(mark(right));
    for (const one of all) one.classList.toggle('now', one === button); button.classList.add(right ? 'is-right' : 'is-wrong');
    reason.replaceChildren(element('p', {}, why[i])); if (right) { reason.append(cite(source)); group.dataset.done = 'true'; for (const one of all) if (one !== button) one.disabled = true; solved(); }
    reason.style.setProperty('--i', i); button.after(reason); reason.getAnimations().forEach((a) => a.cancel()); if (!calm.matches) reason.animate({ opacity: [0, 1], translate: ['0 -6px', '0 0'] }, { duration: 220, easing: 'ease-out' });
    tell(`${right ? 'Right' : 'Not quite'}. ${why[i]}`);
  });
}
answers(part.querySelector('[data-picks=time]'), PICKS.time);

/* ---- The case: at minute 0 what one says is kept, and at minute 7 it is there again ---- */
const boxes = [...part.querySelectorAll('[data-case]')]; let solved = false;
const paints = boxes.map((box) => draws(box, (w, h, size) => {
  const g = plan(w, size === 'phone' ? h - 24 : h, size), done = box.dataset.case === 'last' && solved, lx = g.stop(.48), swell = g.stop(0), high = g.cy - g.inner * .8, deep = g.cy + g.inner * .88;
  const names = size === 'phone'
    ? name('collagen', g.stop(0) - 18, h - 3, [g.stop(0) - 14, h - 18, g.stop(0) - 8, g.cy + g.inner * .56]) + name('Golgi', g.stop(2), h - 3, [g.stop(2), h - 18, g.stop(2), g.cy + g.inner * .5])
    : name('rough ER', lx, high, [lx - 8, high - 5, swell + 16, high + 6], 'start') + name('collagen', lx, deep, [lx - 8, deep - 5, swell + 8, deep - 16], 'start') + name('Golgi', g.stop(2) + 52, deep, [g.stop(2) + 45, deep - 6, g.stop(2) + 20, deep - 30], 'start') + name('membrane', g.right + 28, g.cy + 5, [g.right + 21, g.cy, g.right, g.cy], 'start');
  box.innerHTML = sheet(g, cell(g, 'er', { rods: true }) + names + (done ? found(g, .5) : ''));
}));
// The step that has broken, once it is found
const found = (g, k) => { const x = g.stop(k) + (g.tight ? 4 : 12), y = g.cy, s = g.tight ? 13 : 22; return `<g class="found"><circle cx="${x}" cy="${y}" r="${s}"/><path d="M${x - s * .4} ${y + s * .02}l${s * .28} ${s * .3} ${s * .52} ${-s * .6}"/></g>`; };

const first = part.querySelector('[data-picks=first]'), last = part.querySelector('[data-picks=last]'), before = part.querySelector('.before'), note = element('p', { className: 'kept' });
for (const button of first.querySelectorAll('button')) button.addEventListener('click', () => {
  const open = button.hasAttribute('data-open'), at = [...first.children].indexOf(button), same = open ? null : last.querySelectorAll('button')[at];
  for (const one of first.querySelectorAll('button')) one.setAttribute('aria-pressed', one === button);
  note.textContent = open ? FIRST.open : FIRST.kept; first.after(note); tell(note.textContent);
  last.querySelector('.then-said')?.remove(); before.hidden = !open;
  same?.append(element('span', { className: 'then-said' }, 'you, at minute 0'));
});
answers(last, PICKS.last, () => { solved = true; paints[1](); });

/* ---- The way out: the batch goes where the handle is ---- */
const way = part.querySelector('.way-out'), stage = way.querySelector('.drawn'), range = way.querySelector('input'), says = way.querySelector('.stop-says'), stops = way.querySelector('.stops');
const mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u), along = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a.slice(1).map((v, k) => mix(v, b[k + 1], soft(u))); };
const halt = (k, side) => k === 1 ? [g.stop(1) + (side ? 0 : g.step * .1), g.cy + side * g.inner * .36] : [g.stop(3) + (side ? -g.step * .02 : g.step * .12), g.cy + side * g.inner * .42]; // where a group waits, on its way through
let g, bags = [], grains = [], shown = -1, plays = null;
const redraw = draws(stage, (w, h, size) => {
  const head = 34; g = plan(w, h - head, size); const highest = (list, r) => { const [x, y] = list.find((one) => clear.every(([p, q]) => Math.hypot(p - one[0], q - one[1]) > r * 2.2)) ?? list[0]; return [x, y - r]; }, clear = [-1, 0, 1].flatMap((side) => [halt(1, side), halt(3, side)]), on = ({ cx, cy, r, half }, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)], er = layers(g).at(-1), pack = stack(g)[1], to = [on(er, -er.half * .82), highest(vesicles(g, 1, 'well'), g.small_), on(pack, Math.PI + pack.half * .8), highest(vesicles(g, 3, 'well', true), g.full), [g.right - 2, g.cy - g.full * 1.6]];
  const names = STOPS.map(({ name: words }, k) => { if (size === 'phone') { const x = g.stop(k), up = k % 2 ? -22 : -6; return k > 3 ? '' : name(words, x, up, [x, up + 5, ...to[k]]); } const x = k === 4 ? g.right + 34 : g.stop(k); return name(words, x, -14, [x, -7, ...to[k]]); }).join('');
  stage.innerHTML = sheet(g, `${cell(g, 'well', { clear })}<g class="batch"></g>${names}`, head); way.style.setProperty('--from', `${g.stop(0)}px`); way.style.setProperty('--step', `${g.step}px`);
  const NS = 'http://www.w3.org/2000/svg', batch = stage.querySelector('.batch'), make = (html) => { const e = document.createElementNS(NS, 'g'); e.innerHTML = html; batch.append(e); return e; };
  bags = [-1, 0, 1].map(() => make(`<circle r="1" fill="#fffbea" stroke="#4f649d" vector-effect="non-scaling-stroke" stroke-width="${g.pen}"/>`)); grains = Array.from({ length: 21 }, () => make(grain(g, 0, 0, 1.05)));
  put(range.value / 100);
});
// Three groups of seven. At first they lie along the sacks of the ER, then in a small vesicle each, in the Golgi, in a full vesicle each; and then they are out.
function put(t) {
  if (!g) return; const { inner, step, stop, cy } = g;
  for (const [i, bagOf] of bags.entries()) {
    const side = i - 1, [x, y] = along([[0, stop(0), cy + side * inner * .5], [.45, stop(.42), cy + side * inner * .42], [1, ...halt(1, side)], [1.5, stop(1.7), cy + side * inner * .3], [2, stop(2), cy + side * inner * .28], [2.45, stop(2.42), cy + side * inner * .3], [3, ...halt(3, side)], [3.55, g.right - g.full * 1.0, cy + side * inner * .06], [4, stop(4), cy + side * inner * .16]], t);
    const [r] = along([[0, 0], [.28, 0], [.45, g.small_ * 1.25], [1.45, g.small_ * 1.25], [1.7, 0], [2.2, 0], [2.42, g.full], [3.3, g.full], [3.55, 0], [4, 0]], t); bagOf.setAttribute('transform', `translate(${x} ${y}) scale(${Math.max(.001, r)})`); bagOf.setAttribute('visibility', r > 1 ? 'visible' : 'hidden');
    const [near, long, free] = along([[0, 0, 1, 0], [.4, 1, 0, 0], [1.45, 1, 0, 0], [2, 0, .62, 0], [2.4, 1.55, 0, 0], [3.5, 1.4, 0, 0], [4, 0, 0, 1]], t);
    for (let k = 0; k < 7; k++) { const a = k * 1.047 + i, ring = k ? g.small_ * .72 : 0, u = (k - 3) / 3, sackAt = stop(0) - g.nx + ((k % 3) - 1) * g.er.gap, high = side * inner * .5 + u * inner * .2, bow = Math.sqrt(Math.max(1, sackAt ** 2 - high ** 2)) + g.nx - stop(0); const golgi = stack(g)[(k * 2 + i) % g.golgi.n], tall = side * inner * .28 + u * inner * .17, dent = golgi.cx - Math.sqrt(golgi.r ** 2 - tall ** 2) - stop(2);
      const inEr = t < 1 ? 1 : 0, dx = ring * Math.cos(a) * near + long * (inEr ? bow : dent / .62) + free * step * .3 * Math.sin(k * 2.4 + i), dy = ring * Math.sin(a) * near + long * (inEr ? u * inner * .2 : u * inner * .17 / .62) + free * inner * .3 * Math.cos(k * 1.9 + i * 2);
      grains[i * 7 + k].setAttribute('transform', `translate(${x + dx} ${y + dy})`); }
  }
  const now = Math.round(t); if (now === shown) return; shown = now; says.textContent = STOPS[now].says; range.setAttribute('aria-valuetext', `${STOPS[now].at}: ${STOPS[now].says}`);
  for (const [k, one] of [...stops.children].entries()) one.classList.toggle('now', k === now);
}
const go = (to, long) => { cancelAnimationFrame(plays); const from = range.value / 100, begins = performance.now(); if (calm.matches) { range.value = to * 100; return put(to); } const turn = (now) => { const u = Math.min(1, Math.max(0, (now - begins) / long)), t = from + (to - from) * soft(u); range.value = t * 100; put(t); if (u < 1) plays = requestAnimationFrame(turn); }; plays = requestAnimationFrame(turn); };
stops.append(...STOPS.map(({ at }, k) => { const one = element('button', { type: 'button', tabIndex: -1 }, at); one.addEventListener('click', () => { touched = true; go(k, 550); }); return one; }));
let touched = false;
range.addEventListener('input', () => { touched = true; cancelAnimationFrame(plays); put(range.value / 100); });
range.addEventListener('keydown', (e) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!by) return; e.preventDefault(); touched = true; go(Math.min(4, Math.max(0, Math.round(range.value / 100) + by)), 550); });
put(0);
// It goes to its second stop by itself once, so that one sees what the handle is for
new IntersectionObserver((all, watch) => { if (!all.at(-1).isIntersecting) return; watch.disconnect(); if (!touched) go(1, 1500); }, { threshold: .9 }).observe(way.querySelector('.track'));

/* ---- Three broken cells: press the step that has broken ---- */
for (const [i, row] of [...part.querySelectorAll('.broken li')].entries()) {
  const { state, broken, done, right, why } = CELLS[i], box = row.querySelector('.drawn'), says = row.querySelector('.finds');
  const gates = STEPS.map((step, k) => { const gate = element('button', { type: 'button', className: 'gate' }); gate.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.500 6.500 18 12l-5.500 5.500"/></svg>'; gate.setAttribute('aria-label', `${step}, cell ${i + 1}`); gate.addEventListener('click', () => press(k)); return gate; }), over = element('div', { className: 'gates' }, ...gates);
  const press = (k, quiet) => {
    if (row.dataset.done) return; const hit = k === broken; gates[k].classList.add(hit ? 'is-right' : 'is-wrong'); gates[k].replaceChildren(...mark(hit).childNodes);
    says.replaceChildren(element('b', {}, hit ? STEPS[k] : `${STEPS[k]}?`), element('p', {}, hit ? right : why[k])); if (hit) { row.dataset.done = 'true'; for (const gate of gates) if (gate !== gates[k]) gate.disabled = true; }
    if (!quiet) { tell(`${hit ? 'Right' : 'Not quite'}. ${says.textContent}`); if (!calm.matches) says.animate({ opacity: [0, 1] }, { duration: 200 }); }
  };
  const art = element('div', { className: 'art' }); box.append(art, over);
  draws(box, (w, all, size) => { const low = size === 'phone', h = all - (i ? 0 : 26) - (low ? 52 : 0), g = plan(w, h, size === 'wide' ? 'row' : size), names = i ? '' : (g.small ? ['ER', 'vesicles', 'Golgi', 'full'] : ['rough ER', 'small vesicles', 'Golgi', 'full vesicles']).map((words, k) => name(words, g.stop(k), -9)).join(''); art.innerHTML = sheet(g, cell(g, state) + names, i ? 0 : 26); for (const [k, gate] of gates.entries()) { gate.style.left = `${k === 3 ? Math.min(g.right, w - 22) : g.stop(k + .5) + (k === 1 ? g.step * .04 : 0)}px`; gate.style.top = `${(low ? h + 28 : g.cy) + (i ? 0 : 26)}px`; } });
  if (done) press(broken, true);
}
