// How long a lesson takes, for its opening page (page/lesson.js) and for the model that wrote it (learn.js): one reckoning
// for both. It goes through the lesson as a careful student does, with a time for each thing they do:
// - They read each text once, at a learner's pace. What opens only after a miss (why an option is wrong, a hint, a worked
//   solution, the question's new case in the review) counts for one answer in four. What is folded away (line notes,
//   sources, the program in other languages) does not count.
// - They think before they answer, work a problem out line by line, follow a run move by move, do each step with their
//   hands and the whole move as often as it asks, and explain the goal in their own words at the end.
// It was held against slow walks with a stopwatch through seven lessons in the page: test/time.test.js has two of them.
import { ALGORITHMS, trace } from '../engines/algorithms.js';

const PACE = 180 / 60; // words read a second
const MISSED = 1 / 4; // of the answers, the first time
// In seconds.
const PRESS = 2.5; // to find a button and press it
const THINK = 15; // about a question
const AGAIN = 10; // about it once more, after a miss
const LOOK = 5; // at a drawing or a photo
const LETTER = 0.3; // typed
const EXPLAIN = 105; // two or three sentences in their own words, for the recap
const DEFAULT_CLIP = 10; // a pro's moment, where the page has yet to hear its length

// Words as a reader counts them. Some languages put no spaces between theirs: in Chinese and Japanese one is about a
// character and a half, in Thai, Lao, Khmer and Burmese about four signs.
export const UNSPACED = [
  [/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/gu, 0.7],
  [/[\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}]/gu, 0.25],
];
function wordsIn(text) {
  if (!/[^\0-\x7f]/.test(text)) return text.match(/[a-zA-Z0-9]\S*/g)?.length ?? 0; // most texts, and much sooner counted
  let words = 0;
  for (const [signs, each] of UNSPACED) text = text.replace(signs, () => ((words += each), ' '));
  return words + (text.match(/[\p{L}\p{N}]\S*/gu)?.length ?? 0);
}
// The time to read some texts, any of which may be left out. A list counts as its texts.
const read = (...texts) => texts.flat(Infinity).reduce((t, x) => t + (x === undefined || x === null ? 0 : wordsIn(String(x))), 0) / PACE;
const sum = (list, of) => list.reduce((t, x) => t + of(x), 0);
const mean = (list, of) => (list.length ? sum(list, of) / list.length : 0);
const linesOf = (code) => (code ?? '').split('\n').filter((l) => l.trim());
const look = (image) => (image ? LOOK + read(image.caption) : 0);

// One question or problem, answered right the first time: read, thought about, answered, how sure, checked, and why.
function answered(q) {
  const work = q.solution ? 10 + 15 * q.solution.length : THINK;
  const give =
    q.kind === 'order' ? 5 * q.items.length
    : q.kind === 'label' ? LOOK + 7 * q.targets.length
    : q.options ? 1.5
    : 1 + String(q.answer ?? q.accept[0]).length * LETTER;
  return read(q.q, q.options, q.items, q.because) + (q.image || (q.diagram && q.kind !== 'label') ? LOOK : 0) + work + give + 2 * PRESS + 14 / PACE; // the page's own words: How sure, Check, Correct
}
// What a miss adds: why it is wrong, the hint, another go, the solution; and the question or its new case in the review.
function missed(q) {
  const whys = (q.why ?? q.wrong?.map((w) => w.why) ?? []).filter(Boolean);
  return mean(whys, (w) => read(w)) + read(q.hint, q.solution) + AGAIN + 2 * PRESS + answered({ kind: q.kind, ...(q.again ?? q) });
}
const asked = (q) => answered(q) + MISSED * missed(q);

const NAMED = 150; // one that is only named yet: as long as the ready-made ones take on the whole
const whole = (picture) => Boolean(picture?.guess?.options);

// A picture in 3D: a guess at the flat page, then its steps to the proof and past it, each looked at.
function pictured({ caption, simplified, guess, stages = [] }) {
  const { q, options, because } = guess;
  return read(caption, simplified, stages.map((s) => [s.do, s.then, s.say])) + answered({ q, options, because }) + (stages.length + 1) * (LOOK + PRESS);
}

