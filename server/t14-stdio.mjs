// The npm package's server over stdio, as Claude Desktop runs it.
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, statSync, readdirSync, rmSync, chmodSync, writeFileSync } from 'node:fs';
import { example } from './lib.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
function run(env = {}) {
  const p = spawn(process.execPath, [`${W}/new/src/server.js`], { env: { PATH: process.env.PATH, HOME: `${W}/tmp`, TMPDIR: `${W}/tmp`, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '', err = ''; const waiting = new Map(); let id = 0;
  p.stdout.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0; ) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue; const m = JSON.parse(line); waiting.get(m.id)?.(m); } });
  p.stderr.on('data', (d) => (err += d));
  let gone = null; p.on('exit', (code, sig) => { gone = `${code ?? sig}`; for (const w of waiting.values()) w({ gone }); });
  const send = (method, params) => new Promise((r) => { const n = ++id; waiting.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n', () => {}); setTimeout(() => r({ timeout: true }), 15000).unref(); });
  p.stdin.on('error', () => {});
  const call = (name, args) => send('tools/call', { name, arguments: args });
  return { p, send, call, raw: (s) => p.stdin.write(s), err: () => err, gone: () => gone, end: () => new Promise((r) => { if (gone !== null) return r(); p.once('exit', r); p.kill('SIGTERM'); }) };
}
const text = (m) => m.result?.content?.map((c) => c.text ?? '').join('\n') ?? JSON.stringify(m);
const init = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } };
const data = mkdtempSync(`${W}/tmp/data-`);
let s = run({ LEARN_DATA_DIR: data });
const hello = await s.send('initialize', init);
s.raw('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
console.log('server', JSON.stringify(hello.result.serverInfo), 'instructions', hello.result.instructions.length, 'characters');
const { research, lesson } = example('new', 'photosynthesis-notes');
const saved = await s.call('save_research', research);
console.log(text(saved).split('\n').at(-1));
const id = saved.result.structuredContent.research;
const t = await s.call('teach', { research: id, lesson });
const file = text(t).match(/^File: (.*)$/m)?.[1];
console.log('File line:', file, existsSync(file), (statSync(file).size / 1e6).toFixed(2) + ' MB', 'mode', (statSync(file).mode & 0o777).toString(8));
console.log('kept in', readdirSync(data));
s.raw('this is no JSON\n');
console.log('after a line that is no JSON:', text(await s.call('research_plan', { topic: 'x', kind: 'concept' })).slice(0, 60));
const big = (mb) => ({ research: id, lesson: { ...lesson, topic: 'x'.repeat(mb * 1e6) } });
console.log('3 MB:', text(await s.call('teach', big(3))).slice(0, 150));
console.log('after it:', text(await s.call('research_plan', { topic: 'x', kind: 'concept' })).slice(0, 60));
console.log('11 MB:', text(await s.call('teach', big(11))).slice(0, 150), '| gone:', s.gone());
await s.end();
// again, a new process: is the research still there?
s = run({ LEARN_DATA_DIR: data });
await s.send('initialize', init);
console.log('a new process, the same research:', text(await s.call('teach', { research: id, lesson })).split('\n')[0]);
await s.end();
// a folder that cannot be written: a file stands where the folder should be
const blocked = `${W}/tmp/blocked`; writeFileSync(blocked, 'x');
s = run({ LEARN_DATA_DIR: blocked });
await s.send('initialize', init);
const kept = await s.call('save_research', research);
console.log('folder that cannot be made:', text(kept).split('\n').at(-1));
const id2 = kept.result.structuredContent.research;
await s.end();
s = run({ LEARN_DATA_DIR: blocked });
await s.send('initialize', init);
console.log('a new process then:', text(await s.call('teach', { research: id2, lesson })).split('\n')[0]);
await s.end();
rmSync(`${W}/tmp`, { recursive: true, force: true });
process.exit(0);
