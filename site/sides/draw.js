// What the drawings beside the pages have in common: shapes with an edge, as if cut from thick sheets, and a way to move things for a short while.
export const INK = '#1d2433', clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const n1 = (v) => Math.round(v * 10) / 10;
export function el(tag, props = {}, ...inside) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in props) e.setAttribute(k, props[k]); e.append(...inside); return e;
}
export const g = (props, ...inside) => el('g', props, ...inside);

// A line as thick as `w`, or with `solid` a closed shape, that stands `up` so high above the paper.
export function sheet(d, { w = 0, fill, edge, up = 9, line = 1.5, shade = true }) {
  const all = g({ 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), one = (y, colour, wide, inner = 'none') => all.append(el('path', { d, fill: w ? 'none' : inner, stroke: colour, 'stroke-width': wide, transform: `translate(0 ${y})` }));
  if (shade) all.append(el('path', { d, fill: w ? 'none' : '#1c2f5c', stroke: '#1c2f5c', 'stroke-width': w || 1, opacity: .1, transform: `translate(${n1(up * .9)} ${n1(up * 2)})` }));
  for (let y = 0; y <= up; y += 2) one(y, INK, w + 2 * line, INK);
  for (let y = up; y > 0; y -= 2) one(y, edge, w || .1, edge);
  one(0, INK, w + 2 * line, INK); one(0, fill, w || .1, fill);
  return all;
}
// Runs `step` with every frame for so many milliseconds; a reader who wants less movement gets the end at once. What is called gives it up.
export function play(long, step, then) {
  if (calm.matches || document.hidden) { step(1); then?.(); return () => {}; }
  let id = requestAnimationFrame(function first(start) { id = requestAnimationFrame(function next(now) { const t = Math.min(1, (now - start) / long); step(t); if (t < 1) id = requestAnimationFrame(next); else then?.(); }); });
  return () => cancelAnimationFrame(id);
}
// What can be pressed is plain words in the page, and becomes a button here: without scripts nothing looks as if it could be.
export function button(of, props = {}) {
  const b = document.createElement('button'); b.type = 'button'; for (const { name, value } of of.attributes) if (name !== 'role') b.setAttribute(name, value); for (const k in props) b.setAttribute(k, props[k]);
  b.append(...of.childNodes); of.replaceWith(b); return b;
}
