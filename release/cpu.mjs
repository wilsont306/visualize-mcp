// CPU time of single requests to a Worker in Cloudflare's runtime, by the V8 profiler: a fresh Worker for each run.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { hello, http, tool } from './rpc.mjs';
import { createRequire } from 'node:module';
const WS = createRequire('/home/user/visualize-mcp/node_modules/x.js')('ws');
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const [, , tree, exfile, runs = '3'] = process.argv;
const ex = JSON.parse(readFileSync(exfile, 'utf8'));
const port = 8900 + Math.floor(Math.random() * 80), ins = port + 100;
const get = async (u) => { try { const r = await fetch(u); return r; } catch { return null; } };
async function one(i) {
  const dev = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', String(ins), '--persist-to', `${W}/out/kv-${tree}`], { cwd: `${W}/${tree}`, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; dev.stdout.on('data', (d) => (out += d)); dev.stderr.on('data', (d) => (out += d));
  try {
    for (let k = 0; k < 60 && !/Ready on/.test(out); k++) await new Promise((r) => setTimeout(r, 500));
    if (!/Ready on/.test(out)) throw new Error(out.slice(-800));
    const list = await (await fetch(`http://127.0.0.1:${ins}/json`)).json();
    const ws = new WS(list[0].webSocketDebuggerUrl, { headers: { Origin: 'http://localhost' } });
    await new Promise((r, no) => { ws.onopen = r; ws.onerror = () => no(new Error('inspector')); });
    let n = 0; const waits = new Map();
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } };
    const send = (method, params = {}) => new Promise((r) => { const id = ++n; waits.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 100 });
    const timed = async (name, fn) => {
      await send('Profiler.start'); const t0 = performance.now(); const r = await fn(); const wall = performance.now() - t0;
      const p = (await send('Profiler.stop')).result.profile; const nodes = new Map(p.nodes.map((x) => [x.id, x]));
      let busy = 0; const by = new Map();
      p.samples.forEach((s, k) => { const f = nodes.get(s).callFrame.functionName || '(anonymous)'; const d = p.timeDeltas[k + 1] ?? 0; if (f !== '(idle)' && f !== '(root)') { busy += d; by.set(f, (by.get(f) ?? 0) + d); } });
      console.log(`run ${i} ${name}: ${(busy / 1000).toFixed(1)} ms of processor, ${wall.toFixed(0)} ms in all; most: ${[...by].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`).join(', ')}`);
      return r;
    };
    const c = http(`http://127.0.0.1:${port}/mcp`);
    await timed('first request (initialize)', () => hello(c));
    const tools = (await timed('tools/list', () => c.request('tools/list', {}))).result.tools;
    const s = await timed('save_research', () => tool(c, 'save_research', ex.research));
    await timed('teach', () => tool(c, 'teach', { research: s.structuredContent.research, lesson: ex.lesson }));
    await timed('teach again', () => tool(c, 'teach', { research: s.structuredContent.research, lesson: ex.lesson }));
    await timed('resources/read', () => c.request('resources/read', { uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri }));
    await timed('resources/read again', () => c.request('resources/read', { uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri }));
    ws.close();
  } finally { try { process.kill(-dev.pid, 'SIGTERM'); } catch {} await new Promise((r) => setTimeout(r, 800)); }
}
for (let i = 1; i <= +runs; i++) await one(i).catch((e) => console.log('failed', e.message));
process.exit(0);
