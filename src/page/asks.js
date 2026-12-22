// What Ask offers on a step: a few questions to tap, each a whole sentence the student would say, short enough for one
// line of a button. A question is its words, or [words, more] when something goes to the chat with it that the list
// does not show ("A hint first, please."). The first question of a list is the one for where the student is: the
// keyboard starts on it, so Enter sends it. There is no page in here: lesson.js, algoview.js and codeview.js say what
// the student is on and has done (about), and this says what to ask about it.

const HINT_FIRST = 'A hint first, please.';
const HINT = 'Can you give me a hint?';
const IDEA = 'Can you explain the idea behind this?';
const NEEDED = 'Which idea do I need here?';
const ANOTHER = 'Can you ask me another one like this?';
const WALK = 'Can you walk me through it?';

// A step with nothing to answer, by kind of block; and the opening card.
export const STEP_ASKS = {
  note: ['Can you explain this another way?', 'Can you give me an example?', 'Why does this matter?'],
  diagram: ['What should I notice here?', 'Can you explain this another way?', 'Why does this matter?'],
  steps: ['Can you explain this another way?', 'What is the most common mistake here?', 'How do I know I did it right?'],
  cycle: ['Can you explain this another way?', 'Why does it happen in this order?', 'Can you give me an example?'],
  compare: ['Can you explain the difference?', 'When would I use each one?', 'Can you give me an example of each?'],
  rig: ['What should I watch for here?', 'Can you describe the move in words?', 'What is the most common mistake here?'],
  footage: ['What should I look for here?', 'What is the most common mistake here?', 'How can I practise this safely?'],
  algorithm: ['What should I watch for here?', 'Can you explain the idea in plain words?', 'Where is this used?'],
  intro: ['Can you explain this goal?', 'What should I know before I start?', 'Why is this worth learning?'],
};
// A move of the run on screen; a card that couldn't be shown.
export const MOVE_ASKS = ['Why does it make this move?', 'Can you explain the idea in plain words?', 'What should I watch for here?'];
export const UNSHOWN_ASKS = ['Can you walk me through this step?'];
// How-to steps at Try it: before a count, and once the count fell short of its target or met it.
export const TRIES_ASKS = {
  open: ['How do I know I did it right?', 'What is the most common mistake here?'],
  short: ['How can I make more tries work?', 'What is the most common mistake here?', 'How do I know I did it right?'],
  met: ['What should I practise next?', 'How do I know I did it right?'],
};
// The recap; owed: something is still to put right.
export const recapAsks = (owed) => ['Can you quiz me on this lesson?', ...(owed ? ['Can you go over what I got wrong?'] : []), 'What should I learn next?', 'Where is this used in real life?'];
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
// the hint is toward the reason, which is theirs to write. noun names the check in the hints ("the practice problem"),
// for one that sits far from Ask, so they read as being about it.
export function checkAsks(what, r, shown, noun = null) {
  const said = r?.said == null ? null : `I ${r.sure === 'guess' ? 'guessed' : 'answered'} “${clip(r.said, 200)}”`;
  const hint = noun ? `Can you give me a hint for ${noun}?` : HINT;
  const needed = noun ? `Which idea do I need for ${noun}?` : NEEDED;
  if (!said) {
    if (shown) return { about: `${what} I saw the answer before I tried it.`, list: [WALK, IDEA, ANOTHER] };
    return { about: `${what} I haven’t answered it yet.`, list: [hint, noun ? `Can you say ${noun} another way?` : 'Can you say the question another way?', needed], sealed: true };
  }
  if (r.right && !shown) return { about: `${what} ${said} and it was right. The lesson asks me to say why in my own words first.`, list: ['Can you give me a hint about why it’s right?', needed], sealed: true };
  if (r.right) return { about: `${what} ${said} and it was right.`, list: ['Why is that the right answer?', 'Can you ask me a harder one like this?', IDEA] };
  if (!shown) return { about: `${what} ${said}${r.sure === 'sure' ? ' and was sure' : ''}, but it wasn’t right.`, list: [['Why is my answer wrong?', HINT_FIRST], hint, needed], sealed: true };
  return { about: `${what} ${said}, but it wasn’t right.${r.truth == null ? '' : ` The answer was “${clip(r.truth, 200)}”.`}`, list: ['Why is my answer wrong?', IDEA, ANOTHER] };
}

// What Ask offers for the part of the lesson the page left out before a step (the blocks it could not read, each
// { title }), second in that step's list. where: where they were, for when it has no one title. The question is about
// that part, not the step, so it goes without what the student is on (its third entry: alone).
export function unshownAsk(blocks, where = 'just before this step') {
  if (blocks.length === 1 && blocks[0].title) return [`Can you teach me “${clip(blocks[0].title, 120)}”?`, 'It couldn’t be shown on my screen.', true];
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

// Text cut to max characters, with … where it was cut.
export function clip(text, max) {
  const t = String(text).trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…`;
}
// Code or output as a block of its own in a message, cut to max characters.
export const fenced = (text, max, lang = '') => `\n\`\`\`${lang}\n${clip(text ?? '', max) || '(nothing)'}\n\`\`\`\n`;

// Sentences put together as one message: a space between them, none after a line break.
export const sentences = (...parts) => parts.filter(Boolean).reduce((text, part) => `${text}${text && !text.endsWith('\n') ? ' ' : ''}${part}`, '');

// A message as Claude takes one: no invisible characters, and at most three line breaks or 64 spaces or tabs in a row
// (Claude can refuse a message that breaks these, or runs past 8,000 characters).
export const tidy = (text) =>
  String(text)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00AD\u200B\u2060\uFEFF]/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .replace(/[ \t]{65,}/g, (run) => run.slice(0, 64));
