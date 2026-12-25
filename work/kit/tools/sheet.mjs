// node sheet.mjs <out.png> <columns> <width> <stage|last> <line|rest> <light|dark> <file.json> ... : several pictures on one sheet
import { readFileSync } from 'node:fs';
import { see, sharp } from './see.mjs';
const [to, cols, W, stage, x, theme, ...files] = process.argv.slice(2), got = [];
for (const f of files) {
  const raw = JSON.parse(readFileSync(f)), n = raw.stages?.length ?? 0;
  try { got.push(await see(raw, { W: +W, stage: stage === 'last' ? n : Math.min(n, +stage), x: x === 'rest' || x === 'guess' ? null : +x, guess: x === 'guess', theme, k: 2 })); } catch (e) { console.log(f, e.stack.split('\n').slice(0, 3).join(' | ')); continue; }
  const r = got.at(-1);
  console.log(f.split('/').at(-1).padEnd(20), `places ${r.ms.places.toFixed(0)}, 3D ${r.ms.solid.toFixed(0)}, page ${r.ms.page.toFixed(0)} ms`, r.l.small ? 'letters' : 'names', r.l.faults ? `faults ${r.l.faults}` : '', r.l.cramped.size ? `words too small: ${[...r.l.cramped]}` : '');
}
const C = +cols, w = got[0].W + 12, rows = []; for (let i = 0; i < got.length; i += C) rows.push(got.slice(i, i + C));
const high = rows.map((r) => Math.max(...r.map((g) => g.H)) + 12), put = []; let top = 0;
rows.forEach((r, i) => { r.forEach((g, j) => put.push({ input: g.png, left: j * w, top })); top += high[i]; });
const png = await sharp({ create: { width: w * C, height: top, channels: 3, background: '#888' } }).composite(put).png().toBuffer();
await sharp(png).resize({ width: Math.min(w * C, 2000) }).png().toFile(to);
