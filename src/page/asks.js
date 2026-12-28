// What Ask offers on a step: a few short questions to tap, each as the student would say it. A question is its words, or
// [words, more] when something goes to the chat with it that the list does not show ("A hint first, please."), straight
// after them. The first question of a list is the one for where the student is: the keyboard starts on it, so Enter
// sends it. There is no page in here: lesson.js, algoview.js and codeview.js say what the student is on and has done
// (about), and this says what to ask about it. Below, how a message is put together: lesson text in quotes (quoted),
// code in a fence (fenced), and the whole as Claude takes it (tidy).
import { cleanText } from '../lesson/check.js';
import { pieces, onOneLine } from '../lesson/lines.js';

const HINT_FIRST = 'A hint first, please.';
const HINT = 'Can you give me a hint?';
const IDEA = 'Can you explain the idea behind this?';
const NEEDED = 'Which idea do I need here?';
const SIMILAR = 'Can you show me a similar example?';
const ANOTHER = 'Can you ask me another one like this?';
const WALK = 'Can you walk me through it?';
// The same step once more, in the simplest words, for a student the lesson's own did not reach. So not the lesson's
// comparison again: a new one.
const FIVE = ['Explain it like I’m 5', 'with a new comparison, not one from the lesson.'];

// A step with nothing to answer, by kind of block; and the opening card. Each fits whatever a block of its kind is about: a
// comparison may be of two tools or of the two halves of one process, and steps may be to do or to follow.
export const STEP_ASKS = {
  note: [FIVE, 'Can you give me an example?', 'Why does this matter?'],
  diagram: ['What should I notice here?', FIVE, 'Why does this matter?'],
  steps: [FIVE, 'What is the most common mistake here?', 'Why is it in this order?'],
  cycle: [FIVE, 'Why does it happen in this order?', 'What happens if one stage is missing?'],
  compare: ['Can you explain the difference?', FIVE, 'What do they have in common?', 'How can I remember which is which?'],
  rig: ['What should I watch for here?', FIVE, 'Can you describe it in words?', 'Why does it move like this?'],
  footage: ['What should I look for here?', 'What is the most common mistake here?', 'How can I practise this safely?'],
  algorithm: ['What should I watch for here?', FIVE, 'Where is this used?'],
  intro: ['Can you explain this goal?', 'What should I know before I start?', 'Why is this worth learning?'],
};
// A move of the run on screen; a card that couldn't be shown.
export const MOVE_ASKS = ['Why does it make this move?', FIVE, 'What should I watch for here?'];
export const UNSHOWN_ASKS = ['Can you walk me through this step?'];
// The opening card of a set of practice problems (a lesson that is only practice, as the practice tool sends).
export const PRACTICE_ASKS = ['Which ideas do I need for these?', 'Can you show me a worked example first?', 'What should I know before I start?'];
// How-to steps that end with Try it: on the way there, and at it, before a count and once the count fell short of its
// target or met it.
export const TRIES_ASKS = {
  steps: [FIVE, 'What is the most common mistake here?', 'How do I know I did it right?'],
  open: ['How do I know I did it right?', 'What is the most common mistake here?'],
  short: ['How can I make more tries work?', 'What is the most common mistake here?', 'How do I know I did it right?'],
  met: ['What should I practise next?', 'How do I know I did it right?'],
};
// The recap; owed: something is still to put right; set: it ends a set of practice problems, not a lesson; test: how to ask
// for a test there (testAsk), none for a skill, where Claude quizzes in the chat.
export const recapAsks = (owed, set, test = 'Can you quiz me on this lesson?') => [...(set ? ['Can you give me a harder one?'] : []), test, ...(owed ? ['Can you go over what I got wrong?'] : []), 'What should I learn next?', 'Where is this used in real life?'];
// A flashcard: before it is turned, turned, and once all are learnt.
export const CARD_ASKS = {
  front: [HINT, 'How can I remember these?'],
  back: ['Can you explain this answer?', 'How can I remember this one?', 'Can you quiz me another way?'],
  done: ['Can you quiz me another way?', 'How can I remember these?'],
};
// A code exercise, by task and how far the student is: before a prediction is run and after; code to run and play with;
// code to change or write, while it is open, once it matched, once the solution was shown, and when the lesson's own
// solution does not run.
export const CODE_ASKS = {
  guess: [HINT, 'Which line should I look at first?'],
  ran: ['Why does it print that?', 'Can you explain it line by line?', 'What would change what it prints?'],
  play: ['What does this code do?', 'Can you explain it line by line?', 'What should I try changing?'],
  open: [HINT, ['What is wrong with my code?', HINT_FIRST], 'Can you say the task another way?'],
  right: ['Can you explain why this works?', 'Is there a better way to write it?', ANOTHER],
  shown: [WALK, IDEA, ANOTHER],
  broken: ['Can you fix this exercise?', 'What should the code do?'],
};
// Code the student changed once the exercise was over, to play with. wasRun: it was run as it is now. again: the worked
// solution was shown and this is their own go at it, which the page no longer checks, so whether it is right comes first.
export const changedAsks = (wasRun, again) => [...(again ? ['Is my code right?'] : []), ...(wasRun ? CODE_ASKS.ran : CODE_ASKS.play)];
// A wrong prediction, back in the review: before the student has written why, and after.
export const WHY_ASKS = {
  open: [['Why did it print that?', HINT_FIRST], 'Which line should I look at first?'],
  told: ['Why did it print that?', 'Can you explain it line by line?'],
};

