// node near.mjs <picture.json> <out.png> [part,part|all] [width] [stage] [light|dark] [columns] : what one sees near its parts, without a browser. Says how long each took.
import { readFileSync } from 'node:fs';
import { draw, whole } from '../src/scene/draw.js';
import { INK, LOOKS } from '../src/scene/look.js';
import { inked, model } from '../src/scene/model.js';
import { CELL, layout } from '../src/scene/names.js';
import { nearby, stand, survey } from '../src/scene/near.js';
import { arrow, horizon, squares } from '../src/scene/paper.js';
import { scaled } from '../src/scene/view.js';
import { lines, measure, sharp } from './see.mjs';
const FONT = 'DejaVu Sans', cpu = () => process.cpuUsage().user / 1000, safe = (t) => t.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const [file, to, ids = 'all', W_ = '683', stage = '0', theme = 'light', columns = '2'] = process.argv.slice(2), W = +W_, n = +stage, k = 2, look = LOOKS[theme], raw = JSON.parse(readFileSync(file)), m = model(raw), l = layout(m, W, measure);
const t0 = cpu(), fine = model(raw, 4), t1 = cpu(), pieces = m.at(n), far = survey(m, n, l.seen[n]), done = [];
console.log(file, `${l.W}x${l.H}`, l.small ? 'letters' : 'names', `finer outlines ${(t1 - t0).toFixed(0)} ms`);
const shown = m.scene.parts.filter((p) => (p.name || p.small) && (ids === 'all' || ids.split(',').includes(p.id)) && pieces.some((g) => g.id === p.id && !g.hidden));
for (const p of shown) {
  // As on the page: the copy that is lit, else the one that the line of the name points at.
  const copies = pieces.filter((q) => q.id === p.id && !q.hidden), { page: flat, solid: deep } = l.names.find((q) => q.id === p.id)?.tips[n] ?? {}, tip = deep ?? flat, seen = tip && pieces[l.seen[n].solid[Math.floor(tip[1] / CELL) * l.seen[n].W + Math.floor(tip[0] / CELL)] - 1];
  const g = copies.find((q) => q.lit) ?? (copies.includes(seen) ? seen : copies[Math.floor(copies.length / 2)]);
  const it = (p.name ? far.whose : far.small)[pieces.indexOf(g)] ?? { p, g }, about = p.about ?? '', wide = l.small ? W - 16 : Math.min(230, Math.max(90, about.length * 5, (p.name ?? p.small).length * 11)), rows = lines(about, 28), high = l.small ? 34 + (about.length > 38 ? 18 : 0) : 46 + rows.length * (about ? 18 : 0);
  const e = 0.07 * l.H, free = l.small ? [[e, e, W - e, l.H - 8 - high - e]] : [[Math.max(wide + 12, 138) + e, e, W - e, l.H - e], [e, 42, W - e, l.H - 12 - high - e]], slip = l.small ? [8, l.H - 8 - high, W - 8, l.H - 8] : [12, l.H - 12 - high, 12 + wide, l.H - 12], back = [10, 10, 138, 42];
  const t2 = cpu(), place = stand(m, n, it, far, l.v, free), size = (q) => ({ wide: (q.name ?? q.small).length * 7.6 + 18, high: 25 });
  const near = whole(nearby(m, n, it, place, { view: l.v, slip, back, sizes: size })), t3 = cpu(), big = scaled(near.v, k), pic = draw(fine.at(n), big, { look, lit: n > 0 }), t4 = cpu(), v = near.v;
  console.log(' ', p.id, `${place.times.toFixed(1)} times`, place.whole ? 'whole' : 'cut off', `names ${(t3 - t2).toFixed(0)} ms, drawing ${(t4 - t3).toFixed(0)} ms`, near.names.map((q) => q.name).join(', '));
  const svg = (inner) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * k}" height="${l.H * k}" viewBox="0 0 ${W} ${l.H}">${inner}</svg>`)).png().toBuffer(), [h0, h1] = horizon(v);
  const box = ([a, b, c, d], r = 6) => `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" rx="${r}" fill="${look.paper}" stroke="${look.ink}"/>`, text = (x, y, t, size_ = 12.5, w = 600) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size_}" font-weight="${w}" fill="${look.ink}">${safe(t)}</text>`;
  const lead = ([a, b], s, [x, y]) => { const d = `M${a} ${b}h${-9 * s}L${x} ${y}`; return `<path d="${d}" fill="none" stroke="${look.under}" stroke-width="3.4" opacity=".85"/><path d="${d}" fill="none" stroke="${look.ink}" stroke-width="1.15"/><circle cx="${x}" cy="${y}" r="2.7" fill="${look.ink}" stroke="${look.under}" stroke-width=".9"/>`; };
  const desk = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${h0}" y2="${h1}"><stop offset="0" stop-color="${look.paper}"/><stop offset="1" stop-color="${look.paper}" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="${look.paper}"/><path d="${squares(v, 28 * place.times)}" stroke="${look.rule}" fill="none"/><rect y="${h0 - 2}" width="${W}" height="${Math.max(0, h1 - h0)}" fill="url(#g)"/>`;
  const printed = l.words[n].filter((w) => w.solid).map(({ text: t, solid: [x, y, s] }) => `<text x="${(x - place.x) * place.times}" y="${(y - place.y + s * 0.36) * place.times}" text-anchor="middle" font-family="${FONT}" font-size="${s * place.times}" font-weight="600" fill="${INK}">${safe(t)}</text>`).join('');
  const ink = pieces.filter((q) => inked(q) && !q.hidden).map((q) => arrow(q, v)).map(({ line, head }) => `<path d="${line}" fill="none" stroke="${look.under}" stroke-width="5.5"/><path d="${head}" fill="${look.under}" stroke="${look.under}" stroke-width="3"/><path d="${line}" fill="none" stroke="${look.ink}" stroke-width="2"/><path d="${head}" fill="${look.ink}"/>`).join('');
  const names = near.names.map((q) => { const w = q.name.length * 7.6 + 16, x = q.side ? q.end[0] : q.end[0] - w; return lead(q.end, q.side ? 1 : -1, q.tip) + box([x, q.end[1] - 12, x + w, q.end[1] + 12], 5) + text(x + 8, q.end[1] + 4.5, q.name); }).join('');
  const own = near.tip ? lead(near.from, near.from[1] === slip[1] ? 0 : -1, near.tip) : '';
  const told = box(slip) + (l.small ? text(slip[0] + 11, slip[1] + 22, `${p.name ?? p.small}  ${about}`, 12.5, 500) : text(slip[0] + 13, slip[1] + 29, p.name ?? p.small, 17, 650) + rows.map((r, i) => text(slip[0] + 13, slip[1] + 50 + i * 18, r, 12.5, 400)).join(''));
  const dots = await sharp(Buffer.from(pic.rgba.buffer), { raw: { width: big.W, height: big.H, channels: 4 } }).png().toBuffer();
  done.push(await sharp(await svg(desk)).composite([{ input: dots }, { input: await svg(printed + ink + (process.env.BARE ? '' : names + own + told + box(back) + text(back[0] + 26, back[1] + 21, 'Whole picture'))) }]).png().toBuffer());
}
const C = Math.min(+columns, done.length), R = Math.ceil(done.length / C);
await sharp({ create: { width: (W * k + 16) * C - 16, height: (l.H * k + 16) * R - 16, channels: 3, background: '#888' } }).composite(done.map((input, i) => ({ input, left: (i % C) * (W * k + 16), top: Math.floor(i / C) * (l.H * k + 16) }))).png().toFile(to);
