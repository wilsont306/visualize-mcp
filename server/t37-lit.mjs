// Ordinary problems on a drawing whose given number stands on the lit part and equals the answer; and two more typed
// questions on lettered or named parts. For each: what teach says, and again after doing exactly what it asks.
import { server } from './lib.mjs';
const s = await server('new');
const id = (await s.call('save_research', { topic: 'Forces', kind: 'concept', summary: 'Push and pull.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about forces.`, sources: [i] })), misconceptions: [{ text: 'The bigger one pushes harder.', sources: [1] }] })).data.research;
const push = { type: 'diagram', id: 'd', title: 'Hand and wall', step: false, view: [120, 60], shapes: [{ id: 'wall', kind: 'rect', at: [80, 5], size: [10, 50] }, { id: 'push', kind: 'arrow', points: [[30, 30], [78, 30]] }, { id: 'hand', kind: 'circle', at: [20, 30], r: 8 }], labels: [{ on: 'push', text: '20 N' }, { on: 'wall', text: 'wall' }, { on: 'hand', text: 'hand' }] };
const angles = { type: 'diagram', id: 'd', title: 'A triangle', step: false, view: [120, 80], shapes: [{ id: 'side', kind: 'path', closed: true, points: [[10, 70], [110, 70], [30, 10]] }, { id: 'p', kind: 'circle', at: [16, 66], r: 2 }, { id: 'q', kind: 'circle', at: [104, 67], r: 2 }, { id: 'r', kind: 'circle', at: [31, 15], r: 2 }], labels: [{ on: 'p', text: 'P' }, { on: 'q', text: 'Q' }, { on: 'r', text: 'R' }] };
const lesson = (d, problem) => ({ topic: 'Forces', goal: 'Say how hard the wall pushes back.', blocks: [{ type: 'practice', id: 'p1', title: 'Try it', sources: [1], problems: [{ solution: ['Look at the drawing.'], ...problem }] }, d] });
for (const [name, d, p, fix] of [
  ['the wall pushes back as hard, arrow lit', push, { kind: 'number', q: 'The lit arrow is the push of the hand on the wall. How hard does the wall push back, in newtons?', answer: 20, unit: 'N', diagram: 'd', highlight: ['push'] }, { hide: ['push'] }],
  ['the same, nothing lit', push, { kind: 'number', q: 'The hand pushes the wall. How hard does the wall push back, in newtons?', answer: 20, unit: 'N', diagram: 'd' }],
  ['the smallest corner, by its letter', angles, { kind: 'text', q: 'Which corner has the smallest angle? Type its letter.', accept: ['Q', 'corner Q'], diagram: 'd' }, { hide: ['q'] }],
]) {
  const r = await s.call('teach', { research: id, lesson: lesson(d, p) });
  console.log(`\n== ${name}\n${r.refused ? r.text : 'taken; ' + (r.text.split('\n').find((l) => /right answer of/.test(l)) ?? 'nothing said of it')}`);
  if (fix && r.refused) { const again = await s.call('teach', { research: id, lesson: lesson(d, { ...p, ...fix }) }); console.log(`after doing that: ${again.refused ? again.text : 'taken; the drawing then reads ' + d.labels.map((l) => (fix.hide.includes(l.on) ? '?' : l.text)).join(', ')}`); }
}
process.exit(0);
