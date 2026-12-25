// The files the real server writes for opening a lesson on its own, for three lessons, kept in alone/.
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const W = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/page/alone';
const need = createRequire(join(W, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const tmp = await mkdtemp(join(tmpdir(), 'whole-page-'));
const client = new Client({ name: 'whole-page', version: '0.0.0' });
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(W, 'src/server.js')], env: { ...getDefaultEnvironment(), TMPDIR: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
  const read = async (f) => JSON.parse(await readFile(f, 'utf8'));
  for (const n of ['python-basics', 'balisong-y2k', 'cell']) {
    const ex = n === 'cell' ? { research: await read(`/tmp/claude-0/s/187930985799/scratchpad/lessons/${n}/brief.json`), lesson: await read(`/tmp/claude-0/s/187930985799/scratchpad/lessons/${n}/lesson.json`) } : await read(join(W, `docs/examples/${n}.json`));
    const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
    const r = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
    const file = r.content[0].text.match(/File: (\S+)/)?.[1];
    console.log(n, r.isError ?? 'ok', file);
    if (file) await copyFile(file, join(HERE, `${n}.html`));
  }
} finally { await client.close(); await rm(tmp, { recursive: true, force: true }); }
