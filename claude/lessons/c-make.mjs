import { writeFileSync } from 'node:fs';
const research = process.argv[2], out = process.argv[3];
const ways = [1, 10, 45, 120, 210, 252, 210, 120, 45, 10, 1];
const h = (n) => Math.max(1, Math.round((n / 252) * 800) / 10);
const lesson = {
  topic: 'What a p-value is',
  level: 'beginner',
  goal: 'Say in your own words what a p-value tells you, and what it does not.',
  keyPoints: [
    'A p-value says how often chance alone would give a result at least this far out.',
    'It is worked out as if nothing special were going on. So it does not say how likely that is.',
    'A small p-value does not mean a big effect.',
  ],
  blocks: [
    { type: 'quiz', id: 'guess', title: 'Nine heads in ten flips', summary: 'Guess first: how rare is that?', sources: [2, 3], questions: [
      { kind: 'predict', q: 'A friend flips a coin 10 times and gets 9 heads. How often does a fair coin give 9 or more heads in 10 flips?',
        options: ['About 1 time in 10', 'About 1 time in 100', 'About 1 time in 1,000'], answer: 1,
        why: ['Even 8 or more heads come less often than that.', null, 'That is about how often all 10 are heads.'],
        because: 'Ten flips can fall in 1,024 ways. Only 11 of them have 9 or 10 heads, and that is about 1 in 100.',
        hint: 'All ten heads come once in 1,024 tries. Nine heads can come about in ten ways: the one tail can be any of the flips.' },
    ] },
    { type: 'diagram', id: 'runs', title: 'What a fair coin does by chance', summary: 'See where nine heads would lie', view: [200, 118], sources: [1, 3],
      text: 'Say the coin is fair. Flip it 10 times, count the heads, and start again, many times over. Most runs end near 5 heads. The dark bars are the runs at least as far out as 9 heads: about 1 in 100, or 0.01. Books call this share the p-value. It starts from a fair coin. So it can not tell you how likely it is that the coin is fair.',
      shapes: [
        ...ways.map((n, i) => ({ kind: 'rect', id: `heads-${i}`, at: [8 + 17 * i, Math.round((96 - h(n)) * 10) / 10], size: [14, h(n)], style: i >= 9 ? 'filled' : 'shaded' })),
        { kind: 'path', id: 'floor', points: [[4, 96], [196, 96]] },
      ],
      labels: [
        ...ways.map((n, i) => ({ on: `heads-${i}`, text: i === 0 ? '0' : String(i), side: 'below' })),
      ],
      ask: ['Why do some people also count the runs with 0 or 1 heads?', 'Where does the line at 0.05 come from?'] },
    { type: 'quiz', id: 'new-case', title: 'A plant food with p = 0.03', summary: 'Say what the number means', sources: [1, 2], questions: [
      { kind: 'choice', q: 'Plants with a new food grew taller than plants without it, with p = 0.03. Which sentence is right?',
        options: [
          'The chance that the food does nothing is 3 in 100.',
          'The food has a big effect, because 0.03 is a small number.',
          'If the food did nothing, a gap this big would come up 3 times in 100.',
        ], answer: 2,
        why: ['The number is worked out as if the food did nothing. Can it then say how likely that is?', 'A tiny gap can give a small p-value too, when there are very many plants.', null],
        because: 'A p-value starts from "nothing special is going on" and says how often chance alone gives a result at least this far out.',
        hint: 'What was supposed about the coin before the share was counted?',
        again: { q: 'Runners with a new shoe were faster than runners without it, with p = 0.40. Which sentence is right?',
          options: [
            'If the shoe did nothing, a gap this big would come up 40 times in 100.',
            'The chance that the shoe does nothing is 40 in 100.',
            'The shoe does nothing, because 0.40 is a big number.',
          ], answer: 0,
          why: [null, 'The number is worked out as if the shoe did nothing. Can it then say how likely that is?', 'Chance could have made this gap. That does not show that the shoe did not.'],
          because: 'A big p-value says that chance alone often gives a gap like this. It does not prove that nothing is there.' } },
    ] },
  ],
};
writeFileSync(out, JSON.stringify({ research, lesson }, null, 1));
console.log('letters', JSON.stringify({ research, lesson }).length); for (const b of lesson.blocks) console.log(b.id, b.type, (b.text ?? '').length, (b.summary ?? '').length);
