// node t11-mutate.mjs <n> [from]: an odd right lesson (or research) with 1 to 4 slips put in at random places. Looks for:
// a crash or an answer that is no refusal in words; a slip that is taken; a slip the reply does not name, which only
// comes out in a later round; a lesson the server takes and the page reads with something left out.
import { server } from './lib.mjs';
import { odd, rng } from './odd.mjs';
import { readLesson, cleanLesson } from './new/src/lesson/check.js';
const [n = 300, from = 1] = process.argv.slice(2).map(Number);
const s = await server('new');
const tally = {};
const note = (key, seed, more = '', keep = 6) => { const t = (tally[key] ??= { count: 0, first: [] }); t.count++; if (t.first.length < keep) t.first.push(`${seed} ${more}`.slice(0, 600)); };
const walk = (v, path = [], out = []) => { if (Array.isArray(v)) v.forEach((x, i) => { out.push([...path, i]); walk(x, [...path, i], out); }); else if (v && typeof v === 'object') for (const k of Object.keys(v)) { out.push([...path, k]); walk(v[k], [...path, k], out); } return out; };
const get = (o, p) => p.reduce((x, k) => x?.[k], o);
const set = (o, p, v) => { const t = get(o, p.slice(0, -1)); if (Array.isArray(t) && v === undefined) t.splice(p.at(-1), 1); else if (v === undefined) delete t[p.at(-1)]; else t[p.at(-1)] = v; };
const JUNK = [null, '', '   ', 0, -1, 1.5, 1e9, true, 'x', [], {}, ['x'], 'y'.repeat(5000), '\u200b', '\u202e', [[1, 2]], 'constructor', '__proto__', { toString: 1 }, Number.MAX_SAFE_INTEGER];
for (let seed = from; seed < from + n; seed++) {
  const r = rng(seed * 7919);
  const pick = (l) => l[Math.floor(r() * l.length)];
  const g = await odd(seed);
  const onBrief = r() < 0.25;
  const whole = structuredClone(onBrief ? g.brief : g.lesson);
  const slips = [];
  for (let k = 1 + Math.floor(r() * 4); k > 0; k--) {
    const p = pick(walk(whole));
    if (!p || get(whole, p.slice(0, -1)) == null) continue;
    const was = get(whole, p);
    const how = pick(['drop', 'junk', 'twice', 'extra', 'long']);
    if (how === 'drop') set(whole, p, undefined);
    else if (how === 'junk') { const j = structuredClone(pick(JUNK)); if (JSON.stringify(j) === JSON.stringify(was)) continue; set(whole, p, j); }
    else if (how === 'twice') { const t = get(whole, p.slice(0, -1)); if (!Array.isArray(t)) continue; t.push(structuredClone(was)); }
    else if (how === 'extra') { if (!was || typeof was !== 'object' || Array.isArray(was)) continue; was[pick(['foo', 'note', 'caption', 'sources', 'text', 'title', 'image'])] ??= 'x'; }
    else if (how === 'long') { if (typeof was !== 'string') continue; set(whole, p, was + ' more'.repeat(200)); }
    slips.push(`${how} ${p.join('.')}${how === 'junk' ? ' = ' + JSON.stringify(get(whole, p))?.slice(0, 40) : ''}`);
  }
  if (!slips.length) continue;
  const saved = await s.call('save_research', onBrief ? whole : g.brief);
  if (!saved.raw.result) { note('NO RESULT (error)', seed, `${slips} ${JSON.stringify(saved.raw).slice(0, 400)}`); continue; }
  if (saved.refused) { if (!onBrief) note('RIGHT RESEARCH REFUSED', seed, saved.text); else note('research refused', seed, '', 0); if (!/^(Input validation error|Research not saved)/.test(saved.text)) note('REFUSED IN OTHER WORDS', seed, saved.text); if (saved.text.length > 6000) note('LONG refusal', seed, `${saved.text.length}`); continue; }
  if (onBrief) note('research with slips taken', seed, slips.join(' | '), 400);
  const t = await s.call('teach', { research: saved.data.research, lesson: onBrief ? g.lesson : whole });
  if (!t.raw.result) { note('NO RESULT (error)', seed, `${slips} ${JSON.stringify(t.raw).slice(0, 400)}`); continue; }
  if (t.refused) {
    if (onBrief) continue; // a source it cites has gone, for one
    note('lesson refused', seed, '', 0);
    if (!/^(Input validation error|Lesson refused)/.test(t.text)) note('REFUSED IN OTHER WORDS', seed, t.text);
    if (t.text.length > 6000) note('LONG refusal', seed, `${t.text.length} ${slips.join(' | ')}`);
    continue;
  }
  if (!onBrief) note('lesson with slips taken', seed, slips.join(' | '), 400);
  const read = readLesson(t.data.lesson, { brief: t.data.brief });
  if (read.leftOut.length || read.problems.length || !read.lesson) note('PAGE LEAVES OUT', seed, `${slips.join(' | ')} ${JSON.stringify([read.leftOut, read.problems])}`);
}
for (const [k, v] of Object.entries(tally).sort()) console.log(`${k}: ${v.count}\n${v.first.map((x) => '    ' + x.replace(/\n/g, '\n      ')).join('\n')}`);
process.exit(0);
