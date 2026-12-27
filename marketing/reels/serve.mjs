// A small file server for the pages here, which load the project's own modules. Gives its address and a way to stop it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), fonts = process.env.REEL_FONTS ?? fileURLToPath(new URL('./build/fonts/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
export async function serve() {
  const server = createServer(async (q, r) => {
    const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    try { const b = await readFile(p.startsWith('/fonts/') ? join(fonts, p.slice(7)) : join(root, p)); r.setHeader('content-type', TYPES[extname(p)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  return { base: `http://127.0.0.1:${server.address().port}/marketing/reels/`, close: () => server.close() };
}
