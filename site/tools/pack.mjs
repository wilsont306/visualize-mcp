// Packs the website into one script that answers for every file itself: node site/tools/pack.mjs
// It goes into site-packed/, which git leaves out, and deploy.mjs puts it live from there. The same files make the same script, byte for byte, on every system.
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { published } from './files.mjs';
import { PACKED, SCRIPT, SITE } from './serve.mjs';

const PAGES = 'learn-mcp'; // the project on Cloudflare Pages. The Worker has its name in site/wrangler.jsonc.

const files = await published(), packed = Object.fromEntries(files.map(({ path, type, bytes, mark, seconds }) => [path, [type, bytes.toString('base64'), mark, seconds]]));
const script = `const files = ${JSON.stringify(packed)};
// Every answer: no guessing at types, and no other site may put the page in a frame (the lessons are frames of this one).
const always = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'content-security-policy': "frame-ancestors 'self'" };
// Cloudflare's free plan gives a request 10 ms of processor time. fromBase64 takes about 1 for the largest file; the way for older engines takes 40.
const bytes = (text) => (Uint8Array.fromBase64 ? Uint8Array.fromBase64(text) : Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));
export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { ...always, allow: 'GET, HEAD' } });
    const path = new URL(request.url).pathname;
    const file = Object.hasOwn(files, path) ? files[path] : path === '/' ? files['/index.html'] : null;
    if (!file) return new Response('Not found', { status: 404, headers: { ...always, 'content-type': 'text/plain' } });
    const [type, text, mark, seconds] = file, headers = { ...always, 'content-type': type, 'cache-control': 'public, max-age=' + seconds, etag: '"' + mark + '"' };
    if (request.headers.get('if-none-match')?.includes(mark)) return new Response(null, { status: 304, headers });
    return new Response(request.method === 'HEAD' ? null : bytes(text), { headers });
  },
};
`;

// Pages takes everything in the folder it is given, so the script is alone in one. Beside that lie the settings for Pages, and those for trying it here (see serve.mjs). Both have the Worker's date.
const [, date] = (await readFile(join(SITE, 'wrangler.jsonc'), 'utf8')).match(/"compatibility_date":\s*"([^"]+)"/);
await rm(PACKED, { recursive: true, force: true });
await mkdir(dirname(SCRIPT), { recursive: true });
await writeFile(SCRIPT, script);
await writeFile(join(PACKED, 'wrangler.json'), `${JSON.stringify({ name: PAGES, pages_build_output_dir: 'script', compatibility_date: date, no_bundle: true }, null, 2)}\n`);
await writeFile(join(PACKED, 'workerd.capnp'), `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "site", worker = (modules = [(name = "_worker.js", esModule = embed "script/_worker.js")], compatibilityDate = "${date}"))],
  sockets = [(name = "http", address = "127.0.0.1:0", http = (), service = "site")]
);
`);
console.log(`${files.length} files, ${(script.length / 1e6).toFixed(2)} MB: ${SCRIPT}`);

// A file that was left lying here by mistake goes live as well, so it says which ones git does not know. Without git it cannot tell.
const { status, stdout } = spawnSync('git', ['ls-files', '-z'], { cwd: SITE, encoding: 'utf8' }), known = new Set(stdout?.split('\0')), strange = files.map(({ path }) => path.slice(1)).filter((name) => !known.has(name));
if (status === 0 && strange.length) console.log(`Not in git, but in the script: ${strange.map((name) => `site/${name}`).join(', ')}`);
