// Makes the lesson again from brief.json and lesson.json, through the tools themselves, so that a later version of the
// page can be made from them: starts the local learn server, sends the brief to save_research and the lesson to teach,
// and copies the stand-alone page it writes to lesson.html. Prints what the server says; stops if it refuses anything.
//   node make.mjs [the visualize-mcp folder]
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(process.argv[2] ?? '/home/user/visualize-mcp');
const need = createRequire(join(REPO, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const read = async (name) => JSON.parse(await readFile(join(HERE, name), 'utf8'));

const work = await mkdtemp(join(tmpdir(), 'cell-lesson-')); // the server's own files, removed at the end
// The server looks the photos up on Wikimedia Commons: it goes the same way out as this program.
const network = Object.fromEntries(Object.entries(process.env).filter(([k]) => /proxy|NODE_EXTRA_CA_CERTS|SSL_CERT/i.test(k)));
const client = new Client({ name: 'cell-lesson', version: '1.0.0' });
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(REPO, 'src/server.js')], env: { ...getDefaultEnvironment(), ...network, TMPDIR: work, LEARN_DATA_DIR: work } }));
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    const text = result.content.map((c) => c.text ?? '').join('\n');
    console.log(`--- ${name}${result.isError ? ' REFUSED' : ''}\n${text}\n`);
    if (result.isError) throw new Error(`${name} refused it`);
    return { ...result, text };
  };
  const saved = await call('save_research', await read('brief.json'));
  const research = saved.text.match(/\br-[0-9a-f]{8,}\b/)[0];
  const taught = await call('teach', { research, lesson: await read('lesson.json') });
  await copyFile(taught.text.match(/^File: (.+)$/m)[1].trim(), join(HERE, 'lesson.html'));
  console.log(`-> ${join(HERE, 'lesson.html')}`);
} finally {
  await client.close();
  await rm(work, { recursive: true, force: true });
}
