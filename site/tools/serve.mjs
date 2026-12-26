// For the tools beside it: Playwright's Chromium, and this folder over http, as on a real host.
// serve({ packed: true }) gives not the folder but the script that pack.mjs made of it, in Cloudflare's own runtime: just what goes live.
import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const SITE = fileURLToPath(new URL('../', import.meta.url));
export const PACKED = join(SITE, '../site-packed'), SCRIPT = join(PACKED, 'script/_worker.js'); // where pack.mjs puts it
export const TYPES = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2' };

// Playwright is not among the dependencies, and not every tool needs it: so it is looked for only when a browser is to open.
export const chromium = {
  async launch(options) {
    const folder = execSync('npm root -g').toString().trim();
    let playwright;
    try {
      playwright = require(join(folder, 'playwright'));
    } catch (cause) {
      throw new Error(`There is no Playwright in ${folder}. Run npm install -g playwright, then npx playwright install chromium.`, { cause });
    }
    return playwright.chromium.launch(options);
  },
};

export function wranglerFolder() {
  try {
    return dirname(require.resolve('wrangler/package.json'));
  } catch (cause) {
    throw new Error('wrangler is not here yet. Run npm ci first.', { cause });
  }
}

export const serve = ({ packed = false } = {}) => (packed ? serveScript() : serveFolder());

async function serveFolder() {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
    try {
      const body = await readFile(join(SITE, path));
      response.writeHead(200, { 'content-type': TYPES[extname(path)] }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  return { address: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

// The runtime, workerd, comes with wrangler. It takes a port that is free, and says on its fourth pipe which.
async function serveScript() {
  const settings = join(PACKED, 'workerd.capnp');
  if (!existsSync(settings)) throw new Error('There is no packed script yet. Run node site/tools/pack.mjs.');
  const { default: workerd } = createRequire(join(wranglerFolder(), 'package.json'))('workerd');
  const running = spawn(workerd, ['serve', '--control-fd=3', settings], { stdio: ['ignore', 'ignore', 'inherit', 'pipe'] }), says = running.stdio[3], close = () => running.kill('SIGKILL');
  process.on('exit', close); // also when the tool ends with an error
  const { port } = await new Promise((listens, fails) => {
    createInterface(says).once('line', (line) => listens(JSON.parse(line)));
    running.once('error', fails).once('exit', (code) => fails(new Error(`Cloudflare’s runtime did not start (${code}).`)));
  });
  for (const one of [running, says]) one.unref(); // so that a tool can end while it still runs
  return { address: `http://127.0.0.1:${port}/`, close };
}
