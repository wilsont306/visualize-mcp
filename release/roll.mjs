// Two servers, 0.5.0 and the new one, over HTTP on one research folder: what each makes of the other's research.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { http, hello, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const dir = `${W}/out/roll-data`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
process.env.LEARN_DATA_DIR = dir;
const start = async (inst) => (await import(`${W}/${inst}/node_modules/visualize-mcp/src/http.js`)).startHttp({ port: 0 });
const oldS = await start('inst-old'), newS = await start('inst');
const O = http(oldS.url), N = http(newS.url);
console.log('old', JSON.stringify((await hello(O)).result?.serverInfo), 'new', JSON.stringify((await hello(N)).result?.serverInfo));
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const cases = [['old', O, N, 'new', 'ex/old'], ['new', N, O, 'old', 'ex/new']];
for (const [from, A, B, to, dirx] of cases) for (const f of readdirSync(`${W}/${dirx}`)) {
  const ex = read(`${W}/${dirx}/${f}`);
  const s = await tool(A, 'save_research', ex.research);
  const id = s.structuredContent?.research;
  const show = (what, r) => console.log(`  ${what}:`, r.error ? `ERROR ${JSON.stringify(r.error).slice(0, 900)}` : r.isError ? `REFUSED ${r.text.slice(0, 900)}` : 'ok');
  console.log(`research kept by ${from} (${f}), ${id}, used by ${to}:`);
  const t = await tool(B, 'teach', { research: id, lesson: ex.lesson });
  show(`teach the ${from} lesson on ${to}`, t);
  if (!t.isError && !t.error) { const { text, ...r } = t; writeFileSync(`${W}/res/x-${to}server-${from}research-${f}`, JSON.stringify({ args: { research: id, lesson: ex.lesson }, result: r })); }
  const prac = { q: 'What is 2 + 3?', kind: 'number', answer: 5, solution: ['2 + 3 = 5'] };
  const p = await tool(B, 'practice', { research: id, problems: [prac], sources: [1] });
  show(`practice on ${to}`, p);
  if (!p.isError && !p.error) { const { text, ...r } = p; writeFileSync(`${W}/res/x-${to}server-${from}research-practice-${f}`, JSON.stringify({ args: { research: id, problems: [prac], sources: [1] }, result: r })); }
}
await oldS.close(); await newS.close();
