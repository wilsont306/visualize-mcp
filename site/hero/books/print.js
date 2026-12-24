// Printing for the book's pages: flat shapes in black and grey, set where the things will stand on the desk.
const round = (n) => Math.round(n * 10) / 10;

export function printer(d) {
  const out = [], parts = [], u = d.k / 100;
  return {
    u, left: d.W / 2 - 5.6 * d.k, right: d.W / 2 + 5.6 * d.k,
    raw(text) { out.push(text); },
    line(points, { ink, wide }) { out.push(`<path d="M${points.map((q) => q.join(' ')).join('L')}" fill="none" stroke="${ink}" stroke-width="${round(wide * Math.max(.7, u))}"/>`); },
    text(x, y, words, { size, name = '', from = 'start' }) { [words].flat().forEach((line, i) => out.push(`<text x="${round(x)}" y="${round(y + i * size * 1.34)}" font-size="${size}" text-anchor="${from}"${name ? ` class="${name}"` : ''}>${line}</text>`)); },
    // One part that can be touched, with its outline in pixels of the page
    part(id, name, outline) { parts.push(`<g class="touch" data-part="${id}" role="button" tabindex="0" aria-label="${name}"><path d="M${outline.map((q) => q.map(round).join(' ')).join('L')}Z"/></g>`); },
    get page() { return `<svg width="${d.W}" height="${d.H}" viewBox="0 0 ${d.W} ${d.H}" role="group" aria-label="The drawing on the page"><rect class="leaf" x="-4" y="-4" width="${d.W + 8}" height="${d.H + 8}"/>${out.join('')}${parts.join('')}</svg>`; },
  };
}
