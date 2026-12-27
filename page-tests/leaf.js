// A lesson with new cases enough for a short test at its end: the one on a student's own notes on photosynthesis
// (docs/examples), without the steps that take time to walk, and with two more to answer. Five of its steps ask, with a new
// case (`again`) for eight of the nine questions.
import assert from 'node:assert/strict';
import { load, now, press, at, checkAs } from './harness.js';

const why = (answer, ...texts) => texts.map((text, k) => (k === answer ? null : text));

const DARK = {
  type: 'quiz',
  id: 'night',
  title: 'What happens at night',
  summary: 'First things first.',
  sources: [3, 6],
  questions: [
    {
      kind: 'choice',
      q: 'The sun goes down. Which of the two runs out first?',
      options: ['The charged ATP', 'The CO₂ in the air'],
      answer: 0,
      why: why(0, '', 'The air is full of it, by night too.'),
      because: 'Only light charges ATP, and it is used up in a moment.',
      again: {
        q: 'The sun comes up. Which of the two starts first?',
        options: ['The building of sugar', 'The splitting of water'],
        answer: 1,
        why: why(1, 'It needs charged ATP and NADPH. Who charges them?', ''),
        because: 'Light splits water at once. Sugar has to wait until ATP and NADPH are charged.',
      },
    },
    {
      kind: 'order',
      q: 'The lamp fails. Put what happens in order.',
      items: ['No water is split', 'ATP runs out', 'No more sugar is built'],
      because: 'Splitting water needs light. It charges ATP, and building sugar needs charged ATP.',
      again: { q: 'The lamp goes on. Put what happens in order.', items: ['Water is split', 'ATP gets charged', 'Sugar is built'], because: 'It starts where the light comes in. Sugar needs what the light has charged.' },
    },
  ],
};
const COUNT = {
  type: 'practice',
  id: 'count',
  title: 'Count with the equation',
  summary: 'Six in, six out.',
  sources: [1, 5],
  problems: [
    {
      kind: 'number',
      q: 'One sugar C₆H₁₂O₆ takes in 6 CO₂. How many CO₂ go into 2 of them?',
      answer: 12,
      hint: 'Take one sugar at a time.',
      solution: ['One takes 6.', '2 × 6 = 12'],
      again: { q: 'With one sugar the plant gives off 6 O₂. How many O₂ come with 5 of them?', answer: 30, hint: 'Take one sugar at a time.', solution: ['One gives 6.', '5 × 6 = 30'] },
    },
    {
      kind: 'text',
      q: 'Which gas does the plant take in?',
      accept: ['CO₂', 'carbon dioxide'],
      hint: 'It holds one carbon atom.',
      solution: ['Sugar is built with the carbon of a gas in the air.', 'That gas is carbon dioxide, CO₂.'],
      again: { q: 'Which gas does the plant give off?', accept: ['oxygen', 'O₂'], hint: 'It was part of the water.', solution: ['Light splits the water.', 'Its hydrogen is kept, and its oxygen goes free.'] },
    },
    {
      kind: 'choice',
      q: 'How many carbon atoms does G3P have, if two of them can make one C₆H₁₂O₆?',
      options: ['2', '3', '6'],
      answer: 1,
      why: why(1, 'Two of them would bring only 4.', '', 'One of them would bring all 6.'),
      hint: 'Two of them bring all the carbon.',
      solution: ['C₆H₁₂O₆ has 6 carbon atoms.', '6 ÷ 2 = 3'],
      again: { q: 'A plant has built 4 G3P, each with 3 carbon atoms. How many CO₂ did that take?', options: ['4', '7', '12'], answer: 2, why: why(2, 'That is one for each G3P. How many carbon atoms does it have?', 'That is 4 + 3. Each of the 4 has 3.', ''), hint: 'Each CO₂ brings one carbon atom.', solution: ['4 × 3 = 12 carbon atoms', 'Each CO₂ brings 1, so 12 CO₂.'] },
    },
  ],
};

// The arguments of save_research, and the lesson.
export async function leaf() {
  const { research, lesson } = await load('photosynthesis-notes');
  const block = (id) => lesson.blocks.find((b) => b.id === id);
  return { research, lesson: { ...lesson, blocks: [block('big'), block('mark'), block('rooms'), DARK, block('exam'), COUNT] } };
}

// Answers the question on a card, right or wrong, without the page's word for which.
export async function give(card, q, right = true) {
  if (q.options) {
    const words = q.options[right ? q.answer : (q.answer + 1) % q.options.length];
    const at = await card.locator('.opt > span:nth-of-type(2)').evaluateAll((all, words) => all.findIndex((x) => x.textContent === words), words);
    return card.locator('.opt').nth(at).click();
  }
  if (q.kind === 'number' || q.kind === 'text') return card.locator('.answer').fill(right ? String(q.answer ?? q.accept[0]) : q.kind === 'number' ? '1' : 'chlorophyll');
  if (q.kind === 'label') {
    const names = { water: 'water', oxygen: 'oxygen', co2: 'CO₂', sugar: 'sugar' };
    for (const [k, part] of q.targets.entries()) await card.locator('select').nth(k).selectOption(names[part]);
    return;
  }
  const order = () => card.locator('.order-list .item').evaluateAll((items) => items.map((x) => x.childNodes[1].textContent));
  // Wrong: the last is brought to the top, and one more moved if that made it right.
  if (!right) {
    await card.locator('.order-list li').last().getByRole('button').first().click();
    if ((await order()).join() === q.items.join()) await card.locator('.order-list li').last().getByRole('button').first().click();
    return;
  }
  for (let k = 0; k < q.items.length; k++) for (let from = (await order()).indexOf(q.items[k]); from > k; from--) await card.locator('.order-list li').nth(from).getByRole('button').first().click();
}

// After a miss: through its hint, where it has one still to give, to the answer.
async function toAnswer(frame, b) {
  for (const name of ['Need a hint?', b.type === 'quiz' ? 'Show answer' : 'Show solution']) {
    const way = now(frame).getByRole('button', { name, exact: true });
    if (await way.isVisible()) await way.click();
  }
}

// Walks the lesson to its last card; missed: the questions got wrong, by their place in the lesson. Their review is right,
// but for those in again.
// sure: how sure they were of some of them, by the same places ('Sure', 'Not sure'). Of one that was right without it, they
// don't say why.
export async function walk(frame, lesson, missed = [], sure = {}, again = []) {
  await press(frame);
  let n = 0;
  for (const b of lesson.blocks) {
    const list = b.questions ?? b.problems;
    if (!list) await press(frame);
    for (const q of list ?? []) {
      const right = !missed.includes(n);
      await give(now(frame), q, right);
      if (sure[n]) await checkAs(frame, sure[n]);
      else await press(frame);
      n++;
      if (!right) await toAnswer(frame, b);
      else if (sure[n - 1] === 'Not sure') await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
      await press(frame);
    }
  }
  for (let id; /-review$/.test((id = await at(frame))); ) {
    const [, block, i] = id.match(/^step-(.+)-(\d+)-review$/);
    const b = lesson.blocks.find((x) => x.id === block);
    const q = (b.questions ?? b.problems)[i];
    const nth = lesson.blocks.slice(0, lesson.blocks.indexOf(b)).reduce((all, x) => all + (x.questions ?? x.problems ?? []).length, Number(i));
    const right = !again.includes(nth);
    await give(now(frame), { kind: q.kind, ...(q.again ?? q) }, right);
    await press(frame);
    if (!right) await toAnswer(frame, b);
    await press(frame);
  }
  assert.equal(await at(frame), 'step-recap');
}
