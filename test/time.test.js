// How long a lesson takes: reckoned once (src/lesson/time.js), for the page and for what teach tells the model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';
import { readPictures } from '../src/pictures.js';
import { fitsNote, OWN, secondsOf, minutesSaid, timeNote, USUAL } from '../src/lesson/time.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const QUICK = await load('quicksort');
const PY = await load('python-basics');

const server = await createLearn(hostedStore(), { page: () => '<html data-modes="inline fullscreen">', pictures: await readPictures(), fetch: async () => { throw new Error('no network'); } })();
const [a, b] = InMemoryTransport.createLinkedPair();
const client = new Client({ name: 'time-test', version: '0' });
await Promise.all([server.connect(a), client.connect(b)]);
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
};

// Slow walks through the page with a stopwatch: every word that shows read once at 180 a minute, each press, thought and
// typed letter timed, with no answer missed and with every third one.
test('the reckoning is near a slow walk through the lesson', () => {
  for (const [name, { lesson }, clean, missing] of [['quicksort', QUICK, 12.2, 14.2], ['Python', PY, 18.5, 22.2]]) {
    const minutes = secondsOf(lesson).all / 60;
    assert.ok(minutes > clean * 0.9 && minutes < missing * 1.1, `${name}: ${minutes.toFixed(1)} min, walked in ${clean} to ${missing}`);
  }
});

test('words count, wherever the student reads them, and a new case for the review counts in part', () => {
  const lesson = (questions, text) => ({ goal: 'Say why ice floats.', blocks: [{ type: 'note', id: 'n', title: 'Ice', text }, { type: 'quiz', id: 'q', title: 'Ask', questions }] });
  const q = { kind: 'choice', q: 'Why does ice float?', options: ['It is lighter', 'It is cold'], answer: 0, why: [null, 'Cold things sink too.'], because: 'It takes more room.' };
  const words = (n) => Array(n).fill('word').join(' ');
  const base = secondsOf(lesson([q], words(20))).all;
  assert.equal(Math.round(secondsOf(lesson([q], words(200))).all - base), 60, '180 words more are a minute more');
  assert.equal(Math.round(secondsOf(lesson([{ ...q, because: `${q.because} ${words(180)}` }], words(20))).all - base), 75, 'and a reason is read at once, and again after a miss');
  const [review, whole] = [secondsOf(lesson([{ ...q, again: { ...q, q: words(184) } }], words(20))).all - base, secondsOf(lesson([{ ...q, q: words(184) }], words(20))).all - base];
  assert.ok(review > 10 && review < whole / 3, `a case only a miss brings: ${review.toFixed(0)} s of ${whole.toFixed(0)}`);
  // A question’s picture is looked at. The drawing it shows is no step of its own, and the page has taken it out before.
  const drawing = { type: 'diagram', id: 'd', step: false, title: words(180), labels: [{ on: 'a', text: words(180) }] };
  const looking = lesson([{ ...q, diagram: 'd' }], words(20));
  const [given, onPage] = [secondsOf({ ...looking, blocks: [drawing, ...looking.blocks] }), secondsOf(looking)];
  assert.deepEqual(given, onPage, 'the server and the page say the same');
  assert.equal(given.steps.length, 2);
  assert.ok(given.all - base > 4 && given.all - base < 8, `the picture: ${(given.all - base).toFixed(1)} s`);
  // A text without spaces between its words counts by its characters.
  assert.ok(secondsOf(lesson([q], '氷は水より軽いので浮きます。'.repeat(20))).all > base + 40);
});

test('a lesson on show does not ask for the goal in their own words, and does not count the time for it', async () => {
  for (const { lesson } of [QUICK, PY]) {
    const [asked, onShow] = [secondsOf(lesson), secondsOf(lesson, [], { explained: false })];
    assert.deepEqual(onShow.steps, asked.steps);
    assert.ok(asked.all - onShow.all > 60 && asked.all - onShow.all < 150, `${asked.all - onShow.all} s`);
  }
});

