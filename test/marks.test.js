// What the student reads has full stops and commas, as one would say it to a friend. What the model is told of that, what
// is mended before the page shows it (src/lesson/signs.js), and what the result names for the writer (src/lesson/marks.js).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { hostedStore } from '../src/store.js';
import { checkLesson, cleanBrief, cleanLesson, LIMITS, readLesson } from '../src/lesson/check.js';
import { isMany, markNotes, marksLeft } from '../src/lesson/marks.js';
import { languageOf, mendSigns } from '../src/lesson/signs.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const EXAMPLES = Object.fromEntries(await Promise.all(['balisong-y2k', 'quicksort', 'python-basics', 'photosynthesis-notes'].map(async (name) => [name, await load(name)])));
const QUICK = EXAMPLES.quicksort;
const TEST = await load('photosynthesis-test');
const copy = (x) => structuredClone(x);

// They are there before any test is, so that after() can close them even when no test here has the name asked for.
const client = new Client({ name: 'learn-marks-test', version: '0.0.0' });
{
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>', fetch: async () => { throw new Error('offline'); } })()).connect(a);
  await client.connect(b);
}
after(() => client.close());
const { tools } = await client.listTools();
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
};
const research = (await call('save_research', QUICK.research)).data.research;

// A lesson of notes, in English for whoever reads the language from the whole of it.
const PLAIN = 'The ball in the middle is the carbon. It can hold four hands, and all of them are taken.';
const notes = (...texts) => ({ topic: 'How it works', goal: 'Say how it works.', blocks: [PLAIN, ...texts].map((text, i) => ({ type: 'note', id: `n${i}`, title: 'A note', text, sources: [1] })) });
const left = (...texts) => marksLeft(notes(...texts)).map(({ where, what }) => [Number(where.match(/\d+/)[0]) - 1, ...what]);

// ---- What is mended, and to what ------------------------------------------------------------------------------------

