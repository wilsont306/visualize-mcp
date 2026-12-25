// The six 3D examples through the scene checks and the author's helpers, and then with random slips: crashes, time, and
// whether what checkWords takes is also taken by the lesson check.
import { readFileSync, readdirSync } from 'node:fs';
import { rng } from './odd.mjs';
import { checkScene } from './new/src/scene/check.js';
import { checkWords } from './new/src/scene/words.js';
import * as author from './new/src/scene/author.js';
import { checkLesson, readLesson } from './new/src/lesson/check.js';
import { secondsOf } from './new/src/lesson/time.js';
import { hardSentences } from './new/src/lesson/plain.js';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const dir = `${W}/new/docs/examples/scenes`;
const scenes = readdirSync(dir).map((f) => [f, JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))]);
const all = (scene) => { const m = author.mended(scene); const out = { problems: m.problems.length, did: m.did.length }; if (m.m && !m.problems.length) { out.opened = author.opened(m.m); out.arrows = author.arrows(m.m); out.understood = author.understood(m.m); } return out; };
const lesson = (picture) => ({ topic: 't', goal: 'g', blocks: [{ type: 'scene', id: 's', title: 't', picture }] });
for (const [f, s] of scenes) {
  const t = performance.now(); const c = checkScene(s); const took = performance.now() - t;
  const o = all(s);
  console.log(`${f.padEnd(16)} problems ${c.problems.length} notes ${c.notes.length} ${took.toFixed(0)} ms; author: ${o.problems} problems, ${o.did} put right; lesson check: ${checkLesson(lesson({ v: 1, ...s })).length}; ${secondsOf(lesson(s)).all.toFixed(0)} s`);
}
const walk = (v, path = [], out = []) => { if (Array.isArray(v)) v.forEach((x, i) => { out.push([...path, i]); walk(x, [...path, i], out); }); else if (v && typeof v === 'object') for (const k of Object.keys(v)) { out.push([...path, k]); walk(v[k], [...path, k], out); } return out; };
const get = (o, p) => p.reduce((x, k) => x?.[k], o);
const JUNK = [null, '', ' ', 0, -1, 0.001, 1e6, 99999, true, 'x', 'constructor', '__proto__', [], {}, [1], [1, 2], [[0, 0], [1, 1]], 'y'.repeat(400), { '__proto__x': 1 }, NaN];
const crashes = new Map(); let slow = [0, '']; let kept = 0, refused = 0;
const n = Number(process.argv[2] ?? 3000);
for (let seed = 1; seed <= n; seed++) {
  const r = rng(seed * 31337); const pick = (l) => l[Math.floor(r() * l.length)];
  const [f, s] = pick(scenes); const g = structuredClone(s); const slips = [];
  for (let k = 1 + Math.floor(r() * 3); k > 0; k--) {
    const p = pick(walk(g)); if (!p) continue; const t = get(g, p.slice(0, -1)); if (t == null) continue; const key = p.at(-1);
    const how = pick(['drop', 'junk', 'junk', 'twice', 'scale']);
    if (how === 'drop') { Array.isArray(t) ? t.splice(key, 1) : delete t[key]; } else if (how === 'junk') t[key] = structuredClone(pick(JUNK)); else if (how === 'twice') { if (Array.isArray(t)) t.push(structuredClone(t[key])); } else if (typeof t[key] === 'number') t[key] *= pick([-1, 0, 0.01, 3, 100]);
    slips.push(`${how} ${p.join('.')} -> ${JSON.stringify(get(g, p))?.slice(0, 50)}`);
  }
  const t0 = performance.now();
  for (const [name, fn] of [['checkWords', () => checkWords(g)], ['checkScene', () => checkScene(g)], ['author', () => all(g)], ['lesson', () => { const l = lesson(g?.v === undefined ? { v: 1, ...g } : g); const p = checkLesson(l); if (!p.length) { kept++; readLesson(l); secondsOf(l); hardSentences(l, {}); } else refused++; }]])
    try { fn(); } catch (e) { const key = `${name}: ${e.message.slice(0, 90)} @ ${e.stack.split('\n')[1]?.trim().replace(/file:.*\/src\//, '')}`; const c = crashes.get(key) ?? { n: 0, first: `${seed} ${f} ${slips.join(' | ')}` }; c.n++; crashes.set(key, c); }
  const took = performance.now() - t0; if (took > slow[0]) slow = [took, `${seed} ${f} ${slips.join(' | ')}`];
}
console.log(`\n${n} with slips: ${kept} taken by the lesson check, ${refused} refused; slowest ${slow[0].toFixed(0)} ms (${slow[1]})`);
for (const [k, c] of crashes) console.log(`CRASH ${c.n} × ${k}\n    ${c.first}`);
if (!crashes.size) console.log('no crash');
process.exit(0);
