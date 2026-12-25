// Runs a Worker bundle (as wrangler packs it) in Cloudflare's own workerd and measures the processor time of each request,
// from /proc/<pid>/task/*/schedstat: that of the main thread, which runs the script, and that of all threads.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, copyFileSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import http from 'node:http';
import net from 'node:net';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const BIN = '/home/user/visualize-mcp/node_modules/@cloudflare/workerd-linux-64/bin/workerd';
const WRAP = `import worker from './index.js';
import seed from './seed.json';
// KV as Cloudflare gives it to a Worker: texts in, and out as text or read as JSON (in the Worker, as there).
const kept = new Map(Object.entries(seed).map(([k, v]) => ['brief:' + k, JSON.stringify(v)]));
const LEARN_KV = {
  async put(k, v) { await null; kept.set(k, v); },
  async get(k, type) { await null; const v = kept.get(k); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
};
const env = { LEARN_KV, LEARN_KEEP_DAYS: '30' };
export default { fetch: (request) => (new URL(request.url).pathname === '/floor' ? new Response('ok') : worker.fetch(request, env)) };
`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let nextPort = 19000 + (process.pid % 500) * 4;
export async function start(bundle, { seed = {}, commons = 1 } = {}) {
  const port = nextPort++;
  const dir = mkdtempSync(`${tmpdir()}/server-cpu-`);
  writeFileSync(`${dir}/wrap.js`, WRAP);
  copyFileSync(bundle, `${dir}/index.js`);
  writeFileSync(`${dir}/seed.json`, JSON.stringify(seed));
  writeFileSync(`${dir}/w.capnp`, `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = ( services = [ (name = "main", worker = .w), (name = "out", external = (address = "127.0.0.1:${commons}", http = ())) ], sockets = [ ( name = "http", address = "127.0.0.1:${port}", http = (), service = "main" ) ] );
const w :Workerd.Worker = ( modules = [ (name = "wrap.js", esModule = embed "wrap.js"), (name = "index.js", esModule = embed "index.js"), (name = "seed.json", json = embed "seed.json") ], compatibilityDate = "2026-12-01", globalOutbound = "out" );`);
  const p = spawn(BIN, ['serve', `${dir}/w.capnp`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  p.stdout.on('data', (d) => (said += d));
  p.stderr.on('data', (d) => (said += d));
  for (let i = 0; ; i++) {
    const open = await new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => (s.destroy(), r(true))); s.on('error', () => r(false)); });
    if (open) break;
    if (i > 300 || p.exitCode !== null) throw new Error(`workerd did not start: ${said.slice(0, 2000)}`);
    await sleep(20);
  }
  await sleep(60);
  const of = (tid) => Number(readFileSync(`/proc/${p.pid}/task/${tid}/schedstat`, 'utf8').split(' ')[0]) / 1e6;
  const cpu = () => { let all = 0; for (const t of readdirSync(`/proc/${p.pid}/task`)) try { all += of(t); } catch {} return { main: of(p.pid), all }; };
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const post = (path, body, method = 'POST') => new Promise((done, fail) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, agent, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(body ? { 'content-length': Buffer.byteLength(body) } : {}) } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => done({ status: res.statusCode, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', fail);
    req.end(body);
  });
  let id = 0;
  // One request, and the processor time it took: { main, all, text, bytes }.
  async function measured(method, params) {
    const body = method === 'floor' ? null : JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params });
    const a = cpu();
    const r = await (method === 'floor' ? post('/floor', null, 'GET') : post('/mcp', body));
    await sleep(12);
    const b = cpu();
    let m = null;
    const data = r.body.startsWith('{') ? r.body : r.body.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).find((l) => l.startsWith('{'));
    try { m = JSON.parse(data); } catch {}
    return { main: b.main - a.main, all: b.all - a.all, status: r.status, message: m, sent: body?.length ?? 0, got: r.body.length };
  }
  const call = async (name, args) => { const r = await measured('tools/call', { name, arguments: args }); return { ...r, refused: !r.message?.result || r.message.result.isError === true, text: r.message?.result?.content?.map((c) => c.text ?? '').join('\n') ?? JSON.stringify(r.message).slice(0, 500) }; };
  const stop = async () => { agent.destroy(); p.kill('SIGTERM'); await new Promise((r) => (p.exitCode !== null ? r() : p.once('exit', r))); rmSync(dir, { recursive: true, force: true }); };
  return { measured, call, stop, started: cpu(), said: () => said, pid: p.pid };
}
export const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
export const bundle = (which) => `${W}/bundle-${which}/index.js`;
