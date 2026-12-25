import { writeFileSync } from 'node:fs';
const research = process.argv[2], out = process.argv[3];
const x = { research, title: 'Practice: what a p-value says', sources: [1, 2, 3], problems: [
  { kind: 'number', q: 'You flip a coin 6 times and get 5 heads. Six flips can fall in 64 ways: one way gives 6 heads, and six ways give 5 heads. What is the p-value for 5 or more heads? (2 decimals)', answer: 0.11, tolerance: 0.005,
    wrong: [{ answer: 0.09, why: 'That is the share with 5 heads and no more. Results further out belong to it too.' }, { answer: 0.02, why: 'That is the share with 6 heads only. The result you saw has to be in it as well.' }, { answer: 0.83, why: 'That is 5 out of 6, the share of heads you saw. The question is how often chance gives that.' }],
    hint: 'Count the ways that are at least as far out as 5 heads.', solution: ['At least as far out as 5 heads: 5 heads or 6 heads.', 'That is 6 + 1 = 7 ways.', '7 of 64 ways: 7 / 64 = 0.11.', 'So a fair coin does this about 11 times in 100. That is not rare.'],
    again: { q: 'You flip a coin 5 times and get 5 heads. Five flips can fall in 32 ways. What is the p-value for 5 heads? (2 decimals)', answer: 0.03, tolerance: 0.005, solution: ['Nothing is further out than 5 heads, and one way gives it.', '1 / 32 = 0.03.'] } },
  { kind: 'choice', q: 'A town tries a new traffic light. The cars wait less than before, with p = 0.02. What does the 0.02 say?',
    options: ['The cars now wait 2 % less than they did before', 'A light that changes nothing would give such a drop 2 times in 100', 'The chance that the new light changes nothing is 2 in 100'], answer: 1,
    why: ['A p-value is not the size of the drop. It is about how often something comes up.', null, 'The 0.02 is worked out as if the light changed nothing. So it can not say how likely that is.'],
    hint: 'What do you suppose before you work out a p-value?', solution: ['Suppose that the new light changes nothing.', 'The waiting times still go up and down by chance.', 'Chance alone gives a drop this big, or a bigger one, 2 times in 100.'] },
  { kind: 'choice', q: 'Pill A shortens a cold by 10 minutes, p = 0.001. Pill B shortens it by 2 days, p = 0.04. Which pill has the bigger effect?',
    options: ['Pill A, because its p-value is smaller', 'Both the same, because both are below 0.05', 'Pill B, because its colds end 2 days sooner'], answer: 2,
    why: ['A small p-value says that chance rarely does this. It does not say how much was gained.', 'That line says nothing on how much shorter the colds are.', null],
    hint: 'Look at what a patient would notice.', solution: ['The effect is how much shorter the cold is: 10 minutes or 2 days.', 'Pill B wins by far.', 'The p-value of A is tiny, perhaps because very many people took it. Then even 10 minutes stand out from chance.'] },
  { kind: 'number', q: 'A die shows a six on both of 2 rolls. With a fair die, what is the p-value for two sixes in 2 rolls? (3 decimals)', answer: 0.028, tolerance: 0.001,
    wrong: [{ answer: 0.167, why: 'That is the share for one six in one roll. Here it has to happen twice.' }, { answer: 0.333, why: 'You added the two shares. Two things that both have to happen are multiplied.' }],
    hint: 'How many pairs can two dice rolls give?', solution: ['Two rolls give 6 x 6 = 36 pairs, all equally likely.', 'One of them is six and six, and nothing is further out.', '1 / 36 = 0.028. A fair die does this about 3 times in 100.'] },
] };
writeFileSync(out, JSON.stringify(x, null, 1)); console.log(JSON.stringify(x).length);
