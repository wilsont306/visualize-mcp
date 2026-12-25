// The printing press of the textbook pages: black on plain paper, flat, each thing where it will stand in 3D. A page is a function, `page({ spot, u, W, H, phone, letters })` in book/<name>.js, that gives back what the press has printed;
// tools/book.mjs runs it once and writes the drawing as a file, and the words, which are the letters and the caption, into index.html. `spot`: where a place of the scene is on the page, in pixels; `u`: pixels to a unit.
const n1 = (n) => Math.round(n * 10) / 10;
export const INK = '#2b2a28', GREY = ['#fcfbf7', '#ebe8e0', '#d5d2c9', '#b3b0a7', '#7b7972'];
export function printer(spot, u, W, H) {
  const out = [], pen = Math.max(.7, Math.min(1.15, u / 90)), at = (x, y, z) => spot([x, y, z]).map(n1), way = (points, closed) => `M${points.map((q) => q.map(n1).join(' ')).join('L')}${closed ? 'Z' : ''}`;
  const path = (d, { fill = 'none', ink = INK, wide = 1.3, dash }) => out.push(`<path d="${d}" fill="${fill}"${ink === 'none' ? '' : ` stroke="${ink}" stroke-width="${n1(wide * pen)}"`}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`);
  const p = {
    at, pen, raw(s) { out.push(s); },
    line(points, { closed = false, ...use } = {}) { path(way(points, closed), use); },
    // the same shape in a grey, and over it printed dots
    dotted(points, tone, more = {}) { p.shape([points], { tone, dots: true, ...more }); },
    // A shape with holes in it: the first of its lines is the edge. `tone`: which grey, `dots`: with dots over it
    shape(lines, { tone = 0, dots = false, ...use } = {}) { const d = lines.map((l) => way(l, true)).join(''); path(d, { ...use, fill: GREY[tone], ...(dots && { ink: 'none' }) }); if (dots) path(d, { ...use, fill: 'url(#dots)' }); },
    disc(x, y, z, r, turn = 0, b = r, n = 48) { const c = Math.cos(turn), s = Math.sin(turn); return Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, q = Math.cos(t) * r, w = Math.sin(t) * b; return at(x + q * c - w * s, y, z + q * s + w * c); }); },
    dot([x, y], r) { out.push(`<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${INK}"/>`); },
    text(x, y, words, { size = 15, bold = false, from = 'start' } = {}) { words.forEach((w, i) => out.push(`<text x="${n1(x)}" y="${n1(y + i * size * 1.36)}" font-size="${size}" text-anchor="${from}"${bold || !i && words.length > 1 ? ' class="bold"' : ''}>${w}</text>`)); },
    // The letters around the figure, or other `signs`, each with a straight line that ends in its part, without a dot. `row`: they stand in a row above it, for a phone.
    letters(list, { row, signs = 'ABCDEFGHIJ' } = {}) { list.forEach(({ part, end: [px, py], x, y }, i) => { const right = x > px, ly = row ?? y; out.push(`<g data-part="${part}"><path class="lead" d="M${n1(row ? x : x + (right ? -11 : 11))} ${n1(row ? ly + 9 : ly)}L${n1(px)} ${n1(py)}"/><text class="bold" x="${n1(x)}" y="${n1(ly + 5.5)}" text-anchor="middle" font-size="16">${signs[i]}</text></g>`); }); },
    // The caption: the figure's number, and a line or two under it; at the foot, `foot`, in a box too narrow for it to stand beside the figure.
    caption(number, lines, short = lines) { const wide = W >= 960; p.text(wide ? 24 : 14, wide ? 36 : H - 14 - 18 * short.length, [`Figure ${number}`, ...(wide ? lines : short)], { size: wide ? 16 : 14 }); },
    get page() { return `<defs><pattern id="dots" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="1.6" cy="1.6" r=".62" fill="${INK}" fill-opacity=".34"/></pattern></defs><g class="sheet"><rect x="${-W}" y="${-H}" width="${3 * W}" height="${3 * H}" fill="#f6f3ea"/>${out.join('')}</g>`; },
  };
  return p;
}
