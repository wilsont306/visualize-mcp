// Pictures with questions and problems: a drawing of the lesson or a photo, the names in it that would give the answer
// away, and a drawing that is no step of its own. Then a hint and a new case for order and label questions, and a count
// typed with its noun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson, readLesson, lessonNotes } from '../src/lesson/check.js';
import { photoRefs } from '../src/media/commons.js';
import { countOnly } from '../src/page/answers.js';
import { createLearn } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

const { research: BRIEF } = JSON.parse(await readFile(new URL('../docs/examples/quicksort.json', import.meta.url), 'utf8'));
const DRAWING = {
  type: 'diagram', id: 'lever', step: false, view: [100, 50],
  shapes: ['beam', 'pivot', 'load', 'five'].map((id, i) => ({ kind: 'circle', id, at: [10 + 20 * i, 20], r: 5 })),
  labels: [{ on: 'beam', text: 'beam' }, { on: 'pivot', text: 'the Fulcrum' }, { on: 'load', text: 'load' }, { on: 'five', text: '5 cm' }],
};
const PICK = { kind: 'choice', q: 'What does the beam turn on?', options: ['fulcrum', 'spring'], answer: 0, why: [null, 'Nothing in it bends.'], because: 'It turns round the fulcrum.' };
const ORDER = { kind: 'order', q: 'What comes first?', items: ['Stone', 'Plank', 'Push'] };
const NAMES = { kind: 'label', q: 'Name them.', diagram: 'lever', targets: ['beam', 'load'] };
const NUMBER = { kind: 'number', q: 'How long is the arm?', answer: 5, unit: 'cm', solution: ['5 cm.'] };
const TEXT = { kind: 'text', q: 'What does it turn on?', accept: ['fulcrum'], solution: ['The fulcrum.'] };
const lessonOf = (questions = [PICK], problems = [NUMBER], drawing = DRAWING) => ({
  topic: 'Levers', goal: 'Lift a rock with a plank.', keyPoints: ['One.', 'Two.'],
  blocks: [
    drawing,
    { type: 'quiz', id: 'check', title: 'Turns', questions: [...questions, NAMES], sources: [1] },
    { type: 'practice', id: 'sums', title: 'Sums', problems, sources: [1] },
  ],
});
const said = (...args) => checkLesson(lessonOf(...args), { brief: BRIEF });
const look = { diagram: 'lever', highlight: ['pivot'], hide: ['pivot'] };
const image = { search: 'seesaw', alt: 'Two children on a board' };

test('every kind but a label question may show a drawing or a photo, and so may its new case', () => {
  for (const shown of [look, { image }]) {
    const { kind: _k, ...order } = ORDER;
    const questions = [{ ...PICK, ...shown }, { ...PICK, kind: 'predict', ...shown }, { ...ORDER, ...shown, again: { ...order, ...shown } }];
    assert.deepEqual(said(questions, [{ ...NUMBER, ...shown }, { ...TEXT, ...shown }]), []);
  }
  assert.match(said([{ ...NAMES, ...look }])[0], /^blocks\[1\]\.questions\[0\]: has fields it does not take: highlight, hide /);
  assert.deepEqual(said([{ ...PICK, ...look, image }]), ['blocks[1].questions[0].image: is one picture too many: a question shows its diagram or a photo']);
  assert.deepEqual(said([{ ...PICK, highlight: ['pivot'], hide: ['pivot'] }]), ['blocks[1].questions[0].highlight: needs a diagram to name shapes on', 'blocks[1].questions[0].hide: needs a diagram to name shapes on']);
  assert.deepEqual(said([{ ...PICK, ...look, hide: ['pivot', 'spring'] }]), ['blocks[1].questions[0].hide[1]: "spring" has no label on diagram "lever" to hide']);
  assert.match(said([{ ...PICK, image: { ...image, caption: 'A fulcrum' } }])[0], /image: has fields it does not take: caption/);
});

test('a name in the drawing that is the right answer has to be hidden, unless a wrong option stands there too', () => {
  const told = (at) => `${at}.hide: must have "pivot": its label "the Fulcrum" is the right answer, and stands in the drawing beside the question`;
  assert.deepEqual(said([{ ...PICK, diagram: 'lever' }], [{ ...TEXT, diagram: 'lever', highlight: ['pivot'] }]), [told('blocks[1].questions[0]'), told('blocks[2].problems[0]')]);
  const { kind: _k, ...again } = PICK;
  assert.deepEqual(said([{ ...PICK, again: { ...again, diagram: 'lever' } }]), [told('blocks[1].questions[0].again')]);
  // Which of the parts in the drawing it is stays a question, but not where the right one alone is lit.
  const among = { ...PICK, options: ['fulcrum', 'load'], diagram: 'lever' };
  assert.deepEqual(said([among]), []);
  assert.deepEqual(said([{ ...among, highlight: ['pivot', 'load'] }]), []);
  assert.deepEqual(said([{ ...among, highlight: ['pivot'] }]), [`${told('blocks[1].questions[0]')}. Hide "load" too: with the wrong options' names there, ruling out is enough`]);
  // The page, which can do nothing about it, shows the question.
  assert.deepEqual(readLesson(lessonOf([{ ...PICK, diagram: 'lever' }]), { brief: BRIEF }).problems, []);
});

