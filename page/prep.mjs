// Starts the server of the checked-out version once (stdio), reads the page it serves, and teaches every lesson I use.
// Writes page.html, csp.json and taught.json here. No browser.
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const W = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const need = createRequire(join(W, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const HERE = '/tmp/claude-0/s/187930985799/scratchpad/whole/page';
const tmp = await mkdtemp(join(tmpdir(), 'whole-page-'));
const client = new Client({ name: 'whole-page', version: '0.0.0' });
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(W, 'src/server.js')], env: { ...getDefaultEnvironment(), TMPDIR: tmp, LEARN_DATA_DIR: join(tmp, 'research') } }));
  const { tools } = await client.listTools();
  const page = {};
  for (const name of ['teach', 'practice']) {
    const r = await client.readResource({ uri: tools.find((t) => t.name === name)._meta.ui.resourceUri });
    page[name] = r.contents[0].text;
    await writeFile(join(HERE, `page-${name}.html`), r.contents[0].text);
    await writeFile(join(HERE, `csp-${name}.json`), JSON.stringify(r.contents[0]._meta.ui, null, 1));
  }
  const taught = {};
  const teach = async (name, research, lesson, tool = 'teach') => {
    const saved = await client.callTool({ name: 'save_research', arguments: research });
    if (saved.isError) return console.log(name, 'save_research REFUSED', saved.content?.[0]?.text.slice(0, 600));
    const id = saved.structuredContent.research;
    const args = tool === 'teach' ? { research: id, lesson } : { research: id, ...lesson };
    const result = await client.callTool({ name: tool, arguments: args });
    if (result.isError) return console.log(name, tool, 'REFUSED', result.content?.[0]?.text.slice(0, 900));
    taught[name] = { args, result, research };
    console.log(name, 'ok', result.content?.[0]?.text.slice(0, 200).replace(/\n/g, ' | '));
  };
  const read = async (f) => JSON.parse(await readFile(f, 'utf8'));
  for (const n of ['quicksort', 'balisong-y2k', 'python-basics', 'photosynthesis-notes']) { const ex = await read(join(W, `docs/examples/${n}.json`)); await teach(n, ex.research, ex.lesson); }
  for (const n of ['cell', 'sort', 'sn2', 'motor', 'area', 'salt', 'pyramid']) { const d = `/tmp/claude-0/s/187930985799/scratchpad/lessons/${n}`; await teach(n, await read(join(d, 'brief.json')), await read(join(d, 'lesson.json'))); }
  const qs = await read(join(W, 'docs/examples/quicksort.json'));
  const pics = {};
  for (const f of await readdir(join(W, 'docs/examples/scenes'))) pics[f.replace('.json', '')] = await read(join(W, 'docs/examples/scenes', f));
  // One lesson of all six pictures, with notes between.
  const blocks = [];
  for (const [k, p] of Object.entries(pics)) { blocks.push({ id: k, type: 'scene', title: `Picture ${k}`, picture: p, sources: [1] }); blocks.push({ id: `note-${k}`, type: 'note', title: `Note ${k}`, text: 'A few words between the pictures.', sources: [1] }); }
  await teach('scenes', qs.research, { topic: 'Six pictures', goal: 'See six things in 3D', level: 'beginner', keyPoints: ['One', 'Two'], blocks });
  await teach('mix', qs.research, { topic: 'A picture among the rest', goal: 'See one thing in 3D and answer', level: 'beginner', keyPoints: ['One', 'Two'], blocks: [
    { id: 'cone', type: 'scene', title: 'The cone and the can', picture: pics.cone, sources: [1] },
    ...qs.lesson.blocks,
    { id: 'cell', type: 'scene', title: 'Inside a leaf', picture: pics['plant-cell'], sources: [1] },
  ] });
  await writeFile(join(HERE, 'taught.json'), JSON.stringify(taught));
} finally {
  await client.close();
  await rm(tmp, { recursive: true, force: true });
}
