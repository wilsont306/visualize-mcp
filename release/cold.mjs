// A fresh isolate that is asked to teach first of all, as Cloudflare may start one for any request: how much processor time the one call takes.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const [, , ver, name, one] = process.argv;
if (one) {
  const kvData = new Map(JSON.parse(readFileSync(`${W}/out/kv-${ver}-${name}.json`, 'utf8')));
  const kv = { put: async (k, v) => void kvData.set(k, v), get: async (k, t) => { const v = kvData.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; } };
  const worker = (await import(`${W}/out/worker-${ver}/index.mjs`)).default;
  const ex = JSON.parse(readFileSync(`${W}/ex/${ver}/${name}.json`, 'utf8'));
  const id = [...kvData.keys()][0].slice('brief:'.length);
  const call = async () => { const req = new Request('https://x.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'teach', arguments: { research: id, lesson: ex.lesson } } }) }); const c = process.cpuUsage(), t = performance.now(); const r = await (await worker.fetch(req, { LEARN_KV: kv, LEARN_KEEP_DAYS: '30' })).text(); const u = process.cpuUsage(c); if (/"isError":true|"error"/.test(r)) throw new Error(r.slice(0, 500)); return [(u.user + u.system) / 1000, performance.now() - t]; };
  const a = await call(), b = await call();
  console.log(JSON.stringify({ first: a, second: b })); process.exit(0);
}
if (!existsSync(`${W}/out/kv-${ver}-${name}.json`)) writeFileSync(`${W}/out/kv-${ver}-${name}.json`, JSON.stringify([['brief:r-0123456789abcdef01234567', JSON.stringify(JSON.parse(readFileSync(`${W}/ex/${ver}/${name}.json`, 'utf8')).research)]]));
const runs = Array.from({ length: 8 }, () => JSON.parse(execFileSync(process.execPath, [process.argv[1], ver, name, 'one'], { encoding: 'utf8' })));
const m = (k) => { const s = runs.map((r) => r[k][1]).sort((x, y) => x - y); return `least ${s[0].toFixed(1)}, middle ${s[4].toFixed(1)} ms`; };
console.log(`${ver} ${name}: teach as the first request of a fresh Worker ${m('first')}; the second ${m('second')}`);
