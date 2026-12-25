// Every different lesson that lies on this machine as JSON (most written by a model, for this version or an earlier one),
// through teach of the new version, on a research brief that has the sources, videos and kind each may need.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { server } from './lib.mjs';
const S = '/tmp/claude-0/s/187930985799/scratchpad';
const files = [];
const walk = (d, depth = 0) => { if (depth > 5) return; for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) { if (!/node_modules|\.git$|^wt$|^server$|^tmp|site-/.test(f.name)) walk(p, depth + 1); } else if (/\.json$/.test(f.name)) files.push(p); } };
walk(S);
const seen = new Set(); const lessons = [];
for (const p of files) {
  let j; try { if (statSync(p).size > 3e6) continue; j = JSON.parse(readFileSync(p, 'utf8')); } catch { continue; }
  const l = [j, j?.lesson, j?.arguments?.lesson, j?.input?.lesson].find((x) => Array.isArray(x?.blocks) && x.goal);
  if (!l) continue; const key = JSON.stringify(l); if (seen.has(key)) continue; seen.add(key); lessons.push([p.slice(S.length + 1), l]);
}
const s = await server('new');
const base = { kind: 'skill', summary: 'x', safety: [{ text: 'Take care.', sources: [1] }], facts: [1, 2, 3].map((i) => ({ text: `Fact ${i}.`, sources: [i] })), misconceptions: [{ text: 'A wrong idea.', sources: [1] }], sources: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, title: `Page ${i + 1}`, url: i ? `https://www.site${i + 1}.org/x` : 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', type: i ? 'article' : 'video', note: 'Says it.' })) };
const refsOf = (l) => { const ids = new Set(); JSON.stringify(l, (k, v) => { if (k === 'references' && Array.isArray(v)) v.forEach((x) => typeof x === 'string' && ids.add(x)); return v; }); return [...ids].map((id) => ({ id, source: 1, start: 0, end: 20, what: 'The move at full speed.' })); };
const briefs = new Map();
async function briefFor(l) { const references = refsOf(l); const key = JSON.stringify(references); if (!briefs.has(key)) { const r = await s.call('save_research', { ...base, topic: 'Anything', references: references.length ? references : [{ id: 'pro', source: 1, start: 0, end: 20, what: 'The move at full speed.' }] }); if (r.refused) { console.log(r.text.slice(0, 500)); process.exit(1); } briefs.set(key, r.data.research); } return briefs.get(key); }
const why = new Map(); let taken = 0; const refused = [];
for (const [p, l] of lessons) {
  const r = await s.call('teach', { research: await briefFor(l), lesson: l });
  if (!r.refused) { taken++; continue; }
  refused.push([p, r.text]);
  for (const line of r.text.split('\n').filter((x) => x.startsWith('- '))) { const k = line.replace(/\[\d+\]/g, '[]').replace(/"[^"]*"/g, '"…"').replace(/\d+/g, 'N').slice(0, 150); why.set(k, [...(why.get(k) ?? []), p]); }
  if (r.text.startsWith('Input')) { const k = r.text.replace(/\.\d+/g, '.N').replace(/"[^"]*"/g, '"…"').slice(60, 230); why.set(k, [...(why.get(k) ?? []), p]); }
}
console.log(lessons.length, 'lessons;', taken, 'taken,', refused.length, 'refused');
for (const [k, l] of [...why].sort((a, b) => b[1].length - a[1].length).slice(0, 60)) console.log(`${String(l.length).padStart(4)} × ${k}   (${l[0]})`);
writeFileSync(`${S}/whole/server/t29-refused.txt`, refused.map(([p, t]) => `#### ${p}\n${t}`).join('\n\n'));
// Accepted answers no keyboard has, with no plain way to write them beside.
let typed = 0; const odd = [];
for (const [p, l] of lessons) for (const b of l.blocks) for (const q of b.problems ?? []) for (const x of [q, q.again]) if (Array.isArray(x?.accept)) { typed++; if (x.accept.every((a) => /[^\x20-\x7e]/.test(a))) odd.push(`${p} ${b.id}: ${JSON.stringify(x.accept)}`); }
console.log(`\n${typed} typed answers; with no plain spelling: ${odd.length}`); odd.slice(0, 10).forEach((x) => console.log('  ', x));
// Typed answers beside a drawing.
const lettered = []; for (const [p, l] of lessons) for (const b of l.blocks) for (const q of [...(b.problems ?? []), ...(b.questions ?? [])]) if (q.diagram && (q.accept || typeof q.answer === 'number' && !q.options)) lettered.push(`${p} ${b.id}: ${q.q.slice(0, 90)} ${JSON.stringify(q.accept ?? q.answer).slice(0, 60)} hide ${JSON.stringify(q.hide ?? [])}`);
console.log(`\n${lettered.length} typed problems beside a drawing`); lettered.slice(0, 12).forEach((x) => console.log('  ', x));
process.exit(0);