const MENDED = {
  'a dash before a whole sentence becomes a full stop': [
    ['The heart is a pump — it squeezes, and blood moves.', 'The heart is a pump. It squeezes, and blood moves.'],
    ['A magnet pushes the wire — so the loop turns.', 'A magnet pushes the wire. So the loop turns.'],
    ['The bond is polar – chlorine pulls harder.', 'The bond is polar. Chlorine pulls harder.'],
    ['Press the key - the pins lift.', 'Press the key. The pins lift.'],
    ["It's not magic — it's physics.", "It's not magic. It's physics."],
    ['Hydrogen bonds hold it — they are weak one by one, strong together.', 'Hydrogen bonds hold it. They are weak one by one, strong together.'],
    ['The coil turns — when the current stops, it stops too.', 'The coil turns. When the current stops, it stops too.'],
    ['`git log --oneline` shows one line — try it.', '`git log --oneline` shows one line. Try it.'],
    ['Plants need three things — light, water and air.', 'Plants need three things. Light, water and air.'],
    ['Guess first — what does a sorted list do?', 'Guess first. What does a sorted list do?'],
  ],
  'and before anything else a comma': [
    ['He was born in 1879 — the year Edison lit his lamp.', 'He was born in 1879, the year Edison lit his lamp.'],
    ['Every wave has a height — the amplitude.', 'Every wave has a height, the amplitude.'],
    ['Water boils at 100 °C — at sea level.', 'Water boils at 100 °C, at sea level.'],
    ['The cell has a wall — which keeps it stiff.', 'The cell has a wall, which keeps it stiff.'],
    ['Slow it down — then try again.', 'Slow it down, then try again.'],
    ['When the gate opens — the ions rush in.', 'When the gate opens, the ions rush in.'],
    ['Is the pivot in place — or only near it?', 'Is the pivot in place, or only near it?'],
    ['The bigger the pull — the longer the spring.', 'The bigger the pull, the longer the spring.'],
    ['Balisong — the Y2K rollover', 'Balisong, the Y2K rollover'],
    ['The answer is — water.', 'The answer is water.'],
  ],
  'two dashes round some words become two commas, or brackets when the words have commas or are a sentence': [
    ['The nucleus — a small bag in the middle — keeps the recipes.', 'The nucleus, a small bag in the middle, keeps the recipes.'],
    ['Temperature — 37 °C — is just right.', 'Temperature, 37 °C, is just right.'],
    ['World War I (1914–1918) — the first war with tanks — killed millions.', 'World War I (1914–1918), the first war with tanks, killed millions.'],
    ['Ribosomes — not the nucleus — build proteins.', 'Ribosomes, not the nucleus, build proteins.'],
    ['The proteins — enzymes, hormones and antibodies — are folded here.', 'The proteins (enzymes, hormones and antibodies) are folded here.'],
    ['Pick a pivot—any item will do—and move the smaller items to its left.', 'Pick a pivot (any item will do) and move the smaller items to its left.'],
    ['If the price rises — people see it, of course — they buy less.', 'If the price rises (people see it, of course), they buy less.'],
    ['Turn left (the short way — trust me) and stop.', 'Turn left (the short way, trust me) and stop.'],
    ['The nucleus - a small bag in the middle - keeps the recipes.', 'The nucleus, a small bag in the middle, keeps the recipes.'],
  ],
  'both dashes of such a pair go, or none, also after a formula, a letter or a sum': [
    ['H⁺ — a bare proton — goes through.', 'H⁺, a bare proton, goes through.'],
    ['Na⁺ — a bare ion — goes through.', 'Na⁺, a bare ion, goes through.'],
    ['OH⁻ — the base — takes it.', 'OH⁻, the base, takes it.'],
    ['Ca²⁺ – the signal – rushes in.', 'Ca²⁺, the signal, rushes in.'],
    ['CO₂ – a gas – leaves the leaf.', 'CO₂, a gas, leaves the leaf.'],
    ['x – the unknown – is 5.', 'x, the unknown, is 5.'],
    ['f′ — the slope — is zero there.', 'f′, the slope, is zero there.'],
    ["Ohm's law — V = IR — holds here.", "Ohm's law, V = IR, holds here."],
    ['big — bigger — biggest', 'big, bigger, biggest'],
  ],
  'two whole sentences never end up with a comma between them': [
    ['The war ended in 1945 — two bombs fell first.', 'The war ended in 1945. Two bombs fell first.'],
    ['The dose is 5 mg — ten is too much.', 'The dose is 5 mg. Ten is too much.'],
    ['Look! — it turns.', 'Look! It turns.'],
  ],
  'a name and the letter of an answer keep their capital': [
    ['Which one is right — A or B?', 'Which one is right, A or B?'],
    ['Which vitamin is it — A or D?', 'Which vitamin is it, A or D?'],
    ['The right answer is — A.', 'The right answer is A.'],
    ['Pick one — A is best.', 'Pick one, A is best.'],
    ['Your grade — A means very good — is on the back.', 'Your grade, A means very good, is on the back.'],
    ['The city — The Hague — is old.', 'The city, The Hague, is old.'],
    ['He wrote two plays — As You Like It and Hamlet.', 'He wrote two plays, As You Like It and Hamlet.'],
  ],
  'the number of a step or a part ends in a full stop': [
    ['Step 2 — Add salt', 'Step 2. Add salt'],
    ['Step 2 – Add salt', 'Step 2. Add salt'],
    ['Step 2: Add salt', 'Step 2. Add salt'],
    ['Part A — A closer look', 'Part A. A closer look'],
    ['Part A: A closer look', 'Part A. A closer look'],
  ],
  'a colon between two whole sentences, or before a question, becomes a full stop': [
    ['Two things happen: the coil turns.', 'Two things happen. The coil turns.'],
    ['Here is what Python does: it takes the next number.', 'Here is what Python does. It takes the next number.'],
    ['Take care: some cells store full vesicles until a signal comes.', 'Take care. Some cells store full vesicles until a signal comes.'],
    ['Guess first: what does a sorted list do?', 'Guess first. What does a sorted list do?'],
    ['Do the left side with your hand: where does your palm face?', 'Do the left side with your hand. Where does your palm face?'],
  ],
  'and so does a semicolon between two things said': [
    ['The coil turns; the ring swaps the current.', 'The coil turns. The ring swaps the current.'],
    ['The coil turns; but only halfway.', 'The coil turns, but only halfway.'],
    ['Mix it, wait an hour; then bake it.', 'Mix it, wait an hour. Then bake it.'],
  ],
  'the name of a quantity keeps its small letter': [
    ['The loop runs n times — n is 5 here.', 'The loop runs n times. n is 5 here.'],
    ['Look at the drop: pH is lower inside.', 'Look at the drop. pH is lower inside.'],
  ],
};
for (const [name, cases] of Object.entries(MENDED)) {
  test(`mended, ${name}`, () => {
    for (const [said, now] of cases) {
      assert.equal(mendSigns(said), now);
      assert.equal(mendSigns(now), now, 'done again it changes nothing');
      // Only signs, spaces and the size of a letter change. No word goes missing and none comes in.
      const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}°]+/gu);
      assert.deepEqual(words(now), words(said));
    }
  });
}