const SECONDS = {
  note: (b) => read(b.text) + look(b.image),
  diagram: (b) => read(b.text, b.labels?.map((l) => l.text)) + LOOK,
  steps: (b) =>
    sum(b.items, (s) => read(s.text, s.tip, s.mistake, s.why) + look(s.image) + 8 + PRESS) +
    (b.tries ? read(b.tries.what) + b.tries.count * Math.max(8, 4 * b.items.length) + 2 * PRESS : 0),
  cycle: (b) => read(b.stages.map((s) => [s.name, s.text])) + 2 * b.stages.length,
  compare: (b) => read(b.columns, b.rows.map((r) => [r.aspect, r.cells])) + 3,
  flashcards: (b) => (1 + MISSED) * sum(b.cards, (c) => read(c.front, c.back) + 4 + PRESS),
  // On the page a picture in 3D is a quiz of one question, which has it (picture).
  // While the lesson is on its way it has only the name of a ready-made one, or whatever the chat wrote there.
  scene: (b) => (whole(b.picture) ? pictured(b.picture) : NAMED),
  quiz: (b) => (whole(b.picture) ? pictured(b.picture) : sum(b.questions, asked)),
  practice: (b) => sum(b.problems, asked),
  // The first dozen moves are read, the others go by; then a round by hand on new numbers.
  algorithm: (b) => {
    const { steps } = trace(b.algorithm, b.input ?? [38, 81, 22, 48, 13, 69, 93, 14]);
    const followed = steps.slice(0, 12);
    return read(followed.map((s) => s.note), ALGORITHMS[b.algorithm].pseudo) + 1.5 * followed.length + 0.3 * (steps.length - followed.length) + 120;
  },
  // Played twice at half speed, and turned round.
  rig: (b) => read(b.keyframes.map((k) => k.caption)) + 4 * b.keyframes.at(-1).t + LOOK,
  // Each moment watched twice, then two minutes to film a try and half a minute to compare.
  footage: (b, clips) =>
    read(b.checkpoints?.map((c) => [c.name, c.what])) +
    sum(b.references, (id) => {
      const clip = clips.find((r) => r.id === id);
      return 2 * (clip ? clip.end - clip.start : DEFAULT_CLIP) + 10;
    }) + 150,
  code: (b) => {
    const first = read(b.prompt) + 4 * linesOf(b.code).length + PRESS + 5;
    if (b.task === 'run') return first + 20;
    if (b.task === 'predict') return first + 2 * THINK + MISSED * 40;
    const old = linesOf(b.code);
    const written = linesOf(b.solution).filter((l) => !old.includes(l));
    return first + 20 + sum(written, (l) => 10 + l.trim().length * LETTER) + MISSED * (read(b.hint) + 40);
  },
};
// How long a test takes, until it is handed in: each question read, thought about or worked out, and answered, with one
// press. No reason is read, nothing is checked, and nothing is explained at the end.
export const examSeconds = (questions) => sum(questions, (q) => answered({ ...q, because: undefined }) - PRESS - 14 / PACE) + 2 * PRESS;

const isStep = (b) => b.step !== false;
const step = (b, clips) => read(b.title) + SECONDS[b.type](b, clips) + PRESS;

// A set of practice problems, as the practice tool sends it: one block of the server's own, called Practice. It has no goal.
export const isSet = ({ blocks }) => blocks.length === 1 && blocks[0].type === 'practice' && blocks[0].id === 'practice' && blocks[0].title === 'Practice';

