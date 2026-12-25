// node thumbs.mjs <out.png> <file> ... : the author's small pictures, one under the other
import { readFileSync } from 'node:fs'; import { model } from '../src/scene/model.js'; import { png, thumb } from '../src/scene/thumb.js'; import { sharp } from './see.mjs';
const [to, ...files] = process.argv.slice(2), got = [];
for (const f of files) { const s = JSON.parse(readFileSync(f)), t = process.cpuUsage().user, r = thumb(model(s)), p = await png(r); got.push({ ...r, p }); console.log(f.split('/').at(-1), `${((process.cpuUsage().user - t) / 1000).toFixed(0)} ms`, `${r.W}x${r.H}`, `${(p.length / 1024).toFixed(1)} kB`); }
await sharp({ create: { width: Math.max(...got.map((g) => g.W)), height: got.reduce((a, g) => a + g.H + 8, 0), channels: 3, background: '#888' } }).composite(got.map((g, i) => ({ input: Buffer.from(g.p), left: 0, top: got.slice(0, i).reduce((a, q) => a + q.H + 8, 0) }))).png().toFile(to);
