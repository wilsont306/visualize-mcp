// A lesson whose texts hold script tags and comment marks, in the page the package writes to a file.
import { server } from './lib.mjs';
import { buildLesson } from './new/src/page.js';
const s = await server('new');
const nasty = ['</script><script>alert(1)</script>', '<!--<script>', ']]>', '\u2028x\u2029', '<img src=x onerror=alert(1)>', '${1}`$&$1$$', "'\"\\"];
const id = (await s.call('save_research', { topic: nasty[0], kind: 'concept', summary: nasty.join(' '), sources: [1, 2, 3].map((i) => ({ id: i, title: nasty[i % 7], url: `https://www.site${i}.org/x?a=</script>`, type: 'article', note: nasty.join(' ') })), facts: [1, 2, 3].map((i) => ({ text: nasty.join(' ') + i, sources: [i] })), misconceptions: [{ text: nasty[4], sources: [1] }] })).data.research;
const r = await s.call('teach', { research: id, lesson: { topic: nasty[0], goal: 'Say ' + nasty.join(' '), blocks: nasty.map((t, i) => ({ type: 'note', id: `n${i}`, title: t.slice(0, 100), text: t + ' .', sources: [1] })) } });
console.log(r.refused ? r.text : 'taken');
const base = await buildLesson(null).catch(() => ''); const html = await buildLesson(r.data);
const count = (h, x) => h.split(x).length - 1;
for (const x of ['</script', '<script', '<!--', 'alert(1)', '\u2028', '<img src=x']) console.log(JSON.stringify(x), 'in the page without a lesson', count(base, x), '/ with it', count(html, x));
const m = html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/) ?? html.match(/<script[^>]*id="[^"]*(?:data|lesson)[^"]*"[^>]*>([\s\S]*?)<\/script>/);
if (m) { const d = JSON.parse(m[1]); console.log('read back the same:', JSON.stringify(d.lesson ?? d) === JSON.stringify(r.data.lesson ?? r.data) || JSON.stringify(d).length); }
process.exit(0);
