// Runs a Worker in Cloudflare's own runtime (wrangler dev, with a local KV namespace), for worker.js and worker-accounts.js. npx
// fetches wrangler the first time.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const ROOT = new URL('../', import.meta.url);

/**
 * Starts the Worker in a file of this folder, with these variables, once wrangler has built it: { base, output, close }. base is
 * its address, and output() what wrangler and the Worker wrote.
 */
export async function startWorker(file, vars = {}, port = 8700 + Math.floor(Math.random() * 200)) {
  const base = `http://127.0.0.1:${port}`;
  let output = '';
  const dev = spawn('npx', ['wrangler', 'dev', `page-tests/${file}`, ...Object.entries(vars).flatMap(([name, value]) => ['--var', `${name}:${value}`]), '--port', String(port), '--ip', '127.0.0.1'], {
    cwd: ROOT,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    shell: process.platform === 'win32',
    detached: process.platform !== 'win32', // its own process group, so close can stop wrangler and workerd too
  });
  dev.stdout.on('data', (d) => (output += d));
  dev.stderr.on('data', (d) => (output += d));
  const close = () => {
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(dev.pid), '/t', '/f']);
    else process.kill(-dev.pid, 'SIGTERM');
  };
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${base}/health`)).ok) return { base, output: () => output, close, pid: dev.pid };
    } catch {}
    await sleep(1000);
  }
  close();
  throw new Error(`wrangler dev did not start:\n${output.slice(-2000)}`);
}
