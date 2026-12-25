// node t08-fuzz.mjs <n> [from]: odd lessons that keep the stated rules, through every tool of the new server; and those made
// for the older version, through both. Prints each refusal, crash, leftover of the page's reading, and odd word in a reply.
import { server } from './lib.mjs';
import { odd } from './odd.mjs';
import { readLesson } from './new/src/lesson/check.js';
const [n = 300, from = 1] = process.argv.slice(2).map(Number);
const S = { new: await server('new'), old: await server('old') };
const tally = {};
const note = (key, seed, more = '') => { const t = (tally[key] ??= { count: 0, first: [] }); t.count++; if (t.first.length < 4) t.first.push(`${seed} ${more}`.slice(0, 700)); };
const strange = /\bundefined\b|\[object|\bNaN\b(?! )|\bnull\b/;
let slow = 0;
for (let seed = from; seed < from + n; seed++) {
  for (const made of ['new', 'old']) {
    let g;
    try { g = await odd(seed, { which: made }); } catch (e) { note('GENERATOR', seed, e.stack); continue; }
    for (const which of made === 'new' ? ['new'] : ['old', 'new']) {
      const s = S[which];
      const saved = await s.call('save_research', g.brief);
      if (saved.refused) { note(`${made}->${which} save_research refused`, seed, `${g.about}: ${saved.text}`); continue; }
      const t0 = performance.now();
      const t = await s.call('teach', { research: saved.data.research, lesson: g.lesson });
      const took = performance.now() - t0;
      if (which === 'new' && took > slow) { slow = took; note('slowest so far', seed, `${took.toFixed(0)} ms ${g.about}`); }
      if (t.refused) { note(`${made}->${which} teach refused`, seed, `${g.about}: ${t.text}`); }
      else {
        note(`${made}->${which} taught`, seed);
        if (which === 'new') {
          const read = readLesson(t.data.lesson, { brief: t.data.brief });
          if (read.leftOut.length || read.problems.length || !read.lesson) note('PAGE LEAVES OUT', seed, JSON.stringify([read.leftOut, read.problems]));
          const plain = t.text.replace(JSON.stringify(g.lesson), '');
          if (strange.test(plain) && !strange.test(JSON.stringify([g.lesson, g.brief]))) note('ODD WORD in reply', seed, plain.match(/.{0,80}(?:undefined|\[object|NaN|null).{0,80}/)?.[0]);
          if (t.text.length > 12000) note('LONG reply', seed, `${t.text.length} ${g.about}`);
        }
      }
      const p = await s.call('practice', { research: saved.data.research, problems: g.problems, sources: g.sources });
      if (p.refused) note(`${made}->${which} practice refused`, seed, `${g.about}: ${p.text}`); else note(`${made}->${which} practised`, seed);
    }
  }
}
for (const [k, v] of Object.entries(tally).sort()) console.log(`${k}: ${v.count}\n${/taught|practised/.test(k) ? '' : v.first.map((x) => '    ' + x.replace(/\n/g, '\n      ')).join('\n')}`);
process.exit(0);
