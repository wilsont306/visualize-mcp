// Makes this lesson again with the learn tool, the way a chat does: brief.json goes to save_research, lesson.json to
// teach, and the stand-alone page the server writes is copied to lesson.html, all in this folder.
//   node make.mjs [folder of visualize-mcp]     default: /home/user/visualize-mcp
// Prints all that the server says. Stops, and leaves lesson.html as it was, if the server refuses either file.
// The server asks Wikimedia Commons about the photo. When Commons is too busy to answer, the photo would go in without
// its author and licence, so this waits a minute and teaches again, twice at most.
import { chmod, copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const here = import.meta.dirname;
const tool = resolve(process.argv[2] ?? '/home/user/visualize-mcp');
const need = createRequire(join(tool, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const read = async (name) => JSON.parse(await readFile(join(here, name), 'utf8'));

// The server keeps its research and its page in a folder of its own, which goes away at the end.
const own = await mkdtemp(join(tmpdir(), 'area-lesson-'));
const client = new Client({ name: 'area-lesson', version: '1.0.0' });
const ask = async (name, given) => {
  const answer = await client.callTool({ name, arguments: given }, { timeout: 120_000 });
  const said = answer.content.map((c) => c.text ?? '').join('\n');
  console.log(`== ${name}${answer.isError ? ': REFUSED' : ''}\n${said}\n`);
  if (answer.isError) throw new Error(`${name} refused the file`);
  return said;
};
try {
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: ['--no-warnings', join(tool, 'src/server.js')],
    env: { ...getDefaultEnvironment(), ...process.env, NODE_USE_ENV_PROXY: '1', TMPDIR: own, LEARN_DATA_DIR: own }, // Node uses a proxy only when told to
  }));
  const [research] = (await ask('save_research', await read('brief.json'))).match(/\br-[0-9a-f]{8,32}\b/);
  const lesson = await read('lesson.json');
  let said, busy;
  for (let left = 2; ; left -= 1) {
    said = await ask('teach', { research, lesson });
    busy = /Wikimedia Commons could not be reached/.test(said);
    if (!busy || !left) break;
    console.log('Commons was too busy. Once more in a minute.');
    await new Promise((ok) => setTimeout(ok, 60_000));
  }
  await copyFile(said.match(/^File: (.+)$/m)[1].trim(), join(here, 'lesson.html'));
  await chmod(join(here, 'lesson.html'), 0o644); // the server's own copy is for its owner's eyes only; a site must be able to read this one
  console.log(`Written: ${join(here, 'lesson.html')}${busy ? ', but the photo has no author or licence: Commons did not answer. Run this again later.' : ''}`);
} finally {
  await client.close();
  await rm(own, { recursive: true, force: true });
}
