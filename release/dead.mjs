// Names nobody uses: exports of src no other file of the tree names, functions and constants of a module named only where they are made,
// ids and classes the page's style sheet names that no markup and no script has.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const root = process.argv[2];
const walk = (d) => readdirSync(join(root, d)).flatMap((f) => { const p = join(d, f); return statSync(join(root, p)).isDirectory() ? walk(p) : [p]; });
const src = walk('src').filter((f) => f.endsWith('.js'));
const rest = [...walk('worker').filter((f) => f.endsWith('index.js')), ...walk('scripts'), ...walk('test'), ...walk('page-tests')].filter((f) => f.endsWith('.js'));
const strip = (s) => s.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/ .*$/gm, '$1');
const text = new Map([...src, ...rest].map((f) => [f, strip(readFileSync(join(root, f), 'utf8'))]));
const count = (s, name) => s.split(new RegExp(`(?<![\\w$])${name.replace('$', '\\$')}(?![\\w$])`)).length - 1;
console.log('--- exports that no other file of src names (T: a test does, W: the worker or a script does)');
for (const f of src) {
  const s = text.get(f);
  const names = [...s.matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([\w$]+)/gm)].map((m) => m[1]);
  for (const m of s.matchAll(/^export \{([^}]+)\}/gm)) names.push(...m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).at(-1)).filter(Boolean));
  for (const n of names) {
    const by = [...text].filter(([g, t]) => g !== f && count(t, n)).map(([g]) => g);
    if (!by.some((g) => g.startsWith('src'))) console.log(`${f}: ${n}${by.some((g) => /^(worker|scripts)/.test(g)) ? ' W' : by.length ? ' T' : ' NOBODY'}; in its own file ${count(s, n) - 1} more times`);
  }
}
console.log('--- named only where they are made');
for (const f of src) {
  const s = text.get(f);
  const seen = new Set();
  for (const m of s.matchAll(/(?:^|[\s;({])(?:async )?(?:function\*?|const|let|var|class) ([\w$]+)/gm)) { const n = m[1]; if (seen.has(n)) continue; seen.add(n); if (count(s, n) === 1 && !new RegExp(`^export .*\\b${n}\\b`, 'm').test(s)) console.log(`${f}: ${n}`); }
}
console.log('--- imports not used');
for (const f of src) for (const m of text.get(f).matchAll(/^import (?:([\w$]+)|\{([^}]+)\}|\* as ([\w$]+))[^;]*;/gm)) for (const n of (m[1] ?? m[3] ?? m[2]).split(',').map((x) => x.trim().split(/\s+as\s+/).at(-1)).filter(Boolean)) if (count(text.get(f), n) < 2) console.log(`${f}: ${n}`);
const html = readFileSync(join(root, 'src/page/lesson.html'), 'utf8');
const css = [...html.matchAll(/<style[^>]*>([^]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[^]*?\*\//g, '');
const markup = html.replace(/<style[^>]*>[^]*?<\/style>/g, '');
const page = src.filter((f) => f.startsWith('src/page') || f.startsWith('src/scene')).map((f) => text.get(f)).join('\n') + markup;
const sel = new Set([...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => [...m[1].matchAll(/[.#]-?[A-Za-z_][\w-]*/g)].map((x) => x[0])));
console.log('--- classes and ids of the style sheet that neither markup nor script names');
for (const s of sel) if (!count(page, s.slice(1))) console.log(s);
const vars = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
console.log('--- custom properties set and never read'); console.log([...vars].filter((v) => !new RegExp(`var\\(\\s*${v}(?![\\w-])`).test(css + page) && !page.includes(v)).join(' '));
console.log('--- custom properties read and never set'); console.log([...new Set([...(css + page).matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))].filter((v) => !vars.has(v) && !page.includes(`'${v}'`) && !page.includes(`${v}:`)).join(' '));
