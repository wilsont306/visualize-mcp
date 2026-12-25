// Teaches the four lessons once through the real server over stdio (the way Claude does), and keeps the results and
// the stand-alone pages it writes in data/. node teach.mjs
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/student';
const REPO = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const from = createRequire(join(REPO, 'package.json'));
const lib = (name) => import(pathToFileURL(from.resolve(name)).href);
const { Client } = await lib('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = await lib('@modelcontextprotocol/client/stdio');
const read = async (p) => JSON.parse(await readFile(p, 'utf8'));
const own = await mkdtemp(join(HERE, 'data', '.make-'));
const network = Object.fromEntries(Object.entries(process.env).filter(([k]) => /proxy|NODE_EXTRA_CA_CERTS|SSL_CERT/i.test(k)));
const client = new Client({ name: 'student', version: '1.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(REPO, 'src/server.js')], stderr: 'inherit', env: { ...getDefaultEnvironment(), ...network, TMPDIR: own, LEARN_DATA_DIR: join(own, 'data') } }));
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 100_000 });
  const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  if (r.isError) throw new Error(`${name} refused it:\n${text}`);
  return { r, text };
};
const { tools } = await client.listTools();
const page = await client.readResource({ uri: tools.find((t) => t.name === 'teach')._meta.ui.resourceUri });
await writeFile(join(HERE, 'data', 'page.html'), page.contents[0].text);
await writeFile(join(HERE, 'data', 'csp.json'), JSON.stringify(page.contents[0]._meta.ui));
const scene = async (name) => read(join(REPO, `docs/examples/scenes/${name}.json`));
const photo = await read(join(REPO, 'docs/examples/photosynthesis-notes.json'));
const python = await read(join(REPO, 'docs/examples/python-basics.json'));
const quick = await read(join(REPO, 'docs/examples/quicksort.json'));
const SN2 = '/tmp/claude-0/s/187930985799/scratchpad/show/rail/work/lessons/sn2-eli5';
const lessons = {
  photosynthesis: photo,
  python,
  quicksort: quick,
  balisong: await read(join(REPO, 'docs/examples/balisong-y2k.json')),
  sn2: { research: await read(join(SN2, 'brief.json')), lesson: await read(join(SN2, 'lesson.json')) },
};
const only = process.argv.slice(2);
for (const [name, ex] of Object.entries(lessons)) {
  if (only.length && !only.includes(name)) continue;
  const saved = await call('save_research', ex.research);
  const research = saved.r.structuredContent?.research ?? /\br-[0-9a-f]{8,}\b/.exec(saved.text)[0];
  const taught = await call('teach', { research, lesson: ex.lesson });
  console.log(`== ${name}\n${taught.text.slice(0, 3000)}`);
  await writeFile(join(HERE, 'data', `${name}.json`), JSON.stringify({ args: { research, lesson: ex.lesson }, result: taught.r }));
  const file = /^File: (.+)$/m.exec(taught.text)?.[1].trim();
  if (file) await copyFile(file, join(HERE, 'data', `${name}.html`));
}
await client.close();
await rm(own, { recursive: true, force: true });
