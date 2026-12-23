// Questions that need understanding, and reasons that teach. What a lesson may give for that: its key points for the
// recap ("keyPoints"), a reason for each likely wrong answer to a typed problem ("wrong"), and a new case of a choice
// problem ("again").
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson, lessonNotes, readLesson } from '../src/lesson/check.js';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

const copy = (x) => structuredClone(x);
const EXAMPLES = await Promise.all(['balisong-y2k', 'quicksort', 'python-basics'].map(async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'))));

// ---- A lesson with all three ----------------------------------------------------------------------------------------

const BRIEF = {
  topic: 'SQL joins',
  kind: 'concept',
  sources: [{ id: 1, title: 'Joins, step by step', url: 'https://example.org/joins', type: 'article', note: 'What each join keeps.' }],
  examples: [{ text: 'Kim owns 4 boats, Lee owns 2 and Max owns none. Count the rows of owners LEFT JOIN boats.', source: 1 }],
};
const NUMBER = {
  kind: 'number',
  q: 'Ana has 3 cats, Ben has 1 and Cho has none. How many rows does a LEFT JOIN from people to cats give?',
  answer: 5,
  solution: ['Ana gets 3 rows, Ben 1, and Cho 1 with no cat.', '3 + 1 + 1 = 5.'],
  wrong: [
    { answer: 4, why: 'That counts only the rows with a cat, but a LEFT JOIN drops no one.' },
    { answer: 3, why: 'That is one row for each person, but someone with several cats gets a row for each.' },
  ],
  again: {
    q: 'Three shelves hold 6, 0 and 2 jars. How many rows does a LEFT JOIN from shelves to jars give?',
    answer: 9,
    solution: ['6 + 1 + 2 = 9.'],
    wrong: [{ answer: 8, why: 'That is the number of jars. An empty shelf gets a row too.' }],
  },
};
const TEXT = {
  kind: 'text',
  q: 'Which join keeps the people with no cat?',
  accept: ['LEFT JOIN', 'left outer join'],
  solution: ['A LEFT JOIN keeps every row of its first table.'],
  wrong: [{ answer: 'INNER JOIN', why: 'That one keeps only the rows with a match.' }],
  again: {
    q: 'Which word starts a test on whole groups, once they are counted?',
    accept: ['HAVING'],
    solution: ['HAVING tests each group.'],
    wrong: [{ answer: 'WHERE', why: 'That one tests single rows, before they are grouped.' }],
  },
};
const CHOICE = {
  kind: 'choice',
  q: 'Which end of the query lists everyone, with their black cat if they have one?',
  options: ["ON cats.owner = people.id WHERE cats.colour = 'black'", "ON cats.owner = people.id AND cats.colour = 'black'"],
  answer: 1,
  why: ['WHERE runs after the join, so everyone with no black cat is dropped.', null],
  solution: ['The test goes in the ON, so it picks which cats match and drops no one.'],
  again: {
    q: 'Which query lists every shelf, with its red jars if it has any?',
    options: ["shelves LEFT JOIN jars ON jars.shelf = shelves.id AND jars.lid = 'red'", "jars LEFT JOIN shelves ON jars.shelf = shelves.id AND jars.lid = 'red'"],
    answer: 0,
    why: [null, 'This one keeps every jar. A shelf with none is not in it.'],
    hint: 'Which table comes first?',
    solution: ['A LEFT JOIN keeps every row of the table before it, here the shelves.'],
  },
};
const LESSON = {
  topic: 'Joins that lose rows',
  goal: 'Fix a query that leaves out the people with no match.',
  keyPoints: ['A LEFT JOIN keeps every row of its first table.', 'A test on the second table goes in the ON. In a WHERE it drops the rows with no match.'],
  blocks: [{ type: 'practice', id: 'practice', title: 'Count the rows', sources: [1], problems: [NUMBER, TEXT, CHOICE] }],
};
const [number, text, choice] = [0, 1, 2].map((k) => (l) => l.blocks[0].problems[k]);
// What the server says of the lesson once it is changed.
const said = (change) => {
  const lesson = copy(LESSON);
  change(lesson);
  return checkLesson(lesson, { brief: BRIEF });
};

// The server, as a chat reaches it.
const store = hostedStore();
let client;
before(async () => {
  await store.saveBrief(`r-${'a'.repeat(24)}`, BRIEF);
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(store, { page: () => '<!doctype html><title>Lesson</title>' })()).connect(a);
  client = new Client({ name: 'learn-questions-test', version: '0.0.0' });
  await client.connect(b);
});
after(() => client.close());
async function call(name, args) {
  const r = await client.callTool({ name, arguments: { research: `r-${'a'.repeat(24)}`, ...args } });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), lesson: r.structuredContent?.lesson };
}

