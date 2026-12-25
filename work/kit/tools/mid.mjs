// node mid.mjs <file> <out.png> <stage> <t> [W] : half-way to a stage, sharp
import { readFileSync } from 'node:fs'; import { draw, print } from '../src/scene/draw.js'; import { model } from '../src/scene/model.js'; import { layout } from '../src/scene/names.js'; import { scaled } from '../src/scene/view.js'; import { measure, sharp } from './see.mjs';
const [f, to, n, t, W = '620', quick] = process.argv.slice(2), m = model(JSON.parse(readFileSync(f))), l = layout(m, +W, measure), v = scaled(l.v, quick ? 1 : 2), p = draw(m.at(+n, +t), v, { lit: true, quick: Boolean(quick) }), q = print(m.at(+n, +t), v, { lit: true });
const png = (r) => sharp(Buffer.from(r.rgba.buffer), { raw: { width: v.W, height: v.H, channels: 4 } }).flatten({ background: '#fbfcfe' }).png().toBuffer();
await sharp({ create: { width: v.W * 2 + 8, height: v.H, channels: 3, background: '#888' } }).composite([{ input: await png(q), left: 0, top: 0 }, { input: await png(p), left: v.W + 8, top: 0 }]).png().toFile(to);