// About a question, a problem or an exercise with an answer to give. what: the question, in a sentence. r: the
// student's latest answer ({ right, said, truth, sure }), or null. shown: the answer is on the card (it was right, or
// given). Until it is, a hint comes first and the lesson's own questions wait (sealed), since they may lean on the
// answer. A right guess is on the card only once the student has said why it is right (or skipped that): until then
// the hint is toward the reason, which is theirs to write. After a miss the card has a hint of its own to press, so the
// list asks for a similar example instead. noun names the check in the hints ("the practice problem"), for one that
// sits far from Ask, so they read as being about it.
export function checkAsks(what, r, shown, noun = null) {
  const said = r?.said == null ? null : `I answered ${quoted(clip(r.said, 200))}${r.sure === 'guess' ? ' without being sure' : ''}`;
  const hint = noun ? `Can you give me a hint for ${noun}?` : HINT;
  const needed = noun ? `Which idea do I need for ${noun}?` : NEEDED;
  if (!said) {
    if (shown) return { about: `${what} I saw the answer before I tried it.`, list: [WALK, IDEA, ANOTHER] };
    return { about: `${what} I haven’t answered it yet.`, list: [hint, noun ? `Can you say ${noun} another way?` : 'Can you say the question another way?', needed], sealed: true };
  }
  if (r.right && !shown) return { about: `${what} ${said} and it was right. The lesson asks me to say why in my own words first.`, list: ['Can you give me a hint about why it’s right?', needed], sealed: true };
  if (r.right) return { about: `${what} ${said} and it was right.`, list: ['Why is that the right answer?', 'Can you ask me a harder one like this?', IDEA] };
  if (!shown) return { about: `${what} ${said}${r.sure === 'sure' ? ' and was sure' : ''}, but it wasn’t right.`, list: [['Why is my answer wrong?', HINT_FIRST], noun ? `Can you show me an example like ${noun}?` : SIMILAR, needed], sealed: true };
  return { about: `${what} ${said}, but it wasn’t right.${r.truth == null ? '' : ` The answer was ${closed(quoted(clip(r.truth, 200)))}${r.counts ? ` ${r.counts}` : ''}`}`, list: ['Why is my answer wrong?', IDEA, ANOTHER] };
}

// What Ask offers for the part of the lesson the page left out before a step (the blocks it could not read, each
// { title }), second in that step's list. where: where they were, for when it has no one title. The question is about
// that part, not the step, so it goes without what the student is on (its third entry: alone).
export function unshownAsk(blocks, where = 'just before this step') {
  if (blocks.length === 1 && blocks[0].title) return [`Can you teach me ${quoted(clip(blocks[0].title, 120))}?`, 'It couldn’t be shown on my screen.', true];
  const many = blocks.length > 1;
  return [`Can you teach me the part${many ? 's' : ''} I couldn’t see?`, `${many ? 'They' : 'It'} came ${where} and couldn’t be shown on my screen.`, true];
}