const KEPT = {
  'a minus, a sum and a sign of taking away': ['Profit is revenue – costs.', 'The net force is thrust - drag.', 'Profit = revenue — costs.', 'At rest, 130 − 60 = 70 mL.', 'Work out n - 1 first.'],
  'a range, a bond and the way from one place to another': ['World War I (1914–1918) was long.', 'From 1914 — 1918 the war went on.', 'A C—C bond is strong, and so is C–Cl.', 'Open Monday – Friday.', 'It opens May — September.', 'The shop is open 9 am — 5 pm.', 'It goes from −70 mV — −55 mV in a moment.', 'The Paris – London train is fast.'],
  'a hyphen in a word': ['A left-hand rule for a well-known, two-pole motor.'],
  'code, with or without its backticks, and the options of a command': ['Run `git log -- file` to see it.', 'Run git log -- file to see it.', '`for x in y: print(x); z = 1` is one line.', 'def f(n): return n - 1', 'let x = 5; console.log(x);'],
  'web addresses': ['See https://example.org/a--b—c for more.', 'See www.example.org/a—b now.'],
  'what stands in quotes, as the student’s own notes do, and who said it': ['Your notes say “oxygen comes from CO₂ — always”, but it comes from water.', 'Your notes say "the pivot moves: it never stops". It does.', '“E pur si muove” — Galileo Galilei'],
  'a time, a ratio, a value after its name and a formula': ['It starts at 10:30 every day.', 'The ratio is 3:1 here.', 'Mass: 2 kg', 'Slope: Δy/Δx'],
  'a colon that leads up to something, which the writer has to say in another way': ['You will need: a rope, a post.', 'The question is: does it move?', 'The rule: the bigger the angle, the bigger the push.', 'Fruits: apples, pears; roots: carrots.', 'Na⁺ goes in; K⁺ goes out.'],
  'and a dash it is not sure of': ['Who wins — the magnet pulls harder?', 'One — two — three — four, and the coil turns.', 'tea - very hot', 'go – went – gone', 'big - bigger - biggest'],
  'a minus between words': [
    'Revenue - cost is the profit.', 'The mean - median is positive when the tail is on the right.', 'When demand - supply is above zero, the price goes up.', 'final speed - start speed is the change',
    'Net force is push - friction, and push - friction is 3 N.', 'We plot demand - supply.', 'Take the revenue - the cost.', 'revenue - cost - tax is the profit', 'Revenue – cost – tax',
  ],
  'a dash that joins two words': ['The supply — demand curve', 'Hardy—Weinberg', 'Hardy — Weinberg equilibrium', 'Paris—London', 'Acid—base reactions', 'He has red - green color blindness.', 'She is a five - year - old girl.'],
  'who speaks, where a line of talk begins with a dash': ['—Hola —dijo Juan— ¿qué tal?'],
  'a sentence with a mistake to find': ['Find the mistake: he go to school.'],
};
for (const [name, texts] of Object.entries(KEPT)) {
  test(`left as it is, ${name}`, () => {
    for (const text of texts) assert.equal(mendSigns(text), text);
  });
}

test('dashes go in languages where one is only a pause, and stay in others; colons and semicolons are mended in English alone', () => {
  const said = (language, text) => mendSigns(text, languageOf({ text: language }));
  const SPANISH = 'La mitocondria es la que da la energía del cuerpo, y el corazón la usa por la noche.';
  const GERMAN = 'Der Magnet drückt den Draht, und die Spule dreht sich, weil das Feld nicht ruht.';
  const POLISH = 'Serce to pompa. Krew płynie, gdy mięsień się kurczy, a potem wraca do płuc.';
  assert.equal(said(SPANISH, 'El corazón — una bomba — mueve la sangre.'), 'El corazón, una bomba, mueve la sangre.');
  assert.equal(said(GERMAN, 'Die Spule dreht sich — der Magnet drückt sie.'), 'Die Spule dreht sich, der Magnet drückt sie.');
  assert.equal(said(SPANISH, 'Hay dos cosas: la bobina gira.'), 'Hay dos cosas: la bobina gira.');
  assert.equal(said(POLISH, 'Serce — pompa.'), 'Serce — pompa.');
  assert.equal(said('心脏是一个泵。', '心脏——一个泵。'), '心脏——一个泵。');
});

// ---- In a lesson ----------------------------------------------------------------------------------------------------

