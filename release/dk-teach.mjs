import { readFileSync } from 'node:fs';
import { hello, http, tool } from './rpc.mjs';
const ex = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/release/ex/new/quicksort.json', 'utf8'));
const c = http('http://127.0.0.1:3921/mcp'); await hello(c);
const tools = (await c.request('tools/list', {})).result.tools;
const s = await tool(c, 'save_research', ex.research);
const t = await tool(c, 'teach', { research: s.structuredContent.research, lesson: ex.lesson });
const page = (await c.request('resources/read', { uri: tools.find((x) => x.name === 'teach')._meta.ui.resourceUri })).result.contents[0];
console.log('tools', tools.map((x) => x.name).join(', '), '| teach', t.isError ? 'refused' : 'ok', '| File: line', /File:/.test(t.content[0].text), '| page', page.uri, page.text.length);
