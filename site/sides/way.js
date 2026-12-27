// Beside a page of a biology book: the way out of a cell, and a protein that one pulls along it. The sentence of the page that tells of the place where it is gets marked.
import { INK, button, calm, clamp, el, g, mix, n1, play, sheet, smooth } from './draw.js';

const WIDE = 1120, HIGH = 560, MORE = 700, EXIT = 286, WALL = 882;             // the drawing, how much more of it there is above and below for a higher window, and in it where the way out goes through the cell's skin
const FROM = 214, TO = 1008, along = (x) => (x - FROM) / (TO - FROM);        // the way, from the folds of the rough ER to the outside. Along it all is said in places of the drawing
const AT = [FROM, 389, 568, 754, TO].map(along), TILL = [300, 475, 661, 851].map(along);   // where each stop is, and where the next one begins
const lastOf = (a, b, step) => a + Math.trunc((b - a) / step) * step;   // the last point of the skin before the gap
const round = (cx, cy, r, from, to) => { const p = (a) => `${n1(cx + r * Math.cos(a))} ${n1(cy + r * Math.sin(a))}`; return `M${p(from)}A${r} ${r} 0 0 ${to > from ? 1 : 0} ${p(to)}`; };

// The way goes evenly from left to right, and up and down as it passes from stop to stop.
const HEIGHTS = [[FROM, 300], [389, 244], [568, 292], [754, 232], [888, EXIT], [TO, 262]];
function place(u) {
  const x = mix(FROM, TO, u), i = Math.max(1, HEIGHTS.findIndex(([at]) => at >= x)), [a, from] = HEIGHTS[i - 1], [b, to] = HEIGHTS[i];
  return [x, mix(from, to, smooth(x, a, b))];
}

function cell() {
  const all = g({}), add = (...parts) => all.append(...parts);
  // the inside, in layers as in the picture of the first screen, and the outside
  add(el('path', { d: `M0 ${-MORE}H${WALL - 8}V${HIGH + MORE}H0Z`, fill: '#dfe9fb' }));
  for (const [i, x] of [820, 770, 716].entries()) add(el('path', { d: `M0 ${i * 20 - 82}H${x - 150}Q${x} ${i * 20 - 82} ${x} ${i * 20 + 70}V${HIGH - 70 - i * 18}Q${x} ${HIGH + 82 - i * 18} ${x - 150} ${HIGH + 82 - i * 18}H0`, fill: ['#d6e2f8', '#cddbf5', '#c5d5f2'][i], stroke: '#a9bde4', 'stroke-width': 1 }));
  for (const [x, y] of [[352, 96], [392, 440], [418, 152], [448, 480], [692, 128], [700, 408], [742, 356], [668, 452], [474, 118], [352, 372], [768, 170], [726, 470], [330, -30], [540, -58], [610, 560], [380, 598]]) add(el('circle', { cx: x, cy: y, r: 4, fill: '#5b7cc9' }));
  // the nucleus, cut by the edge of the page
  const ball = (r) => `M-40 ${300 - r}A${r} ${r} 0 0 1 -40 ${300 + r}Z`;
  add(sheet(ball(196), { fill: '#e8836f', edge: '#b04c3e', up: 16 }), el('path', { d: ball(172), fill: '#f0a08d', stroke: '#b04c3e' }), el('path', { d: ball(150), fill: '#f6bcab', stroke: '#c96a59' }));
  for (let a = -78; a <= 78; a += 19.5) { const t = a * Math.PI / 180; add(el('path', { d: round(-40, 300, 184, t - .085, t + .085), fill: 'none', stroke: INK, 'stroke-width': 13, 'stroke-linecap': 'round' }), el('path', { d: round(-40, 300, 184, t - .085, t + .085), fill: 'none', stroke: '#b23a3a', 'stroke-width': 10.5, 'stroke-linecap': 'round' })); }
  add(sheet('M-20 236q58 -2 66 48t-42 74h-40z', { fill: '#c9403d', edge: '#8b2526', up: 8, shade: false }));
  // the rough ER in folds around it, with its ribosomes
  const er = g({ class: 'er' }), golgi = g({ class: 'golgi' }); add(er);
  for (const [r, from, to] of [[222, -.98, .9], [258, -.86, .98], [294, -.72, .74]]) {
    er.append(sheet(round(-40, 300, r, from, to), { w: 19, fill: '#f3b6a2', edge: '#c4705c', up: 9 }), el('path', { d: round(-40, 300, r, from + .03, to - .03), fill: 'none', stroke: '#fbd9cd', 'stroke-width': 7, 'stroke-linecap': 'round' }));
    for (let a = from; a < to; a += 13 / r) if (Math.abs(a) > .05 || r < 290) er.append(el('circle', { cx: n1(-40 + (r + 11) * Math.cos(a)), cy: n1(300 + (r + 11) * Math.sin(a)), r: 3.4, fill: '#2b4a8b', stroke: '#fff', 'stroke-width': .8 }));
  }
  // a mitochondrion or two
  const mito = (x, y, turn, k = 1) => g({ transform: `translate(${x} ${y}) rotate(${turn}) scale(${k})` }, sheet('M-62 -28H62A28 28 0 0 1 62 28H-62A28 28 0 0 1 -62 -28Z', { fill: '#7cc4b3', edge: '#3f8a79', up: 10 }), el('path', { d: 'M-64 -19H64A19 19 0 0 1 64 19H-64A19 19 0 0 1 -64 -19Z', fill: '#d6eee8', stroke: INK, 'stroke-width': 1.2 }), el('path', { d: 'M-66 12V-8Q-66 -13 -60 -13T-54 -8V8Q-54 13 -48 13T-42 8V-8Q-42 -13 -36 -13T-30 -8V8Q-30 13 -24 13T-18 8V-8Q-18 -13 -12 -13T-6 -8V8Q-6 13 0 13T6 8V-8Q6 -13 12 -13T18 -8V8Q18 13 24 13T30 8V-8Q30 -13 36 -13T42 -8V8Q42 13 48 13T54 8V-8Q54 -13 60 -13T66 -8V12', fill: 'none', stroke: '#3f8a79', 'stroke-width': 3.4, 'stroke-linejoin': 'round' }));
  add(mito(742, 468, -14), mito(438, 66, 9, .86));
  // the Golgi, a stack of flat bags
  for (const [i, x] of [486, 527, 568, 609, 650].entries()) { const h = [104, 122, 130, 120, 98][i], bend = 26; golgi.append(sheet(`M${x - bend} ${296 - h}Q${x + bend} 296 ${x - bend} ${296 + h}`, { w: 23, fill: '#f3c680', edge: '#b3762f', up: 11 }), el('path', { d: `M${x - bend} ${300 - h}Q${x + bend} 296 ${x - bend} ${292 + h}`, fill: 'none', stroke: '#fbe3b8', 'stroke-width': 8, 'stroke-linecap': 'round' })); }
  add(golgi); return all;
}