// The list under Ask, four at most, each as [words, more] (or [words, more, alone], see unshownAsk): the step's first
// question, then the lesson's own for the step (own), then the step's others. The same words show once.
export function askList(list, own = []) {
  const seen = new Set();
  return [list[0], ...own, ...list.slice(1)]
    .map((q) => (Array.isArray(q) ? q : [q, '']))
    .filter(([words]) => {
      const key = words.trim().toLowerCase();
      return !seen.has(key) && Boolean(seen.add(key));
    })
    .slice(0, 4);
}

// What to come back to is three lists, each in the student's words, or '' for none: missed, what they missed the first time;
// unsure, what they got right but were not sure of; unchecked, what they did that the page could not check. The last two were
// not missed, so each is asked for in a sentence of its own.
const that = (list) => `That was ${ended(list)}`;
const MISSED = 'what I missed the first time.';
const UNSURE = 'what I got right but wasn’t sure of.';
const again = (what, list) => `Ask again, on new cases, ${what} ${that(list)}`;
const alsoAsk = (unchecked) => `Also ask me about ${ended(unchecked)}`;
// More practice. on: the subject; it aims at the first of the lists that has something, and asks for the others after it.
export const practiceAsk = ({ on, missed = '', unsure = '', unchecked = '', results = '', alone = false }) => {
  const aim = missed ? `${MISSED} ${that(missed)}` : unsure ? `${UNSURE} ${that(unsure)}` : unchecked && ended(unchecked);
  return sentences(
    `Please give me more practice on ${on}${alone ? '' : ' (use the practice tool)'}.`,
    aim && `Aim at ${aim}`,
    missed && unsure && again(UNSURE, unsure),
    (missed || unsure) && unchecked && alsoAsk(unchecked),
    results && `Here are my results. ${ended(results)}`,
  );
};
// A test from Claude, asked for at the end of a lesson, as Ask's first question there and as its buttons ask for it, on the
// same three lists. results: how the lesson went, or ''. alone: the page has no chat round it, so no tools to name. It says
// all there is to know, so nothing goes before it (its third entry).
export const testAsk = ({ missed = '', unsure = '', unchecked = '', results = '', alone = false } = {}) => [
  'Can you test me on this?',
  sentences(
    `Please make it a mock exam of 10 new questions at my level${alone ? ', one at a time, and mark them all at the end' : ' (use the exam tool with the same research, or the practice tool if you don’t have it)'}.`,
    results && `Here are my results so far. ${ended(results)}`,
    missed && again(MISSED, missed),
    unsure && again(UNSURE, unsure),
    unchecked && alsoAsk(unchecked),
  ),
  true,
];
// A short lesson on one topic of a test. got: how that topic went, or '' where all of it was left open. each: its questions to
// go over, { n, q, state, said, truth, counts }. next: the topic to offer after it, if any.
export function teachAsk({ topic, subject, got, each, next = null, alone = false }) {
  const said = ({ state, said: own }) => (state === 'open' ? 'I left it open.' : state === 'decide' ? `I said ${quoted(clip(own, 120))}, which may mean the same.` : state === 'unsure' ? `I said ${quoted(clip(own, 120))}, which is right, but I was not sure.` : `I said ${closed(quoted(clip(own, 120)))}`);
  const from = each.some((x) => x.state === 'miss') ? 'Start from what I got wrong, and end' : each.some((x) => x.state === 'unsure') ? 'Start from what I was not sure of, and end' : 'End';
  return [
    `Please teach me ${quoted(topic)} in a short lesson of 3 or 4 steps, about 5 minutes${alone ? '' : ' (use the teach tool with the same research)'}.`,
    `I took a test on ${quoted(subject)} and ${got ? `got ${got} there` : 'left its questions on this open'}.`,
    ...each.map((x) => `Question ${x.n} is ${closed(quoted(clip(x.q, 300)))} ${said(x)}${x.state === 'unsure' ? '' : ` The answer is ${closed(quoted(clip(x.truth, 120)))}${x.counts ? ` ${x.counts}` : ''}`}`),
    `${from} with two new questions on it.`,
    next && `Then offer me ${quoted(next)} the same way.`,
  ].filter(Boolean).join(' ');
}

