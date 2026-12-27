// The rules a lesson for the teach tool must meet. The model in the chat writes the lesson from its saved research
// brief; nothing here writes or fixes content, it only lists what is wrong, so the model can resend the whole lesson
// at once. Written blocks must cite the brief's sources, practice must not copy the sources' own exercises, and the
// computed blocks (algorithm) and drawn ones (diagram, rig) must hold together. The server checks every lesson with
// this before it draws one; the page reads it again, leniently (readLesson). Both read its text as the student reads
// it, without characters no one sees (cleanLesson). See docs/lesson-format.md for the format.
import { ALGORITHMS } from '../engines/algorithms.js';
import { copyFinder } from '../research/brief.js';
import { sameText, isNear, isRightNumber, numbersIn } from '../page/answers.js';
import { LIMITS as SCENE, STOCK, checkWords } from '../scene/words.js';
import { keepCode, namesLine, onOneLine } from './lines.js';
import { HAS_SIGN, isPrinted, languageOf, mendSigns } from './signs.js';

// How long each text and list of a lesson may be. schema.js states them in the tools' input schemas, for the model to
// read; the check below holds a lesson to them. A host may keep an older copy of the page, which reads a lesson with the
// limits of its day (readLesson). Two have gone up since: a page from before leaves out a problem with more than 8 accepted
// answers, and a note or steps block with a photo whose file name is over 120 characters, and says so where it was.
export const LIMITS = {
  exam: [4, 20], // questions in a test
  examTopics: [2, 5], // what they are on
  id: 32, // a name: a block's, a shape's, a part's
  blocks: 12,
  title: 120, // a topic, a block's title, a column's name
  summary: 100, // a block's summary: one line under its name in the outline of steps (lessons are asked for about 40)
  line: 400, // a step, a card's side, a quiz question, an option, an explanation
  short: 80, // a label, a stage's name, a list item
  note: 360, // a note: a few short sentences
  goal: 160, // the lesson's goal: one sentence
  keyPoints: 4, // what to remember: the recap's key points
  keyPoint: 160, // one of them
  step: 200, // one step of a how-to: one action
  alt: 160, // a photo's description and caption
  file: 240, // a photo's file name: the longest Commons takes
  view: 200, // a diagram's width and height, in its own units
  shapes: 40,
  points: 40, // points in one path, arrow or region
  steps: 15,
  tries: 30, // how many times "Try it" asks for the move
  stages: 10,
  columns: 4,
  rows: 12,
  cards: 30,
  questions: 15,
  options: 5,
  order: 8,
  targets: 10,
  highlight: 10,
  problems: 12,
  accept: 20, // the answers a typed one is held against
  wrong: 4, // likely wrong answers to a typed problem, each with why it is wrong
  solution: 8,
  parts: 20,
  keyframes: 40,
  seconds: 60,
  angle: 1080, // how far a hinge turns either way, in degrees
  references: 10,
  array: [3, 12],
  checkpoints: 8,
  code: 3000, // characters in a code block's code or solution
  codeLines: 60,
  notes: 8, // line notes on a code block, and lines that differ in another language
  also: 3, // other languages beside a code block
  language: 20, // a language's name
  asks: 2, // questions a block offers under Ask
  ask: 120, // one of them
};

// A photo comes from Wikimedia Commons, by its exact file name or by words to search with (src/media/commons.js).
export const IMAGE_FILE = /\.(jpe?g|png|gif|svg|webp|tiff?)$/i;
export const fileName = (s) => String(s).trim().replace(/^(file|image):/i, '').replace(/_/g, ' ');

