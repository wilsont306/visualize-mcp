// One local Workers KV under both versions of the Worker, one after the other: 0.5.0 keeps research, the new one reads it
// and keeps its own (also a lesson's on the student's own notes), then 0.5.0 is put back and reads all of it.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { hello, http, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const ex = (v, n) => JSON.parse(readFileSync(`${W}/ex/${v}/${n}.json`, 'utf8'));
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' };
let port = 8860;
async function on(tree, work) {
  port++;
  const dev = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', String(port + 100), '--persist-to', `${W}/out/kv-roll`], { cwd: `${W}/${tree}`, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; dev.stdout.on('data', (d) => (out += d)); dev.stderr.on('data', (d) => (out += d));
  try {
    for (let k = 0; k < 80 && !/Ready on/.test(out); k++) await new Promise((r) => setTimeout(r, 400));
    if (!/Ready on/.test(out)) throw new Error(out.slice(-600));
    const c = http(`http://127.0.0.1:${port}/mcp`); await hello(c); await work(c);
  } finally { try { process.kill(-dev.pid, 'SIGTERM'); } catch {} await new Promise((r) => { dev.on('exit', r); setTimeout(r, 1500); }); }
}
const say = (what, r) => console.log(`${what}: ${r.isError ? 'REFUSED' : 'ok'} ${(r.content[0].text ?? '').replace(/\s+/g, ' ').slice(0, 170)}`);
const ids = {};
await on('tree-old', async (c) => { const s = await tool(c, 'save_research', ex('old', 'quicksort').research); ids.old = s.structuredContent.research; say('0.5.0 keeps', s); });
await on('tree-new', async (c) => {
  say("new: a lesson on 0.5.0's research", await tool(c, 'teach', { research: ids.old, lesson: ex('new', 'quicksort').lesson }));
  for (const n of ['photosynthesis-notes', 'balisong-y2k']) { const s = await tool(c, 'save_research', ex('new', n).research); ids[n] = s.structuredContent.research; say(`new keeps ${n}`, s); }
});
await on('tree-old', async (c) => {
  say("0.5.0 put back: a lesson on its own research", await tool(c, 'teach', { research: ids.old, lesson: ex('old', 'quicksort').lesson }));
  say("0.5.0 put back: its own lesson on the new one's research", await tool(c, 'teach', { research: ids['balisong-y2k'], lesson: ex('old', 'balisong-y2k').lesson }));
  const problems = [{ kind: 'number', q: 'A leaf takes in 12 molecules of water. How many of oxygen come out?', answer: 6, solution: ['Two waters give one oxygen.', '12 / 2 = 6'] }];
  say("0.5.0 put back: practice on the student's notes kept by the new one", await tool(c, 'practice', { research: ids['photosynthesis-notes'], problems, sources: [1] }));
  say("0.5.0 put back: the new format's lesson", await tool(c, 'teach', { research: ids['photosynthesis-notes'], lesson: ex('new', 'photosynthesis-notes').lesson }));
});
process.exit(0);
