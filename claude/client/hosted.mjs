// The hosted server (src/http.js) on a port of my own: is what a chat pays the same as over stdio?
import { spawn } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const REPO = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page'; const need = createRequire(REPO + '/package.json');
const { Client, StreamableHTTPClientTransport } = need('@modelcontextprotocol/client');
const child = spawn(process.execPath, [REPO + '/src/http.js'], { env: { PATH: process.env.PATH, PORT: '18473', HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] });
let said = ''; child.stdout.on('data', (d) => (said += d)); child.stderr.on('data', (d) => (said += d));
try {
  for (let i = 0; i < 50 && !/18473/.test(said); i++) await new Promise((r) => setTimeout(r, 100));
  console.log('server says:', said.trim().slice(0, 200));
  const c = new Client({ name: 'hosted', version: '0' });
  await c.connect(new StreamableHTTPClientTransport(new URL('http://127.0.0.1:18473/mcp')));
  const mine = JSON.parse(readFileSync('logs/head/tools.json', 'utf8')); const local = JSON.stringify(mine.tools ?? mine); const { tools } = await c.listTools(); const hosted = JSON.stringify(tools);
  console.log('tools/list, letters: local', local.length, 'hosted', hosted.length, 'same', local === hosted);
  console.log('instructions same:', c.getInstructions() === readFileSync('logs/head/instructions.txt', 'utf8'));
  if (local !== hosted) for (const t of tools) { const o = (mine.tools ?? mine).find((x) => x.name === t.name); if (JSON.stringify(o) !== JSON.stringify(t)) console.log('differs:', t.name, JSON.stringify(t).length - JSON.stringify(o).length); }
  await c.close();
} catch (e) { console.log('failed', e.message, said.slice(0, 300)); } finally { child.kill(); }
