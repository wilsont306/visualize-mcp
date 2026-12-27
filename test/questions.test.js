// Questions that need understanding, and reasons that teach. What a lesson may give for that: its key points for the
// recap ("keyPoints"), a reason for each likely wrong answer to a typed problem ("wrong"), and a new case of a choice
// problem ("again"). Then what teach's result says of the questions in the lesson it has just shown, and what the model
// is told about writing them.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { LIMITS, checkLesson, lessonNotes, readLesson, textTells } from '../src/lesson/check.js';
import { againNotes } from '../src/lesson/again.js';
import { pieces } from '../src/lesson/lines.js';
import { dealt } from '../src/page/sketch/random.js';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

const copy = (x) => structuredClone(x);
const FORMAT = await readFile(new URL('../docs/lesson-format.md', import.meta.url), 'utf8');
const EXAMPLES = await Promise.all(['balisong-y2k', 'quicksort', 'python-basics', 'photosynthesis-notes'].map(async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'))));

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
await store.saveBrief(`r-${'a'.repeat(24)}`, BRIEF);
const [toServer, toClient] = InMemoryTransport.createLinkedPair();
await (await createLearn(store, { page: () => '<!doctype html><title>Lesson</title>' })()).connect(toServer);
const client = new Client({ name: 'learn-questions-test', version: '0.0.0' });
await client.connect(toClient);
const teach = (await client.listTools()).tools.find((t) => t.name === 'teach');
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
  const twice = (where, answer, first, taken) => [`${at}${where}.answer: must differ from wrong[${first}]: the page takes ${answer} and ${taken} for the same answer`];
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

  assert.deepEqual(said((l) => (number(l).wrong[1].answer = 4)), twice('[0].wrong[1]', 4, 0, 4));
  assert.deepEqual(said((l) => Object.assign(number(l), { tolerance: 0.5, wrong: [3, 7, 7.4].map((answer) => ({ answer, why: 'No.' })) })), twice('[0].wrong[2]', 7.4, 1, 7));
  assert.deepEqual(said((l) => text(l).wrong.push({ answer: 'inner join.', why: 'No.' })), twice('[1].wrong[1]', '"inner join."', 0, '"INNER JOIN"'));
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
    [(l) => (choice(l).wrong = [{ answer: 'x', why: 'No.' }]), ['blocks[0].problems[2]: has fields it does not take: wrong (it takes kind, q, hint, solution, options, answer, why, diagram, highlight, hide, image, again)']],
  ];
  for (const [change, problems] of cases) assert.deepEqual(said(change), problems);
});

test('a choice problem’s new case is held to what the problem is, and must not copy a source’s exercise', () => {
  const at = 'blocks[0].problems[2].again';
  assert.deepEqual(said((l) => (choice(l).again.kind = 'choice')), [`${at}: has fields it does not take: kind (it takes q, hint, solution, options, answer, why, diagram, highlight, hide, image)`]);
  assert.deepEqual(said((l) => (choice(l).again.answer = 2)), [`${at}.answer: must be the index of the right option, 0 to 1`]);
  assert.deepEqual(said((l) => delete choice(l).again.solution), [`${at}.solution: must be a list of 1 to 8`]);
  assert.match(said((l) => (choice(l).again.q = BRIEF.examples[0].text)).join('\n'), /^blocks\[0\]\.problems\[2\]\.again\.q: copies an exercise from source 1 /);
});

