// A test paper about a wire between two poles: one ticks an answer and gets a cross, as in school. The sheet is folded, and one opens it: there is the same answer again, and the wire hangs there to be tried out. Further down the wire comes back in a new case.
import { INK, button, calm, el, g, mix, n1, play, sheet, smooth } from './draw.js';

/* ---- The wire on its battery, between the poles: across is x, up and down y, and into the page z ---- */
const TINT = {
  print: { north: ['#dedad0', '#c2beb3', '#eeebe2'], south: ['#b9b5aa', '#9b978d', '#d2cec3'], back: ['#cbc7bc', '#aaa69c', '#dcd8cd'], wire: '#fff', cell: ['#8d897f', '#e6e2d7'], push: INK },
  alive: { north: ['#f0a08d', '#b8463f', '#f8c5b7'], south: ['#a9c0ee', '#4a6cc0', '#cfdcf7'], back: ['#c9d2e4', '#8793b0', '#e4e9f3'], wire: '#eebf7c', cell: ['#6c7a9c', '#f0b866'], push: '#86cbbd' },
};
const LONG = 176, TOP = -172, DEEP = 104, P = (x, y, z) => [n1(x + z * .62), n1(y - z * .4)], way = (...points) => `M${points.map((p) => P(...p).join(' ')).join('L')}Z`;
export function rig(svg, tone) {
  const c = TINT[tone], face = (d, fill) => el('path', { d, fill, stroke: INK, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }), print = tone === 'print';
  const L = -150, B = -88, R = 52, letter = (t, y) => el('text', { x: L + 26, y, class: 'pole', 'text-anchor': 'middle' }, t);
  const shadow = el('path', { d: way([L, 92, -30], [R + 26, 92, -30], [R + 26, 92, DEEP], [L, 92, DEEP]), fill: '#1c2f5c', opacity: print ? 0 : .1 });
  const under = g({}, face(way([B, -40, 0], [B, 40, 0], [B, 40, DEEP], [B, -40, DEEP]), c.back[1]), face(way([B, 40, 0], [R, 40, 0], [R, 40, DEEP], [B, 40, DEEP]), c.south[2]), face(way([R, 40, 0], [R, 92, 0], [R, 92, DEEP], [R, 40, DEEP]), c.south[1]));
  const over = g({}, face(way([L, -92, 0], [R, -92, 0], [R, -92, DEEP], [L, -92, DEEP]), c.north[2]), face(way([R, -92, 0], [R, -40, 0], [R, -40, DEEP], [R, -92, DEEP]), c.north[1]),
    face(way([L, -92, 0], [R, -92, 0], [R, -40, 0], [B, -40, 0], [B, 0, 0], [L, 0, 0]), c.north[0]), face(way([L, 0, 0], [B, 0, 0], [B, 40, 0], [R, 40, 0], [R, 92, 0], [L, 92, 0]), c.south[0]), letter('N', -54), letter('S', 78));
  const wire = (d, w = 6) => [el('path', { d, fill: 'none', stroke: INK, 'stroke-width': w + 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), el('path', { d, fill: 'none', stroke: c.wire, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })];
  // the battery lies over it, its plus at the back, so that the current runs down there, through the wire toward the reader, and up again: with the north pole on top the push goes to the right, out of the magnet
  const near = -46, far = DEEP + 44, [x0, y0] = P(-4, TOP, near - 4), [x1, y1] = P(-4, TOP, far + 2), tube = `M${x0} ${y0}L${x1} ${y1}`, part = (a, b) => `M${n1(mix(x0, x1, a))} ${n1(mix(y0, y1, a))}L${n1(mix(x0, x1, b))} ${n1(mix(y0, y1, b))}`;
  const line = (d, stroke, w, cap = 'butt') => el('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': cap });
  const battery = g({}, line(part(-.02, 1.02), INK, 47), line(part(0, 1), c.cell[1], 43.5), line(part(.68, 1), c.cell[0], 43.5), line(part(1.02, 1.07), INK, 19), line(part(1.02, 1.055), c.wire, 15), line(part(0, 1), '#fff', 9), line(part(0, 1), INK, 47, 'butt'));
  battery.lastChild.setAttribute('opacity', 0); battery.children[5].setAttribute('opacity', .28); battery.children[5].setAttribute('transform', 'translate(-7 -11)');
  const sign = (t, a) => el('text', { x: n1(mix(x0, x1, a)), y: n1(mix(y0, y1, a) + 9), class: 'sign', 'text-anchor': 'middle' }, t); battery.append(sign('−', .14), sign('+', .84)); if (print) battery.classList.add('dark');
  const back = g({}), bar = g({}), front = g({}), push = g({ class: 'push' }), lever = g({ class: 'lever' }); svg.replaceChildren(shadow, back, under, bar, over, front, battery, lever, push);
  const arrow = (a, b, at) => { const [ax, ay] = a, [bx, by] = b, l = Math.hypot(bx - ax, by - ay), [u, v] = [(bx - ax) / l, (by - ay) / l], [x, y] = [mix(ax, bx, at), mix(ay, by, at)], q = (f, s) => `${n1(x + u * f - v * s)} ${n1(y + v * f + u * s)}`; return el('path', { d: `M${q(11, 0)}L${q(-8, 9)}L${q(-8, -9)}Z`, fill: '#ffdc5e', stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round', class: 'runs' }); };
  // A switch in the wire, under the minus of the battery: a small board with two contacts, and a blade that stands off one of them until one switches it on. On the test paper the battery is simply connected.
  function breaker([ax, ay], [bx, by]) {
    const l = Math.hypot(bx - ax, by - ay), [ux, uy] = [(bx - ax) / l, (by - ay) / l], at = (far, side = 0) => [n1(ax + ux * far - uy * side), n1(ay + uy * far + ux * side)], line = (from, to, stroke, w) => el('path', { d: `M${from.join(' ')}L${to.join(' ')}`, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round' });
    const top = at(24), foot = at(64), tip = on ? at(20) : at(64 - 44 * Math.cos(.75), 44 * Math.sin(.75)), dot = ([cx, cy]) => el('circle', { cx, cy, r: 5.5, fill: c.wire, stroke: INK, 'stroke-width': 1.5 }), blade = line(foot, tip, '#c9d2e4', 6); blade.setAttribute('class', 'blade');
    return [line(at(19), at(69), INK, 25), line(at(19), at(69), '#fff', 22), dot(top), line(foot, tip, INK, 9), blade, dot(foot)];
  }
  let turn = 0, on = false;
  function put(angle, live = on) {
    turn = angle; on = live; const x = -4 + LONG * Math.sin(angle), y = TOP + 8 + LONG * Math.cos(angle), a = P(-4, TOP + 16, near), b = P(x, y, near), c1 = P(x, y, far), d = P(-4, TOP + 16, far), l = (...p) => `M${p.map((q) => q.join(' ')).join('L')}`;
    back.replaceChildren(...wire(l(c1, d))); bar.replaceChildren(...wire(l(b, c1), 8)); front.replaceChildren(...wire(l(a, b)));
    if (!print) lever.replaceChildren(...breaker(a, b));
    if (on) { back.append(arrow(d, c1, .42)); bar.append(arrow(c1, b, .5)); front.append(arrow(b, a, .45)); }
    push.replaceChildren(); if (on && Math.abs(angle) > .3) { const [px, py] = P(x, y, (near + far) / 2); push.append(el('path', { d: `M${n1(px + 22)} ${n1(py - 7)}h34v-10l22 17l-22 17v-10h-34z`, fill: '#86cbbd', stroke: INK, 'stroke-width': 1.6, 'stroke-linejoin': 'round' })); }
  }
  put(0, false); const OUT = .56, told = () => { if (!print) svg.setAttribute('aria-label', `The same wire, magnet and battery, in colour. The switch is ${on ? 'closed, and the wire is pushed out to one side' : 'open, and the wire hangs straight down'}.`); }; let stop = () => {};
  return { put(...how) { put(...how); told(); }, set(live) { stop(); const from = turn, to = live ? OUT : 0; on = live; told(); stop = play(1500, (t) => put(t >= 1 ? to : to + (from - to) * Math.exp(-4.2 * t) * Math.cos(t * 13) * (1 - smooth(t, .7, 1)), live)); }, get on() { return on; }, OUT };
}

/* ---- What the lesson says to each answer: first what is right about it, then what it misses ---- */
const SAYS = [
  { right: 'A magnet does that to iron.', but: 'But it does not pull at copper. So what is new in this wire?' },
  { right: 'A magnet pushes a wire that carries current, and it pushes across, not toward a pole.', but: 'A kite is like that: the wind blows along the ground, and the kite goes up.', well: true, then: 'A current is tiny bits of charge on the move. The magnet pushes them, and they take the wire along.' },
  { right: 'A magnet does leave plain copper alone.', but: 'But now a current runs through it: tiny bits of charge, all on the move. Does the magnet leave those alone, too?' },
];
const AGAIN = [
  { well: true, says: 'No current, no push. The magnet alone does nothing to the copper wire.' },
  { says: 'The magnet is still there, but what was it pushing on? No current, no push.' },
  { says: 'Nothing keeps it from going there. But what would pull it? A magnet does not pull at copper.' },
];

export function paper(root, later) {
  const answers = [...root.querySelectorAll('.answers li > *')].map((answer) => button(answer, { 'aria-pressed': false })), mark = root.querySelector('.mark'), leaf = root.querySelector('.leaflet'), back = root.querySelector('.inside'), opens = root.querySelector('.opens'), on = root.querySelector('.switch'), said = root.querySelector('.your'), heard = document.querySelector('#heard');
  rig(root.querySelector('.printed'), 'print'); const live = rig(root.querySelector('.alive'), 'alive'); let open = false; back.inert = true;
  const fill = (i) => { const { right, but, then } = SAYS[i]; root.querySelector('.tells').textContent = then ?? SAYS[1].right; said.textContent = answers[i].querySelector('span').textContent; back.querySelector('.was').textContent = right; back.querySelector('.misses').textContent = but; };
  const pen = { yes: 'M8 34C14 40 18 46 22 54C30 34 44 16 62 4', no: 'M10 8C24 20 42 38 58 54M56 6C42 22 24 40 8 56' };
  function give(i) {
    const { well } = SAYS[i]; for (const [k, b] of answers.entries()) b.setAttribute('aria-pressed', k === i);
    const red = answers[i].querySelector('.pen path'); for (const b of answers) b.querySelector('.pen path').setAttribute('d', ''); red.setAttribute('d', well ? pen.yes : pen.no); mark.textContent = well ? '1' : '0';
    if (!calm.matches) red.animate({ strokeDashoffset: [1, 0] }, { duration: 420, delay: 260, fill: 'backwards', easing: 'ease-out' });
    opens.hidden = open; if (open) { live.set(false); on.textContent = 'Switch it on'; root.classList.remove('tried'); back.animate(calm.matches ? {} : { opacity: [.2, 1] }, { duration: 320 }); } fill(i);
    heard.textContent = [`${said.textContent}.`, well ? 'Right. 1 of 1.' : 'Wrong. 0 of 1.', ...(open ? [back.querySelector('.why').textContent] : [])].join(' '); later(i, answers[i].querySelector('span').textContent, well);
  }
  for (const [i, b] of answers.entries()) b.addEventListener('click', () => give(i));
  opens.addEventListener('click', () => { open = true; opens.hidden = true; back.inert = false; void back.offsetWidth; leaf.classList.add('open'); on.focus({ preventScroll: true }); if (matchMedia('(max-width: 1000px)').matches) scrollTo({ top: leaf.getBoundingClientRect().top + scrollY + back.offsetTop - 170, behavior: calm.matches ? 'instant' : 'smooth' }); });   // on a narrow window it unfolds downward: the cross stays in sight over it
  on.addEventListener('click', () => { live.set(!live.on); on.textContent = live.on ? 'Switch it off' : 'Switch it on'; root.classList.toggle('tried', live.on); heard.textContent = live.on ? root.querySelector('.tells').textContent : 'The wire hangs straight down again.'; });
}

export function again(root) {
  const live = rig(root.querySelector('.alive'), 'alive'), answers = [...root.querySelectorAll('.choices button')], says = root.querySelector('.says-why'), strip = root.querySelector('.strip-was'); live.put(live.OUT, true);
  for (const [i, b] of answers.entries()) b.addEventListener('click', () => {
    const { well, says: why } = AGAIN[i]; for (const [k, one] of answers.entries()) { one.setAttribute('aria-pressed', k === i); one.dataset.is = k === i ? (well ? 'right' : 'wrong') : ''; }
    says.textContent = why; if (live.on) live.set(false);
  });
  return (i, words, well) => { root.hidden = false; strip.querySelector('span').textContent = words; strip.querySelector('path').setAttribute('d', well ? 'M8 34C14 40 18 46 22 54C30 34 44 16 62 4' : 'M10 8C24 20 42 38 58 54M56 6C42 22 24 40 8 56'); };
}
