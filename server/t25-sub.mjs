import { server } from './lib.mjs';
const s = await server('new');
const id = (await s.call('save_research', { topic: 'Water', kind: 'concept', summary: 'What water is.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about water.`, sources: [i] })), misconceptions: [{ text: 'Water is an element.', sources: [1] }] })).data.research;
for (const accept of [['H₂O'], ['CO₂'], ['10⁻³'], ['x²']]) {
  const r = await s.call('teach', { research: id, lesson: { topic: 'Water', goal: 'Write the formula.', blocks: [{ type: 'practice', id: 'p', title: 'Formula', sources: [1], problems: [{ kind: 'text', q: 'Write the formula.', accept, solution: ['Look at the parts.'] }] }] } });
  console.log(accept, r.refused ? 'REFUSED ' + r.text : 'taken; ' + (r.text.match(/^.*(?:accept|type|subscript|keyboard).*$/gim) ?? ['nothing said of it']).join(' / ').slice(0, 300));
}
process.exit(0);
