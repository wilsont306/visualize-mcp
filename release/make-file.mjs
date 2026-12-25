import { readFileSync, mkdirSync } from 'node:fs';
import { stdio, hello, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release'; mkdirSync(`${W}/out/file`, { recursive: true });
const ex = JSON.parse(readFileSync(`${W}/ex/new/quicksort.json`, 'utf8'));
const c = stdio(`${W}/inst/node_modules/visualize-mcp/src/server.js`, [], { env: { ...process.env, TMPDIR: `${W}/out/file`, LEARN_DATA_DIR: `${W}/out/file/data` } }); await hello(c);
const s = await tool(c, 'save_research', ex.research), t = await tool(c, 'teach', { research: s.structuredContent.research, lesson: ex.lesson });
console.log(t.text.match(/File: (.*)/)[1]); await c.close(); process.exit(0);
