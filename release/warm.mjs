// Processor time of one warm teach through the whole bundled Worker: the time of 200 calls, over 200.
import { readFileSync, readdirSync } from 'node:fs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const [, , ver] = process.argv;
const kvData = new Map();
const kv = { put: async (k, v) => void kvData.set(k, v), get: async (k, t) => { const v = kvData.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; } };
const worker = (await import(`${W}/out/worker-${ver}/index.mjs`)).default;
let id = 0;
const rpc = async (method, params) => {
  const req = new Request('https://x.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  const text = await (await worker.fetch(req, { LEARN_KV: kv, LEARN_KEEP_DAYS: '30' })).text();
  const line = text.split('\n').find((l) => l.startsWith('data:') && l.includes('"id"'));
  return line ? JSON.parse(line.slice(5)) : JSON.parse(text);
};
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
for (const f of readdirSync(`${W}/ex/${ver}`).filter((x) => x.endsWith('.json'))) {
  const ex = JSON.parse(readFileSync(`${W}/ex/${ver}/${f}`, 'utf8'));
  const s = await rpc('tools/call', { name: 'save_research', arguments: ex.research });
  const teach = () => rpc('tools/call', { name: 'teach', arguments: { research: s.result.structuredContent.research, lesson: ex.lesson } });
  for (let i = 0; i < 60; i++) await teach();
  const c = cpu(); for (let i = 0; i < 200; i++) await teach();
  console.log(`${ver} ${f}: ${((cpu() - c) / 200).toFixed(2)} ms of processor for a warm teach`);
}
