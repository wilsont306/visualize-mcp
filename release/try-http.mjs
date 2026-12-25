// The hosted server on Node: the routes, a lesson over HTTP, a call that is too large, a stop.
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { http, hello, tool } from './rpc.mjs';
const [, , bin, server, ...rest] = process.argv;
const child = spawn(bin, [server, ...rest], { env: { PATH: process.env.PATH, HOME: '/nonexistent', PORT: '3917' }, stdio: ['ignore', 'pipe', 'pipe'] });
let err = ''; child.stderr.on('data', (d) => (err += d));
await new Promise((r, no) => { child.stderr.on('data', () => /serving/.test(err) && r()); child.on('exit', (c) => no(new Error(`ended ${c}: ${err}`))); });
console.log('stderr:', err.trim());
const base = 'http://127.0.0.1:3917';
for (const p of ['/', '/health', '/nothing']) { const r = await fetch(base + p); console.log(p, r.status, r.headers.get('content-type'), (await r.text()).length, 'characters'); }
const c = http(`${base}/mcp`);
console.log('initialize', JSON.stringify((await hello(c)).result?.serverInfo));
const ex = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/release/ex/new/balisong-y2k.json'));
const s = await tool(c, 'save_research', ex.research); console.log('save', s.structuredContent?.research ?? s.text ?? JSON.stringify(s.error));
const t = await tool(c, 'teach', { research: s.structuredContent.research, lesson: ex.lesson }); console.log('teach', t.isError ? t.text : t.text?.split('\n')[0] ?? JSON.stringify(t.error));
const big = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'teach', arguments: { research: 'r-00000000', lesson: { topic: 'x'.repeat(2.2e6) } } } }) });
console.log('2.2 MB call', big.status, (await big.text()).slice(0, 200));
child.kill(); await new Promise((r) => child.on('exit', r));
