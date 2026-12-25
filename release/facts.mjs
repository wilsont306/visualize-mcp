// Facts for the notes, each one run.
import { readFileSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { stdio, hello, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const ex = (v, n) => JSON.parse(readFileSync(`${W}/ex/${v}/${n}.json`, 'utf8'));
const old = await import(`${W}/tree-old/src/research/brief.js`), now = await import(`${W}/tree-new/src/research/brief.js`);
const skill = ex('new', 'balisong-y2k').research; const { references, ...bare } = skill;
console.log('a skill with no pro video: 0.5.0 says', JSON.stringify(old.checkBrief(ex('old', 'balisong-y2k').research && (({ references: r, ...b }) => b)(ex('old', 'balisong-y2k').research))), '| new says', JSON.stringify(now.checkBrief(bare)));
// research on one's own computer after the server has stopped
for (const [name, tree] of [['0.5.0', 'tree-old'], ['new', 'tree-new']]) {
  const home = mkdtempSync(`${W}/out/home-`);
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: '' , TMPDIR: home }; delete env.XDG_DATA_HOME; delete env.LEARN_DATA_DIR;
  const a = stdio('node', [`${W}/${tree}/src/server.js`], { env }); await hello(a);
  const e = ex(name === 'new' ? 'new' : 'old', 'quicksort');
  const s = await tool(a, 'save_research', e.research); await a.close?.();
  const b = stdio('node', [`${W}/${tree}/src/server.js`], { env }); await hello(b);
  const t = await tool(b, 'teach', { research: s.structuredContent.research, lesson: e.lesson });
  console.log(`${name}: research after a restart of the local server: ${t.isError ? 'gone' : 'there'}: ${t.content[0].text.slice(0, 140).replace(/\n/g, ' / ')}`);
  if (name === 'new') {
    const dir = join(home, '.local/share/learn-mcp'); for (const f of readdirSync(dir)) console.log('   kept in', join('~/.local/share/learn-mcp', f), (statSync(join(dir, f)).mode & 0o777).toString(8), 'folder', (statSync(dir).mode & 0o777).toString(8));
    for (const args of [{ topic: 'Quicksort', kind: 'algorithm' }, { topic: 'Quicksort', kind: 'algorithm', minutes: 5 }, { topic: 'Photosynthesis', kind: 'concept', material: 'notes' }]) { const p = await tool(b, 'research_plan', args); console.log(`--- research_plan ${JSON.stringify(args)}\n${p.content[0].text.slice(0, 900)}`); }
  }
  await b.close?.(); rmSync(home, { recursive: true, force: true });
}
process.exit(0);