test('a lesson is mended in all the student reads, questions and titles too, and not in what an answer is held against', () => {
  const DASH = 'The coil turns — it never stops.';
  const DOT = 'The coil turns. It never stops.';
  const lesson = {
    topic: 'Motors — the coil',
    goal: 'Say why the coil turns — and when.',
    keyPoints: [DASH],
    blocks: [
      { type: 'note', id: 'a', title: 'The coil — a loop', summary: DASH, text: `${PLAIN}\n\n${DASH}`, sources: [1] },
      { type: 'code', id: 'c', title: 'Code', code: 'x = a - b  # the coil — it turns\nprint("x: it; y")', task: 'run', sources: [1] },
      {
        type: 'practice', id: 'p', title: 'Try', sources: [1],
        problems: [
          { kind: 'text', q: DASH, accept: ['north — south', 'a: b; c'], solution: [DASH], hint: DASH, wrong: [{ answer: 'up — down', why: DASH }] },
          { kind: 'choice', q: DASH, options: ['It turns — it never stops', 'It stops'], answer: 0, why: [null, DASH], solution: [DASH] },
        ],
      },
    ],
  };
  const before = copy(lesson);
  const mended = [];
  const now = cleanLesson(lesson, [], mended);
  assert.deepEqual(lesson, before, 'the one given is not changed');
  assert.equal(now.topic, 'Motors, the coil');
  assert.equal(now.goal, 'Say why the coil turns, and when.');
  assert.deepEqual(now.keyPoints, [DOT]);
  assert.equal(now.blocks[0].title, 'The coil, a loop');
  assert.equal(now.blocks[0].summary, DOT);
  assert.equal(now.blocks[0].text, `${PLAIN}\n\n${DOT}`, 'a paragraph stays one');
  assert.equal(now.blocks[1].code, lesson.blocks[1].code);
  const [text, choice] = now.blocks[2].problems;
  assert.deepEqual([text.q, text.solution, text.hint, text.wrong[0].why], [DOT, [DOT], DOT, DOT]);
  assert.deepEqual([text.accept, text.wrong[0].answer], [['north — south', 'a: b; c'], 'up — down']);
  assert.deepEqual([choice.options, choice.why, choice.answer], [['It turns. It never stops', 'It stops'], [null, DOT], 0]);
  assert.ok(mended.includes('topic') && mended.includes('blocks[2].problems[0].wrong[0].why'), mended.join(', '));
  assert.ok(!mended.some((where) => /accept|answer|code/.test(where)));
  // The page does it once more to what the server has done.
  assert.deepEqual(cleanLesson(now), now);
});

// A drum on a board, which the poses name, with an arrow on it.
const drum = (names, says) => ({
  topic: 'The drum', goal: 'You see how the drum turns, and what it is that you push.',
  blocks: [{ type: 'rig', id: 'm', parts: [{ id: 'board', shape: 'box', size: [6, 0.4, 4] }, { id: 'solution', shape: 'cylinder', size: [1, 2, 1], parent: 'board', at: [0, 1.2, 0] }], keyframes: [{ t: 0, names }, { t: 1, names, move: [0, 0, 1], arrows: [{ on: 'solution', way: [1, 0, 0], says }] }] }],
});

test('the names in the picture of a 3D model are mended and read too, whatever the part is called', () => {
  const mended = [];
  const [model] = cleanLesson(drum({ solution: 'Salt water — it is warm' }, 'Push'), [], mended).blocks;
  assert.equal(model.keyframes[0].names.solution, 'Salt water. It is warm');
  assert.deepEqual(mended, ['blocks[0].keyframes[0].names.solution', 'blocks[0].keyframes[1].names.solution']);
  assert.deepEqual(marksLeft(drum({ solution: 'Salt water: warm' }, 'Push')).map(({ where, what }) => [where, ...what])[0], ['blocks[0].keyframes[0].names.solution', 'a colon']);
});

test('no lesson is refused for the letter that a mended dash adds to a text as long as it may be', () => {
  const says = 'The rod pushes—the pin moves';
  assert.equal(says.length, LIMITS.says);
  const given = drum({ solution: 'Drum' }, says);
  const lesson = cleanLesson(given);
  assert.equal(lesson.blocks[0].keyframes[1].arrows[0].says, 'The rod pushes. The pin moves');
  assert.deepEqual(checkLesson(lesson), []);
  // Nor does the page leave the arrow out, which gets the lesson so.
  for (const it of [given, lesson]) assert.deepEqual(readLesson(it).problems, []);
  assert.deepEqual(checkLesson(drum({ solution: 'Drum' }, `${says.replace('—', '. ')} so`)).length, 1, 'one too long in itself still is');
});

test('what a program prints stays as it is in the answers of a question about it, and the question itself is mended', () => {
  const options = ['tea - very hot', 'cup — it is hot', 'x: it; y'];
  const asks = (q, more) => ({ kind: 'choice', q, options, answer: 0, why: [null, 'No — it stops.', 'No.'], because: 'The loop ends — so it stops.', ...more });
  const lesson = { ...notes('The loop goes on, and it prints a line each time.'), topic: 'Loops' };
  lesson.blocks.push({ type: 'quiz', id: 'q', title: 'Q', sources: [1], questions: [
    asks('What does this print — and why?', { again: { q: 'What is the output of `f(2)`?', options, answer: 0, why: [null, 'No.', 'No.'], because: 'It is.' } }),
    asks('What is in the cup?'),
  ] });
  const [printed, other] = cleanLesson(lesson).blocks.at(-1).questions;
  assert.deepEqual([printed.q, printed.options, printed.again.options], ['What does this print, and why?', options, options]);
  assert.deepEqual([printed.why[1], printed.because], ['No. It stops.', 'The loop ends. So it stops.']);
  assert.equal(other.options[1], 'cup. It is hot');
  assert.deepEqual(marksLeft(lesson).filter((m) => /questions\[0\].*options/.test(m.where)), [], 'nor is it named');
});

