// The letters a chat pays for at the start: tools/list, the server's instructions, the prompts
import { readFileSync } from 'node:fs';
const load = (v, f) => { try { return readFileSync(`logs/${v}/${f}`, 'utf8'); } catch { return ''; } };
const T = {}; for (const v of ['main', 'head']) T[v] = Object.fromEntries(JSON.parse(load(v, 'tools.json')).tools.map((t) => [t.name, t]));
const n = (x) => (x === undefined ? 0 : JSON.stringify(x).length);
const pad = (s, k) => String(s).padStart(k); const row = (a, m, h) => console.log(a.padEnd(38), pad(m, 7), pad(h, 7), pad(h - m >= 0 ? '+' + (h - m) : h - m, 8), pad(m ? Math.round((h / m - 1) * 100) + '%' : 'new', 6));
console.log(' '.repeat(38), ' 0.5.0', '    new', '     more');
let sm = 0, sh = 0, mm = 0, mh = 0;
for (const name of new Set([...Object.keys(T.main), ...Object.keys(T.head)])) { const m = T.main[name], h = T.head[name];
  // what a model is given of a tool: its name, description and input schema
  const g = (t) => (t ? t.name.length + t.description.length + n(t.inputSchema) : 0);
  row(name + ' description', m?.description.length ?? 0, h?.description.length ?? 0); row(name + ' input schema', n(m?.inputSchema), n(h?.inputSchema)); mm += g(m); mh += g(h); sm += n(m); sh += n(h); }
row('ALL TOOLS (name, description, schema)', mm, mh); row('tools/list as sent (JSON)', sm, sh);
const im = load('main', 'instructions.txt').length, ih = load('head', 'instructions.txt').length; row('server instructions', im, ih);
row('TOOLS + INSTRUCTIONS', mm + im, mh + ih); row('prompts/list', n(JSON.parse(load('main', 'prompts.json'))), n(JSON.parse(load('head', 'prompts.json'))));