test('things to put in order are given out mixed: at most one in its place, never one swap from right, the same on every load', () => {
  // The fewest swaps that put it right: one less than there are places, for each round that a place's item, that item's
  // place and so on make.
  const swaps = (order) => {
    const seen = new Set();
    let rounds = 0;
    for (const k of order) {
      if (!seen.has(k)) rounds += 1;
      for (let at = k; !seen.has(at); at = order[at]) seen.add(at);
    }
    return order.length - rounds;
  };
  assert.deepEqual([[0, 1, 2, 3], [0, 2, 1, 3], [1, 2, 0], [3, 2, 1, 0]].map(swaps), [0, 1, 2, 2]);
  for (let count = 2; count <= 8; count++) {
    const items = Array.from({ length: count }, (_, k) => `item ${k}`);
    const seen = new Set();
    for (let seed = 0; seed < 400; seed++) {
      const order = dealt(items, `a lesson:quiz:${seed}`);
      assert.deepEqual(order.toSorted(), items.map((_, k) => k));
      assert.deepEqual(dealt(items, `a lesson:quiz:${seed}`), order, 'the same again');
      const placed = order.filter((v, k) => v === k).length;
      assert.ok(placed <= (count > 3 ? 1 : 0) && swaps(order) >= Math.min(2, count - 1), `${order}`);
      seen.add(order.join());
    }
    assert.ok(seen.size >= [1, 2, 17][Math.min(count, 4) - 2], `${seen.size} ways for ${count}`); // all there are, up to four
  }
  assert.deepEqual([dealt(['one'], 's'), dealt([], 's')], [[0], []]);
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

// ---- What teach's result says of the questions --------------------------------------------------------------------------

// The quiz of a bowline lesson Claude made. The right option is the longest each time, and the new case of the last
// question has the right answer the page has just shown.
const BOWLINE = {
  topic: 'Tie a bowline',
  goal: 'Tie a loop at the end of a rope that keeps its size when you pull it.',
  blocks: [
    {
      type: 'quiz',
      id: 'fix',
      title: 'Find what went wrong',
      sources: [1],
      questions: [
        {
          kind: 'choice',
          q: 'You pull the long end and the big loop slides shut like a noose. What went wrong?',
          options: ['The big loop was wider than your hand', 'The long end was on top in the small loop', "The tail was longer than a hand's width"],
          answer: 1,
          why: ['The big loop can be any size.', null, 'A long tail is safe.'],
          because: 'With the long end on top, the small loop cannot hold the tail.',
          again: {
            q: 'A friend’s bowline falls apart at the first pull. Everything after the small loop was right. What should they change?',
            options: ['Twist the small loop so the tail is on top', 'Pull the long end more gently', 'Make the big loop smaller'],
            answer: 0,
            why: [null, 'A hard pull is how you set the knot.', 'The size of the big loop does not decide whether the knot holds.'],
          },
        },
        { kind: 'order', q: 'Put the knot in order.', items: ['Twist a small loop', 'Bring the tail up', 'Take the tail behind the long end'] },
        {
          kind: 'predict',
          q: 'You want the big loop to go through the handle of a bag. When is your last chance to put the tail through the handle?',
          options: ['Just before you pull the knot tight', 'Just before the tail goes back down the small loop', 'Just before the tail comes up through the small loop'],
          answer: 2,
          why: ['By then the big loop is closed.', 'By then the big loop is closed.', null],
          because: 'The big loop closes the moment the tail comes up through the small loop.',
          again: {
            q: 'You are tying a line to a ring on a wall. When is your last chance to put the tail through the ring?',
            options: ['Just before the tail comes up through the small loop', 'Just before the tail goes behind the long end', 'Just before you pull the long end hard'],
            answer: 0,
            why: [null, 'The big loop is closed.', 'The knot is finished by then.'],
          },
        },
      ],
    },
  ],
};
// A question with options whose right one is the longest, or one as long as another.
const option = (longest, k = 0) => ({ kind: 'choice', q: `Which one is it, the ${k}th time?`, options: ['a wrong one', longest ? `the right one ${k}` : `right one ${k}`, 'no'], answer: 1, why: ['No.', null, 'No.'], because: 'It is.' });
const quiz = (...questions) => ({ type: 'quiz', id: 'quiz', title: 'A quiz', sources: [1], questions });
const practice = (...problems) => ({ type: 'practice', id: 'set', title: 'A set', sources: [1], problems });
const lessonOf = (...blocks) => ({ ...LESSON, blocks });
// What teach would say of a lesson the server takes.
const notes = (lesson) => {
  assert.deepEqual(checkLesson(lesson, { brief: BRIEF }), []);
  return lessonNotes(lesson);
};

test('teach shows a lesson whose questions give themselves away, and names them in a line for each habit', async () => {
  const { refused, text: reply } = await call('teach', { lesson: BOWLINE });
  assert.equal(refused, false, reply);
  const about = reply.split('\n').filter((l) => /Next time/.test(l));
  assert.equal(about.length, 2, about.join('\n')); // its right options are the longest by a few letters, which no one sees
  assert.match(about[0], /^The "again" of "fix" #3 has the same right answer as its question\. Next time /);
  assert.match(about[1], /^No "keyPoints"\. Next time /);
});

test('the right option is the longest: named from 3 questions with options on, when it is so in more than half', () => {
  const lesson = (longest, all) => lessonOf(quiz(...Array.from({ length: all }, (_, k) => option(k < longest, k))));
  for (const [longest, all] of [[2, 3], [3, 5], [4, 4]]) {
    const [line, ...more] = notes(lesson(longest, all));
    assert.ok(line?.startsWith(`The right option is the longest on ${longest} of ${all} questions with options: "quiz" #1, "quiz" #2`), line);
    assert.deepEqual(more, []);
  }
  for (const [longest, all] of [[2, 5], [2, 2], [2, 4], [1, 3]]) assert.deepEqual(notes(lesson(longest, all)), [], `${longest} of ${all}`);
  // Code is as long as it shows: the page takes its backticks away.
  const coded = (k) => ({ ...option(true, k), options: [`wrong${k}`, `\`true${k}\``, `right${k}`] });
  assert.deepEqual(notes(lessonOf(quiz(coded(1), coded(2), coded(3)))), []);
  // Each new case counts, and a choice problem as a question does. A problem with a typed answer has no options.
  const { kind: _kind, because: _because, ...again } = option(true, 7);
  const picked = { ...option(true, 2), solution: ['It is.'] };
  delete picked.because;
  assert.match(notes(lessonOf(quiz({ ...option(true, 1), again }), practice(NUMBER, picked)))[0], /^The right option is the longest on 3 of 3 questions with options: "quiz" #1, "quiz" #1 again, "set" #2\. /);
});

test('a new case with the right answer of its question is named: the option’s words, the number, or the first accepted answer', () => {
  const { kind: _kind, because: _because, ...again } = option(false, 1);
  // The same words in another place, with spaces the page runs together.
  const moved = { ...again, options: ['no', 'a wrong one', 'right  one 1 '], answer: 2, why: ['No.', 'No.', null] };
  const asked = (v) => quiz({ ...option(false, 1), again: v });
  const picked = { ...CHOICE, again: { ...CHOICE.again, options: [CHOICE.options[1], CHOICE.again.options[1]] } };
  const same = [{ ...NUMBER, again: { ...NUMBER.again, answer: 5 } }, { ...TEXT, again: { ...TEXT.again, accept: ['left join', 'HAVING'] } }, picked];
  assert.deepEqual(notes(lessonOf(asked({ ...again, options: ['a wrong one', 'another right', 'no'] }), practice(NUMBER, TEXT, CHOICE))), [], 'another right answer');
  const [line, ...more] = notes(lessonOf(asked(moved), practice(...same)));
  assert.match(line, /^The "again" of "quiz" #1, "set" #1, "set" #2, "set" #3 has the same right answer as its question\. Next time /);
  assert.deepEqual(more, []);
});

test('options that differ by a quote, a sign or a capital are different answers: a new case that goes from one to the other is not named', () => {
  // Both are on offer each time, as where telling them apart is the point: str(3) shows '3', and int('3') shows 3.
  const turned = (first, next) => {
    const options = [first, next, 'an error'];
    const ask = (q, answer) => ({ q, options, answer, why: options.map((_, k) => (k === answer ? null : 'No.')) });
    const [q, again] = [ask('What does this one show?', 0), ask('And what does this one show?', 1)];
    return lessonOf(quiz({ kind: 'predict', ...q, because: 'It does.', again }), practice({ kind: 'choice', ...q, solution: ['It does.'], again: { ...again, solution: ['It does.'] } }));
  };
  for (const [first, next] of [["'3'", '3'], ['!ready', 'ready'], ['5!', '5'], ["f'", 'f'], [';', ':'], ["'A'", "'a'"], ['True', 'true']]) {
    assert.deepEqual(notes(turned(first, next)), [], `${first} and ${next}`);
  }
});

// What teach would say of the second cases in a lesson the server takes: each pair is the options of a question and of its
// "again", the right one first in both.
const secondCases = (pairs, kind = 'choice') => {
  const ask = (q, options) => ({ q, options, answer: 0, why: options.map((_, k) => (k ? 'No.' : null)) });
  const cases = pairs.map(([first, next], k) => ({ kind, ...ask(`What is there at stall ${k}?`, first), because: 'It is.', again: ask(`What is there at shop ${k}?`, next) }));
  const lesson = lessonOf(quiz(...cases));
  assert.deepEqual(checkLesson(lesson, { brief: BRIEF }), []);
  return againNotes(lesson);
};

test('a second case that makes the old mistake right is named: whoever still has the wrong idea would pass it', () => {
  const NOTE = /^A wrong answer of ("quiz" #1) is the right one of its "again": .* is marked right, and may still have the wrong idea\. .* ask them why in the chat\. Next time /;
  const surplus = ['A surplus, and the price falls', 'A shortage, and the price rises', 'A shortage, and the price falls'];
  for (const [what, first, next] of [
    ['the case turned round, with the same options', surplus, ['A shortage, and the price rises', 'A surplus, and the price falls', 'A surplus, and the price rises']],
    ['the parts in another order, in other forms', surplus, ['The price rises and there is a shortage', 'The price is falling and there is a surplus']],
    ['the same sentence with its reason', ['It stayed in place, and people moved along it', 'It shifted right, as people want more trips'], ['It shifted right, as people want more trips', 'It shifted left, as driving costs more']],
    ['the same with another reason', ['It stayed where it was', 'It shifted right, because bikes are cheap'], ['It shifted right, because the bus costs more', 'It stayed where it was']],
    ['valves', ['The mitral valve and the aortic valve are both shut', 'The mitral valve is shut and the aortic valve is open'], ['The aortic valve is open, and the mitral valve is shut', 'The mitral valve and the aortic valve are both shut']],
    ['the same with a reason after because, or in a sentence of its own', ['It went up. The pull grows', 'It bent to the wall, because the pull went'], ['It bent to the wall. No pull is left', 'It went up. The pull is back']],
    ['the same name with a full stop in it', ['C. difficile', 'S. aureus'], ['S. aureus', 'C. difficile']],
    ['writing with no spaces', ['价格下降', '价格上升'], ['价格上升', '价格下降']],
  ]) {
    for (const kind of ['choice', 'predict']) {
      const [line, ...more] = secondCases([[first, next]], kind);
      assert.match(line ?? '', NOTE, what);
      assert.deepEqual(more, []);
    }
  }
  // Several of them have one line, and a problem is named as a question is.
  const both = [surplus, [surplus[1], surplus[0]]];
  assert.match(secondCases([both, [surplus, ['Hats stay on the shelf', 'Hats sell out']], both])[0], /^A wrong answer of "quiz" #1, "quiz" #3 is /);
  // A typed answer: a word that was a likely wrong answer before is accepted now, however it is typed.
  assert.match(againNotes(lessonOf(practice({ ...TEXT, again: { ...TEXT.again, accept: ['HAVING', 'inner join'] } })))[0], /^A wrong answer of "set" #1 is /);
});

test('a second case that keeps the old mistake wrong, or can’t be told, is not named', () => {
  for (const [what, first, next] of [
    ['the one teach describes: the same side with options of its own, and the old mistake among them', ['A surplus, and the price falls', 'A shortage, and the price falls'], ['Hats are left over: a surplus', 'Hats are left over: a shortage', 'Hats run out: a shortage']],
    ['the same side in words that leave the old mistake out: no word tells', ['A surplus, and the price falls', 'A shortage, and the price rises'], ['Hats stay on the shelf, and get cheaper', 'Hats sell out, and get dearer']],
    ['the same words said of other things', ['mitral shut, aortic open', 'mitral open, aortic shut', 'both open'], ['mitral shut, aortic shut', 'mitral open, aortic shut']],
    ['the old mistake among the wrong ones once more', ['It stayed where it was', 'It moved, as the price changed'], ['It moved, as people want more', 'It moved, as the price changed']],
    ['a number, which the same mistake makes anew', ['12 cm', '20 cm'], ['20 cm', '35 cm']],
    ['a side alone, which means nothing without its question', ['Up', 'Down', 'To the left'], ['Down', 'Up']],
    ['yes and no', ['Yes', 'No'], ['No', 'Yes']],
    ['names that begin with the same letter and a full stop', ['C. difficile', 'S. aureus', 'P. acnes'], ['S. pyogenes', 'C. difficile', 'E. coli']],
    ['and places with the same short word before them', ['St. Paul', 'St. Louis'], ['St. Cloud', 'St. Paul']],
  ]) assert.deepEqual(secondCases([[first, next]]), [], what);
  assert.deepEqual(againNotes(lessonOf(practice(NUMBER, TEXT, CHOICE))), []);
  assert.deepEqual(againNotes(lessonOf(quiz(option(true, 1)), practice(NUMBER))), [], 'no second case');
});

test('likely wrong answers that the second case leaves out are named', () => {
  const NOTE = /^The "again" of "set" #1 leaves out "wrong" answers that its question has\. .* next time give each its new number or word, and its reason\.$/;
  const { wrong: _wrong, ...bare } = NUMBER.again;
  const four = { ...NUMBER, wrong: [...NUMBER.wrong, { answer: 7, why: 'No.' }, { answer: 8, why: 'No.' }] };
  const two = { ...NUMBER.again, wrong: [...NUMBER.again.wrong, { answer: 3, why: 'No.' }] };
  for (const problem of [{ ...NUMBER, again: bare }, four, { ...four, again: two }]) {
    const [line, ...more] = againNotes(lessonOf(practice(problem)));
    assert.match(line ?? '', NOTE);
    assert.deepEqual(more, []);
  }
  const { wrong: _none, ...none } = NUMBER;
  for (const problem of [NUMBER, { ...four, wrong: four.wrong.slice(0, 3), again: two }, none, { ...none, again: bare }]) assert.deepEqual(againNotes(lessonOf(practice(problem))), []);
});

test('teach says what a second case could do better, and shows the lesson', async () => {
  const { again } = CHOICE;
  const turned = { ...CHOICE, again: { ...again, options: [CHOICE.options[1], CHOICE.options[0]], answer: 1, why: ['No.', null] } };
  const { refused, text: reply } = await call('teach', { lesson: lessonOf(practice(NUMBER, turned)) });
  assert.equal(refused, false, reply);
  assert.match(reply, /\nA wrong answer of "set" #2 is the right one of its "again": /);
});

// The text of a drawing stands under it at a question, or comes with the answer where it says that (textTells).
test('the text of a question’s drawing is held back when it says the answer or a name to find, also by a part of it, and not for a word that is there to read anyway', () => {
  const LEAF = [['a', 'Photosynthesis'], ['b', 'Glucose store'], ['c', 'Cellular respiration'], ['d', 'Usable energy']];
  const KNIFE = [['stone', 'the stone'], ['edge', 'edge, on the stone'], ['spine', 'spine, raised'], ['coins', 'two coins']];
  const HEART = [['left', 'Left atrium'], ['mitral', 'Mitral valve'], ['aortic', 'Aortic valve']];
  const energy = { q: 'What sets the energy free?', options: ['Cellular respiration', 'Photosynthesis', 'The store'], answer: 0 };
  const name = (...targets) => ({ kind: 'label', q: 'Put the names back on the drawing.', targets });
  const steps = { kind: 'order', q: 'What comes first?', items: ['Light splits water', 'Carbon dioxide is taken in', 'Sugar is built'] };
  const pressure = { q: 'What are the two valves doing?', options: ['Both are shut, because the pressure lies between the two others', 'Both are open', 'Only one is open'], answer: 0 };
  for (const [held, labels, q, text] of [
    [true, LEAF, { ...energy, hide: ['c'] }, 'Respiration sets the energy free that the leaf has stored.'],
    [true, LEAF, energy, 'Respiration sets the energy free that the leaf has stored.'], // the name can be read, but not that it is the answer
    [true, LEAF, energy, 'Photosynthesis stores the energy and cellular respiration sets it free.'],
    [true, LEAF, { q: 'What sets the energy free?', accept: ['Cellular respiration', 'burning'] }, 'Respiration comes after the store.'],
    [true, LEAF, { q: 'How much is used?', answer: 40, unit: '%', hide: ['c'] }, 'Follow the sugar: respirations are the third box.'],
    [false, LEAF, { ...energy, hide: ['c'] }, 'Follow the arrows: what is stored comes free at the end.'],
    [true, KNIFE, name('edge', 'spine', 'coins'), 'The edge rests on the stone.'],
    [true, KNIFE, name('spine'), 'The knife seen from its tip, with the spine up.'],
    [false, KNIFE, name('edge', 'spine', 'coins'), 'The gap between the blade and the stone is the angle.'],
    [true, HEART, name('mitral', 'aortic'), 'The mitral one stands open.'],
    [false, HEART, name('mitral', 'aortic'), 'A valve is a door that opens one way, on the left as on the right.'], // both names have the word
    [true, HEART, { ...pressure, options: ['Both are shut', 'Both are open'] }, 'The numbers are pressures. Both valves are shut.'],
    [false, HEART, pressure, 'The numbers are pressures in mmHg.'], // one word of a long answer
    [true, LEAF, steps, 'Water is split, then sugar is made.'],
    [false, LEAF, steps, 'Sugar is stored for the night.'], // one thing of an order says nothing of the order
  ])
    assert.equal(textTells(q, { text, labels: labels.map(([on, text]) => ({ on, text })) }), held, `${text} (${q.q})`);
});

test('the examples get no lines at all: each has key points, and one has likely wrong answers and a new case of a choice problem', () => {
  for (const { lesson } of EXAMPLES) {
    assert.deepEqual([...lessonNotes(lesson), ...againNotes(lesson)], [], lesson.topic);
    assert.ok(lesson.keyPoints?.length >= 2, lesson.topic);
  }
  const problems = EXAMPLES.flatMap((ex) => ex.lesson.blocks.flatMap((b) => b.problems ?? []));
  for (const kind of ['number', 'text']) assert.ok(problems.some((p) => p.kind === kind && p.wrong && p.again?.wrong), `a ${kind} problem with likely wrong answers, and in its new case`);
  assert.ok(problems.some((p) => p.kind === 'choice' && p.again));
});

// Each reason in the examples that is read before a second try: p is the question, problem or new case it is in, and answer
// the one it is given for.
const REASONS = EXAMPLES.flatMap((ex) => ex.lesson.blocks.flatMap((b) => b.questions ?? b.problems ?? []))
  .flatMap((q) => (q.again ? [q, q.again] : [q]))
  .flatMap((p) => [...(p.why ?? []).map((why, k) => ({ p, answer: p.options[k], why })), ...(p.wrong ?? []).map((w) => ({ p, ...w }))])
  .filter(({ why }) => why);
// Whether a reason has an answer in it, standing by itself.
const bare = (text) => ` ${`${text}`.replace(/[`,.;:?]+(?=\s|$)|`/g, '')} `;
const says = (why, answer) => bare(why).includes(bare(answer));

test('in the examples, no reason read before a second try gives the answer away: not the right option, nor words of what comes after it', () => {
  // This finds a reason that says it in the same words. One that says it in others takes a person to find, so read each one.
  const words = (text = '') => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const runs = (text) => words(text).map((_, k, all) => all.slice(k, k + 4).join(' ')).slice(0, -3); // four in a row
  const both = (a, b) => [...new Set(a)].filter((x) => b.includes(x));
  for (const { p, why } of REASONS) {
    const name = `${p.q}\n${why}`;
    const after = [...(p.solution ?? []), p.because];
    assert.deepEqual(both(runs(why), after.flatMap(runs)), [], name);
    // In any order, at most five of the words that are new there: not in the question, its options or its hint.
    const asked = [p.q, ...(p.options ?? []), p.hint].flatMap(words);
    const told = both(words(why), after.flatMap(words)).filter((w) => !asked.includes(w));
    assert.ok(told.length <= 5, `${name}\n${told}`);
    if (!p.options) continue;
    const right = p.options[p.answer];
    assert.ok(!says(why, right), name);
    // A word that only the right option has points at it.
    const others = [p.q, ...p.options.filter((o) => o !== right)].flatMap(words);
    const own = words(right).filter((w) => w.length > 3 && !others.includes(w));
    assert.deepEqual(both(own, words(why)), [], name);
  }
});

test('in the examples, a reason that calls the answer given "That" has the same text for nothing else', () => {
  for (const { p, answer, why } of REASONS.filter((r) => /^That\b/.test(r.why))) assert.ok(!says(why, answer), `${p.q}\n${answer}: ${why}`);
});

// ---- What the model is told -------------------------------------------------------------------------------------------

test('teach’s description says each rule for questions and reasons once', () => {
  const RULES = {
    'options are alike': /alike in length and form/g,
    'a wrong option is a real mistake': /each wrong one is a mistake learners make/g,
    'the right option moves': /vary the place of the right one/g,
    'a why is read before a second try': /read before a second try/g,
    'a why leaves the rest to them': /leave the right answer and the way to it for them to find/g,
    'a because holds the rule': /guessed right reads only that/g,
    'a new case stands alone': /makes sense by itself/g,
    'a new case has another answer': /different right answer/g,
    'a new case fails who still has the wrong idea': /must get it wrong once more, so don't turn the case round/g,
    'a new case still offers the old mistake': /with options of its own \("a surplus, because hats are left over"\), the old mistake too/g,
    'a new case where few answers are possible': /Where only a few answers are possible, ask what else the idea decides/g,
    'what that example says is true: half of that oxygen ends in the sugar, half in new water': /"Where does the oxygen in the CO₂ go\?" \(into sugar and water, not the gas\)/g,
    'a new case has its reasons too': /The same mistakes are likely, so each has its reason here too/g,
    'how long a note and a step may be': new RegExp(`One idea and one new word per note \\(at most ${LIMITS.note} characters\\), one action per step \\(at most ${LIMITS.step}\\)`, 'g'),
    'what is taught is asked': /Ask what you teach, in the course's words/g,
    'several parts are asked': /and so does each cycle, table and graph/g,
    'fewer things, each asked': /teach fewer things and ask each/g,
    'what comes first when both do not fit': /When the minutes are short, teach fewer/g,
    'a word of the course has one meaning': /From then on, use it, and for nothing else/g,
    'and names what it should': /course words name what the sources say/g,
    'the course’s words': /Every part, state and step you teach that the course has a word for gets that word/g,
    'an equation names all its parts': /every part of an equation \(ADP and phosphate\)/g,
    'where a comparison stops': /Say where it stops if it would mislead them/g,
    'how code of several lines is written': /stands between two rows of three backticks/g,
    'where code of a word is shown': /for a word of the code \(`next`\) or one line, in any text but a drawing's labels: titles, summaries and "ask" too/g,
    'a word that means something else': /means something else than it seems, say so/g,
    'a share is not a number': /A share is not a number of people/g,
    'a drawing before it is asked for': /is drawn in a block before you ask for one/g,
    'only what can be marked': /Ask only for what the page can mark: one answer/g,
    'an order item stands alone': /each clear on its own/g,
    'where a rule stops': /say where it stops/g,
    'the last question does what the goal says': /do what the goal says/g,
    'a whole query to choose': /choose between whole ones/g,
    'key points': /"keyPoints"/g,
    'likely wrong answers': /"wrong"/g,
  };
  for (const [rule, words] of Object.entries(RULES)) assert.equal(teach.description.match(words)?.length, 1, rule);
});

test('the example of code in a question, copied from teach’s description, is read as words and code with its indents', () => {
  const q = JSON.parse(teach.description.match(/two rows of three backticks: (".*?```")\./)[1]);
  assert.deepEqual(pieces(q), [{ words: 'What does this print?' }, { code: 'for n in [1, 2]:\n    print(n)' }]);
});

test('the schema says it at the field too, for a chat that cuts the description short', () => {
  const { keyPoints, blocks } = teach.inputSchema.properties.lesson.properties;
  const items = (type, list) => blocks.items.oneOf.find((b) => b.properties.type.const === type).properties[list].items.oneOf;
  const [quizzes, problems] = [items('quiz', 'questions'), items('practice', 'problems')];
  assert.match(keyPoints.description, /recap.*where it stops/);
  for (const { properties: q } of [...quizzes, ...problems].filter((k) => k.properties.options)) {
    assert.match(q.options.description, /alike in length and form/i);
    assert.match(q.why.description, /before a second try.*null for the right one/);
    assert.match(q.again.description, /by itself.*a different right answer, which was no wrong option of the first case/);
    // The page shows a second case with its own fields and nothing of the first's.
    assert.match(q.again.description, /It takes nothing over: a drawing or hint it needs is its own/);
  }
  for (const { properties: q } of quizzes.filter((k) => k.properties.options)) assert.match(q.because.description, /^The rule /);
  assert.match(quizzes.find((k) => k.properties.items).properties.items.description, /on its own/);
  for (const { properties: q } of problems.filter((k) => !k.properties.options)) assert.match(q.wrong.description, /without the right answer/);
  assert.match(problems.find((k) => k.properties.tolerance).properties.wrong.description, /number typed within tolerance of one counts as it/);
});

test('the schema names the fields of a second case: its question’s own but kind and again, and which it needs', () => {
  const { blocks } = teach.inputSchema.properties.lesson.properties;
  const kinds = blocks.items.oneOf.flatMap((b) => (b.properties.questions ?? b.properties.problems)?.items.oneOf ?? []);
  assert.equal(kinds.length, 6);
  for (const { properties, required } of kinds) {
    const its = ({ kind: _kind, again: _again, ...rest }) => Object.keys(rest);
    const name = JSON.stringify(properties.kind);
    assert.deepEqual(Object.keys(properties.again.properties), its(properties), name);
    assert.deepEqual(properties.again.required, required.filter((k) => k !== 'kind'), name);
    // Only what a field holds is not said a second time: it is the same as in the question.
    for (const field of Object.values(properties.again.properties)) assert.deepEqual(field, {}, name);
  }
});

test('the lesson format says the same', () => {
  for (const words of [/`keyPoints`.* 2 to 4 .*160 characters/, /`wrong\?: \[\{ answer, why \}\]`.* 1 to 4 .*80 characters.*400/, /alike in length and form/, /before a second try/, /makes sense by itself/, /don't turn the case round/, /options of its own, such as "a surplus, because hats are left over", the old mistake too/, /and so does each cycle, table and graph/, /what the page can mark: one answer/, /Where only a few answers are possible, ask what else the idea decides/, /\(into sugar and water, not the gas\)/, new RegExp(`A note is at most ${LIMITS.note} characters and a step at most ${LIMITS.step}\\.`), /When the minutes are short/, /says where the comparison stops if it would mislead them/, /every part of an equation \(ADP and phosphate\)/, /between two rows of three backticks/, /its title is not shown; its `text` stands under it/, /takes nothing over/, /say where it stops/i, /choose between whole ones/]) assert.match(FORMAT, words);
  assert.doesNotMatch(FORMAT, /Choice problems do not take one/);
});