test('of the research, what we say to the student is mended, and the name of a source never is', () => {
  const said = 'Keep the blade shut — it cuts you.';
  const brief = {
    topic: 'Knots — the bowline', kind: 'skill',
    sources: [{ id: 1, title: 'Knots: a guide — part 2', url: 'https://example.org/a—b', type: 'article', note: 'What the loop does — it holds.' }],
    references: [{ title: 'The bowline — slowly', url: 'https://example.org/v', source: 1, what: 'The loop closes — watch the tail.' }],
    safety: [{ text: said, sources: [1] }],
    corrections: [{ text: said, sources: [1] }],
  };
  const now = cleanBrief(brief);
  assert.equal(now.topic, brief.topic);
  assert.deepEqual([now.sources[0].title, now.sources[0].url], [brief.sources[0].title, brief.sources[0].url]);
  assert.equal(now.sources[0].note, 'What the loop does. It holds.');
  assert.deepEqual([now.references[0].title, now.references[0].what], ['The bowline — slowly', 'The loop closes. Watch the tail.']);
  assert.deepEqual([now.safety[0].text, now.corrections[0].text], ['Keep the blade shut. It cuts you.', 'Keep the blade shut. It cuts you.']);
});

// ---- What is left, and named ----------------------------------------------------------------------------------------

test('a colon in a sentence or a title, a semicolon, a dash, an exclamation mark and an emoji are named, once for each text', () => {
  const cases = [
    ['You will need: a rope, a post.', 'a colon'],
    ['The rule: the bigger the angle, the bigger the push.', 'a colon'],
    ['Quicksort: the pivot', 'a colon'],
    ['Fruits: apples, pears; roots: carrots.', 'a colon', 'a semicolon'],
    ['Na⁺ goes in; K⁺ goes out.', 'a semicolon'],
    ['One — two — three — four, and the coil turns.', 'a dash'],
    ['Now the coil turns!', 'an exclamation mark'],
    ['The coil turns 🎉', 'an emoji'],
  ];
  assert.deepEqual(left(...cases.map(([text]) => text)), cases.map(([, ...what], i) => [i, ...what]));
});

test('so are the phrases a machine is known by, in English', () => {
  const cases = [
    ['The heart is not just a pump but a drum.', 'not just a pump but'],
    ["Here's the catch. The ring turns too.", "Here's the catch"],
    ['Think of it as a queue.', 'Think of it as'],
    ['In essence, the coil is a magnet.', 'In essence'],
    ['Simply put, the coil turns.', 'Simply put'],
    ["Let's look at the coil.", "Let's"],
    ['The textbook calls this the axon.', 'textbook calls this'],
    ['Books call it a torque.', 'Books call it'],
    ['The ring is crucial here.', 'crucial'],
    ['We delve into the coil.', 'delve'],
    ['The key takeaway is the ring.', 'key takeaway'],
    ['Great, the coil turns.', 'Great,'],
  ];
  assert.deepEqual(left(...cases.map(([text]) => text)), cases.map(([, what], i) => [i, `"${what}"`]));
});

test('what is fine is not named', () => {
  const fine = [
    'It starts at 10:30, and the ratio is 3:1.', 'Mass: 2 kg', 'At rest: 130 − 60 = 70 mL.', 'Slope: Δy/Δx', 'H₀: the app makes no difference.',
    'The answer: `x = 5; y = 6`.', 'Your notes say "the pivot moves: it never stops".', '“E pur si muove” — Galileo Galilei', 'See https://example.org/a:b;c now.',
    'World War I (1914–1918) was long.', 'A C–C bond is strong.', 'Profit is revenue – costs.', 'Run git log -- file to see it.', 'for n in range(2, 5): print(n)',
    // Words that are a phrase only in another place.
    'The nucleus is not a pump.', 'It is not the blade but the handle that turns.', 'Not a list, just a line.', 'He lets the rope go.', 'The book calls to him.', 'The cook books calls for the shop.', 'Remember the tail.', 'Great circles cut the globe in half.',
    // The name of a film or a play, a step in code, and a sentence that only looks like a phrase.
    'He saw Star Wars: A New Hope in 1977.', 'He plays in Act 1, Scene 2: Verona.', 'for (i = 0; i < 3; i++)', 'print("a"); print("b")', 'lambda x: x + 1', 'A whale is not really a fish. It is a mammal.', '—Hola —dijo Juan— ¿qué tal?',
    // An exclamation mark that belongs to what is quoted or named.
    '¡Hola! ¿Qué tal?', 'The first program prints Hello, world!', 'Yahoo! was a big site.',
    'Here the thing turns.', 'We can think of nothing else.', 'In summary tables the rows are counted.', 'At the end of the day the shop shuts.', 'Here is the part that turns.', 'There are 5! ways, and n! for n things.',
  ];
  assert.deepEqual(left(...fine).map(([i, ...what]) => [fine[i], ...what]), []);
});