test('the same said in a language that puts no spaces between its words takes about as long', () => {
  const q = { kind: 'choice', q: 'Why?', options: ['a', 'b'], answer: 0, why: [null, 'c'], because: 'So.' };
  const lesson = (text) => ({ goal: 'g', blocks: [{ type: 'note', id: 'n', text: Array(20).fill(text).join(' ') }, { type: 'quiz', id: 'q', questions: [q] }] });
  const [english, ...others] = [
    'Plants make their own food. They take water in through their roots. They take air in through their leaves. Light from the sun gives them the push. That is how sugar is made in a leaf.',
    'พืชสร้างอาหารของตัวเองได้ รากดูดน้ำจากดินขึ้นมา ใบรับอากาศเข้าไป แสงแดดให้พลังงานแก่ใบ แล้วใบก็สร้างน้ำตาลขึ้นมา',
    'រុក្ខជាតិបង្កើតអាហារដោយខ្លួនឯង។ ឫសស្រូបទឹកពីដី។ ស្លឹកយកខ្យល់ចូល។ ពន្លឺព្រះអាទិត្យផ្តល់ថាមពល។ ដូច្នេះស្លឹកបង្កើតស្ករ។',
  ].map((text) => secondsOf(lesson(text)).steps[0]);
  for (const other of others) assert.ok(other > english * 0.6 && other < english * 1.5, `${other} seconds, and ${english} in English`);
});

test('a picture in 3D is reckoned the same as the lesson gives it and as the page asks it, with every step of it', async () => {
  const picture = JSON.parse(await readFile(new URL('../src/pictures/lock.json', import.meta.url), 'utf8'));
  const of = (block) => secondsOf({ goal: 'Say how a lock works.', blocks: [{ id: 'l', title: 'Lock', ...block }] }).steps[0];
  const given = of({ type: 'scene', picture });
  assert.equal(of({ type: 'quiz', questions: [{ kind: 'scene', q: picture.guess.q, options: picture.guess.options }], picture }), given);
  assert.ok(given > 60 && given < 240, `${given.toFixed(0)} s`);
  assert.ok(given - of({ type: 'scene', picture: { ...picture, stages: picture.stages.slice(1) } }) > 7, 'a step counts');
  // While the lesson is on its way there is only a name, or whatever the chat wrote there: the card shows a time all the same.
  for (const picture of ['lock', '', undefined, null, 7, {}]) {
    const named = of({ type: 'scene', picture });
    assert.ok(named > 60 && named < 240, String(picture));
    const [quiz, plain] = [{ picture }, {}].map((more) => of({ type: 'quiz', questions: [{ kind: 'choice', q: 'Which?', options: ['One', 'Two'] }], ...more }));
    assert.equal(quiz, plain, `a quiz with ${picture}`);
  }
});

test('the time is said in steps that grow, never more than a tenth too short', () => {
  assert.deepEqual([30, 150, 300, 600, 660, 661, 800, 1000, 1100].map(minutesSaid), [2, 3, 5, 10, 10, 12, 15, 20, 20]);
  for (let s = 60; s < 7200; s += 7) assert.ok(minutesSaid(s) * 60 * 1.1 >= s, `${s} s`);
});

test('teach says when a lesson takes longer than one may, or than the student has, and where the time goes', async () => {
  const taught = async (ex, minutes) => {
    const { data, text } = await call('save_research', { ...ex.research, minutes });
    assert.match(text, minutes < 8 ? /Keep it to 5 minutes: teach's text says how long each thing takes\.$/m : /Keep it to (12 minutes at most|15 minutes at most, since it covers what they gave you): teach's text says how long each thing takes\. So about/);
    const r = await call('teach', { research: data.research, lesson: ex.lesson });
    assert.equal(r.refused, false, r.text);
    return r.text.split('\n').filter((l) => /^It takes about/.test(l));
  };
  assert.deepEqual(await taught(QUICK), [], 'one of twelve minutes passes without a word');
  const [long, ...more] = await taught(PY);
  assert.deepEqual(more, []);
  assert.match(long, /^It takes about 22 min, more than the 12 a lesson may take\. Unless they have begun, cut about 9 min and send it again: .* Most of the time goes to "practice" \(about 5½ min\), "check" \(about 3½ min\), "\w+" \(about 2 min\)\.$/);
  // Both longer examples are for a student who has the time, and one on the student's own notes may take fifteen.
  for (const ex of [PY, await load('balisong-y2k'), await load('photosynthesis-notes')]) assert.deepEqual(await taught(ex, ex.research.minutes), [], ex.lesson.topic);
  const quarter = { ...PY.lesson, blocks: [...PY.lesson.blocks.slice(0, 9), PY.lesson.blocks.at(-1)] };
  assert.ok(Math.abs(secondsOf(quarter).all / 60 - 14) < 1.5, `${secondsOf(quarter).all / 60}`);
  assert.match(timeNote(quarter, { sources: [{ url: 'https://a.org' }] }), /more than the 12 a lesson may take/);
  assert.equal(timeNote(quarter, { sources: [{ type: 'notes', part: 'page 1' }] }), null);
  const [short] = await taught(QUICK, 5);
  assert.match(short, /^It takes about 12 min, more than the 5 they have\. /);
  assert.equal(timeNote({ goal: 'x', blocks: PY.lesson.blocks.slice(0, 2) }), null);
  // Two minutes, or one, can't hold the shortest of lessons, and nothing is left to cut there.
  const { questions, ...quiz } = QUICK.lesson.blocks.find((b) => b.type === 'quiz');
  const least = { goal: QUICK.lesson.goal, blocks: [QUICK.lesson.blocks.find((b) => b.type === 'note'), { ...quiz, questions: questions.slice(0, 1) }] };
  for (const minutes of [1, 2, 3]) {
    assert.equal(timeNote(least, { minutes }), null);
    assert.match(timeNote(QUICK.lesson, { minutes }), new RegExp(`more than the ${minutes} they have\\. Unless they have begun, cut about \\d`));
  }
});

