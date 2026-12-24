// Printing for the book's pages: flat shapes in black and grey, set where the things will stand on the desk.
import { V } from '../desk.js';

const round = (n) => Math.round(n * 10) / 10;
export const GREY = ['#fbfaf6', '#e9e7e0', '#d3d1c9', '#aeaca4', '#77756f'];

// `on` turns the scene's own places into the desk's, when it is laid there as a whole.
export function printer(d, on) {
  const out = [], u = d.k / 100, at = (x, y, z) => { const p = V(x, y, z); if (on) p.applyMatrix4(on); const [px, py] = d.spot(p); return [round(px), round(py)]; };
  const p = {
    u, at, F: d.F, W: d.W, H: d.H, left: d.W / 2 - 5.6 * d.k, right: d.W / 2 + 5.6 * d.k,
    raw(text) { out.push(text); },
    line(points, { fill = 'none', ink = '#2b2a28', wide = 1.3, closed = false, dash } = {}) { out.push(`<path d="M${points.map((q) => q.join(' ')).join('L')}${closed ? 'Z' : ''}" fill="${fill}" stroke="${ink}" stroke-width="${round(wide * Math.max(.7, u))}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`); },
    // a round thing lying in the scene's plane
    ring(x, y, z, a, b, more = {}, turn = 0, n = 64) { const c = Math.cos(turn), s = Math.sin(turn); p.line(Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, q = Math.cos(t) * a, r = Math.sin(t) * b; return at(x + q * c + r * s, y, z - q * s + r * c); }), { closed: true, fill: GREY[0], ...more }); },
    text(x, y, words, { size = 15, name = '', from = 'start' } = {}) { [words].flat().forEach((line, i) => out.push(`<text x="${round(x)}" y="${round(y + i * size * 1.34)}" font-size="${size}" text-anchor="${from}"${name ? ` class="${name}"` : ''}>${line}</text>`)); },
    get page() { return `<svg width="${d.W}" height="${d.H}" viewBox="0 0 ${d.W} ${d.H}"><defs><pattern id="dots" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.6" cy="1.6" r=".62" fill="#2b2a28" fill-opacity=".34"/></pattern></defs><rect class="leaf" x="-4" y="${d.F - 9}" width="${d.W + 8}" height="${d.H}"/>${out.join('')}</svg>`; },
  };
  return p;
}
