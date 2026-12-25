// node images.mjs <log json> <outdir>: writes out the pictures a reply held, and prints which text goes with which
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { join } from 'node:path';
const [f, out] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const { result } = JSON.parse(readFileSync(f, 'utf8'));
let i = 0, total = 0; for (const c of result.content) { if (c.type === 'image') { const b = Buffer.from(c.data, 'base64'); total += c.data.length; const n = join(out, `p${++i}.${c.mimeType.split('/')[1]}`); writeFileSync(n, b); console.log('  ->', n, b.length, 'bytes', c.mimeType); } else console.log(c.text.slice(0, 220)); }
console.log('letters of base64 in all', total);
