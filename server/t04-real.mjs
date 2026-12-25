// Real lessons that a model wrote earlier, through the tools as they are now.
import { readFileSync } from 'node:fs';
import { server } from './lib.mjs';
const S = '/tmp/claude-0/s/187930985799/scratchpad';
const read = (p) => JSON.parse(readFileSync(`${S}/${p}`, 'utf8'));
export const real = [];
for (const n of ['area', 'cell', 'motor', 'pyramid', 'salt', 'sn2', 'sort']) try { real.push([`site ${n}`, read(`lessons/${n}/brief.json`), read(`lessons/${n}/lesson.json`)]); } catch (e) { console.log(n, e.message); }
for (const n of ['bowline', 'joins', 'tides']) { const d = read(`improve/make/${n}/lesson.json`); real.push([`made ${n}`, read(`improve/make/${n}/research.json`), d.lesson]); }
for (const [n, k] of [['a', 1], ['a', 2], ['a', 3], ['b', 1], ['b', 2], ['c', 1], ['c', 2]]) try { real.push([`claude ${n}${k}`, read(`whole/claude/lessons/${n}-brief.json`), read(`whole/claude/lessons/${n}-lesson-${k}.json`)]); } catch (e) { console.log(n, k, e.message); }
if (process.argv[1].endsWith('t04-real.mjs')) {
  for (const [name, brief, lesson] of real) {
    const s = await server('new');
    const b = brief.research ?? brief;
    const saved = await s.call('save_research', b);
    console.log(`\n######## ${name}: research ${JSON.stringify(b).length}, lesson ${JSON.stringify(lesson).length}, blocks ${lesson.blocks?.map((x) => x.type).join(' ')}`);
    if (saved.refused) { console.log('SAVE REFUSED', saved.text.slice(0, 600)); continue; }
    const t = await s.call('teach', { research: saved.data.research, lesson: lesson.lesson ?? lesson });
    console.log(t.refused ? `REFUSED ${t.text.slice(0, 1200)}` : t.text.split('\n').filter((l) => !/^(Tutor|The page opens|The page marks|Blocks:|Lesson:)/.test(l)).join('\n'));
  }
  process.exit(0);
}
