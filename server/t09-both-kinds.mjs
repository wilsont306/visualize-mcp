// A lesson with several slips at once: how many rounds until the server has named them all?
import { server, example } from './lib.mjs';
const s = await server('new');
const { research, lesson } = example('new', 'quicksort');
const id = (await s.call('save_research', research)).data.research;
const l = structuredClone(lesson);
console.log('blocks', l.blocks.map((b) => `${b.type}:${b.id}`).join(' '));
delete l.goal; // left out
l.topic = l.topic + ' and more'.repeat(20); // too long
const quiz = l.blocks.find((b) => b.type === 'quiz');
quiz.questions[0].answer = 9; // out of range
quiz.sources = [99]; // not in the research
l.blocks[0].note = 'x'; // a field it does not take
const r1 = await s.call('teach', { research: id, lesson: l });
console.log('\nround 1\n' + r1.text);
l.goal = lesson.goal; delete l.blocks[0].note;
const r2 = await s.call('teach', { research: id, lesson: l });
console.log('\nround 2 (with what round 1 named put right)\n' + r2.text);
// the same for save_research
const b = structuredClone(research);
delete b.summary; b.sources[0].url = 'www.example.org'; b.facts[0].sources = [77]; b.topic = 'x'.repeat(200); b.sources[1].type = 'website';
const s1 = await s.call('save_research', b);
console.log('\nsave_research, round 1\n' + s1.text);
b.summary = research.summary; b.sources[1].type = 'article';
const s2 = await s.call('save_research', b);
console.log('\nsave_research, round 2\n' + s2.text);
process.exit(0);
