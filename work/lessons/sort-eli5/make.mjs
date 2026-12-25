// Makes lesson.html again: sends brief.json through save_research and lesson.json through teach, over the local server,
// and keeps the stand-alone page the server wrote. Prints everything the server says about the lesson.
//   node make.mjs            with the tool in /home/user/visualize-mcp
//   node make.mjs /path      with another copy of it (or LEARN_REPO=/path)
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = process.argv[2] ?? process.env.LEARN_REPO ?? '/home/user/visualize-mcp';
const from = createRequire(join(REPO, 'package.json'));
const lib = (name) => import(pathToFileURL(from.resolve(name)));
const { Client } = await lib('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = await lib('@modelcontextprotocol/client/stdio');
const read = async (name) => JSON.parse(await readFile(join(here, name), 'utf8'));

// The server keeps its research and its pages in a folder of its own, gone again at the end.
const own = await mkdtemp(join(here, '.make-'));
// A server started by hand sees only a few variables: it needs these to reach Commons through a proxy.
const net = Object.fromEntries(['HTTPS_PROXY', 'https_proxy', 'NO_PROXY', 'NODE_EXTRA_CA_CERTS', 'SSL_CERT_FILE'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
const client = new Client({ name: 'lesson-maker', version: '1.0.0' });
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 100_000 });
  const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  if (r.isError) throw new Error(`${name} refused it:\n${text}`);
  return { text, data: r.structuredContent };
};

try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(REPO, 'src/server.js')], stderr: 'ignore', env: { ...getDefaultEnvironment(), ...net, NODE_USE_ENV_PROXY: '1', TMPDIR: own, LEARN_DATA_DIR: join(own, 'data') } }));
  const saved = await call('save_research', await read('brief.json'));
  const lesson = await read('lesson.json');
  // Commons answers "too many requests" when it is busy, and says to come back in a few seconds. A page made then has
  // the photo without its author and licence, so it is made again until they are there.
  let taught;
  for (let go = 1; ; go++) {
    taught = await call('teach', { research: saved.data.research, lesson });
    const missing = Object.values(taught.data.media ?? {}).some((p) => p.unchecked);
    if (!missing || go === 30) break;
    console.log(`Commons is busy: asked ${go} times, trying again`);
    await new Promise((r) => setTimeout(r, 3000 + Math.random() * 4000));
  }
  const page = taught.text.match(/^File: (.+)$/m)?.[1];
  if (!page) throw new Error(`teach wrote no page:\n${taught.text}`);
  await cp(page, join(here, 'lesson.html'));
  console.log(taught.text.replace(page, join(here, 'lesson.html')));
} finally {
  await client.close();
  await rm(own, { recursive: true, force: true });
}
