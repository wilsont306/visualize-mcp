import { readFile, readdir } from 'node:fs/promises';
const W = '/home/user/work';
const files = [];
for (const d of await readdir(`${W}/lessons`)) { try { files.push([d, JSON.parse(await readFile(`${W}/lessons/${d}/lesson.json`, 'utf8'))]); } catch {} }
for (const f of await readdir(`${W}/wt/small/docs/examples`)) if (f.endsWith('.json')) { const j = JSON.parse(await readFile(`${W}/wt/small/docs/examples/${f}`, 'utf8')); files.push([`ex:${f.replace('.json', '')}`, j.lesson ?? j]); }
const words = (t) => (String(t).match(/\S+/g) ?? []).length;
const all = (v) => (typeof v === 'string' ? words(v) : Array.isArray(v) ? v.reduce((n, x) => n + all(x), 0) : v && typeof v === 'object' ? Object.values(v).reduce((n, x) => n + all(x), 0) : 0);
for (const [name, l0] of files) {
  const l = l0.lesson ?? l0;
  console.log(`\n== ${name}: ${l.blocks.length} blocks, ${all(l)} words in all, level ${l.level}, goal ${words(l.goal ?? '')}w`);
  for (const b of l.blocks) console.log(`   ${b.type.padEnd(10)} ${all(b).toString().padStart(5)}w  ${b.items ? `${b.items.length} items` : ''}${b.questions ? `${b.questions.map((q) => q.kind).join(',')}` : ''}${b.problems ? `${b.problems.map((q) => q.kind).join(',')}` : ''}${b.cards ? `${b.cards.length} cards` : ''}${b.keyframes ? `${b.keyframes.at(-1).t}s` : ''}${b.task ? `${b.task} ${b.code.split('\n').length}l` : ''}${b.shapes ? `${b.shapes.length} shapes ${b.labels?.length ?? 0} labels` : ''}${b.stages ? `${b.stages.length} stages` : ''}${b.rows ? `${b.rows.length}x${b.columns.length}` : ''}${b.algorithm ? `${b.algorithm} [${b.input ?? ''}]` : ''}${b.tries ? ` tries ${b.tries.count}` : ''}`);
}