export const BLOCK_TYPES = ['note', 'diagram', 'steps', 'cycle', 'compare', 'flashcards', 'quiz', 'practice', 'algorithm', 'rig', 'footage', 'code', 'scene'];
// Blocks the model writes from its research: each must cite the brief's sources it came from.
export const CITED = ['note', 'steps', 'cycle', 'compare', 'flashcards', 'quiz', 'practice', 'code'];
const MAY_CITE = ['diagram', 'scene']; // drawn blocks, which can name the sources they come from
// A code block: predict what code prints, then run it; run and play with it; change it to do something new; or write
// it. The page runs it (Python, in the browser), so predictions and attempts are marked against real output: for
// modify and make, against what the block's solution prints.
export const CODE_TASKS = ['predict', 'run', 'modify', 'make'];
export const LANGUAGES = ['python'];
// steps: one block at a time, with review and a recap at the end (the default); page: every block on one page.
export const PACES = ['steps', 'page'];
export const PROBLEM_KINDS = ['number', 'text', 'choice'];
export const PART_SHAPES = ['box', 'cylinder', 'sphere'];
export const TONES = ['ink', 'metal', 'wood', 'skin', 'accent', 'paper', 'blue', 'green'];
export const AXES = ['x', 'y', 'z'];
export const TRACKS = ['hands', 'body'];
export const SHAPE_KINDS = ['circle', 'ellipse', 'rect', 'path', 'arrow', 'region'];
export const SHAPE_STYLES = ['thin', 'dashed', 'filled', 'shaded'];
export const SIDES = ['left', 'right', 'above', 'below'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const QUESTION_KINDS = ['choice', 'predict', 'order', 'label'];
// The kinds a test asks: those the page marks by itself, with nothing beside them; and what each has.
const EXAM_FIELDS = {
  choice: ['q', 'because', 'options', 'answer', 'why'],
  order: ['q', 'because', 'items'],
  number: ['q', 'solution', 'answer', 'tolerance', 'unit', 'wrong'],
  text: ['q', 'solution', 'accept', 'wrong'],
};
export const EXAM_KINDS = Object.keys(EXAM_FIELDS);
export const ID = new RegExp(`^[A-Za-z][A-Za-z0-9_-]{0,${LIMITS.id - 1}}$`);
const NAME = `must be a name of letters, digits, - and _, starting with a letter, at most ${LIMITS.id} long`;
const isName = (v) => typeof v === 'string' && ID.test(v);

const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isPoint = (v) => Array.isArray(v) && v.length === 2 && v.every(isNum);

// The box a shape covers, in the diagram's units: [x0, y0, x1, y1]. Shapes are checked before this is asked.
function shapeBox(s) {
  if (s.kind === 'circle') return [s.at[0] - s.r, s.at[1] - s.r, s.at[0] + s.r, s.at[1] + s.r];
  if (s.kind === 'ellipse') return [s.at[0] - s.r[0], s.at[1] - s.r[1], s.at[0] + s.r[0], s.at[1] + s.r[1]];
  if (s.kind === 'rect') return [s.at[0], s.at[1], s.at[0] + s.size[0], s.at[1] + s.size[1]];
  const xs = s.points.map((p) => p[0]);
  const ys = s.points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const isTriple = (v) => Array.isArray(v) && v.length === 3 && v.every(isNum);

// Returns the problems with a lesson, each naming where it is, such as 'blocks[1].items[2].highlight: ...'. An empty
// list means the lesson can be shown. brief is the saved research the lesson is built from: its sources are what
// blocks cite, its examples what practice must not copy, its references the footage a footage block compares with.
// pictures: whether its questions and problems may show one, which those of the practice tool may not. wrongPicture: what is wrong
// with the name of a ready-made picture in 3D, for a lesson that names one (see findProblems).
export function checkLesson(lesson, { brief, pictures = true, wrongPicture } = {}) {
  return findProblems(lesson, { brief, pictures, wrongPicture }).map(say);
}

// Whether a whole number that is the answer to a question of a test looks rounded: 67 % where its solution has 66.7. Without a
// tolerance the more exact answer would be marked wrong. { n, sure }: n, the number it was rounded from; sure, where the
// solution writes it so ("66.7 ≈ 67"). Else it may be a step on the way that only happens to round to it ("3.2 − 0.2 = 3"),
// so that is remarked on, and no question goes for it. Null for none, or where the question asks for a whole number.
export function roundedFrom({ q, unit = '', answer, tolerance, solution }) {
  if (tolerance || !answer || !Number.isInteger(answer) || typeof q !== 'string' || !Array.isArray(solution) || /\b(?:round(?:ed)?|nearest|whole|integer)\b/i.test(q)) return null;
  const own = Math.abs(answer);
  const percent = /[%％]|\bper ?cent/i.test(`${unit} ${q}`);
  const given = numbersIn(q);
  const roundsTo = (n) => [n, ...(percent ? [100 * n] : [])].some((x) => !isNear(x, Math.round(x)) && Math.round(x) === own);
  const lines = solution.filter((line) => typeof line === 'string' && line.length <= LIMITS.line);
  for (const line of /\bhow many\b/i.test(q) ? [] : lines) {
    for (const [, before, after] of line.matchAll(ROUNDED)) {
      const [n] = numbersIn(before);
      if (numbersIn(after)[0] === own && roundsTo(n)) return { n: Number(n.toPrecision(4)), sure: true };
    }
  }
  const n = lines.flatMap(numbersIn).find((x) => roundsTo(x) && !given.includes(x));
  return n === undefined ? null : { n: Number(n.toPrecision(4)), sure: false };
}
// A number, what says that it is rounded, and what it is rounded to, with no other number between.
const ROUNDED = /(\d+ ?\/ ?\d+|\d[\d.,]*)(?![\d.,])[^\d≈]{0,24}?(?:≈|≃|\\approx\b|(?<!\p{L})(?:rounded(?: (?:up|down|off))?(?: to)?|rounds (?:up |down )?to|about|roughly|approximately|nearly|almost))[^\d]{0,4}(\d[\d.,]*)/giu;

// A test the exam tool was given, as a lesson of one block: { lesson, leftOut, problems }. A field a question has no use for
// (a hint) is passed over, and a likely wrong answer that is none goes by itself. A question that breaks a rule is left out,
// and with the last one on it a topic; the rest is the test, while four questions and half of them remain. Written all over
// again, it would keep the student waiting as long once more. leftOut: what was wrong, for the model. problems: why there is
// no test.
export function readExam(given, { brief } = {}) {
  const [b] = given.blocks;
  const known = (q) => (EXAM_KINDS.includes(q?.kind) ? Object.fromEntries(['topic', 'kind', ...EXAM_FIELDS[q.kind]].filter((f) => q[f] !== undefined).map((f) => [f, q[f]])) : q);
  const asked = b.questions.map(known);
  const found = findProblems({ ...given, blocks: [{ ...b, questions: asked }] }, { brief });
  const amiss = (inWrong) => new Set(found.filter((p) => (p.drop === 'wrong') === inWrong).map((p) => p.item));
  const [out, noWrong] = [amiss(false), amiss(true)];
  const questions = asked.flatMap((q, k) => (out.has(k) ? [] : noWrong.has(k) ? [{ ...q, wrong: undefined }] : [q]));
  if (out.has(undefined) || questions.length < Math.max(LIMITS.exam[0], asked.length / 2)) return { lesson: null, leftOut: [], problems: found.map(say) };
  const topics = b.topics.filter((t) => questions.some((q) => q.topic === t.name));
  return { lesson: { ...given, blocks: [{ ...b, topics, questions }] }, leftOut: found.map(say), problems: [] };
}

// How long an option is for the student: the page shows code without its backticks.
const seenLength = (o) => o.replace(/`([^`\n]+)`/g, '$1').length;

// A text as the student sees it: no backticks, and one space for several.
const looks = (t) => onOneLine(t).replace(/`([^`\n]+)`/g, '$1').replace(/\s+/g, ' ').trim();
// Whether a question offers a word as one to choose: "Is it oxidation or reduction?", "copper, iron or zinc?"
const offers = (text, word) => {
  const w = word.trim().replace(/^(?:the|an?) /i, '').replace(/[\\^$.*+?()[\]{}|]/g, '\\$&').replace(/\s+/g, '\\s+');
  const lead = '(?:(?:the|an?|in|by|to|from|with) )*';
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${w}(?: or |(?:, [^,.?!]+)+,? or |(?<=, ${lead}${w}), or )|(?:[^\\s,.?!]+,? )or ${lead}${w}(?![\\p{L}\\p{N}]))`, 'iu').test(text);
};
// The options of a test's question that name others by their place, which the page mixes: "None of the above", "Both A and B",
// "A only". Not where the letters are names of the question's own: two blocks A and B, or most options, as with blood groups.
const OF_ALL = /\b(?:all|none|both|neither|any|either|each) (?:of )?(?:the )?above\b|^(?:all|none|both|neither) of (?:these|the (?:other )?(?:options|answers|choices))(?: (?:is|are) (?:correct|right|true))?\.?$/i;
const LETTERS = /^(?:(?:[Bb]oth|[Ee]ither|[Nn]either|[Oo]ptions?|[Aa]nswers?) )*\(?[A-H]\)?(?:(?:, | ?& ?| (?:and|or|nor) |, and )\(?[A-H]\)?)+(?: only)?(?: (?:are|is)(?: both| all)? (?:correct|right|true))?\.?$|^(?:[Oo]nly|[Jj]ust) \(?[A-H]\)?\.?$|^\(?[A-H]\)? only\.?$/;
// "The first two", where no other option and not the question speak of first and last things.
const RANKED = /^(?:(?:only|both|just) )?(?:the )?(?:first|last|other) (?:one|two|three|four)(?: (?:options|answers|choices))?(?: (?:is|are)(?: both| all)? (?:correct|right|true))?\.?$/i;
function byPlace(q) {
  const options = q.options.map(looks);
  const ranked = options.filter((o) => RANKED.test(o));
  const lettered = options.filter((o) => LETTERS.test(o));
  const names = [q.q, ...options.filter((o) => !lettered.includes(o))].join(' \n ');
  const isName = (letter) => new RegExp(`(?<!\\p{L})${letter}(?!\\p{L})`, 'u').test(names);
  const placed = 2 * lettered.length > options.length ? [] : lettered.filter((o) => {
    const named = o.match(/(?<!\p{L})[A-H](?!\p{L})/gu);
    return named.every((l) => l.charCodeAt(0) - 65 < options.length) && !named.every(isName);
  });
  return options.find((o) => OF_ALL.test(o) || placed.includes(o) || (ranked.length === 1 && ranked[0] === o && !/\b(?:first|last)\b/i.test([q.q, ...options.filter((x) => x !== o)].join(' '))));
}

// What a lesson checkLesson passed could still do better, for teach's result, in a line for each: the choice and predict
// questions with no "because" (the reason the right answer is right), the blocks with no title, right options that can be
// picked by their length, each "again" with the right answer of its question, and a lesson with no key points. The lesson
// is shown all the same; these lines ask the model to do it next time.
export function lessonNotes(lesson) {
  compareAfresh();
  const notes = [];
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const unreasoned = lesson.blocks.flatMap((b) =>
    b.type === 'quiz' ? b.questions.flatMap((q, k) => ((q.kind === 'choice' || q.kind === 'predict') && q.because === undefined ? [`"${b.id}" #${k + 1}`] : [])) : [],
  );
  if (unreasoned.length) notes.push(`No "because" on ${plural(unreasoned.length, 'question')}: ${unreasoned.join(', ')}. Next time give every choice and predict question one: why the right answer is right, in a sentence. The page shows it with the answer.`);
  // Code: the reason after a guess at what it prints, and the steps that go through a program.
  const silent = lesson.blocks.filter((b) => b.type === 'code' && b.task === 'predict' && b.because === undefined).map((b) => `"${b.id}"`);
  if (silent.length) notes.push(`No "because" on ${silent.join(', ')}. Next time say why the code prints this, in this order: the page shows it after the guess and in the review, before the notes on single lines.`);
  const coded = lesson.blocks.some((b) => b.type === 'code'); // a lesson with none has no block to name
  const byNumber = (s) => [s.text, s.tip, s.mistake, s.why].some((t) => t && namesLine(t));
  const unseen = lesson.blocks.filter((b) => coded && b.type === 'steps' && !b.code && b.items.some(byNumber)).map((b) => `"${b.id}"`);
  if (unseen.length) notes.push(`${unseen.join(', ')} ${unseen.length === 1 ? 'speaks' : 'speak'} of lines by number, and the code is not there to see. Next time name its block in "code", in place of a diagram, and give each step the "lines" it is about.`);
  const early = lesson.blocks.flatMap((b, i) => (b.type === 'steps' && b.code && lesson.blocks.slice(i).some((x) => x.id === b.code && x.task === 'predict') ? [`"${b.id}"`] : []));
  if (early.length) notes.push(`${early.join(', ')} ${early.length === 1 ? 'goes' : 'go'} through code before the student has guessed what it prints. Next time put the steps after the guess.`);
  // A drawing that is no step of its own has no heading.
  const untitled = lesson.blocks.filter((b) => b.title === undefined && b.step !== false).map((b) => `"${b.id}"`);
  if (untitled.length) notes.push(`No "title" on ${plural(untitled.length, 'block')}: ${untitled.join(', ')}. Next time give every block a few words that name its idea: the page shows them as headings and in the outline of steps.`);
  // Each quiz question and practice problem, by the name a line gives it.
  const asked = lesson.blocks.flatMap((b) => (itemsOf(b) ?? []).map((q, k) => [`"${b.id}" #${k + 1}`, q]));
  const picks = asked.flatMap(([name, q]) => [[name, q], [`${name} again`, q.again]]).filter(([, q]) => q?.options);
  // What a picture says may be there for another reason than the answer, so what is not certain is only pointed out.
  const drawings = new Map(lesson.blocks.filter((b) => b.type === 'diagram').map((b) => [b.id, b]));
  const pictured = asked.flatMap(([name, q]) => [[name, q], [`${name} again`, q.again]]).filter(([, q]) => q && !q.targets && (q.diagram || q.image));
  const where = (test) => pictured.filter(([, q]) => test(q, drawings.get(q.diagram)?.labels ?? [])).map(([name]) => name).join(', ');
  const shown = where((q, labels) => givenAway(q, labels).length);
  if (shown) notes.push(`The right answer of ${shown} stands in the drawing beside the question. If that gives it away, next time put the shape's id in "hide": its label then shows once they have answered.`);
  const left = where(leftOver);
  if (left) notes.push(`The drawing beside ${left} names every wrong option and has a "?" for the right one, so ruling out is enough. Next time put the wrong options' shapes in "hide" too.`);
  const numbered = where(numbersSteps);
  if (numbered) notes.push(`The drawing beside ${numbered} numbers the steps to put in order. Next time put those labels in "hide", or show the drawing after the answer.`);
  const told = where((q) => q.image && says(q.image.alt, q));
  if (told) notes.push(`The photo's "alt" on ${told} says the right answer, and it is read out and stands in for a photo that does not load. Next time say what can be seen without naming it.`);
  const longest = picks.filter(([, q]) => q.options.every((o, k) => k === q.answer || seenLength(o) * 1.2 <= seenLength(q.options[q.answer]))).map(([name]) => name);
  if (picks.length >= 3 && longest.length > picks.length / 2) notes.push(`The right option is the longest on ${longest.length} of ${picks.length} questions with options: ${longest.join(', ')}. Next time make the options of a question alike in length and form: the longest can be picked without knowing why.`);
  // Options are the same answer only when they read the same on the page, which runs spaces together: one question may
  // offer both '3' and 3, or 'A' and 'a'. Typed answers are the same when the page marks them alike.
  // An order is the same answer when its items are, and names to put back when the parts are.
  const right = (q) => (q.options ? q.options[q.answer].replace(/\s+/g, ' ').trim() : q.accept ? q.accept[0] : q.items ? q.items.join('\n') : q.targets ? [q.diagram, ...q.targets.toSorted()].join('\n') : `${q.answer}`);
  const repeats = (q) => {
    const [now, then] = [right(q), right(q.again)];
    return now === then || (Boolean(q.accept) && same(then, now));
  };
  const repeated = asked.filter(([, q]) => q.again && repeats(q)).map(([name]) => name);
  if (repeated.length) notes.push(`The "again" of ${repeated.join(', ')} has the same right answer as its question. Next time change the case so the answer changes too: by then the page has shown this one.`);
  if (lesson.keyPoints === undefined) notes.push(`No "keyPoints". Next time give the lesson 2 to ${LIMITS.keyPoints} things to remember: the rule, where it stops, any limit that keeps them safe. The recap shows them.`);
  return notes;
}

// The right answers of a question or problem, and its wrong options.
const answersOf = (q) =>
  Array.isArray(q.options)
    ? [[q.options[q.answer]], q.options.filter((_, k) => k !== q.answer)]
    : [Array.isArray(q.accept) ? q.accept : [`${q.answer}`, `${q.answer} ${q.unit ?? ''}`], []];
// The labels of a question's drawing that can be read, and those that are "?" until it is answered.
const labelsOf = (q, labels, hidden = false) => (Array.isArray(labels) ? labels : []).filter((l) => isTable(l) && typeof l.text === 'string' && Boolean(q.hide?.includes?.(l.on)) === hidden);
// Whether a label is one of these answers. (Telling whether two texts read the same takes a while, so it is asked only of
// those that end alike.)
const letters = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const alike = (a, b) => (a.endsWith(b) || b.endsWith(a)) && a !== '' && b !== '';
const reads = (l, answers) => answers.some((a) => typeof a === 'string' && same(l.text, a));
// Whether two texts of a lesson read the same, for one no longer than an answer may be. A lesson can ask it of a hundred
// thousand pairs, and has a server for itself meanwhile: so each pair is compared once, and only so many are compared in
// full, which are more than any lesson has that was not made for it. After them, two texts are the same letter for letter.
const COMPARED = 200;
let compared = { left: 0, pairs: new Map() };
const compareAfresh = () => (compared = { left: COMPARED, pairs: new Map() });
function same(a, b) {
  if (a === b) return a.trim() !== '';
  if (Math.max(a.length, b.length) > LIMITS.short) return false;
  let known = compared.pairs.get(a);
  if (known === undefined) compared.pairs.set(a, (known = new Map()));
  let answer = known.get(b);
  if (answer === undefined) known.set(b, (answer = mayBeSame(a, b) && compared.left-- > 0 && sameText(a, b)));
  return answer;
}
// They end alike, or are all signs, or have a number each and may be a time: "18:00", "6 pm".
function mayBeSame(a, b) {
  const [x, y] = [letters(a), letters(b)];
  return alike(x, y) || (x === '' && y === '') || (/\d/.test(x) && /\d/.test(y) && /[ap]m$|:/i.test(a + b));
}
// Whether a text has all the words of another in a row, but for a leading article.
const spaced = (t) => ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const holds = (text, words) => typeof text === 'string' && typeof words === 'string' && Math.max(text.length, words.length) <= LIMITS.line && letters(words) !== '' && spaced(text).includes(spaced(words).replace(/^ (?:the|an?) (?=.)/, ' '));
// Whether a text beside a question says its right answer, and none of its wrong options.
const says = (text, q) => {
  const [right, wrong] = answersOf(q);
  return right.some((a) => holds(text, a)) && !wrong.some((a) => holds(text, a));
};

