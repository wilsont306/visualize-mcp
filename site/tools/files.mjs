// For pack.mjs, packed.mjs and live.mjs: the files that visitors get, and what an address gives that is not like them.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { SITE, TYPES } from './serve.mjs';

// What nobody gets: these tools, the settings, what the pages of the textbook are printed from, and whatever starts with a dot.
const OURS = /^(tools\/|wrangler\.jsonc$|hero\/book\/[^/]*\.js$)|(^|\/)\./;

// Always in the same order. Each has its address, its type, what is in it, a mark that changes with that, and for how many seconds a browser may keep it.
export async function published(folder = '') {
  const files = [];
  for (const one of (await readdir(join(SITE, folder), { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const name = folder + one.name, type = TYPES[extname(name)];
    if (OURS.test(one.isDirectory() ? `${name}/` : name)) continue;
    if (one.isDirectory()) {
      files.push(...await published(`${name}/`));
      continue;
    }
    if (!type) throw new Error(`What is site/${name}? Give its ending a type in serve.mjs, or leave it out in files.mjs.`);
    let bytes = await readFile(join(SITE, name));
    if (/^text|svg/.test(type)) bytes = Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1'); // as git may end the lines on Windows
    // A picture or a font may be kept for a day, as an old one does no harm. An old part of the code beside a new one breaks the page: so five minutes for that.
    files.push({ path: `/${name}`, type, bytes, mark: createHash('sha256').update(bytes).digest('hex').slice(0, 20), seconds: /^(font|image)\/(?!svg)/.test(type) ? 86400 : 300 });
  }
  return files;
}

// A line for each file that comes otherwise than it is here. It asks for eight at a time.
export async function differences(address, files) {
  const left = [...files, { ...files.find(({ path }) => path === '/index.html'), path: '/' }], found = [];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let file; (file = left.pop());) {
      const wrong = await wrongWith(file, new URL(file.path, address)).catch((error) => error.cause?.code ?? error.message);
      if (wrong) found.push(`${file.path}: ${wrong}`);
    }
  }));
  return found.sort();
}

async function wrongWith({ type, bytes, seconds }, url) {
  const answer = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000) }), body = Buffer.from(await answer.arrayBuffer());
  if (answer.status !== 200) return `status ${answer.status}`;
  if (!body.equals(bytes)) return 'something else is in it';
  const right = { 'content-type': type, 'cache-control': `public, max-age=${seconds}`, 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'content-security-policy': "frame-ancestors 'self'" }; // not the etag, which Cloudflare takes off a page
  return Object.keys(right).filter((name) => answer.headers.get(name) !== right[name]).map((name) => `${name} is ${answer.headers.get(name)}`).join(', ');
}
