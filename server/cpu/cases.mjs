import { example } from '../lib.mjs';
import { big } from '../big.mjs';
const id = (n) => `r-${String(n).padStart(24, '0')}`;
export async function cases(which) {
  const seed = {};
  const list = [];
  const add = (name, method, params) => list.push({ name, method, params });
  const tool = (name, tool, args) => add(name, 'tools/call', { name: tool, arguments: args });
  let n = 0;
  const kept = (brief) => { const k = id(++n); seed[k] = brief; return k; };
  add('tools/list', 'tools/list', {});
  add('initialize', 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude', version: '1' } });
  tool('research_plan', 'research_plan', { topic: 'Why ice floats', kind: 'concept', ...(which === 'new' ? { minutes: 5, material: 'notes' } : {}) });
  const small = { topic: 'Why ice floats', kind: 'concept', summary: 'Ice is lighter than water.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/ice`, type: 'article', note: 'Says why.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about ice and water.`, sources: [i] })), misconceptions: [{ text: 'Ice is heavier than water.', sources: [1] }] };
  tool('save_research, small', 'save_research', small);
  tool('save_research, usual', 'save_research', example(which, 'python-basics').research);
  if (which === 'new') tool('save_research, own notes', 'save_research', example(which, 'photosynthesis-notes').research);
  const en = await big(which, { script: 'en' });
  const web = en.research(false);
  tool('save_research, largest', 'save_research', web);
  if (which === 'new') tool('save_research, largest, own notes', 'save_research', en.research(true));
  tool('teach, small', 'teach', { research: kept(small), lesson: { topic: 'Why ice floats', goal: 'Explain why ice floats.', blocks: [{ type: 'note', id: 'n', title: 'Ice is lighter', text: 'Ice takes more room than the water it came from, so it floats.', sources: [1] }] } });
  for (const name of ['quicksort', 'balisong-y2k', 'python-basics', ...(which === 'new' ? ['photosynthesis-notes'] : [])]) {
    const { research, lesson } = example(which, name);
    tool(`teach, ${name}`, 'teach', { research: kept(research), lesson });
  }
  const largest = kept(web);
  tool('teach, largest', 'teach', { research: largest, lesson: en.lesson });
  const zh = await big(which, { script: 'zh' });
  tool('teach, largest, Chinese', 'teach', { research: kept(zh.research(false)), lesson: zh.lesson });
  const p = (i) => ({ kind: 'number', q: `A tank holds ${100 + i} litres of water. How many litres of ice does it make when all of it freezes?`, answer: 100 + i + 9, tolerance: 1, unit: 'litres', hint: 'Ice takes about a tenth more room.', solution: ['Ice takes 9 percent more room.', 'So add 9 percent.'] });
  tool('practice, 1 problem', 'practice', { research: kept(small), problems: [p(1)], sources: [1] });
  tool('practice, 5 problems', 'practice', { research: kept(example(which, 'python-basics').research), problems: [1, 2, 3, 4, 5].map(p), sources: [1] });
  const bigSet = (await big(which, { script: 'en', blocks: ['practice'] })).lesson.blocks[0].problems.map((q) => { const clean = ({ diagram, highlight, hide, image, ...o }) => o; return { ...clean(q), ...(q.again ? { again: clean(q.again) } : {}) }; });
  tool('practice, largest', 'practice', { research: largest, problems: bigSet, sources: [1] });
  return { seed, list };
}