test('a dash that may be right, and an exclamation mark, are named, but no lesson is asked for again because of them', () => {
  const doubt = ['Revenue - cost is the profit.', 'Net force is push - friction, and push - friction is 3 N.', 'The supply — demand curve is new.', 'tea - very hot', 'go – went – gone', 'He has red - green color blindness.'];
  const lesson = notes(...doubt, ...Array(9).fill(0).map((_, i) => `Now coil ${i} turns!`));
  const found = marksLeft(lesson);
  assert.deepEqual(left(...doubt), doubt.map((_, i) => [i, 'a dash']));
  assert.equal(found.length, doubt.length + 9);
  assert.equal(isMany(found), false);
  assert.equal(isMany(marksLeft(notes(...Array(10).fill(0).map((_, i) => `The rule: a coil ${i}.`)))), true);
  // Greetings on cards and in answers are what is learned, and have the mark they have.
  const hello = ['¡Hola!', '¡Buenos días!', 'Guten Tag!', '¡Adiós!', '¡Hasta luego!', 'Good morning!'];
  const words = { ...notes('These are the words you say when you come in, and the ones for when you go.'), topic: 'Saying hello' };
  words.blocks.push({ type: 'cards', id: 'c', title: 'Hello', cards: hello.map((front) => ({ front, back: 'Hello there!' })), sources: [1] });
  words.blocks.push({ type: 'quiz', id: 'q', title: 'Q', sources: [1], questions: [{ kind: 'choice', q: 'What do you say in the morning?', options: hello, answer: 1, why: hello.map((_, i) => (i === 1 ? null : 'That is for later.')), because: 'It is morning.' }] });
  assert.deepEqual(marksLeft(words), []);
});

test('it is named wherever the student reads it, titles, questions, summaries and the goal, and not in code, names or answers', () => {
  const said = 'The rule: a big coil.';
  const lesson = {
    ...notes(), topic: said, goal: said, keyPoints: [said],
    blocks: [
      { type: 'note', id: 'a', title: said, summary: said, text: PLAIN, sources: [1], ask: ['Why: the coil?'] },
      { type: 'quiz', id: 'q', title: 'Q', sources: [1], questions: [{ kind: 'choice', q: said, options: [said, 'b'], answer: 0, why: [null, said], because: said }] },
      { type: 'code', id: 'c', title: 'C', code: 'if x: y; z', task: 'run', sources: [1] },
      { type: 'practice', id: 'p', title: 'P', sources: [1], problems: [{ kind: 'text', q: PLAIN, accept: [said], solution: [PLAIN], wrong: [{ answer: said, why: PLAIN }] }] },
    ],
  };
  assert.deepEqual(marksLeft(lesson).map((m) => m.where).sort(), ['blocks[0].ask[0]', 'blocks[0].summary', 'blocks[0].title', 'blocks[1].questions[0].because', 'blocks[1].questions[0].options[0]', 'blocks[1].questions[0].q', 'blocks[1].questions[0].why[1]', 'goal', 'keyPoints[0]', 'topic']);
});

test('in another language the signs are named and the phrases are not; where words have no spaces between them nothing is', () => {
  const spanish = { topic: 'El motor: la bobina', goal: 'Di por qué la bobina gira.', blocks: [{ text: 'La bobina gira por el imán; el anillo cambia la corriente. Let’s no es una palabra que use el texto.' }] };
  assert.deepEqual(marksLeft(spanish).map(({ where, what }) => [where, ...what]), [['topic', 'a colon'], ['blocks[0].text', 'a semicolon']]);
  const chinese = { topic: '电动机', blocks: [{ text: '线圈会转: 磁铁推它; 环换向。心脏是一个泵, 血液就流动了。' }] };
  assert.deepEqual(marksLeft(chinese), []);
});

// ---- What the result says ---------------------------------------------------------------------------------------------

const SAID = /marks of a machine|taken out before the page/;
const COLONS = (n) => (lesson) => {
  const fields = lesson.blocks.flatMap((b) => [b, ...(b.questions ?? []), ...(b.problems ?? [])]);
  let k = 0;
  for (const f of fields) for (const key of ['title', 'summary', 'hint', 'because']) if (typeof f[key] === 'string' && k < n) (f[key] = `The rule: a pivot ${k}.`), k++;
  assert.equal(k, n, 'the example has that many texts');
  return lesson;
};