test('a lesson teach has nothing to say of is said to be checked: how long the page says it takes, and that no sentence is hard', async () => {
  const taught = async (ex, minutes, change = (lesson) => lesson) => {
    const { data } = await call('save_research', { ...ex.research, minutes });
    const r = await call('teach', { research: data.research, lesson: change(structuredClone(ex.lesson)) });
    assert.equal(r.refused, false, r.text);
    return r.text.split('\n').filter((l) => /^Checked/.test(l));
  };
  const said = minutesSaid(secondsOf(QUICK.lesson).all);
  assert.equal(said, 12);
  assert.deepEqual(await taught(QUICK), ['Checked: the page says it takes about 12 min, and no sentence was found hard to follow.']);
  // The student said how long they have, and the page's number is a higher one: near enough for the lesson, but it is said.
  assert.deepEqual(await taught(QUICK, 10), ['Checked: the page says it takes about 12 min, and no sentence was found hard to follow. That is more than the 10 they have: tell them in the chat.']);
  assert.deepEqual(await taught(QUICK, 12), await taught(QUICK));
  // One with a hard sentence in it is not said to have none, and one that is too long has a remark of its own.
  const hard = (lesson) => ({ ...lesson, keyPoints: [`The list is cut ${'and then it is cut once more '.repeat(4)}at the end.`, ...lesson.keyPoints.slice(1)] });
  assert.deepEqual(await taught(QUICK, undefined, hard), ['Checked: the page says it takes about 12 min.']);
  assert.deepEqual(await taught(QUICK, 5), []);
  // A language that is not read for hard sentences: the time alone.
  const chinese = (lesson) => ({ ...lesson, topic: '光合作用', goal: '说明植物怎样用光制造食物。', keyPoints: ['植物用光把水和二氧化碳变成糖和氧气。', '没有光就没有糖。'], blocks: [{ type: 'note', id: 'leaf', title: '光', text: '植物用光把水和二氧化碳变成糖和氧气，这个过程非常复杂，因为它包括很多不同的步骤，而且每个步骤都需要不同的酶。', sources: [1] }] });
  assert.deepEqual(await taught(QUICK, undefined, chinese), ['Checked: the page says it takes about 3 min.']);
  // A set of practice problems is no lesson.
  const { data } = await call('save_research', QUICK.research);
  const { problems } = QUICK.lesson.blocks.find((b) => b.type === 'practice');
  assert.doesNotMatch((await call('practice', { research: data.research, problems, sources: [1] })).text, /Checked/);
});