// Text cut to at most max characters, with … where it was cut: after a whole word, but in a text without spaces or one long
// name where it has to be.
export function clip(text, max) {
  const all = String(text).trim();
  const t = all.length <= max ? all : onOneLine(all); // cut, code would lose its end
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '');
  const rest = t.slice(cut.length).match(/^\S*/)[0]; // of a word it was cut in
  return `${cut.replace(/\s+(\S*)$/, (end, half) => (rest && half.length + rest.length <= 24 ? '' : end)).trimEnd()}…`;
}
// Lesson text inside a message's own quotes, “like this”: on one line, with its own curly double quotes made straight,
// so nothing in it can close them and speak in the student's voice. Code with lines of its own keeps them, in a fence.
const oneLine = (words) => words.replace(/\s*\n\s*/g, ' ').trim();
export const quoted = (text) =>
  `“${pieces(String(text).replace(/[“”„‟]/g, '"'))
    .map((p) => (p.code ? `\n\`\`\`\n${p.code}\n\`\`\`\n` : oneLine(p.words)))
    .join('')}”`;
// Words in quotes at the end of a sentence: a full stop after them, unless they end in a mark of their own.
export const closed = (words) => (/[.!?…]”$/.test(words) ? words : `${words}.`);
// The same after any words, unless they have a mark already.
export const ended = (words) => (/[.!?…]”?$/.test(words) ? words : `${words}.`);
// Code in a line of a message, `like this`: on one line, between runs of backticks longer than any in it, so nothing in
// it can close them (with a space inside when it starts or ends with a backtick).
export function coded(text) {
  const t = String(text).replace(/\s*\n\s*/g, ' ');
  const tick = '`'.repeat(Math.max(0, ...Array.from(t.matchAll(/`+/g), (run) => run[0].length)) + 1);
  return /^`|`$/.test(t) ? `${tick} ${t} ${tick}` : `${tick}${t}${tick}`;
}
// Code or output as a block of its own in a message, with the spaces it starts with (printed output can start with
// some). Its fence is one backtick longer than any run of backticks in it, so nothing in it can close the block. Past
// max characters it is cut, and a line after the block says so.
export function fenced(text, max, lang = '') {
  const all = String(text ?? '').replace(/^(?:[ \t]*\n)+/, '').trimEnd();
  const body = all.length <= max ? all || '(nothing)' : `${all.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…`;
  const fence = '`'.repeat(Math.max(3, ...Array.from(body.matchAll(/`+/g), (run) => run[0].length + 1)));
  return `\n${fence}${lang}\n${body}\n${fence}\n${all.length > max ? '(This is only the start. There is more.)\n' : ''}`;
}

// Sentences put together as one message: a space between them, none after a line break.
export const sentences = (...parts) => parts.filter(Boolean).reduce((text, part) => `${text}${text && !text.endsWith('\n') ? ' ' : ''}${part}`, '');

// The most a message to Claude may hold, in characters.
export const MESSAGE = 8000;
// What each box whose text goes to the chat holds, in characters: the student's explanation in the recap, their code,
// their guess at what code prints, a reason they give, and a typed answer. A message carries what the box holds whole and
// stays within 8,000 with the rest of it, so nothing the student wrote is cut on its way (page/holds.js).
export const HOLDS = { explanation: 6000, code: 6000, guess: 1000, reason: 1000, answer: 200 };
// A message as Claude takes one (it can refuse one that breaks these): no character no one sees (cleanText, the rule the
// lesson's own text is read with), no spaces at the end of a line, at most three line breaks and 64 spaces or tabs in a
// row, and at most 8,000 characters. Each part of a message is held to its own length before it gets here, so the last
// is only a guard: past it, the message is cut and marked.
export function tidy(text) {
  const t = cleanText(text)
    .replace(/[\t\p{Zs}]+$/gmu, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .replace(/[\t\p{Zs}]{65,}/gu, (run) => run.slice(0, 64));
  return t.length <= MESSAGE ? t : `${t.slice(0, MESSAGE - 1).replace(/[\uD800-\uDBFF]$/, '')}…`;
}