test('a lesson with key points, likely wrong answers and a new case of a choice problem is taught, and the page gets them as given', async () => {
  const taught = await call('teach', { lesson: LESSON });
  assert.equal(taught.refused, false, taught.text);
  assert.deepEqual(taught.lesson, LESSON);
  assert.deepEqual(readLesson(LESSON, { brief: BRIEF }), { lesson: LESSON, leftOut: [], problems: [] });
  // The practice tool's problems are the same ones.
  const { problems } = LESSON.blocks[0];
  const set = await call('practice', { problems, sources: [1] });
  assert.equal(set.refused, false, set.text);
  assert.deepEqual(set.lesson.blocks[0].problems, problems);
});

test('a likely wrong answer that is marked right, or is given twice, is named by its path', () => {
  const at = 'blocks[0].problems';
  const right = (where, answer) => [`${at}${where}.answer: must be a wrong answer: the page marks ${answer} right`];
  const twice = (where, answer, first) => [`${at}${where}.answer: must differ from wrong[${first}]: the page can't tell ${answer} from it`];
  const wrongAt = (k, answer, again) => (l) => ((again ? l.blocks[0].problems[k].again : l.blocks[0].problems[k]).wrong[0].answer = answer);

  assert.deepEqual(said(wrongAt(0, 5)), right('[0].wrong[0]', 5));
  assert.deepEqual(said(wrongAt(0, 9, true)), right('[0].again.wrong[0]', 9));
  // As the page marks one: a number within the problem's tolerance...
  const within = (tolerance, answer) => said((l) => Object.assign(number(l), { tolerance, wrong: [{ answer, why: 'Too many.' }] }));
  assert.deepEqual(within(0.5, 5.5), right('[0].wrong[0]', 5.5));
  assert.deepEqual(within(0.5, 5.6), []);
  assert.deepEqual(within(0, 5.1), []);
  // ...and a text in any case, with or without its quotes, against every answer it accepts.
  assert.deepEqual(said(wrongAt(1, 'Left Outer  Join')), right('[1].wrong[0]', '"Left Outer  Join"'));
  assert.deepEqual(said(wrongAt(1, "'having'", true)), right('[1].again.wrong[0]', `"'having'"`));

  assert.deepEqual(said((l) => (number(l).wrong[1].answer = 4)), twice('[0].wrong[1]', 4, 0));
  assert.deepEqual(said((l) => Object.assign(number(l), { tolerance: 0.5, wrong: [3, 7, 7.4].map((answer) => ({ answer, why: 'No.' })) })), twice('[0].wrong[2]', 7.4, 1));
  assert.deepEqual(said((l) => text(l).wrong.push({ answer: 'inner join.', why: 'No.' })), twice('[1].wrong[1]', '"inner join."', 0));
});

test('the server names what is wrong with key points and likely wrong answers, and who does not take them', () => {
  const [q, t] = ['blocks[0].problems[0]', 'blocks[0].problems[1]'];
  const many = (n) => Array.from({ length: n }, (_, i) => ({ answer: 20 + i, why: 'No.' }));
  const cases = [
    [(l) => (l.keyPoints = ['One.']), ['keyPoints: must have 2 to 4 entries, not 1']],
    [(l) => (l.keyPoints = ['One.', 'Two.', 'Three.', 'Four.', 'Five.']), ['keyPoints: must have 2 to 4 entries, not 5']],
    [(l) => (l.keyPoints = 'Remember the ON.'), ['keyPoints: must be a list of 2 to 4']],
    [(l) => (l.keyPoints = ['x'.repeat(160), 'x'.repeat(161), ' ']), ['keyPoints[1]: must be at most 160 characters, not 161', 'keyPoints[2]: must be some text']],
    [(l) => (number(l).wrong = []), [`${q}.wrong: must have 1 to 4 entries, not 0`]],
    [(l) => (number(l).wrong = many(5)), [`${q}.wrong: must have 1 to 4 entries, not 5`]],
    [(l) => (number(l).wrong = { answer: 4, why: 'No.' }), [`${q}.wrong: must be a list of 1 to 4`]],
    [(l) => (number(l).wrong = [4, { answer: '3', why: 'No.' }, { answer: 2 }]), [`${q}.wrong[0]: must be an object`, `${q}.wrong[1].answer: must be a number`, `${q}.wrong[2].why: must be some text`]],
    [(l) => (text(l).wrong = [{ answer: 3, why: 'No.' }, { answer: 'x'.repeat(81), why: 'x'.repeat(401) }]), [`${t}.wrong[0].answer: must be some text`, `${t}.wrong[1].why: must be at most 400 characters, not 401`, `${t}.wrong[1].answer: must be at most 80 characters, not 81`]],
    [(l) => (text(l).wrong[0].hint = 'Which one?'), [`${t}.wrong[0]: has fields it does not take: hint (it takes answer, why)`]],
    // Beside a right answer that can't be read, only that is wrong.
    [(l) => (number(l).answer = 'five'), [`${q}.answer: must be a number`]],
    [(l) => (number(l).tolerance = 'a few'), [`${q}.tolerance: must be a number, 0 or more: how far off an answer may be`]],
    [(l) => (text(l).accept = 'LEFT JOIN'), [`${t}.accept: must be a list of 1 to 20`]],
    // A choice problem has its wrong answers in its options.
    [(l) => (choice(l).wrong = [{ answer: 'x', why: 'No.' }]), ['blocks[0].problems[2]: has fields it does not take: wrong (it takes kind, q, hint, solution, options, answer, why, again)']],
  ];
  for (const [change, problems] of cases) assert.deepEqual(said(change), problems);
});

