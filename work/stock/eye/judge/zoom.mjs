// node zoom.mjs <out.png> <width> <stage> <0 3D|1 page> <light|dark> <x0> <y0> <x1> <y1> [k] : a piece of the picture (in css pixels of that width), drawn k times as fine
import { readFileSync } from 'node:fs';
import { see, sharp } from '/home/user/work/kit/tools/see.mjs';
import { mended } from '/home/user/work/kit/src/scene/author.js';
const [out, W, stage, x, theme, x0, y0, x1, y1, k = '6'] = process.argv.slice(2), F = process.env.PIC ?? '/home/user/work/stock/eye/picture.json';
const { scene } = mended(JSON.parse(readFileSync(F)), { stock: true });
const r = await see(scene, { W: +W, stage: +stage, x: +x, theme, k: +k, guess: process.env.GUESS === '1' });
await sharp(r.png).extract({ left: Math.round(+x0 * k), top: Math.round(+y0 * k), width: Math.round((+x1 - +x0) * k), height: Math.round((+y1 - +y0) * k) }).png().toFile(out);
console.log(out, r.W / k, r.H / k);
