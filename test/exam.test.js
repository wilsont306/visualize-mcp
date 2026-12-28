// A test (the exam tool): what is taken, what a bad question costs, what the model is told, the plan for one, and the room it
// takes in a chat.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { BLOCK_TYPES, checkLesson, LIMITS, readExam, readLesson } from '../src/lesson/check.js';
import { secondsOf } from '../src/lesson/time.js';
import { hostedStore, localStore } from '../src/store.js';
import { numbersIn } from '../src/page/answers.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const LEAF = (await load('photosynthesis-notes')).research;
const QUICK = await load('quicksort');
const TEST = await load('photosynthesis-test');

// The tools of a hosted server, whose store counts what is written. It stands before any test is there, for after().
const PAGE = '<!doctype html><title>Lesson</title>';
async function serve(store, more = {}) {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await (await createLearn(store, { page: () => PAGE, ...more })({ base: 'https://learn.example.com' })).connect(ours);
  const client = new Client({ name: 'learn-exam-test', version: '0.0.0' });
  await client.connect(theirs);
  return client;
}
const store = hostedStore();
const written = [];
for (const name of Object.keys(store).filter((k) => /^(save|keep[A-Z])/.test(k))) {
  const save = store[name].bind(store);
  store[name] = (...args) => (written.push(name), save(...args));
}
const client = await serve(store);
const tmp = await mkdtemp(join(tmpdir(), 'learn-exam-'));
after(async () => {
  await client.close();
  await rm(tmp, { recursive: true, force: true });
});
const { tools } = await client.listTools();
const listed = (name) => tools.find((t) => t.name === name);

async function call(name, args, on = client) {
  try {
    const r = await on.callTool({ name, arguments: args });
    return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
  } catch (err) {
    return { refused: true, text: String(err.message) };
  }
}
const research = (await call('save_research', LEAF)).data.research;
// The example test, changed, and sent.
const changed = (change) => {
  const given = structuredClone(TEST);
  change(given);
  return given;
};
const send = (change = () => {}) => call('exam', { research, ...changed(change) });
const asked = (r) => r.data.lesson.blocks[0].questions;

test('a test with all four kinds is taken as it is, on a student’s own notes too, with its research and only the sources it names', async () => {
  written.length = 0;
  const r = await send((t) => { for (const topic of t.topics) topic.sources = topic.sources.filter((s) => s !== 1); });
  assert.equal(r.refused, false, r.text);
  assert.equal(r.data.research, research);
  assert.equal(r.data.lesson.topic, 'Photosynthesis');
  const [block, ...others] = r.data.lesson.blocks;
  assert.deepEqual(others, []);
  assert.equal(block.type, 'exam');
  assert.equal(block.level, TEST.level);
  assert.deepEqual(new Set(block.questions.map((q) => q.kind)), new Set(['choice', 'order', 'number', 'text']));
  assert.deepEqual(block.questions, TEST.questions);
  assert.deepEqual(r.data.brief.sources.map((s) => s.id), [2, 3, 5, 6, 7]);
  assert.equal(r.data.brief.facts, undefined);
  assert.doesNotMatch(r.text, /Left out|^File:/m);
  assert.deepEqual(written, ['keepLesson'], 'a hosted server keeps the test, for its link, and nothing else of it');
  // The page reads it as a lesson of one block.
  assert.deepEqual(readLesson(r.data.lesson, { brief: r.data.brief }).problems, []);
});

test('on the student’s own computer a test has its file, as a lesson does', async () => {
  const own = await serve(localStore({ dir: join(tmp, 'research'), temps: tmp }), { bake: (shown) => JSON.stringify(shown) });
  try {
    const id = (await call('save_research', LEAF, own)).data.research;
    const r = await call('exam', { research: id, ...TEST }, own);
    assert.equal(r.refused, false, r.text);
    const file = r.text.match(/^File: (.+)$/m)[1];
    assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { brief: r.data.brief, lesson: r.data.lesson, media: {} });
    // Both keep something of it, so neither says that it only reads.
    const annotations = async (c) => (await c.listTools()).tools.find((t) => t.name === 'exam').annotations;
    assert.deepEqual([await annotations(own), await annotations(client)], [{ destructiveHint: false }, { destructiveHint: false }]);
  } finally {
    await own.close();
  }
});

