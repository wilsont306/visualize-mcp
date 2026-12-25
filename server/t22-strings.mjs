// Parts sent as JSON text in place of JSON, as models sometimes do.
import { server, example } from './lib.mjs';
for (const which of ['new', 'old']) {
  const s = await server(which);
  const { research, lesson } = example(which, 'quicksort');
  const one = (r) => (r.refused ? 'REFUSED ' : 'taken ') + r.text.split('\n').slice(0, 4).join(' / ').slice(0, 330);
  const id = (await s.call('save_research', research)).data.research;
  console.log(`== ${which}`);
  console.log('research fields as text:', one(await s.call('save_research', { ...research, sources: JSON.stringify(research.sources) })));
  console.log('lesson as text:         ', one(await s.call('teach', { research: id, lesson: JSON.stringify(lesson) })));
  console.log('blocks as text:         ', one(await s.call('teach', { research: id, lesson: { ...lesson, blocks: JSON.stringify(lesson.blocks) } })));
  console.log('one block as text:      ', one(await s.call('teach', { research: id, lesson: { ...lesson, blocks: lesson.blocks.map((b, i) => (i ? b : JSON.stringify(b))) } })));
  console.log('questions as text:      ', one(await s.call('teach', { research: id, lesson: { ...lesson, blocks: lesson.blocks.map((b) => (b.questions ? { ...b, questions: JSON.stringify(b.questions) } : b)) } })));
  console.log('sources as "1"          ', one(await s.call('teach', { research: id, lesson: { ...lesson, blocks: lesson.blocks.map((b) => (b.sources ? { ...b, sources: b.sources.map(String) } : b)) } })));
  console.log('an answer as "1"        ', one(await s.call('teach', { research: id, lesson: { ...lesson, blocks: lesson.blocks.map((b) => (b.questions ? { ...b, questions: b.questions.map((q) => (typeof q.answer === 'number' ? { ...q, answer: String(q.answer) } : q)) } : b)) } })));
  s.restore();
}
process.exit(0);
