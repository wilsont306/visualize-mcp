// Printing for the book's pages: flat shapes in black and grey, set where the things will stand on the desk.
import { V } from '../desk.js';

const round = (n) => Math.round(n * 10) / 10;
export const GREY = ['#fbfaf6', '#e9e7e0', '#d3d1c9', '#aeaca4', '#77756f'];

// `on` turns the scene's own places into the desk's, when it is laid there as a whole.
export function printer(d, on) {
  const out = [], rims = [], holes = [], parts = [], notes = [], u = d.k / 100, at = (x, y, z) => { const p = V(x, y, z); if (on) p.applyMatrix4(on); const [px, py] = d.place(p); return [round(px), round(py)]; };
  const p = {
    u, at, F: d.F, W: d.W, H: d.H, left: d.W / 2 - 5.6 * d.k, right: d.W / 2 + 5.6 * d.k,
    raw(text) { out.push(text); },
    line(points, { fill = 'none', ink = '#2b2a28', wide = 1.3, closed = false, dash } = {}) { out.push(`<path d="M${points.map((q) => q.join(' ')).join('L')}${closed ? 'Z' : ''}" fill="${fill}" stroke="${ink}" stroke-width="${round(wide * Math.max(.7, u))}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`); },
    // a round thing lying in the scene's plane
    ring(x, y, z, a, b, more = {}, turn = 0, n = 64) { const c = Math.cos(turn), s = Math.sin(turn); p.line(Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, q = Math.cos(t) * a, r = Math.sin(t) * b; return at(x + q * c + r * s, y, z - q * s + r * c); }), { closed: true, fill: GREY[0], ...more }); },
    text(x, y, words, { size = 15, name = '', from = 'start', over = false } = {}) { [words].flat().forEach((line, i) => (over ? notes : out).push(`<text x="${round(x)}" y="${round(y + i * size * 1.34)}" font-size="${size}" text-anchor="${from}"${name ? ` class="${name}"` : ''}>${line}</text>`)); },
    // One part that can be touched: `lines` are its outlines (closed), or the middles of its strokes, each as wide as `wide` says; `flat`: in pixels of the page; `also`: lines that are only cut out with it. Open, the page is cut
    // out around it, from `low` to as `high` as the thing stands, and what lies under the page shows. `more` is what is printed with it: a letter, or its name.
    part(id, name, lines, { high = 0, low = 0, wide, also = [], open = false, fresh = false, tab = 0, more = '', flat = false, name: mark = '' } = {}) {
      const path = (y, more) => (more ? [...lines, ...more] : lines).map((line) => `M${line.map(([x, z]) => (flat ? [round(x), round(z)] : at(x, y, z)).join(' ')).join('L')}${wide ? '' : 'Z'}`).join(''), size = wide ? 2 * wide * d.k * (on?.elements[0] ?? 1) * 1.2 : 0;
      const draw = (levels, ink, extra) => levels.map((y) => `<path d="${path(y, y ? also : null)}" fill="${wide ? 'none' : ink}" stroke="${ink}" stroke-width="${round(size + extra)}"/>`).join('');
      if (open) { const levels = Array.from({ length: 9 }, (_, n) => low + (high - low) * n / 8), now = fresh ? ' class="fresh"' : ''; rims.push(`<g${now}>${draw(levels, '#1c2433', 15)}</g>`); holes.push(`<g${now}>${draw(levels, '#000', 12)}</g>`); }
      parts.push(`<g class="touch${open ? ' open' : ''}${mark && ` ${mark}`}" data-part="${id}" role="button" tabindex="${tab}" aria-pressed="${open}" aria-label="${name}">${draw([0], 'currentColor', flat ? 0 : 6)}${more}</g>`);
    },
    get page() {
      const cut = holes.length ? `<mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="${d.W}" height="${d.H}"><rect width="${d.W}" height="${d.H}" fill="#fff"/>${holes.join('')}</mask>` : '';
      return `<svg width="${d.W}" height="${d.H}" viewBox="0 0 ${d.W} ${d.H}" role="group" aria-label="The drawing on the page"><defs><pattern id="dots" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.6" cy="1.6" r=".62" fill="#2b2a28" fill-opacity=".34"/></pattern>${cut}</defs><g${cut ? ' mask="url(#cut)"' : ''}><rect class="leaf" x="-4" y="-4" width="${d.W + 8}" height="${d.H + 8}"/>${out.join('')}${rims.join('')}</g>${notes.join('')}${parts.join('')}</svg>`;
    },
  };
  return p;
}