test('how long a lesson may take is one number: what is asked for passes, and the next one the page can show does not', async () => {
  const of = (minutes) => {
    const lesson = { goal: 'x', blocks: [{ type: 'note', id: 'n', text: '' }] };
    lesson.blocks[0].text = Array(Math.round((minutes * 60 - secondsOf(lesson).all) * 3)).fill('word').join(' ');
    assert.ok(Math.abs(secondsOf(lesson).all / 60 - minutes) < 0.1);
    return lesson;
  };
  const NOTES = { sources: [{ type: 'notes', part: 'page 1' }, { url: 'https://a.org' }] };
  const said = (minutes, brief) => {
    assert.equal(timeNote(of(minutes), brief), null);
    return fitsNote(of(minutes), brief, null);
  };
  const refused = (minutes, brief) => timeNote(of(minutes), brief)?.match(/^It takes about (.*?)\. Unless they have begun, (cut about .*?) and send it again: /)?.slice(1).join(', ');
  // As the page says it: 12 and a bit is still "12 min" there. One that is too long is told in halves, with what has to go: the
  // page's own next number is 15, and for that a writer cuts a whole question where a line would do.
  assert.equal(said(USUAL + 1), 'Checked: the page says it takes about 12 min.');
  assert.equal(refused(USUAL + 1.5), '13½ min, more than the 12 a lesson may take, cut about ½ min');
  assert.equal(said(OWN + 1, NOTES), 'Checked: the page says it takes about 15 min.');
  assert.equal(refused(OWN + 2, NOTES), '17 min, more than the 15 a lesson on their own material may take, cut about ½ min');
  // And with so much cut it passes.
  assert.equal(timeNote(of(13.86)).match(/cut about (\S+) min/)[1], '1');
  assert.equal(timeNote(of(13.86 - 1)), null);
  assert.equal(timeNote(of(13.36)).match(/cut about (\S+) min/)[1], '½');
  assert.equal(timeNote(of(13.36 - 0.5)), null);
  // What the student has goes before what is usual.
  assert.equal(said(16, { minutes: 14 }), 'Checked: the page says it takes about 15 min. That is more than the 14 they have: tell them in the chat.');
  assert.equal(refused(18, { ...NOTES, minutes: 15 }), '18 min, more than the 15 they have, cut about 1½ min');
  assert.equal(refused(14, { minutes: 12 }), '14 min, more than the 12 they have, cut about 1 min');
  assert.equal(said(18, { ...NOTES, minutes: 20 }), 'Checked: the page says it takes about 20 min.');
  assert.equal(refused(29, { minutes: 40 }), '29 min, more than the 25 a lesson can hold, cut about 1½ min');
  // The same number in every text that names one.
  const { tools } = await client.listTools();
  const teach = JSON.stringify(tools.find((t) => t.name === 'teach'));
  assert.match(teach, new RegExp(`small enough for ${USUAL} minutes at most, or ${OWN} on the student's own notes`));
  assert.equal(teach.match(/minutes at most/g).length, 1, 'and it stands there once');
  for (const { name, description, inputSchema } of tools) assert.doesNotMatch(JSON.stringify([description, inputSchema]), /\b(ten|fifteen|twelve) minutes/, name);
});

// The model plans with teach's text, so the parts it names there, added up, are about what the page says of the whole.
test('the minutes teach’s text gives each thing add up to what a lesson takes', async () => {
  const text = (await client.listTools()).tools.find((t) => t.name === 'teach').description.match(/^- In minutes, (the opening and the recap take .*)\.$/m)[1];
  const number = (s) => Number(s.replace('½', '') || 0) + (s.endsWith('½') ? 0.5 : 0);
  const minutes = (what) => {
    const [, least, most = least] = text.match(new RegExp(`${what} (?:take )?([\\d½]+)(?: to ([\\d½]+))?`));
    return [number(least), number(most)];
  };
  const OF = {
    note: 'a note or a drawing', diagram: 'a note or a drawing', rig: 'a 3D model', steps: 'how-to steps', footage: 'footage', code: 'code', algorithm: 'a run of an algorithm', flashcards: 'a set of cards',
    scene: 'a ready-made 3D picture', label: 'one with labels to put back', question: 'a question', problem: 'a problem', cycle: 'a cycle or a table', compare: 'a cycle or a table',
  };
  const words = (b) => JSON.stringify(b).split(/\s+/).length;
  const parts = (b) => (b.questions?.map((q) => (q.kind === 'label' ? 'label' : 'question')) ?? b.problems?.map(() => 'problem') ?? [b.type]).map((k) => minutes(OF[k]).map((n) => (/cycle|compare/.test(k) ? (n * words(b)) / 150 : n)));
  for (const { lesson, research } of [QUICK, PY, await load('balisong-y2k'), await load('photosynthesis-notes')]) {
    const all = [minutes('the opening and the recap'), ...lesson.blocks.filter((b) => b.step !== false).flatMap(parts)];
    const [least, most] = [0, 1].map((i) => all.reduce((sum, part) => sum + part[i], 0));
    const real = secondsOf(lesson, research.references).all / 60;
    assert.ok(least < real * 1.15 && most > real * 0.95, `${lesson.topic}: ${least} to ${most}, and it takes ${real.toFixed(1)}`);
    assert.ok(most < real * 1.5, `${lesson.topic}: at most ${most}, and it takes ${real.toFixed(1)}`);
  }
  for (const name of ['lock', 'animal-cell']) {
    const picture = JSON.parse(await readFile(new URL(`../src/pictures/${name}.json`, import.meta.url), 'utf8'));
    const real = secondsOf({ goal: 'x', blocks: [{ type: 'scene', id: 's', title: 'x', picture }] }).steps[0] / 60;
    const [least, most] = minutes(OF.scene);
    assert.ok(real > least - 0.25 && real < most + 0.25, `${name}: ${real.toFixed(1)}`);
  }
});