// ---- One bad question ---------------------------------------------------------------------------------------------
// Each: the question (by its place), what is done to it, what the model is told of it, and the nearest good case.
const CASES = [
  ['a choice question with no reason', 0, (q) => delete q.because, /because: must say why the right answer is right/, (q) => (q.because = 'The light charges it.')],
  ['a reason that is too long', 0, (q) => (q.because = 'x'.repeat(LIMITS.line + 1)), /because: must be at most/, (q) => (q.because = 'x'.repeat(LIMITS.line))],
  ['an order question with no reason', 4, (q) => delete q.because, /because: must say why/, (q) => (q.because = 'Light first.')],
  ['a number with no solution', 1, (q) => delete q.solution, /solution: must be a list/, (q) => (q.solution = ['18'])],
  ['a word with no solution', 3, (q) => delete q.solution, /solution: must be a list/, (q) => (q.solution = ['It is the stroma.'])],
  ['a number that is not whole, with no tolerance', 6, (q) => delete q.tolerance, /tolerance: must say how far off/, (q) => (q.tolerance = 0.1)],
  ['a number its own solution never comes to', 1, (q) => (q.answer = 21), /solution: never comes to the answer, 21/, (q) => ((q.answer = 21), (q.solution = ['3 × 7 = 21']))],
  ['a number that is only a part of one in the solution', 1, (q) => (q.answer = 8), /never comes to the answer, 8/, (q) => ((q.answer = 8), (q.solution = ['That is 16/2.']))],
  ['a power of ten in the unit', 1, (q) => (q.unit = '× 10⁵ molecules'), /unit: must be the unit alone/, (q) => (q.unit = 'molecules')],
  ['a word that stands in another question', 3, (q, t) => (t.questions[7].q += ' It lives in the stroma.'), /accept: "stroma" can be read in questions\[7\]/, (q, t) => (t.questions[7].q += ' Look at the stromata.')],
  ['a word that stands in an option', 3, (q, t) => (t.questions[7].options[0] = 'The Stroma gives off more gas in strong light'), /accept: "stroma" can be read in questions\[7\]/, () => {}],
  ['a word that stands in the title', 3, (q, t) => (t.title = 'The stroma and the sacs'), /accept: "stroma" can be read in the title/, (q, t) => (t.title = 'The liquid and the sacs')],
  ['a topic the test does not have', 0, (q) => (q.topic = 'Light'), /topic: must be one of the test's topics, word for word: What goes/, () => {}],
  ['a kind a test does not ask', 0, (q) => (q.kind = 'label'), /kind: must be one of choice, order, number, text/, () => {}],
  ['a copy of the student’s own exercise', 0, (q) => (q.q = 'A plant is moved from bright light into a dark cupboard. Explain what happens to the Calvin cycle.'), /copies an exercise from source 4/, () => {}],
  ['two right options in one', 0, (q) => (q.options[0] = 'ATP'), /options: must all be different/, () => {}],
  ['two options that look the same', 0, (q) => (q.options[0] = ' `ATP`'), /options: must all look different/, (q) => (q.options[0] = 'atp')],
  ['two steps that look the same', 4, (q) => (q.items[1] = `${q.items[0].replace(' ', '  ')} `), /items: must all look different/, () => {}],
  ['an option for all the others', 0, (q) => (q.options[0] = 'None of the above'), /options: "None of the above" goes by the place of the others/, (q) => (q.options[0] = 'What is in the air above')],
  ['an option for two others by their letters', 0, (q) => (q.options[0] = 'Both A and B'), /options: "Both A and B" goes by the place/, (q) => ((q.q = 'Two cups, A and B, stand in the sun. Which gets warm?'), (q.options[0] = 'Both A and B'))],
  ['a tolerance that takes a wrong answer the question lists', 1, (q) => ((q.tolerance = 1), (q.wrong = [{ answer: 17, why: 'One too few.' }])), /tolerance: takes 17 for right/, (q) => ((q.tolerance = 0.5), (q.wrong = [{ answer: 17, why: 'One too few.' }]))],
  ['a tolerance of more than a tenth', 1, (q) => (q.tolerance = 2), /tolerance: is more than a tenth of the answer/, (q) => (q.tolerance = 1.8)],
  ['a tolerance of more than half a step of a small number’s last digit', 1, (q) => Object.assign(q, { answer: 0.4, tolerance: 0.06, solution: ['2/5 = 0.4'] }), /tolerance: is more than a tenth of the answer/, (q) => Object.assign(q, { answer: 0.4, tolerance: 0.05, solution: ['2/5 = 0.4'] })],
  ['a year give or take a lifetime', 1, (q) => Object.assign(q, { q: 'In what year was it found?', unit: undefined, answer: 1779, tolerance: 50, solution: ['It was 1779.'] }), /tolerance: is more than 10 years/, (q) => Object.assign(q, { q: 'In what year was it found?', unit: undefined, answer: 1779, tolerance: 10, solution: ['It was 1779.'] })],
  ['a tolerance round zero as large as the numbers', 1, (q) => Object.assign(q, { answer: 0, tolerance: 2, solution: ['12 − 12 = 0'] }), /tolerance: is more than a tenth of the numbers it is worked out from/, (q) => Object.assign(q, { answer: 0, tolerance: 1, solution: ['12 − 12 = 0'] })],
  ['a word its own question has in it', 3, (q) => (q.q = 'Sugar is built in the stroma, or so they say. Where?'), /accept: "stroma" can be read in the question itself/, (q) => (q.q = 'Is sugar built in the grana or the stroma?')],
  ['something that is no question', 0, (q, t) => (t.questions[0] = 'Why?'), /: must be an object/, () => {}],
];
for (const [name, k, spoil, told, good] of CASES) {
  test(`one bad question costs that question, not the test: ${name}`, async () => {
    const r = await send((t) => spoil(t.questions[k], t));
    assert.equal(r.refused, false, r.text);
    assert.equal(asked(r).length, TEST.questions.length - 1);
    if (typeof TEST.questions[k].q === 'string') assert.ok(!asked(r).some((q) => q.q === TEST.questions[k].q && q.kind === TEST.questions[k].kind), 'that one');
    // In the test's own names, with its place in what was sent.
    const line = r.text.split('\n').filter((l) => l.startsWith(`- questions[${k}]`)).join('\n');
    assert.match(line, told);
    assert.doesNotMatch(r.text, /blocks\[/);
    assert.match(r.text, /^Left out, by their place in what you sent: .*don't send it again\.$/m);
    const fine = await send((t) => good(t.questions[k], t));
    assert.equal(asked(fine).length, TEST.questions.length, fine.text);
  });
}

test('right options that can be picked by their length: at most half of them, and the plainest go', async () => {
  // Five questions with options. The right one is made the longest on so many, by more and more.
  const longest = (n) => (t) =>
    t.questions.filter((q) => q.options).slice(0, n).forEach((q, k) => {
      const others = Math.max(...q.options.filter((_, i) => i !== q.answer).map((o) => o.length));
      q.options[q.answer] = q.options[q.answer].padEnd(Math.ceil(others * (2 + k / 2)) + 1, 'x');
    });
  const two = await send(longest(2));
  assert.equal(asked(two).length, 10, two.text);
  const four = await send(longest(4));
  assert.equal(asked(four).length, 7, 'three go: then one of two is so');
  assert.match(four.text, /questions\[7\]\.options: the right one is by far the longest, as on 4 of 5 questions with options/);
  assert.match(asked(four)[0].options[1], /^ATPx+$/, 'the least plain one stays');
});

test('a right option stands out only where it is also ten letters longer: Yes, True and 12 can be right', async () => {
  const r = await send((t) => {
    const pick = (q, options) => Object.assign(q, { kind: 'choice', options, answer: 0, why: options.map((_, n) => (n ? 'No.' : null)), because: 'So it is.' });
    t.questions.filter((q) => q.kind === 'choice').forEach((q, n) => pick(q, [['True', 'No'], ['12', '6'], ['Yes', 'No'], ['`a longer name`', 'a short one']][n % 4]));
  });
  assert.equal(asked(r).length, 10, r.text);
});

test('a percentage worked out as the part it is comes to its answer', async () => {
  const of = (unit, q) => send((t) => Object.assign(t.questions[1], { q, unit, answer: 37.5, tolerance: 0.1, solution: ['3/8 = 0.375'] }));
  assert.equal(asked(await of('%', 'How much of it is left?')).length, 10);
  assert.equal(asked(await of('percent', 'How much of it is left?')).length, 10);
  assert.equal(asked(await of('g', 'How much of it is left?')).length, 9);
});

test('of two questions of which one gives the other away, the one goes that is missed least', async () => {
  const at = async (change) => {
    const r = await send((t) => (change(t), t));
    return [r.text.match(/^- questions\[(\d+)\][^:]*:.*$/gm) ?? [], r];
  };
  // One question that gives two away goes in their place.
  const word = (accept, topic) => ({ kind: 'text', topic, q: 'What is it called?', solution: ['It has a name.'], accept: [accept] });
  const [two] = await at((t) => { t.questions[8] = word('chlorophyll', t.questions[8].topic); t.questions[7].q += ' It is in the stroma, not the chlorophyll.'; });
  assert.equal(two.length, 1, two.join());
  assert.match(two[0], /^- questions\[7\]: gives away "/);
  // The only one on its topic stays, and the other goes.
  const [only] = await at((t) => { t.questions.forEach((q, k) => k !== 3 && q.topic === t.questions[3].topic && (q.topic = t.questions[7].topic)); t.questions[7].q += ' It is in the stroma.'; });
  assert.equal(only.length, 1, only.join());
  assert.match(only[0], /^- questions\[7\]: gives away "stroma", the answer to questions\[3\]$/);
  // One that goes anyway gives nothing away.
  const [gone] = await at((t) => { t.questions[7].q += ' It is in the stroma.'; delete t.questions[7].because; });
  assert.equal(gone.length, 1, gone.join());
  assert.match(gone[0], /^- questions\[7\]\.because/);
});

test('which options go by the place of others', async () => {
  const taken = async (q, options) => asked(await send((t) => Object.assign(t.questions[0], { q, options, answer: 1, why: options.map((_, n) => (n === 1 ? null : 'No.')) }))).length === 10;
  const which = 'Which of them does it need most?';
  for (const last of ['All of the above', 'None of the above.', 'None of these', 'A and C', 'Only B', 'Both (A) and (B)', 'A, B and C', 'Neither A nor B', 'All above', 'Options A and B are both right', 'The first two', 'Only the first one is right']) assert.equal(await taken(which, ['Light', 'Water', 'Air', last]), false, last);
  assert.ok(await taken('Which blood groups can take it?', ['A and AB', 'A and B', 'B and AB', 'A and O']));
  assert.ok(await taken('Which are compared before the others?', ['The first two', 'The last two', 'The first and the last', 'All at once']), 'the first of the things, not of the options');
  assert.ok(await taken('Which switches light it?', ['A and C', 'B and C', 'A and B', 'None']));
  assert.ok(await taken('Which bases pair?', ['A and T', 'A and C', 'A and G', 'C and T']));
  assert.ok(await taken(which, ['Block A', 'Block B', 'Both A and B', 'Neither A nor B']), 'the other options name them');
  assert.ok(await taken(which, ['All of the water', 'Half of the water', 'None of the water', 'Vitamin C']));
});

test('a question that offers its answer as one of two or more words gives nothing away', async () => {
  const taken = async (q) => asked(await send((t) => Object.assign(t.questions[3], { q, accept: ['reduction', 'a reduction'], wrong: undefined }))).length === 10;
  for (const q of ['Is it oxidation or reduction?', 'A leaf takes up electrons. Reduction or oxidation?', 'Is it reduction, oxidation or neither?', 'Which is it: a loss, a reduction, or a swap?']) assert.ok(await taken(q), q);
  for (const q of ['It is a reduction. What is it?', 'What is a reduction called where one or two go?']) assert.equal(await taken(q), false, q);
});

test('code in a test’s question, options and reasons keeps its lines, and is measured without the rows round it', async () => {
  const code = 'nums = [2, 4]\nfor n in nums:\n    print(n)';
  const r = await send((t) => Object.assign(t.questions[0], { q: `What does this print?\n\n${code}`, options: ['2', '```\n2\n4\n```'], answer: 1, why: ['There is one more.', null], because: 'Each goes on a line.' }));
  assert.equal(asked(r).length, 10, r.text);
  assert.equal(asked(r)[0].q, `What does this print?\n\`\`\`\n${code}\n\`\`\``);
  assert.equal(asked(r)[0].options[1], '```\n2\n4\n```');
});

test('how much is lost has one answer, with a minus or without, so in a test the other sign is no wrong one', async () => {
  const lose = (q) => (t) => Object.assign(t.questions.find((x) => x.kind === 'number'), { q, answer: 5, unit: 'kJ', tolerance: undefined, solution: ['8 − 3 = 5'], wrong: [{ answer: -5, why: 'The sign is the other way.' }] });
  const wrong = async (q) => asked(await send(lose(q))).find((x) => x.kind === 'number').wrong;
  assert.equal(await wrong('How many kJ does the water lose?'), undefined);
  assert.equal((await wrong('What is the change in heat, in kJ?'))?.length, 1);
});

test('a test’s question keeps the lines it is set out in; a lesson’s is on one line, and so is all else', async () => {
  const runs = 'Two runs at one temperature:\n0.10 M, 0.10 M: 2.0\n0.20 M, 0.10 M: 4.0\nWhich fits?';
  const r = await send((t) => Object.assign(t.questions[0], { q: runs.replace('\n', '\n\n  '), because: 'So\nit is.' }));
  assert.equal(asked(r)[0].q, runs, r.text);
  assert.equal(asked(r)[0].because, 'So it is.');
  const read = readLesson(r.data.lesson, { brief: r.data.brief }).lesson;
  assert.deepEqual(read.blocks[0].questions, asked(r), 'the page reads it the same');
  const quiz = readLesson({ ...QUICK.lesson, blocks: QUICK.lesson.blocks.map((b) => (b.type === 'quiz' ? { ...b, questions: b.questions.map((q) => ({ ...q, q: 'One\ntwo?' })) } : b)) }, { brief: QUICK.research }).lesson;
  assert.equal(quiz.blocks.find((b) => b.type === 'quiz').questions[0].q, 'One two?');
});

test('a likely wrong answer that is right goes by itself, and fields a test has no use for are passed over', async () => {
  const r = await send((t) => {
    t.questions[1].wrong = [{ answer: 18, why: 'No.' }];
    t.questions[0].hint = 'Think of a battery.';
    t.questions[0].again = { q: 'And now?' };
    t.minutes = 5;
  });
  assert.equal(asked(r).length, 10, r.text);
  assert.equal(asked(r)[1].wrong, undefined);
  assert.equal('hint' in asked(r)[0] || 'again' in asked(r)[0], false);
  assert.match(r.text, /^- questions\[1\]\.wrong\[0\]\.answer: must be a wrong answer: the page marks 18 right$/m);
  assert.equal(r.text.match(/^- /gm).length, 1, 'nothing is said of the others');
});

test('a topic goes only with its last question, and the page reads a test with one topic left', async () => {
  const two = await send((t) => { delete t.questions[1].solution; });
  assert.equal(two.data.lesson.blocks[0].topics.length, 4);
  const three = await send((t) => { delete t.questions[1].solution; delete t.questions[6].solution; });
  assert.deepEqual(three.data.lesson.blocks[0].topics.map((t) => t.name), TEST.topics.slice(0, 3).map((t) => t.name));
  const one = await send((t) => {
    t.topics = t.topics.slice(0, 2);
    t.questions = [0, 3, 4, 2].map((k) => t.questions[k]).concat({ ...t.questions[0], q: 'And what else does so?' });
    delete t.questions[3].because;
  });
  assert.equal(one.data.lesson.blocks[0].topics.length, 1, one.text);
  assert.equal(readLesson(one.data.lesson, { brief: one.data.brief }).lesson.blocks.length, 1);
});

test('a test is refused whole, in its own words, when too little is left of it or it is not from the research', async () => {
  const cases = [
    [(t) => (t.questions = t.questions.slice(0, 3)), /questions: must have 4 to 20 entries, not 3/],
    [(t) => t.questions.slice(0, 6).forEach((q) => (q.topic = 'Nothing')), /questions\[5\]\.topic: must be one of/],
    [(t) => { t.questions = t.questions.slice(0, 4); delete t.questions[0].because; }, /questions\[0\]\.because/],
    [(t) => (t.topics[0].sources = [99]), /topics\[0\]\.sources\[0\]: 99 is not a source in the research brief/],
    [(t) => (t.topics = t.topics.slice(0, 1)), /topics: must have 2 to 5 entries, not 1/],
    [(t) => (t.topics[1].name = t.topics[0].name), /topics\[1\]\.name: is there twice/],
    [(t) => (t.title = ' '), /title: must be some text/],
    [(t) => (t.level = 'x'.repeat(LIMITS.short + 1)), /level: must be at most 80 characters/],
  ];
  for (const [change, told] of cases) {
    const r = await send(change);
    assert.equal(r.refused, true, `${told}`);
    assert.match(r.text, /^Test refused\. Fix these, then send the whole test again:\n- /);
    assert.match(r.text, told);
    assert.doesNotMatch(r.text, /blocks\[|topic: must be some/);
  }
  // Half of them is enough.
  assert.equal(asked(await send((t) => t.questions.slice(0, 5).forEach((q) => (q.topic = 'Nothing')))).length, 5);
  // What the schema can see comes with what it can't, in one refusal.
  const both = await send((t) => { delete t.title; t.topics[0].sources = []; });
  assert.equal(both.refused, true);
  assert.match(both.text, /title/);
  assert.match(both.text, /topics.*sources/);
  const unknown = await call('exam', { research: 'r-0123456789abcdef01234567', ...TEST });
  assert.match(unknown.text, /There is no saved research/);
});

test('a test is a tool of its own: teach and practice don’t take one, nor does a lesson beside other blocks', async () => {
  const { title: topic, ...rest } = TEST;
  const { lesson } = readExam({ topic, goal: 'G', blocks: [{ type: 'exam', id: 'exam', ...rest }] }, {});
  assert.ok(lesson, 'as a lesson of one block');
  assert.equal(BLOCK_TYPES.includes('exam'), false);
  const id = (await call('save_research', QUICK.research)).data.research;
  const r = await call('teach', { research: id, lesson: { topic: 'T', goal: 'G', blocks: lesson.blocks } });
  assert.equal(r.refused, true);
  assert.equal((await call('practice', { research, problems: TEST.questions, sources: [1] })).refused, true);
  const beside = { ...lesson, blocks: [...lesson.blocks, QUICK.lesson.blocks[0]] };
  assert.match(checkLesson(beside).join('\n'), /^blocks\[0\]: is a test, which stands by itself$/m);
});

test('hidden characters are taken out, and hard sentences are only remarked on', async () => {
  const r = await send((t) => {
    t.questions[0].q += '\u200b';
    t.questions[2].because = 'When light of the right colour falls on the leaf and is taken in by the green in the little sacs, the water that has come up from the roots is split into parts, and the oxygen that was in it goes off as a gas while the rest stays behind in the leaf for later use.';
  });
  assert.equal(r.refused, false, r.text);
  assert.equal(asked(r)[0].q, TEST.questions[0].q);
  assert.match(r.text, /can’t see were taken out of: questions\[0\]\.q\.$/m);
  assert.match(r.text, /^The test is fine as it is: don't send it again for this\..*\n- questions\[2\]\.because: “When light/m);
  assert.doesNotMatch(r.text, /The lesson is fine|call teach once more|the idea first/);
  assert.doesNotMatch((await send()).text, /hard to follow/, 'the example has none');
});

test('what their own notes get wrong goes with the test for its results; the reply tells of it, and not what it is', async () => {
  // One that cites what no topic of the test does.
  const brief = structuredClone(LEAF);
  brief.sources.push({ ...brief.sources.at(-1), id: 8, title: 'Another page', url: 'https://example.org/leaf' }, { ...brief.sources[0], id: 9, part: 'Last page' });
  brief.corrections.push({ text: 'Your notes say roots are green. But most are not.', sources: [9, 8] });
  assert.ok(!TEST.topics.some((t) => t.sources.includes(8) || t.sources.includes(9)));
  const { data, text } = await call('exam', { research: (await call('save_research', brief)).data.research, ...TEST });
  assert.deepEqual(data.brief.corrections, brief.corrections);
  for (const id of brief.corrections.flatMap((c) => c.sources)) assert.ok(data.brief.sources.some((s) => s.id === id), `source ${id} is there to be named`);
  assert.match(text, /Tell them now that some lines in what they gave you need changing and that the results will say which\. Until then, don't say which\./);
  assert.match(text, /mark them all at the end, then say what to change in what they gave you\./);
  assert.doesNotMatch(text, /heavy oxygen|comes from the|roots are green/i);
  // From the web alone there is none, and no word of it.
  const web = structuredClone(LEAF);
  delete web.corrections;
  const plain = await call('exam', { research: (await call('save_research', web)).data.research, ...TEST });
  assert.equal(plain.refused, false, plain.text);
  assert.equal('corrections' in plain.data.brief, false);
  assert.doesNotMatch(plain.text, /need changing|what to change/);
});

test('a rounded whole number asks for a tolerance: the question goes where its solution says so, else there is a remark', async () => {
  const put = (over) => send((t) => { t.questions[1] = { kind: 'number', topic: TEST.questions[1].topic, q: 'Of 3 leaves 2 are green. What percentage is that?', unit: '%', answer: 67, solution: ['2/3 = 0.667', '0.667 ≈ 67 %'], ...over }; });
  const grams = { q: 'What mass of sugar does the leaf build?', unit: 'g', answer: 312 };
  for (const over of [{}, { solution: ['2/3 ≈ 67 %'] }, { solution: ['It is 66.7 %, rounded to 67 %.'] }, { tolerance: 0 }, { ...grams, solution: ['623.2 / 2 = 311.6 g ≈ 312 g'] }, { ...grams, solution: ['That is 311.6 g, about 312 g.'] }]) {
    const r = await put(over);
    assert.equal(asked(r).length, TEST.questions.length - 1, JSON.stringify(over));
    assert.match(r.text, /questions\[1\]\.tolerance: must say how far off an answer may be: (?:67|312) is rounded from (?:0\.667|0\.6667|66\.7|311\.6), and who types that is right/);
  }
  const REMARK = /^Of these the answer looks rounded, and the page marks a more exact one wrong\..*\n- Question 2: (\d+), and its solution has ([\d.]+)$/m;
  // It may be a step that only happens to round to the answer.
  for (const [over, n] of [[{ ...grams, answer: 3, solution: ['3.2 g are built.', '3.2 − 0.2 = 3 g are left.'] }, '3.2'], [{ ...grams, solution: ['623.2 / 2 = 311.6, so 312 g.'] }, '311.6'], [{ q: 'How many leaves fall?', unit: undefined, answer: 312, solution: ['311.6 ≈ 312'] }, '311.6'], [{ solution: ['2/3 = 0.667, so 67 %.'] }, '0.6667']]) {
    const r = await put(over);
    assert.equal(asked(r).length, TEST.questions.length, r.text);
    assert.equal(r.text.match(REMARK)?.[2], n, r.text);
  }
  for (const over of [{ tolerance: 0.5 }, { q: 'Of 3 leaves 2 are green. What percentage is that, to the nearest whole number?' }, { ...grams, answer: 18, solution: ['3 × 6 = 18'] }, { ...grams, q: 'Of 3.2 g the leaf burns 0.2 g. What mass is left?', answer: 3, solution: ['3.2 − 0.2 = 3'] }, { ...grams, answer: 5, solution: ['2.5 × 2 = 5', 'About 5 g.'] }]) {
    const r = await put(over);
    assert.equal(asked(r).length, TEST.questions.length, r.text);
    assert.doesNotMatch(r.text, /rounded/, JSON.stringify(over));
  }
  assert.match(JSON.stringify(listed('exam').inputSchema), /Needed unless the answer is exactly whole, not rounded/);
});

test('saved for a test, the research is answered with what a test needs, and no word on a lesson', async () => {
  const { text, data } = await call('save_research', { ...LEAF, exam: true });
  const lines = text.split('\n');
  assert.equal(lines[1], `Next: call exam with research "${data.research}".`);
  for (const m of LEAF.misconceptions) assert.ok(lines.includes(`- ${m.text}`), m.text);
  const at = lines.findIndex((l) => /^Ask about each of these that the test covers, and say it kindly in "because" or "solution"/.test(l));
  assert.match(lines[at], /Say in the chat only that some lines in what they gave you need changing, and that the results will say which:$/);
  assert.deepEqual(lines.slice(at + 1, at + 1 + LEAF.corrections.length), LEAF.corrections.map((c) => `- ${c.text}`));
  assert.doesNotMatch(text, /lesson built|blocks|keyPoints|In minutes|call teach/);
  assert.match(text, /^Of their notes this research and the pages of the lessons made from it are kept, for 30 days, on the server, under ids nobody can guess\. Anyone who has a lesson's link can open that lesson\.$/m);
  assert.equal((await call('exam', { research: data.research, ...TEST })).refused, false);
  assert.equal((await call('save_research', { ...LEAF, exam: 'yes' })).refused, true);
  const web = (await call('save_research', { ...QUICK.research, exam: true })).text;
  assert.doesNotMatch(web, /Name the parts|need changing|kept/);
});

test('the tool says how many questions, what the page does and doesn’t do, and which words to use', () => {
  const { description } = listed('exam');
  for (const says of [/as many as they ask for up to 20,/, /without help or pictures\. They can skip, go back and change answers until they hand it in/, /Written answers can't be marked here: ask for the word or number they turn on, and offer one in the chat after it is handed in\./, /Everyday words first, then the course's word, the one its real exam uses/, /What their own notes get wrong .* ask about each that is on the test's topics, and name it in "because" or "solution"/]) assert.match(description, says);
});

test('the reply says who takes it, what stays out of the chat, and what Teach me asks for', async () => {
  const { text } = await send();
  assert.match(text, /^Test: Photosynthesis \(from research r-[0-9a-f]{24}\): 10 questions on "What goes into/);
  assert.match(text, /Until it is handed in, keep its questions, its answers and its topics out of the chat\./);
  assert.match(text, /If they can't see the page that way either, ask them the questions here, one at a time/);
  assert.match(text, /call teach with the same research and a lesson of 3 or 4 blocks on that one topic/);
});

// ---- Before the test ----------------------------------------------------------------------------------------------

test('the plan for a test asks for less than one for a lesson, and says so by kind, time and material', async () => {
  const plan = async (more) => (await call('research_plan', { topic: 'SN2', kind: 'concept', exam: true, ...more })).text;
  for (const kind of ['skill', 'algorithm', 'concept']) {
    const text = await plan({ kind });
    assert.match(text, new RegExp(`^Research plan for a test on "SN2" \\(${kind}\\)\\.`));
    assert.match(text, /If you saved research on it in this chat, don't search again: call exam with it\./);
    assert.match(text, /write down meanwhile, without looking, all they remember/);
    assert.match(text, /they make the wrong options/);
    assert.match(text, /the kinds of question, not the questions themselves/);
    assert.match(text, /with a written answer, find the word or the number it turns on/);
    assert.match(text, /About 4 searches/);
    assert.match(text, /save_research with "exam": true.*and then exam\./);
    assert.doesNotMatch(text, /find_photos|everyday thing|video|call teach|undefined/);
    assert.equal(/safety advice/.test(text), kind === 'skill');
  }
  assert.match(await plan({ minutes: 2 }), /They have 2 minutes: make it 4 questions\./);
  assert.match(await plan({ minutes: 7 }), /make it 7 questions/);
  assert.match(await plan({ minutes: 15 }), /make it 15 questions/);
  assert.match(await plan({ minutes: 60 }), /make it 20 questions/);
  const own = await plan({ material: 'slides' });
  assert.match(own, /from the student's own slides\./);
  assert.match(own, /1\. Read all of it first/);
  assert.match(own, /About 1 to 3 searches/);
  assert.doesNotMatch(own, /Search the web for|more than one lesson/);
  // Without it, or with false, the plan is for a lesson, as before.
  const lesson = await call('research_plan', { topic: 'SN2', kind: 'concept' });
  assert.equal((await plan({ exam: false })), lesson.text);
  assert.doesNotMatch(lesson.text, /exam with it|a test on/);
});

test('save_research names the test beside the lesson, and on their own notes when they asked to be quizzed', async () => {
  const { text } = await call('save_research', LEAF);
  assert.match(text, /^Next: call teach with research "r-[0-9a-f]{24}" and a lesson built from it \(for a test, call exam with it: of what follows, only the mistakes and what their notes get wrong are for it\)\./m);
  assert.match(text, /If they asked to be quizzed or tested on it, call exam\./);
});

test('every result names its research, for the page to name in turn', async () => {
  const id = (await call('save_research', QUICK.research)).data.research;
  const taught = await call('teach', { research: id, lesson: QUICK.lesson });
  assert.equal(taught.data.research, id);
  const problems = [{ kind: 'number', q: 'How many are 2 pivots and 3 more?', answer: 5, solution: ['2 + 3 = 5'] }];
  assert.equal((await call('practice', { research: id, problems, sources: [1] })).data.research, id);
});

// ---- As a chat reads it --------------------------------------------------------------------------------------------

test('the tool is “Test me”, on the lesson’s page; the reason or the working stands before the options and the answer', () => {
  const exam = listed('exam');
  assert.equal(exam.title, 'Test me');
  assert.equal(exam._meta.ui.resourceUri, listed('teach')._meta.ui.resourceUri);
  const { questions, topics } = exam.inputSchema.properties;
  assert.deepEqual([topics.minItems, topics.maxItems, questions.minItems, questions.maxItems], [2, 5, 4, 20]);
  for (const { properties } of questions.items.oneOf) {
    const fields = Object.keys(properties);
    const first = properties.solution ? 'solution' : 'because';
    for (const later of ['options', 'items', 'answer', 'accept']) if (properties[later]) assert.ok(fields.indexOf(first) < fields.indexOf(later), `${first} before ${later}`);
    if (properties.kind.const !== 'order') assert.match(properties[first].description, /^First/);
    assert.equal('hint' in properties || 'again' in properties, false);
  }
  assert.match(topics.items.properties.name.description, /shows with the results, not before/);
  assert.match(exam.inputSchema.properties.title.description, /gives no answer away/);
});

test('the room it takes in a chat', () => {
  const size = (name) => JSON.stringify(listed(name)).length;
  assert.ok(size('exam') <= 7200, `exam: ${size('exam')} letters`);
  assert.ok(size('teach') < 47_000, `teach: ${size('teach')} letters`);
  assert.ok(INSTRUCTIONS.length < 2048, `${INSTRUCTIONS.length}`);
  assert.match(INSTRUCTIONS, /practise, be tested or be taught something/);
});

test('a test takes the time to read and answer its questions, without the reasons', async () => {
  const { lesson } = (await send()).data;
  const { all } = secondsOf(lesson);
  assert.ok(all > 240 && all < 720, `${all} s for ten questions`);
  const longer = structuredClone(lesson);
  longer.blocks[0].questions[0].because += ' And so on.'.repeat(20);
  assert.equal(secondsOf(longer).all, all);
  longer.blocks[0].questions[0].q += ' And so on.'.repeat(20);
  assert.ok(secondsOf(longer).all > all + 10);
});

test('the numbers a worked solution names', () => {
  const cases = [
    ['3 × 6 = 18', [3, 6, 18]],
    ['It is 1,000 or 2.5.', [1000, 2.5]],
    ['10 000 km, or 0,333', [10000, 0.333]],
    ['4 × 10⁻⁵ M', [4e-5]],
    ['4x10^-5', [4e-5]],
    ['7e3', [7000]],
    ['It is –3', [3]],
    ['nothing here', []],
  ];
  for (const [text, numbers] of cases) assert.deepEqual(numbersIn(text), numbers, text);
  for (const [text, n] of [['8/3', 8 / 3], ['3 1/2 h', 3.5], ['½', 0.5], ['40 %', 0.4], ['40 %', 40], ['that is 10⁵', 1e5]]) assert.ok(numbersIn(text).includes(n), `${text}: ${n}`);
  assert.ok(!numbersIn('that is 18').includes(8));
});

test('a test far too large is refused at once, with an answer of a usual length', async () => {
  const many = (n, what) => Array.from({ length: n }, (_, k) => `${what} ${k}`);
  const cases = {
    'a very long list of options': (t) => { const q = t.questions.find((x) => x.kind === 'choice'); q.options = many(4000, 'the same as the one above, but'); q.why = q.options.map(() => 'No.'); },
    'a very long list of sources': (t) => { t.topics[0].sources = Array.from({ length: 200_000 }, (_, k) => k + 100); },
  };
  for (const [what, change] of Object.entries(cases)) {
    const from = performance.now();
    const r = await send(change);
    const took = performance.now() - from;
    assert.ok(took < 3000, `${what} took ${took.toFixed(0)} ms`);
    assert.ok(r.text.length < 20_000, `${what} is answered in ${r.text.length} letters`);
  }
});