export function way(root) {
  const svg = root.querySelector('.drawing svg'), range = root.querySelector('input[type=range]'), stops = [...root.querySelectorAll('.stops li > *')].map((stop) => button(stop)), lines = [...root.querySelectorAll('[data-stop]')], text = root.querySelector('.passage'), far = document.createElement('i'), out = root.querySelector('.out'), heard = document.querySelector('#heard');
  far.className = 'far'; far.setAttribute('aria-hidden', true); text.after(far);
  const world = g({}), narrow = matchMedia('(max-width: 700px)');

  // the cell's skin: two rows of heads with tails between them; where the way goes through, it opens
  const skin = g({}), wall = (dx, a, b) => { let d = ''; for (let y = a; a < b ? y <= b : y >= b; y += (y < -40 || y > HIGH + 40 ? 30 : 10) * Math.sign(b - a)) d += `${d ? 'L' : 'M'}${n1(WALL + dx + 12 * Math.sin(y / 84))} ${y}`; return d; };
  const strokes = [[0, '#1c2f5c', 60, { opacity: .1, transform: 'translate(9 14)' }], [0, INK, 61], [0, '#e4ecfb', 58], [0, '#93abdf', 32, { 'stroke-dasharray': '1.6 5.900' }]].map(([dx, stroke, wide, more]) => { const p = el('path', { fill: 'none', stroke, 'stroke-width': wide, ...more }); skin.append(p); return [dx, p]; });
  for (const dx of [-21, 21]) for (const [stroke, wide] of [[INK, 14.500], ['#a9c0ee', 11.500]]) { const p = el('path', { fill: 'none', stroke, 'stroke-width': wide, 'stroke-linecap': 'round', 'stroke-dasharray': '0 15' }); skin.append(p); strokes.push([dx, p]); }
  const ends = el('path', { fill: 'none', stroke: INK, 'stroke-width': 1.5 }); skin.append(ends); let opened = -1;
  function open(by) { const gap = Math.round(by * 34); if (gap === opened) return; opened = gap; for (const [dx, p] of strokes) p.setAttribute('d', gap < 3 ? wall(dx, -MORE, HIGH + MORE) : `${wall(dx, -MORE, EXIT - gap)}${wall(dx, HIGH + MORE, EXIT + gap)}`); const end = (y) => `M${n1(WALL + 12 * Math.sin(y / 84) - 30)} ${y}h60`; ends.setAttribute('d', gap < 3 ? '' : end(lastOf(-MORE, EXIT - gap, 10)) + end(lastOf(HIGH + MORE, EXIT + gap, -10))); }

  // the way, and on it the protein: a chain of beads that folds up, its bag, what the Golgi puts on it, and the handle
  let d = ''; for (let i = 0; i <= 100; i++) d += `${i ? 'L' : 'M'}${place(i / 100).map(n1).join(' ')}`;
  const track = el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-dasharray': '1 9', 'stroke-linecap': 'round' });
  const bagInk = el('path', { fill: '#fbfcfe', stroke: INK, 'stroke-width': 13, 'stroke-linecap': 'round' }), bagSkin = el('path', { fill: 'none', stroke: '#e4ecfb', 'stroke-width': 10, 'stroke-linecap': 'round' }), bagHeads = el('path', { fill: 'none', stroke: '#6f8fd3', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-dasharray': '0 9.500' }), bag = g({ class: 'bag' }, bagInk, bagSkin, bagHeads);
  const beads = Array.from({ length: 17 }, (_, i) => el('circle', { r: 6.6, fill: i % 4 ? '#8f86d6' : '#c9c3f1', stroke: INK, 'stroke-width': 1.4 })), chain = el('path', { fill: 'none', stroke: INK, 'stroke-width': 3 });
  const tags = [-2.3, -.7, 1.25].map((a) => g({}, el('path', { d: `M${n1(15 * Math.cos(a))} ${n1(15 * Math.sin(a))}L${n1(27 * Math.cos(a))} ${n1(27 * Math.sin(a))}`, stroke: INK, 'stroke-width': 2 }), el('path', { d: Array.from({ length: 6 }, (_, k) => `${k ? 'L' : 'M'}${n1(30 * Math.cos(a) + 7 * Math.cos(k * Math.PI / 3))} ${n1(30 * Math.sin(a) + 7 * Math.sin(k * Math.PI / 3))}`).join('') + 'Z', fill: '#ffd95c', stroke: INK, 'stroke-width': 1.4 })));
  const grip = g({ class: 'grip' }, el('path', { d: 'M0 -26V-13', stroke: INK, 'stroke-width': 2 }), el('rect', { x: -27, y: -14, width: 54, height: 36, rx: 8, fill: '#ffdc5e', stroke: INK, 'stroke-width': 1.8 }), el('path', { d: 'M-7 -3L-13 4L-7 11M7 -3L13 4L7 11', fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  const plate = g({ class: 'plate-pull', transform: 'translate(40 -14)' }, el('path', { d: 'M0 18L9 10V26Z', fill: INK }), el('rect', { x: 8, y: 0, width: 116, height: 36, rx: 7, fill: '#fff', stroke: INK, 'stroke-width': 1.6 }), el('text', { x: 66, y: 24.500, 'text-anchor': 'middle' }, 'Pull it out')); grip.append(plate);
  const protein = g({ class: 'protein' }, el('circle', { r: 62, cy: 14, fill: '#fff', opacity: 0 }), chain, ...beads, ...tags, grip);
  world.append(cell(), track, skin, bag, protein); svg.replaceChildren(world);

  let u = 0, stop = -1, going = () => {}, large = 1;   // `large`: how much larger the handle is drawn, so that it is as large under a hand in every window
  const ring = (x, y, r, a) => (a < .02 ? `M${n1(x + r)} ${n1(y)}A${r} ${r} 0 1 1 ${n1(x + r)} ${n1(y - .1)}` : `M${n1(x + r * Math.cos(a))} ${n1(y + r * Math.sin(a))}A${r} ${r} 0 ${a < Math.PI / 2 ? 1 : 0} 1 ${n1(x + r * Math.cos(a))} ${n1(y - r * Math.sin(a))}`);
  const pan = () => (narrow.matches ? u * (WIDE - 560) : 0);
  // In the rough ER the chain folds, and leaves it in a vesicle; that one ends in the Golgi, the next one begins there and opens to the outside. So it is never bare in between.
  function put(to) {
    u = clamp(to); const [x, y] = place(u), fold = smooth(x, FROM, 264), spots = beads.map((_, i) => { const far = 5 * Math.sqrt(i), a = i * 2.4; return [mix((i - 8) * 5.6, far * Math.cos(a), fold), mix(13 * Math.sin(i * .8) - 34, far * Math.sin(a), fold)]; });
    for (const [i, bead] of beads.entries()) { bead.setAttribute('cx', n1(spots[i][0])); bead.setAttribute('cy', n1(spots[i][1])); }
    chain.setAttribute('d', `M${spots.map((s) => s.map(n1).join(' ')).join('L')}`); chain.setAttribute('opacity', 1 - fold);
    for (const [i, tag] of tags.entries()) { const on = smooth(x, 530 + i * 37, 575 + i * 37); tag.setAttribute('transform', `scale(${n1(on * 10) / 10 || .001})`); }
    protein.setAttribute('transform', `translate(${n1(x)} ${n1(y)})`); const first = smooth(x, 236, 276) - smooth(x, 463, 493), last = smooth(x, 640, 672), into = Math.min(x, WALL - 30), wide = smooth(x, 836, 881);
    const size = x < 600 ? 34 * first : mix(41 * last, 47, wide), [bx, by] = x < 888 ? [into, y] : [WALL - 30, EXIT]; bag.setAttribute('opacity', size > 6 ? 1 : 0); if (size > 6) for (const p of [bagInk, bagSkin, bagHeads]) p.setAttribute('d', ring(bx, by, n1(size), wide * .9));
    grip.setAttribute('transform', `translate(0 ${n1(mix(48, Math.max(48, size + 28), 1))}) scale(${large})`); open(wide); world.setAttribute('transform', `translate(${n1(-pan())} 0)`);
    range.value = Math.round(u * 100); const now = TILL.findIndex((end) => u < end), at = now < 0 ? 4 : now; if (at !== stop) tell(at);
    if (u > .96 && !out.classList.contains('here')) { out.classList.add('here'); heard.textContent = out.firstChild.textContent.trim(); }
  }
  function tell(at) {
    stop = at; range.setAttribute('aria-valuetext', stops[at].textContent.trim());
    for (const [i, b] of stops.entries()) b.setAttribute('aria-current', i === at ? 'step' : 'false');
    for (const line of lines) line.classList.toggle('lit', Number(line.dataset.stop) === at);
    const first = lines.find((line) => Number(line.dataset.stop) === at), line = parseFloat(getComputedStyle(text).lineHeight);
    if (longer()) text.scrollTo({ top: Math.round((first.getClientRects()[0].top - text.getBoundingClientRect().top + text.scrollTop) / line) * line, behavior: calm.matches ? 'instant' : 'smooth' });
  }
  // On a phone the page is a window on its text, some whole lines high; the bar at its side shows that there is more, and where one is in it.
  const longer = () => text.scrollHeight > text.clientHeight + 4;
  function shown() {
    far.hidden = !longer(); if (far.hidden) text.removeAttribute('tabindex'); else text.tabIndex = 0;
    far.style.setProperty('--tall', `${n1(text.clientHeight / text.scrollHeight * 100)}%`); far.style.setProperty('--down', `${n1(text.scrollTop / text.scrollHeight * 100)}%`);
  }
  text.addEventListener('scroll', shown, { passive: true }); new ResizeObserver(shown).observe(text);
  const go = (to) => { going(); const from = u; going = play(300 + 1500 * Math.abs(to - from), (t) => put(mix(from, to, smooth(t)))); };

  // By hand. The place under the hand says how far it has come; it never jumps, as the hand keeps the distance it took hold at.
  let held = null; const where = (e) => { const box = svg.getBoundingClientRect(), view = svg.viewBox.baseVal; return (e.clientX - box.left) / box.width * view.width; };
  const seen = (v) => mix(FROM, TO, v) - (narrow.matches ? v * (WIDE - 560) : 0);
  protein.addEventListener('pointerdown', (e) => { if (e.button) return; going(); held = { id: e.pointerId, off: seen(u) - where(e) }; protein.setPointerCapture(e.pointerId); range.focus({ preventScroll: true }); root.classList.add('by-hand', 'pulled'); e.preventDefault(); });
  protein.addEventListener('pointermove', (e) => { if (held?.id !== e.pointerId) return; const x0 = seen(0), x1 = seen(1); put((where(e) + held.off - x0) / (x1 - x0)); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) protein.addEventListener(end, () => { held = null; });
  range.addEventListener('keydown', () => root.classList.remove('by-hand')); range.addEventListener('input', () => { going(); root.classList.add('pulled'); put(range.value / 100); });
  for (const [i, b] of stops.entries()) b.addEventListener('click', () => { if (Math.abs(AT[i] - u) > .01) root.classList.add('pulled'); go(AT[i]); });
  for (const line of lines) line.addEventListener('click', () => { if (getSelection().isCollapsed) stops[line.dataset.stop].click(); });   // a sentence can be pressed as well; for the keyboard there are the stops
  const fit = () => { const { clientWidth: w, clientHeight: h } = svg.parentElement, across = narrow.matches ? WIDE / 2 : WIDE; large = Math.min(1.5, Math.max(1, across / (w || across))); const down = Math.min(HIGH + 2 * MORE, across * h / (w || 1)); svg.setAttribute('viewBox', `0 ${n1((HIGH - down) / 2 + (narrow.matches ? 16 : 0))} ${across} ${n1(down)}`); put(u); }; new ResizeObserver(fit).observe(svg.parentElement);
}
