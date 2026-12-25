import { readFileSync, writeFileSync } from 'node:fs';
import { stdio, hello, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const ex = JSON.parse(readFileSync(`${W}/ex/new/quicksort.json`, 'utf8'));
const c = stdio(`${W}/inst/node_modules/visualize-mcp/src/server.js`, [], { env: { ...process.env, TMPDIR: `${W}/out/file`, LEARN_DATA_DIR: `${W}/out/file/data` } }); await hello(c);
const s = await tool(c, 'save_research', ex.research);
const args = { research: s.structuredContent.research, sources: [1], problems: [{ kind: 'number', q: 'You toss a fair coin once. What is the chance that it lands on heads?', answer: 0.5, solution: ['One side of two is heads: 1 / 2 = 0.5.'] }] };
const r = await tool(c, 'practice', args); console.log(r.isError ? r.text : 'ok'); delete r.text;
writeFileSync(`${W}/res/x-fraction.json`, JSON.stringify({ args, result: r })); await c.close(); process.exit(0);