test('save_research says how long the lesson may take, by what the student has and gave, and how much fits', async () => {
  const saved = async (research, minutes) => (await call('save_research', { ...research, minutes })).text.split('\n').find((l) => l.startsWith('Keep it to'));
  const NOTES = (await load('photosynthesis-notes')).research;
  assert.match(await saved(QUICK.research, 9), /^Keep it to 9 minutes: .*\. So about four questions and problems in all beside notes and drawings, two with a run/);
  // The shortest that is not few minutes has room for one less: with four it comes out too long, and goes back to be cut.
  assert.match(await saved(QUICK.research, 8), /^Keep it to 8 minutes: .*\. So about three questions and problems in all beside notes and drawings, two with a run/);
  assert.match(await saved({ ...QUICK.research, kind: 'concept' }, 8), /\. So about three questions and problems in all beside notes and drawings, two with how-to steps/);
  assert.match(await saved({ ...QUICK.research, kind: 'concept' }, 10), /, three with how-to steps, a 3D model or code too/);
  assert.match(await saved({ ...QUICK.research, kind: 'concept' }), /, three or four with how-to steps, a 3D model or code too/);
  assert.match(await saved(QUICK.research), /^Keep it to 12 minutes at most: teach's text says how long each thing takes\. So about four questions/);
  assert.match(await saved(NOTES), /^Keep it to 15 minutes at most, since it covers what they gave you: .*\. So about six questions and problems in all/);
  assert.match(await saved(NOTES, 10), /^Keep it to 10 minutes: .*\. So about four questions and problems in all/);
  // Beside a ready-made 3D picture there is room for less.
  assert.match(await saved({ ...QUICK.research, kind: 'concept', topic: 'How the heart pumps blood' }), /, and one question and one problem beside a ready-made 3D picture\.$/);
  assert.doesNotMatch(await saved(QUICK.research), /3D picture/);
  // And so it is: the longest of them with a note, a question and a problem is ten minutes.
  const picture = JSON.parse(await readFile(new URL('../src/pictures/animal-cell.json', import.meta.url), 'utf8'));
  const { blocks } = QUICK.lesson;
  const one = (type, list) => ({ ...blocks.find((b) => b.type === type), [list]: blocks.find((b) => b.type === type)[list].slice(0, 1) });
  const lesson = { ...QUICK.lesson, blocks: [blocks.find((b) => b.type === 'note'), { type: 'scene', id: 's', title: 'A cell', picture }, one('quiz', 'questions'), one('practice', 'problems')] };
  assert.equal(minutesSaid(secondsOf(lesson).all), 10);
});

test('research_plan passes the minutes a student has on to save_research, which takes a whole number of them', async () => {
  for (const minutes of [5, 10, 25]) assert.match((await call('research_plan', { topic: 'x', kind: 'concept', minutes })).text, new RegExp(`\\nGive save_research "minutes": ${minutes}\\.\\n`));
  assert.doesNotMatch((await call('research_plan', { topic: 'x', kind: 'concept' })).text, /"minutes"/);
  for (const minutes of [0, -1]) assert.match((await call('save_research', { ...QUICK.research, minutes })).text, /minutes: must be a whole number from 1/);
});
