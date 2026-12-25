// node see.mjs <picture.json> <out.png> [width] [stage|last] [line 0..1] [light|dark] [guess] : a picture as the lesson shows it, without a browser.
// It is drawn as draw_scene keeps it: with what the tool puts right by itself. One that the tool refuses is drawn as it is, and said so.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mended } from '../src/scene/author.js';
import { draw, print } from '../src/scene/draw.js';
import { INK, LOOKS, NOW } from '../src/scene/look.js';
import { inked, model } from '../src/scene/model.js';
import { layout, lead } from '../src/scene/names.js';
import { arrow, horizon, squares } from '../src/scene/paper.js';
import { scaled } from '../src/scene/view.js';
export const sharp = createRequire('/home/user/visualize-mcp/package.json')('sharp');
const FONT = 'DejaVu Sans', cpu = () => process.cpuUsage().user / 1000;
export const lines = (name, max = 13) => {
  const w = name.split(' ');
  if (name.length <= max || w.length < 2) return [name];
  return w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]).reduce((a, b) => (Math.max(...b.map((l) => l.length)) < Math.max(...a.map((l) => l.length)) ? b : a));
};
export const measure = (name) => ({ wide: Math.max(...lines(name).map((l) => l.length)) * 8.7 + 12, lines: lines(name).length });
const safe = (t) => t.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
/** x: where the line is, 0 all 3D, 1 all page; null: at rest, just left of the thing. guess: before the answer, letters. */
export async function see(raw, { W = 620, stage = 0, x = null, theme = 'light', guess = false, k = 2 } = {}) {
  const look = LOOKS[theme], c0 = cpu(), m = model(raw), l = layout(m, W, measure), { v, H, small } = l, c1 = cpu();
  const big = scaled(v, k), pieces = m.at(stage), c2 = cpu(), solid = draw(pieces, big, { look, lit: stage > 0 }), c3 = cpu(), page = print(pieces, big, { look, lit: stage > 0 }), c4 = cpu();
  const at = guess ? W : x === null ? Math.max(26, v.px(v.edge[0], 0)[0] - 14) : x * W;
  const svg = (inner) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${H * k}" viewBox="0 0 ${W} ${H}">${inner}</svg>`)).png().toBuffer();
  const printed = (side) => l.words[stage].filter((w) => w[side]).map((w) => `<text x="${w[side][0]}" y="${w[side][1] + w[side][2] * 0.36}" text-anchor="middle" font-family="${FONT}" font-size="${w[side][2].toFixed(1)}" font-weight="600" fill="${side === 'solid' ? INK : look.ink}">${safe(w.text)}</text>`).join('');
  const arrows = pieces.filter((g) => inked(g) && !g.hidden).map((g) => arrow(g, v)).map(({ line, head }) => `<path d="${line}" fill="none" stroke="${look.under}" stroke-width="5.5"/><path d="${head}" fill="${look.under}" stroke="${look.under}" stroke-width="3"/><path d="${line}" fill="none" stroke="${look.ink}" stroke-width="2"/><path d="${head}" fill="${look.ink}"/>`).join('');
  const [h0, h1] = horizon(v);
  const desk = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${h0}" y2="${h1}"><stop offset="0" stop-color="${look.paper}"/><stop offset="1" stop-color="${look.paper}" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="${look.paper}"/><path d="${squares(v)}" stroke="${look.rule}" fill="none"/><rect y="${h0 - 2}" width="${W}" height="${Math.max(0, h1 - h0)}" fill="url(#g)"/>`;
  const name = (n) => {
    const tip = n.tips[stage], q = tip && (at > (tip.page ?? tip.solid)?.[0] ? tip.page : tip.solid);
    if (!q) return '';
    const [a, b] = n.end, letter = guess || small, now = !guess && stage > 0 && pieces.some((g) => g.id === n.id && g.lit), text = lines(n.name), w = measure(n.name).wide, s = n.side ? 1 : -1, { d, dot } = lead(n.end, s, q);
    return `<path d="${d}" fill="none" stroke="${look.under}" stroke-width="3.4" opacity=".85"/><path d="${d}" fill="none" stroke="${look.ink}" stroke-width="1.15"/>${dot ? `<circle cx="${dot[0]}" cy="${dot[1]}" r="2.7" fill="${look.ink}" stroke="${look.under}" stroke-width=".9"/>` : ''}${letter ? `<circle cx="${a + 12 * s}" cy="${b}" r="11.5" fill="${now ? NOW : look.paper}" stroke="${look.ink}"/><text x="${a + 12 * s}" y="${b + 4.6}" text-anchor="middle" font-family="${FONT}" font-size="13" font-weight="600" fill="${now ? INK : look.ink}">${n.letter}</text>` : `${now ? `<rect x="${n.side ? a + 1 : a - w + 1}" y="${b - 3 - text.length * 8}" width="${w}" height="${text.length * 16 + 6}" rx="4" fill="${NOW}"/>` : ''}${text.map((t, i) => `<text x="${a + 5 * s}" y="${b + 4.6 + (i - (text.length - 1) / 2) * 16}" text-anchor="${n.side ? 'start' : 'end'}" font-family="${FONT}" font-size="12.5" font-weight="600" fill="${now ? INK : look.ink}">${safe(t)}</text>`).join('')}`}`;
  };
  const tag = (t, left) => { const w = t.length * 7.3 + 14, a = left ? at - 23 - w : at + 23; return a < 2 || a + w > W - 2 ? '' : `<rect x="${a}" y="${H - 31}" width="${w}" height="21" rx="4" fill="${look.paper}" stroke="${look.ink}"/><text x="${a + w / 2}" y="${H - 16}" text-anchor="middle" font-family="${FONT}" font-size="12" font-weight="600" fill="${look.ink}">${t}</text>`; };
  const line = guess ? tag('Textbook', true).replace(/^/, '') : `<path d="M${at} 0V${H}" stroke="${look.ink}" stroke-width="2"/><rect x="${at - 17}" y="${H - 35}" width="34" height="28" rx="6" fill="${NOW}" stroke="${INK}" stroke-width="1.5"/><path d="M${at - 5} ${H - 26}l-5 5l5 5M${at + 5} ${H - 26}l5 5l-5 5" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${tag('Textbook', true)}${tag('3D', false)}`;
  const raws = (p) => sharp(Buffer.from(p.rgba.buffer), { raw: { width: big.W, height: big.H, channels: 4 } }).png().toBuffer();
  const right = await sharp(await svg(desk)).composite([{ input: await raws(solid) }, { input: await svg(printed('solid')) }]).png().toBuffer();
  let png = right;
  const cut = Math.round(at * k);
  if (cut > 0) {
    const left = await sharp(await svg(`<rect width="100%" height="100%" fill="${look.paper}"/>`)).composite([{ input: await raws(page) }, { input: await svg(printed('page')) }]).png().toBuffer();
    png = await sharp(right).composite([{ input: await sharp(left).extract({ left: 0, top: 0, width: Math.min(big.W, cut), height: big.H }).png().toBuffer(), left: 0, top: 0 }]).png().toBuffer();
  }
  png = await sharp(png).composite([{ input: await svg(arrows + l.names.map(name).join('') + line) }]).png().toBuffer();
  return { png, W: big.W, H: big.H, l, m, ms: { places: c1 - c0, solid: c3 - c2, page: c4 - c3 } };
}
if (process.argv[1]?.endsWith('see.mjs')) {
  const [file, to, W = '620', stage = '0', x = 'rest', theme = 'light', guess] = process.argv.slice(2), { scene, problems } = mended(JSON.parse(readFileSync(file))), n = scene.stages?.length ?? 0;
  const r = await see(scene, { W: +W, stage: stage === 'last' ? n : Math.min(n, +stage), x: x === 'rest' ? null : +x, theme, guess: Boolean(guess) });
  await sharp(r.png).toFile(to);
  console.log(to, `places ${r.ms.places.toFixed(0)} ms, 3D ${r.ms.solid.toFixed(0)} ms, page ${r.ms.page.toFixed(0)} ms`, r.l.small ? 'letters' : 'names', r.l.faults ? `faults ${r.l.faults}` : '', r.l.hidden.length ? `never seen: ${r.l.hidden}` : '', problems.length ? 'THE TOOL REFUSES THIS ONE' : '');
}