test('a choice problem’s new case is held to what the problem is, and must not copy a source’s exercise', () => {
  const at = 'blocks[0].problems[2].again';
  assert.deepEqual(said((l) => (choice(l).again.kind = 'choice')), [`${at}: has fields it does not take: kind (it takes q, hint, solution, options, answer, why)`]);
  assert.deepEqual(said((l) => (choice(l).again.answer = 2)), [`${at}.answer: must be the index of the right option, 0 to 1`]);
  assert.deepEqual(said((l) => delete choice(l).again.solution), [`${at}.solution: must be a list of 1 to 8`]);
  assert.match(said((l) => (choice(l).again.q = BRIEF.examples[0].text)).join('\n'), /^blocks\[0\]\.problems\[2\]\.again\.q: copies an exercise from source 1 /);
});

// ---- On the page ------------------------------------------------------------------------------------------------------

// The lesson as the page reads it, in a program of its own that is stopped after 10 seconds: the page goes round until a
// round finds nothing wrong, so a problem put down to a field that is not there would keep it going for ever.
function read(lesson) {
  const program = `
    import { readLesson } from ${JSON.stringify(new URL('../src/lesson/check.js', import.meta.url).href)};
    let given = '';
    for await (const part of process.stdin) given += part;
    console.log(JSON.stringify(readLesson(...JSON.parse(given))));`;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', program], { input: JSON.stringify([lesson, { brief: BRIEF }]), encoding: 'utf8', timeout: 10_000 }));
}

test('the page drops key points, a list of wrong answers and a new case it cannot read, shows the rest, and comes to an end', () => {
  const bad = (answer) => [{ answer, why: '' }];
  const cases = {
    'key points that are too few': [(l) => (l.keyPoints = ['One.']), (l) => delete l.keyPoints, /^keyPoints: must have 2 to 4/],
    'a key point that is not one': [(l) => (l.keyPoints[1] = 7), (l) => delete l.keyPoints, /^keyPoints\[1\]: must be some text/],
    'a wrong number with no reason': [(l) => (number(l).wrong = bad(4)), (l) => delete number(l).wrong, /problems\[0\]\.wrong\[0\]\.why: /],
    'a wrong text that is marked right': [(l) => (text(l).wrong[0].answer = 'left join'), (l) => delete text(l).wrong, /problems\[1\]\.wrong\[0\]\.answer: /],
    // Its own wrong answers stay.
    'one in the new case of a number problem': [(l) => (number(l).again.wrong = bad(8)), (l) => delete number(l).again, /problems\[0\]\.again\.wrong\[0\]\.why: /],
    'one in a new case, where the problem has none of its own': [
      (l) => { delete text(l).wrong; text(l).again.wrong = bad('WHERE'); },
      (l) => { delete text(l).wrong; delete text(l).again; },
      /problems\[1\]\.again\.wrong\[0\]\.why: /,
    ],
    'the new case of a choice problem': [(l) => (choice(l).again.answer = 5), (l) => delete choice(l).again, /problems\[2\]\.again\.answer: /],
  };
  for (const [what, [breakIt, drop, problem]] of Object.entries(cases)) {
    const [given, shown] = [copy(LESSON), copy(LESSON)];
    breakIt(given);
    drop(shown);
    const { lesson, leftOut, problems } = read(given);
    assert.deepEqual(lesson, shown, what);
    assert.deepEqual(leftOut, [], `${what}: nothing is left out`);
    assert.equal(problems.length, 1, `${what}: ${problems.join('\n')}`);
    assert.match(problems[0], problem, what);
  }
});

// ---- The examples --------------------------------------------------------------------------------------------------------

test('the three examples get no lines at all: each has key points, and one has likely wrong answers and a new case of a choice problem', () => {
  for (const { lesson } of EXAMPLES) {
    assert.deepEqual(lessonNotes(lesson), [], lesson.topic);
    assert.ok(lesson.keyPoints?.length >= 2, lesson.topic);
  }
  const problems = EXAMPLES.flatMap((ex) => ex.lesson.blocks.flatMap((b) => b.problems ?? []));
  for (const kind of ['number', 'text']) assert.ok(problems.some((p) => p.kind === kind && p.wrong && p.again?.wrong), `a ${kind} problem with likely wrong answers, and in its new case`);
  assert.ok(problems.some((p) => p.kind === 'choice' && p.again));
});
