// The student's own notes: every tool's reply, then practice on the same research; with fewer days than 30; and
// how the file with the notes stands on the disk.
import { server, example } from './lib.mjs';
import { statSync, readdirSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const { hostedStore } = await import(`${W}/new/src/store.js`);
const show = (name, r) => console.log(`\n==== ${name}${r.refused ? ' REFUSED' : ''}\n${r.text}`);
const dir = mkdtempSync(`${W}/keep-`);
const s = await server('new', { store: hostedStore({ dir, days: 7 }) });
show('research_plan with material', await s.call('research_plan', { topic: 'Photosynthesis: the two stages', kind: 'concept', material: 'slides' }));
const { research, lesson } = example('new', 'photosynthesis-notes');
const saved = await s.call('save_research', research);
show('save_research (7 days)', saved);
const id = saved.data.research;
const t = await s.call('teach', { research: id, lesson });
show('teach', t);
const p = await s.call('practice', { research: id, title: 'More on the two stages', sources: [1, 5], problems: [{ kind: 'number', q: 'A leaf splits 24 water molecules. How many oxygen molecules leave it?', answer: 12, unit: 'molecules', solution: ['Two water molecules give one oxygen molecule.', '24 / 2 = 12'], hint: 'How many water molecules make one oxygen?' }] });
show('practice', p);
console.log('\nkept:', Object.keys(p.data ?? {}), JSON.stringify(p.data ?? {}).length, 'characters to the page');
for (const f of readdirSync(dir)) console.log('file', f, (statSync(`${dir}/${f}`).mode & 0o777).toString(8), 'folder', (statSync(dir).mode & 0o777).toString(8), 'expires', JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).expires ?? '(none in the file)');
rmSync(dir, { recursive: true, force: true });
process.exit(0);
