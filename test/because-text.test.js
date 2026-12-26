// A reason on order and label questions ("because", as choice and predict questions have) and on code whose output is
// guessed, and a diagram's "text": what to notice in the drawing. All are optional. The server checks them strictly; the
// page drops one it can't read and keeps the question, the code or the diagram.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkLesson, readLesson, lessonNotes } from '../src/lesson/check.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const PY = await load('python-basics');

const quiz = BALI.lesson.blocks.findIndex((b) => b.type === 'quiz');
const kindAt = (kind) => BALI.lesson.blocks[quiz].questions.findIndex((q) => q.kind === kind);
const diagram = PY.lesson.blocks.findIndex((b) => b.type === 'diagram');
const guessed = PY.lesson.blocks.findIndex((b) => b.type === 'code' && b.task === 'predict');

// Each new field: the example it is tried on, where it is, and what holds it (a question, or the diagram block).
const FIELDS = [
  { name: "an order question's because", ex: BALI, field: 'because', where: `blocks[${quiz}].questions[${kindAt('order')}].because`, of: (l) => l.blocks[quiz].questions[kindAt('order')] },
  { name: "a label question's because", ex: BALI, field: 'because', where: `blocks[${quiz}].questions[${kindAt('label')}].because`, of: (l) => l.blocks[quiz].questions[kindAt('label')] },
  { name: "a diagram's text", ex: PY, field: 'text', where: `blocks[${diagram}].text`, of: (l) => l.blocks[diagram] },
  { name: "a guessed program's because", ex: PY, field: 'because', where: `blocks[${guessed}].because`, of: (l) => l.blocks[guessed] },
];
const withField = (f, v) => {
  const lesson = structuredClone(f.ex.lesson);
  f.of(lesson)[f.field] = v;
  return lesson;
};
const at = (f, re) => new RegExp(`^${f.where.replace(/[[\].]/g, '\\$&')}: ${re.source}`);

for (const f of FIELDS) {
  test(`${f.name}: the server takes one, and the page reads it as it is`, () => {
    const lesson = withField(f, 'Opening comes first: the handle swings out only once you are opening.');
    assert.deepEqual(checkLesson(lesson, { brief: f.ex.research }), []);
    const r = readLesson(lesson, { brief: f.ex.research });
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.lesson, lesson);
  });

  const BAD = [
    ['a number', 42, /must be some text/],
    ['empty', '  ', /must be some text/],
    ['too long', 'x'.repeat(401), /must be at most 400 characters, not 401/],
  ];
  for (const [what, value, re] of BAD) {
    test(`${f.name}: ${what} is refused by the server, and dropped by the page, which keeps the ${f.field === 'text' ? 'diagram' : f.ex === PY ? 'code' : 'question'}`, () => {
      const lesson = withField(f, value);
      const given = structuredClone(lesson);
      const strict = checkLesson(lesson, { brief: f.ex.research });
      assert.ok(strict.some((p) => at(f, re).test(p)), strict.join('\n') || '(no problems)');
      // The page: everything stays, without the field it can't read; the model still hears why.
      const r = readLesson(lesson, { brief: f.ex.research });
      assert.deepEqual(r.leftOut, [], 'nothing is left out');
      assert.equal(r.lesson.blocks.length, lesson.blocks.length);
      const { [f.field]: _dropped, ...rest } = f.of(lesson);
      assert.deepEqual(f.of(r.lesson), rest, `the same, without its ${f.field}`);
      assert.ok(r.problems.some((p) => at(f, re).test(p)), r.problems.join('\n'));
      assert.deepEqual(lesson, given, 'the lesson given is not changed');
    });
  }
}

test('a question or a diagram with a problem of its own is still left out, whatever its new field says', () => {
  const lesson = withField(FIELDS[0], 'Opening comes first.');
  lesson.blocks[quiz].questions[kindAt('order')].items = ['only one'];
  const r = readLesson(lesson, { brief: BALI.research });
  assert.deepEqual(r.leftOut, [{ where: `blocks[${quiz}].questions[${kindAt('order')}]`, part: 'question', title: null, at: quiz }]);
  const drawing = withField(FIELDS[2], 'What to notice.');
  drawing.blocks[diagram].view = [500, 500];
  const d = readLesson(drawing, { brief: PY.research });
  assert.ok(!d.lesson.blocks.some((b) => b.id === PY.lesson.blocks[diagram].id), 'the diagram is left out');
});

test('a program’s because is for one whose output is guessed: another task is told so, and the page shows the block without it', () => {
  const lesson = structuredClone(PY.lesson);
  const k = lesson.blocks.findIndex((b) => b.task === 'modify');
  lesson.blocks[k].because = 'It multiplies.';
  const said = `blocks[${k}].because: is only for predict: why the code prints what it does, shown after the guess`;
  assert.deepEqual(checkLesson(lesson, { brief: PY.research }), [said]);
  const r = readLesson(lesson, { brief: PY.research });
  assert.deepEqual([r.leftOut, r.lesson.blocks[k].because], [[], undefined]);
});

test('teach asks for the because of a guessed program that has none, and names it', () => {
  const lesson = structuredClone(PY.lesson);
  delete lesson.blocks[guessed].because;
  assert.deepEqual(checkLesson(lesson, { brief: PY.research }), [], 'it is not refused');
  const said = lessonNotes(lesson).filter((n) => /because/.test(n));
  assert.deepEqual(said, [`No "because" on "${lesson.blocks[guessed].id}". Next time say why the code prints this, in this order: the page shows it after the guess and in the review, before the notes on single lines.`]);
});

test('a text is for diagrams: another kind of block that takes none is still told so', () => {
  const lesson = structuredClone(BALI.lesson);
  const steps = lesson.blocks.findIndex((b) => b.type === 'steps');
  lesson.blocks[steps].text = 'What to notice.';
  const strict = checkLesson(lesson, { brief: BALI.research });
  assert.ok(strict.some((p) => p.startsWith(`blocks[${steps}]: has fields it does not take: text`)), strict.join('\n'));
});

test('teach asks for a "because" on choice and predict questions only: no note for an order or label question, or a diagram, without one', () => {
  const lesson = structuredClone(BALI.lesson);
  for (const q of lesson.blocks[quiz].questions) if (q.kind === 'order' || q.kind === 'label') delete q.because;
  assert.deepEqual(lessonNotes(lesson), []);
  const python = structuredClone(PY.lesson);
  for (const b of python.blocks) if (b.type === 'diagram') delete b.text;
  assert.deepEqual(lessonNotes(python), []);
});

test('the examples use them: a reason on the balisong order and label questions, and a text on each Python diagram', () => {
  for (const kind of ['order', 'label']) assert.ok(BALI.lesson.blocks[quiz].questions[kindAt(kind)].because, `the ${kind} question has a because`);
  const drawings = PY.lesson.blocks.filter((b) => b.type === 'diagram');
  assert.equal(drawings.length, 2);
  for (const b of drawings) assert.ok(b.text, `diagram "${b.id}" has a text`);
});
