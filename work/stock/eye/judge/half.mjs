// node half.mjs <out> <columns> <scale> <files...> : each picture smaller, side by side
import { sharp } from '/home/user/work/kit/tools/see.mjs';
const [out, c, s, ...f] = process.argv.slice(2);
const a = await Promise.all(f.map(async (x) => { const m = await sharp(x).metadata(); return sharp(x).resize(Math.round(m.width * +s)).png().toBuffer({ resolveWithObject: true }); }));
const w = Math.max(...a.map((x) => x.info.width)) + 8, rows = []; for (let i = 0; i < a.length; i += +c) rows.push(Math.max(...a.slice(i, i + +c).map((x) => x.info.height)) + 8);
const top = rows.map((_, i) => rows.slice(0, i).reduce((p, q) => p + q, 0));
await sharp({ create: { width: w * Math.min(+c, a.length) - 8, height: rows.reduce((p, q) => p + q, 0) - 8, channels: 3, background: '#d03' } }).composite(a.map((x, i) => ({ input: x.data, left: (i % +c) * w, top: top[Math.floor(i / +c)] }))).png().toFile(out);
console.log(out);
