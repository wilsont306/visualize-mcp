// The same requests against the bundled Workers in plain Node (V8 as in workerd), each timed by itself: the first ones and once warm.
import { readFileSync, readdirSync } from 'node:fs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const [, , ver, exdir] = process.argv;
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
const kvData = new Map();
const kv = { put: async (k, v) => void kvData.set(k, v), get: async (k, t) => { const v = kvData.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; } };
const c0 = cpu(), t0 = performance.now();
const worker = (await import(`${W}/out/worker-${ver}/index.mjs`)).default;
console.log(`${ver}: loading the bundle ${(cpu() - c0).toFixed(1)} ms of processor, ${(performance.now() - t0).toFixed(1)} ms`);
let id = 0;
const rpc = async (method, params) => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params });
  const req = new Request('https://x.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' }, body });
  const c = cpu(), t = performance.now();
  const res = await worker.fetch(req, { LEARN_KV: kv, LEARN_KEEP_DAYS: '30' });
  const text = await res.text();
  const took = { cpu: cpu() - c, wall: performance.now() - t };
  const line = text.split('\n').find((l) => l.startsWith('data:') && l.includes('"id"'));
  return { took, r: line ? JSON.parse(line.slice(5)) : JSON.parse(text) };
};
const f = (t) => `${t.wall.toFixed(1)} (cpu ${t.cpu.toFixed(1)})`;
const init = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } };
console.log('first request (initialize)', f((await rpc('initialize', init)).took));
console.log('first tools/list', f((await rpc('tools/list', {})).took));
const exs = readdirSync(`${W}/${exdir}`).filter((x) => x.endsWith('.json')).map((x) => [x, JSON.parse(readFileSync(`${W}/${exdir}/${x}`, 'utf8'))]);
const ids = {};
for (const [name, ex] of exs) { const s = await rpc('tools/call', { name: 'save_research', arguments: ex.research }); ids[name] = s.r.result.structuredContent.research; console.log(`first save_research ${name}`, f(s.took)); }
for (const [name, ex] of exs) { const s = await rpc('tools/call', { name: 'teach', arguments: { research: ids[name], lesson: ex.lesson } }); if (s.r.result.isError) console.log(s.r.result.content[0].text); console.log(`first teach ${name}`, f(s.took)); }
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
for (const [name, ex] of exs) {
  const all = [], sv = [];
  for (let i = 0; i < 40; i++) { all.push((await rpc('tools/call', { name: 'teach', arguments: { research: ids[name], lesson: ex.lesson } })).took.wall); sv.push((await rpc('tools/call', { name: 'save_research', arguments: ex.research })).took.wall); }
  console.log(`warm ${name}: teach, median ${med(all).toFixed(1)} ms, least ${Math.min(...all).toFixed(1)}; save_research, median ${med(sv).toFixed(1)}, least ${Math.min(...sv).toFixed(1)}`);
}
const l = []; for (let i = 0; i < 20; i++) l.push((await rpc('tools/list', {})).took.wall); console.log(`warm tools/list: median ${med(l).toFixed(1)} ms, least ${Math.min(...l).toFixed(1)}`);
const uri = (await rpc('tools/list', {})).r.result.tools.find((t) => t.name === 'teach')._meta.ui.resourceUri;
const p = []; for (let i = 0; i < 20; i++) p.push((await rpc('resources/read', { uri })).took.wall); console.log(`warm resources/read: median ${med(p).toFixed(1)} ms, least ${Math.min(...p).toFixed(1)}`);