// How long a lesson takes, in seconds: { all, steps }, with a time for each block that is a step of its own (a drawing only
// a question shows has none, and the page has taken those out before). It is one the checks have passed.
// clips: the research's references, for the length of the moments a footage block shows. explained: whether the recap asks for
// the goal in their own words, which it does where Claude can check them (a lesson on show has no such part).
export function secondsOf(lesson, clips = [], { explained = true } = {}) {
  if (lesson.blocks[0]?.type === 'exam') return { all: examSeconds(lesson.blocks[0].questions), steps: [] };
  const blocks = lesson.blocks.filter(isStep);
  const steps = blocks.map((b) => step(b, clips));
  const opening = read(lesson.goal, blocks.map((b) => [b.title, b.summary])) + look(lesson.image) + PRESS;
  // At the end of a set nobody has to explain anything: the box for it is there, and most go past it.
  const recap = read(lesson.goal, lesson.keyPoints) + (isSet(lesson) || !explained ? 0 : EXPLAIN);
  return { all: opening + sum(steps, (s) => s) + recap, steps };
}

// The time as it is said, in minutes: the first of these that is not more than a tenth too short. They are further apart
// the longer it is, since the reckoning is a rough one and people read at very different paces.
const SAID = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 90, 120];
const passes = (minutes) => minutes * 60 * 1.1; // the seconds that are still said so
export const minutesSaid = (seconds) => SAID.find((m) => seconds <= passes(m)) ?? SAID.at(-1);
// The same for the model that is to cut it, to the half minute: from the page's 12 to its 15 it would cut a question for ten seconds.
const halves = (n) => `${Math.floor(n / 2) || ''}${n % 2 ? '½' : ''}`;
const inHalves = (seconds) => halves(Math.max(1, Math.round(seconds / 30)));

// The most minutes a lesson may take, as the page says them (minutesSaid): one number, which the plan, save_research and
// teach's text ask for and teach holds a lesson to.
export const USUAL = 12;
// One on the student's own material covers all of it, in its order: two halves would teach it worse than three more minutes.
export const OWN = 15;
// One who says they have longer may have it, up to LONGEST: no one takes in more in one go.
const LONGEST = 25;
// The least a lesson can be cut to: the opening, a note, a question and the recap take about four minutes.
export const SHORTEST = 4;
// Whether the student has less time than a lesson takes as teach describes it.
export const isFew = (minutes) => minutes < 8;
// How many seconds a lesson for this research may take (limit), and the most minutes one may take, in words.
// Where the student said how long they have (minutes), a quarter more is near enough: a new round would cost them more
// than it saves, so they are told.
function room({ minutes, sources = [] }) {
  const own = sources.some((s) => !s.url); // what the student gave has no address
  const usual = own ? OWN : USUAL;
  if (minutes <= LONGEST) return { limit: Math.min(Math.max(minutes, SHORTEST) * 60 * 1.25, minutes > usual ? Infinity : passes(usual)), most: `${minutes} they have` };
  if (minutes) return { limit: passes(LONGEST), most: `${LONGEST} a lesson can hold` };
  return { limit: passes(usual), most: `${usual} a lesson ${own ? 'on their own material ' : ''}may take` };
}

// What teach tells the model about a lesson that takes too long: how long, how much of it is too much, and where the time
// goes, for it to cut. null for one that fits.
export function timeNote(lesson, brief = {}) {
  const { all, steps } = secondsOf(lesson, brief.references);
  const { limit, most } = room(brief);
  if (all <= limit) return null;
  const longest = lesson.blocks
    .filter(isStep)
    .map((b, k) => [b.id, steps[k]])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, s]) => `"${id}" (about ${inHalves(s)} min)`);
  return `It takes about ${inHalves(all)} min, more than the ${most}. Unless they have begun, cut about ${halves(Math.ceil((all - limit) / 30))} min and send it again: keep what the goal needs, and offer the rest in the chat as the next lesson. ${longest.length > 1 ? `Most of the time goes to ${longest.join(', ')}.` : ''}`.trim();
}

// What it says of one that fits: that it was checked, how long the page says it takes, and what its sentences were found to
// be (fine, from plainNotes; null for nothing). A student who said they have less is told.
export function fitsNote(lesson, { minutes, references } = {}, fine = null) {
  const said = minutesSaid(secondsOf(lesson, references).all);
  return `Checked: the page says it takes about ${said} min${fine ? `, and ${fine}` : ''}.${said > minutes ? ` That is more than the ${minutes} they have: tell them in the chat.` : ''}`;
}
