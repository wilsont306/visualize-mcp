// The number answers in those 131 lessons: how many would be typed with a space in it, a comma or a fraction.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { readNumber } from './new/src/page/answers.js';
const S = '/tmp/claude-0/s/187930985799/scratchpad';
const files = [];
const walk = (d, depth = 0) => { if (depth > 5) return; for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) { if (!/node_modules|\.git$|^wt$|^server$|^tmp|site-/.test(f.name)) walk(p, depth + 1); } else if (/\.json$/.test(f.name)) files.push(p); } };
walk(S);
const seen = new Set(); const answers = new Map();
for (const p of files) {
  let j; try { if (statSync(p).size > 3e6) continue; j = JSON.parse(readFileSync(p, 'utf8')); } catch { continue; }
  const l = [j, j?.lesson, j?.arguments?.lesson, j?.input?.lesson].find((x) => Array.isArray(x?.blocks) && x.goal);
  if (!l) continue; const key = JSON.stringify(l); if (seen.has(key)) continue; seen.add(key);
  for (const b of l.blocks) for (const q of b.problems ?? []) for (const x of [q, q.again]) if (typeof x?.answer === 'number' && !x.options && x.accept === undefined) answers.set(`${x.answer}|${x.q}`, x);
}
const list = [...answers.values()];
const said = (n) => { const [a, b] = String(Math.abs(n)).split('.'); return { spaced: (n < 0 ? '-' : '') + a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? `,${b}` : ''), comma: String(n).replace('.', ',') }; };
const bad = { spaced: [], comma: [] };
for (const x of list) { const w = said(x.answer); for (const k of ['spaced', 'comma']) if (Math.abs(readNumber(w[k]) - x.answer) > (x.tolerance ?? 0) + 1e-9) bad[k].push([w[k], x.answer, x.q.slice(0, 90)]); }
console.log(`${list.length} different number problems in ${seen.size} lessons`);
console.log('marked wrong when typed as in French, Swedish or Russian (1 000 and 0,5):', bad.spaced.length); bad.spaced.slice(0, 12).forEach((x) => console.log('  ', x.join('  |  ')));
console.log('marked wrong when only the point is a comma:', bad.comma.length); bad.comma.slice(0, 12).forEach((x) => console.log('  ', x.join('  |  ')));
