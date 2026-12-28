// Beside the definition of the integral: the area under y = x² from 0 to 6, in slices that one cuts finer. What each piece of the formula is, one sees by pressing it. The numbers are worked out here, as in the lesson.
import { INK, button, calm, el, g, mix, n1, play, smooth } from './draw.js';

const X = 8, Y = 420, WIDE = 700, HIGH = 380, LAST = 3072, DRAWN = 192, f = (x) => x * x;
const sx = (x) => X + x / 6 * WIDE, sy = (y) => Y - y / 36 * HIGH, on = (v) => X + (v - 47) / (97 - 47) * WIDE, LINE = 540;   // the graph, and under it the line on which the two sums come together
const sum = (n, high) => { const w = 6 / n; let all = 0; for (let i = 0; i < n; i++) all += f((i + (high ? 1 : 0)) * w) * w; return all; };
const digits = (v) => (Math.abs(v - Math.round(v)) < .004 ? `${Math.round(v)}` : v.toFixed(2)), count = (n) => n.toLocaleString('en-US');

export function slices(root) {
  const svg = root.querySelector('.graph svg'), cut = root.querySelector('.cut'), many = root.querySelector('.many'), note = root.querySelector('.note'), pieces = [...root.querySelectorAll('[data-piece]')].map((piece) => button(piece, { 'aria-pressed': false })), newton = root.querySelector('.newton');
  let n = 6, stop = () => {};
  const text = (x, y, words, props) => el('text', { x, y, ...props }, words), path = (props) => el('path', { stroke: INK, 'stroke-linejoin': 'round', ...props });
  const gaps = path({ class: 'high', fill: '#f7c3b6' }), low = path({ class: 'low', fill: '#a9c0ee' }), under = path({ class: 'under', fill: '#ffe98a', opacity: 0, stroke: 'none' }), lit = g({ class: 'lit' });
  let d = ''; for (let i = 0; i <= 60; i++) d += `${i ? 'L' : 'M'}${n1(sx(i / 10))} ${n1(sy(f(i / 10)))}`; under.setAttribute('d', `${d}L${sx(6)} ${Y}Z`);
  const curve = el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 3.4, 'stroke-linecap': 'round' }), ticks = g({ class: 'ticks' }); for (let i = 0; i <= 6; i++) ticks.append(text(sx(i), Y + 26, i, { 'text-anchor': 'middle' }));
  const mark = (v, name) => g({ class: name }, el('path', { d: 'M0 -13V13', stroke: INK, 'stroke-width': 2.500 }), text(name === 'low-mark' ? -9 : 9, -26, '', { class: 'sum' }), text(name === 'low-mark' ? -9 : 9, 40, name === 'low-mark' ? 'too little' : 'too much', { class: 'word' })), a = mark(55, 'low-mark'), b = mark(91, 'high-mark'), between = el('path', { stroke: '#ffdc5e', 'stroke-width': 12 });
  a.children[1].setAttribute('text-anchor', 'end'); a.children[2].setAttribute('text-anchor', 'end');
  svg.replaceChildren(gaps, low, under, el('path', { d: `M${X} ${Y - HIGH - 14}V${Y}H${X + WIDE + 14}`, fill: 'none', stroke: INK, 'stroke-width': 1.8 }), curve, ticks, text(sx(6) - 14, sy(36) - 14, 'y = x²', { class: 'law', 'text-anchor': 'end' }), lit, between, el('path', { d: `M${X} ${LINE}H${X + WIDE}`, stroke: INK, 'stroke-width': 1.8 }), a, b);

  let far = 0; const ends = () => { const word = b.lastChild; word.setAttribute('x', n1(Math.min(9, svg.viewBox.baseVal.width - on(far) - word.getComputedTextLength()))); }; new ResizeObserver(ends).observe(svg);   // on a phone the letters are larger in it: “too much” ends where the drawing does

  // `t`: how far every slice of `m` has come on its way to being two
  function draw(m, t) {
    const k = Math.min(m, DRAWN), v = 6 / k; let dl = '', dg = '';
    const box = (x, x2, from, to) => (to - from < .001 ? '' : `M${n1(sx(x))} ${n1(sy(from))}V${n1(sy(to))}H${n1(sx(x2))}V${n1(sy(from))}Z`);
    for (let i = 0; i < k; i++) {
      const p = i * v, q = p + v, c = p + v / 2, split = t > 0 && m < DRAWN;
      for (const [x, x2, lo, hi] of split ? [[p, c, f(p), mix(f(q), f(c), t)], [c, q, mix(f(p), f(c), t), f(q)]] : [[p, q, f(p), f(q)]]) { dl += box(x, x2, 0, lo); dg += box(x, x2, lo, hi); }
    }
    const fine = t > 0 ? m * 2 : m, line = fine <= 12 ? 1.6 : fine <= 24 ? 1.2 : fine <= 48 ? .8 : fine <= 96 ? .4 : 0; for (const p of [low, gaps]) { p.setAttribute('stroke-width', line); p.setAttribute('stroke', line ? INK : 'none'); } low.setAttribute('d', dl); gaps.setAttribute('d', dg);
    const s = mix(sum(m), sum(m * 2), t), h = mix(sum(m, true), sum(m * 2, true), t), going = t > 0 && t < 1, say = (v) => (going ? v.toFixed(2) : digits(v));
    a.setAttribute('transform', `translate(${n1(on(s))} ${LINE})`); b.setAttribute('transform', `translate(${n1(on(h))} ${LINE})`); a.children[1].textContent = say(s); b.children[1].textContent = say(h); between.setAttribute('d', `M${n1(on(s))} ${LINE}H${n1(Math.max(on(h), on(s) + 1))}`); far = h; ends();
  }
  const heard = document.querySelector('#heard'), tell = () => { heard.textContent = `${count(n)} slices make ${digits(sum(n))} and ${digits(sum(n, true))}.`; };   // for who does not see the two sums move
  const say = (...parts) => { note.replaceChildren(...parts); };
  const words = (t) => document.createTextNode(t), strong = (t) => Object.assign(document.createElement('b'), { textContent: t });
  function show() {
    many.textContent = `${count(n)} slices`; svg.setAttribute('aria-label', `The curve y = x² from 0 to 6. ${count(n)} slices under it add up to ${digits(sum(n))}, ${count(n)} slices that stick out over it to ${digits(sum(n, true))}.`); cut.querySelector('span').textContent = n < LAST ? 'Cut every slice in two' : 'Start again'; newton.hidden = n < LAST;
    if (n === LAST) newton.querySelector('img').loading = 'eager';   // so it is there when one asks for it
  }
  function press(which) { for (const p of pieces) p.setAttribute('aria-pressed', p.dataset.piece === which); root.dataset.lit = which ?? ''; under.setAttribute('opacity', which === 'area' ? 1 : 0); }
  function light(which) {
    press(which); lit.replaceChildren(); const w = 6 / n, i = Math.min(n - 1, Math.round(n * .7)), x = i * w, tall = f(x), right = Math.max(sx(x + w), sx(x) + 5 * svg.viewBox.baseVal.width / (svg.clientWidth || WIDE));   // one of 3,072 would be too thin to see
    if (which === 'tall') { lit.append(el('path', { d: `M${sx(x)} ${sy(tall)}H${right}V${Y}H${sx(x)}Z`, fill: '#ffdc5e', stroke: INK, 'stroke-width': 1.6 }), el('path', { d: `M${sx(x) - 13} ${Y}V${sy(tall)}m-7 0h14m-14 ${Y - sy(tall)}h14`, fill: 'none', stroke: INK, 'stroke-width': 2 })); say(strong(`${digits(tall)} high. `), words('A slice is as tall as the curve is there.')); }
    if (which === 'wide') { lit.append(el('path', { d: `M${sx(x)} ${sy(tall)}H${right}V${Y}H${sx(x)}Z`, fill: '#ffdc5e', stroke: INK, 'stroke-width': 1.6 }), el('path', { d: `M${sx(x)} ${sy(tall) - 24}H${right}m0 -7v14m${sx(x) - right} -14v14`, fill: 'none', stroke: INK, 'stroke-width': 2 })); say(strong(`${n > 192 ? w.toFixed(3) : digits(w)} wide. `), words('How wide one slice is.')); }
    if (which === 'area') say(strong('The area itself. '), words('One number, somewhere between the two.'));
    if (which === 'sum') {
      const k = Math.min(n, 48), bars = Array.from({ length: k }, (_, j) => { const p = j * 6 / k; return el('path', { d: `M${n1(sx(p))} ${n1(sy(f(p)))}H${n1(sx(p + 6 / k))}V${Y}H${n1(sx(p))}Z`, fill: '#ffdc5e', stroke: INK, 'stroke-width': n > 24 ? .5 : 1.6, opacity: 0 }); }); lit.append(...bars);
      const all = Array.from({ length: Math.min(n, 6) }, (_, j) => digits(f(j * w))).join(' + '); say(strong('Add them all up. '), n === 6 ? Object.assign(document.createElement('span'), { className: 'nb', textContent: `${all} = ${digits(sum(n))}` }) : words(`${count(n)} slices make ${digits(sum(n))}.`)); play(900, (t) => bars.forEach((bar, j) => bar.setAttribute('opacity', t * k >= j + .5 ? 1 : 0)));
    }
  }
  function halve(which = null) {
    stop(); lit.replaceChildren(); press(which);   // a quick hand does not have to wait
    if (n >= LAST && which === 'cut') { draw(n, 0); say(words('However thin you cut, 72 stays inside.')); return; }   // the limit is no way back to six: only the button starts again
    if (newton.classList.contains('open')) newton.querySelector('.num').click();
    if (n >= LAST) { n = 6; draw(n, 0); show(); tell(); say(words('Blue fits under the curve. Red sticks out over it.')); return; }
    const m = n; n *= 2; show(); tell(); if (n === LAST) say(words('However thin you cut, 72 stays inside.')); else if (which === 'cut') say(strong('Cut, and cut again. '), words('Every slice in two, without end.')); else say(words('Blue fits under the curve. Red sticks out over it.'));
    stop = play(m < 48 ? 620 : 380, (t) => draw(m, smooth(t) || .0001), () => { draw(n, 0); if (n === LAST) press('area'); });
  }
  // Where the graph stands under the formula, the piece one pressed and what lights up for it are in the window together: the page moves no more than that takes.
  function together(piece) {
    const bar = document.querySelector('.top').offsetHeight + 10, over = piece.getBoundingClientRect().top - bar, under = (low) => low + 10 - innerHeight, graph = svg.getBoundingClientRect(), foot = graph.top + Y / svg.viewBox.baseVal.height * graph.height;
    const by = [graph.bottom, foot].map(under).find((by) => by <= over) ?? over; if (by > 0) scrollBy({ top: by, behavior: calm.matches ? 'instant' : 'smooth' });
  }
  cut.addEventListener('click', () => halve()); for (const p of pieces) p.addEventListener('click', () => { if (p.dataset.piece === 'cut') halve('cut'); else light(p.dataset.piece); together(p); });
  draw(n, 0); show();
}
