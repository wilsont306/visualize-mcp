import { readFileSync, readdirSync } from 'node:fs';
const srv = process.argv[2] ?? 'head';
const rows = readFileSync(`logs/${srv}-calls.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const files = readdirSync(`logs/${srv}`).filter((f) => /^\d{3}-/.test(f));
const by = {};
for (const r of rows) { const b = (by[r.tag || '-'] ??= { calls: 0, refused: 0, wrote: 0, read: 0, img: 0, teach: 0, names: [] }); b.calls++; b.refused += r.isError; b.wrote += r.wrote; b.read += r.read; b.names.push(r.name + (r.isError ? '(refused)' : '')); if (r.name === 'teach') b.teach++;
  const f = files.find((x) => x.startsWith(String(r.n).padStart(3, '0'))); if (f) { const { result } = JSON.parse(readFileSync(`logs/${srv}/${f}`, 'utf8')); b.img += (result.content ?? []).filter((c) => c.type === 'image').length; } }
for (const [k, b] of Object.entries(by)) console.log(k, `calls ${b.calls}, refused ${b.refused}, rounds of teach ${b.teach}, letters written ${b.wrote}, letters read ${b.read}, pictures read ${b.img}\n   ${b.names.join(', ')}`);
