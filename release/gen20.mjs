// Teaches a folder of examples with one installed server and keeps what a chat would get: pages, tools, results.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { stdio, hello, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const [, , label, inst, exdir] = process.argv;
mkdirSync(`${W}/out/gen-${label}/tmp`, { recursive: true });
const c = stdio((process.env.NODE_BIN ?? process.execPath), [`${W}/${inst}/node_modules/visualize-mcp/src/server.js`], { cwd: W, env: { PATH: process.env.PATH, HOME: `${W}/out/gen-${label}`, TMPDIR: `${W}/out/gen-${label}/tmp` } });
await hello(c);
const tools = (await c.request('tools/list', {})).result.tools;
const pages = {};
for (const n of ['teach', 'practice']) {
  const uri = tools.find((t) => t.name === n)._meta.ui.resourceUri;
  const p = (await c.request('resources/read', { uri })).result.contents[0];
  writeFileSync(`${W}/res/${label}-page-${n}.html`, p.text);
  pages[n] = { uri, ui: p._meta.ui, file: `${label}-page-${n}.html` };
}
writeFileSync(`${W}/res/${label}-pages.json`, JSON.stringify(pages, null, 1));
writeFileSync(`${W}/res/${label}-tools.json`, JSON.stringify(tools, null, 1));
for (const f of readdirSync(exdir).filter((f) => f.endsWith('.json'))) {
  const ex = JSON.parse(readFileSync(`${exdir}/${f}`, 'utf8'));
  const saved = await tool(c, 'save_research', ex.research);
  if (saved.isError) { console.log(label, f, 'REFUSED research\n', saved.text); continue; }
  const args = { research: saved.structuredContent.research, lesson: ex.lesson };
  const result = await tool(c, 'teach', args);
  if (result.isError || result.error) { console.log(label, f, 'REFUSED lesson\n', result.text ?? JSON.stringify(result.error)); continue; }
  const { text, ...clean } = result;
  writeFileSync(`${W}/res/${label}-${f}`, JSON.stringify({ args, result: clean }));
  console.log(label, f, 'ok', JSON.stringify(clean).length, 'characters');
  const prac = ex.lesson.blocks.find((b) => b.type === 'practice');
  if (prac) {
    const pa = { research: args.research, problems: prac.problems.map(({ diagram, highlight, hide, image, ...p }) => (p.again ? { ...p, again: (({ diagram, highlight, hide, image, ...a }) => a)(p.again) } : p)), sources: prac.sources };
    const pr = await tool(c, 'practice', pa);
    if (pr.isError || pr.error) console.log(label, f, 'practice refused\n', pr.text ?? JSON.stringify(pr.error)); else { const { text: _t, ...cl } = pr; writeFileSync(`${W}/res/${label}-practice-${f}`, JSON.stringify({ args: pa, result: cl })); }
  }
}
await c.close();
