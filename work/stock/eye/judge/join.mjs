// node join.mjs <out.png> <columns> <files...>
import { sharp } from '/home/user/work/kit/tools/see.mjs';
const [out, c, ...f] = process.argv.slice(2), a = await Promise.all(f.map((x) => sharp(x).png().toBuffer({ resolveWithObject: true }))), w = Math.max(...a.map((x) => x.info.width)) + 10, h = Math.max(...a.map((x) => x.info.height)) + 10;
await sharp({ create: { width: w * Math.min(+c, a.length) - 10, height: h * Math.ceil(a.length / +c) - 10, channels: 3, background: '#d03' } }).composite(a.map((x, i) => ({ input: x.data, left: (i % +c) * w, top: Math.floor(i / +c) * h }))).png().toFile(out);
console.log(out);