test('of a lesson with none, nothing is said', async () => {
  for (const [name, { research: given, lesson }] of Object.entries(EXAMPLES)) {
    assert.deepEqual(cleanLesson(lesson), lesson, `${name}: nothing to mend`);
    assert.deepEqual(marksLeft(lesson), [], name);
    const { research: id } = (await call('save_research', given)).data;
    const r = await call('teach', { research: id, lesson });
    assert.equal(r.refused, false, r.text);
    assert.doesNotMatch(r.text, SAID);
  }
});

test('what was mended is told for the next time, and the page has it mended', async () => {
  const lesson = copy(QUICK.lesson);
  lesson.keyPoints[0] = 'Quicksort picks a pivot — it moves the smaller items to its left.';
  const r = await call('teach', { research, lesson });
  assert.equal(r.refused, false, r.text);
  assert.equal(r.data.lesson.keyPoints[0], 'Quicksort picks a pivot. It moves the smaller items to its left.');
  const lines = r.text.split('\n').filter((l) => SAID.test(l));
  assert.deepEqual(lines, ['One text had its dash, colon or semicolon taken out before the page showed it. Next time write full stops and commas, as you would say it to a friend.']);
});

test('a few marks are for the next lesson; from ten texts on this one is asked for once more, and says where', async () => {
  const few = await call('teach', { research, lesson: COLONS(3)(copy(QUICK.lesson)) });
  assert.equal(few.refused, false, few.text);
  assert.match(few.text, /^Some of what the student reads has the marks of a machine's writing\. The lesson is fine as it is, so don't send it again\. Next time write full stops and commas, as you would say it to a friend:\n- blocks\[0\]\.title: “The rule: a pivot 0\.” has a colon\.$/m);
  assert.doesNotMatch(few.text, /call teach once more/);

  const many = await call('teach', { research, lesson: COLONS(10)(copy(QUICK.lesson)) });
  assert.equal(many.refused, false, 'the page shows it all the same');
  assert.match(many.text, /^What the student reads has the marks of a machine's writing in 10 places \(the page shows the lesson all the same\)\. Unless they have begun, write these again with full stops and commas, as you would say it to a friend, change no fact, and call teach once more with the whole lesson:$/m);
  assert.equal(many.text.split('\n').filter((l) => / has a colon\.$/.test(l)).length, 8);
  assert.match(many.text, /^- and 2 more: blocks\[\d+\]\.\S+, blocks\[\d+\]\.\S+\.$/m, 'the others by their place, since they are to be written again');
  assert.doesNotMatch(many.text, /don't send it again|[Nn]ext time write/, 'one answer asks for one thing');
});

test('a set of problems and a test are never asked for again', async () => {
  const problems = Array(6).fill(0).map((_, i) => ({ kind: 'number', q: `The rule: ${i}, then what?`, answer: i + 1, hint: 'The trick: count up.', solution: [`The answer: one more than ${i} is ${i + 1}.`] }));
  const set = await call('practice', { research, problems, sources: [1] });
  assert.equal(set.refused, false, set.text);
  assert.match(set.text, /The problems are fine as they are, so don't send them again\. Next time write .*:\n- problems\[0\]\.\S+: “/);
  assert.doesNotMatch(set.text, /once more/);

  const { research: id } = (await call('save_research', EXAMPLES['photosynthesis-notes'].research)).data;
  const clean = await call('exam', { research: id, ...TEST });
  assert.doesNotMatch(clean.text, SAID);
  const given = copy(TEST);
  for (const q of given.questions) q.q = `The rule: ${q.q}`;
  given.questions[0].because = 'The leaf takes it in — it needs light.';
  const test_ = await call('exam', { research: id, ...given });
  assert.equal(test_.refused, false, test_.text);
  assert.match(test_.text, /The test is fine as it is, so don't send it again\. Next time write .*:\n- questions\[0\]\.q: “The rule: /);
  assert.match(test_.text, /^One text had its dash, colon or semicolon taken out before the page showed it\.$/m);
});

test('the lines of a lesson that goes again for another reason ask for these in the same go', () => {
  const some = marksLeft(notes('The rule: a big coil.', 'A ring; a coil.'));
  assert.equal(isMany(some), false);
  assert.deepEqual(markNotes(some, { again: true, mended: 3 }), [
    'In the same go, write these with full stops and commas, as you would say it to a friend, and change no fact:',
    '- blocks[1].text: “The rule: a big coil.” has a colon.',
    '- blocks[2].text: “A ring; a coil.” has a semicolon.',
  ]);
  assert.deepEqual(markNotes([]), []);
});

test('the fullest lesson the limits allow is mended and read in a moment', () => {
  const text = `${'The coil turns — the ring: a swap; and so on '.repeat(12)}`.slice(0, LIMITS.line - 1).concat('.');
  const question = { kind: 'choice', q: text, options: Array(5).fill(0).map((_, k) => `${k} ${text}`.slice(0, LIMITS.line)), answer: 0, why: [null, text, text, text, text], because: text, hint: text };
  const lesson = { ...notes(), blocks: Array(LIMITS.blocks).fill(0).map((_, i) => ({ type: 'quiz', id: `q${i}`, title: 'Q', questions: Array(LIMITS.questions).fill(0).map(() => ({ ...question, again: { ...question, kind: undefined } })), sources: [1] })) };
  const worked = () => process.cpuUsage().user / 1000; // this program's own time: other work on the machine doesn't count
  const start = worked();
  assert.ok(marksLeft(cleanLesson(lesson)).length > 1000);
  const took = worked() - start;
  assert.ok(took < 5000, `${Math.round(took)} ms`);
  // Long runs of one sign cost no more than other letters do.
  for (const run of ['— ', ' - ', ': ', '; ', '(', '"', '“', '`', "'", 'a—', 'not just ', 'here is the ']) {
    const from = worked();
    marksLeft(cleanLesson(notes(run.repeat(20000 / run.length))));
    const spent = worked() - from;
    assert.ok(spent < 2000, `a run of ${JSON.stringify(run)}: ${Math.round(spent)} ms`);
  }
});

// ---- What the model is told -------------------------------------------------------------------------------------------

const described = (name) => tools.find((t) => t.name === name).description;
const texts = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);

test('the rule stands near the top of what teach reads, for questions too, and in every text that leads to words for the student', async () => {
  const teach = described('teach');
  const at = teach.indexOf('Write all of it, questions and titles too, as you would say it to a friend, in full stops and commas.');
  assert.ok(at > 0 && at < 2500, `at ${at}`);
  assert.ok(teach.indexOf('Write what teaches as for a bright five-year-old') < at);
  assert.match(teach.slice(at), /^.*No dash \(hyphens may stay\), semicolon or exclamation mark, no colon in a sentence or a title, and no phrase a machine is known by/);
  assert.match(teach.slice(at), /^.*A colon stays in a time, a ratio, code, a formula, a quote and a source's title\./);
  for (const name of ['practice', 'exam']) assert.match(described(name), /full stops and commas/, name);
  assert.match(INSTRUCTIONS, /with full stops and commas: no dashes, colons or semicolons\./);
  for (const kind of ['skill', 'algorithm', 'concept']) {
    for (const exam of [false, true]) assert.match((await call('research_plan', { topic: 'SN2', kind, exam })).text, /write the student one or two sentences: .*No dashes or colons in it\./, `${kind}, ${exam ? 'a test' : 'a lesson'}`);
    for (const exam of [false, true]) assert.match((await call('save_research', { ...QUICK.research, ...(exam ? { exam } : {}) })).text, /in full stops and commas, with no dash and no colon\./);
  }
});

test('no wording the model is shown for the student has a dash, a colon or a semicolon, but for the one it is told not to write', async () => {
  const plans = [];
  for (const kind of ['skill', 'algorithm', 'concept']) for (const exam of [false, true]) plans.push((await call('research_plan', { topic: 'SN2', kind, exam })).text);
  const shown = [INSTRUCTIONS, ...texts(tools), ...plans, (await call('save_research', EXAMPLES['photosynthesis-notes'].research)).text].flatMap((t) => [...t.matchAll(/"([^"\n]{3,300})"/g)].map((m) => m[1]));
  const marked = [...new Set(shown.filter((s) => /[—–;!]|: |\s-\s/.test(s)))];
  assert.deepEqual(marked, ['The result is torque — two forces act on the coil: it rotates']);
  assert.ok(shown.length > 40);
});

test('the before and after of the rule are what they say', () => {
  const [, before, now] = described('teach').match(/Not "([^"]+)", but "([^"]+)"/);
  assert.equal(marksLeft(notes(`${before}.`)).length, 1);
  assert.deepEqual(marksLeft(notes(now)), []);
  assert.equal(mendSigns(now), now);
  assert.ok(now.split('. ').every((s) => s.split(' ').length <= 15), now);
  assert.deepEqual(checkLesson(notes(now)), []);
});

test('teach’s place in the list leaves room to spare', () => {
  const size = JSON.stringify(tools.find((t) => t.name === 'teach')).length;
  assert.ok(size <= 46700, `${size}`);
});

test('the ready-made pictures name a course word without “Books call it”, which so many of them said', async () => {
  const folder = new URL('../src/pictures/', import.meta.url);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith('.json'))) {
    const text = await readFile(new URL(file, folder), 'utf8');
    assert.doesNotMatch(text, /\bbooks (call|say|name|speak)\b/i, file);
  }
});
