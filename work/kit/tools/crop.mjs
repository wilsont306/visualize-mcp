// node crop.mjs <file> <out> <stage> <theme> <x y w h in px at 717> : a piece of the 3D picture, four times as large
import { readFileSync } from 'node:fs'; import { draw } from '../src/scene/draw.js'; import { LOOKS } from '../src/scene/look.js'; import { model } from '../src/scene/model.js'; import { layout } from '../src/scene/names.js'; import { scaled } from '../src/scene/view.js'; import { measure, sharp } from './see.mjs';
const [f, to, n, theme, x, y, w, h] = process.argv.slice(2), m = model(JSON.parse(readFileSync(f))), l = layout(m, 717, measure), v = scaled(l.v, 2), p = draw(m.at(+n), v, { lit: +n > 0, look: LOOKS[theme] });
const flat = await sharp(Buffer.from(p.rgba.buffer), { raw: { width: v.W, height: v.H, channels: 4 } }).flatten({ background: LOOKS[theme].paper }).png().toBuffer();
await sharp(flat).extract({ left: x * 2, top: y * 2, width: w * 2, height: h * 2 }).resize({ width: w * 8, kernel: 'nearest' }).png().toFile(to);
