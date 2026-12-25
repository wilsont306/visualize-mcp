// How often lessons that a model wrote hold LaTeX or Markdown, which the page shows as it is written.
import { readdirSync, readFileSync, statSync } from 'node:fs';
const S = '/tmp/claude-0/s/187930985799/scratchpad';
const files = [];
const walk = (d, depth = 0) => { if (depth > 5) return; for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) { if (!/node_modules|\.git$|^wt$|^server$|^tmp|site-/.test(f.name)) walk(p, depth + 1); } else if (/\.json$/.test(f.name)) files.push(p); } };
walk(S);
const LATEX = /\$[^$\s][^$]*[\\^_{][^$]*\$|\\\(|\\\[|\\frac|\\times|\\sqrt|\\cdot|\\text\{/;
const MD = /\*\*[^*\s][^*]*\*\*|(?:^|\s)__[^_\s][^_]*__|^#{1,3} /m;
let lessons = 0, latex = [], md = [];
const seen = new Set();
for (const p of files) {
  let j; try { if (statSync(p).size > 3e6) continue; j = JSON.parse(readFileSync(p, 'utf8')); } catch { continue; }
  const l = [j, j?.lesson, j?.arguments?.lesson, j?.input?.lesson].find((x) => Array.isArray(x?.blocks) && x.goal);
  if (!l) continue;
  const key = JSON.stringify(l); if (seen.has(key)) continue; seen.add(key); lessons++;
  const texts = []; const go = (v, k) => { if (typeof v === 'string') { if (!['code', 'solution', 'before', 'output'].includes(k) || k === 'solution') texts.push(v); } else if (v && typeof v === 'object') for (const [a, b] of Object.entries(v)) go(b, Array.isArray(v) ? k : a); }; go(l);
  const a = texts.find((t) => LATEX.test(t.replace(/`[^`]*`/g, ''))), b = texts.find((t) => MD.test(t.replace(/`[^`]*`/g, '')));
  if (a) latex.push([p.slice(S.length + 1), a.slice(0, 120)]); if (b) md.push([p.slice(S.length + 1), b.slice(0, 120)]);
}
console.log(files.length, 'JSON files,', lessons, 'different lessons;', latex.length, 'hold LaTeX,', md.length, 'hold Markdown');
for (const x of [...latex.slice(0, 12), ...md.slice(0, 12)]) console.log(' ', x.join(': '));
