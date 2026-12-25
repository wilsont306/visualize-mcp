// Makes lesson.html again from brief.json and lesson.json, through the tools themselves: the brief goes to
// save_research, the lesson to teach, and the stand-alone page teach writes is kept here as lesson.html. Prints what
// teach says about the lesson. Stops with an error, and leaves the old page as it was, if either tool refuses its file.
//   node make.mjs                              with the tool in /home/user/visualize-mcp
//   node make.mjs /path/to/visualize-mcp       with another copy of it (or LEARN_REPO=/path/to/visualize-mcp)
import { chmod, copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(process.argv[2] ?? process.env.LEARN_REPO ?? '/home/user/visualize-mcp');
const from = createRequire(join(REPO, 'package.json'));
const lib = (name) => import(pathToFileURL(from.resolve(name)).href);
const { Client } = await lib('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = await lib('@modelcontextprotocol/client/stdio');
const read = async (name) => JSON.parse(await readFile(join(HERE, name), 'utf8'));

const own = await mkdtemp(join(HERE, '.make-')); // the server's research and pages, gone again at the end
// The server asks Wikimedia Commons about the photo, so it needs the way out this program has.
const network = Object.fromEntries(Object.entries(process.env).filter(([k]) => /proxy|NODE_EXTRA_CA_CERTS|SSL_CERT/i.test(k)));
const client = new Client({ name: 'sn2-lesson', version: '1.0.0' });
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 100_000 });
  const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  if (r.isError) throw new Error(`${name} refused it:\n${text}`);
  return { text, data: r.structuredContent };
};

try {
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [join(REPO, 'src/server.js')],
    stderr: 'ignore',
    env: { ...getDefaultEnvironment(), ...network, TMPDIR: own, LEARN_DATA_DIR: join(own, 'data') },
  }));
  const saved = await call('save_research', await read('brief.json'));
  const research = saved.data?.research ?? /\br-[0-9a-f]{8,}\b/.exec(saved.text)[0];
  const lesson = await read('lesson.json');
  // When Commons is busy, teach makes the page without the photo's author and licence: wait a little and ask again.
  let taught;
  for (let go = 1; ; go++) {
    taught = await call('teach', { research, lesson });
    if (!Object.values(taught.data?.media ?? {}).some((photo) => photo.unchecked)) break;
    if (go === 6) throw new Error('Wikimedia Commons is too busy to say who made the photo: run this again later.');
    await new Promise((done) => setTimeout(done, 5000 * go));
  }
  const page = /^File: (.+)$/m.exec(taught.text)?.[1].trim();
  if (!page) throw new Error(`teach wrote no page:\n${taught.text}`);
  await copyFile(page, join(HERE, 'lesson.html'));
  await chmod(join(HERE, 'lesson.html'), 0o644);
  console.log(taught.text.replace(page, join(HERE, 'lesson.html')));
} finally {
  await client.close();
  await rm(own, { recursive: true, force: true });
}