// The words of a text that tell it from another: of three letters or more, "valves" as "valve", without the smallest of a sentence.
const SMALL = new Set('the and for are was were has have its that this these those with from into than then when where which who what how not but you your they them there each all does can'.split(' '));
const telling = (texts) => new Set(texts.flatMap((t) => (typeof t === 'string' && spaced(t).match(/[\p{L}\p{N}]{3,}/gu)) || []).filter((w) => !SMALL.has(w)).map((w) => w.replace(/s$/, '')));
// Whether a text says a name, whole or by a part of it: "Respiration sets the energy free" says "Cellular respiration". A part is a
// third or more of the words that are the name's own, and not in the others the student reads or chooses from.
function tells(text, name, others) {
  if (holds(text, name)) return true;
  const [said, known] = [telling([text]), telling(others)];
  const own = [...telling([name])].filter((w) => !known.has(w));
  const told = own.filter((w) => said.has(w)).length;
  return told > 0 && told * 3 >= own.length;
}

// Whether the text of a question's drawing says what the student is to find out: the right answer, a name that is a "?" or a
// number until then, or two of the things to put in order. The page shows it with the answer then. In doubt it does: a text that
// comes late costs less than one that spoils the question.
export function textTells(q, { text, labels = [] }) {
  const [right, wrong] = answersOf(q);
  const asked = [...labelsOf(q, labels, true), ...labels.filter((l) => q.targets?.includes(l.on))];
  const seen = labels.filter((l) => !asked.includes(l)).map((l) => l.text);
  const told = (names, others = []) => names.filter((name, k) => tells(text, name, [q.q, ...others, ...names.filter((_, j) => j !== k)])).length;
  return right.some((a) => holds(text, a)) || (Boolean(q.options ?? q.accept) && told([right[0]], wrong) > 0) || told(asked.map((l) => l.text), seen) > 0 || told(q.items ?? []) > 1;
}

// What the student needs to read in a drawing, so that a "?" in its place would spoil the question: a number, which may be
// one they are given ("20 N"), and the letter of a corner or a lamp ("Q", "L1"), by which they say which one it is.
const isNumber = (l) => /^[^\p{L}]*\d/u.test(l.text);
const isMark = (l) => /^\s*[a-zα-ω][\d'′]*\s*$/iu.test(l.text);
// The names in a question's drawing that say its right answer, as { on, text, sure }: those it does not hide, but for
// one that stands among the names of wrong options, where the student still has to choose. sure: a name no other in the
// drawing could stand in for, since it is the only one lit up, or, where the answer is typed, the only one there is; not
// a number or a letter, and not a lit part's name inside a longer answer ("The retina at the back"). labels: the drawing's.
function givenAway(q, labels) {
  const seen = labelsOf(q, labels);
  const lit = (l) => Boolean(q.highlight?.includes?.(l.on));
  const [right, wrong] = answersOf(q);
  const inside = (l) => lit(l) && (q.options ?? q.accept) && right.some((a) => holds(a, l.text)) && !seen.some((other) => lit(other) && wrong.some((a) => holds(a, other.text)));
  const alone = (l) => !seen.some((other) => !isNumber(other) && !reads(other, right) && (lit(other) || !lit(l)));
  return seen.flatMap((l) => {
    const said = reads(l, right) && !seen.some((other) => reads(other, wrong) && (lit(other) || !lit(l)));
    return said || inside(l) ? [{ on: l.on, text: l.text, sure: said && !isNumber(l) && !isMark(l) && (Boolean(q.options) || alone(l)) }] : [];
  });
}
// The labels of a question's drawing that name its wrong options and can be read.
const wrongNames = (q, labels) => labelsOf(q, labels).filter((l) => reads(l, answersOf(q)[1]));
// Whether every wrong option's name can be read in a question's drawing, and the right one's is a "?": nobody has to know it.
function leftOver(q, labels) {
  const [right, wrong] = answersOf(q);
  return wrong.length > 0 && labelsOf(q, labels, true).some((l) => reads(l, right)) && wrong.every((a) => wrongNames(q, labels).some((l) => reads(l, [a])));
}
// Whether two or more labels of an order question's drawing say an item's place: "1. Hook down".
function numbersSteps(q, labels) {
  const placed = labelsOf(q, labels).filter((l) => {
    const [, k, name] = l.text.match(/^\s*(\d+)[\s.):]+(.+)$/) ?? [];
    const item = q.items?.[k - 1];
    return typeof item === 'string' && (holds(item, name) || holds(name, item));
  });
  return placed.length > 1;
}

// ---- Text as the student reads it --------------------------------------------------------------------------------
// Lesson text comes from what the model read on the web, and a web page can hold text no one sees: zero-width and tag
// characters, direction overrides, controls. The page sends lesson text to the chat inside the student's own message,
// so text the student cannot read must not be in it. The server (teach) and the page (readLesson) clean lesson text
// where they read it, so the page shows, tells the model and sends the same text; every message is cleaned again just
// before it goes (tidy, in page/asks.js).

// Every way of breaking a line.
const BREAKS = /\r\n|[\r\v\f\u0085\u2028\u2029]/g;
// What no one sees: controls (but a line break or a tab), format characters, the characters a font draws as nothing,
// and half of a surrogate pair. A character is kept only where an emoji or a writing system needs it (keeps).
const UNSEEN = /[^\P{Cc}\n\t]|[\p{Cf}\p{Default_Ignorable_Code_Point}\p{Cs}]/u;
// Format characters that print: marks over the digits after them, such as Arabic's end of a verse (۝).
const PRINTED = /[\u0600-\u0605\u06DD\u070F\u0890\u0891\u08E2\u{110BD}\u{110CD}]/u;
// The scripts where a zero-width joiner or non-joiner picks how letters join or stack: the joined ones (Arabic, Syriac,
// N'Ko, Adlam, Hanifi Rohingya, Mongolian) and those of South and Southeast Asia.
const JOINED = new RegExp(`[${['Arab', 'Syrc', 'Nkoo', 'Adlm', 'Rohg', 'Mong', 'Deva', 'Beng', 'Guru', 'Gujr', 'Orya', 'Taml', 'Telu', 'Knda', 'Mlym', 'Sinh', 'Tibt', 'Mymr', 'Khmr', 'Java', 'Bali', 'Sund', 'Lana'].map((s) => `\\p{scx=${s}}`).join('')}]`, 'u');
// The three flags made of tag letters: Scotland, England and Wales. Other tag letters make no flag, only hidden text.
const TAG_FLAG = /^\u{1F3F4}\u{E0067}\u{E0062}(?:\u{E0073}\u{E0063}\u{E0074}|\u{E0065}\u{E006E}\u{E0067}|\u{E0077}\u{E006C}\u{E0073})\u{E007F}/u;
const is = (re) => (c) => re.test(c);
const isLetter = is(/[\p{L}\p{M}]/u);
const isPicture = is(/\p{Extended_Pictographic}/u);
const isEmoji = is(/\p{Emoji}/u);
const isModifier = is(/\p{Emoji_Modifier}/u);
const isMongolian = (c) => /\p{L}/u.test(c) && /\p{scx=Mong}/u.test(c);
const isJoiner = (c) => c === '\u200C' || c === '\u200D';
const isJoined = (c) => isLetter(c) && JOINED.test(c);

// Whether an unseen character c stays: last is the character kept before it, next the one after it.
function keeps(c, last, next) {
  if (c === '\n' || c === '\t' || PRINTED.test(c)) return true;
  if (isJoiner(c)) {
    // One joiner beside a letter or mark of a script that joins or stacks letters: after it (Persian میخواهم, Hindi
    // क्ष), or before it, unless that is taken out too (an Arabic letter's middle or last form on its own:
    // \u200Dب\u200D, \u200Dب)...
    if (isJoined(last) || (!isJoiner(last) && isJoined(next) && !UNSEEN.test(next))) return true;
    // ...or a zero-width joiner that links two emoji into one (👨‍👩‍👧), after the first one's selector or skin tone.
    return c === '\u200D' && (isPicture(last) || isModifier(last) || last === '\uFE0F') && isPicture(next);
  }
  // One variation selector after an emoji or a keycap's digit: emoji or text style (❤️, ☺︎, 1️⃣).
  if (c === '\uFE0E' || c === '\uFE0F') return isEmoji(last);
  // One Mongolian variation selector or vowel separator after a Mongolian letter.
  if (c >= '\u180B' && c <= '\u180F') return isMongolian(last);
  return false;
}

// Text as the student reads it: every line break a \n, and no character that no one sees, except where an emoji or a
// writing system needs it. Cleaning it again changes nothing.
export function cleanText(text) {
  const s = String(text).replace(BREAKS, '\n');
  if (!UNSEEN.test(s)) return s;
  const chars = [...s];
  let out = '';
  let last = ''; // the last character kept
  for (let i = 0; i < chars.length; i++) {
    const flag = chars[i] === '\u{1F3F4}' ? TAG_FLAG.exec(chars.slice(i, i + 7).join(''))?.[0] : null;
    if (flag) {
      out += flag;
      last = chars[i];
      i += 6;
    } else if (!UNSEEN.test(chars[i]) || keeps(chars[i], last, chars[i + 1] ?? '')) {
      out += chars[i];
      last = chars[i];
    }
  }
  return out;
}

// A value with every piece of text in it cleaned, and on one line: a line break and the spaces round it become one
// space, as the page shows them. (Each run of spaces is read once. A search for \s*\n\s* would start again at every space
// of a run with no line break in it.) lines holds the paths of the texts that keep their lines as they are, inLines of
// the questions that do, without their empty ones; skip, the names of fields left as they are. found gets the path of
// each text that had characters taken out (not counting line breaks). But for code with lines of its own in what a
// question or problem asks, offers and says of the answer: it keeps them (lines.js).
const MAY_HOLD_CODE = /^blocks\[\d+\]\.(?:because|(?:questions|problems)\[\d+\]\.(?:again\.)?(?:q|hint|because|(?:options|why|solution)\[\d+\]|wrong\[\d+\]\.why))$/;
// Texts that are no sentences, or that something is held against: names, code, what a typed answer has to be.
export const AS_WRITTEN = /(?:^|\.)(?:id|type|kind|parent|rig|diagram|on|side|file|search|url|language|algorithm|code|solution|answer|unit|accept\[\d+\]|(?:highlight|hide|targets|references)\[\d+\])$/;
// mend(text, where) gives a text without its dashes; null where none is to be mended.
function cleanAll(v, where, how) {
  const { lines, inLines, skip = [], found = [], mend } = how;
  if (typeof v === 'string') {
    let text = v;
    if (/[^ -~]/.test(v)) { // else plain letters and signs, all of them seen
      const kept = cleanText(v);
      if (kept !== v.replace(BREAKS, '\n')) found.push(where);
      text = lines?.has(where) ? kept : MAY_HOLD_CODE.test(where) ? keepCode(kept, inLines?.has(where)) : kept.replace(/\s+/g, (run) => (run.includes('\n') ? ' ' : run));
    }
    return mend && HAS_SIGN.test(text) && !AS_WRITTEN.test(where) ? mend(text, where) : text;
  }
  if (Array.isArray(v)) return v.map((x, k) => cleanAll(x, `${where}[${k}]`, how));
  // A ready-made picture has its own words, which are ours. What a program prints is no sentence.
  if (isTable(v)) {
    const asWritten = (k) => k === 'picture' || ((k === 'options' || k === 'items') && isPrinted(v));
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, skip.includes(k) ? x : cleanAll(x, where ? `${where}.${k}` : k, mend && asWritten(k) ? { ...how, mend: null } : how)]));
  }
  return v;
}
// Takes the dashes out of the texts of a whole, whose language is read when the first of them comes. mended gets where it
// did.
function mender(whole, mended = []) {
  let language;
  return (text, where) => {
    if (language === undefined) language = languageOf(whole);
    const now = mendSigns(text, language);
    if (now !== text) mended.push(where);
    return now;
  };
}

