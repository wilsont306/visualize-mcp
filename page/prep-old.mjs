// The version people have today (0.5.0, git archive of origin/main in old/) teaches its own lessons and makes a set of
// problems: what its tool results look like, to show them on the new page (a chat of last week, opened again).
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const W = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/page';
const OLD = join(HERE, 'old');
const need = createRequire(join(W, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const tmp = await mkdtemp(join(tmpdir(), 'whole-page-old-'));
const client = new Client({ name: 'whole-page-old', version: '0.0.0' });
const out = {};
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(OLD, 'src/server.js')], env: { ...getDefaultEnvironment(), TMPDIR: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
  console.log('server', client.getServerVersion());
  const { tools } = await client.listTools(); console.log(tools.map((t) => `${t.name} ${t._meta?.ui?.resourceUri ?? ''}`).join(' | '));
  for (const n of ['quicksort', 'balisong-y2k', 'python-basics']) {
    const ex = JSON.parse(await readFile(join(OLD, `docs/examples/${n}.json`), 'utf8'));
    const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
    if (saved.isError) { console.log(n, 'save_research', saved.content[0].text.slice(0, 300)); continue; }
    const args = { research: saved.structuredContent.research, lesson: ex.lesson };
    const result = await client.callTool({ name: 'teach', arguments: args });
    console.log(n, result.isError ?? 'ok', result.content[0].text.slice(0, 160).replace(/\n/g, ' | '), 'keys', Object.keys(result.structuredContent ?? {}).join(','));
    if (!result.isError) out[n] = { args, result };
    const problems = ex.lesson.blocks.find((b) => b.type === 'practice')?.problems;
    if (problems) { const a = { research: args.research, problems, sources: [1] }; const p = await client.callTool({ name: 'practice', arguments: a }); console.log(' practice', p.isError ?? 'ok', p.isError ? p.content[0].text.slice(0, 200) : ''); if (!p.isError) out[`${n}-practice`] = { args: a, result: p, page: 'practice' }; }
  }
  for (const name of ['teach', 'practice']) { const r = await client.readResource({ uri: tools.find((t) => t.name === name)._meta.ui.resourceUri }); await writeFile(join(HERE, `old-page-${name}.html`), r.contents[0].text); }
  await writeFile(join(HERE, 'taught-old.json'), JSON.stringify(out));
} finally { await client.close(); await rm(tmp, { recursive: true, force: true }); }