test('what else a picture says of the answer is pointed out: by ruling out, in a longer option, in a photo’s words, by numbered steps', () => {
  const notes = (q, drawing) => lessonNotes(lessonOf([q], [NUMBER], drawing)).join('\n');
  const among = { ...PICK, options: ['the fulcrum', 'the load', 'a beam'], why: [null, 'No.', 'No.'], ...look };
  assert.deepEqual(said([among]), []);
  assert.match(notes(among), /^The drawing beside "check" #1 names every wrong option and has a "\?" for the right one/);
  assert.equal(notes({ ...among, hide: ['pivot', 'load', 'beam'] }), '');
  assert.equal(notes({ ...among, hide: ['pivot', 'load'] }), '', 'two are left to tell apart');
  const longer = { ...PICK, options: ['The load on the left', 'The spring under it'], answer: 0, why: [null, 'No.'], diagram: 'lever', highlight: ['load'] };
  assert.deepEqual(said([longer]), []);
  assert.match(notes(longer), /^The right answer of "check" #1 stands in the drawing/);
  assert.equal(notes({ ...longer, highlight: undefined }), '');
  assert.equal(notes({ ...longer, hide: ['load'] }), '');
  const shot = { ...PICK, image: { ...image, alt: 'A board on a Fulcrum of stone' } };
  assert.match(notes(shot), /^The photo's "alt" on "check" #1 says the right answer/);
  assert.equal(notes({ ...PICK, image }), '');
  assert.equal(notes({ ...shot, image: { ...image, alt: 'A fulcrum and a spring' } }), '');
  const steps = { ...DRAWING, labels: DRAWING.labels.map((l, i) => ({ ...l, text: ['1. Stone', '2. Plank', '3. Push', 'lamp'][i] })) };
  assert.match(notes({ ...ORDER, diagram: 'lever' }, steps), /^The drawing beside "check" #1 numbers the steps/);
  assert.equal(notes({ ...ORDER, diagram: 'lever', hide: ['beam', 'pivot', 'load'] }, steps), '');
});

test('a typed answer may stand in the drawing where another name there could be it, too', () => {
  const named = (...texts) => ({ ...DRAWING, labels: DRAWING.labels.slice(0, texts.length).map((l, i) => ({ ...l, text: texts[i] })) });
  const typed = (accept, drawing, shown = {}) => said([PICK], [{ ...TEXT, accept, diagram: 'lever', ...shown }], drawing);
  // Which corner, which lamp: the student reads its letter in the drawing, and types it.
  assert.deepEqual(typed(['Q', 'corner Q'], named('P', 'Q', 'R')), []);
  assert.deepEqual(typed(['Q', 'corner Q'], named('P', 'Q', 'R'), { highlight: ['pivot'] }), []);
  assert.deepEqual(typed(['green'], named('Red', 'Green', 'Blue')), []);
  assert.deepEqual(typed(['fulcrum'], DRAWING), []);
  assert.match(lessonNotes(lessonOf([PICK], [{ ...TEXT, diagram: 'lever' }])).join('\n'), /^The right answer of "sums" #1 stands in the drawing/, 'but it is pointed out');
  // The only name there, or the only one lit, is the answer itself.
  for (const [drawing, shown] of [[named('5 cm', 'fulcrum')], [named('the fulcrum', 'fulcrum')], [DRAWING, { highlight: ['pivot'] }], [DRAWING, { highlight: ['pivot', 'five'] }], [DRAWING, { hide: ['beam', 'load'] }]]) assert.match(typed(['fulcrum'], drawing, shown).join('\n'), /is the right answer, and stands in the drawing/);
  assert.deepEqual(typed(['fulcrum'], DRAWING, { highlight: ['pivot', 'load'] }), []);
});

test('a number in the drawing that is the answer is pointed out, lit or not: it may be one the student is given', () => {
  const asked = { ...NUMBER, diagram: 'lever' };
  assert.deepEqual(said([PICK], [asked]), []);
  assert.deepEqual(lessonNotes(lessonOf([PICK], [asked])), ['The right answer of "sums" #1 stands in the drawing beside the question. If that gives it away, next time put the shape\'s id in "hide": its label then shows once they have answered.']);
  assert.deepEqual(lessonNotes(lessonOf([PICK], [{ ...asked, hide: ['five'] }])), []);
  const lit = lessonOf([PICK], [{ ...asked, highlight: ['five'] }]);
  assert.deepEqual(checkLesson(lit, { brief: BRIEF }), []);
  assert.match(lessonNotes(lit)[0], /^The right answer of "sums" #1 stands in the drawing/);
});

test('a drawing that is no step stands apart from the steps on the page, and has to be shown by something', () => {
  const lesson = lessonOf([{ ...PICK, ...look }]);
  const read = readLesson({ ...lesson, blocks: [{ type: 'mystery', id: 'x', title: 'Later' }, ...lesson.blocks] }, { brief: BRIEF });
  assert.deepEqual(read.lesson.blocks.map((b) => b.id), ['check', 'sums']);
  assert.deepEqual(read.lesson.drawings.map((b) => b.id), ['lever']);
  assert.deepEqual(read.leftOut.map((x) => x.at), [0]);
  assert.deepEqual(lessonNotes(lesson), [], 'it needs no title');
  lesson.blocks[1].questions = [PICK];
  assert.deepEqual(checkLesson(lesson, { brief: BRIEF }), ['blocks[0].step: is false, so nobody sees this diagram: no question, step, stage or card names it']);
  lesson.blocks = [lesson.blocks[0]];
  assert.equal(readLesson(lesson, { brief: BRIEF }).lesson, null, 'a drawing alone is no lesson');
});

test('order and label questions take a hint and a new case; the page drops a hint it cannot read, and the same answer again is named', () => {
  const [order, names] = [{ ...ORDER, hint: 'What lies lowest?', again: { q: 'And here?', items: ['Lid', 'Spoon', 'Press'] } }, { ...NAMES, hint: 'Which is heavy?', again: { q: 'And now?', diagram: 'lever', targets: ['pivot', 'load'] } }];
  assert.deepEqual(said([order, names]), []);
  assert.deepEqual(lessonNotes(lessonOf([order, names])), []);
  const read = readLesson(lessonOf([{ ...order, hint: 7 }, { ...names, hint: '' }]), { brief: BRIEF });
  assert.deepEqual(read.leftOut, []);
  assert.deepEqual(read.lesson.blocks[0].questions.slice(0, 2), [order, names].map(({ hint: _h, ...rest }) => rest));
  const same = [{ ...order, again: { q: 'And here?', items: ORDER.items } }, { ...names, again: { q: 'And now?', diagram: 'lever', targets: ['load', 'beam'] } }];
  assert.match(lessonNotes(lessonOf(same)).join('\n'), /^The "again" of "check" #1, "check" #2 has the same right answer as its question\./);
});

test('each question’s photo has a place of its own, and its new case’s another', () => {
  const lesson = lessonOf([PICK, { ...PICK, image, again: { image } }], [{ ...NUMBER, image }]);
  assert.deepEqual(photoRefs(lesson).map(([key, , place]) => [key, place]), [
    ['check:1', 'Block "check", question 2\'s photo'],
    ['check:1:again', 'Block "check", question 2\'s photo in "again"'],
    ['sums:0', 'Block "sums", problem 1\'s photo'],
  ]);
});

test('a set of the practice tool, whose page loads no photos, takes no picture, in a new case either', async () => {
  const store = hostedStore();
  const id = `r-${'a'.repeat(24)}`;
  await store.saveBrief(id, BRIEF);
  const [here, there] = InMemoryTransport.createLinkedPair();
  await (await createLearn(store, { page: () => '<!doctype html><title>Lesson</title>' })()).connect(here);
  const client = new Client({ name: 'learn-pictures-test', version: '0.0.0' });
  await client.connect(there);
  const set = async (problem) => client.callTool({ name: 'practice', arguments: { research: id, problems: [problem], sources: [1] } });
  try {
    const { kind: _k, ...again } = NUMBER;
    assert.equal((await set({ ...NUMBER, again: { ...again, answer: 6 } })).isError, undefined);
    assert.equal((await set({ ...NUMBER, image })).isError, true);
    const refused = await set({ ...NUMBER, again: { ...again, image } });
    assert.match(refused.content[0].text, /problems\[0\]\.again: has fields it does not take: image/);
  } finally {
    await client.close();
  }
});

test('a count typed with the noun the question asks about is the count, and with any other word it is as it was typed', () => {
  const rounds = 'A million numbers: how many rounds does merge sort take?';
  for (const typed of ['20 rounds', ' 20 Rounds. ', '20rounds']) assert.equal(countOnly(typed, rounds), '20', typed);
  for (const typed of ['20', '20 comparisons', '20 or 21 rounds', 'rounds', '20%']) assert.equal(countOnly(typed, rounds), typed);
  assert.equal(countOnly('2 minutes', 'How many hours are 120 minutes?'), '2 minutes');
  assert.equal(countOnly('7 rounds', 'After 3 rounds you have 12 points. How many rounds until 28?'), '7');
  assert.equal(countOnly('1 box', 'How many boxes do you need?'), '1');
  assert.equal(countOnly('1 round', rounds), '1');
  assert.equal(countOnly('2 box', 'How many boxes do you need?'), '2 box');
  assert.equal(countOnly('1,000 long steps', 'How many long steps?'), '1,000');
});