// A lesson with its text as the student reads it (cleanText). A note's text and code keep their lines; every other text
// is shown on one line, so it is put on one, but for code in a question. The dashes between the parts of its sentences
// are taken out, with the colons between two whole ones (signs.js). found gets where characters no one sees were taken
// out, and mended where a sign was, both worded as checkLesson words where a problem is ("topic", "blocks[0].ask[0]").
// The lesson given is not changed.
export function cleanLesson(lesson, found = [], mended = []) {
  if (!isTable(lesson)) return lesson;
  const [lines, inLines] = [new Set(), new Set()];
  (Array.isArray(lesson.blocks) ? lesson.blocks : []).forEach((b, i) => {
    if (b?.type === 'note') lines.add(`blocks[${i}].text`);
    // A test's question may set out its facts line by line: the runs of an experiment, a small table.
    if (b?.type === 'exam' && Array.isArray(b.questions)) b.questions.forEach((_, k) => inLines.add(`blocks[${i}].questions[${k}].q`));
    if (b?.type !== 'code') return;
    lines.add(`blocks[${i}].code`).add(`blocks[${i}].solution`);
    (Array.isArray(b.also) ? b.also : []).forEach((_, k) => lines.add(`blocks[${i}].also[${k}].code`));
  });
  return cleanAll(lesson, '', { lines, inLines, found, mend: mender(lesson, mended) });
}

// The research a page shows (its topic, sources, references and safety notes), cleaned the same way. Addresses are left as
// they are, and so are the names of sources, signs and all. What it tells the student in our own words is mended too.
const SAID = /^(?:safety|corrections)\[\d+\]\.text$|^references\[\d+\]\.what$|^sources\[\d+\]\.note$/;
export const cleanBrief = (brief) => {
  const mend = mender(brief);
  return cleanAll(brief, '', { skip: ['url'], mend: (text, where) => (SAID.test(where) ? mend(text, where) : text) });
};

// How the page reads a lesson. A host may keep an older copy of the page and show it a lesson written for a newer one,
// so where the server is strict the page is lenient: it ignores fields it does not know, takes any number of blocks,
// and leaves out a block, quiz question or practice problem it still finds a problem with (and then what points at a
// block left out), to show the rest. A question's or problem's "again" it finds a problem with is dropped, and the
// question or problem is shown without it (so is an order or label question's "because" or "hint", and a problem's
// "wrong"); so is
// an optional field that the page can do without, on a block (its summary, a steps block's tries, a diagram's text, any
// block's ask) or on the lesson (its key points), and the rest is shown. It shows nothing when there is no topic or no
// block left, or when the lesson does not match its research: a block cites a source, or footage a reference, that the
// research does not have.
// Returns { lesson, leftOut, problems }: the lesson to show, or null; what was left out, each as { where, part, title,
// at }, where part is 'block', 'question' or 'problem', title is a block's own, and at is the index in lesson.blocks of
// the block it was in or came just before (lesson.blocks.length: after the last); and every problem found, worded as
// checkLesson words them. The lesson returned has the diagrams that are no step of their own ("step": false) in drawings
// (only where there are any), apart from its blocks. Its text is read as the student reads it (cleanLesson), and checked so. The lesson given is not
// changed. wrongPicture is for a lesson as the chat sent it, with a picture's name in the place of the picture (see findProblems).
export function readLesson(given, { brief, wrongPicture } = {}) {
  const problems = [];
  const nothing = () => ({ lesson: null, leftOut: [], problems });
  const lesson = cleanLesson(given);
  const out = new Set(); // "2": blocks[2] is left out; "2:1": question or problem 1 in it is
  // Each round leaves out or drops what has a problem, then looks again, since what pointed at it has one now. Every
  // problem a round finds is in something not yet left out or dropped, so each round leaves out or drops something, or
  // ends.
  for (;;) {
    const found = findProblems(lesson, { brief, wrongPicture, lenient: true, out });
    if (!found.length) break;
    problems.push(...found.map(say));
    for (const p of found) {
      if (p.research) return nothing();
      if (p.block === undefined) {
        // On the lesson itself: what the page can do without is dropped when it cannot read it; any other problem leaves
        // nothing.
        const field = p.where.match(/^\w+/)[0];
        if (!DROPPABLE.includes(field)) return nothing();
        delete lesson[field];
      } else if (p.drop) dropFrom(lesson, p.block, p.item, p.drop);
      else if (p.item === undefined || found.some((q) => q.block === p.block && q.item === undefined && !q.drop)) out.add(`${p.block}`);
      else out.add(`${p.block}:${p.item}`);
    }
    // A quiz or practice block with none of its questions or problems left is left out as a whole.
    lesson.blocks.forEach((b, i) => {
      const items = itemsOf(b);
      if (items?.length && items.every((_, k) => out.has(`${i}:${k}`))) out.add(`${i}`);
    });
    if (lesson.blocks.every((_, i) => out.has(`${i}`))) return nothing();
  }
  // A drawing that is no step of its own stands apart from the steps, for the questions that show it.
  const drawings = lesson.blocks.filter((b, i) => !out.has(`${i}`) && isDrawing(b));
  if (lesson.blocks.every((b, i) => out.has(`${i}`) || isDrawing(b))) return nothing();

  const shown = [];
  const leftOut = [];
  let gap = []; // blocks left out since the last one shown
  lesson.blocks.forEach((b, i) => {
    if (out.has(`${i}`)) {
      const title = typeof b?.title === 'string' && b.title.trim() && b.title.length <= LIMITS.title ? b.title : null;
      gap.push({ where: `blocks[${i}]`, part: 'block', title });
      return;
    }
    if (isDrawing(b)) return;
    const at = shown.length;
    leftOut.push(...gap.map((x) => ({ ...x, at })));
    gap = [];
    const items = itemsOf(b);
    if (items?.some((_, k) => out.has(`${i}:${k}`))) {
      const [key, part] = b.type === 'practice' ? ['problems', 'problem'] : ['questions', 'question'];
      items.forEach((_, k) => out.has(`${i}:${k}`) && leftOut.push({ where: `blocks[${i}].${key}[${k}]`, part, title: null, at }));
      b = { ...b, [key]: items.filter((_, k) => !out.has(`${i}:${k}`)) };
    }
    shown.push(b);
  });
  leftOut.push(...gap.map((x) => ({ ...x, at: shown.length })));
  return { lesson: { ...lesson, blocks: shown, ...(drawings.length ? { drawings } : {}) }, leftOut, problems };
}

const isDrawing = (b) => b?.type === 'diagram' && b.step === false;
const DROPPABLE = ['goal', 'image', 'level', 'pace', 'keyPoints'];
// A block's questions, of a quiz or a test, or practice problems: what the page may leave out one at a time.
function itemsOf(b) {
  const items = b?.type === 'quiz' || b?.type === 'exam' ? b.questions : b?.type === 'practice' ? b.problems : null;
  return Array.isArray(items) ? items : null;
}
// Drops a field from block i, or from its quiz question or practice problem k. The lesson is readLesson's own copy; the
// block and the item are copied before the field goes, so the lesson it was given is not changed.
function dropFrom(lesson, i, k, field) {
  const b = lesson.blocks[i];
  const without = (x) => {
    const { [field]: _dropped, ...kept } = x;
    return kept;
  };
  const key = b.type === 'practice' ? 'problems' : 'questions';
  const next = k === undefined ? without(b) : { ...b, [key]: b[key].map((y, n) => (n === k ? without(y) : y)) };
  lesson.blocks = lesson.blocks.map((x, j) => (j === i ? next : x));
}
const say = (p) => `${p.where}: ${p.what}`;

