// A set of problems from the real practice tool, for t38: number, words, choice, with units, drawings, a photo's place, hints.
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const W = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/page';
const need = createRequire(join(W, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const tmp = await mkdtemp(join(tmpdir(), 'whole-page-'));
const client = new Client({ name: 'whole-page', version: '0.0.0' });
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(W, 'src/server.js')], env: { ...getDefaultEnvironment(), TMPDIR: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
  const { tools } = await client.listTools();
  const t = tools.find((x) => x.name === 'practice');
  await writeFile(join(HERE, 'practice-schema.json'), JSON.stringify(t.inputSchema, null, 1));
  const ex = JSON.parse(await readFile(join(W, 'docs/examples/quicksort.json'), 'utf8'));
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const problems = ex.lesson.blocks.find((b) => b.type === 'practice').problems;
  console.log(JSON.stringify(problems).slice(0, 1500));
  const args = { research: saved.structuredContent.research, problems, sources: [1] };
  const result = await client.callTool({ name: 'practice', arguments: args });
  console.log(result.isError, result.content?.[0]?.text.slice(0, 1200));
  await writeFile(join(HERE, 'practiced.json'), JSON.stringify({ args, result }));
} finally { await client.close(); await rm(tmp, { recursive: true, force: true }); }
