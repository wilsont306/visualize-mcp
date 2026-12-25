// Which files under src/ are reached from which entry (static and dynamic imports).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
const root = process.argv[2];
const all = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else all.push(p); } };
walk(join(root, 'src'));
const reach = (entries) => {
  const seen = new Set(); const ext = new Set();
  const go = (f) => {
    if (seen.has(f)) return; seen.add(f);
    if (!f.endsWith('.js')) return;
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]|import\.meta\.resolve\(\s*['"]([^'"]+)['"]/gm)) {
      const t = m[1] ?? m[2] ?? m[3] ?? m[4];
      if (t.startsWith('.')) { const p = resolve(dirname(f), t); if (existsSync(p)) go(p); else console.log('MISSING', f, t); }
      else ext.add(`${t}  <- ${relative(root, f)}`);
    }
  };
  entries.forEach((e) => go(join(root, e)));
  return { seen, ext };
};
const server = reach(['src/server.js', 'src/http.js']);
const page = reach(['src/page/lesson.js']);
const worker = existsSync(join(root, 'worker/index.js')) ? reach(['worker/index.js']) : null;
const pr = (n, s) => console.log(n, [...s].map((f) => relative(root, f)).sort().join('\n   '));
console.log('external (server)\n   ' + [...server.ext].join('\n   '));
console.log('external (page)\n   ' + [...page.ext].join('\n   '));
if (worker) console.log('external (worker)\n   ' + [...worker.ext].join('\n   '));
const used = new Set([...server.seen, ...page.seen, ...(worker?.seen ?? [])]);
console.log('NOT REACHED from server.js, http.js, lesson.js' + (worker ? ', worker' : '') + ':\n   ' + all.filter((f) => !used.has(f)).map((f) => relative(root, f)).join('\n   '));
console.log('page only:\n   ' + all.filter((f) => page.seen.has(f) && !server.seen.has(f)).map((f) => relative(root, f)).join('\n   '));