// Every problem with a lesson, as { where, what }, with where it is: block is the index of the block it is in, and
// item the index of the quiz question or practice problem in that block; research marks a lesson that does not match
// its research, and drop names a field the page can do without, which it drops: of the question or problem it is in
// ("again", an order or label question's "because" or "hint", a number or text problem's "wrong"), or of the block (its "summary", a
// steps block's "tries" or "code", a diagram's "text", a code block's "because", any block's "ask").
// lenient and out are for readLesson: lenient ignores fields it does not know, and takes any number of blocks and a
// lesson with no goal; out holds what was left out, which is not checked and cannot be pointed at.
function findProblems(lesson, { brief, wrongPicture, lenient = false, pictures = true, out = new Set() } = {}) {
  compareAfresh();
  const problems = [];
  let unit = {}; // the block, and the question or problem in it, that what is found now is in
  const bad = (where, what) => {
    problems.push({ where, what, ...unit });
    return false;
  };
  // A citation of a source or reference the research brief does not have: the lesson is not from this research.
  const mismatch = (where, what) => {
    problems.push({ where, what, ...unit, research: true });
    return false;
  };

  // Each returns true when the value is fine, and says what is wrong otherwise.
  const text = (where, v, max, { optional = false } = {}) => {
    if (v === undefined && optional) return true;
    if (typeof v !== 'string' || !v.trim()) return bad(where, 'must be some text'), false;
    const { length } = onOneLine(v); // the rows round code don't count
    if (length > max) return bad(where, `must be at most ${max} characters, not ${length}`), false;
    return true;
  };
  // The entries of a list to check. A wrong number of them is one problem, and what is wrong inside them is found too, so
  // one reply names everything. A list more than twice as long as it may be is read only that far: more than half of it
  // has to go, and what is wrong there may go with it.
  const list = (where, v, min, max) => {
    const range = max === Infinity ? `${min} or more` : `${min} to ${max}`;
    if (!Array.isArray(v)) return bad(where, `must be a list of ${range}`), [];
    if (v.length < min || v.length > max) bad(where, `must have ${range} entries, not ${v.length}`);
    return v.slice(0, 2 * max);
  };
  const table = (where, v, keys) => {
    if (!isTable(v)) return bad(where, 'must be an object'), false;
    const extra = Object.keys(v).filter((k) => !keys.includes(k));
    if (extra.length && !lenient) bad(where, `has fields it does not take: ${extra.join(', ')} (it takes ${keys.join(', ')})`);
    return true;
  };
  // An optional field the page can do without: what is wrong in it is put down to the field, which the page drops. Inside
  // an "again", the "again" is what goes, since the page drops a field of the question or problem itself.
  const droppable = (field, check) => {
    const was = unit;
    unit = { ...unit, drop: unit.drop ?? field };
    check();
    unit = was;
  };
  const oneOf = (where, v, options, { optional = false } = {}) => {
    if (v === undefined && optional) return true;
    if (!options.includes(v)) return bad(where, `must be one of ${options.join(', ')}`), false;
    return true;
  };
  // A photo: { file } or { search }, with what it shows (alt) and an optional caption, which a question's photo has not.
  const image = (where, v, fields = ['file', 'search', 'alt', 'caption']) => {
    if (v === undefined || !table(where, v, fields)) return;
    if ((v.file === undefined) === (v.search === undefined)) bad(where, 'needs "file" (the exact name of a Wikimedia Commons file) or "search" (words to search Commons with), one of the two');
    if (v.file !== undefined && text(`${where}.file`, v.file, LIMITS.file) && (/^[a-z]+:\/\//i.test(v.file) || !IMAGE_FILE.test(fileName(v.file)))) {
      bad(`${where}.file`, 'must be a Commons file name such as "Rubik\'s cube.svg" (jpg, png, gif, svg, webp or tiff), not a link');
    }
    if (v.search !== undefined) text(`${where}.search`, v.search, LIMITS.short);
    text(`${where}.alt`, v.alt, LIMITS.alt);
    text(`${where}.caption`, v.caption, LIMITS.alt, { optional: true });
  };

  if (!table('lesson', lesson, ['topic', 'level', 'goal', 'image', 'pace', 'keyPoints', 'blocks'])) return problems;
  text('topic', lesson.topic, LIMITS.title);
  text('goal', lesson.goal, LIMITS.goal, { optional: lenient });
  image('image', lesson.image);
  oneOf('level', lesson.level, LEVELS, { optional: true });
  oneOf('pace', lesson.pace, PACES, { optional: true });
  // What to remember: the recap shows them.
  if (lesson.keyPoints !== undefined) list('keyPoints', lesson.keyPoints, 2, LIMITS.keyPoints).forEach((p, k) => text(`keyPoints[${k}]`, p, LIMITS.keyPoint));
  const blocks = list('blocks', lesson.blocks, 1, lenient ? Infinity : LIMITS.blocks);
  if (!blocks.length || blocks.length < lesson.blocks.length) return problems; // none, or more than are read

  // The names in a list, whatever else is wrong with it or with what they name: what the lesson may point at.
  const idsIn = (v, key = 'id') => new Set((Array.isArray(v) ? v : []).filter(isTable).map((x) => x[key]).filter((id) => typeof id === 'string'));

  // First pass: block ids and each diagram's shapes and labels, so a block can point at a diagram after it.
  const ids = new Set();
  const diagrams = new Map(); // id -> { shapes: Set, labelled: Set, labels }
  const programs = new Map(); // id of a code block -> how many lines its code has
  const pointedAt = new Set(); // the ids of those that a step, stage, card or question shows
  lesson.blocks.forEach((b, i) => {
    if (!isTable(b) || out.has(`${i}`)) return;
    unit = { block: i };
    if (isName(b.id)) {
      if (ids.has(b.id)) bad(`blocks[${i}].id`, `"${b.id}" is used by another block`);
      ids.add(b.id);
    }
    if (b.type === 'diagram' && typeof b.id === 'string') diagrams.set(b.id, { shapes: idsIn(b.shapes), labelled: idsIn(b.labels, 'on'), labels: b.labels });
    if (b.type === 'code' && typeof b.id === 'string') programs.set(b.id, typeof b.code === 'string' && b.code.trim() ? b.code.split('\n').length : 0);
  });
  unit = {};

  // A diagram's id as a message says it: only the start of one far too long, since every step and shape that points at the
  // diagram says it again.
  const called = (id) => (String(id).length > 2 * LIMITS.id ? `${String(id).slice(0, 2 * LIMITS.id)}…` : id);
  // A diagram id and shape ids on it, as a step, stage, card or reveal names them.
  const pointAt = (where, diagram, highlight) => {
    const d = diagrams.get(diagram);
    pointedAt.add(diagram);
    if (!d) return bad(`${where}.diagram`, `"${called(diagram)}" is not a diagram in this lesson${diagrams.size ? ` (diagrams: ${[...diagrams.keys()].map(called).join(', ')})` : ''}`), null;
    if (highlight !== undefined) list(`${where}.highlight`, highlight, 1, LIMITS.highlight).forEach((h, k) => {
      if (!d.shapes.has(h)) bad(`${where}.highlight[${k}]`, `"${h}" is not a shape on diagram "${called(diagram)}"`);
    });
    return d;
  };
  const maybePointAt = (where, v) => {
    if (v.diagram === undefined) {
      if (v.highlight !== undefined) bad(`${where}.highlight`, 'needs a diagram to highlight shapes on');
      return;
    }
    pointAt(where, v.diagram, v.highlight);
  };

  const shape = (where, s, [w, h], seen) => {
    if (!isTable(s)) return bad(where, 'must be an object');
    const fields = { circle: ['at', 'r'], ellipse: ['at', 'r'], rect: ['at', 'size', 'corner'], path: ['points', 'curve', 'closed'], arrow: ['points', 'curve'], region: ['points'] };
    if (!oneOf(`${where}.kind`, s.kind, SHAPE_KINDS)) return;
    table(where, s, ['id', 'kind', 'style', ...fields[s.kind]]);
    if (!isName(s.id)) bad(`${where}.id`, NAME);
    else if (seen.has(s.id)) bad(`${where}.id`, `"${s.id}" is used by another shape on this diagram`);
    else seen.add(s.id);
    oneOf(`${where}.style`, s.style, SHAPE_STYLES, { optional: true });
    let ok = true;
    let points;
    if (s.kind === 'circle' || s.kind === 'ellipse' || s.kind === 'rect') {
      if (!isPoint(s.at)) ok = bad(`${where}.at`, 'must be [x, y]');
    }
    if (s.kind === 'circle' && !(isNum(s.r) && s.r > 0)) ok = bad(`${where}.r`, 'must be a number above 0');
    if (s.kind === 'ellipse' && !(isPoint(s.r) && s.r[0] > 0 && s.r[1] > 0)) ok = bad(`${where}.r`, 'must be [rx, ry], both above 0');
    if (s.kind === 'rect') {
      if (!(isPoint(s.size) && s.size[0] > 0 && s.size[1] > 0)) ok = bad(`${where}.size`, 'must be [width, height], both above 0');
      if (s.corner !== undefined && !(isNum(s.corner) && s.corner >= 0)) bad(`${where}.corner`, 'must be a number, 0 or more');
    }
    if (s.kind === 'path' || s.kind === 'arrow' || s.kind === 'region') {
      points = list(`${where}.points`, s.points, s.kind === 'region' ? 3 : 2, LIMITS.points);
      if (!points.length) ok = false;
      else if (!points.every(isPoint)) ok = bad(`${where}.points`, 'must each be [x, y]');
      for (const flag of ['curve', 'closed']) if (s[flag] !== undefined && typeof s[flag] !== 'boolean') bad(`${where}.${flag}`, 'must be true or false');
    }
    if (!ok) return;
    const [x0, y0, x1, y1] = shapeBox({ ...s, points });
    if (x0 < 0 || y0 < 0 || x1 > w || y1 > h) bad(where, `goes outside the diagram's view, 0 to ${w} across and 0 to ${h} down`);
  };

  const options = (where, q) => {
    const all = list(`${where}.options`, q.options, 2, LIMITS.options);
    all.forEach((o, k) => text(`${where}.options[${k}]`, o, LIMITS.line));
    if (new Set(all).size !== all.length) bad(`${where}.options`, 'must all be different');
    // The answer and the reasons go by the options, one for one, so they are held against a right number of them: with an
    // option too many, a reason more is not what is missing. What the reasons say is read either way.
    const counted = all.length >= 2 && all.length <= LIMITS.options;
    const answered = Number.isInteger(q.answer) && q.answer >= 0 && q.answer < all.length;
    if (counted && !answered) bad(`${where}.answer`, `must be the index of the right option, 0 to ${all.length - 1}`);
    const why = Array.isArray(q.why) ? q.why : [];
    const paired = counted && why.length === all.length;
    if (counted && !paired) bad(`${where}.why`, `must have one entry per option (${all.length}): why each wrong option is wrong, and null for the right one`);
    why.slice(0, 2 * LIMITS.options).forEach((y, k) => {
      if (paired && answered && k === q.answer) {
        if (y !== null) bad(`${where}.why[${k}]`, 'must be null: it is the right option');
      } else if (y !== null || (paired && answered)) text(`${where}.why[${k}]`, y, LIMITS.line);
    });
  };

  // A question's or problem's "again": the same kind on a new case, in its fields without kind, which the review asks in
  // place of the one the student missed. check checks it as it checks the question or problem. What it finds is marked, so
  // the page drops the "again" and keeps the question or problem.
  const again = (where, v, fields, check) => {
    if (v === undefined) return;
    const was = unit;
    unit = { ...unit, drop: 'again' };
    if (table(where, v, fields)) check(where, v);
    unit = was;
  };

  // What a question or problem shows with its words: a drawing of the lesson, with parts lit up and names that wait for
  // the answer, or a photo. A name that gives the answer away has to wait, too.
  const PICTURE = pictures ? ['diagram', 'highlight', 'hide', 'image'] : [];
  const picture = (where, q) => {
    image(`${where}.image`, q.image, ['file', 'search', 'alt']);
    if (q.diagram === undefined) {
      for (const f of ['highlight', 'hide']) if (q[f] !== undefined) bad(`${where}.${f}`, 'needs a diagram to name shapes on');
      return;
    }
    if (q.image !== undefined) bad(`${where}.image`, 'is one picture too many: a question shows its diagram or a photo');
    const d = pointAt(where, q.diagram, q.highlight);
    if (d && q.hide !== undefined) list(`${where}.hide`, q.hide, 1, LIMITS.highlight).forEach((h, k) => {
      if (!d.labelled.has(h)) bad(`${where}.hide[${k}]`, `"${h}" has no label on diagram "${called(q.diagram)}" to hide`);
    });
    if (!d || lenient) return;
    const others = wrongNames(q, d.labels).map((l) => `"${called(l.on)}"`);
    const too = others.length ? `. Hide ${others.join(', ')} too: with the wrong options' names there, ruling out is enough` : '';
    givenAway(q, d.labels).filter((l) => l.sure).forEach((l) => bad(`${where}.hide`, `must have "${l.on}": its label "${l.text}" is the right answer, and stands in the drawing beside the question${too}`));
  };

  // A quiz question of the given kind, apart from its kind: what it has, and what its "again" has too.
  const QUESTION_FIELDS = {
    choice: ['q', 'options', 'answer', 'why', 'because', 'hint', 'reveal', ...PICTURE],
    order: ['q', 'items', 'because', 'hint', ...PICTURE],
    label: ['q', 'diagram', 'targets', 'because', 'hint'],
  };
  QUESTION_FIELDS.predict = QUESTION_FIELDS.choice;
  const question = (where, q, kind) => {
    text(`${where}.q`, q.q, LIMITS.line);
    novel(`${where}.q`, q.q);
    if (kind === 'choice' || kind === 'predict') {
      options(where, q);
      for (const f of ['because', 'hint']) text(`${where}.${f}`, q[f], LIMITS.line, { optional: true });
      if (q.reveal !== undefined && table(`${where}.reveal`, q.reveal, ['diagram', 'highlight'])) pointAt(`${where}.reveal`, q.reveal.diagram, q.reveal.highlight);
    } else {
      // Why the order is what it is, or what tells the parts apart, and a nudge after a miss: the page can do without them.
      for (const f of ['because', 'hint']) if (q[f] !== undefined) droppable(f, () => text(`${where}.${f}`, q[f], LIMITS.line));
    }
    if (kind === 'order') {
      const items = list(`${where}.items`, q.items, 3, LIMITS.order);
      items.forEach((it, k) => text(`${where}.items[${k}]`, it, LIMITS.short));
      if (new Set(items).size !== items.length) bad(`${where}.items`, 'must all be different');
    }
    if (kind !== 'label') return picture(where, q);
    const d = pointAt(where, q.diagram);
    const targets = list(`${where}.targets`, q.targets, 1, LIMITS.targets);
    if (new Set(targets).size !== targets.length) bad(`${where}.targets`, 'must all be different');
    targets.forEach((t, k) => {
      if (d && !d.shapes.has(t)) bad(`${where}.targets[${k}]`, `"${t}" is not a shape on diagram "${called(q.diagram)}"`);
      else if (d && !d.labelled.has(t)) bad(`${where}.targets[${k}]`, `"${t}" has no label on diagram "${called(q.diagram)}" to name it with`);
    });
  };

  const FIELDS = {
    diagram: ['title', 'view', 'shapes', 'labels', 'text', 'step'],
    steps: ['title', 'diagram', 'code', 'items', 'tries'],
    cycle: ['title', 'loop', 'stages'],
    compare: ['title', 'columns', 'rows'],
    flashcards: ['title', 'cards'],
    quiz: ['title', 'questions'],
    note: ['title', 'text', 'image'],
    practice: ['title', 'problems'],
    algorithm: ['title', 'algorithm', 'input'],
    rig: ['title', 'parts', 'keyframes'],
    footage: ['title', 'track', 'references', 'checkpoints'],
    code: ['title', 'language', 'task', 'prompt', 'code', 'solution', 'hint', 'because', 'notes', 'also'],
    scene: ['title', 'picture'],
    exam: ['level', 'topics', 'questions'],
  };
  const sourceIds = new Set((brief?.sources ?? []).map((s) => s.id));
  const refIds = new Set((brief?.references ?? []).map((r) => r.id));
  const copied = copyFinder(brief?.examples ?? []);
  // Text that copies one of the sources' exercises. Comparing goes word by word, so text more than twice as long as it may
  // be is not compared: it is told its length, and most of it has to go.
  const novel = (where, q) => {
    const e = typeof q === 'string' && q.length <= 2 * LIMITS.line ? copied(q) : null;
    if (e) bad(where, `copies an exercise from source ${e.source} ("${e.text.slice(0, 60)}${e.text.length > 60 ? '…' : ''}"): change the situation, the numbers and the wording`);
  };
  // Every rig, whatever is wrong with it, and the end of its move: the time of its last keyframe. When that one has no time,
  // or none after the keyframe before, the end is not known, and is taken to be the latest a move may have.
  const rigs = new Map();
  lesson.blocks.forEach((b, i) => {
    if (!isTable(b) || b.type !== 'rig' || typeof b.id !== 'string' || out.has(`${i}`)) return;
    const frames = Array.isArray(b.keyframes) ? b.keyframes : [];
    const end = frames.at(-1)?.t;
    rigs.set(b.id, isNum(end) && end > (frames.at(-2)?.t ?? 0) ? end : LIMITS.seconds);
  });
  // Checks a quiz question or practice problem, with what it finds put down to it.
  const item = (i, k, check) => {
    if (out.has(`${i}:${k}`)) return;
    unit = { block: i, item: k };
    check();
    unit = { block: i };
  };
  // The likely wrong answers to a number or text problem, each with why it is wrong, which the page shows when the student
  // types one. So the page has to mark each of them wrong, and to tell it from those before it. answer checks one by
  // itself, right holds the problem's right answers, and same(a, b) is whether the page takes a for b.
  const wrongs = (where, v, { answer, right, same }) => {
    const before = [];
    list(where, v, 1, LIMITS.wrong).forEach((w, n) => {
      const at = `${where}[${n}]`;
      if (!table(at, w, ['answer', 'why'])) return;
      text(`${at}.why`, w.why, LIMITS.line);
      if (!answer(`${at}.answer`, w.answer)) return;
      const twin = before.find(([, b]) => same(w.answer, b));
      if (right.some((r) => same(w.answer, r))) bad(`${at}.answer`, `must be a wrong answer: the page marks ${JSON.stringify(w.answer)} right`);
      else if (twin) bad(`${at}.answer`, `must differ from wrong[${twin[0]}]: the page takes ${JSON.stringify(w.answer)} and ${JSON.stringify(twin[1])} for the same answer`);
      before.push([n, w.answer]);
    });
  };
  // A practice problem of the given kind, apart from its kind: what a number, text or choice problem has, and what its
  // "again" has too.
  const PROBLEM_FIELDS = Object.fromEntries(Object.entries({ number: ['answer', 'tolerance', 'unit', 'wrong'], text: ['accept', 'wrong'], choice: ['options', 'answer', 'why'] }).map(([kind, own]) => [kind, ['q', 'hint', 'solution', ...own, ...PICTURE]]));
  const problem = (where, q, kind) => {
    if (text(`${where}.q`, q.q, LIMITS.line)) novel(`${where}.q`, q.q);
    text(`${where}.hint`, q.hint, LIMITS.line, { optional: true });
    list(`${where}.solution`, q.solution, 1, LIMITS.solution).forEach((line, n) => text(`${where}.solution[${n}]`, line, LIMITS.line));
    if (kind === 'number') {
      const answer = (at, v) => isNum(v) || bad(at, 'must be a number');
      const right = answer(`${where}.answer`, q.answer) ? [q.answer] : [];
      if (q.tolerance !== undefined && !(isNum(q.tolerance) && q.tolerance >= 0)) bad(`${where}.tolerance`, 'must be a number, 0 or more: how far off an answer may be');
      text(`${where}.unit`, q.unit, LIMITS.short, { optional: true });
      // As the page marks a number (typedView, in page/lesson.js). In a test a loss with a minus is right (answers.js), so there it
      // is no wrong answer either; a lesson that names it as one keeps its word.
      const lost = (a, b) => lesson.blocks[unit.block]?.type === 'exam' && typeof q.q === 'string' && right.includes(b) && isRightNumber(String(a), a, { answer: b, tolerance: q.tolerance, q: q.q });
      if (q.wrong !== undefined) droppable('wrong', () => wrongs(`${where}.wrong`, q.wrong, { answer, right, same: (a, b) => isNear(a, b, q.tolerance) || lost(a, b) }));
    }
    if (kind === 'text') {
      const answer = (at, v) => text(at, v, LIMITS.short);
      const right = list(`${where}.accept`, q.accept, 1, LIMITS.accept).filter((a, n) => answer(`${where}.accept[${n}]`, a));
      if (q.wrong !== undefined) droppable('wrong', () => wrongs(`${where}.wrong`, q.wrong, { answer, right, same }));
    }
    if (kind === 'choice') options(where, q);
    picture(where, q);
  };

  lesson.blocks.forEach((b, i) => {
    if (out.has(`${i}`)) return;
    unit = { block: i };
    const at = `blocks[${i}]`;
    if (!isTable(b)) return bad(at, 'must be an object');
    // A test (exam) is a tool of its own: BLOCK_TYPES, which the model reads, does not name it.
    if (b.type !== 'exam' && !oneOf(`${at}.type`, b.type, BLOCK_TYPES)) return;
    table(at, b, ['type', 'id', 'ask', ...FIELDS[b.type], 'summary', ...([...CITED, ...MAY_CITE].includes(b.type) ? ['sources'] : [])]);
    if (CITED.includes(b.type) || (MAY_CITE.includes(b.type) && b.sources !== undefined)) {
      if (!Array.isArray(b.sources) || b.sources.length === 0) bad(`${at}.sources`, 'must list the ids of the research sources this block comes from');
      else b.sources.forEach((id, k) => {
        if (brief && !sourceIds.has(id)) mismatch(`${at}.sources[${k}]`, `${JSON.stringify(id)} is not a source in the research brief`);
      });
    }
    if (!isName(b.id)) bad(`${at}.id`, NAME);
    text(`${at}.title`, b.title, LIMITS.title, { optional: b.type !== 'scene' });
    // What the step is for, in a line: shown under its name in the outline of steps.
    if (b.summary !== undefined) droppable('summary', () => text(`${at}.summary`, b.summary, LIMITS.summary));
    // Questions a curious student would ask at this step: the page offers them under Ask.
    if (b.ask !== undefined) droppable('ask', () => list(`${at}.ask`, b.ask, 0, LIMITS.asks).forEach((q, k) => text(`${at}.ask[${k}]`, q, LIMITS.ask)));

    if (b.type === 'diagram') {
      const view = isPoint(b.view) && b.view.every((v) => v > 0 && v <= LIMITS.view) ? b.view : null;
      if (!view) bad(`${at}.view`, `must be [width, height], each above 0 and at most ${LIMITS.view}`);
      const seen = new Set();
      list(`${at}.shapes`, b.shapes, 1, LIMITS.shapes).forEach((s, k) => shape(`${at}.shapes[${k}]`, s, view ?? [Infinity, Infinity], seen));
      if (b.labels !== undefined) {
        const drawn = idsIn(b.shapes);
        const named = new Set();
        list(`${at}.labels`, b.labels, 0, LIMITS.shapes).forEach((l, k) => {
          const where = `${at}.labels[${k}]`;
          if (!table(where, l, ['on', 'text', 'side'])) return;
          if (!drawn.has(l.on)) bad(`${where}.on`, `"${l.on}" is not a shape on this diagram`);
          else if (named.has(l.on)) bad(`${where}.on`, `"${l.on}" already has a label`);
          named.add(l.on);
          text(`${where}.text`, l.text, LIMITS.short);
          oneOf(`${where}.side`, l.side, SIDES, { optional: true });
        });
      }
      // What to notice in the drawing, under it.
      if (b.text !== undefined) droppable('text', () => text(`${at}.text`, b.text, LIMITS.line));
      // Whether it is a step of the lesson, or only there for what names it.
      if (b.step !== undefined) droppable('step', () => typeof b.step === 'boolean' || bad(`${at}.step`, 'must be true or false'));
    }

    if (b.type === 'steps') {
      if (b.diagram !== undefined) pointAt(at, b.diagram);
      // The program they go through, which stands where a drawing or a rig would, with the lines each step lights in it.
      const codeLines = programs.get(b.code);
      if (b.code !== undefined) droppable('code', () => {
        if (!codeLines) bad(`${at}.code`, codeLines === 0 ? `"${called(b.code)}" has no code to go through` : `"${called(b.code)}" is not a code block in this lesson${programs.size ? ` (code blocks: ${[...programs.keys()].map(called).join(', ')})` : ''}`);
        if (b.diagram !== undefined || (Array.isArray(b.items) && b.items.some((s) => s?.rig !== undefined))) bad(`${at}.code`, 'is one picture too many: steps show a diagram, a rig or the code they go through');
        if (codeLines && Array.isArray(b.items)) b.items.slice(0, 2 * LIMITS.steps).forEach((s, i) => {
          if (s?.lines !== undefined) list(`${at}.items[${i}].lines`, s.lines, 1, LIMITS.highlight).forEach((n, j) => {
            if (!(Number.isInteger(n) && n >= 1 && n <= codeLines)) bad(`${at}.items[${i}].lines[${j}]`, `must be a line of the code, 1 to ${codeLines}`);
          });
        });
      });
      list(`${at}.items`, b.items, 2, LIMITS.steps).forEach((s, k) => {
        const where = `${at}.items[${k}]`;
        if (!table(where, s, ['text', 'image', 'highlight', 'lines', 'tip', 'mistake', 'why', 'rig', 't'])) return;
        if (s.rig !== undefined || s.t !== undefined) {
          if (s.rig === undefined) bad(`${where}.rig`, 'must name the rig block that t is a time in');
          else if (!rigs.has(s.rig)) bad(`${where}.rig`, `"${s.rig}" is not a rig block in this lesson`);
          else if (!(isNum(s.t) && s.t >= 0 && s.t <= rigs.get(s.rig))) bad(`${where}.t`, `must be a time in the rig's move, 0 to ${rigs.get(s.rig)} s`);
        }
        text(`${where}.text`, s.text, LIMITS.step);
        image(`${where}.image`, s.image);
        for (const f of ['tip', 'mistake', 'why']) text(`${where}.${f}`, s[f], LIMITS.line, { optional: true });
        if (s.highlight !== undefined) {
          if (b.diagram === undefined) bad(`${where}.highlight`, 'needs the block to name a diagram');
          else pointAt(where, b.diagram, s.highlight);
        }
        // Without the code (the page may have dropped it) they light nothing.
        if (s.lines !== undefined && b.code === undefined && !lenient) bad(`${where}.lines`, 'needs the block to name the code block they are lines of, in "code"');
      });
      // Try it: do the move count times, and say how many worked; target is how many should.
      if (b.tries !== undefined) droppable('tries', () => {
        const where = `${at}.tries`;
        if (!table(where, b.tries, ['count', 'target', 'what'])) return;
        const { count, target, what } = b.tries;
        const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
        const counted = whole(count, 2, LIMITS.tries);
        if (!counted) bad(`${where}.count`, `must be a whole number from 2 to ${LIMITS.tries}: how many times to do the move`);
        if (!whole(target, 1, counted ? count : LIMITS.tries)) bad(`${where}.target`, `must be a whole number from 1 to ${counted ? count : 'count'}: how many of the tries should work`);
        text(`${where}.what`, what, LIMITS.step, { optional: true });
      });
    }

    if (b.type === 'cycle') {
      if (typeof b.loop !== 'boolean') bad(`${at}.loop`, 'must be true (the last stage leads back to the first) or false');
      list(`${at}.stages`, b.stages, 2, LIMITS.stages).forEach((s, k) => {
        const where = `${at}.stages[${k}]`;
        if (!table(where, s, ['name', 'text', 'diagram', 'highlight'])) return;
        text(`${where}.name`, s.name, LIMITS.short);
        text(`${where}.text`, s.text, LIMITS.line);
        maybePointAt(where, s);
      });
    }

    if (b.type === 'compare') {
      const columns = list(`${at}.columns`, b.columns, 2, LIMITS.columns);
      columns.forEach((c, k) => text(`${at}.columns[${k}]`, c, LIMITS.title));
      // Cells are counted against a right number of columns only, as reasons are against options.
      const counted = columns.length >= 2 && columns.length <= LIMITS.columns;
      list(`${at}.rows`, b.rows, 1, LIMITS.rows).forEach((r, k) => {
        const where = `${at}.rows[${k}]`;
        if (!table(where, r, ['aspect', 'cells'])) return;
        text(`${where}.aspect`, r.aspect, LIMITS.title);
        const cells = Array.isArray(r.cells) ? r.cells : [];
        if (counted && cells.length !== columns.length) bad(`${where}.cells`, `must have one entry per column (${columns.length})`);
        cells.slice(0, 2 * LIMITS.columns).forEach((c, n) => text(`${where}.cells[${n}]`, c, LIMITS.line));
      });
    }

    if (b.type === 'flashcards') {
      list(`${at}.cards`, b.cards, 1, LIMITS.cards).forEach((c, k) => {
        const where = `${at}.cards[${k}]`;
        if (!table(where, c, ['front', 'back', 'diagram', 'highlight'])) return;
        text(`${where}.front`, c.front, LIMITS.line);
        text(`${where}.back`, c.back, LIMITS.line);
        maybePointAt(where, c);
      });
    }

    if (b.type === 'quiz') {
      list(`${at}.questions`, b.questions, 1, LIMITS.questions).forEach((q, k) => item(i, k, () => {
        const where = `${at}.questions[${k}]`;
        if (!isTable(q)) return bad(where, 'must be an object');
        if (!oneOf(`${where}.kind`, q.kind, QUESTION_KINDS)) return;
        table(where, q, ['kind', ...QUESTION_FIELDS[q.kind], 'again']);
        question(where, q, q.kind);
        again(`${where}.again`, q.again, QUESTION_FIELDS[q.kind], (w, v) => question(w, v, q.kind));
      }));
    }

    if (b.type === 'practice') {
      list(`${at}.problems`, b.problems, 1, LIMITS.problems).forEach((q, k) => item(i, k, () => {
        const where = `${at}.problems[${k}]`;
        if (!isTable(q)) return bad(where, 'must be an object');
        if (!oneOf(`${where}.kind`, q.kind, PROBLEM_KINDS)) return;
        table(where, q, ['kind', ...PROBLEM_FIELDS[q.kind], 'again']);
        problem(where, q, q.kind);
        again(`${where}.again`, q.again, PROBLEM_FIELDS[q.kind], (w, v) => problem(w, v, q.kind));
      }));
    }

    // A test: what it is on, by topic, and its questions, each on one of the topics. No hint and no second try, so what is
    // read of an answer once it is handed in (why, because, solution) has to be there.
    if (b.type === 'exam') {
      if (blocks.length > 1) bad(at, 'is a test, which stands by itself');
      text(`${at}.level`, b.level, LIMITS.short);
      const names = [];
      // One topic is left where the questions on the others were.
      list(`${at}.topics`, b.topics, lenient ? 1 : LIMITS.examTopics[0], LIMITS.examTopics[1]).forEach((t, k) => {
        const where = `${at}.topics[${k}]`;
        if (!table(where, t, ['name', 'sources'])) return;
        if (text(`${where}.name`, t.name, LIMITS.short)) {
          if (names.includes(t.name)) bad(`${where}.name`, 'is there twice');
          names.push(t.name);
        }
        if (!Array.isArray(t.sources) || !t.sources.length) bad(`${where}.sources`, 'must list the ids of the research sources it comes from');
        else list(`${where}.sources`, t.sources, 1, 40).forEach((id, n) => {
          if (brief && !sourceIds.has(id)) mismatch(`${where}.sources[${n}]`, `${JSON.stringify(id)} is not a source in the research brief`);
        });
      });
      const asked = list(`${at}.questions`, b.questions, ...LIMITS.exam);
      asked.forEach((given, k) => item(i, k, () => {
        const where = `${at}.questions[${k}]`;
        if (!isTable(given)) return bad(where, 'must be an object');
        const { topic, kind, ...q } = given;
        if (!names.includes(topic)) bad(`${where}.topic`, `must be one of the test's topics, word for word: ${names.join('; ')}`);
        if (!oneOf(`${where}.kind`, kind, EXAM_KINDS)) return;
        table(where, q, EXAM_FIELDS[kind]);
        if (kind === 'choice' || kind === 'order') {
          question(where, q, kind);
          if (q.because === undefined) bad(`${where}.because`, 'must say why the right answer is right: it is read after the test');
          const [field, all] = kind === 'choice' ? ['options', q.options] : ['items', q.items];
          if (lenient || !Array.isArray(all) || !all.every((o) => typeof o === 'string')) return;
          if (new Set(all).size === all.length && new Set(all.map(looks)).size < all.length) bad(`${where}.${field}`, 'must all look different on the page');
          const placed = kind === 'choice' && all.length <= LIMITS.options && typeof q.q === 'string' && byPlace(q);
          if (placed) bad(`${where}.options`, `"${placed}" goes by the place of the others, and the page mixes them: say what it stands for`);
        } else problem(where, q, kind);
        if (!lenient && kind === 'number') sureNumber(where, q);
      }));
      // What is checked across questions leaves out those that go already.
      const goes = (k) => problems.some((p) => p.block === i && p.item === k && p.drop !== 'wrong');
      // Right options that stand out by their length, by more than a tenth and ten letters: whoever picks the longest passes
      // without knowing. At most half of the questions with options may be so, and the plainest of the others go.
      const picks = lenient ? [] : asked.flatMap((q, k) => {
        if (goes(k) || q?.kind !== 'choice' || !Array.isArray(q.options) || q.options.length < 2 || !q.options.every((o) => typeof o === 'string') || !q.options[q.answer]) return [];
        const [right, next] = [looks(q.options[q.answer]).length, Math.max(1, ...q.options.filter((_, n) => n !== q.answer).map((o) => looks(o).length))];
        return [{ k, lead: right / next, more: right - next }];
      });
      const long = picks.filter((p) => p.lead > 1.1 && p.more >= 10).sort((x, y) => y.lead - x.lead);
      if (picks.length > 2) {
        for (const { k } of long.slice(0, Math.max(0, 2 * long.length - picks.length))) {
          item(i, k, () => bad(`${at}.questions[${k}].options`, `the right one is by far the longest, as on ${long.length} of ${picks.length} questions with options: make them alike in length and form`));
        }
      }
      // A number the page can mark: how far off it may be, where it is not a whole one; the same number somewhere in its own
      // solution, or one of the two is wrong; and no part of it in the unit, which stands beside the box ("× 10⁻⁵ M/s").
      function sureNumber(where, q) {
        if (!isNum(q.answer)) return;
        if (!Number.isInteger(q.answer) && q.tolerance === undefined) bad(`${where}.tolerance`, 'must say how far off an answer may be: this one is not a whole number');
        const from = roundedFrom(q);
        if (from?.sure) bad(`${where}.tolerance`, `must say how far off an answer may be: ${q.answer} is rounded from ${from.n}, and who types that is right`);
        const worked = (Array.isArray(q.solution) ? q.solution : []).flatMap((line) => (typeof line === 'string' && line.length <= LIMITS.line ? numbersIn(line) : []));
        const off = isNum(q.tolerance) ? q.tolerance : 0;
        // A percentage may stand there as the part it is: 3/8 = 0.375 for 37.5 %.
        const percent = /[%％]|\bper ?cent/i.test(`${q.unit ?? ''} ${q.q ?? ''}`);
        if (!worked.some((n) => isNear(n, Math.abs(q.answer), off) || (percent && isNear(100 * n, Math.abs(q.answer), off)))) bad(`${where}.solution`, `never comes to the answer, ${q.answer}: work it out again, and write it there in digits`);
        // What a tolerance takes must be right: none of the wrong answers it lists, and nothing more than a tenth off, or half a
        // step of the answer's last digit, which rounding takes ("0.4" is 0.35 to 0.45). Of 0 a tenth says nothing: there it is a
        // tenth of the largest number in the working, or 0.1. And of a year it is centuries: there it is 10.
        const within = Math.abs(q.answer) || Math.max(0, ...worked.map(Math.abs)) || 1;
        const isYear = Number.isInteger(q.answer) && q.answer >= 1000 && q.answer <= 2100 && !q.unit && /\b(?:what|which) year\b|\bwhen\b|\byear (?:did|was|is|does|do|were)\b/i.test(q.q);
        const most = isYear ? 10 : Math.max(within / 10, Number.isInteger(q.answer) ? 0.5 : 10 ** -(String(q.answer).match(/\.(\d+)$/)?.[1].length ?? 0) / 2);
        const taken = (Array.isArray(q.wrong) ? q.wrong : []).find((w) => isNum(w?.answer) && isNear(w.answer, q.answer, off) && !isNear(w.answer, q.answer));
        if (taken) bad(`${where}.tolerance`, `takes ${taken.answer} for right, which is given as a wrong answer`);
        else if (off > most + 1e-9 * within) bad(`${where}.tolerance`, `is more than ${isYear ? '10 years' : `a tenth of ${q.answer ? 'the answer' : 'the numbers it is worked out from'}`}: it takes wrong answers for right`);
        if (typeof q.unit === 'string' && /^[\s×x*·]*\d/.test(q.unit)) bad(`${where}.unit`, 'must be the unit alone: a number or a power of ten in it is part of the answer');
      }
      // A word to type that can be read in the test. Where the title or the question itself has it, that question goes. Where
      // another question has it, one of the two goes: not the last one on its topic, then the one that is in more such pairs,
      // then the one that asks for the word.
      if (!lenient) unseen();
      function unseen() {
        const pairs = []; // { k, n, a }: the answer a to question k can be read in question n
        asked.forEach((q, k) => {
          if (q?.kind !== 'text' || goes(k)) return;
          const answers = (Array.isArray(q.accept) ? q.accept : []).filter((a) => typeof a === 'string' && a.length <= LIMITS.short && letters(a).length >= 4);
          const readIn = (texts) => answers.find((a) => texts.flat().some((t) => typeof t === 'string' && t.length <= LIMITS.line && holds(t, a)));
          for (const [text, name] of [[lesson.topic, 'the title'], [q.q, 'the question itself']]) {
            const a = readIn([text]);
            // "Oxidation or reduction?" offers both, and tells nothing.
            if (a && text === q.q && offers(text, a)) continue;
            if (a) return item(i, k, () => bad(`${at}.questions[${k}].accept`, `"${a}" can be read in ${name}: ask for something the test does not give away`));
          }
          asked.forEach((o, n) => {
            const a = n !== k && !goes(n) && isTable(o) && readIn([o.q, o.options, o.items]);
            if (a) pairs.push({ k, n, a });
          });
        });
        for (let left; (left = pairs.filter(({ k, n }) => !goes(k) && !goes(n))).length; ) {
          const last = (x) => !asked.some((o, n) => n !== x && !goes(n) && o?.topic === asked[x].topic);
          const cost = (x) => [Number(last(x)), -left.filter(({ k, n }) => k === x || n === x).length, Number(!left.some(({ k }) => k === x))];
          const [x] = [...new Set(left.flatMap(({ k, n }) => [k, n]))].sort((x, y) => cost(x).map((c, j) => c - cost(y)[j]).find(Boolean) ?? x - y);
          const asks = left.find(({ k }) => k === x);
          const gives = left.find(({ n }) => n === x);
          item(i, x, () => (asks
            ? bad(`${at}.questions[${x}].accept`, `"${asks.a}" can be read in questions[${asks.n}]: ask for something the test does not give away`)
            : bad(`${at}.questions[${x}]`, `gives away "${gives.a}", the answer to questions[${gives.k}]`)));
        }
      }
    }

    if (b.type === 'algorithm') {
      oneOf(`${at}.algorithm`, b.algorithm, Object.keys(ALGORITHMS));
      if (b.input !== undefined && !list(`${at}.input`, b.input, ...LIMITS.array).every((v) => Number.isInteger(v) && v >= 1 && v <= 99)) bad(`${at}.input`, 'must be whole numbers from 1 to 99');
    }

    if (b.type === 'rig') {
      // Every part by its name, whatever else is wrong with it: what another may hang from and a keyframe turn. Of two with
      // one name the first has it: the second is told to take another, and the rest is checked as if it had.
      const all = (Array.isArray(b.parts) ? b.parts : []).filter(isTable);
      const parts = new Map();
      for (const p of all) if (typeof p.id === 'string' && !parts.has(p.id)) parts.set(p.id, p);
      const given = list(`${at}.parts`, b.parts, 1, LIMITS.parts);
      const seen = new Set();
      given.forEach((p, k) => {
        const where = `${at}.parts[${k}]`;
        if (!table(where, p, ['id', 'parent', 'shape', 'size', 'at', 'offset', 'axis', 'tone'])) return;
        if (!isName(p.id)) bad(`${where}.id`, NAME);
        else if (seen.has(p.id)) bad(`${where}.id`, `"${p.id}" is used by another part`);
        else seen.add(p.id);
        oneOf(`${where}.shape`, p.shape, PART_SHAPES);
        if (!(isTriple(p.size) && p.size.every((v) => v > 0))) bad(`${where}.size`, 'must be [x, y, z], each above 0 (a cylinder: [diameter, length, diameter] along y; a sphere: its diameter three times)');
        for (const f of ['at', 'offset']) if (p[f] !== undefined && !isTriple(p[f])) bad(`${where}.${f}`, 'must be [x, y, z]');
        oneOf(`${where}.tone`, p.tone, TONES, { optional: true });
        if (p.parent === undefined) {
          if (p.axis !== undefined) bad(`${where}.axis`, 'is for a part with a parent: the hinge it turns on');
        } else oneOf(`${where}.axis`, p.axis, AXES);
      });
      const roots = all.filter((p) => p.parent === undefined);
      if (given.length && roots.length !== 1) bad(`${at}.parts`, `must have exactly one part with no parent (the root), not ${roots.length}`);
      given.forEach((p, k) => {
        if (!isTable(p) || p.parent === undefined) return;
        if (!parts.has(p.parent)) return bad(`${at}.parts[${k}].parent`, `"${p.parent}" is not a part`);
        const passed = new Set([p]);
        for (let q = parts.get(p.parent); q; q = parts.get(q.parent)) {
          if (passed.has(q)) return bad(`${at}.parts[${k}].parent`, 'the parents go round in a loop');
          passed.add(q);
        }
      });
      let last = -1;
      list(`${at}.keyframes`, b.keyframes, 2, LIMITS.keyframes).forEach((f, k) => {
        const where = `${at}.keyframes[${k}]`;
        if (!table(where, f, ['t', 'caption', 'joints', 'turn', 'move'])) return;
        if (!(isNum(f.t) && f.t > last && f.t <= LIMITS.seconds)) bad(`${where}.t`, k === 0 ? 'must be 0 or more, in seconds' : `must be after the keyframe before (${last} s) and at most ${LIMITS.seconds} s`);
        if (k === 0 && f.t !== 0) bad(`${where}.t`, 'must be 0: the first keyframe is the start');
        if (isNum(f.t)) last = f.t;
        text(`${where}.caption`, f.caption, LIMITS.line, { optional: true });
        for (const g of ['turn', 'move']) if (f[g] !== undefined && !isTriple(f[g])) bad(`${where}.${g}`, 'must be [x, y, z]');
        if (f.joints !== undefined) {
          if (!isTable(f.joints)) bad(`${where}.joints`, 'must map part ids to hinge angles in degrees');
          else for (const [id, v] of Object.entries(f.joints)) {
            if (!parts.has(id) || parts.get(id).parent === undefined) bad(`${where}.joints.${id}`, 'is not a part with a hinge (a part with a parent)');
            else if (!(isNum(v) && Math.abs(v) <= LIMITS.angle)) bad(`${where}.joints.${id}`, `must be an angle in degrees, -${LIMITS.angle} to ${LIMITS.angle}`);
          }
        }
      });
    }

    if (b.type === 'footage') {
      oneOf(`${at}.track`, b.track, TRACKS);
      if (brief && brief.kind !== 'skill') bad(at, 'compares footage of a physical skill: the research brief is not for a skill');
      list(`${at}.references`, b.references, 1, LIMITS.references).forEach((r, k) => {
        if (brief && !refIds.has(r)) mismatch(`${at}.references[${k}]`, `"${r}" is not a reference in the research brief${refIds.size ? ` (references: ${[...refIds].join(', ')})` : ''}`);
      });
      if (b.checkpoints !== undefined) list(`${at}.checkpoints`, b.checkpoints, 1, LIMITS.checkpoints).forEach((c, k) => {
        if (!table(`${at}.checkpoints[${k}]`, c, ['name', 'what'])) return;
        text(`${at}.checkpoints[${k}].name`, c.name, LIMITS.short);
        text(`${at}.checkpoints[${k}].what`, c.what, LIMITS.line);
      });
    }

    // v: the way of describing pictures this one was written in. A page that knows another leaves the block out. A lesson
    // that is read may hold a ready-made picture, which can have more parts than others. What a chat sends has only the name
    // of one: wrongPicture says what is wrong with that.
    if (b.type === 'scene' && wrongPicture) {
      const what = wrongPicture(b.picture);
      if (what) bad(`${at}.picture`, what);
    } else if (b.type === 'scene') {
      if (!isTable(b.picture) || b.picture.v !== 1) bad(`${at}.picture`, 'must be a picture with "v": 1');
      else for (const problem of checkWords(b.picture, lenient ? STOCK : SCENE).problems) bad(`${at}.picture`, problem);
    }

    if (b.type === 'note') {
      text(`${at}.text`, b.text, LIMITS.note);
      image(`${at}.image`, b.image);
    }

    if (b.type === 'code') {
      oneOf(`${at}.language`, b.language, LANGUAGES);
      const task = oneOf(`${at}.task`, b.task, CODE_TASKS) ? b.task : null;
      if (text(`${at}.prompt`, b.prompt, LIMITS.line) && (task === 'modify' || task === 'make')) novel(`${at}.prompt`, b.prompt);
      text(`${at}.hint`, b.hint, LIMITS.line, { optional: true });
      if (b.because !== undefined) droppable('because', () => {
        if (task && task !== 'predict') bad(`${at}.because`, 'is only for predict: why the code prints what it does, shown after the guess');
        else text(`${at}.because`, b.because, LIMITS.line);
      });
      const program = (where, v, { empty = false } = {}) => {
        if (typeof v !== 'string') return bad(where, 'must be Python code, as text');
        if (!empty && !v.trim()) return bad(where, 'must not be empty');
        if (v.length > LIMITS.code) bad(where, `must be at most ${LIMITS.code} characters, not ${v.length}`);
        const lines = v.split('\n').length;
        if (lines > LIMITS.codeLines) bad(where, `must be at most ${LIMITS.codeLines} lines, not ${lines}`);
        if (/\binput\s*\(/.test(v)) bad(where, 'uses input(), which cannot work on the page: put the values in the code');
      };
      // make may start from an empty editor; the others show code to read, run or change.
      program(`${at}.code`, b.code, { empty: task === 'make' });
      if (task === 'modify' || task === 'make') {
        if (b.solution === undefined) bad(`${at}.solution`, `is needed for ${task}: code that does what the prompt asks; the page marks the student's attempt against what it prints`);
        else program(`${at}.solution`, b.solution);
        if (typeof b.solution === 'string' && typeof b.code === 'string' && b.solution.trim() === b.code.trim()) bad(`${at}.solution`, 'is the same as the starting code: there is nothing to change');
      } else if (task && b.solution !== undefined) bad(`${at}.solution`, `is only for modify and make: a ${task} block is marked against what its own code prints`);
      // A number that names a line of a code with so many lines. Each code's lines are counted once, not again for every
      // number that names one.
      const linesOf = (v) => (typeof v === 'string' ? v.split('\n').length : 0);
      const lineIn = (where, n, lines) => {
        if (!(Number.isInteger(n) && n >= 1 && n <= lines)) bad(where, `must be a line of the code, 1 to ${lines}`);
      };
      const pythonLines = linesOf(b.code);
      if (b.notes !== undefined) {
        const seen = new Set();
        list(`${at}.notes`, b.notes, 1, LIMITS.notes).forEach((n, k) => {
          if (!table(`${at}.notes[${k}]`, n, ['line', 'text'])) return;
          lineIn(`${at}.notes[${k}].line`, n.line, pythonLines);
          text(`${at}.notes[${k}].text`, n.text, LIMITS.step);
          if (seen.has(n.line)) bad(`${at}.notes[${k}].line`, `has a note already: one note per line`);
          seen.add(n.line);
        });
      }
      if (b.also !== undefined) {
        const names = new Set();
        list(`${at}.also`, b.also, 1, LIMITS.also).forEach((a, k) => {
          const w = `${at}.also[${k}]`;
          if (!table(w, a, ['language', 'code', 'match', 'differs'])) return;
          if (text(`${w}.language`, a.language, LIMITS.language)) {
            const name = a.language.trim().toLowerCase();
            if (name === 'python') bad(`${w}.language`, 'is Python, which the block already shows');
            if (names.has(name)) bad(`${w}.language`, `is listed twice`);
            names.add(name);
          }
          const lines = linesOf(a.code);
          if (typeof a.code !== 'string' || !a.code.trim()) bad(`${w}.code`, 'must be the program in that language, as text');
          else {
            if (a.code.length > LIMITS.code) bad(`${w}.code`, `must be at most ${LIMITS.code} characters, not ${a.code.length}`);
            if (lines > LIMITS.codeLines) bad(`${w}.code`, `must be at most ${LIMITS.codeLines} lines, not ${lines}`);
          }
          if (a.match !== undefined) list(`${w}.match`, a.match, 1, LIMITS.codeLines).forEach((m, j) => {
            if (!table(`${w}.match[${j}]`, m, ['python', 'line'])) return;
            lineIn(`${w}.match[${j}].python`, m.python, pythonLines);
            lineIn(`${w}.match[${j}].line`, m.line, lines);
          });
          if (a.differs !== undefined) list(`${w}.differs`, a.differs, 1, LIMITS.notes).forEach((d, j) => {
            if (!table(`${w}.differs[${j}]`, d, ['line', 'text'])) return;
            lineIn(`${w}.differs[${j}].line`, d.line, lines);
            text(`${w}.differs[${j}].text`, d.text, LIMITS.step);
          });
        });
      }
    }
  });
  unit = {};
  if (!lenient) lesson.blocks.forEach((b, i) => {
    if (b?.type === 'diagram' && b.step === false && !pointedAt.has(b.id)) bad(`blocks[${i}].step`, 'is false, so nobody sees this diagram: no question, step, stage or card names it');
  });

  return problems;
}
