// Prints the textbook pages of the first screen: node site/tools/book.mjs [cell sort …]      without names: all five
// hero/book/<name>.js says how a page is drawn. Its drawing becomes a file, hero/book/<name>.svg, and <name>-phone.svg for a phone. Its words go into index.html, where the type of the book is: the letters around the drawing with their lines, and the caption.
// So one sees the page before any script has come, and nothing takes its place when the 3D is there. A subject that has no page yet gets blank paper. tools/hero.mjs says when this has to be run again.
import { access, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { letters as outlines } from '../hero/letters.js';
import { FAR, reader } from '../hero/sheets.js';

const SITE = dirname(dirname(fileURLToPath(import.meta.url))), PAGE = join(SITE, 'index.html');
export const NAMES = ['cell', 'sort', 'salt', 'area', 'pyramid'];
const ACROSS = 24, DOWN = 10;           // how many units a drawing shows, which is more than any box has: `.book img` in hero.css is as large
const NARROW = 30;                      // so many pixels to a unit make a paper on which a page says its shorter caption
const KINDS = [{ kind: 'wide', end: '', phone: false, u: 76 }, { kind: 'phone', end: '-phone', phone: true, u: 56 }];   // `u`: pixels to a unit where the pens and the dots are just as they are meant

// Where a place of the scene is on the page, for a reader who stands where picture.js has him while the whole picture is shown
function spots({ at, rise }, u, W, H) {
  const [ex, ey, ez] = reader({ at, rise }), c = Math.cos(rise * Math.PI / 180), s = Math.sin(rise * Math.PI / 180);
  return ([x, y, z]) => { const [dx, dy, dz] = [x - ex, y - ey, z - ez], near = u * FAR / -(dy * s + dz * c); return [W / 2 + dx * near, H / 2 - (dy * c - dz * s) * near]; };
}
export const clock = ([x, y]) => (Math.atan2(x, -y) + 2.9 * Math.PI) % (2 * Math.PI);   // around the figure, from its foot at the left: so go its letters
const known = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
// What is printed with `u` pixels to a unit, on paper `more` pixels larger than the drawing: tags, whose lines stay as thick as they are however large the page is shown, and words with their places. `part`: which letter it belongs to
function pieces(page, { eye, names }, phone, u, more = 0) {
  const W = ACROSS * u + more, H = DOWN * u + more, spot = spots(eye, u, W, H), letters = [...names].sort((a, b) => clock(a[2]) - clock(b[2])).map(([part, at, [x, y]]) => ({ part, end: spot(at), x: W / 2 + x * u, y: H / 2 + y * u })), all = []; let part;
  const [, defs, body] = page({ spot, u, W, H, phone, foot: 0, letters }).match(/^<defs>(.*?)<\/defs><g class="sheet"><rect [^>]*\/>(.*)<\/g>$/s);
  for (const [tag, words] of body.matchAll(/<text[^>]*>([^<]*)<\/text>|<[^>]+>/g)) {
    const opens = known(tag, 'data-part'), lead = known(tag, 'class') === 'lead';
    if (opens) part = opens; else if (part && tag === '</g>') part = undefined;
    else if (words !== undefined) { const slant = known(tag, 'transform')?.match(/^matrix\((.*) (\S+) (\S+)\)$/); all.push({ part, words, at: (slant ? slant.slice(2) : [known(tag, 'x'), known(tag, 'y')]).map(Number), slant: slant?.[1], size: +known(tag, 'font-size'), from: known(tag, 'text-anchor') ?? 'start' }); }
    else all.push({ part, tag: tag.replace(' stroke-width=', ' vector-effect="non-scaling-stroke" stroke-width='), ...(lead && { end: known(tag, 'd').split('L')[1].split(' ').map(Number) }) });
  }
  return { defs, all, W, H };
}

export async function print(name) {
  const files = {}; if (await access(join(SITE, `hero/book/${name}.js`)).then(() => false, () => true)) { for (const { end, u } of KINDS) files[`${name}${end}.svg`] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ACROSS * u} ${DOWN * u}"></svg>\n`; return { files, words: '\n        ' }; }
  const [{ default: page }, { default: scene }] = await Promise.all([import(`../hero/book/${name}.js`), import(`../hero/scenes/${name}.js`)]); let around = '', caption = '', leaf = '';
  for (const { kind, end, phone, u } of KINDS) {
    const layout = { ...scene, ...scene.layout(phone) }, { defs, all, W, H } = pieces(page, layout, phone, u), texts = (...paper) => pieces(page, layout, phone, ...paper).all.filter((it) => it.words !== undefined), small = texts(.6 * u), others = [1.1, .9].map((k) => ({ k, said: texts(k * u) })), signs = {}; let drawing = '', free = '', i = -1;
    // What stands by the edge of the paper and not by the drawing, whatever that is: the caption, and the number of the page
    const edge = (u) => { const wider = texts(u, 100); return texts(u).map(({ at, words }, i) => (at.every((v, k) => Math.abs(wider[i].at[k] - v - 50) < .2) ? null : words)); }, still = edge(u), say = (all, said = all.filter((w) => w && !/^(Figure|\d+$)/.test(w)).join(' ')) => said.split(/(?<=[.,]) /).map((phrase) => `<span>${phrase}</span>`).join(' ');
    const share = (v, of) => `${+(v / of * 100).toFixed(2)}%`;
    for (const it of all) {
      const own = it.part && (signs[it.part] ??= { marks: '' }); if (it.end) { own.end = it.end; continue; } if (it.tag) { if (own) own.marks += it.tag; else drawing += it.tag; continue; } i++;
      if (still[i]) continue; const { words, at: [x, y], size, from } = it;
      const same = others.find((other) => other.said[i].size === size); if (!same) { drawing += `<path d="${outlines(words, x, y, size, { start: 0, middle: .5, end: 1 }[from]).map((l) => `M${l.map((q) => q.map((v) => Math.round(v * 10) / 10).join(' ')).join('L')}Z`).join('')}" fill="#2b2a28"/>`; continue; }   // it grows with the drawing: its outlines
      const [bx, by] = [0, 1].map((k) => (same.said[i].at[k] - it.at[k]) / (same.k - 1)), place = `x="${share(bx, W)}" y="${share(by, H)}"`, [dx, dy] = [x - bx, y - by];   // where it stands in the drawing, and how many pixels from there
      if (own) { Object.assign(own, { words, at: [bx, by] }); continue; } const em = (v) => `${+(v / size).toFixed(2)}em`, how = `${small[i].size === size ? `font-size="${size}"` : 'class="grows"'}${from === 'start' ? '' : ` text-anchor="${from}"`}`;   // that is said in parts of its size, which in some drawings gets smaller with them
      free += it.slant ? `<svg ${place}><text transform="matrix(${it.slant} 0 0)" dx="${em(dx - it.slant.split(' ')[2] * dy)}" dy="${em(dy)}" ${how}>${words}</text></svg>` : `<text ${place} dx="${em(dx)}" dy="${em(dy)}" ${how}>${words}</text>`;
    }
    files[`${name}${end}.svg`] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${drawing}</svg>\n`;
    around += `\n          <g class="${kind}">${free}${Object.entries(signs).map(([part, { words, at: [x, y], end, marks }]) => `<g data-part="${part}">${marks && `<svg viewBox="0 0 ${W} ${H}">${marks}</svg>`}<line x1="${share(x, W)}" y1="${share(y, H)}" x2="${share(end[0], W)}" y2="${share(end[1], H)}"/><text x="${share(x, W)}" y="${share(y, H)}" dy="5.5">${words}</text></g>`).join('')}</g>`;
if (phone) caption += `<span class="phone">${say(still)}</span>`; else { const full = say(still), short = say(edge(NARROW)); leaf = still.find((w) => /^\d+$/.test(w)) ?? ''; caption = `<b>${still.find((w) => w?.startsWith('Figure'))}</b> <span class="wide">${full}</span>${short === full ? '' : `<span class="narrow">${short}</span>`}`; }
  }
  return { files, words: `\n        <svg class="letters" aria-hidden="true">${around}\n        </svg>\n        <figcaption>${caption}</figcaption>${leaf && `<i>${leaf}</i>`}\n      ` };
}
// index.html with the words of a page put in after its drawing
export function set(html, name, words) {
  const from = html.indexOf('</picture>', html.indexOf(`src="hero/book/${name}.svg"`)) + 10, to = html.indexOf('</div></figure>', from); if (from < 10 || to < from) throw new Error(`index.html has no page for ${name}`);
  return html.slice(0, from) + words + html.slice(to);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let html = await readFile(PAGE, 'utf8');
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : NAMES) { const { files, words } = await print(name); for (const [file, text] of Object.entries(files)) { await writeFile(join(SITE, 'hero/book', file), text); console.log(file, `${Math.round(text.length / 100) / 10} kB`); } html = set(html, name, words); }
  await writeFile(PAGE, html);
}
