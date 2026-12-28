// The lesson page: a lesson the model in the chat built from its research, on any topic. Each step is a card, one open
// at a time, with its own actions at its foot and one filled button that Enter presses; the outline of steps keeps how
// each went ("you said 3 pear · Python said 4 pear"). Its look is built to docs/design/system.md. Diagrams are drawn by
// hand (doodle.js); a flat page turns into a picture in 3D that answers a question (scene.js); a 3D rig plays a move
// (rigview.js); the algorithm engine runs for real (algoview.js); footage of the student is tracked and compared with a
// pro's (footage.js); Python runs in the page (codeview.js). Every written block shows the research sources it came from.
// What the student does is kept in the host's model context, and their questions go to the chat from a short list under
// Ask, in plain words. ExtApps is the inlined MCP Apps bundle and THREE the inlined three.js (classic scripts before this).
import { readLesson, cleanBrief, cleanText, textTells, LIMITS } from '../lesson/check.js';
import { pieces, onOneLine, namesLine } from '../lesson/lines.js';
import { languageOf, mendSigns } from '../lesson/signs.js';
import { ownName } from '../research/brief.js';
import { secondsOf, examSeconds, minutesSaid, isSet as isProblemSet } from '../lesson/time.js';
import { drawDiagram, fitDrawings, shapeOf } from './doodle.js';
import { algorithmBlock, practiceView } from './algoview.js';
import { ALGORITHMS, PRACTICE, practiceProblem } from '../engines/algorithms.js';
import { rigBlock } from './rigview.js';
import { footageBlock } from './footage.js';
import { codeBlock, codeShown, codeToFollow, diffRows } from './codeview.js';
import { examSteps } from './examview.js';
import { footOf } from './foot.js';
import { waysBack } from './backview.js';
import { testName, keptTest, keepTest, forgetTest } from './kept.js';
import { createRunner } from './python.js';
import { STEP_ASKS, UNSHOWN_ASKS, PRACTICE_ASKS, TRIES_ASKS, CARD_ASKS, WHY_ASKS, HOLDS, recapAsks, testAsk, practiceAsk, checkAsks, askList, unshownAsk, clip, quoted, closed, fenced, sentences, tidy } from './asks.js';
import { LEAVES, claudeAddress, withSources, background, offered } from './alone.js';
import { holds } from './holds.js';
import { counter } from './presses.js';
import { typedRow } from './typed.js';
import { buildAhead } from './scene.js';
import { modelOf, solidPicture } from './solid/picture.js';
import { MODELS } from './solid/unpack.js';
import { letters as lettersOf } from '../scene/names.js';
import { asSentence } from '../scene/sentence.js';
import { rng, hashSeed, shuffle, dealt } from './sketch/random.js';
import { formulas, MEASURE } from './formula.js';
import { isAccepted, isOnWords, reasonFor, mistakeOf, holdsRight, readNumber, hasOtherUnit, isNear, isRightNumber, readsAnother, otherForm, countsFrom, shownNumber, saysAnswer, holdsOne, countOnly, asTyped, looksLikeCode } from './answers.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
// Text with code in backticks, the way the model writes it. rich: the code shown as code, and a formula, in code or in words,
// or a short piece of code, kept on one line where it fits one, and a number on one line with its unit. plain: without its
// marks, for what holds plain text only: a drawing's labels, a list to pick from, a tooltip, what is read aloud. Code reads
// from the left in any script, and has no say in the direction of the text round it. A name with a hyphen
// beside a digit, as a chemical has ("1-bromo-2,2-dimethylpropane"), goes on to the next line whole: broken at its hyphens it
// reads as two (CSS: .whole-name).
const CODE = /`([^`\n]+)`/g;
const HYPHENED = /(\S*(?:\d-\p{L}|\p{L}-\d)\S*)/u;
const FROM_RIGHT = /^\P{L}*[\u0590-\u08FF]/u; // the first letter is of a script that reads from the right
// Code, with what stands right against it on its line: quotes, brackets, a comma of any script, "th", "’s". Not the letters
// of a script without spaces, where a line may end after any of them, nor a bracket that opens before such a letter.
const NO_SPACES = '\\p{sc=Han}\\p{sc=Hira}\\p{sc=Kana}ー\\p{sc=Thai}\\p{sc=Lao}\\p{sc=Khmr}\\p{sc=Mymr}';
const CODE_IN = new RegExp(`([^\\s\`${NO_SPACES}]*)\`([^\`\\n]+)\`((?:(?![\\p{Ps}\\p{Pi}][\`${NO_SPACES}])[^\\s\`${NO_SPACES}])*)`, 'u');
const SHORT = 16; // letters of code that are read at a glance, "n == 0", so not in two pieces at the end of a line
const BREAKS = /\S[\s/|?!}-]+\S/; // where a browser would break it
function rich(text) {
  const frag = document.createDocumentFragment();
  // Code with lines of its own, in an option or in what is said of the answer: a block that keeps them, and folds long ones.
  if (hasBlock(text)) {
    frag.append(...pieces(text).map((p) => (p.code ? el('pre', { className: 'code-in', dir: 'ltr' }, p.code) : rich(p.words))));
    return frag;
  }
  const bits = String(text).split(CODE_IN); // words, then what is before a piece of code, the code, what is after it, words…
  for (let i = 0; i < bits.length; i += 4) {
    const [words, before, code, after] = bits.slice(i, i + 4);
    frag.append(...formulas(words).flatMap((x) => (typeof x === 'string' ? held(x).flatMap(wholeNames) : el('span', { className: 'formula' }, ...boxes(x)))));
    if (!code) continue;
    const [whole] = formulas(code, { code: true });
    const parts = typeof whole !== 'string' ? boxes(whole) : code.length <= SHORT && BREAKS.test(code) ? [code] : null;
    if (!parts) frag.append(...[before, el('code', { dir: 'ltr' }, code), after].filter(Boolean));
    else {
      // A box, with what touches it: a full stop after a formula of two lines stands at the end of the second.
      const dir = FROM_RIGHT.test(String(text).replace(CODE, '')) ? 'rtl' : 'ltr';
      frag.append(el('span', { dir, className: 'formula' }, before, el('code', { dir: 'ltr' }, ...parts), after));
    }
  }
  return frag;
}
// The parts of a formula (formula.js), a space apart, each a box that a line breaks in only where it is longer than the line
// (CSS: .formula).
const boxes = (parts) => parts.flatMap((part, i) => [i > 0 && ' ', el('span', {}, ...(typeof part === 'string' ? held(part, SIGNED) : boxes(part)))]);
// The bar of "sick | positive" stays with the word before it, so that no line starts with it, and a unit with its number; and
// in a formula a sign stays with what comes after it, so that none ends a line.
const TOGETHER = `\\S{1,24} \\|(?=\\s)|${MEASURE}`;
const BARRED = new RegExp(`(${TOGETHER})`, 'u');
const SIGNED = new RegExp(`(^\\S (?:${MEASURE}|\\S{1,24}(?: \\|)?(?=\\s|$))|${TOGETHER})`, 'u');
const held = (text, together = BARRED) =>
  text
    .split(together)
    .map((part, i) => (i % 2 ? el('span', { className: 'held' }, part) : part))
    .filter(Boolean);
const wholeNames = (part) => (typeof part === 'string' ? part.split(HYPHENED).map((x, i) => (i % 2 ? el('span', { className: 'whole-name' }, x) : x)).filter(Boolean) : [part]);
const hasBlock = (text) => String(text).includes('```\n');
// A test's question may keep its lines (lesson/check.js).
const inLines = (text, name = '') => ({ className: `${name}${String(text).includes('\n') ? 'in-lines' : ''}`.trim() });
// What a question asks (q.q), over its answers: a paragraph, or where it holds code with lines of its own, its words and that
// code as any other program to read, its lines numbered where the question or what is said of its answers goes by them ("line 3").
const saidOfLines = ({ q, options, items, why, because, hint, solution, wrong }) => [q, options, items, why, because, hint, solution, wrong?.map((w) => w.why)].flat().some((text) => text && namesLine(text));
const inParts = (q, words) => pieces(q.q).map((p) => (p.code ? codeShown(p.code, null, { numbered: saidOfLines(q) }) : words(rich(p.words), p.words)));
const asked = (q, props = {}) =>
  hasBlock(q.q) ? el('div', { className: 'q', ...props }, ...inParts(q, (words, text) => el('p', inLines(text), words))) : el('p', { ...inLines(q.q, 'q '), ...props }, rich(q.q));
const plain = (text) => onOneLine(String(text)).replace(CODE, '$1');
// The same text after words of the page's own ("Tip: "), where it keeps its own direction.
const own = (text) => el('bdi', {}, rich(text));
// A button at a card's foot: a secondary one, or its smaller form ('compact') where it stands in a row of a card's body.
const btn = (text, cls = '', props = {}) => el('button', { type: 'button', className: `btn ${cls}`.trim(), ...props }, text);

// Small line icons, drawn on a 16-unit grid (docs/design/system.md, section 2).
const ICONS = {
  check: '<path d="M3.5 8.4l3 3 6-6.9"/>',
  x: '<path d="M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8"/>',
  question: '<path d="M5.9 6.1a2.15 2.15 0 1 1 3.1 1.95c-.6.3-1 .75-1 1.45v.35"/><circle class="fill" cx="8" cy="12.35" r="1.1"/>',
  goal: '<circle cx="8" cy="8" r="5.25"/><circle class="fill" cx="8" cy="8" r="1.75"/>',
  ask: '<path d="M2.5 3.25h11v7.5H8.25L4.75 13.5v-2.75H2.5z"/>',
  hint: '<path d="M6 12.5h4M6.75 14.5h2.5"/><path d="M8 1.75a4.25 4.25 0 0 0-2.45 7.73c.3.22.45.55.45.92v.6h4v-.6c0-.37.15-.7.45-.92A4.25 4.25 0 0 0 8 1.75z"/>',
  redo: '<path d="M12.5 8a4.5 4.5 0 1 1-1.32-3.18"/><path d="M12.6 2.6v3h-3"/>',
  flag: '<path d="M4 14V2.5"/><path d="M4 3h8l-1.75 2.75L12 8.5H4"/>',
  enter: '<path d="M13 3.5v4.25a1.5 1.5 0 0 1-1.5 1.5H3"/><path d="M6 6.25l-3 3 3 3"/>',
  busy: '<path d="M8 2.5a5.5 5.5 0 1 1-5.5 5.5"/>', // a ring left open, which turns (CSS: .busy)
  arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
  calendar: '<rect x="2.75" y="3.5" width="10.5" height="9.75" rx="1.5"/><path d="M2.75 6.75h10.5M5.5 2v2.75M10.5 2v2.75"/>',
  file: '<path d="M4 2h5l3 3v9H4z"/><path d="M8.75 2.25V5.25H12"/>',
  up: '<path d="M8 13V3M4 7l4-4 4 4"/>',
  down: '<path d="M8 3v10M4 9l4 4 4-4"/>',
  left: '<path d="M10 3.5L5.5 8l4.5 4.5"/>',
  play: '<path d="M5 3.25v9.5L12.75 8z"/>',
  pause: '<path d="M5.5 3.5v9M10.5 3.5v9"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-1.5a1.5 1.5 0 0 0-1.5-1.5h-5a1.5 1.5 0 0 0-1.5 1.5v5a1.5 1.5 0 0 0 1.5 1.5h1.5"/>',
  expand: '<path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/>',
  shrink: '<path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/>',
  settings: '<path d="M2.5 5h5.25M12.75 5h.75M2.5 11h.75M8.25 11h5.25"/><circle cx="10.25" cy="5" r="1.75"/><circle cx="5.75" cy="11" r="1.75"/>',
  list: '<path d="M6 4h7.5M6 8h7.5M6 12h7.5"/><circle class="fill" cx="2.75" cy="4" r="1.1"/><circle class="fill" cx="2.75" cy="8" r="1.1"/><circle class="fill" cx="2.75" cy="12" r="1.1"/>',
};
const NS = 'http://www.w3.org/2000/svg';
function icon(name, cls = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', `ic ${cls}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICONS[name];
  return svg;
}
// The mark: a disc in the colour of a result with its sign in it, ✓ right, ✗ wrong, ? right but not sure, and a ✓ in a
// ring for done with nothing to mark; and 'given', a dot, for an answer of a test that has no mark yet. 24px, or size 'rail' (20) or 'track' (16). The word beside it says it too.
const SIGN = { right: 'check', wrong: 'x', unsure: 'question', done: 'check' };
const disc = (kind, size = '') => el('span', { className: `disc ${kind} ${size}`.trim(), ariaHidden: 'true' }, SIGN[kind] ? icon(SIGN[kind]) : '');
// Names a button that shows only a sign, with a tooltip in the same words, which is not read out again as what describes
// it.
function nameTip(button, name) {
  button.title = name;
  button.setAttribute('aria-label', name);
  button.setAttribute('aria-description', '');
}
// An icon alone, as a button.
function tool(name, sign) {
  const b = el('button', { type: 'button', className: 'btn-tool' }, icon(sign));
  nameTip(b, name);
  return b;
}
// A button that plays a figure, and pauses it while it does (playing): its sign and its word say what a press will do,
// play it, or play what part of it (words, the first to start with). It is as wide as the widest of them (CSS: .play),
// so nothing beside it moves as they change.
function player(words, cls = '') {
  const b = btn('', `play ${cls}`.trim());
  b.dataset.words = [...words, 'Pause'].join('\n');
  b.playing = (on, says = words[0]) => b.replaceChildren(icon(on ? 'pause' : 'play'), on ? 'Pause' : says);
  b.playing(false);
  return b;
}
// A choice among a few, all of them in view: what it is for, then a segment for each, [its value, its words]. The value
// of the whole is that of the one picked.
let choices = 0;
function choice(what, options, picked) {
  const name = `choice-${++choices}`;
  const segments = options.map(([value, words]) => el('label', { className: 'seg' }, el('input', { type: 'radio', name, value, checked: value === picked }), words));
  const node = el('span', { className: 'choice', role: 'radiogroup', ariaLabel: what }, el('span', {}, what), el('span', { className: 'seg-group' }, ...segments));
  return Object.defineProperty(node, 'value', { get: () => node.querySelector(':checked').value });
}
// An eyebrow: one line over what it names.
const eyebrow = (...children) => el('p', { className: 'eyebrow' }, ...children);
// Ask opens and closes its list of questions, and its sign, its word and its name say which a press does now.
function askFace(button, open) {
  button.replaceChildren(icon(open ? 'x' : 'ask'), el('span', { className: 'word' }, open ? 'Close' : 'Ask'));
  nameTip(button, open ? 'Close the questions' : ASK);
  button.setAttribute('aria-expanded', String(open));
}

// A step without a title is named after its kind; a note after the start of its text.
const DEFAULT_TITLE = { diagram: 'Diagram', steps: 'How to do it', cycle: 'In order', compare: 'Side by side', flashcards: 'Flashcards', quiz: 'Quiz', practice: 'Practice', algorithm: 'Watch it run', rig: 'See the move', footage: 'You and the pro', note: '', code: 'Try it' };
// What a finished step's line says when there was nothing to mark.
const SEEN = { note: 'read', diagram: 'seen', steps: 'seen', cycle: 'seen', compare: 'read', algorithm: 'watched', rig: 'watched', footage: 'seen' };
const ACTS = new Set(['quiz', 'practice', 'code', 'flashcards']); // steps where you do something: their result is their own
const TALL = new Set(['algorithm', 'rig', 'footage']); // steps taller than a chat shows inline, at any width
const ITEM = { quiz: 'question', practice: 'problem', algorithm: 'problem', code: 'exercise' }; // what is answered in such a step
const NEXT = Symbol('next'); // a primary that moves to the next step
const LETTERS = 'ABCDEFGH';
const ASK = 'Ask about this step'; // what the Ask button is called, while its list is closed, in any host
const SURE = [['guess', 'Not sure'], ['think', 'Think so'], ['sure', 'Sure']]; // how sure an answer is
const SURE_SAID = Object.fromEntries(SURE.map(([value, name]) => [value, name.toLowerCase()])); // the same for the tutor, in the button's words
const VERSION = '0.9.0'; // the page's own, as the host and "About this view" hear it

export function start() {
  let host = null;
  let input = null; // what open() was given, to start over from
  let media = {}; // the lesson's photos, looked up on Wikimedia Commons by the server: { key: photo }
  let lesson = null;
  let onWords = false; // whether it has code or a language in it, whose words are typed as they are
  // A lesson baked into the page has no chat round it: what would go there opens in Claude, in a new tab (alone.js). A
  // page in a chat gets its lesson from the host.
  const ALONE = Boolean(window.__PARAMS__);
  // At its link (worker/link.js) a lesson is one of several in the student's account, and this is the address of all of them. The
  // browser keeps nothing for a page there, so what the student did is gone once it closes or loads again.
  const HOME = window.__PARAMS__?.home;
  // A lesson on show, as on the website (data-ask="off" on its <html>): nobody is there to ask. So there is no Ask, nothing
  // else that writes to Claude, and no word of it; what is left stands by itself.
  const MAY_ASK = document.documentElement.dataset.ask !== 'off';
  const askAbout = (what) => (MAY_ASK ? ` Ask Claude about ${what}.` : '');
  if (!MAY_ASK) $('ask-btn').hidden = $('about').hidden = true; // About this view is to check a chat by
  // Beside a button that opens Claude, on a page of its own.
  const LEAVING = ALONE && MAY_ASK ? LEAVES : '';
  const leaves = () => (LEAVING ? el('span', { className: 'small-note' }, LEAVING) : null);
  // The page's own text is written for a chat (lesson.html).
  if (ALONE) {
    document.querySelector('[name="look"][value="auto"]').nextSibling.data = 'Match the device';
    document.querySelector('#about .small-note').textContent = 'What this page knows of where it is open. Nothing about you or your answers is in it.';
    $('copy-text').ariaLabel = 'Your message, to copy into a new chat';
    $('style-pick').removeAttribute('aria-describedby');
    $('style-note').remove(); // on the look lessons keep in the chat
    // In a tab of its own, so that a touch on it doesn't end a lesson or a test half way.
    if (HOME) $('head').before(el('a', { className: 'home', href: HOME, target: '_blank', rel: 'noopener', ariaLabel: 'My lessons, in a new tab' }, 'My lessons'));
  }
  let brief = null;
  let research = null; // the id of the research it was made from, where the result has it: Claude makes a test or more practice from the same
  let onlyHere = false; // whether only this computer has that research (the server runs on it)
  let leftOut = []; // what the page left out of the lesson, to note where it was (see readLesson)
  let notShown = []; // why: the problems the page found, for the model
  let unshown = null; // when no lesson is shown, what the page found, for the model
  let seed = '';
  const diagrams = new Map(); // id -> the diagram block, its words without code marks
  let focus = null; // where the student is, for the model: the block in play and what they last did
  const scores = new Map(); // quiz id -> Map(question index -> first answer right?)
  // Every question, problem and code exercise the student met, by "block:index": whether they got it right the first
  // time, what they gave and what was right. For the lines, the review and the recap.
  const outcomes = new Map();
  // sure: how sure the student said they were ('sure', 'think' or 'guess'), when the question asked. problem: the kind
  // of algorithm problem it was, to ask the same kind again in the review. stopped: the student's code did not run to
  // its end, by an 'error' or because its 'time' was up; said is what it had printed.
  const noteOutcome = (b, i, kind, right, { said = null, truth = null, sure = null, problem = null, stopped = null } = {}) => {
    const key = `${b.id}:${i}`;
    if (outcomes.has(key)) return;
    outcomes.set(key, { block: b.id, i, kind, right, said, truth, sure, problem, stopped });
    progress();
  };
  // How each went in the review, by "block:index": { right, variant }. right is null for a reason the student wrote that
  // the page has nothing to check against; variant, when the review asked the same idea on a new case.
  const reviewed = new Map();
  const noteReview = (key, right, { variant = false } = {}) => {
    reviewed.set(key, { right, variant });
    progress();
  };
  // Questions, problems and code exercises skipped on purpose ("block:index"). With those answered wrong, they come back
  // in the review; ones never opened (the student jumped past them) do not.
  const skippedKeys = new Set();
  // Those of them that are code Claude was asked to check, as Python did not load: whether the chat took the message. How
  // it went is in the chat.
  const askedKeys = new Map();
  // They did it and nothing here could say how it went, so it was not missed, and what lists the misses says so of it. The
  // review can still check it, once Python is there: then it was missed after all, or there is nothing left of it.
  const leftToClaude = (key) => askedKeys.has(key) && !outcomes.has(key);
  const unchecked = (key) => leftToClaude(key) && !reviewed.has(key);
  const askedWord = (key) => (askedKeys.get(key) ? 'sent' : 'not checked');
  // What the review is for: answered wrong, skipped on purpose, or guessed (a lucky guess is right, but not yet known). Not
  // code that could not be checked, while Python is still not there and nobody can be asked: the review could not either.
  const needsReview = (key) => {
    const o = outcomes.get(key);
    return o ? !o.right || o.sure === 'guess' : skippedKeys.has(key);
  };
  const toReview = (key) => needsReview(key) && !reviewed.has(key) && !(noPython && askedKeys.has(key) && !MAY_ASK);
  // How many review cards each has had ("block:index"): a try again from the recap is another, on a new problem where
  // the page makes one.
  const cardsMade = new Map();
  // What the student did on the last of those cards ("block:index"): { said }, their first answer there, or { skipped }.
  const lastReview = new Map();
  // Still to put right: it was not right in the review yet, nor explained there (not reached yet, skipped there, or missed
  // there again).
  const owed = (key) => needsReview(key) && (!reviewed.has(key) || reviewed.get(key).right === false);
  // The questions, problems, code exercise and algorithm practice in a block, by "block:index": what can be answered,
  // skipped and reviewed. None in a block the page could not draw (lost).
  const lost = new Set();
  const itemKeys = (b) => (lost.has(b?.id) ? [] : b?.type === 'quiz' ? b.questions : b?.type === 'practice' ? b.problems : b?.type === 'code' || b?.type === 'algorithm' ? [b] : []).map((_, i) => `${b.id}:${i}`);
  // What became of one, as its mark: 'todo' not answered yet; 'miss' answered wrong, in the review too if it was there;
  // 'unsure' skipped, guessed, or explained in the review; 'ok' right, the first time or in the review.
  const itemState = (key) => {
    const o = outcomes.get(key);
    const r = reviewed.get(key);
    if (r) return r.right === false ? 'miss' : r.right ? 'ok' : 'unsure';
    if (o) return !o.right ? 'miss' : o.sure === 'guess' ? 'unsure' : 'ok';
    return skippedKeys.has(key) ? 'unsure' : 'todo';
  };
  // Right in the review only: missed or skipped the first time. (A right guess was right both times.)
  const rightLater = (key) => Boolean(reviewed.get(key)?.right) && !outcomes.get(key)?.right;
  // A step with several takes the most telling: red if one is wrong, then amber, then grey; green when all were right.
  const blockState = (keys) => ['miss', 'unsure', 'todo'].find((state) => keys.some((key) => itemState(key) === state)) ?? 'ok';
  // Not answered and not skipped: what "Answer the N you left" offers, in steps the student opened.
  const isLeft = (key) => !outcomes.has(key) && !skippedKeys.has(key);
  let runPython = null;
  let pythonReady = null; // a promise, once a lesson with code opens: Python loads while the student reads
  let noPython = false; // it did not load, and has not since

  let paced = true; // step by step (the default); false shows every cell at once
  let steps = []; // { kind: 'block' | 'review' | 'recap', id, title, row, line, cell, c, outcome }
  let at = -1;
  // Where the student is among the steps, for the whole lesson on one page (moveTo, setView, follow). It belongs to the list
  // of steps, and goes with it where another takes the page (turnTo).
  const newPlace = () => ({
    since: Infinity, // when they came to the card they are on, by themselves (performance.now)
    // The step to go back to from the page's top, where the ways back are (setView): the last one they picked, worked in or
    // read, and not one they only looked at on the way. The goal and the recap, where a look at the whole lesson starts and
    // ends, are not read by staying on them, and a press in the goal's card, up there too, is not work on a step.
    returnTo: null,
    // The card the keyboard went to last, by a key or a press. It is the one to go back to, one step at a time (setView),
    // until the student goes on from it: it is off the screen, or they scroll on to read another (follow).
    keysOn: null,
    held: null, // the card brought up for them (bringUp): 'coming', then 'up'
    read: null, // where the page last found them reading
  });
  let place = newPlace();
  let exam = null; // the test whose cards are on the page (examview.js): one from Claude, or the short one at a lesson's end
  let shortTest = null; // the short one, once it was opened: { exam, list, size, page } (openShort)
  let lessonPage = null; // the lesson's own steps, while the short test has the page: { steps, at, place }
  let started = false; // the student has left the opening card
  const counts = counter(); // whether a press on the main button counts, whichever step's it is
  // What a button beside it does, where the press puts another card, or another button, under the finger.
  const on = (button, press) => {
    button.addEventListener('click', (e) => counts(e) && press(e));
    return button;
  };
  let testPath = false; // "Test me first": Continue goes from check to check, until the recap
  let panel = null; // what is open in the card's place: 'contents' or 'settings' (see openPanel)
  let asking = null; // Ask's list of questions, while one is open: { button, list } (see openAsk)
  let offering = null; // the ways back tomorrow, while their list is open (backview.js)
  let showAgain = null; // a scroll to redo as the frame takes its new size (see inView)
  let landing = null; // what is still to come into view, a step (land) or a note (post), until the student goes on
  let boxInView = null; // the text box that stays in view as the view changes size (see keepInView)
  let typing = null; // the field the student is typing in (see viewMoved)
  let requested = false; // the page has asked the host to move the view, and waits for its answer (see askMode)

  // Lines as sentences, to say aloud: no two run together. One that ends in code with lines of its own needs no full stop.
  const ended = (line) => (/(?:[.,:;!?…][)\]"”’»]*|\n```)$/.test(line) ? line : `${line}.`);
  // The right answer at the end of "The answer is": an option stands in quotes, as it is often a whole sentence.
  const asAnswer = ({ options, picked }, words) => (options || picked ? closed(quoted(words)) : ended(words));
  // A sentence that goes on from words before it: its first word is small then, but a name keeps its capital.
  const within = (line) => line.replace(/^(?:The|An?|Your?|Both|Each|Every|All|No|It|Its|They|One|Two|On|In|At)\b/, (word) => word.toLowerCase());
  const spoken = (lines) => sentences(...lines.map(ended));
  // Whether the student has this step before them: what comes late on another (a run that waited for Python) is not said.
  const onShow = (step) => !panel && (paced ? steps[at] === step : steps.includes(step));
  const sayLate = ({ c }) => {
    if (c.unsaid?.isConnected) say(wordsShown(c.unsaid));
    c.unsaid = null;
  };
  // Says words aloud, through #announce: emptied first, so that the same words are read again. What is said in one frame
  // is said together, the same words once (several code cards can wait on the same Python).
  const saying = new Set();
  const say = (text) => {
    $('announce').textContent = '';
    if (!saying.size) {
      requestAnimationFrame(() => {
        const all = [...saying];
        saying.clear();
        $('announce').textContent = all.length > 1 ? spoken(all) : all[0];
      });
    }
    saying.add(plain(text));
  };
  // The words a part of the page shows, to say aloud, without what is folded away or the line that opens it. A box's
  // label is left out: it is read with the box, which takes the keyboard. A drawing has no words of its own.
  const wordsShown = (node) => {
    const parts = [...node.children].filter((part) => !part.matches('label, .comment-more'));
    return spoken(parts.flatMap((part) => (part.innerText ?? '').split('\n')).map((line) => line.trim()).filter(Boolean));
  };

  // ---- Theme: the host's, else the system's ----------------------------------------------------------------------
  // Settings: one step at a time or the whole lesson; the chat's own mode, light or dark; and the style, the text size,
  // the font, and whether questions ask how sure you are. The first choice of each is the default, and what a kept choice
  // the page no longer has falls back to. Kept where the frame may store them (Claude gives each conversation a
  // fresh frame, so mostly for this lesson).
  const CHOICES = {
    view: ['steps', 'whole'],
    look: ['auto', 'paper', 'dark'],
    style: ['claude', 'paper', 'bold'],
    text: ['normal', 'large', 'larger'],
    font: ['plain', 'wide', 'book'],
    sure: ['on', 'off'],
  };
  const settings = { ...Object.fromEntries(Object.entries(CHOICES).map(([k, v]) => [k, v[0]])), view: null };
  try {
    const kept = JSON.parse(localStorage.getItem('learn-settings') ?? '{}');
    for (const [k, v] of Object.entries(CHOICES)) if (v.includes(kept[k])) settings[k] = kept[k];
  } catch {
    // a sandboxed frame may have no storage: the settings last for this lesson
  }
  const keepSettings = () => {
    try {
      localStorage.setItem('learn-settings', JSON.stringify(settings));
    } catch {
      // as above
    }
  };
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  let hostTheme = null;
  let hostColors = {}; // the colour variables the host gave, by name
  // Inline in the chat, the page wears Claude's own look, as the chat platforms' guidelines ask; the chosen style shows
  // beside the chat, in full screen, and when the page is open on its own. __DISPLAY__: tests and screenshots set the mode.
  // The mode says where the page is, not how much room it has: Claude reports fullscreen for its side panel too, which
  // can be 320px wide. So the mode picks the look, and the layout follows the frame's width (the stylesheet's width
  // rules), whatever the mode.
  let display = globalThis.__DISPLAY__ ?? 'inline';
  // The website's home page has a lesson in a frame of its own that is always as tall as the lesson (data-frame="tall" on
  // its <html>). A chat fits its frame the same way, so the lesson is laid out and brought into view as there: nothing
  // sticks by itself, and nothing goes by the frame's height. The style is still the student's. That page is of the same site,
  // so the lesson can see where in its window the frame is (AROUND): it holds the foot of the open card there (holdFoot), and
  // moves nothing while the reader is elsewhere (toScreen). Each time that page scrolls, it says so by a scroll event here.
  const TALL_FRAME = document.documentElement.dataset.frame === 'tall';
  const AROUND = TALL_FRAME && frameElement ? { box: frameElement, page: parent } : null;
  if (TALL_FRAME) document.documentElement.dataset.display = display;
  const inlineInChat = () => Boolean(host || globalThis.__DISPLAY__ || TALL_FRAME) && display === 'inline';
  const wearsChat = () => inlineInChat() && !TALL_FRAME;
  const syncTheme = () => {
    const chat = hostTheme ?? (darkQuery.matches ? 'dark' : 'light');
    const look = settings.look === 'auto' ? chat : settings.look === 'dark' ? 'dark' : 'light';
    const root = document.documentElement;
    root.dataset.theme = look;
    root.dataset.style = wearsChat() ? 'claude' : settings.style;
    for (const k of ['text', 'font']) root.dataset[k] = settings[k];
    // The chat's colours only while the page is in the chat's mode. In the other one it takes the values Claude gives for
    // that mode (CSS: the tokens' own) and paints a ground of its own, as the chat's would show through.
    const followsChat = look === chat;
    for (const [name, value] of Object.entries(hostColors)) {
      if (followsChat) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
    root.dataset.paint = followsChat ? 'none' : 'solid';
    for (const k of ['look', 'style', 'text', 'font', 'sure']) {
      for (const r of document.querySelectorAll(`input[name="${k}"]`)) r.checked = r.value === settings[k];
    }
    $('style-pick').hidden = wearsChat();
    for (const s of steps) s.c.repaint?.();
  };
  darkQuery.addEventListener('change', syncTheme);
  syncTheme();
  // A touch screen, by what the host says of the device, else by the pointer: what there is to press is bigger there
  // (CSS: the tokens), and no key is shown on a button.
  const coarse = matchMedia('(pointer: coarse)');
  const touched = () => host?.getHostContext?.()?.deviceCapabilities?.touch ?? coarse.matches;
  const syncTouch = () => (document.documentElement.dataset.touch = touched() ? 'on' : 'off');
  coarse.addEventListener('change', syncTouch);
  syncTouch();
  // The host's theme, colours, font and display mode. Called with the full context on connect and on each change.
  let fontsTaken = false;
  const takeHostTheme = (ctx) => {
    if (ctx?.theme === 'dark' || ctx?.theme === 'light') hostTheme = ctx.theme;
    const vars = ctx?.styles?.variables;
    if (vars && globalThis.ExtApps?.applyHostStyleVariables) {
      ExtApps.applyHostStyleVariables(vars);
      const named = Object.entries(vars).filter(([name, value]) => name.startsWith('--color-') && value !== undefined);
      hostColors = { ...hostColors, ...Object.fromEntries(named) };
    }
    if (!fontsTaken && ctx?.styles?.css?.fonts && globalThis.ExtApps?.applyHostFonts) {
      ExtApps.applyHostFonts(ctx.styles.css.fonts);
      fontsTaken = true;
      document.fonts.forEach((face) => face.loaded.then(fontCame, () => {})); // one by one: Safari has no event for a font that came in
    }
    takeDisplay(ctx);
    syncTheme();
    syncTouch();
    drawAbout();
  };
  // The display modes this page supports, as the server declares them for its address (learn.js): the lesson page
  // both, the practice page inline only, so it stays in the chat. The host hears the same list when the page connects.
  // A mode this page does not know is left out: a host may refuse a view that names one.
  const declared = (document.documentElement.dataset.modes ?? '').split(/\s+/).filter((m) => m === 'inline' || m === 'fullscreen');
  const MODES = declared.length ? declared : ['inline', 'fullscreen'];
  // Full screen, where the host offers it and the page supports it: a button in the head. The host's safe area pads the
  // page (insets: the same, in pixels, for what the page brings into view). Claude opens its side panel for the request
  // where it has one, so the button is named for what happens in any host: Expand.
  let canFull = false;
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const takeDisplay = (ctx) => {
    const was = display;
    const field = typing; // as the view moved, whatever the changes below do to the keyboard
    if (ctx?.displayMode && !globalThis.__DISPLAY__) display = ctx.displayMode;
    if (Array.isArray(ctx?.availableDisplayModes)) canFull = MODES.includes('fullscreen') && ctx.availableDisplayModes.includes('fullscreen');
    $('full-btn').hidden = !canFull;
    const root = document.documentElement;
    root.dataset.display = display;
    if (chatCap()) root.style.setProperty('--cap', `${chatCap()}px`); // how tall the chat lets the view be (CSS: --ds-stage)
    else root.style.removeProperty('--cap');
    $('full-btn').replaceChildren(icon(display === 'fullscreen' ? 'shrink' : 'expand'));
    nameTip($('full-btn'), display === 'fullscreen' ? 'Back to the chat' : 'Expand');
    const inset = ctx?.safeAreaInsets;
    if (inset) {
      for (const side of ['top', 'right', 'bottom', 'left']) {
        insets[side] = Math.max(0, Number(inset[side]) || 0);
        root.style.setProperty(`--safe-${side}`, `${insets[side]}px`);
      }
    }
    // The whole lesson is offered where it can show whole (wholeFits), or open in full screen.
    $('show-row').hidden = !wholeFits() && !canFull;
    if (display !== was) letGo(); // a scroll still to redo was for where the view was
    if (lesson && paced === showsWhole()) setView(!showsWhole());
    fit();
    if (display !== was) {
      modeNote(null);
      // The way back to the chat is for full screen. Pressed, it goes, and the keyboard goes on to the step.
      const pressed = document.activeElement === $('tutor-back');
      $('tutor-back').hidden = true;
      if (!$('tutor-note').textContent && $('copy').hidden) $('tutor').hidden = true; // under a part's own note it held nothing else
      if (pressed && steps[at]) focusStep(steps[at]);
      syncTheme(); // the style follows, before what the student was on is brought into view
      viewMoved(field);
    } else sizeChanged(); // the host may say only now how tall it lets the view be, or how much of it is covered
  };
  // Asks the host for a display mode, on a click (Claude refuses a request that does not come from one). True if the
  // page is now shown that way. A request the host turns down, or that fails, leaves the mode as it was, and a line by
  // the button that asked (from) says so, unless the student has gone on to another step since: the page can't tell
  // why, so the line doesn't guess. Asked again and turned down again, the line stays where it is, and so does the card.
  const askMode = async (mode, from = null) => {
    if (!host) return false;
    const step = steps[at];
    requested = true;
    const r = await host.requestDisplayMode({ mode }).catch(() => null);
    takeDisplay({ displayMode: r?.mode ?? display });
    requested = false;
    syncTheme(); // the style follows: Claude's look inline, the chosen style in fullscreen
    if (display !== mode && steps[at] === step) modeNote(from);
    return display === mode;
  };
  const toggleFull = (e) => askMode(display === 'fullscreen' ? 'inline' : 'fullscreen', e?.currentTarget);
  // The line that says a request to change the view was turned down: just under the button that asked (from), and in view
  // as the button is. It goes at the end of the settings' row or of the box that says what happened to a message, in the
  // head where that sticks, else under the head or the "needs more room" line. Esc asks from anywhere down the page: with
  // the button out of sight, the line goes in the foot, which sticks, and the page stays where it is. It stays while the
  // student is on the step. null puts it away, back under the head, since a card it was in may go.
  function modeNote(from) {
    const note = $('mode-note');
    if (!from) {
      note.hidden = true;
      if (note.previousElementSibling !== $('head')) $('head').after(note);
      return;
    }
    const button = from.getBoundingClientRect();
    const away = button.bottom <= 0 || button.top >= innerHeight;
    const box = from.closest('fieldset, .tutor') ?? (headSticks() ? from.closest('.top-row') : null) ?? (away && footSticks() ? footNow() : null);
    if (box) box.append(note);
    else from.closest('.top-row, .room').after(note);
    note.hidden = false;
    noteOn(note, 'The chat didn’t move the lesson.');
    if (box !== $('head')) showPart(note);
    if (inlineInChat()) toScreen(note); // the chat scrolls the frame, too
  }

  const draw = (diagramId, opts = {}) => drawDiagram(diagrams.get(diagramId), { seed, ...opts });
  // A drawing that is no step of its own has its text, what to notice in it, under it wherever it shows; the others have it
  // on their own card. Null without one.
  const textUnder = (diagramId) => {
    const { step, text } = diagrams.get(diagramId);
    return step === false && text ? el('figcaption', { className: 'caption' }, rich(text)) : null;
  };
  // The same at a question: there from the start, or with the answer where it says that. whole: the drawing and its text; tell:
  // the question is answered.
  function withText(q, drawing) {
    const text = textUnder(q.diagram);
    if (!text) return { whole: drawing, tell() {} };
    const whole = el('figure', { className: 'drawn' }, drawing, textTells(q, diagrams.get(q.diagram)) ? null : text);
    return { whole, tell: () => whole.append(text) };
  }

  // What a photo's credit says before the link to its page on Commons: who made it and the licence, and which of them has
  // to be read there, where the server could not ask Commons or it does not say.
  function whoseIs({ author, license }) {
    const there = [!author && 'author', !license && 'licence'].filter(Boolean).join(' and ');
    return [[author, license, there && `${there} on`].filter(Boolean).join(', '), there ? ' ' : ', '];
  }
  // A photo from Wikimedia Commons, with its credit (author, licence, a link to the file). It hides itself if it does not
  // load, so a missing photo costs nothing. Its size keeps its place until it has loaded; where that did not come with it
  // (Commons did not answer the server), the photo tells it once it is there. CSS holds it to a height by its shape
  // (--photo-shape, its width over its height), on the opening page only where it is taller than wide (.tall).
  function photo(m) {
    if (!m?.src) return null;
    const img = el('img', { src: m.src, alt: plain(m.alt ?? ''), loading: 'lazy', decoding: 'async' });
    const fig = el('figure', { className: 'photo' }, img);
    const sized = (width, height) => {
      Object.assign(img, { width, height });
      fig.style.setProperty('--photo-shape', width / height);
      fig.classList.toggle('tall', width < height);
    };
    if (m.width > 0 && m.height > 0) sized(m.width, m.height);
    else img.addEventListener('load', () => sized(img.naturalWidth, img.naturalHeight));
    img.addEventListener('error', () => (fig.hidden = true));
    const credit = el('span', { className: 'credit' }, m.author ? 'Picture by ' : 'Picture, ', ...whoseIs(m), linkOut(m.page, 'Wikimedia Commons'));
    fig.append(el('figcaption', {}, m.caption ? el('span', {}, rich(m.caption)) : null, credit));
    return fig;
  }

  // ---- A step's cell ---------------------------------------------------------------------------------------------
  // The parts every card has: its heading (the step's number and name, an eyebrow over them where there is one), the
  // block's body, the band of comments straight under it, so what a check says is right under the answer (tell), the foot
  // with the block's sources, Ask's list while it is open, and the actions row: at most two buttons, one of them the
  // primary. c is what a block works its cell with.

  function makeCell(step) {
    const over = Object.assign(eyebrow(), { id: `${step.id}-over`, hidden: true });
    const number = step.label ? [el('span', { className: 'n' }, step.label), ' '] : [];
    const heading = el('h2', { id: `${step.id}-title`, tabIndex: -1 }, ...number, el('span', { className: 'words' }, rich(step.heading)));
    // The questions Ask offers for it (openAsk).
    const asks = el('div', { className: 'ask-list', id: `${step.id}-asks`, role: 'group', ariaLabel: 'Questions to ask', hidden: true });
    asks.setAttribute('aria-describedby', `${asks.id}-note`); // where Claude answers, read with the questions
    const body = el('div', { className: 'body' });
    // What a comment says is read out once, through #announce (tell): it shows with its words, and a live region that
    // appears with its words is often not read.
    const band = el('div', { className: 'band', hidden: true });
    let verdict = null; // the comment in it that says how the last check went
    const foot = el('div', { className: 'foot' });
    const sec = el('span', { className: 'sec' });
    const why = el('span', { className: 'why-off' });
    const label = el('span', { className: 'go-label' }, 'Continue');
    const turning = icon('busy', 'busy'); // on the primary while what it started is under way
    const go = btn('', 'btn-go');
    go.append(label, el('span', { className: 'kbd', ariaHidden: 'true' }, icon('enter')));
    go.dataset.primary = ''; // the button Enter presses
    const acts = el('div', { className: 'acts' }, sec, why, go);
    step.cell.append(el('div', { className: 'cell-h' }, el('div', { className: 'card-title' }, over, heading)), body, band, foot, asks, acts);

    let onGo = NEXT;
    let labels = [];
    let often = false;
    let off = '';
    let offField = null; // where a press of the primary while it is off goes, if not the body's first field
    const c = {
      step,
      body,
      band,
      foot,
      acts,
      // The primary: its label, what it does (NEXT moves on), and why it is off, if it is. text: the label, or two of them, the
      // second for where the first does not fit on one line.
      // often: it is for pressing fast, again and again.
      primary(text, fn = NEXT, offText = '', { often: fast = false } = {}) {
        often = fast;
        labels = [text].flat();
        label.textContent = labels[0];
        c.fitLabel();
        onGo = fn;
        acts.classList.toggle('is-next', fn === NEXT);
        c.gate(offText);
      },
      fitLabel() {
        if (labels.length < 2 || !go.getClientRects().length) return;
        label.textContent = labels[0];
        if (label.offsetHeight > 1.5 * parseFloat(getComputedStyle(label).lineHeight)) label.textContent = labels[1];
      },
      // Whether the way on is open: the primary goes to the next step, or the step is one to read or watch, which the
      // student can leave as it is (free).
      free: false,
      goesOn: () => !off && (onGo === NEXT || c.free),
      // Whether there is more to do here first: the primary is for the step itself (the next part of a how-to, the next move of
      // a run), and the way on leaves that.
      hasMore: () => onGo !== NEXT,
      // Why the primary is off, if it is, and the field that puts it right: a press while it is off goes there (to the
      // card's first empty field when none is named).
      gate(offText, field = null) {
        off = offText || '';
        offField = field;
        if (off) go.setAttribute('aria-disabled', 'true');
        else go.removeAttribute('aria-disabled');
        why.textContent = off;
        why.classList.remove('if-room');
        if (document.activeElement === go) c.refocus(); // it may be a Continue now, which the whole lesson does not show
        if (steps[at] === step) showNext(); // the line that says what comes next waits for the way on
      },
      // After a check, the button pressed may be gone (a hint, Show answer) or the option picked locked: focus moves on
      // to the primary, so the keyboard keeps its place, or to the step's heading where the primary does not show (the
      // whole lesson has no Continue). Focus the student put somewhere else stays there.
      refocus() {
        const a = document.activeElement;
        const kept = a && a !== document.body && !a.disabled && a.getAttribute('aria-disabled') !== 'true' && a.getClientRects().length > 0;
        if (kept) return;
        if (go.getClientRects().length) go.focus({ preventScroll: true });
        else focusStep(step);
      },
      busy(on) {
        if (on) go.setAttribute('aria-busy', 'true');
        else go.removeAttribute('aria-busy');
        if (on) go.append(turning);
        else turning.remove();
      },
      // A quiet line beside the primary, until the next change to it: where the primary takes the student.
      // ifRoom: only where it stands on the buttons' own line, and not over them, as on a phone.
      aside(text, { ifRoom = false } = {}) {
        if (off) return;
        why.textContent = text;
        why.classList.toggle('if-room', ifRoom);
      },
      press: () => go.click(),
      // What stands beside the primary. A button that goes away as it is pressed (a hint opened, Not yet) leaves the
      // keyboard on the primary; one put back in its row keeps it.
      secondary(...given) {
        const buttons = given.filter(Boolean);
        if (buttons.length === sec.childNodes.length && buttons.every((b, k) => b === sec.childNodes[k])) return; // a press on one is not lost
        const held = sec.contains(document.activeElement) ? document.activeElement : null;
        sec.replaceChildren(...buttons);
        if (held && sec.contains(held)) held.focus({ preventScroll: true });
        else if (held) c.refocus();
        if (steps[at] === step) showNext(); // it stands here while the foot has no other action
      },
      // A comment under the answer: its mark and its word (head), then at most a few short lines, each text or an
      // element. What a check says ('right', 'wrong', 'unsure', and in a test 'open' for one left open) goes straight under the answer, in the place of what the
      // last check said. Anything else goes under the comments that are there, so none takes another away: a 'hint' (a
      // bulb), a 'note' (no mark), and what is given after a miss: the 'answer' (a ✓) or the worked 'solution' (a bulb).
      tell(kindOf, head, ...rest) {
        const kind = { answer: 'right', solution: 'hint' }[kindOf] ?? kindOf;
        // A hint is for the next try: once the answer is there, right or shown, there is none.
        if (['right', 'answer', 'solution'].includes(kindOf)) for (const hint of c.hints()) hint.remove();
        const mark = kind === 'hint' ? icon('hint') : kind === 'note' ? null : disc(kind);
        const comment = el('div', { className: `comment ${kind}` }, el('p', { className: 'band-h' }, mark, head), ...rest.filter((r) => r !== null && r !== undefined && r !== '').map((r) => (typeof r === 'string' ? el('p', {}, rich(r)) : r)));
        if (!['right', 'wrong', 'unsure', 'open'].includes(kindOf)) band.append(comment);
        else {
          if (verdict) verdict.replaceWith(comment);
          else band.prepend(comment);
          verdict = comment;
        }
        band.hidden = false;
        step.read = false; // there is more to read now
        if (c.leaving) return;
        if (!onShow(step)) return void (c.unsaid = comment); // it is said once the student is back there
        say(wordsShown(comment));
        // It comes into view, with the main button after it where both fit, once what told it is done with the card: the
        // answer locked, and the foot with its next buttons.
        const { beside } = c;
        queueMicrotask(() => inView(() => (beside ? showInTurn(c.acts, comment, beside) : showWithActs(comment))));
      },
      // What a comment says in a sentence or two, after its label (lead), if any. back: the review asks it again, and the
      // last sentence says so. write: how its words are set. Null with neither.
      reason(text, { lead = '', back = false, write = lead ? own : rich } = {}) {
        if (!text && !back) return null;
        return el('p', {}, text && lead && el('b', {}, `${lead} `), text && write(back ? ended(text) : text), text && back && ' ', back && el('bdi', { className: 'later' }, `This ${ITEM[step.block.type]} comes back at the end.`));
      },
      // The last line of a comment, once there is nothing more to answer: what folds away (why each wrong answer is
      // wrong, the worked solution) and the sources, side by side. Null with neither.
      more(folds, sources) {
        const parts = [...folds, sources && cites(sources)].filter(Boolean);
        return parts.length ? el('div', { className: 'comment-more' }, ...parts) : null;
      },
      // While the student goes on to another step, what a comment says is neither read out nor brought into view.
      leaving: false,
      unsaid: null, // the last comment that came while the student was elsewhere
      beside: null, // what a comment is about, while that has to stay in view with it, before the comment itself where both don't fit
      hints: () => [...band.querySelectorAll(':scope > .hint')],
      // Takes the comments away, all of them, or all but a hint (keepHint): what a check said goes with the answer it
      // was about, and the hint is for the next try.
      clear({ keepHint = false } = {}) {
        band.replaceChildren(...(keepHint ? c.hints() : []));
        band.hidden = !band.childElementCount;
        verdict = null;
      },
      // The line over the heading; with nothing to say it is not there.
      eyebrow(...words) {
        over.replaceChildren(...words);
        over.hidden = !words.length;
      },
      // What this step's line says: { text, state: 'ok' | 'miss' | 'unsure' | 'todo' } (see lineOf).
      outcome: null,
      setOutcome(text, state = 'ok') {
        c.outcome = () => ({ text, state });
        progress();
      },
      redraw: null, // redraws what the block shows of its results (a quiz's marks) when any result changes
      // Stops what the block has going (a run that plays) when its step is left, or while a panel has its place: covered, and
      // the student will be back on it as it was.
      leave: null,
      repaint: null, // draws again what goes by the page's look, its text size and its font (a picture in 3D)
      back: null, // what Esc does in the card: back from a part of a picture to the whole. True when there was something to do
      // What Ask offers, when the block knows what the student is on better than its kind does: a function that gives
      // { about, list, sealed } (see asks.js; a part left out is the kind's own), or null.
      asks: null,
      turnBack: null, // brings one of its questions up again, as it stands answered (questionsBlock)
      seat: null, // puts right a part that goes by where the page is shown (the steps' 3D model, how tall a picture in 3D is) or by touch (lines of code)
      next: () => advance(step),
    };
    // A press while the primary is off says why and goes to the field that puts it right, or to the first item to move.
    const whyOff = () => {
      say(off);
      const open = [...step.cell.querySelectorAll(':is(input, textarea, select, .moves > button):not([readonly], :disabled)')];
      (offField ?? open.find((field) => !field.value) ?? open[0])?.focus();
    };
    go.addEventListener('click', (e) => {
      if (go.hasAttribute('aria-busy') || !counts(e, often)) return; // one that did nothing is not the first of two
      if (off) return whyOff();
      if (onGo === NEXT) advance(step);
      else onGo?.();
    });
    asks.addEventListener('keydown', (e) => askKeys(e, asks, [...asks.querySelectorAll('.btn-row')])); // the list's own keys
    return c;
  }

  // What a step's row says of how it went, and its mark. A step with questions, problems or a code exercise takes its
  // mark from what became of them (itemState), and its line adds how the review went; any other step shows its own
  // outcome. A step the student has not had in front of them yet is not started, even where the whole lesson has every
  // card drawn.
  function lineOf(step) {
    if (!step.built || !step.seen) return { text: 'not started', state: 'todo' };
    const own = step.c?.outcome?.() ?? { text: '', state: 'ok' };
    const keys = step.kind === 'block' ? itemKeys(step.block) : [];
    if (!keys.length) return own;
    return { text: [own.text, reviewNote(keys)].filter(Boolean).join(' · '), state: blockState(keys) };
  }
  // How the review went for these: still to come, right there (on a new case or the same question), explained there, or
  // still to put right (missed there again, or skipped there).
  function reviewNote(keys) {
    const said = (key) => reviewed.get(key)?.right;
    const count = (n, words) => (n ? `${n} ${words}` : '');
    return [
      count(keys.filter(comingBack).length, 'back in Review'),
      count(keys.filter((key) => said(key) === true).length, 'right in review'),
      count(keys.filter((key) => said(key) === null).length, 'explained in review'),
      count(keys.filter((key) => owed(key) && !comingBack(key)).length, 'still to put right'),
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const setState = (step) => (step.state = lineOf(step).state);
  // A step's mark, and what it says; one not tried has none.
  const RESULT = { ok: ['right', 'Done'], miss: ['wrong', 'Not quite'], unsure: ['unsure', 'Not sure'], todo: [null, 'Not tried'] };
  // How each of several went, in a row of 16px marks: a disc, a small ring for one not tried, and the one in play (now)
  // with its number.
  const track = (states, now) =>
    el('span', { className: 'marks', ariaHidden: 'true' }, ...states.map((state, i) => (i === now ? el('span', { className: 'disc now track' }, String(i + 1)) : RESULT[state][0] ? disc(RESULT[state][0], 'track') : el('span', { className: 'slot' }))));
  // The name a block's step takes its elements' ids from (step-<name>, cell-<name>, <name>-title and the rest): the
  // block's id, unless the page uses that name for a part of its own: the opening card and the recap (goal, recap),
  // Contents (step-map) and a review card (<block>-<n>-review). A block called one of those is named with a dot in
  // front, which no block id has, so the two never share an id. The block keeps its id everywhere else: in the model's
  // context, its photos and what points at it.
  const OWN = /^(?:goal|recap|map)$|-\d+-review$/;
  const named = (id) => (OWN.test(id) ? `.${id}` : id);
  // title: the step's name in the outline and the lists. heading: what its card says at the top, where that is something
  // else (the goal, or the step a review card comes from), and label, the step's number before it.
  function makeStep({ kind, id, title, heading = title, label = '', acts = false }) {
    // seen: the student has had the step in front of them (see lineOf).
    const step = { kind, id, title, heading, label, acts, built: false, seen: false };
    step.cell = el('div', { className: 'cell', id: `cell-${id}` });
    step.row = el('article', { className: 'step', id: `step-${id}` }, step.cell);
    step.row.dataset.state = 'future';
    step.row.setAttribute('aria-labelledby', `${id}-over ${id}-title`);
    step.c = makeCell(step);
    watch.observe(step.row); // how much of it the screen shows, for the whole lesson in the chat (reading)
    return step;
  }

  // ---- Blocks ------------------------------------------------------------------------------------------------------
  // Each takes the block and its cell, fills the body and, if it needs more than Continue, works the primary.

  // A note's photo, under "<id>:0" (photoRefs in src/media/commons.js). A lesson taught before that kept it under the
  // note's id, unless the note was called "lesson", the goal's own key.
  const notePhoto = (b) => media[`${b.id}:0`] ?? (b.id === 'lesson' ? null : media[b.id]);
  function noteBlock(b, c) {
    const p = photo(notePhoto(b));
    p?.classList.add('figure');
    if (p) c.body.append(p);
    String(b.text)
      .split(/\n{2,}/)
      .forEach((para) => c.body.append(el('p', {}, rich(para))));
  }

  // The drawing, and what to notice in it: under it, or beside it (.beside) where the card has the width and the drawing is
  // not a wide one, so that both are in view.
  function diagramBlock(b, c) {
    c.body.append(el('figure', { className: b.text && shapeOf(b) < 1.6 ? 'figure beside' : 'figure' }, draw(b.id).svg, b.text ? el('figcaption', {}, rich(b.text)) : null));
  }

  // How to do it, one step at a time: the cell's primary walks the steps (Next, then Continue on the last) and Previous
  // goes back, so every step's photo, tip, common mistake and why are on the way through. Tapping a step goes straight
  // to it. The step in play lights its parts. When the steps name moments of a rig, the 3D model takes the flat
  // diagram's place (the diagram has a card of its own), with a key that names its parts, and each step plays its moment
  // there, from the step before. A program they go through (code) stands in a drawing's place, too, with the lines of the step in
  // play lit. On a phone the model stays in view under the head while the list and Next scroll,
  // and each step is brought into view under it. In the chat it goes with the step in play instead, and so do the card's
  // buttons, in a list with pictures (seat). With tries, the walk ends with Try it.
  function stepsBlock(b, c) {
    const n = b.items.length;
    const rigId = b.items.find((s) => s.rig !== undefined)?.rig;
    const model = rigId === undefined ? null : rigHere(lesson.blocks.find((x) => x.type === 'rig' && x.id === rigId), b.diagram);
    const fig = !model && b.diagram ? draw(b.diagram) : null;
    // The program they go through, in a drawing's place: the lesson's own, to read. What a guess at it waits for, its notes and
    // what it prints, does not show here.
    const goneThrough = !model && !fig && b.code ? lesson.blocks.find((x) => x.type === 'code' && x.id === b.code)?.code : null;
    const program = goneThrough ? codeToFollow(goneThrough) : null;
    // A step's parts that the model doesn't have (the diagram's pivot, say) are named under its key, so they still show.
    const rigParts = new Set(model ? lesson.blocks.find((x) => x.type === 'rig' && x.id === rigId).parts.map((p) => p.id) : []);
    const nameOf = (id) => {
      const text = diagrams.get(b.diagram)?.labels?.find((l) => l.on === id)?.text;
      return text ? text.replace(/\s*\([^)]*\)\s*$/, '') || text : id.replace(/[-_]+/g, ' ');
    };
    const alsoOf = (ids) => {
      const rest = ids.filter((id) => !rigParts.has(id)).map(nameOf);
      return rest.length ? `Also ${rest.join(', ')}` : '';
    };
    // Its place is kept from step to step, as wide as the longest of them, so that nothing under the key moves.
    const longest = b.items.map((s) => alsoOf(s.highlight ?? [])).reduce((a, x) => (x.length > a.length ? x : a), '');
    const also = model && longest ? el('li', { className: 'rig-also' }) : null;
    if (also) model.view.find((n) => n.classList?.contains('rig-key')).append(also);
    const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let shown = 0;
    const seen = new Set();
    const items = b.items.map((s, i) => {
      const extra = el(
        'div',
        { className: 'step-extra', hidden: true },
        s.tip && el('p', {}, el('b', {}, 'Tip. '), own(s.tip)),
        s.mistake && el('p', {}, el('b', {}, 'Common mistake. '), own(s.mistake)),
        s.why && el('p', {}, el('b', {}, 'Why? '), own(s.why)),
        photo(media[`${b.id}:${i}`]),
      );
      const open = el('button', { type: 'button', className: 'btn-row' }, el('span', {}, rich(s.text)));
      open.addEventListener('click', () => show(i, { beside: [open] }));
      return { li: el('li', {}, open, extra.childElementCount ? extra : null), open, extra };
    });
    const prev = btn('Previous');
    prev.dataset.turns = '';
    const count = el('span', { className: 'count' });
    prev.addEventListener('click', () => {
      show(shown - 1);
      // The keyboard stays on Previous, so Enter goes back again, or goes on to Next on the first step, where Previous
      // goes. show has brought the step into view, with their row where both fit.
      (prev.isConnected ? prev : c.step.cell.querySelector('[data-primary]')).focus({ preventScroll: true });
    });
    function show(i, { quiet = false, beside = [figure, c.acts] } = {}) {
      shown = i;
      seen.add(i);
      turned(c);
      trial?.close();
      mark(i);
      seat();
      const s = b.items[i];
      light(s.highlight ?? [], s.lines);
      if (model && s.rig === rigId && typeof s.t === 'number') {
        const before = b.items.slice(0, i).findLast((x) => x.rig === rigId && typeof x.t === 'number');
        model.go(before?.t ?? s.t, s.t, { animate: !quiet && !still() });
      }
      count.textContent = `${i + 1} of ${n}`;
      c.free = true;
      c.secondary(i > 0 ? prev : null, count);
      if (i < n - 1) c.primary('Next', () => show(i + 1));
      else if (trial) c.primary('Try it', trial.open);
      else c.primary('Continue');
      c.setOutcome(...outcome());
      if (!quiet) {
        say(`${i + 1} of ${n}. ${b.items[i].text}`);
        tell({ block: b.id, type: 'steps', step: i + 1, of: n, text: b.items[i].text });
        inView(() => bring(beside));
      }
    }
    // The parts a step is about, lit on the model or the diagram, or the lines of the program; none lights none.
    function light(ids, lines = []) {
      program?.light(lines);
      model?.highlight(ids);
      if (also) {
        also.textContent = alsoOf(ids) || longest;
        also.classList.toggle('sizer', !alsoOf(ids));
      }
      fig?.highlight(ids);
      fig?.svg.classList.toggle('dim', ids.length > 0);
    }
    // On a phone the model sticks under the head (CSS), and so does a drawing over the list that leaves the step enough room
    // (keepsInView): the list and Next scroll under it. The step in play, or the Try it box (first), is brought into view below
    // it, with Next where both fit; where they don't, the step comes first.
    const stuck = () => Boolean(figure) && !(model ? ROOMY : BESIDE).matches && getComputedStyle(stickyOf(figure)).position === 'sticky';
    function reveal(first) {
      const top = stickyOf(figure).getBoundingClientRect().bottom;
      const foot = viewHeight() - 8;
      const step = first.getBoundingClientRect();
      const go = (footSticks() ? null : c.step.cell.querySelector('[data-primary]'))?.getBoundingClientRect() ?? step;
      const least = go.bottom - foot; // down at least this far, to see Next
      const most = step.top - top; // and at most this far, to keep the step's first line
      const by = least <= most ? Math.min(Math.max(0, least), most) : most;
      if (Math.abs(by) >= 1) scrollBy(0, by);
    }
    // Inline on a phone the chat scrolls the frame, so nothing sticks there, and a list with pictures is taller than the
    // screen: what goes with the step in play stands by it instead. Under what the step says and shows are the card's
    // buttons, else at the card's foot, as for Try it. Just above it is the model or the drawing, or above Try it while that is
    // open; else it is at the top of the card. The model's own buttons come after it, in its figure where that stands beside the list,
    // so the two stay in view as one. The frame's width and its mode can change while the card is open: they go where they
    // belong then too (c.seat).
    const pictured = Boolean(model ?? fig ?? program) || items.some(({ extra }) => extra.querySelector('.photo'));
    const travels = () => pictured && !ROOMY.matches && inlineInChat();
    const tryBox = () => (trial && !trial.node.hidden ? trial.node : null);
    function seat() {
      const { li, extra } = items[shown];
      const row = travels() && !extra.hidden ? li : c.step.cell;
      if (c.acts.parentElement !== row) keepKeys(() => row.append(c.acts));
      if (!figure) return;
      const spot = travels() ? tryBox() ?? items[shown].open : null;
      const beside = [figure, model?.controls].filter(Boolean);
      if (spot) {
        if (spot.previousElementSibling !== beside.at(-1)) keepKeys(() => spot.before(...beside));
        return;
      }
      const went = figure.parentElement !== body;
      if (!went && (!model || (model.controls.parentElement === figure) === ROOMY.matches)) return;
      keepKeys(() => {
        if (went) body.prepend(figure);
        if (model && ROOMY.matches) figure.append(model.controls);
        else if (model) figure.after(model.controls);
      });
      // It has left the step in play for the top of the card, where it sticks: the step comes into view under it.
      if (went && steps[at] === c.step && paced && stuck() && (shown > 0 || tryBox())) inView(bring, { moved: true });
    }
    c.seat = seat;
    // What the student is on, in view with the model or the drawing and with what they press next: the step in play, or Try it
    // while it is open. Where they don't all fit, the step's words come first, with the picture where that is by them, and the
    // count's field, which has the keyboard. With the count in, it is what the page says of it, and where it went wrong. A step pressed in the list
    // stays where it is, with what it opened; one gone over again comes with the picture of it too (beside).
    function bring(beside = [figure, c.acts]) {
      const box = tryBox();
      const { li, open } = items[shown];
      if (box && !c.band.hidden) showWithActs(c.band);
      else if (travels()) toScreen(c.acts, ...(box ? [box, figure, box.querySelector('input')] : [li, open, figure]));
      else if (box) {
        if (stuck()) reveal(box);
        else showWithActs(box);
        showPart(box.querySelector('input'));
      } else if (stuck()) reveal(li);
      else showInTurn(...beside, li, open);
    }
    // The step in play opens; k = -1 closes them all.
    function mark(k) {
      items.forEach((it, j) => {
        if (j === k) it.open.setAttribute('aria-current', 'step');
        else it.open.removeAttribute('aria-current');
        it.extra.hidden = j !== k;
      });
    }
    const seenText = () => (seen.size === n ? `all ${n} seen` : `${seen.size} of ${n} seen`);
    // Seen once every part was in play; till then it has no mark, and its line counts them.
    const outcome = () => trial?.outcome() ?? [seenText(), seen.size === n ? 'ok' : 'todo'];

    // Try it, after the last step: the student does the whole thing a number of times and says how many worked, against
    // a target. Below it, they pick the step where it went wrong and go over it again; then they can count again.
    function tryIt() {
      const { count: times, target, what } = b.tries;
      const rounds = []; // how many worked, each time they counted
      let skipped = false;
      c.step.tries = { count: times, target, rounds }; // for the recap and the tutor
      const id = `${b.id}-tries`;
      const field = asTyped(el('input', { type: 'text', className: 'answer', id, inputMode: 'numeric', autocomplete: 'off' }));
      field.setAttribute('aria-describedby', `${id}-how`);
      const box = el(
        'section',
        { className: 'try-it', hidden: true, ariaLabel: 'Try it' },
        el('h3', {}, 'Try it'),
        el('div', { id: `${id}-how` }, el('p', {}, `Do it ${times} times, start to finish${what ? '.' : ', and count the ones that worked.'}`), what ? el('p', {}, 'It worked if ', own(ended(within(what)))) : null, el('p', {}, `Your target is ${target} of ${times}.`)),
        el('label', { className: 'field-label', htmlFor: id }, 'How many worked?'),
        el('div', { className: 'answer-row' }, field, el('span', { className: 'unit' }, `of ${times}`)),
      );
      const gate = () => {
        const v = field.value.trim();
        c.gate(!v ? 'Type how many first' : /^\d+$/.test(v) && Number(v) <= times ? '' : `Type a number from 0 to ${times}`, field);
      };
      field.addEventListener('input', () => {
        if (field.readOnly) return;
        gate();
        // The box may have opened with Check past the foot of the view: with a count to check, it comes into view.
        if (field.value.trim()) inView(() => showWithActs(field));
      });
      const again = btn('Count again');
      const skip = btn('Skip');
      function open() {
        mark(-1);
        light([]);
        box.hidden = false;
        seat();
        field.readOnly = false;
        field.value = '';
        c.free = false;
        c.clear();
        c.secondary(skip);
        c.primary('Check', check);
        gate();
        // The whole move once more, start to finish, before doing it.
        model?.go(0, model.duration, { animate: !still() });
        field.focus({ preventScroll: true });
        inView(bring);
      }
      function check() {
        const worked = Number(field.value.trim());
        rounds.push(worked);
        field.readOnly = true;
        if (worked >= target) c.tell('right', `${worked} of ${times} worked`, `That meets your target of ${target}.`);
        else {
          // Where it went wrong: a button per step, in the step's words, which opens that step again. The buttons go
          // with the band, so the keyboard goes on from the step picked, in the list, which show brings into view.
          const where = el('div', { className: 'went-wrong' }, ...b.items.map((s, i) => {
            const pick = el('button', { type: 'button', className: 'btn-row' }, el('span', { className: 'n' }, String(i + 1)), ' ', el('span', {}, rich(s.text)));
            pick.addEventListener('click', () => {
              tell({ block: b.id, type: 'tries', worked, of: times, target, wentWrong: i + 1, text: s.text });
              show(i, { beside: [c.acts, figure] });
              items[i].open.focus({ preventScroll: true });
            });
            return pick;
          }));
          c.tell('unsure', `${worked} of ${times} worked`, `Not yet at your target of ${target}. Where did it go wrong?`, where);
        }
        c.secondary(again);
        c.primary('Continue');
        c.setOutcome(...outcome());
        tell({ block: b.id, type: 'tries', worked, of: times, target, counts: [...rounds] });
      }
      again.addEventListener('click', open);
      skip.addEventListener('click', () => {
        skipped = !rounds.length;
        close();
        c.secondary();
        c.primary('Continue');
        c.setOutcome(...outcome());
        tell({ block: b.id, type: 'tries', skipped: true });
        // Skip goes with Try it: the keyboard goes back to the last step, and on to the next card when the lesson moves on.
        items[n - 1].open.focus();
        c.next();
      });
      function close() {
        if (box.hidden) return;
        box.hidden = true;
        c.clear();
      }
      const counted = () => (rounds.length ? [`${rounds.join(' → ')} of ${times} worked · target ${target}`, rounds.at(-1) >= target ? 'ok' : 'unsure'] : skipped ? [`${seenText()} · Try it skipped`, 'unsure'] : null);
      return { node: box, open, close, outcome: counted };
    }
    const trial = b.tries ? tryIt() : null;

    const list = el('ol', { className: 'step-list' }, ...items.map((it) => it.li));
    const figure = model ? el('figure', { className: 'steps-figure steps-rig' }, ...model.view) : program ? el('figure', { className: 'steps-figure' }, program.node, program.more) : fig && el('figure', { className: 'steps-figure' }, fig.svg, textUnder(b.diagram));
    const body = el('div', { className: 'steps-body' }, figure, model?.controls, el('div', { className: 'steps-walk' }, list, trial?.node));
    c.body.append(body);
    if (figure) keepsInView(figure, body);
    // Ask is about the step in play, or Try it while that is open, with the last count once there is one.
    c.asks = () => {
      const { count: times, target } = b.tries ?? {};
      const worked = c.step.tries?.rounds.at(-1);
      const counted = worked === undefined ? '' : `I did it ${times} times and ${worked} worked. My target is ${target}.`;
      if (!trial || trial.node.hidden) return { about: sentences(counted, `I’m at part ${shown + 1} of ${n} there, ${closed(quoted(b.items[shown].text))}`), list: !trial ? STEP_ASKS.steps : worked < target ? TRIES_ASKS.short : TRIES_ASKS.steps };
      return { about: counted || `I’m about to do it ${times} times. My target is ${target}.`, list: !counted ? TRIES_ASKS.open : worked < target ? TRIES_ASKS.short : TRIES_ASKS.met };
    };
    if (model) c.leave = model.stop;
    show(0, { quiet: true });
  }
  // What Try it found: for the recap, each steps block's last count against its target; for the tutor, every count.
  const tried = () => ofLesson().filter((s) => s.tries?.rounds.length);
  const triesTally = () => tried().map(({ tries: { rounds, count, target } }) => el('span', { className: 'got' }, disc(rounds.at(-1) >= target ? 'right' : 'unsure', 'track'), el('b', {}, `${rounds.at(-1)}/${count}`), ` worked, target ${target} `));
  const triesSaid = () => (tried().length ? { tries: tried().map((s) => `"${s.block.id}": ${s.tries.rounds.join(', then ')} of ${s.tries.count} worked (target ${s.tries.target})`) } : {});
  // A steps card's rig, drawn small; null where it can't be drawn, and then the card keeps its flat diagram. The steps
  // are the lesson: a 3D model that fails here costs only the model.
  function rigHere(rb, diagramId) {
    if (!rb) return null;
    try {
      const r = rigBlock(rb, ctx(), { compact: true, names: partNames(rb, diagramId), said: saidOf() });
      return r.drawn ? r : null;
    } catch (err) {
      console.error(err);
      return null;
    }
  }
  // The lesson's own words, for a model whose parts they tell apart ("gear a", "gear b").
  const saidOf = () => JSON.stringify(lesson.blocks).replaceAll('\\n', ' ');
  // What a rig's parts are called, in its picture and its key: the label on the shape of the same id in a diagram, the
  // steps' own diagram, without an aside in brackets ("safe handle (on the back of the blade)" is the safe handle).
  function partNames(rb, diagramId) {
    // A model on a card of its own takes the names from the steps that play it.
    const own = diagramId ?? lesson.blocks.find((x) => x.type === 'steps' && x.diagram && x.items.some((s) => s.rig === rb.id))?.diagram;
    const labels = diagrams.get(own)?.labels ?? [];
    const names = {};
    for (const p of rb.parts) {
      const text = labels.find((l) => l.on === p.id)?.text;
      if (text) names[p.id] = text.replace(/\s*\([^)]*\)\s*$/, '') || text;
    }
    return names;
  }

  // The 3D model or the drawing of a list that lights its parts: where it sticks over the list, what scrolls into view under it
  // stops at its height (--rig-h). A model is low enough for that. A drawing sticks where it leaves the words of a step room under
  // it, clear of what covers the view: over the list without its text (.pinned), and beside it with that (.alongside).
  const stickyOf = (figure) => (figure.matches('.steps-rig') ? figure : figure.firstElementChild);
  function keepsInView(figure, body) {
    const part = stickyOf(figure);
    const fits = () => {
      body.style.setProperty('--rig-h', `${part.offsetHeight}px`);
      if (part === figure) return;
      // The room under a drawing that sticks is its own (CSS), and it has none before: its height is measured without that.
      const high = part.offsetHeight - parseFloat(getComputedStyle(part).paddingBottom);
      const room = viewHeight() - topClear() - high >= WORDS_UNDER;
      figure.classList.toggle('pinned', room && !BESIDE.matches);
      figure.classList.toggle('alongside', room && BESIDE.matches);
    };
    new ResizeObserver(fits).observe(part);
    addEventListener('resize', fits);
  }
  const WORDS_UNDER = 180; // px

  // Stages in order, a row each. A stage pressed lights its parts in the drawing, which stands with the list as it does
  // on a card of steps.
  function cycleBlock(b, c) {
    const withDiagram = b.stages.find((s) => s.diagram)?.diagram;
    const fig = withDiagram ? draw(withDiagram) : null;
    const lights = (s) => Boolean(fig && s.diagram === withDiagram && s.highlight?.length);
    let picked = -1; // the stage last pressed: what Ask is about
    c.asks = () => (picked < 0 ? null : { about: `I’m looking at stage ${picked + 1}, ${quoted(b.stages[picked].name)}.` });
    const cards = b.stages.map((s, i) => {
      const card = el('button', { type: 'button', className: 'btn-row stage-card' }, el('span', { className: `n${lights(s) ? ' key' : ''}` }, String(i + 1)), ' ', el('span', {}, el('b', { className: 'name' }, rich(s.name)), ' ', el('span', { className: 'text' }, rich(s.text))));
      card.setAttribute('aria-pressed', 'false');
      card.addEventListener('click', () => {
        picked = i;
        cards.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
        fig?.highlight(lights(s) ? s.highlight : []);
        fig?.svg.classList.toggle('dim', lights(s));
        tell({ block: b.id, type: 'cycle', stage: i + 1, name: s.name });
      });
      return card;
    });
    const list = el('ol', { className: 'stages' }, ...cards.map((card) => el('li', {}, card)));
    const again = b.loop ? el('p', { className: 'loop-note' }, icon('redo'), `After ${b.stages.length}, it starts again at 1.`) : null;
    const figure = fig && el('figure', { className: 'steps-figure' }, fig.svg, textUnder(withDiagram));
    const body = el('div', { className: 'steps-body' }, figure, el('div', { className: 'steps-walk' }, list, again));
    c.body.append(body);
    if (figure) keepsInView(figure, body);
  }

  // A table in a box of its own. One wider than the card scrolls there, under its first column, which is held (CSS:
  // .wide), and fades at the edge while more is out of sight (.more). A line over it says so. The brackets of a formula stay
  // whole where the table fits so, or scrolls anyway (.whole).
  function tableBox(table) {
    const box = el('div', { className: 'table-scroll' }, table);
    const goesOn = el('p', { className: 'small-note table-more', hidden: true }, 'Scroll the table sideways to see the rest.');
    const more = () => box.classList.toggle('more', box.scrollWidth - box.clientWidth - box.scrollLeft > 1);
    const fit = () => {
      const { scrollLeft } = box; // its narrowest form has less to scroll, or nothing, and would not leave it there
      const over = () => box.scrollWidth > box.clientWidth;
      box.classList.remove('wide'); // whether it fits is for its narrowest form
      box.classList.add('whole');
      if (over()) box.classList.remove('whole');
      const wide = over();
      if (wide) box.classList.add('wide', 'whole');
      box.scrollLeft = scrollLeft;
      goesOn.hidden = !wide;
      more();
    };
    box.addEventListener('scroll', more, { passive: true });
    const sizes = new ResizeObserver(fit);
    sizes.observe(box);
    sizes.observe(table);
    const both = document.createDocumentFragment();
    both.append(goesOn, box);
    return both;
  }

  // A column with no more than a word or two in a cell ("Up", "Down") is no wider than those, and the others have the room
  // (CSS: .short).
  const SHORT = 12; // characters
  function compareBlock(b, c) {
    const isShort = (texts) => (texts.every((text) => plain(text).length <= SHORT) ? 'short' : '');
    const names = isShort(b.rows.map((r) => r.aspect));
    const short = b.columns.map((_, k) => isShort(b.rows.map((r) => r.cells[k])));
    const table = el(
      'table',
      { className: `compare${b.columns.length > 2 ? ' many' : ''}` },
      el('thead', {}, el('tr', {}, el('td'), ...b.columns.map((col, k) => el('th', { scope: 'col', className: short[k] }, rich(col))))),
      el('tbody', {}, ...b.rows.map((r) => el('tr', {}, el('th', { scope: 'row', className: names }, rich(r.aspect)), ...r.cells.map((x, k) => el('td', { className: short[k] }, rich(x)))))),
    );
    c.body.append(tableBox(table));
  }

  function flashcardsBlock(b, c) {
    let queue = b.cards.map((_, i) => i);
    let learnt = 0;
    let notYet = 0; // cards the student did not know yet
    let skipped = false;
    let allLearnt = false;
    let flipped = false;
    // Its mark: grey until a card is answered; amber when skipped, or while a card was not known yet; green once every
    // card is learnt (going through them again keeps that).
    function outcome() {
      const n = b.cards.length;
      if (allLearnt) return c.setOutcome(`all ${n} learnt`, 'ok');
      if (skipped) return c.setOutcome(learnt ? `${learnt} of ${n} learnt · skipped the rest` : 'skipped', 'unsure');
      if (learnt || notYet) return c.setOutcome(`${learnt} of ${n} learnt`, notYet ? 'unsure' : 'todo');
      c.setOutcome('not tried', 'todo');
    }
    // The card in play: its front, and under it its back once it is turned. Behind it, unseen, lies every card with its
    // back, so the box is as tall as the tallest, and the buttons stay where they are as a card is turned.
    const front = (card) => el('div', {}, eyebrow('Front'), el('p', { className: 'front' }, rich(card.front)));
    const back = (card) => el('div', {}, eyebrow('Back'), el('p', { className: 'back' }, rich(card.back)), card.diagram && el('figure', {}, draw(card.diagram, { lit: card.highlight ?? [] }).svg, textUnder(card.diagram)));
    const face = el('div', { ariaLive: 'polite' });
    const count = el('p', { className: 'small-note' });
    c.body.append(el('div', { className: 'card-face' }, face, ...b.cards.map((card) => el('div', { className: 'sizer', ariaHidden: 'true' }, front(card), back(card)))), count);
    const again = btn('Not yet');
    const skip = btn('Skip the cards');
    const restart = btn('Start over');
    function show() {
      const done = queue.length === 0;
      count.textContent = done ? '' : `${queue.length} to go · ${learnt} learnt`;
      allLearnt ||= done;
      outcome();
      if (done) {
        face.replaceChildren(el('p', { className: 'front all' }, `All ${b.cards.length} learnt.`));
        c.secondary(restart);
        c.primary('Continue');
        return;
      }
      const card = b.cards[queue[0]];
      if (flipped) {
        face.append(back(card));
        c.secondary(again);
        c.primary('Knew it', () => answer(true));
      } else {
        face.replaceChildren(front(card));
        c.secondary(skip);
        c.primary('Show the back', () => {
          flipped = true;
          show();
        });
      }
    }
    const answer = (knew) => {
      const card = queue.shift();
      if (knew) learnt++;
      else {
        notYet++;
        queue.push(card);
      }
      flipped = false;
      turned(c);
      tell({ block: b.id, type: 'flashcards', card: b.cards[card].front, knewIt: knew, left: queue.length, learnt });
      show();
    };
    again.addEventListener('click', () => answer(false));
    skip.addEventListener('click', () => {
      skipped = true;
      outcome();
      c.next();
    });
    restart.addEventListener('click', () => {
      queue = b.cards.map((_, i) => i);
      learnt = 0;
      flipped = false;
      show();
    });
    // Ask is about the card in play: a hint before it is turned, its answer after. Face down, the lesson's own
    // questions wait, as a check's do: one may say what is on the back.
    c.asks = () => {
      if (!queue.length) return { about: `I’ve learnt all ${b.cards.length} cards.`, list: CARD_ASKS.done };
      const card = b.cards[queue[0]];
      return flipped ? { about: `The card says ${closed(quoted(card.front))} Its back says ${closed(quoted(card.back))}`, list: CARD_ASKS.back } : { about: `The card says ${closed(quoted(card.front))} I haven’t turned it over yet.`, list: CARD_ASKS.front, sealed: true };
    };
    show();
  }

  // ---- Questions -------------------------------------------------------------------------------------------------
  // One question at a time. A view knows how to ask and mark its kind; ask() runs the same steps for every kind: a
  // guess before Check, "Not quite" with the reason, one more try, then the answer. Practice has a hint before the
  // worked solution, which opens once the hint was read.
  //
  // However it is given, an answer is a row, or several, in the same terms: a ring that becomes the mark once it is
  // checked, and the margin's rule in the result's colour. The comment under the rows says the word; the rows have it
  // for a screen reader alone (aside).
  const WORD = { right: 'correct', wrong: 'not quite', unsure: 'not sure' };
  const aside = (text) => el('span', { className: 'sr-only' }, `, ${text}`);
  // How an answer went (r, as it was graded), or one row of it (right): ✓ right, ✗ wrong, and ? on every row of an answer
  // that is right but not sure.
  const resultOf = (r, right = r.right) => (!right ? 'wrong' : r.right && r.sure === 'guess' ? 'unsure' : 'right');

  const optionLabel = (words, k, letter, name, mono) => {
    const radio = el('input', { type: 'radio', name, value: String(k) });
    const tag = el('span', { className: 'tag' });
    const key = el('span', { className: 'key', ariaHidden: 'true' }, letter);
    const row = el('label', { className: `opt${mono ? ' mono' : ''}` }, radio, key, el('span', {}, words), tag);
    return { row, radio, tag, key, letter, out: false, tried: false };
  };

  // A choice between options: a quiz choice or predict question, or a practice problem answered by a choice.
  // order: the order the options are shown in (indexes into q.options). keys: the letters in their rings, which pick them.
  // write, texts: how the question's words are set, and those words, where they are not just q's own (a picture's).
  function optionView(q, name, order = q.options.map((_, i) => i), { keys = LETTERS, write = rich, texts = q } = {}) {
    const mono = write === rich && looksLikeCode(q.options.map((o) => (hasBlock(o) && pieces(o).every((p) => p.code) ? '`code`' : o)));
    let lastWrong = -1;
    // Gives an option its mark in its letter's place, where the eye already is, or with none (null) its letter back. word:
    // what its row says at its end, which stays as it is where none is given.
    const setMark = (o, kind, word = null) => {
      o.row.classList.remove('right', 'wrong', 'unsure');
      if (kind) o.row.classList.add(kind);
      o.key.replaceChildren(kind ? disc(kind) : o.letter);
      if (word !== null) o.tag.replaceChildren(word);
    };
    const shown = order.map((k, pos) => ({ k, ...optionLabel(write(texts.options[k]), pos, keys[pos], name, mono) }));
    // Once checked, the options wait for Try again; one a hint ruled out stays out.
    const setLocked = (on) => shown.forEach((o) => (o.radio.disabled = on || o.out));
    const untried = () => shown.filter((o) => o.k !== q.answer && o.k !== lastWrong && !o.out && !o.tried);
    // In practice the options stay open after a miss, and each one tried keeps its ✗. While one of them is picked again it
    // looks picked, as any other does.
    const showTried = (again = null) => shown.filter((o) => o.tried).forEach((o) => setMark(o, o === again ? null : 'wrong'));
    // The options are named by their question, so tabbing into them says what they answer.
    const group = el('div', { className: 'answers opts', role: 'radiogroup' }, ...shown.map((o) => o.row));
    group.setAttribute('aria-labelledby', `${name}-q`);
    group.dataset.keys = keys;
    const v = {
      q: q.q,
      kind: q.kind === 'predict' ? 'Predict' : '',
      node: el('div', {}, write === rich ? asked(q, { id: `${name}-q` }) : el('p', { className: 'q', id: `${name}-q` }, write(texts.q)), group),
      group,
      needs: q.kind === 'predict' ? 'Make a prediction first' : 'Pick an answer first',
      ready: () => shown.some((o) => o.radio.checked),
      picked: () => shown.find((o) => o.radio.checked)?.k ?? -1,
      // For a test (examview.js), here and in the other views: the student's answer as it stands, null for none yet;
      // put(answer), which gives it back to a card drawn anew (not the label's: only a lesson has one, and its test goes with it);
      // and narrow(theirs), which leaves on the card only what still counts once it is marked: theirs and the right one, or
      // without an answer of theirs the right one alone.
      value: () => (v.ready() ? v.picked() : null),
      put: (k) => (shown.find((o) => o.k === k).radio.checked = true),
      narrow() {
        const mine = shown.find((o) => o.radio.checked);
        v.only(...(mine ? [mine.k] : []), q.answer);
        if (mine && mine.k !== q.answer) mine.tag.prepend('Yours');
      },
      grade() {
        const k = v.picked();
        return { right: k === q.answer, said: q.options[k], truth: q.options[q.answer], why: k === q.answer ? '' : q.why?.[k] ?? '', because: texts.because ?? null };
      },
      mark(r) {
        const o = shown.find((x) => x.radio.checked);
        const kind = resultOf(r);
        setMark(o, kind, aside(WORD[kind]));
        if (r.right) return;
        o.tried = true;
        lastWrong = o.k;
      },
      reveal: () => setMark(shown.find((x) => x.k === q.answer), 'right', 'Answer'),
      // Of the options, only these.
      only(...ks) {
        for (const o of shown) o.row.hidden = !ks.includes(o.k);
        group.hidden = shown.every((o) => o.row.hidden);
      },
      reset() {
        for (const o of shown) {
          setMark(o, null, o.out ? aside('ruled out') : '');
          o.radio.checked = o.tried = false;
        }
        setLocked(false);
      },
      lock() {
        setLocked(true);
        showTried();
      },
      focus: (how) => (shown.find((o) => o.radio.checked && !o.radio.disabled) ?? shown.find((o) => !o.radio.disabled)).radio.focus(how),
      // A hint after a miss: the question's own, or else one more wrong option ruled out, with why: one not tried yet, and
      // only while there is another such, so the hint never leaves just the answer.
      canHint: () => Boolean(q.hint) || untried().length > 1,
      hint() {
        if (q.hint) return q.hint;
        const [out] = untried();
        if (!out) return null;
        out.out = true;
        out.row.classList.add('out');
        out.radio.checked = false;
        out.radio.disabled = true;
        out.tag.replaceChildren(aside('ruled out'));
        return [`It isn't ${out.letter} either.`, q.why?.[out.k]].filter(Boolean).join(' ');
      },
      // After the last check: the diagram the question reveals; and, to unfold, what the lesson says of each wrong answer: why
      // it is wrong, or a question that leads on from it.
      figure() {
        if (!q.reveal || q.reveal.diagram === q.diagram) return null; // it is over the question already: pictureOf
        const fig = draw(q.reveal.diagram, { lit: q.reveal.highlight ?? [] });
        fig.svg.classList.toggle('dim', Boolean(q.reveal.highlight?.length));
        return el('figure', {}, fig.svg, textUnder(q.reveal.diagram));
      },
      fold() {
        const others = q.options.map((o, k) => [o, q.why?.[k]]).filter(([, y]) => y);
        return others.length ? el('details', {}, el('summary', {}, 'Notes on the wrong answers'), el('ul', {}, ...others.map(([o, y]) => el('li', {}, ...(hasBlock(o) ? [rich(o)] : [el('b', {}, rich(o)), el('br')]), rich(y))))) : null;
      },
      onChange: null,
    };
    group.addEventListener('change', () => {
      showTried(shown.find((o) => o.radio.checked));
      v.onChange?.();
    });
    return v;
  }

  function orderView(q, name, start) {
    const order = start.slice();
    const list = el('ol', { className: 'answers order-list' });
    let moved = false; // the student has changed the order, since it was dealt or last marked
    let locked = false;
    let marks = null; // per place: 'right' | 'wrong' | 'unsure'
    const kept = new Set(); // the places that were right at a check, or filled in: they stay, and the rest move past them
    const v = {
      narrows: true,
      q: q.q,
      kind: 'Put in order',
      node: el('div', {}, asked(q), list),
      needs: 'Change the order first',
      ready: () => moved,
      value: () => (moved ? order.slice() : null),
      put(theirs) {
        order.splice(0, order.length, ...theirs);
        moved = true;
        render();
      },
      narrow: (theirs) => (list.hidden = !theirs), // left open, the order is the page's
      grade: () => {
        const placed = order.filter((item, k) => item === k).length;
        const right = placed === order.length;
        return { right, said: order.map((k) => q.items[k]).join(' → '), truth: q.items.join(' → '), why: right ? '' : placed ? `${placed} of ${order.length} in the right place. ${placed === 1 ? 'It stays' : 'They stay'} there.` : 'None is in its place yet.', because: q.because ?? null };
      },
      mark: (r) => {
        marks = order.map((item, k) => resultOf(r, item === k));
        order.forEach((item, k) => item === k && kept.add(k));
        moved = false;
        render();
      },
      // The learner's order stays, with the misplaced ones marked; the comment gives the right order.
      reveal: () => {
        marks = order.map((item, k) => (item === k ? 'right' : 'wrong'));
        render();
      },
      reset: () => {
        marks = null;
        locked = false;
        render();
      },
      lock: () => {
        locked = true;
        render();
      },
      focus: (how) => list.querySelector('button:not(:disabled)')?.focus(how),
      // The lesson's hint, or else the first place that is not right yet, filled in. Not where only two are left: that would
      // be the answer.
      canHint: () => Boolean(q.hint) || order.length - kept.size > 2,
      fills: () => !q.hint,
      hint() {
        if (q.hint) return q.hint;
        const k = order.findIndex((_, place) => !kept.has(place));
        const from = order.indexOf(k);
        [order[k], order[from]] = [order[from], order[k]];
        kept.add(k);
        moved = true;
        render();
        v.onChange?.();
        return `“${q.items[k]}” goes in place ${k + 1}. It is there now.`;
      },
      onChange: null,
    };
    // Where an item goes from place k, one way: the next place that is not kept, or none (-1).
    const past = (k, by) => {
      let to = k + by;
      while (kept.has(to)) to += by;
      return to in order ? to : -1;
    };
    function render(focusIdx = -1, dir = '') {
      list.replaceChildren(
        ...order.map((item, k) => {
          const mark = marks?.[k] ?? (kept.has(k) ? 'right' : null);
          const mover = (way) => {
            const b = tool(`Move "${plain(q.items[item])}" ${way}`, way);
            const to = past(k, way === 'up' ? -1 : 1);
            b.disabled = locked || kept.has(k) || to < 0;
            b.addEventListener('click', () => move(k, to));
            return b;
          };
          return el('li', { className: mark ?? '' }, el('span', { className: 'key', ariaHidden: 'true' }, mark ? disc(mark) : String(k + 1)), el('span', { className: 'item' }, el('span', { className: 'sr-only' }, `${k + 1}. `), rich(q.items[item]), mark ? aside(WORD[mark]) : null), el('span', { className: 'moves' }, mover('up'), mover('down')));
        }),
      );
      if (focusIdx >= 0) {
        const btns = list.children[focusIdx]?.querySelectorAll('button');
        const target = dir === 'up' ? btns?.[0] : btns?.[1];
        (target && !target.disabled ? target : btns?.[dir === 'up' ? 1 : 0])?.focus();
      }
    }
    function move(k, to) {
      [order[k], order[to]] = [order[to], order[k]];
      moved = true;
      render(to, to < k ? 'up' : 'down');
      say(`${q.items[order[to]]} moved to place ${to + 1}.`);
      v.onChange?.();
    }
    render();
    return v;
  }

  function labelView(q, name, offerSeed) {
    const d = diagrams.get(q.diagram);
    const fig = draw(q.diagram, { numbered: q.targets });
    const texts = q.targets.map((t) => d.labels.find((l) => l.on === t).text);
    const offered = shuffle(texts, offerSeed).map((k) => texts[k]);
    // The drawing has the part in sight whose list the student comes to, at first that of the first list, and lights it while
    // that list has the keyboard. The rest stays as clear: a part is named by what is round it.
    let on = 0;
    const turnTo = (k = on, held = false) => {
      on = k;
      fig.highlight(held ? [q.targets[k]] : [], [q.targets[k]]);
    };
    turnTo();
    // A part: its number in the drawing, and the list to pick its name from. A list has room for one line of a name, so
    // all of it is in the list's tooltip, which is not read out after the name itself. Once locked, the name stands in the
    // list's place as text, whole.
    const picks = q.targets.map((t, k) => {
      const select = el('select', { ariaDescription: '' }, el('option', { value: '' }, 'Choose…'), ...offered.map((text) => el('option', { value: text }, text)));
      const named = el('span', { className: 'name', hidden: true });
      const slot = el('span', { className: 'verdict' });
      return {
        select,
        slot,
        kept: false, // named right at a check, or filled in: it stays
        given: false, // filled in by the hint, so not the student's
        row: el('label', {}, el('span', { className: 'key', ariaHidden: 'true' }, String(k + 1)), el('span', { className: 'sr-only' }, `Part ${k + 1}`), el('span', { className: 'pick' }, select, named, slot)),
        right: () => select.value === texts[k],
        fill(text) {
          this.choose(text);
          this.lock(true);
          this.given = this.kept = true;
          this.row.className = 'given';
          slot.replaceChildren(icon('hint'), aside('filled in'));
        },
        mark(kind) {
          if (this.given) return;
          this.row.className = kind;
          slot.replaceChildren(disc(kind), aside(WORD[kind]));
        },
        choose: (text) => (select.value = select.title = text),
        lock(on) {
          select.disabled = select.hidden = on;
          named.hidden = !on;
          named.textContent = select.value || 'Not named';
          named.classList.toggle('none', !select.value);
        },
      };
    });
    // A name that is in place is in no other list.
    const narrow = () =>
      picks.forEach((p) => {
        if (p.kept) return;
        const left = texts.filter((_, k) => !picks[k].kept);
        for (const option of [...p.select.options].slice(1)) {
          const at = left.indexOf(option.value);
          if (at < 0) option.remove();
          else left.splice(at, 1);
        }
        p.choose(p.select.value);
      });
    const v = {
      q: q.q,
      kind: 'Label the diagram',
      narrows: true,
      node: el('div', {}, asked(q), el('div', { className: 'answers label-picks' }, ...picks.map((p) => p.row))),
      look: { node: fig.svg, ...withText(q, fig.svg), wide: fig.wide },
      needs: 'Choose a name for every number first',
      ready: () => picks.every((p) => p.select.value),
      value: () => (v.ready() ? picks.map((p) => p.select.value) : null),
      narrow: (theirs) => picks.forEach((p) => (p.row.hidden = !theirs)),
      grade: () => {
        const own = picks.filter((p) => !p.given);
        const wrong = own.filter((p) => !p.right()).length;
        return { right: !wrong, said: picks.map((p, k) => `${k + 1} = ${p.select.value}`).join(', '), truth: texts.map((t, k) => `${k + 1} = ${t}`).join(', '), why: wrong ? `${own.length - wrong} of ${own.length} right. The wrong ${wrong === 1 ? 'one is' : 'ones are'} marked.` : '', because: q.because ?? null };
      },
      mark: (r) =>
        picks.forEach((p) => {
          p.mark(resultOf(r, p.right()));
          if (p.right()) p.kept = true;
        }),
      reveal: () =>
        picks.forEach((p, k) => {
          if (!p.right()) p.slot.append(el('span', { className: 'tag' }, `Should be ${texts[k]}`));
        }),
      // The names that were right stay, with their mark: only the others are to choose again.
      reset: () => {
        picks.forEach((p) => {
          if (p.kept) return;
          p.row.className = '';
          p.slot.replaceChildren();
          p.choose('');
          p.lock(false);
        });
        narrow();
      },
      lock() {
        picks.forEach((p) => p.lock(true));
        turnTo();
      },
      focus: (how) => picks.find((p) => !p.select.disabled)?.select.focus(how),
      // The lesson's hint, or else the first number not right yet, named. Not where only two are left: that would be the
      // answer.
      canHint: () => Boolean(q.hint) || picks.filter((p) => !p.kept).length > 2,
      fills: () => !q.hint,
      hint() {
        if (q.hint) return q.hint;
        const k = picks.findIndex((p) => !p.kept);
        picks[k].fill(texts[k]);
        narrow();
        v.onChange?.();
        return `Number ${k + 1} is “${texts[k]}”. It is filled in now.`;
      },
      onChange: null,
    };
    picks.forEach((p, k) => {
      p.select.addEventListener('change', () => {
        p.choose(p.select.value);
        // The list a phone opens covers the drawing, so once a name is picked there the next part to name is in sight.
        const next = picks.findIndex((other) => !other.select.value);
        if (document.documentElement.dataset.touch === 'on' && next >= 0) turnTo(next);
        v.onChange?.();
      });
      p.select.addEventListener('focus', () => turnTo(k, true));
      p.select.addEventListener('blur', () => turnTo(on));
      p.row.addEventListener('click', () => turnTo(k, document.activeElement === p.select)); // once checked there is no list, only the row
    });
    return v;
  }

  // A practice problem answered by a number or words (a choice uses optionView), read as a phone types it (answers.js).
  // A number box has a keyboard with a minus key, which an iPhone's digits pad lacks: the same one for every number, so
  // it says nothing of the answer's sign.
  function typedView(q) {
    const field = asTyped(el('input', { type: 'text', className: 'answer', autocomplete: 'off', inputMode: 'text', id: `answer-${Math.random().toString(36).slice(2, 8)}` }));
    const number = q.kind === 'number';
    const answer = number ? `${shownNumber(q.answer)}${q.unit ? ` ${q.unit}` : ''}` : q.accept[0];
    const typed = typedRow(field, disc, number && q.unit ? rich(q.unit) : '');
    const read = (typed) => readNumber(typed, { unit: q.unit, question: q.q });
    const words = { ...q, topic: lesson.topic, onWords };
    const v = {
      q: q.q,
      kind: '',
      node: el('div', {}, asked(q), el('label', { className: 'field-label', htmlFor: field.id }, 'Your answer'), typed.row),
      // A number box that holds more or other than one number asks again: that is no try.
      get needs() {
        if (!field.value.trim()) return 'Type an answer first';
        if (/^\s*-?\d+ ?\/ ?\d+\s*$/.test(field.value) && !Number.isInteger(field.value.split('/').reduce((a, b) => a / b))) return 'Type it as a decimal';
        if (hasOtherUnit(field.value, { unit: q.unit, question: q.q })) return `Type just the number, in ${q.unit ? plain(q.unit) : 'the unit asked for'}`;
        // What stands before one number can go; what comes after it ("5k", "3 halves") may be a part of it.
        return holdsOne(field.value) && /[\d.,\s]$/.test(field.value) ? 'Type just the number' : 'Type one number, like 2.5';
      },
      ready: () => (number ? !Number.isNaN(read(field.value)) : Boolean(field.value.trim())),
      // What the box asks for while it holds something it can't take. Left empty it asks for nothing.
      unread: () => (field.value.trim() && !v.ready() ? v.needs : ''),
      value: () => (v.ready() ? field.value.trim() : null),
      put: (text) => (field.value = text),
      narrow: (theirs) => [...v.node.children].slice(1).forEach((part) => (part.hidden = !theirs)), // no empty box
      grade() {
        const said = field.value.trim();
        const given = number ? read(said) : null;
        const ways = number ? [] : [...new Set([said, countOnly(said, q.q)])];
        const asIs = number ? isRightNumber(said, given, q) : ways.some((way) => isAccepted(way, words));
        // A share typed in its other form is right too, and the page says how it read it (note).
        const note = number && !asIs ? otherForm(said, given, q) : '';
        const right = asIs || note !== '';
        // A likely wrong answer of the lesson's is known by the rule the server tells right and wrong ones apart by (lesson/check.js).
        const mistake = right ? undefined : number ? q.wrong?.find((w) => isNear(given, w.answer, q.tolerance)) : ways.map((way) => mistakeOf(way, words)).find(Boolean);
        const why = mistake?.why ?? (right || number ? '' : ways.map((way) => reasonFor(way, words)).find(Boolean) ?? '');
        // An answer just outside of what still counts, for no reason the lesson knows: with the answer goes how near is near enough.
        const justOff = number && q.tolerance > 0 && !right && !why && isNear(given, q.answer, 2 * q.tolerance);
        // near: marked wrong, but it may mean the same, so in a test the student may count it as right (examview.js). Not a
        // mistake the question names (a slip of spelling is none), and of a number only the same one written another way, or the more exact one.
        const near = !right && !mistake && (!number || readsAnother(said, given, q));
        // And where the right one stands in it, with words the page can't judge, a test asks the student (may).
        const holding = right || number ? '' : holdsRight(said, q);
        return { right, said, truth: answer, why, note, counts: justOff ? `Anything from ${countsFrom(q.answer, q.tolerance)} counts.` : '', near, may: !mistake && holding === 'maybe' };
      },
      says: (line) => saysAnswer(line, number ? q.answer : answer, q.unit),
      mark: typed.mark,
      reveal: () => {},
      reset: typed.reset,
      lock: () => (field.readOnly = true),
      focus: (how) => field.focus(how),
      onChange: null,
    };
    typed.row.after(holds(field, HOLDS.answer)); // under the answer and its unit
    field.addEventListener('input', () => v.onChange?.());
    return v;
  }

  // Runs one question in a cell. hooks: first(result) on the first check, done(state) when it is over ('right',
  // 'miss' after a second miss or the answer shown, 'shown' for a worked solution, 'skipped', 'seen'); hint and solution for
  // practice; sources: the ones to name once it is settled (right, or its answer shown), which could give it away
  // before; later: say that one not right, or not sure, comes back in the review. Returns how far the student is with
  // it, for Ask: their latest answer (r), and whether the answer is on the card (shown).
  // A picture shows how an answer went before the page says it: v.prove(told) does that, and calls told once it has. Until
  // then the page gives no sign of it. It is the answer, so there is one try, and Show me, the way there without one, stands
  // in the place of Skip (state 'seen'). v.after(): what else the picture has to show, once all is said.
  function ask(c, v, { first, done, hint = null, solution = null, sources = null, practice = false, later = false, onHint = () => {} }) {
    let tries = 0;
    let hinted = false;
    let proving = false;
    let over = false;
    let shown = false;
    let last = null;
    let missed = false; // the last check was a miss, and the next try has yet to start
    let beside = null; // what stands beside the main button
    const write = v.write;
    const hintBtn = btn('Need a hint?');
    const mayHint = () => Boolean(hint || v.canHint?.());
    const solBtn = solution ? btn('Show solution') : null;
    const showBtn = btn('Show answer');
    // Any question can be skipped: it comes back in the review.
    const skipBtn = btn(v.prove ? 'Show me' : 'Skip');
    // How sure, for the first check of a question (not practice, which has its own hints): a lucky guess comes back
    // later, and a confident mistake is named as a surprise, the kind of error feedback corrects best. Think so is
    // picked already, so an answer and Enter are enough.
    const sure = !practice && settings.sure === 'on' ? choice('How sure?', SURE, 'think') : null;
    sure?.classList.add('sure');

    // Where the question comes back in the review, what a comment says of it ends by saying so.
    const reason = (text, { lead, back = false } = {}) => c.reason(text, { lead, back: back && later, write });
    // Why the right answer is right (the question's because), wherever the answer is confirmed or shown: the reason is
    // what the student keeps. Not after a first miss, where it would give the answer away.
    const because = (opts) => reason((last ?? v.grade()).because, { lead: 'Why?', ...opts });
    const workedSteps = () => el('ol', {}, ...solution.map((line) => el('li', {}, rich(line))));
    // What ends a comment once the question is settled: the diagram it reveals, then what folds away and the sources.
    const settled = (...folds) => [v.figure?.(), c.more([v.fold?.(), ...folds], sources)];

    // What a check waits for. In practice Check stays after a miss, and waits for another answer.
    const needs = () => (!v.ready() ? v.needs : practice && last && v.grade().said === last.said ? 'Change your answer first' : '');
    // Beside the main button, one more at a time: Skip, until there is an answer to be sure of; after a miss, a hint
    // first, then the answer. For practice, the worked solution once the hint was read, or after the first miss
    // when there is no hint to give.
    const offersSolution = () => practice && solBtn && (hinted || !mayHint());
    function secondaries() {
      const next = over || proving ? null : !tries ? (sure && v.ready() ? sure : skipBtn) : offersSolution() ? solBtn : !hinted && mayHint() ? hintBtn : showBtn;
      if (next === beside) return;
      beside = next;
      c.secondary(next);
      if (next && next === sure) inView(() => {
        showWithActs(sure);
        // It makes a phone's foot higher, over the row just picked: that comes clear of it.
        const picked = footSticks() && v.node.querySelector('.opt:has(:checked)');
        if (picked) showPart(picked);
      });
    }
    v.onChange = () => {
      if (over) return;
      c.gate(needs());
      secondaries();
    };
    function pose() {
      c.primary(v.prove ? 'Check in 3D' : 'Check', check, needs());
      secondaries();
    }
    function again() {
      missed = false;
      v.reset();
      c.clear({ keepHint: true });
      pose();
      v.focus({ preventScroll: true });
      // The hint that was asked for is for this try: with the question where both fit, else before it.
      inView(() => [v.node, ...c.hints()].forEach(showWithActs));
    }
    function finish(state) {
      over = true;
      shown = state !== 'skipped';
      if (shown) v.look?.tell?.();
      v.lock();
      secondaries();
      done(state);
      v.after?.();
      c.refocus();
    }
    function check() {
      const r = v.grade();
      tries += 1;
      r.sure = tries === 1 && sure ? sure.value : null;
      if (v.prove) prove(() => judge(r));
      else judge(r);
    }
    function prove(told) {
      proving = true;
      v.lock();
      secondaries();
      v.prove(() => {
        proving = false;
        told();
      });
    }
    function judge(r) {
      last = r;
      if (tries === 1) first(r);
      v.mark(r);
      if (r.right) {
        if (r.sure === 'guess') return explain(r);
        // Practice: the worked solution to compare the way there, folded, but where the answer was picked: that may have been a
        // guess, and says nothing of why.
        c.tell('right', 'Correct', r.note, because(), ...settled(practice && solution && el('details', { open: Boolean(v.picked) }, el('summary', {}, 'Compare with the worked solution'), workedSteps())));
        return finish('right');
      }
      const head = r.sure === 'sure' ? 'Not quite, and you were sure' : 'Not quite';
      if (v.prove) {
        v.reveal();
        c.tell('wrong', head, because({ back: true }), ...settled());
        return finish('miss');
      }
      const why = [r.why || (r.sure === 'sure' && 'Plenty of people are sure of this one. Look again.'), offersSolution() && 'The worked solution is there when you want it.'].filter(Boolean);
      c.tell('wrong', head, reason(why.map(ended).join(' '), { back: tries === 1 }));
      // Where what was right stays (an order, a drawing's parts), each try is nearer, so a second miss is not the end.
      if (!practice && tries >= 2 && !v.narrows) return giveAnswer();
      missed = true;
      if (practice) {
        c.gate(needs());
        v.focus();
      } else {
        v.lock();
        c.primary('Try again', again);
      }
      secondaries();
      c.refocus();
    }
    // The answer, and why it is right, under what was said of the student's own: after a second miss, or when asked for.
    function giveAnswer() {
      v.reveal();
      c.tell('answer', 'The answer', v.answer?.() ?? last.truth, last?.counts, because({ back: !last }), ...settled());
      finish(last ? 'miss' : 'seen');
    }
    hintBtn.addEventListener('click', () => {
      hinted = true;
      // A part filled in belongs to the next try, so that starts with it.
      const fills = !hint && v.fills?.();
      if (fills && missed) again();
      const text = hint ?? v.hint();
      if (fills) v.focus({ preventScroll: true });
      if (text) c.tell('hint', 'Hint', text);
      if (practice || !missed) c.gate(needs()); // it may have ruled out the option picked; Try again waits for nothing
      secondaries();
      onHint();
      c.refocus();
    });
    solBtn?.addEventListener('click', () => {
      v.reveal();
      const end = solution.at(-1);
      const said = v.says?.(end) ?? saysAnswer(end, last.truth);
      c.tell('solution', 'Worked solution', workedSteps(), sentences(!said && `The answer is ${asAnswer(v, last.truth)}`, last.counts), ...settled());
      finish('shown');
    });
    skipBtn.addEventListener('click', () => (v.prove ? prove(giveAnswer) : finish('skipped')));
    showBtn.addEventListener('click', giveAnswer);
    // Correct but not sure: a question mark, and the student says why it is right before moving on (explaining it is
    // what turns a lucky pick into knowing). Then their reason sits beside the lesson's, and the tutor can check it.
    function explain(r) {
      v.lock();
      v.look?.tell?.();
      const head = 'Correct, but you weren’t sure';
      const id = `why-${Math.random().toString(36).slice(2, 8)}`;
      const box = el('textarea', { className: 'explain', id, rows: 2, dir: 'auto', placeholder: 'It is right because…' });
      const boxFull = holds(box, HOLDS.reason);
      const skipWhy = btn('Skip');
      c.tell('unsure', head, r.note, el('label', { htmlFor: id, className: 'field-label' }, 'Explain why it is right, in a few words'), box, boxFull);
      const off = () => (box.value.trim() ? '' : 'Write why first');
      box.addEventListener('input', () => c.gate(off()));
      c.primary('Explain', () => {
        const words = box.value.trim();
        tell({ ...focus, explained: words });
        const ask = MAY_ASK && btn('Ask Claude to check it');
        if (ask) ask.addEventListener('click', () => askTutor(`Is my reason right? The question is ${closed(quoted(v.q))} The answer is ${closed(quoted(r.truth))} Here is my reason. ${words}`, c.step, ask));
        c.tell('unsure', head, r.note, el('p', {}, el('b', {}, 'You said '), '“', el('bdi', {}, words), '”'), because({ lead: 'Why is it right?', back: true }), ...settled());
        finish('right');
        c.secondary(ask, leaves());
      }, off());
      skipWhy.addEventListener('click', () => {
        c.tell('unsure', head, r.note, because({ back: true }), ...settled());
        finish('right');
      });
      c.secondary(skipWhy);
      box.focus({ preventScroll: Boolean(v.prove) }); // a picture stays in view
    }
    pose();
    return () => ({ r: last, shown });
  }

  // What a question or problem shows with its words, or null: a drawing with its parts lit, whose hidden names (and what the
  // question reveals in the same drawing) come with the answer (tell), or its photo (key: its place in media). A photo that
  // does not come is told in words, since the question is about it.
  function pictureOf(q, key) {
    if (q.diagram) {
      const lit = q.highlight ?? [];
      const fig = draw(q.diagram, { lit, hidden: q.hide ?? [] });
      const light = (ids) => {
        fig.highlight(ids);
        fig.svg.classList.toggle('dim', ids.length > 0);
      };
      light(lit);
      const { whole, tell } = withText(q, fig.svg);
      return {
        node: fig.svg,
        whole,
        wide: fig.wide,
        tell() {
          fig.tell();
          tell();
          if (q.reveal?.diagram === q.diagram) light(q.reveal.highlight ?? lit);
        },
      };
    }
    if (!q.image) return null;
    const inWords = () => el('p', { className: 'small-note' }, 'The photo didn’t come. This is what it shows. ', rich(q.image.alt));
    const shot = photo(media[key]);
    shot?.querySelector('img').addEventListener('error', () => shot.replaceWith(inWords()));
    const node = el('div', {}, shot ?? inWords());
    return { node, whole: node };
  }

  // The view for a quiz question or a practice problem, with its picture. again: a copy for the review, with the options in
  // a new order; fresh: it is the lesson's new case. c: its cell, for a picture in 3D.
  function viewFor(c, b, q, i, { again = false, fresh = false } = {}) {
    const name = `${b.id}-${i}${again ? '-again' : ''}`;
    const offerSeed = `${seed}:${b.id}:${i}${again ? ':again' : ''}`;
    const order = () => (again ? shuffle(q.options, offerSeed) : q.options.map((_, k) => k));
    const v =
      q.kind === 'order'
        ? orderView(q, name, dealt(q.items, offerSeed))
        : q.kind === 'label'
          ? labelView(q, name, offerSeed)
          : q.kind === 'number' || q.kind === 'text'
            ? typedView(q)
            : q.kind === 'scene'
              ? sceneView(c, q, name, order(), again)
              : optionView(q, name, order());
    v.look ??= pictureOf(q, `${b.id}:${i}${fresh ? ':again' : ''}`);
    if (v.look) {
      v.look.node.classList.add('look');
      v.node = el('div', { className: `with-look${v.look.wide ? ' wide' : ''}` }, v.look.whole, v.node);
    }
    return v;
  }

  // The problems before one, to look up: what they gave and asked for is often what the next one starts from. Folded, with
  // its picture and, once it has been shown, its answer, under the comments. None for the first.
  // A name the one in play leaves open is open here too.
  function earlier(b, j, { diagram, hide = [] } = b.problems[j]) {
    if (!j) return [];
    const answerOf = (q) => (q.kind === 'number' ? `${shownNumber(q.answer)}${q.unit ? ` ${q.unit}` : ''}` : q.kind === 'text' ? q.accept[0] : q.options[q.answer]);
    const keys = itemKeys(b);
    const lines = b.problems.slice(0, j).map((q, k) => {
      const told = outcomes.has(keys[k]);
      const look = pictureOf({ ...q, hide: [...(told ? [] : q.hide ?? []), ...(q.diagram === diagram ? hide : [])] }, keys[k]);
      look?.whole.classList.add('look-back');
      if (told) look?.tell?.();
      return el('li', {}, ...(hasBlock(q.q) && saidOfLines(q) ? inParts(q, (words) => words) : [rich(q.q)]), ...(told ? [' ', el('b', {}, 'The answer is '), rich(asAnswer(q, answerOf(q)))] : []), look?.whole);
    });
    const which = j === 1 ? 'problem 1' : j === 2 ? 'problems 1 and 2' : `problems 1 to ${j}`;
    return [el('details', { className: 'earlier' }, el('summary', {}, `Look back at ${which}`), el('ol', {}, ...lines))];
  }

  // ---- A picture in 3D ---------------------------------------------------------------------------------------------
  // A question beside a picture (scene.js): the flat page of a textbook, a ringed letter on each part, and the answers by
  // number. The press that takes the answer shows it too: the thing grows out of the page and stands there in 3D, and the
  // steps of the picture go on, a press each, up to the one that proves it (guess.after). Then comes the verdict (ask), and
  // the steps after it, there and back. In the review it ends with the proof.

  // A picture block as the lesson gives it is a quiz of one question. Its texts name a part by its id, {plug}: here they
  // have its name, for the lists of steps, the review and the chat. The card sets them itself, with letters (sceneView).
  function asQuestion(b) {
    const { guess, parts } = b.picture;
    const names = new Map(parts.map((p) => [p.id, p.name]));
    const named = (text) => asSentence(text, names);
    return { ...b, type: 'quiz', questions: [{ kind: 'scene', q: named(guess.q), options: guess.options.map(named), answer: guess.answer, because: named(guess.because), picture: b.picture }] };
  }
  // How the page looks now, for a picture: its mode, how much larger than usual its text is, and its font.
  function pageLook() {
    const root = getComputedStyle(document.documentElement);
    const family = getComputedStyle(document.body).fontFamily;
    return {
      dark: document.documentElement.dataset.theme === 'dark',
      text: Number(root.getPropertyValue('--k')) * Number(root.getPropertyValue('--kf')),
      family,
      loaded: document.fonts.check(`1em ${family}`),
    };
  }

  // The model of a picture (src/pictures/models/): baked into a page that stands alone, else asked of the server, which not every chat
  // lets a page do.
  const MODEL_WAIT = 4000; // milliseconds until a way to get a model that hasn't answered is no longer the only one
  let modelCame = ''; // how the last one came, or why it didn't: told in About this view
  async function loadModel(id) {
    const own = window.__PARAMS__?.models?.[id];
    if (own) return own;
    // A chat may let the page ask the server in two ways, in one, or not at all. The second is tried where the first gives nothing.
    const caps = host?.getHostCapabilities() ?? {};
    const ways = [
      ['as a resource', caps.serverResources, async () => (await host.readServerResource({ uri: `ui://learn/model/${id}` })).contents[0].text],
      ['by a tool', caps.serverTools, async () => (await host.callServerTool({ name: 'picture_model', arguments: { id } })).structuredContent.model],
    ].filter(([, may]) => may);
    if (!ways.length) modelCame = 'this chat lets the page ask for none';
    // The next way is tried where one fails, or gives nothing for a while. On a slow line that one may still come: the first that does counts.
    return new Promise((found, none) => {
      let left = ways.length;
      let done = false;
      const tell = (text) => {
        if (done) return;
        modelCame = text;
        drawAbout();
      };
      const fail = () => none(new Error(modelCame));
      if (!left) return fail();
      function tryWay(k) {
        if (done || k === ways.length) return;
        const [name, , ask] = ways[k];
        let on = false;
        const next = () => !on && ((on = true), tryWay(k + 1));
        const wait = setTimeout(() => {
          tell(`is on its way ${name}`);
          next();
        }, MODEL_WAIT);
        ask().then((text) => {
          const model = JSON.parse(text);
          tell(`came ${name}`);
          done = true;
          found(model);
        }).catch((err) => {
          tell(`did not come ${name} (${err?.message ?? err})`);
          if (!--left) fail();
          next();
        }).finally(() => clearTimeout(wait));
      }
      tryWay(0);
    });
  }

  let nearTold = false; // the lesson has said that a part can be pressed
  let nearLast = null; // the step with the picture in which the student went near a part last

  function sceneView(c, q, name, order, again) {
    const { guess, caption, parts, stages = [] } = q.picture;
    const proof = guess.after ?? 0;
    const picture = solidPicture(q.picture, { load: loadModel, letters: lettersOf, style: pageLook, again, onNear: toldNear, onSize: seat, onFault: fault, onSide: () => simplify() });
    const letters = lettersOf(picture.model);
    const names = new Map(parts.map((p) => [p.id, p.name]));
    let answered = false; // from here on the parts have their names
    let small = false; // the names are a list under the picture
    let proved = null; // what to call once the proof is there
    const part = (letter, text, named) => {
      const node = el('span', { className: 'part' }, named ? text : el('span', { className: 'sr-only' }, text));
      node.dataset.letter = letter;
      return node;
    };
    const write = (text, named = answered) => {
      const frag = document.createDocumentFragment();
      text.split(/\{([^}]*)\}/).forEach((words, i) => frag.append(i % 2 ? part(letters.get(words), names.get(words), named) : rich(words)));
      return frag;
    };
    const about = el('p', { className: 'caption', id: `${name}-caption` }, rich(caption));
    // What the 3D side makes simpler. A picture with a model has another one than without, and which it is can come out late.
    // A drawing's is a line of the caption. A model's is longer, so it waits in a fold under it.
    const simpler = el('span');
    const inLife = el('p');
    const life = el('details', { className: 'scene-life', hidden: true }, el('summary', {}, 'What is different in real life'), inLife);
    function simplify() {
      const text = picture.simplified ?? q.picture.simplified ?? '';
      const folded = text !== (q.picture.simplified ?? '');
      simpler.replaceChildren(...(text && !folded ? [' ', rich(text)] : []));
      inLife.replaceChildren(...(folded ? [rich(text)] : []));
      life.hidden = !answered || !folded;
    }
    const hint = el('span', { className: 'scene-hint' }, ' Press a part to go nearer.');
    const told = el('div', { className: 'scene-told', hidden: true });
    const back = btn('Back');
    back.dataset.turns = '';
    const v = optionView(q, name, order, { keys: '1234', write, texts: guess });
    const { reveal } = v;
    // The question has room for the names from the start: the picture under it stays where it is when they come.
    const asked = v.node.querySelector('.q');
    asked.classList.add('roomy');
    asked.replaceChildren(el('span', {}, ...asked.childNodes), el('span', { className: 'sizer', ariaHidden: 'true' }, write(guess.q, true)));
    v.group.setAttribute('aria-describedby', about.id);
    v.group.before(picture.node);
    seat();
    v.node.append(told);

    // Under the picture stands what it shows, and under a small one from the answer on the names too. All of that would push
    // how the answer went, and what each step did, over the edge of a phone: there it comes after them.
    function seat(isSmall = small) {
      small = isSmall;
      const held = picture.list.contains(document.activeElement) && document.activeElement;
      if (!small || !answered) picture.node.after(about, life, picture.list);
      else c.foot.prepend(picture.list, about, life);
      if (held) held.focus({ preventScroll: true });
    }

    // The student has gone near a part, from its name under the picture perhaps: it is read out, and the picture in view.
    function toldNear(part) {
      if (!part) return;
      nearLast = c.step;
      say([part.name ?? part.small, part.about].filter(Boolean).map(ended).join(' '));
      inView(() => (inlineInChat() ? toScreen(picture.node) : showPart(picture.node)));
    }
    // What happens at step k: in bold, then more about it. At the proof, the verdict says more.
    function tellStep(k) {
      const { then, say: more } = stages[k - 1] ?? {};
      told.replaceChildren(...[then && el('p', {}, el('b', {}, rich(then))), more && k !== proof && el('p', {}, rich(more))].filter(Boolean));
      told.hidden = !told.childElementCount;
    }
    // The picture is in view, and with it the words of its step and the buttons, as far as there is room.
    const bring = () => inView(() => showInTurn(c.acts, told, picture.node));
    // The picture goes to step k. Its words are there at once, before anything moves.
    function turnTo(k) {
      tellStep(k);
      if (!told.hidden) say(wordsShown(told));
      bring();
      return picture.show(k);
    }
    // What the main button says at step k: what the next one does.
    const nextAfter = (k) => (k < (again ? proof : stages.length) ? stages[k].do : 'Continue');
    // On to the proof, a step at a time. What the main button does next stands on it from the start. It waits while the page
    // turns into 3D, and for the verdict.
    async function toProof(k) {
      const over = k ? turnTo(k) : picture.enter();
      c.primary(nextAfter(k), () => k < proof && toProof(k + 1));
      c.busy(k === 0 || k === proof);
      await over;
      await cardBack();
      if (!proved || picture.stage !== k) return;
      if (!k) say(`Now in 3D you see ${[...letters.keys()].filter((id) => picture.model.at(0).some((g) => g.id === id && !g.hidden)).map((id) => names.get(id)).join(', ')}.`);
      c.busy(false);
      if (k === proof) verdict();
    }
    function verdict() {
      const then = proved;
      proved = null;
      c.leave = ({ covered } = {}) => !covered && picture.leave(0);
      c.beside = picture.node; // the student sees what the verdict rests on
      then();
      c.beside = null;
    }
    // After the proof: on to the picture's other steps, and back. The answer and the verdict go with the proof.
    function foot(k) {
      v.group.hidden = c.band.hidden = k !== proof;
      c.primary(nextAfter(k), k < stages.length ? () => walk(k + 1) : NEXT);
      c.secondary(k > proof && back);
    }
    function walk(k) {
      turned(c);
      foot(k);
      turnTo(k);
    }
    back.addEventListener('click', () => walk(picture.stage - 1));
    // The picture can't be drawn: the note stands in its place, and the lesson goes on. An answer that is given still gets its
    // verdict.
    function fault(err) {
      cannotShow(c.step, err, answered ? picture.node : null);
      if (!answered) return;
      hint.remove();
      picture.list.remove();
      told.remove();
      c.busy(false);
      if (proved) return verdict();
      v.group.hidden = c.band.hidden = false;
      c.secondary();
      c.primary('Continue');
    }

    c.repaint = picture.repaint;
    c.seat = picture.fit;
    c.back = () => {
      if (!picture.near) return false;
      picture.leave();
      return true;
    };
    return Object.assign(v, {
      write,
      answer: () => el('p', {}, write(guess.options[guess.answer])),
      canHint: () => false,
      reveal() {
        v.only(v.picked(), guess.answer);
        reveal();
      },
      prove(then) {
        proved = then;
        answered = true;
        seat();
        for (const hidden of c.body.querySelectorAll('.part > .sr-only')) hidden.replaceWith(hidden.textContent);
        about.append(simpler);
        simplify();
        if (simpler.textContent) say(simpler.textContent);
        if (!nearTold) about.append(hint);
        nearTold = true;
        v.only(v.picked());
        // The student goes to another step before the proof is there: the answer counts as it was given, and the picture is at
        // its proof when they are back.
        c.leave = ({ covered } = {}) => {
          if (covered) return;
          c.leaving = true;
          c.busy(false);
          picture.jump(proof);
          tellStep(proof);
          verdict();
          c.leaving = false;
        };
        toProof(0);
        c.refocus();
        bring();
      },
      after() {
        if (again || picture.failed || proof === stages.length) return;
        c.free = true;
        foot(proof);
      },
    });
  }

  // Questions and practice problems, one at a time, with a mark for each.
  function questionsBlock(b, c, kind) {
    const list = kind === 'quiz' ? b.questions : b.problems;
    const keys = itemKeys(b);
    const noun = kind === 'quiz' ? 'question' : 'problem';
    const results = new Map();
    if (kind === 'quiz') scores.set(b.id, results);
    const finished = new Set(); // the ones whose turn is over: answered, shown or skipped
    // Over the question: which of several it is, its kind where that changes what to do, and how each one went.
    const over = eyebrow();
    const holder = el('div');
    const asked = el('div', {}, over, holder);
    c.body.append(asked);
    let k = 0;
    let kindNow = '';
    const kept = []; // each as its card was left, for the student to look at again (turnBack)
    const right = () => [...results.values()].filter(Boolean).length;
    const tally = () => `${right()} of ${list.length} right first time`;
    // How its new case went in the short test, where that is why the student is back on it.
    const NEW_CASE = { miss: 'You missed one like this in the short test', unsure: 'You weren’t sure of one like this in the short test', open: 'You left one like this open in the short test', decide: 'One like this in the short test is yours to decide' };
    c.redraw = () => {
      const several = list.length > 1;
      const inTest = shortTest?.exam.missed().find(({ i }) => shortTest.list[i].key === keys[k]);
      const said = [several && `${kind === 'quiz' ? 'Question' : 'Problem'} ${k + 1} of ${list.length}`, (finished.has(k) && NEW_CASE[inTest?.state]) || kindNow].filter(Boolean).join(' · ');
      over.hidden = !said;
      over.replaceChildren(said, several ? track(keys.map(itemState), finished.has(k) ? -1 : k) : '');
    };
    // Its line: how many were tried and right first time, and how many skipped (how the review went is added to it).
    c.outcome = () => {
      const answered = keys.filter((key) => outcomes.has(key)).length;
      const skipped = keys.filter((key) => !outcomes.has(key) && skippedKeys.has(key)).length;
      const untried = list.length - answered - skipped;
      const parts = [];
      if (answered) parts.push(answered === list.length ? tally() : `${answered} of ${list.length} tried · ${right()} right first time`);
      if (skipped) parts.push(`${skipped} skipped`);
      if (untried && !answered) parts.push(skipped ? `${untried} not tried` : 'not tried');
      return { text: parts.join(' · '), state: blockState(keys) };
    };
    const more = kind === 'practice' && MAY_ASK ? btn('More problems like these') : null;
    more?.addEventListener('click', () => post([{ type: 'text', text: ALONE ? `Please give me more practice on ${closed(quoted(subject()))} These are the problems I had. ${list.map((q) => closed(quoted(clip(q.q, 160)))).join(' ')} Give me new ones that are different, one at a time, and wait for my answer. My score so far is ${tally()}.` : `Please give me more practice on ${quoted(subject())}, with new problems, different from these (use the practice tool). My score so far is ${tally()}.` }], tutorNote(c.acts)));
    const keep = () => (kept[k] = { node: holder.firstChild, kind: kindNow, said: [...c.band.childNodes], foot: [...c.foot.childNodes], asks: c.asks });
    // The way on from one that is over: to the next, which is there as it was left where it was answered already.
    function wayOn(j) {
      const last = j === list.length - 1;
      c.secondary(...(last && more ? [more, leaves()] : []));
      c.primary(last ? 'Continue' : kind === 'quiz' ? 'Next question' : 'Next problem', last ? NEXT : () => {
        if (!kept[j + 1]) return show(j + 1);
        turnBack(j + 1);
        say(plain(list[j + 1].q));
        inView(() => (paced ? land(c.step) : showWithActs(asked)));
      });
    }
    // Question j again, as it stands answered: once all of them are over, so that none is left half done.
    function turnBack(j) {
      if (j === k || finished.size < list.length) return;
      keep();
      turned(c);
      const page = kept[j];
      [k, kindNow, c.asks] = [j, page.kind, page.asks];
      holder.replaceChildren(page.node);
      c.clear();
      c.band.append(...page.said);
      c.band.hidden = !page.said.length;
      c.foot.replaceChildren(...page.foot);
      c.redraw();
      c.free = true; // the step is done: the way past the rest of it is open too
      wayOn(j);
    }
    c.turnBack = turnBack;
    function show(j) {
      if (holder.firstChild) keep();
      k = j;
      turned(c);
      const q = list[j];
      const v = viewFor(c, b, q, j);
      kindNow = v.kind;
      holder.replaceChildren(v.node);
      if (kind === 'practice') c.foot.replaceChildren(...earlier(b, j));
      c.clear();
      c.redraw();
      const state = ask(c, v, {
        practice: kind === 'practice',
        hint: kind === 'practice' ? q.hint ?? null : null,
        solution: kind === 'practice' ? q.solution : null,
        sources: b.sources,
        later: true,
        // With what they answered, where that was the last thing told.
        onHint: () => tell({ ...(focus?.block === b.id && focus[noun] === j + 1 ? focus : { block: b.id, type: kind, [noun]: j + 1 }), hint: true }),
        first: (r) => {
          results.set(j, r.right);
          noteOutcome(b, j, kind, r.right, r);
          tell({ block: b.id, type: kind, [noun]: j + 1, kind: q.kind, q: q.q, right: r.right, answered: r.said, answer: r.truth, ...(r.sure ? { sure: SURE_SAID[r.sure] } : {}), score: tally() });
        },
        done: (state) => {
          finished.add(j);
          if (state === 'skipped' || state === 'seen') skippedKeys.add(keys[j]);
          progress();
          // A skip shows nothing to read, so it moves straight on; the question comes back in the review.
          if (state === 'skipped' && j < list.length - 1) return show(j + 1);
          wayOn(j);
          if (state === 'skipped') c.next();
        },
      });
      // Ask is about the question in play and the student's latest answer to it, in their words. The lesson's own
      // questions for the block wait until every question in it has its answer on the card.
      c.asks = () => {
        const { r, shown } = state();
        const a = checkAsks(`${list.length > 1 ? `${noun[0].toUpperCase()}${noun.slice(1)} ${j + 1} of ${list.length}` : `The ${noun}`} is ${closed(quoted(q.q))}`, r, shown);
        return { ...a, seen: offered(q, diagrams.get(q.diagram)), sealed: a.sealed || !keys.every((key, i) => finished.has(i) && outcomes.has(key)) };
      };
      if (j === 0) return;
      // The next one opens as a step does, from the page's top, where the last one's comment had the page further down. In
      // the whole lesson it comes into view in its card.
      v.focus({ preventScroll: true });
      inView(() => (paced ? land(c.step) : showWithActs(asked)));
    }
    show(0);
  }

  const ctx = () => ({ mayAsk: MAY_ASK, leaves: LEAVING, say, tell, rich, plain, own, btn, tool, icon, player, choice, touch: () => document.documentElement.dataset.touch === 'on', brief, post, inView, showInTurn, tall: TALL_FRAME, openLink: host?.openLink ? (url) => host.openLink({ url }).catch(() => window.open(url, '_blank', 'noopener')) : null });
  // The run, then practice in the cell: its first result is the step's, like a code exercise's.
  const algorithmView = (b, c) =>
    c.body.append(
      ...algorithmBlock(b, {
        ...ctx(),
        level: lesson.level,
        c,
        disc,
        next: NEXT,
        record: (right, detail) => noteOutcome(b, 0, 'algorithm', right, detail),
        skip: () => {
          skippedKeys.add(`${b.id}:0`);
          progress();
        },
      }),
    );
  const rigView = (b, c) => c.body.append(...rigBlock(b, { ...ctx(), c }, { names: partNames(b), said: saidOf() }).nodes);
  // On a phone or tablet (the host says so, or the screen is touched, not pointed at), Load my clip can film: the device
  // offers its camera there.
  const handheld = () => {
    const h = host?.getHostContext?.() ?? {};
    return h.platform === 'mobile' || (h.deviceCapabilities?.touch === true && h.deviceCapabilities?.hover === false) || matchMedia('(pointer: coarse)').matches;
  };
  const footageView = (b, c) => c.body.append(...footageBlock(b, { ...ctx(), ...late(c), c, table: tableBox, reveal: (part) => inView(() => showWithActs(part)), post: postFrom(c.step), keepBox, handheld: handheld() }));
  // A code exercise: its first try is its result. In the review (review: that step) it runs again as itself, under ids
  // of its own that no block's can be (a dot is in them), and the first try there is how the review went.
  // What a block does in its own time is said and brought into view only while its step is before the student.
  const late = (c) => ({
    say: (text) => onShow(c.step) && say(text),
    inView: (show, ...how) => onShow(c.step) && inView(show, ...how),
    live: () => ofLesson().includes(c.step),
  });
  const codeView = (b, c, { review = null } = {}) => {
    const key = `${b.id}:0`;
    codeBlock(review ? { ...b, id: `${b.id}.again` } : b, {
      ...ctx(),
      ...late(c),
      post: postFrom(c.step),
      c,
      ready: pythonReady,
      // Python didn't load: a new runner tries again from the start, unless another code step has already started one.
      reload: (failed) => (failed === pythonReady ? reloadPython() : pythonReady),
      next: NEXT,
      comesBack: !review, // a miss is asked again in the review
      // __PYTHON_BASE__: tests serve Pyodide from a local copy; a lesson never sets it.
      run: (code) => python()(code),
      record: review
        ? (right, { said }) => {
            lastReview.set(key, { said });
            noteReview(key, right);
            tell({ type: 'review', block: b.id, kind: 'code', right });
          }
        : (right, detail) => noteOutcome(b, 0, 'code', right, detail),
      skip: ({ sent } = {}) => {
        if (review) {
          review.skipped = true;
          lastReview.set(key, { skipped: true });
        } else skippedKeys.add(key);
        if (sent !== undefined) askedKeys.set(key, askedKeys.get(key) || sent);
      },
      askTutor: (text, from) => askTutor(text, c.step, from),
    });
  };
  const python = () => (runPython ??= createRunner(globalThis.__PYTHON_BASE__ ? { base: globalThis.__PYTHON_BASE__ } : {}));
  function loadPython() {
    const load = python()('').then(() => true);
    pythonReady = load;
    load.then(() => (noPython = false), () => (noPython = load === pythonReady || noPython));
    return load;
  }
  function reloadPython() {
    runPython = null;
    loadPython().then(() => ofLesson().forEach((s) => s.c.pythonUp?.()), () => {});
    return pythonReady;
  }

  const BLOCKS = {
    diagram: diagramBlock,
    steps: stepsBlock,
    cycle: cycleBlock,
    compare: compareBlock,
    flashcards: flashcardsBlock,
    quiz: (b, c) => questionsBlock(b, c, 'quiz'),
    practice: (b, c) => questionsBlock(b, c, 'practice'),
    algorithm: algorithmView,
    rig: rigView,
    footage: footageView,
    note: noteBlock,
    code: codeView,
  };

  // A source as a link, opened through the host where it can.
  function linkOut(url, text) {
    const a = el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text);
    a.addEventListener('click', (e) => {
      if (!host?.openLink) return;
      e.preventDefault();
      host.openLink({ url }).catch(() => window.open(url, '_blank', 'noopener'));
    });
    return a;
  }
  const sourceLink = (s, text = rich(s.title)) => linkOut(s.url, text);
  const sourceOf = (id) => brief.sources.find((s) => s.id === id);
  // What the student gave has no address, as the page can't open it: it goes by what it is and where in it.
  const isYours = (s) => Boolean(s) && !s.url;
  const yours = (type, parts) => `Your ${ownName(type, parts)}`;
  // Sources: a short line in the cell's foot, under the band, so feedback follows the block straight on: "Sources 1, 4",
  // each number a link with the source's title as its tooltip. What the student gave comes first, in words and with no
  // link, each page once: "Your notes, page 3 · Source 4".
  const cited = (id) => (sourceOf(id) ? Object.assign(sourceLink(sourceOf(id), String(id)), { title: plain(sourceOf(id).title) }) : String(id));
  function cites(ids) {
    const own = ids.map(sourceOf).filter(isYours);
    const web = [...new Set(ids)].filter((id) => !isYours(sourceOf(id)));
    const parts = [...new Set(own.map((s) => s.type))].map((type) => [yours(type, own.filter((s) => s.type === type).map((s) => s.part))]);
    if (web.length) parts.push([web.length > 1 ? 'Sources ' : 'Source ', ...web.flatMap((id, k) => [k ? ', ' : '', cited(id)])]);
    return el('p', { className: 'cites' }, ...parts.flatMap((part, k) => (k ? [' · ', ...part] : part)));
  }

  // A step's text without its code marks (plain), and the same text with its code and the inside of its brackets
  // blanked out (prose). A name is only cut in the prose, so "range(0, 10)" or "[3, 1, 2]" stays whole.
  function readText(text) {
    let plain = '';
    let prose = '';
    let depth = 0;
    for (const [i, part] of String(text).split(CODE).entries()) {
      const bare = part.replace(/`/g, '');
      plain += bare;
      if (i % 2) prose += 'x'.repeat(bare.length);
      else {
        for (const ch of bare) {
          if ('([{'.includes(ch)) prose += depth++ ? 'x' : ch;
          else if (')]}'.includes(ch) && depth) prose += --depth ? 'x' : ch;
          else prose += depth ? 'x'.repeat(ch.length) : ch;
        }
      }
    }
    return { plain, prose };
  }
  // A word a name does not end on: it leaves the name open ("The pivot is", "Move it to").
  const OPEN_END = /\s(?:a|an|the|to|of|in|on|at|by|for|with|from|into|like|as|and|or|but|is|are|was|be)$/i;

  // What a step is called, in its heading, the outline and the lists of steps: its title, else its kind's, else the
  // start of its text. That is its first sentence. Of a long one, it is the part before a bracket, a dash, a semicolon
  // or a comma that starts a new clause (", then", ", which", ", also called"), else the first words and "…". A hyphen
  // is a minus there ("-1", "x - 1"), not a dash, and "e.g." does not end a sentence.
  function titleOf(b) {
    if (b.title) return b.title;
    if (DEFAULT_TITLE[b.type]) return DEFAULT_TITLE[b.type];
    const { plain, prose } = readText(b.text ?? b.alt ?? b.type);
    const upTo = (re, end = plain.length) => {
      const i = prose.slice(0, end).search(re);
      return plain.slice(0, i < 0 ? end : i);
    };
    // A colon ends it only after two words or more ("Key idea: …", not "Remember: …").
    const first = upTo(/(?<=[.!?])(?<!\b(?:e\.g|i\.e|etc|vs|cf)\.)\s|(?<=\s\S+):\s/i).replace(/[.:;,]$/, '');
    if (first.length <= 48) return first;
    const part = upTo(/\s\(|;\s|\s[–—]\s|—|,\s(?=(?:and|but|or|so|then|which|while|yet|because|also)\s)/, first.length);
    if (/\S\s+\S/.test(part) && part.length <= 48 && !prose.slice(0, part.length).includes(', ') && !OPEN_END.test(part)) return part;
    const at = [prose, plain].map((t) => t.lastIndexOf(' ', 46)).find((i) => i > 24) ?? 46;
    return `${plain.slice(0, at).replace(/[\s,;:(–—-]+$/, '')}…`;
  }
  const words = (t) => String(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); // whatever the case or punctuation

  function blockStep(b, k) {
    const step = makeStep({ kind: 'block', id: named(b.id), title: titleOf(b), label: String(k + 1), acts: ACTS.has(b.type) });
    step.block = b;
    step.ask = b.ask; // the lesson's own questions for the step, for Ask
    step.build = () => {
      const c = step.c;
      const note = leftOutNote(k);
      if (note) c.body.append(note);
      if (SEEN[b.type]) c.setOutcome(SEEN[b.type]);
      c.primary('Continue');
      BLOCKS[b.type](b, c);
      // A question names its sources once it is settled, in the comment (ask).
      if (b.sources && b.type !== 'quiz' && b.type !== 'practice') c.foot.append(cites(b.sources));
    };
    return step;
  }

  // Where the page left part of the lesson out: the blocks just before step k (lesson.blocks.length: after the last),
  // and the questions or problems left out of step k.
  function leftOutNote(k) {
    const here = leftOut.filter((x) => x.at === k);
    const blocks = here.filter((x) => x.part === 'block');
    const items = here.filter((x) => x.part !== 'block');
    const lines = [];
    if (blocks.length === 1) lines.push(blocks[0].title ? ['“', own(blocks[0].title), `” couldn’t be shown on this page.${askAbout('it')}`] : [`A part of the lesson couldn’t be shown on this page.${askAbout('it')}`]);
    if (blocks.length > 1) lines.push([`${blocks.length} parts of the lesson couldn’t be shown on this page.${askAbout('them')}`]);
    if (items.length) lines.push([`${items.length} ${items[0].part}${items.length > 1 ? 's' : ''} here couldn’t be shown on this page.`]);
    return lines.length ? el('div', { className: 'left-out' }, ...lines.map((parts) => el('p', {}, ...parts))) : null;
  }

  // A set of practice problems (time.js) has no goal and no steps, so the page speaks of its problems, and calls it by its
  // subject.
  const isSet = () => isProblemSet(lesson);
  const subject = () => (isSet() ? lesson.topic.replace(/^Practice:\s*(?=\S)/i, '') : lesson.topic);

  // The opening page: what you will be able to do, what it looks like, and the way there. The goal, its photo, every
  // step by name (each a button to it), and how to stay safe in a skill; then two ways in: from the first step, or
  // straight to the questions, for someone who may know it already. A lesson that is only practice says how many problems
  // it has, and Ask offers questions about them, not about a goal.
  const TESTS = new Set(['quiz', 'practice', 'code', 'algorithm']); // the checks; an algorithm's is its practice
  const isExam = (l) => l?.blocks[0].type === 'exam'; // a test from Claude
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // How many problems a lesson that is only practice has, else none; and a lesson's size: its steps, or its problems,
  // about how long it takes, and its level.
  const onlyProblems = ({ blocks }) => (blocks.every((b) => b.type === 'practice') ? blocks.reduce((n, b) => n + b.problems.length, 0) : 0);
  const sizeOf = (l) =>
    [isExam(l) ? plural(l.blocks[0].questions.length, 'question') : onlyProblems(l) ? plural(onlyProblems(l), 'problem') : plural(l.blocks.length, 'step'), `about ${minutesSaid(secondsOf(l, brief?.references, { explained: MAY_ASK }).all)} min`, isExam(l) ? l.blocks[0].level : l.level].filter(Boolean).join(' · ');
  function introStep() {
    const goal = isSet() ? subject() : lesson.goal ?? lesson.topic; // a goal the page could not read was left out
    const step = makeStep({ kind: 'intro', id: 'goal', title: isSet() ? 'Start' : 'Goal', heading: goal });
    step.build = () => {
      const c = step.c;
      step.cell.classList.add('opening');
      c.eyebrow(isSet() ? 'Practice' : 'Goal');
      const figure = photo(media.lesson);
      const problems = onlyProblems(lesson);
      const line = el('p', { className: 'eyebrow plan-h' }, sizeOf(lesson));
      // The steps in full under how many they are, or folded to that line (photoFor). A list of one step would only
      // repeat the button to it.
      const list = lesson.blocks.length > 1 ? el('ol', { className: 'plan', id: 'plan', ariaLabel: 'The steps' }) : null;
      const fold = el('details', { className: 'plan-more' }, el('summary', {}, sizeOf(lesson)));
      const way = el('div', { className: 'way' }, line, list);
      step.fold = (folded) => {
        if (!list || folded === fold.contains(list)) return;
        if (folded) fold.append(list);
        way.replaceChildren(...(folded ? [fold] : [line, list]));
      };
      const safety = brief.safety.length ? el('section', { className: 'safety', id: 'safety', ariaLabel: 'Practise safely' }, el('h3', {}, 'Practise safely'), el('ul', {}, ...brief.safety.map((x) => el('li', {}, rich(x.text))))) : null;
      c.body.append(...[figure, way, safety].filter(Boolean));
      c.body.classList.toggle('many', lesson.blocks.length > 6);
      c.setOutcome(goal);
      c.asks = () => (problems ? { about: `It has ${plural(problems, 'problem')} to work out.`, list: PRACTICE_ASKS } : { about: `Its goal is ${closed(quoted(goal))}` });
      // Straight to the checks, past the steps that teach; a run opens on its practice. Where every step is a check and
      // none is a run (a set of practice problems), the main button goes the same way, so there is no second one.
      const firstTest = steps.findIndex((s) => s.block && TESTS.has(s.block.type));
      const sameWay = lesson.blocks.every((b) => TESTS.has(b.type) && b.type !== 'algorithm');
      const test = firstTest > 0 && !sameWay ? btn('Test me first') : null;
      test?.addEventListener('click', () => {
        testPath = true;
        if (paced) return go(firstTest);
        jump(firstTest);
        steps[firstTest].c.onTest?.();
      });
      c.secondary(test);
      step.refresh = () => c.primary(!started ? 'Start' : problems ? 'Go to the problems' : 'Go to step 1');
      step.refresh();
    };
    return step;
  }
  // A step on the opening page: its number and its name, and once the lesson has started its mark, as in the other lists
  // (stepRows), at the row's end. Its tooltip says what the step is for, then how it went.
  function planRow({ key, n, title, what, mark, word, how, goes }) {
    const more = [what, started && how].filter(Boolean).map(plain);
    const row = el('button', { type: 'button', className: 'btn-row', title: more.join('\n') }, el('span', { className: 'n' }, n), el('span', { className: 't', dir: 'auto' }, rich(title)), started && mark ? disc(mark) : null);
    row.setAttribute('aria-label', `Step ${n}, ${plain(title)}${started && mark ? `, ${word}` : ''}`);
    row.setAttribute('aria-description', spoken(more));
    row.dataset.step = key;
    row.addEventListener('click', goes);
    return el('li', {}, row);
  }

  // ---- On through the lesson ---------------------------------------------------------------------------------------
  // advance() puts the open step away and opens the next. After the last block, the questions, problems and code
  // exercises missed, skipped or guessed come back one per card (retrieval after a gap is what makes them stick), then
  // the recap.

  const ofLesson = () => lessonPage?.steps ?? steps; // the lesson's own, also while the short test has the page
  const blockSteps = () => ofLesson().filter((s) => s.kind === 'block');
  // Every question, problem, code exercise and algorithm practice, in lesson order, as the review asks it: its key, its
  // block, the question and how it was first answered.
  const items = () => lesson.blocks.flatMap((b) => itemKeys(b).map((key, i) => ({ key, b, i, kind: b.type, q: b.type === 'quiz' ? b.questions[i] : b.type === 'practice' ? b.problems[i] : null, o: outcomes.get(key) })));
  // The ones to come back in the review: missed, skipped on purpose or guessed.
  const missedItems = () => items().filter((item) => toReview(item.key));
  // Missed, skipped, guessed or not checked the first time, whatever became of it in the review: what a message asks for more
  // of, and what they come back to. by: which come first, a number for each, the lowest first. For a message what is still to put right,
  // and of the rest the mistakes they were sure of. To come back to, the mistakes they were sure of (rank 0), then the others,
  // the guesses and what they skipped; of each, what is still to put right.
  const stillOpen = ({ key, o }) => (owed(key) ? 0 : 2) + (o && !o.right && o.sure === 'sure' ? 0 : 1);
  const rankOf = ({ o }) => (!o ? 3 : o.right ? 2 : o.sure === 'sure' ? 0 : 1);
  const surest = (item) => 2 * rankOf(item) + (owed(item.key) ? 0 : 1);
  // Which of the three lists of what to come back to one of these is in. Right the first time and not wrong since was not missed:
  // they were not sure. Nor was what nobody could check. The short test sorts its own the same way (examview.js).
  const backList = ({ key, o }) => (unchecked(key) ? 'unchecked' : o?.right && reviewed.get(key)?.right !== false ? 'unsure' : 'missed');
  const backLists = (each) => Object.fromEntries(['missed', 'unsure', 'unchecked'].map((list) => [list, each.filter((x) => x.list === list)]));
  const missedFirst = (by = stillOpen) =>
    items()
      .filter(({ key }) => needsReview(key) && !(leftToClaude(key) && reviewed.get(key)?.right))
      .sort((x, y) => by(x) - by(y));
  // Still to come in the review: not answered there yet, and not skipped there either (a skip is the student's choice).
  const comingBack = (key) => toReview(key) && !ofLesson().some((s) => s.kind === 'review' && s.key === key && s.skipped);
  const waitingCard = (s) => s.kind === 'review' && comingBack(s.key);

  // The same idea on a new case, for the review: a question's or problem's `again`, or null when there is none to ask, and
  // the question itself comes back instead. The page has dropped one it cannot use (readLesson). The new case of a prediction
  // may ask for something else, such as which line mends a program: it is a choice like any other.
  const isText = (v) => typeof v === 'string' && v.trim() !== '';
  const variantOf = (q) => (q?.again ? { ...q.again, kind: q.kind === 'predict' ? 'choice' : q.kind } : null);

  // What a review card says first, in small print: what happened last time, and what to do now. What the student said is in
  // quotes, as text (inQuotes).
  const inQuotes = (text) => (text ? `“${plain(text)}”` : 'nothing');
  // The same in parts, where the words keep their own direction among the page's (own); such parts as text; and what goes on
  // after them: a full stop, if the quotes don't end in a mark of their own, and the next sentence.
  const quotes = (text) => ['“', el('bdi', {}, plain(text)), '”'];
  const asText = (parts) => parts.map((part) => part.textContent ?? part).join('');
  const andThen = (parts, next) => [...parts, `${closed(asText(parts)).slice(asText(parts).length)} ${next}`];
  // o: the first answer to it. last: what they did on its last review card, where this is one more. fresh: it is a case they have
  // not seen. (The lesson has one new case for each: that is new only the first time.) of: what the question was called, in
  // parts, where the card has another heading: what they said was said there, not to the case below.
  function wasLine(o, last, fresh, of) {
    const now = (else_) => (fresh ? 'Try it on a new case.' : else_);
    const said = (last ?? o)?.said;
    const there = of.length > 0 && !last;
    if (!last && o?.right && o.sure === 'guess') return [...(there ? ['In ', ...of, ' you got it'] : ['You got this one']), ` right, but weren’t sure. ${now('Now show you know it.')}`];
    if (said) return [...(there ? ['In ', ...of, ' you'] : ['You']), ' said ', ...andThen(quotes(said), now('Try it again.'))];
    return ['You skipped ', ...andThen(there ? of : [last ? 'this in the review' : 'this'], now('Try it now.'))];
  }
  // The same for a code exercise, whose answer is a program.
  function codeWas(key, o, last) {
    if (last) return last.skipped ? 'You skipped this in the review. Try it now.' : 'Your last try didn’t match. Try it again.';
    if (o) return o.said === null ? 'You looked at the solution. Now try it yourself.' : 'Your first try didn’t match. Try it again.';
    return askedKeys.has(key) ? 'Python didn’t load for this one. Try it now.' : 'You skipped this. Try it now.';
  }

  // One that comes back, in its own cell: a question or problem as a new case where the lesson gives one, else as itself;
  // a code exercise to do again, or, for a wrong prediction, why it printed what it did.
  function reviewStep(item) {
    const { key, b, q, i, kind, o } = item;
    const round = (cardsMade.get(key) ?? 0) + 1;
    cardsMade.set(key, round);
    // Named after its step, with its number in brackets where that has several: "Sorted input: faster or slower? (question 2)".
    const nth = itemKeys(b).length > 1 ? `${kind === 'quiz' ? 'question' : 'problem'} ${i + 1}` : '';
    const which = nth && ` (${nth})`;
    // Its card has the number and the name of the step the question came from, to tie the retry back to its idea. That name
    // may tell of the step's own case ("A new case: rubisco is blocked"), so over another case it is only the number, and the
    // name is in the line below (wasLine). A set of problems has no name to give: there it is the problem's number.
    const from = blockSteps().find((s) => s.block === b);
    const other = variantOf(q) !== null;
    const of = other ? (isSet() ? [nth] : [...quotes(from.title), which]).filter(Boolean) : [];
    const step = makeStep({
      kind: 'review',
      id: `${named(b.id)}-${i}-review`,
      title: other ? `The same idea${of.length ? ` as ${asText(of)}` : ''}, another case` : `${titleOf(b)}${which}`, // as it is read out when it opens
      heading: other ? 'The same idea, another case' : from.title,
      label: from.label,
      acts: true,
    });
    step.key = key;
    step.of = b; // the block it came from
    step.build = () => {
      const c = step.c;
      const over = (kindOf = '') => c.eyebrow(icon('redo'), [reviewName(step), kindOf].filter(Boolean).join(' · '));
      over();
      c.setOutcome('not tried', 'todo');
      if (kind === 'code') {
        if (b.task === 'predict' && o && !o.right) return whyItPrinted(c, step, item);
        c.body.append(el('p', { className: 'was' }, codeWas(key, o, lastReview.get(key))));
        return codeView(b, c, { review: step });
      }
      // Algorithm practice comes back as a fresh problem of the kind missed, on a new list.
      const variant = kind === 'algorithm' ? algorithmAgain(b, key, o, round) : variantOf(q);
      const asked = variant ?? q;
      const last = lastReview.get(key);
      c.body.append(el('p', { className: 'was' }, ...wasLine(o, last, Boolean(variant) && (kind === 'algorithm' || !last), of)));
      const v = kind === 'algorithm' ? practiceView(asked, disc) : viewFor(c, b, asked, i, { again: true, fresh: Boolean(variant) });
      over(v.kind);
      c.body.append(v.node);
      if (kind === 'practice' && !variant) c.foot.append(...earlier(b, i));
      const noun = kind === 'quiz' ? 'question' : 'problem';
      const state = ask(c, v, {
        practice: kind !== 'quiz',
        hint: kind !== 'quiz' ? asked.hint ?? null : null,
        solution: kind === 'practice' ? asked.solution : kind === 'algorithm' && asked.solution.length ? asked.solution : null,
        sources: b.sources,
        first: (r) => {
          lastReview.set(key, { said: r.said });
          noteReview(key, r.right, { variant: Boolean(variant) });
          tell({ type: 'review', block: b.id, item: i + 1, kind, right: r.right, ...(variant ? { variant: true } : {}) });
        },
        done: (state) => {
          const right = reviewed.get(key)?.right;
          if (state === 'skipped' || state === 'seen') {
            step.skipped = true;
            lastReview.set(key, { skipped: true });
          }
          c.setOutcome(right ? 'right this time' : state === 'shown' ? 'solution seen' : step.skipped ? 'skipped' : 'not yet', right ? 'ok' : step.skipped ? 'unsure' : 'miss');
          c.primary('Continue');
          if (state === 'skipped') c.next();
        },
      });
      // Ask is about the question as the review asks it. The lesson's own questions stay with the step it came from.
      c.asks = () => {
        const { r, shown } = state();
        return { ...checkAsks(`I’m going over a ${noun} I ${last ? (last.skipped ? 'skipped' : 'missed') : o?.right ? 'wasn’t sure of' : o ? 'missed' : 'skipped'}. The ${noun} is ${closed(quoted(asked.q))}`, r, shown), seen: offered(asked, diagrams.get(asked.diagram)) };
      };
    };
    return step;
  }

  const algorithmAgain = (b, key, o, round) => {
    const kinds = PRACTICE[b.algorithm];
    return practiceProblem(b.algorithm, rng(hashSeed(`${seed}:${key}:review${round > 1 ? `:${round}` : ''}`)), { kind: kinds.includes(o?.problem) ? o.problem : kinds[0] });
  };

  // A wrong prediction, back in the review. Python's output was shown, so guessing it again would test memory: the
  // student says why it printed that, sees the lesson's own reason and its notes on the lines (or its hint) beside theirs, and
  // says whether they had it. With nothing on the page to compare, the tutor can check the reason in the chat, if there is one.
  function whyItPrinted(c, step, { key, b, o }) {
    const lines = String(b.code).split('\n');
    const notes = (b.notes ?? []).map((n) => {
      const line = (lines[n.line - 1] ?? '').trim();
      return el('li', {}, el('b', {}, `Line ${n.line} `), el('code', {}, line), el('br'), own(n.text));
    });
    const reasons = [b.because && el('p', {}, rich(b.because)), notes.length && el('ul', { className: 'reasons' }, ...notes)].filter(Boolean);
    if (!reasons.length && b.hint) reasons.push(el('p', {}, rich(b.hint)));
    // Line by line, as after the guess: their order is what there is to explain.
    const [you, python] = diffRows(o.said, o.truth, 10);
    const id = `${b.id}-reason`;
    const box = el('textarea', { className: 'reason', id, rows: 2, dir: 'auto', placeholder: 'It printed that because…' });
    const boxFull = holds(box, HOLDS.reason);
    c.body.append(
      el('div', { className: 'diff' }, el('span', { className: 'lab' }, 'You predicted'), you, el('span', { className: 'lab' }, 'Python printed'), python),
      el('p', { className: 'q' }, 'Why did it print that?'),
      codeShown(b.code, 'Python', { numbered: true }),
      el('label', { className: 'field-label', htmlFor: id }, 'Your reason'),
      box,
      boxFull,
    );
    // Ask is about the code, the prediction and what Python printed: a hint first, until the student has written why.
    const exercise = `The code exercise is ${closed(quoted(b.prompt))} Here is the code.${fenced(b.code, LIMITS.code, 'python')}`;
    c.asks = () => ({ about: `${exercise}I predicted this.${fenced(o.said, 400)}It printed this.${fenced(o.truth, 600)}`, list: box.readOnly ? WHY_ASKS.told : WHY_ASKS.open });
    const skip = btn('Skip');
    const notYet = btn('Not yet');
    const check = MAY_ASK && btn('Ask Claude to check it');
    const off = () => (box.value.trim() ? '' : 'Write why first');
    box.addEventListener('input', () => c.gate(off()));
    // How the review went: false for Not yet, else null, explained, since the page has no check of a reason (I had it
    // is the student's own word, after reading the notes). hadIt: what they said, for the tutor.
    const rate = (right, text, state, hadIt = null) => {
      noteReview(key, right);
      tell({ type: 'review', block: b.id, kind: 'code', ...(hadIt === null ? {} : { hadIt }) });
      c.setOutcome(text, state);
      c.primary('Continue');
    };
    c.primary(
      'Explain',
      () => {
        const words = box.value.trim();
        box.readOnly = true;
        tell({ type: 'review', block: b.id, kind: 'code', explained: words });
        if (check) check.addEventListener('click', () => askTutor(`Is my reason right? ${exercise}It printed this.${fenced(o.truth, 600)}Here is my reason. ${words}`, step, check));
        if (!reasons.length) {
          if (MAY_ASK) c.tell('hint', 'Check it with Claude', 'The lesson has no notes on this code to compare your reason with.');
          rate(null, 'explained', 'unsure');
          return c.secondary(check, leaves());
        }
        // Their reason stays in its box just above, to compare.
        c.tell('hint', 'Why it printed that', ...reasons, 'Did you have it?');
        c.primary('I had it', () => {
          rate(null, 'had it', 'ok', true);
          c.secondary();
          c.next();
        });
        c.secondary(notYet);
      },
      off(),
    );
    notYet.addEventListener('click', () => {
      rate(false, 'not yet', 'miss', false);
      c.secondary(check, leaves());
    });
    skip.addEventListener('click', () => {
      step.skipped = true;
      c.setOutcome('skipped', 'unsure');
      c.next();
    });
    c.secondary(skip);
  }

  // What to remember, for the recap: the lesson's own key points. A lesson with none has its main ideas in a line each: the
  // first sentence of each note, and why each question's answer is right or a program prints what it does (its `because`), at
  // most four, in lesson order.
  function keyPoints() {
    if (lesson.keyPoints) return lesson.keyPoints;
    return lesson.blocks
      .flatMap((b) => {
        if (b.type === 'note') return [String(b.text).split(/\n{2,}/)[0].split(/(?<=[.!?])\s+(?=[A-Z`'"(])/)[0]];
        if (b.type === 'quiz') return b.questions.map((q) => q.because).filter(isText);
        if (b.type === 'code') return [b.because].filter(isText);
        return [];
      })
      .slice(0, 4);
  }

  // The goal, asked back in the recap. It is said as the lesson has it, whatever verb or language it starts with, with a
  // question after it that fits any: to explain why, to work something out, to do a trick. A set of practice problems has
  // no goal: it asks about its problems.
  function goalAsked() {
    if (isSet()) return ['How would you solve a problem like these?'];
    if (!lesson.goal) return ['What is it, and how does it work?'];
    const goal = lesson.goal.trim();
    return [el('b', {}, 'Your goal. '), own(/[.!?。！？]$/.test(goal) ? goal : `${goal}.`), ' How would you teach it to a friend?'];
  }

  // The recap: say it back first, in your own words; then how each question went; what to go over, a row a step; and the
  // key points and the sources, folded. Its one button is what is most worth doing next: the review, the questions left,
  // a part not opened yet, or more practice. The key points open once the student has explained it, so they recall
  // before they read. Where nobody is there to read an explanation it asks for none: the key points are open, and with
  // nothing left to do there is no button.
  function recapStep() {
    const step = makeStep({ kind: 'recap', id: 'recap', title: 'Recap', acts: true });
    step.build = () => {
      const c = step.c;
      const gap = leftOutNote(lesson.blocks.length);
      const tally = el('p', { className: 'tally' });
      const look = el('div', { className: 'look-again' });

      // Explaining it back, for Claude to check against the sources. What became of the message takes the place of the
      // line beside the button, so nothing moves.
      const words = el('textarea', { id: 'explain-text', rows: 3, dir: 'auto', placeholder: 'Two or three sentences' });
      words.setAttribute('aria-labelledby', 'explain-title explain-goal');
      const wordsFull = holds(words, HOLDS.explanation);
      const send = el('button', { type: 'button', className: 'btn' }, icon('ask'), ALONE ? 'Open in Claude' : 'Send to Claude');
      const sent = el('p', { className: 'small-note', ariaLive: 'polite' }, ALONE ? 'It opens in a new tab, where Claude checks it against the sources.' : 'Claude checks it against the sources and answers in the chat.');
      const points = keyPoints();
      const keys = points.length ? el('details', { className: 'key-points', open: !MAY_ASK }, el('summary', {}, 'Key points'), el('ul', {}, ...points.map((p) => el('li', {}, rich(p))))) : null;
      const sendIt = async () => {
        const text = words.value.trim();
        if (!text) {
          noteOn(sent, 'Write a few sentences first.');
          return words.focus();
        }
        if (keys) keys.open = true; // recalled: now the key points
        const what = isSet()
          ? `Here is how I solve problems on ${subject()}, in my own words.`
          : lesson.goal
            ? `My goal in this lesson on ${lesson.topic} was ${closed(quoted(plain(lesson.goal)))}\n\nHere is my answer, in my own words.`
            : `Here is my explanation of ${lesson.topic}, in my own words.`;
        const message = `${what}\n\n${text}\n\nPlease check it against the sources. Say what I got right and what is missing or wrong, then ask me one question that makes me think. Don't rewrite it for me.`;
        await post([{ type: 'text', text: ALONE ? withSources(message, brief.sources, new Set(lesson.blocks.flatMap((b) => b.sources ?? []))) : message }], sent);
      };
      send.addEventListener('click', sendIt);
      // Ctrl or Cmd+Enter sends it, rather than pressing the recap's main button; once, however long it is held.
      words.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        if (!e.repeat) sendIt();
      });
      const explain = el(
        'section',
        { className: 'explain-back' },
        el('h3', { id: 'explain-title' }, 'Explain it in your own words'),
        el('p', { className: 'recap-goal', id: 'explain-goal' }, ...goalAsked()),
        words,
        wordsFull,
        el('div', { className: 'inline-acts' }, send, sent),
      );
      explain.setAttribute('aria-labelledby', 'explain-title');

      // Pages of which it read only what the search showed (extract): said once, of all the web pages or of some by number.
      const partlyRead = () => {
        const web = brief.sources.filter((s) => !isYours(s));
        const some = web.filter((s) => s.extract === true).map((s) => s.id);
        if (!some.length) return '';
        if (some.length === web.length) return 'Of the web pages it read only the parts that a search shows. ';
        const runs = []; // 1, 2, 3 and 7 are 1 to 3 and 7
        for (const id of some.sort((a, b) => a - b)) if (runs.at(-1)?.[1] === id - 1) runs.at(-1)[1] = id;
          else runs.push([id, id]);
        const said = runs.flatMap(([a, b]) => (b - a > 1 ? [`${a} to ${b}`] : b > a ? [a, b] : [a]));
        return `Of ${some.length === 1 ? 'source' : 'sources'} ${[said.slice(0, -1).join(', '), said.at(-1)].filter(Boolean).join(' and ')} it read only the parts that a search shows. `;
      };
      const sources = el(
        'details',
        { className: 'srcs' },
        el('summary', {}, `Sources (${brief.sources.length})`),
        el('p', { className: 'small-note' }, `Written by the AI from these sources. ${partlyRead()}${MAY_ASK ? 'Ask if something looks wrong.' : ''}`.trim()),
        el(
          'ol',
          { id: 'sources' },
          ...brief.sources.map((s) => {
            // A part may be called what it is about ("Strong and weak"): then its name has said it.
            const named = isYours(s)
              ? [yours(s.type, [s.part]), ...(s.title.toLowerCase() === s.part.toLowerCase() ? [] : [' · ', rich(s.title)])]
              : [sourceLink(s), el('span', { className: 'host' }, ` · ${s.type} · ${new URL(s.url).hostname.replace(/^www\./, '')}`)];
            return el('li', { id: `source-${s.id}`, value: s.id }, ...named, s.note ? el('br') : null, s.note ? el('span', { className: 'note' }, rich(s.note)) : null);
          }),
        ),
      );
      c.body.append(...[gap, MAY_ASK && explain, tally, look, el('div', { className: 'folds' }, keys, sources)].filter(Boolean));

      // How the lesson went, in a line: each kind of check, the review, and Try it's counts against their targets.
      const results = () => {
        const met = [...outcomes.values()];
        const r = [...reviewed.values()];
        const count = (kind) => met.filter((o) => o.kind === kind);
        const counted = tried();
        return ['quiz', 'practice', 'code', 'algorithm']
          .map((kind) => [kind, count(kind)])
          .filter(([, list]) => list.length)
          .map(([kind, list]) => `${list.filter((o) => o.right).length} of ${plural(list.length, { quiz: 'question', practice: 'practice problem', code: 'code exercise', algorithm: 'algorithm problem' }[kind])} right first time`)
          .concat(r.length ? [`${r.filter((x) => x.right).length} of ${r.length} right in the review`] : [])
          .concat(shortTest && !shortTest.exam.running() ? [`${shortTest.exam.score('me')} in a short test on new cases`] : [])
          .concat(counted.map((s) => `${s.tries.rounds.join(', then ')} of ${s.tries.count} tries worked${counted.length > 1 ? ` on step ${blockSteps().indexOf(s) + 1}` : ''}, and my target was ${s.tries.target}`))
          .join('. ');
      };
      // What the student did with one the first time, as they say it to Claude ("where I answered “12”") and as its row
      // says it to them ("You said “12”."): they skipped it (the row's mark says so), or had no Python to check it with, or
      // gave an answer, a guess or a prediction. For code they changed or wrote, it is what that code did when it was first
      // checked.
      const SAID = 160;
      const didWith = ({ key, b, kind, o }) => {
        if (!o) return !askedKeys.has(key) ? ['which I skipped', ''] : askedKeys.get(key) ? ['which I sent you to check', 'You sent it to Claude to check.'] : ['which I couldn’t check without Python', 'It couldn’t be checked without Python.'];
        if (o.stopped) {
          const how = o.stopped === 'time' ? 'ran too long and was stopped' : 'stopped with an error';
          return [`where my code ${how}`, `Your code ${how}.`];
        }
        if (o.said == null) return ['where I saw the answer first', 'You saw the answer first.'];
        // What a program prints is lines in an order.
        const next = FROM_RIGHT.test(o.said) ? ' ← ' : ' → ';
        // Up to so many letters of it: a message has room for more than the row.
        const said = (max) => quoted(clip(String(o.said).trim().replace(/\s*\n\s*/g, kind === 'code' ? next : ' ').replace(/\s+/g, ' '), max));
        if (kind !== 'code') return [`where I answered ${said(SAID)}`, o.right ? `You said ${said(80)}, which is right, but you weren’t sure.` : `You said ${closed(said(80))}`];
        // A short one stays whole in the row.
        const whole = (lines) => closed(lines.split(next).map((line) => (line.length > 16 ? line : line.replaceAll(' ', '\u00a0'))).join(next));
        if (b.task === 'predict') return [`where I predicted ${said(SAID)}`, `You predicted ${whole(said(80))}`];
        const printed = (max) => (String(o.said).trim() ? said(max) : 'nothing');
        return [`where my code printed ${printed(SAID)}`, `Your code printed ${whole(printed(80))}`];
      };
      const NOUN = { quiz: 'Question', practice: 'Problem' };
      // What there is to come back to, the lesson's and then the short test's, each with what the student did there, for practice
      // and a test aimed at it: the three lists (backList), each in words, or '' for none.
      const toAim = () => {
        const where = ({ b, i, kind, q }) => {
          const s = blockSteps().find((x) => x.block === b);
          const which = itemKeys(b).length > 1 ? `, ${NOUN[kind].toLowerCase()} ${i + 1}` : '';
          return `step ${blockSteps().indexOf(s) + 1}, ${quoted(s.title)}${which}${ALONE && q ? ` (${quoted(clip(q.q, 160))})` : ''}`;
        };
        const inReview = ({ key, o }) => (reviewed.get(key)?.right !== false ? '' : `, ${o?.right ? 'right but unsure, ' : ''}and missed ${leftToClaude(key) || o?.right ? '' : 'again '}in the review`);
        const first = backLists(missedFirst().map((item) => ({ list: backList(item), says: `${where(item)}, ${didWith(item)[0]}${inReview(item)}` })));
        const then = backLists((shortTest?.exam.missed() ?? []).map(({ i, state, list, said }) => ({ list, says: `${where(shortTest.list[i])}, on a new case, ${state === 'open' ? 'which I left open' : `where I answered ${quoted(clip(said, SAID))}${state === 'decide' ? ', which may mean the same as the answer' : ''}`}` })));
        const some = (list) => {
          const [of, more] = [first[list], then[list]];
          const each = [...of.slice(0, 4), ...more.slice(0, 4)];
          const left = of.length + more.length - each.length;
          return [...each.map((x, i) => `${i ? 'Also ' : ''}${ended(x.says)}`), left ? `And ${left} more.` : ''].filter(Boolean).join(' ');
        };
        return Object.fromEntries(Object.keys(first).map((list) => [list, some(list)]));
      };
      const skill = brief.kind === 'skill';
      step.testAsk = () => testAsk({ ...toAim(), results: results(), alone: ALONE });
      c.outcome = () => ({ text: results() || 'nothing answered yet', state: 'ok' });
      // Ask is about the whole lesson: how it went, and the steps with something still to put right.
      c.asks = () => {
        const having = (which) => blockSteps().filter((s) => itemKeys(s.block).some(which));
        const named = (list) => list.slice(0, 4).map((s) => `step ${blockSteps().indexOf(s) + 1}, ${quoted(s.title)}`).join(', and ');
        const again = having((key) => owed(key) && !unchecked(key));
        const [still, open] = [named(again), named(having(unchecked))];
        return { about: sentences(results() && `Here are my results. ${results()}.`, still && `I still have to put right ${still}.`, open && `Python didn’t load, so nobody has checked ${open}.`), list: recapAsks(again.length > 0, isSet(), skill ? undefined : step.testAsk()) };
      };

      // What the button does, the most useful first.
      const review = () => {
        addReviews();
        progress();
        const k = steps.findIndex(waitingCard);
        if (k >= 0) jump(k);
      };
      const answerLeft = () => {
        const s = blockSteps().find((x) => x.built && itemKeys(x.block).some(isLeft));
        if (s) jump(steps.indexOf(s));
      };
      const practise = () => post([{ type: 'text', text: practiceAsk({ on: subject(), ...toAim(), results: results(), alone: ALONE }) }], tutorNote(step.cell.querySelector(':scope > .acts')));

      // The short test, where the lesson has the questions for one, until it is handed in; else a test from Claude.
      const isHere = () => (shortTest ? shortTest.exam.running() : unseen().length >= FEWEST);
      const test = () => (isHere() ? openShort() : askForTest(c.acts));
      const FOOT = { test: ['Test me', test], practise: ['Practise more', practise] };
      const ways = waysFor(c, () => [...missedFirst(surest).map((item) => ({ list: backList(item), q: questionIn(item), rank: rankOf(item) })), ...(shortTest?.exam.toComeBack() ?? [])]);
      const second = Object.fromEntries(Object.entries(FOOT).map(([key, [words, press]]) => [key, on(btn(words), press)]));
      // The short test, a press away for as long as the lesson is open: how it went; and before it is handed in how long it is,
      // where the card's foot has other things to offer first.
      const handedIn = () => Boolean(shortTest && !shortTest.exam.running());
      const sizeLeft = () => (shortTest?.exam.answered() ? `${shortTest.exam.answered()} of ${shortTest.list.length} answered` : (shortTest ?? shortOne()).size);
      const shortRow = () => {
        const to = el('button', { type: 'button', className: 'btn-row', title: handedIn() ? 'See how it went' : 'Take it now' }, el('span', { className: 'n' }, icon('flag')), el('span', { className: 'words' }, el('span', { className: 't' }, 'Short test'), el('span', { className: 'caption' }, handedIn() ? shortTest.exam.score() : sizeLeft())));
        to.dataset.step = 'short-test';
        on(to, openShort);
        return el('ul', {}, el('li', {}, to));
      };

      // What a step's row says under its name: what the student did with the one still to put right, the first time and in
      // the review, or which those are where there are several; else the step's own line, once it was opened, unless it
      // only says "not tried" again.
      const lineFor = (s, owing) => {
        const noun = itemKeys(s.block).length > 1 ? NOUN[s.block.type] : '';
        if (owing.length > 1) return `${noun}s ${owing.map((item) => item.i + 1).join(', ').replace(/, (\d+)$/, ' and $1')}`;
        if (!owing.length) {
          const text = s.built && s.seen ? lineOf(s).text : '';
          return /^not (?:tried|run yet)$/.test(text) ? '' : text.replace(/^./, (letter) => letter.toUpperCase());
        }
        const did = [didWith(owing[0])[1], reviewed.has(owing[0].key) ? 'Missed in the review.' : ''].filter(Boolean).join(' ');
        return noun ? [`${noun} ${owing[0].i + 1}`, did].filter(Boolean).join('. ') : did;
      };
      // A row for a step to go over: its number and name, that line, and how it went. Where something is still to put
      // right it gives another go at it, fresh (retry); any other row opens its step.
      const row = (s) => {
        const owing = items().filter((item) => item.b === s.block && owed(item.key));
        const line = lineFor(s, owing);
        const [kind, word] = RESULT[lineOf(s).state];
        const printed = owing.length > 0 && s.block.type === 'code'; // as it was printed: "open 2 → close 2" is no formula
        const left = owing.length > 0 && owing.every((item) => !item.o && !reviewed.has(item.key));
        const said = !left ? word : askedKeys.has(owing[0].key) ? capital(askedWord(owing[0].key)) : 'Skipped';
        const to = el(
          'button',
          { type: 'button', className: 'btn-row', title: owing.length ? 'Try again' : `Go to step ${s.label}` },
          el('span', { className: 'n' }, s.label),
          el('span', { className: 'words' }, el('span', { className: 't' }, rich(s.title)), line ? el('span', { className: 'caption' }, printed ? line : rich(line)) : null),
          kind ? el('span', { className: `result ${kind}` }, icon(SIGN[kind]), said) : null,
        );
        to.dataset.step = s.id;
        to.addEventListener('click', () => (owing.length ? retry(s) : jump(steps.indexOf(s))));
        return el('li', {}, to);
      };
      const rows = (title, list) => {
        if (!list.length) return [];
        const shown = list.slice(0, 3);
        return [el('h3', { className: 'eyebrow' }, title), el('ul', {}, ...shown.map(row)), list.length > shown.length ? el('p', { className: 'caption' }, `and ${list.length - shown.length} more`) : null].filter(Boolean);
      };

      // Counted afresh whenever a result changes: steps can be done in any order, and come back to.
      step.refresh = () => {
        // Each question, problem and code exercise in one count, by what became of it (a lucky guess is not sure, until
        // the review shows it known), each count with its words. The space after each keeps a screen reader from running
        // the numbers together.
        const all = lesson.blocks.flatMap(itemKeys);
        const became = (key) => {
          const state = itemState(key);
          if (state !== 'unsure') return rightLater(key) ? 'later' : state;
          return reviewed.has(key) ? 'told' : outcomes.has(key) ? state : askedKeys.has(key) ? 'asked' : 'skipped';
        };
        const part = (state, mark, said) => {
          const n = all.filter((key) => became(key) === state).length;
          return n ? el('span', { className: 'got' }, mark, el('b', {}, String(n)), ` ${said} `) : null;
        };
        tally.replaceChildren(
          ...[
            part('ok', disc('right', 'track'), 'correct'),
            part('miss', disc('wrong', 'track'), 'not quite'),
            part('unsure', disc('unsure', 'track'), 'not sure'),
            part('skipped', disc('unsure', 'track'), 'skipped'),
            part('asked', disc('unsure', 'track'), 'not checked here'),
            part('later', icon('redo'), 'answered right in the review'),
            part('told', icon('redo'), 'explained in the review'),
            part('todo', track(['todo']), 'not tried'),
            ...triesTally(),
          ].filter(Boolean),
        );
        // Still to put right (or, for a step without questions, missed or not sure); then what was not tried, the
        // checks first.
        const marked = blockSteps().map((s) => [s, lineOf(s).state]);
        const again = marked.filter(([s, state]) => (itemKeys(s.block).length ? itemKeys(s.block).some(owed) : state === 'miss' || state === 'unsure'));
        const untried = marked.filter(([, state]) => state === 'todo').map(([s]) => s);
        const check = (s) => s.acts || itemKeys(s.block).length > 0; // algorithm practice is a check too
        const waiting = steps.filter(waitingCard).length + missedItems().filter((it) => !steps.some((s) => s.kind === 'review' && s.key === it.key)).length;
        const left = blockSteps().filter((s) => s.built).flatMap((s) => itemKeys(s.block)).filter(isLeft).length;
        // Straight to the recap past questions never opened, or a test with a miss or a skip: on from the first step not opened,
        // which teaches what was missed.
        const taught = all.every((key) => ['ok', 'todo', 'asked'].includes(became(key)));
        const ahead = !taught || blockSteps().some((s) => !s.seen && check(s)) ? blockSteps().find((s) => !s.seen) : null;
        const todo = waiting ? [`Review the ${waiting}`, review] : left ? [`Answer the ${left} you left`, answerLeft] : ahead ? [`Go to step ${ahead.label}`, () => jump(steps.indexOf(ahead))] : null;
        const aims = new Set([...missedFirst().map(backList), ...(shortTest?.exam.missed() ?? []).map(({ list }) => list)]);
        ways.sync();
        const { main, beside } = footOf({ left: Boolean(todo), missed: aims.size > 0, here: isHere(), set: isSet(), back: ways.offers(), skill });
        // Drawn again only when what they show changes, so a press on one of them is not lost. From a row that goes, the
        // keyboard goes on to the main button.
        const held = look.contains(document.activeElement);
        const offersTest = !todo && !skill && isHere() && main !== 'test' && beside !== 'test';
        fill(look, [...rows('Go over these', again.map(([s]) => s)), ...rows('Not done yet', [...untried.filter(check), ...untried.filter((s) => !check(s))]), ...(handedIn() || offersTest ? [shortRow()] : [])]);
        c.primary(...(todo ?? (main === 'back' ? [ways.label(), ways.press] : FOOT[main])));
        if (main === 'back' && ways.isOpen()) c.gate('Pick one', ways.first());
        c.secondary(second[beside]);
        c.acts.hidden = !todo && !MAY_ASK;
        // A test that is here is short, and starts at once. The rest goes to Claude.
        if (main === 'test') c.aside(sizeLeft());
        else if (ALONE && !todo) c.aside(LEAVING);
        else if (main === 'practise' && aims.size) c.aside(aims.has('missed') ? 'On what you missed' : aims.has('unsure') ? 'On what you weren’t sure of' : 'On what wasn’t checked', { ifRoom: true }); // beside Test me, which sounds much like it
        if (held) c.refocus();
      };
      step.refresh();
    };
    return step;
  }

  // What an item asked, to say it again another day. Code and a run have no question of their own: their name, and their task.
  const questionIn = ({ b, q }) => q?.q ?? (b.type !== 'code' || !b.prompt ? titleOf(b) : b.title ? { name: b.title, task: b.prompt } : b.prompt);
  // The ways back tomorrow, for the last card c. toAsk(): the questions to come back to, each { list, q, rank }: in which list
  // (backList), and which come first there, the surest mistake (0). Nothing on a page of its own, which doesn't know its research,
  // nor in a lesson from before the results named it.
  const waysFor = (c, toAsk) => {
    const lists = () => Object.fromEntries(Object.entries(backLists(toAsk())).map(([list, each]) => [list, each.sort((x, y) => x.rank - y.rank).map(({ q }) => q)]));
    return waysBack(c, {
      el, btn, on, icon, eyebrow, takesText, post, say, noteOn,
      host: () => host,
      given: () => (research && !ALONE && (toAsk().length || isSet()) ? { topic: subject(), research, ...lists(), local: onlyHere } : null),
      days: () => (isSet() && !toAsk().length ? 3 : 1),
      show: (part) => inView(() => showWithActs(part)),
      sent: (part) => !inlineInChat() && inView(() => showWithActs(part)), // in the chat, that moves to Claude's answer
      changed: () => c.step.refresh?.(),
      held: (list, open) => (offering = open ? list : offering === list ? null : offering),
      box: () => $('tutor'),
      free: keepBox,
    });
  };

  // ---- A short test at the lesson's end ----------------------------------------------------------------------------
  // Its questions are the lesson's new cases (variantOf) that nobody has seen yet: the review asks one only in place of a
  // question that was missed. They are here already, so it opens at once, where a test from Claude has to be written first.
  const FEWEST = 4;
  const MOST = 8;
  const unseen = () => (isSet() ? [] : items().filter(({ key, q }) => q?.again && !ofLesson().some((s) => s.kind === 'review' && s.key === key)));
  function shortOne() {
    // One of each step in turn, so that no question says what the next one is about.
    const all = unseen();
    const turn = (item) => all.filter((x) => x.b === item.b).indexOf(item);
    const list = [...all].sort((x, y) => turn(x) - turn(y)).slice(0, MOST);
    const questions = list.map((item) => variantOf(item.q));
    const topics = blockSteps().map((s) => ({ name: s.title, step: s.label, of: list.flatMap((item, i) => (item.b === s.block ? [i] : [])) })).filter((x) => x.of.length);
    return { list, questions, topics, size: `${plural(list.length, 'question')} · about ${minutesSaid(examSeconds(questions))} min` };
  }
  function openShort() {
    if (!shortTest) {
      const { list, questions, topics, size } = shortOne();
      const made = examSteps({ questions, topics }, examKit({ size, view: (i) => viewFor(cards[i].c, list[i].b, questions[i], list[i].i, { again: true, fresh: true }), sources: (i) => list[i].b.sources, short: { back: leaveShort, more: askForTest } }));
      const cards = made.steps;
      shortTest = { exam: made, list, size, page: { steps: cards, at: 0, place: newPlace() } };
    }
    const { page, exam: made } = shortTest;
    exam = made;
    nameView();
    lessonPage = turnTo(page, made.running() ? page.at : page.steps.length - 1);
  }
  // Back to the lesson, which waits as it was: to its last card, or to the step with the question whose new case was number i in
  // the test. That question is on its card then, and not the one the step was left on.
  function leaveShort(i = null) {
    const back = lessonPage;
    const item = shortTest.list[i];
    const to = back.steps.findIndex((s) => (item ? s.kind === 'block' && s.block === item.b : s.kind === 'recap'));
    exam = lessonPage = null;
    nameView();
    back.steps[to].c?.turnBack?.(item?.i);
    for (const s of back.steps) s.c?.redraw?.(); // each says how its new cases went
    shortTest.page = turnTo(back, to);
  }
  // The same short test afresh: its answers go, the lesson's stay.
  function clearShort() {
    const back = lessonPage;
    shortTest = null;
    openShort();
    lessonPage = back;
  }
  // Another list of steps takes the page, open on its step k. Gives back the one that goes, as it was.
  function turnTo(page, k) {
    closeAsk();
    closePanel({ back: false });
    for (const s of steps) s.c.leave?.();
    freeParts();
    const left = { steps, at, place };
    ({ steps, place } = page);
    at = paced ? -1 : k;
    drawn = new WeakMap(); // the lists are drawn afresh: their buttons go to the steps they were drawn from
    $('steps').replaceChildren(...steps.map((s) => s.row));
    for (const s of steps) s.c.repaint?.(); // the page's look may have changed while they were away
    if (paced) go(k);
    else {
      showAll();
      workOn(k);
      progress();
      bringUp();
      focusStep(steps[k]);
      sayStep();
    }
    return left;
  }
  // A test from Claude, asked for in the chat as Ask's first question on the last card asks for it.
  function askForTest(from) {
    const [words, more] = ofLesson().find((s) => s.kind === 'recap').testAsk();
    askTutor(sentences(words, more), steps[at], from);
  }
  // What the student's own notes get wrong, for a test's results: each with where it stands and what shows it. A page of a
  // server from before has none.
  function toChange() {
    const list = (Array.isArray(brief.corrections) ? brief.corrections : []).filter((x) => typeof x?.text === 'string' && Array.isArray(x.sources));
    if (!list.length) return null;
    const types = [...new Set(list.flatMap((x) => x.sources.map(sourceOf).filter(isYours).map((s) => s.type)))];
    return { title: `What to change in your ${types.join(' and ') || 'notes'}`, list: list.map((x) => ({ text: x.text, cites: () => cites(x.sources) })) };
  }
  // What a test's cards are made with (examview.js).
  const examKit = (own) => ({
    el, btn, on, track, rich, plain, makeStep, jump, progress, fill, post, tutorNote, say, tell, build,
    subject: lesson.topic,
    paced: () => paced,
    isOpen: (step) => steps[at] === step,
    leaves: LEAVING,
    ...own,
  });

  function advance(step) {
    if (!paced || steps.indexOf(step) !== at) return;
    onward();
  }
  // The steps Continue goes through after step k: the rest in order, or on the test path only the checks, then the
  // review cards still waiting (not ones over, as after a retry from the recap) and the recap.
  const pathFrom = (k) => steps.slice(k + 1).filter((s) => (s.kind === 'block' ? !testPath || TESTS.has(s.block.type) : s.kind !== 'review' || waitingCard(s)));
  // On to the next step on the path. Past the last block (or check), a review card goes in for each one missed, skipped
  // or guessed, before the recap.
  function onward() {
    if (steps[at]?.kind === 'intro') testPath = false; // Start: every step, in order
    if (pathFrom(at)[0]?.kind === 'recap') addReviews();
    const next = pathFrom(at)[0];
    if (next) go(steps.indexOf(next));
  }
  // A review card, before the recap, for each one missed, skipped or guessed that has none yet: at the end of the lesson,
  // and again for any missed since. In the whole lesson they show at once.
  function addReviews() {
    const recap = steps.find((s) => s.kind === 'recap');
    const here = steps[at];
    const carded = new Set(steps.filter((s) => s.kind === 'review').map((s) => s.key));
    const added = missedItems()
      .filter((item) => !carded.has(item.key))
      .map((item) => {
        const step = reviewStep(item);
        steps.splice(steps.indexOf(recap), 0, step);
        $('steps').insertBefore(step.row, recap.row);
        return step;
      });
    if (here) at = steps.indexOf(here); // the cards go in before the recap: the student stays where they are
    if (paced) return;
    for (const step of added) {
      build(step);
      step.row.dataset.state = 'now';
    }
  }
  // Another go, from the recap, at a step's questions still to put right: a fresh review card for each, in place of one
  // that is over (answered or skipped there), and the first of them opens. Answering it counts as any review does.
  function retry(s) {
    const keys = itemKeys(s.block).filter(owed);
    for (const key of keys) {
      const old = steps.find((x) => x.kind === 'review' && x.key === key);
      const over = old && (reviewed.has(key) || old.skipped);
      reviewed.delete(key);
      if (over) swapStep(old, reviewStep(items().find((item) => item.key === key)));
    }
    addReviews(); // a card for any that has none yet
    progress();
    jump(steps.findIndex((x) => x.kind === 'review' && keys.includes(x.key)));
  }
  // A step gives its place to a new one: in the list of steps, and on the page.
  function swapStep(old, fresh) {
    steps[steps.indexOf(old)] = fresh;
    keepBox(old.row);
    old.row.replaceWith(fresh.row);
    if (paced) return;
    build(fresh);
    fresh.row.dataset.state = 'now';
  }

  // After anything that changes a result: every step's mark and the recap follow, wherever the student is and whichever
  // view is on.
  function progress() {
    for (const s of steps) {
      if (!s.built) continue;
      setState(s);
      s.c.redraw?.();
    }
    if (lesson) {
      drawSteps();
      showNext(); // a miss or a skip can put the review next
    }
    steps.find((s) => (s.kind === 'recap' || s.kind === 'results') && s.built)?.refresh();
    keepIt();
  }

  function addStep(step) {
    steps.push(step);
    $('steps').append(step.row);
  }

  function build(step) {
    if (step.built) return;
    step.built = true;
    try {
      step.build();
    } catch (err) {
      cannotShow(step, err);
    }
    setState(step);
  }
  // A step that throws while it is drawn keeps its heading and says it couldn't be shown; Continue still moves on, and
  // the model hears what was left out and why, so Claude can teach it in the chat. part: where only this much of the card
  // is gone, and the rest of it goes on.
  function cannotShow(step, err, part = null) {
    console.error(err);
    const c = step.c;
    const note = el('div', { className: 'left-out' }, el('p', {}, `This part couldn’t be shown on this page.${askAbout('it')}`));
    if (part) part.replaceWith(note);
    else {
      const kept = c.body.querySelector(':scope > .left-out'); // the blocks left out before it
      c.body.replaceChildren(...(kept ? [kept] : []), note);
      c.clear();
      c.secondary();
      c.primary('Continue');
      c.asks = () => ({ about: 'It couldn’t be shown on my screen.', list: UNSHOWN_ASKS });
      lost.add((step.block ?? step.of)?.id); // nothing in it is left to answer
      c.setOutcome('couldn’t be shown', 'unsure');
    }
    notShown.push(`${step.block ? `block "${step.block.id}" (${step.block.type})` : `the ${step.kind} card`}: couldn’t be shown on this page: ${err?.message ?? err}`);
    tellHost();
  }

  // Marks every step done, open or waiting, and lays out what goes with the open one.
  function go(k, { quiet = false } = {}) {
    // Reaching the recap, however, puts the review cards in first (the recap then counts them).
    if (steps[k]?.kind === 'recap') {
      addReviews();
      k = steps.findIndex((s) => s.kind === 'recap');
    }
    const left = steps[at];
    at = k;
    if (k > 0) started = true;
    if (steps[k].kind === 'recap') testPath = false; // the test is over: Continue goes step by step again
    const step = steps[k];
    if (step !== left) step.again = step.seen;
    if (!step.seen) {
      step.seen = true; // in front of the student now: once they leave it, its line says how it went
      if (step.built) setState(step);
    }
    build(step);
    step.refresh?.();
    steps.forEach((s, j) => {
      if (j !== k) s.c.leave?.(); // what a step left has going (a run that plays) stops
      s.row.dataset.state = j < k ? 'done' : j === k ? 'now' : 'future';
      setState(s);
    });
    showNext();
    drawSteps();
    keepIt();
    closeAsk(); // Ask's list goes with the step it was opened on, and so does that of the ways back
    if (step !== left) offering?.close({ refocus: false });
    // What happened to a message for the tutor goes with the step it came from as that is left. Under a part's own line it
    // stays there: that line is still there when the student is back, and so is the text to copy that it speaks of.
    const box = $('tutor');
    if (!ownLine && box.closest('.step') && box.closest('.step') !== step.row) {
      box.hidden = true;
      $('nb').append(box);
    }
    showAgain = null; // a scroll still to redo was for the step left
    if (step !== left) modeNote(null); // the line about a request turned down goes with the step it was asked on
    window.dispatchEvent(new Event('resize')); // a rig or canvas shown just now measures itself
    if (!quiet) {
      inView(() => land(step));
      focusStep(step);
      sayStep();
      sayLate(step);
      tell({ type: 'step', step: stepName(), block: step.block?.id ?? null });
      if (testPath) step.c?.onTest?.(); // a check that opens on its question there (a run, on its practice)
    }
  }

  function stepName() {
    const step = steps[at];
    if (!step) return null;
    if (step.name) return step.name(); // a test's card
    const n = blockSteps().length;
    if (step.kind === 'intro') return 'goal';
    if (step.kind === 'block') return `${blockSteps().indexOf(step) + 1} of ${n}`;
    return step.kind === 'review' ? reviewName(step).toLowerCase() : 'recap';
  }
  function reviewName(step) {
    const reviews = steps.filter((s) => s.kind === 'review');
    return `Review ${reviews.indexOf(step) + 1} of ${reviews.length}`;
  }

  // What comes next, a link to that step: in the open card's foot while the foot has no other action, where the frame has
  // room for it beside the main button, else under the card. It shows once the way on is open: not on the opening card,
  // which lists the steps, and not while a question is open or missed (a later step's name can give the answer away).
  // Past the last block (or check) that is the review, while something is waiting for it, else the recap. "Next 4 Name"; or
  // "Skip to 4 Name" while there is more to the step the student is on. A review card is called what stands over it, "Review
  // 2 of 3": many have one heading. In the foot it is "More below" first, a button that brings that up, while the foot lies
  // over the end of what the step says; once the student has had that in sight (step.read), no more.
  function showNext() {
    const step = steps[at];
    const next = lesson && step ? pathFrom(at)[0] : null;
    const line = $('next');
    line.hidden = !paced || !next || Boolean(exam) || step.kind === 'intro' || !step.c.goesOn();
    const acts = !line.hidden && ROOMY.matches && step.cell.querySelector(':scope > .acts:has(> .sec:empty)');
    if (acts && line.parentElement !== acts) keepKeys(() => acts.prepend(line));
    else if (!acts && line.previousElementSibling !== $('steps')) keepKeys(() => $('steps').after(line));
    if (line.hidden) return;
    const review = next.kind === 'recap' ? missedItems().filter((item) => !steps.some((s) => s.kind === 'review' && s.key === item.key)) : [];
    const more = Boolean(acts) && goesUnder && !step.read && !step.c.hasMore();
    // While the main button leads through the step's own parts ("Next"), this one, which leaves them, says so.
    $('next-word').textContent = step.c.hasMore() ? 'Skip to' : 'Next';
    $('next-word').hidden = more;
    $('next-num').textContent = !more && next.kind === 'block' ? next.label : '';
    $('next-text').replaceChildren(more ? 'More below' : review.length ? `Review what you ${review.every((item) => backList(item) === 'unsure') ? 'weren’t sure of' : 'missed'}` : next.kind === 'review' ? reviewName(next) : rich(next.title));
    line.title = $('next-text').textContent; // whole, where the line has to cut it
    line.lastElementChild.replaceWith(icon(more ? 'down' : 'arrow'));
    line.classList.toggle('to-more', more);
  }
  $('next').append(icon('arrow'));
  $('next').addEventListener('click', (e) => {
    if (!counts(e)) return; // it can come up under the second of two presses on the main button
    if ($('next').matches('.to-more')) readOn();
    else onward();
  });

  // ---- The steps: every one, to go anywhere ------------------------------------------------------------------------
  // From 600px they are down the side of the card, a button a step: the rail, each number with its mark, whose names come
  // out over the lesson (nameSteps). On a phone the head has a mark for each, all in one button, which opens Contents, in
  // the card's place, where they are in full.
  // drawSteps draws them all, layoutSteps picks what shows, and fitSteps and fitTrack how much of it.
  const ROOMY = matchMedia('(min-width: 600px)');
  const BESIDE = matchMedia('(min-width: 1050px)'); // a drawing stands beside its list
  const SIGNS = { intro: 'goal', review: 'redo', recap: 'flag', results: 'flag' };

  // How a step went, in a mark and a word. Null until something is done there: not started, not tried, not run yet. A step to
  // read, see or watch, and code to run and play with, is done (✓ in a ring) once the student was there. One with
  // something to get right has its result, with "skipped", or how the review went, where that says it better than "not
  // sure"; done in part, it has no mark yet, and its word counts ("1 of 2 tried").
  function wentOf(s) {
    if (s.went) return s.went(); // a test's card, which has no mark until the test is handed in
    const { text, state } = lineOf(s);
    if (state === 'todo' && text.startsWith('not ')) return null;
    const { block, tries } = s;
    const keys = itemKeys(block);
    const said = text.split(' · ');
    const done = { mark: 'done', word: SEEN[block?.type] ?? 'seen' };
    const as = (word) => ({ mark: RESULT[state][0], word });
    if (tries?.rounds.length) return as(`${tries.rounds.at(-1)} of ${tries.count} worked`);
    if (!keys.length) return block?.type === 'flashcards' && state === 'ok' ? as('learnt') : state === 'ok' ? done : as(said.at(-1));
    // A run watched, with its practice still to do.
    if (state === 'todo') return s.c.outcome().state === 'ok' ? done : as(said[0]);
    if (state === 'ok') return block.task === 'run' ? { ...done, word: text } : as(keys.some(rightLater) ? 'right in review' : 'correct');
    if (state === 'miss') return as('not quite');
    const unsure = keys.filter((key) => itemState(key) === state);
    if (unsure.every((key) => reviewed.has(key))) return as('explained');
    if (unsure.every((key) => askedKeys.has(key))) return as(askedWord(unsure[0]));
    return as(unsure.every((key) => skippedKeys.has(key)) ? 'skipped' : 'not sure');
  }

  // The rows of the lists, in order: the goal, each step, the review in one row once anything is to come back, and the
  // recap. key names a row (data-step): the step's id, or '.review', which no step has. mark and word: how it went, the
  // mark null for none; how: all there is to say of that, for the row's tooltip.
  function stepRows() {
    const rows = steps
      .filter((s) => s.kind !== 'review')
      .map((s) => {
        const here = s === steps[at];
        const { text } = lineOf(s);
        const { mark, word } = wentOf(s) ?? { mark: null, word: s.seen ? 'not tried' : 'not started' };
        const row = { key: s.id, n: s.label, sign: SIGNS[s.kind], title: s.title, what: summaryOf(s), here, mark, word, how: s.kind === 'intro' ? '' : text, goes: () => jump(steps.indexOf(s)) };
        // The one they are on says so. Its mark is there if it is a result, or if they have been there before.
        const told = mark && (s.again || mark !== 'done');
        return here ? { ...row, mark: told ? mark : null, word: told ? word : '', how: '' } : row;
      });
    const review = reviewRow();
    if (review) rows.splice(-1, 0, review);
    return rows;
  }
  function reviewRow() {
    if (exam) return null; // what the lesson has to go over is not the test's
    const cards = steps.filter((s) => s.kind === 'review');
    const due = items().filter((item) => comingBack(item.key)).length;
    if (!cards.length && !due) return null;
    // Once all are gone over, the row has the mark of the card that says the most.
    const worst = due ? null : ['miss', 'unsure', 'ok'].flatMap((state) => cards.map(lineOf).filter((line) => line.state === state))[0];
    const what = due ? `${due} to go over` : `${cards.length} gone over`;
    const [mark, word] = worst ? [RESULT[worst.state][0], { miss: 'not quite', unsure: worst.text, ok: 'correct' }[worst.state]] : [null, what];
    const goes = () => {
      addReviews();
      progress();
      const waiting = steps.findIndex(waitingCard);
      jump(waiting >= 0 ? waiting : steps.indexOf(cards[0]));
    };
    return { key: '.review', n: '', sign: SIGNS.review, title: 'Review', what, here: steps[at]?.kind === 'review', mark, word, how: '', due, goes };
  }

  // A row as a button: a chip down the side, a map-row in Contents, which show as much of it as they have room for (CSS).
  // Its name says how the step went, as its mark and its word do; what it has no room for is in the tooltip, and what
  // the step is for is read out after its name.
  const capital = (word) => word.replace(/^./, (c) => c.toUpperCase());
  function stepButton({ key, n, sign, title, what, here, mark, word, how, due, goes }, className) {
    const shown = here ? 'You are here' : !mark && (word === what || word.startsWith('not ')) ? '' : capital(word);
    const button = el(
      'button',
      { type: 'button', className, title: [title, what, how].filter(Boolean).map(plain).join('\n') },
      el('span', { className: 'n' }, n || icon(sign)),
      // The name and the summary read, and are cut, in their own direction, as the lesson wrote them: one in a right-to-left
      // script starts at the right.
      el('span', { className: 't', dir: 'auto' }, rich(title)),
      shown ? el('span', { className: `o ${here || !mark ? '' : mark}`.trim() }, shown) : null,
      what ? el('span', { className: 's', dir: 'auto' }, rich(what)) : null,
      due ? el('span', { className: 'due' }, String(due)) : null,
      mark ? disc(mark) : null,
    );
    button.setAttribute('aria-label', [`${n && !exam ? `Step ${n}, ` : ''}${plain(title)}`, word].filter(Boolean).join(', '));
    button.setAttribute('aria-description', spoken([what, how].filter((line) => line && line !== word).map(plain)));
    button.dataset.step = key;
    button.dataset.how = plain(how ?? '');
    if (here) button.setAttribute('aria-current', 'step');
    button.addEventListener('click', goes);
    return el('li', {}, button);
  }

  // The steps down the side are one list, and Contents another, each one Tab stop: the step you are on, or the one the
  // keyboard went to there since, takes Tab. The arrows, Home and End move between them, and Enter or Space opens a step.
  // Each knows its step (data-step), so the keyboard keeps it when they are drawn again, or when another list shows.
  const lists = [$('chips'), $('map-list')];
  const itemsOf = (list) => [...list.querySelectorAll(':scope > li > button')];
  const itemFor = (list, key) => itemsOf(list).find((b) => b.dataset.step === key) ?? null;
  // Makes a step's button the list's Tab stop, else the step you are on's, else the first, and gives it back.
  function rove(list, key) {
    const items = itemsOf(list);
    const stop = itemFor(list, key) ?? items.find((b) => b.getAttribute('aria-current') === 'step') ?? items[0];
    for (const b of items) b.tabIndex = b === stop ? 0 : -1;
    return stop;
  }
  for (const list of lists) {
    // However the keyboard comes to a step: by the arrows, by a press, or from the page as it opens Contents.
    list.addEventListener('focusin', (e) => rove(list, e.target.dataset.step));
    list.addEventListener('keydown', (e) => {
      const items = itemsOf(list);
      const k = items.indexOf(e.target);
      const to = { ArrowDown: k + 1, ArrowRight: k + 1, ArrowUp: k - 1, ArrowLeft: k - 1, Home: 0, End: items.length - 1 }[e.key];
      if (k < 0 || to === undefined || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      goTo(list, items[Math.max(0, Math.min(items.length - 1, to))]);
    });
  }
  // The keyboard on a step of a list. Down the side, a step cut short of shows first (fitSteps goes by the Tab stop).
  function goTo(list, item, { preventScroll = false } = {}) {
    rove(list, item.dataset.step);
    if (list === $('chips')) fitSteps();
    item.focus({ preventScroll });
  }

  // A box of rows or marks is drawn again only when what it shows changes (the markup it was last given is kept here): a
  // press and the keyboard are left alone while the cards change beside it, as a run that plays does on every move. Drawn
  // again with the keyboard on a step in it, it gives it back to the same step.
  let drawn = new WeakMap();
  function fill(box, nodes) {
    const html = nodes.map((node) => node.outerHTML).join('');
    if (drawn.get(box) === html) return false;
    drawn.set(box, html);
    const kept = box.contains(document.activeElement) ? document.activeElement.dataset.step : undefined;
    keepBox(box);
    box.replaceChildren(...nodes);
    if (kept !== undefined) [...box.querySelectorAll('button')].find((b) => b.dataset.step === kept)?.focus({ preventScroll: true });
    return true;
  }
  function drawSteps() {
    $('segs').hidden = $('bar').inert = !lesson;
    $('ask-btn').hidden = !MAY_ASK || Boolean(exam?.running()); // no help in a test until it is handed in
    if (lesson) {
      const rows = stepRows();
      for (const [list, className] of [[$('chips'), 'chip'], [$('map-list'), 'map-row']]) {
        const kept = list.contains(document.activeElement) ? document.activeElement.dataset.step : undefined;
        if (fill(list, rows.map((row) => stepButton(row, className)))) rove(list, kept);
      }
      if ($('plan')) fill($('plan'), rows.filter((row) => row.n).map(planRow));
      const more = () => el('span', { className: 'more', hidden: true });
      fill($('seg-track'), [more(), ...rows.map(({ here, n, sign, mark }) => (here ? el('span', { className: 'disc now track' }, n || icon(sign)) : mark ? disc(mark, 'track') : el('span', { className: 'slot' }))), more()]);
      $('map-size').textContent = lessonPage ? shortTest.size : sizeOf(lesson);
      const now = steps[at];
      $('map-back-to').textContent = `Back to ${now?.kind === 'block' ? `step ${now.label}` : now?.kind === 'question' ? now.title.toLowerCase() : `the ${now?.kind === 'review' ? 'review' : now?.kind === 'results' && exam.running() ? 'last card' : now?.title.toLowerCase()}`}`;
    }
    layoutSteps();
  }

  // What a step is for, in a line: the lesson's own summary of the block, else a short line made from what the block
  // has (its kind and its size), never a piece cut from its text, and none where that line would only say again what
  // the step's name says. The goal's is the goal itself, and the recap has a line of its own.
  const some = (n, one, many) => (n === 1 ? one : `${n} ${many}`);
  const MADE_UP = {
    note: () => 'One idea to read',
    diagram: () => 'A drawing to look at',
    steps: (b) => `${b.items.length} steps to follow${b.tries ? ', then try it' : ''}`,
    cycle: (b) => `${b.stages.length} stages ${b.loop ? 'that repeat' : 'in order'}`,
    compare: (b) => `${b.columns.length} things side by side`,
    flashcards: (b) => `${some(b.cards.length, 'A card', 'cards')} to recall`,
    quiz: (b) => (b.picture ? 'A guess, then the answer in 3D' : `${some(b.questions.length, 'A question', 'questions')} to ${b.questions.every((q) => q.kind === 'predict') ? 'predict' : 'answer'}`),
    practice: (b) => `${some(b.problems.length, 'A problem', 'problems')} to work out`,
    algorithm: (b) => `${ALGORITHMS[b.algorithm].short.replace(/^./, (c) => c.toUpperCase())}${b.input ? ` on ${b.input.length} numbers` : ''}, one move at a time`,
    rig: () => 'The move in 3D, to watch slowly',
    footage: () => 'Film a try and compare it',
    code: (b) => ({ predict: 'Code to predict, then run', run: 'Code to run and play with', modify: 'Code to change', make: 'Code to write' })[b.task],
  };
  // The words of a line that carry its meaning, each in one form ("pro's" is "pro", a drawing is a diagram, cards are
  // flashcards), without the short words that join the others.
  const SAME = { drawing: 'diagram', drawings: 'diagram', card: 'flashcards', cards: 'flashcards' };
  const JOINING = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'by', 'for', 'and', 'or', 'it', 'its', 'is', 'then', 'that', 's']);
  const meaning = (t) => new Set(words(plain(t)).split(' ').filter((w) => w && !JOINING.has(w)).map((w) => SAME[w] ?? w));
  // A line says again what a name says when every word of one is in the other.
  const restates = (line, name) => {
    const [a, b] = [meaning(line), meaning(name)];
    return a.size > 0 && b.size > 0 && ([...b].every((w) => a.has(w)) || [...a].every((w) => b.has(w)));
  };
  const summaryOf = (s) => {
    if (s.what) return s.what(); // a test's card
    if (s.kind === 'intro') return lesson.goal ?? 'What you will be able to do';
    if (s.kind === 'recap') return MAY_ASK ? 'Say it back in your own words.' : 'How it went, and what to remember.';
    if (s.block.summary) return s.block.summary;
    const line = MADE_UP[s.block.type](s.block);
    return restates(line, s.title) ? '' : line;
  };

  // ---- The steps, by the room the frame has -------------------------------------------------------------------------
  // The columns go by the frame's width alone (CSS). Beside the card there is the rail, with its names over the lesson or
  // without; on a phone neither, nor while there is no lesson.
  let outline = null; // 'strip', the rail, or 'over', its names out over the lesson; null where there is no rail
  function layoutSteps() {
    const had = document.activeElement;
    const roomy = lesson && ROOMY.matches;
    if (!roomy) namesOut = false;
    const mode = !roomy ? null : namesOut ? 'over' : 'strip';
    if (mode) $('nb').dataset.outline = mode;
    else delete $('nb').dataset.outline;
    $('map-btn').title = namesOut ? 'Hide the names' : 'Show the steps by name';
    $('map-btn').setAttribute('aria-expanded', String(namesOut));
    // Contents is a phone's: beside the rail its names are one press away.
    if (mode && panel === 'contents') closePanel();
    fitSteps();
    fitTrack();
    for (const s of steps) s.c.fitLabel();
    keepOn(had);
    if (Boolean(mode) === Boolean(outline)) {
      outline = mode;
      return markStuck();
    }
    outline = mode;
    fit(); // the open card is wider or narrower now, so taller or shorter
  }

  // The names of the steps come out of the rail over the lesson, and nothing under them moves. They come when a mouse stays
  // on the numbers for a moment (POINTED), so not as it passes by; by a press of the tool at the top, or of an end cut
  // short; and with the keyboard on a step. They go once the mouse has left them for a little longer (LEFT), and at once by a
  // press beside them, by Esc, by the tool, by going to a step, and as the keyboard goes on to something else. Put away
  // under the mouse, they come back to it once it has been elsewhere.
  const POINTED = 250;
  const LEFT = 400;
  const TYPED = 'textarea, select, input:not([type="radio"], [type="checkbox"], [type="range"])'; // what is written in
  let namesOut = false;
  let pointer = null; // the mouse on the rail or its names: 'on', or 'done' where they were put away under it
  let byPress = false; // they came by a press, so a press on the card that puts them away does nothing else
  let shutting = false; // that press is under way
  let turning = null; // the timer that brings the names, or takes them away
  const rail = $('ol-box');
  function wait(ms, on) {
    clearTimeout(turning);
    turning = ms === null ? null : setTimeout(nameSteps, ms, on);
  }
  function nameSteps(on) {
    wait(null);
    if (!on && pointer) pointer = 'done';
    if (on === namesOut || (on && !outline)) return;
    namesOut = on;
    byPress = false;
    if (!on) {
      paged = null;
      rove($('chips')); // the rail is round the step they are on again
    }
    layoutSteps();
  }
  const keyOnStep = () => $('chips').contains(document.activeElement) && document.activeElement.matches(':focus-visible');
  rail.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer ??= 'on';
    // On the tool a press opens them: were they to come by themselves there, that press would put them away.
    if (namesOut || $('map-btn').contains(e.target)) wait(null);
  });
  // The wait starts as the mouse itself moves there. One that rests where the page is scrolled, or changes, is over them too,
  // and has not moved.
  rail.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || namesOut || $('map-btn').contains(e.target)) return;
    if (pointer === 'on' && !e.buttons && turning === null) wait(POINTED, true);
  });
  rail.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer = null;
    if (namesOut && !keyOnStep()) wait(LEFT, false);
    else wait(null);
  });
  $('map-btn').append(icon('list'));
  $('map-btn').addEventListener('click', () => {
    nameSteps(!namesOut);
    byPress = namesOut;
  });
  // Names that came by themselves, under a mouse on its way, take no press from the student.
  addEventListener(
    'pointerdown',
    (e) => {
      shutting = byPress && $('steps').contains(e.target);
      if (!rail.contains(e.target)) nameSteps(false);
    },
    true,
  );
  addEventListener(
    'click',
    (e) => {
      const only = shutting && e.detail > 0; // not a key's
      shutting = false;
      if (!only) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  addEventListener('blur', () => nameSteps(false)); // out to the chat
  addEventListener('input', (e) => e.target.matches(TYPED) && nameSteps(false)); // typing, with the mouse left on them
  document.addEventListener('focusin', () => {
    if (keyOnStep()) nameSteps(true);
    else if (namesOut && pointer !== 'on' && !rail.contains(document.activeElement)) nameSteps(false);
  });
  // Where the keyboard was on a step, or on a button that opens them, and that no longer shows, it goes on to the same
  // step in the list that does, else to the button that opens it.
  const toggles = [$('map-btn'), $('segs')];
  const ends = [$('more-up'), $('more-down')];
  const isShown = (part) => Boolean(part?.getClientRects().length);
  function keepOn(had) {
    if (isShown(had) || !(toggles.includes(had) || ends.includes(had) || lists.some((list) => list.contains(had)))) return;
    const list = lists.find((l) => isShown(itemFor(l, had.dataset.step)));
    (list ? rove(list, had.dataset.step) : toggles.find(isShown))?.focus({ preventScroll: true });
  }

  // Which of a row of parts show where they don't all fit: as many as do round part k, with room at each end cut short for
  // what says how many more there are. sizes: each part's, its gap in it; room: what there is; end: what a cut end takes.
  // Gives the first and the last to show.
  function around(sizes, k, room, end) {
    const last = sizes.length - 1;
    const fits = (from, to) => from >= 0 && to <= last && sizes.slice(from, to + 1).reduce((sum, size) => sum + size, (from > 0 ? end : 0) + (to < last ? end : 0)) <= room;
    let [from, to] = [k, k];
    for (;;) {
      // An end reached needs no room to say so, which can make up for the last parts it brings in.
      const up = [from - 1, 0].find((j) => j < from && fits(j, to));
      const down = [to + 1, last].find((j) => j > to && fits(from, j));
      if (up === undefined && down === undefined) return [from, to];
      if (up !== undefined && (down === undefined || k - from <= to - k)) from = up;
      else to = down;
    }
  }
  // The next lot of them, as a page is turned: as many as fit from part k on (by 1), or up to it (by -1), and more before
  // it where the end is reached with room to spare.
  function pageOf(sizes, k, by, room, end) {
    const last = sizes.length - 1;
    const fits = (from, to) => from >= 0 && to <= last && sizes.slice(from, to + 1).reduce((sum, size) => sum + size, (from > 0 ? end : 0) + (to < last ? end : 0)) <= room;
    let [from, to] = [k, k];
    const grow = (way) => {
      for (;;) {
        // An end reached needs no room to say so, as in around().
        const next = (way > 0 ? [to + 1, last] : [from - 1, 0]).find((j) => (way > 0 ? j > to && fits(from, j) : j < from && fits(j, to)));
        if (next === undefined) return;
        if (way > 0) to = next;
        else from = next;
      }
    };
    grow(by);
    grow(-by);
    return [from, to];
  }
  // The steps down the side never scroll in themselves: where they are taller than their room, the ones round the step you
  // are on show, or round the one the arrows moved to (the Tab stop, which so always shows), and at each end cut short a
  // button says how many more there are. While one of them is held down (pressed) they stay as they are: a press is not
  // lost as the frame or the card changes height beside them.
  // After a press on such an end they show the next lot from there (paged: the step it starts at, and which way), until the
  // keyboard goes on out of it or the names go.
  let paged = null;
  let pressed = null;
  addEventListener('pointerdown', (e) => (pressed = e.button === 0 ? e.target.closest('#ol-box button') : null), true);
  addEventListener('click', () => (pressed = null), true); // let go, before what the press does
  rail.addEventListener('click', fitSteps);
  // Let go of somewhere else, held too long on touch, or taken away: no click comes.
  for (const type of ['pointerup', 'contextmenu', 'pointercancel', 'blur']) {
    addEventListener(type, (e) => {
      if (!pressed || (type === 'pointerup' && pressed.contains(e.target))) return;
      pressed = null;
      fitSteps();
    });
  }
  function fitSteps() {
    const items = [...$('chips').children];
    if (!$('nb').dataset.outline || !items.length || pressed) return;
    for (const part of [...items, ...ends]) part.hidden = false;
    const tall = items.map((item) => item.offsetHeight);
    const end = ends[0].offsetHeight;
    const head = $('chips').getBoundingClientRect().top - end - rail.getBoundingClientRect().top;
    const k = items.findIndex((item) => item.firstChild.tabIndex === 0);
    const room = stepsRoom(head + 10 * tall[0]) - head;
    const start = paged ? items.findIndex((item) => item.firstChild.dataset.step === paged.step) : -1;
    let [first, last] = start < 0 ? [0, -1] : pageOf(tall, start, paged.by, room, end);
    if (k < first || k > last) {
      paged = null;
      [first, last] = around(tall, k, room, end);
    }
    items.forEach((item, j) => (item.hidden = j < first || j > last));
    for (const [button, more, where] of [[ends[0], first, 'above'], [ends[1], items.length - 1 - last, 'below']]) {
      button.hidden = !more;
      button.firstChild.firstChild.data = `+${more}`; // the same text node: with a new one, a press on it would be lost
      nameTip(button, `${more} more ${where}`);
    }
    // With the names out a row's tooltip has what they leave out: a line cut short, and how its step went in full.
    for (const { firstChild: row } of items) {
      const cut = [...row.querySelectorAll('.t, .s')].filter((line) => !namesOut || line.scrollWidth > line.clientWidth);
      row.title = [...cut.map((line) => line.textContent), row.dataset.how].filter(Boolean).join('\n');
    }
  }
  // How tall they may be. In the chat the page is as tall as what is in it: as tall as the card beside them, or ten rows
  // (least) beside a shorter one, and no taller than the chat lets the view be. Where the frame has a height of its own,
  // as far as its end.
  function stepsRoom(least) {
    const outside = $('cols').getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle($('nb')).paddingBottom);
    if (!inlineInChat()) return innerHeight - outside;
    return Math.min(Math.max(behind?.height ?? $('cards').offsetHeight, least), (chatCap() || Infinity) - outside);
  }
  // A phone's track is one line: the slots round the step you are on, and how many more there are at each end cut short.
  function fitTrack() {
    const track = $('seg-track');
    const slots = [...track.children];
    if (!slots.length || !isShown(track)) return;
    const [up, down] = [slots.shift(), slots.pop()];
    for (const part of [up, ...slots, down]) part.hidden = false;
    for (const end of [up, down]) end.textContent = `+${slots.length}`;
    const gap = parseFloat(getComputedStyle(track).columnGap);
    const wide = (part) => {
      const { marginLeft, marginRight } = getComputedStyle(part); // a small mark has some, to stand as wide as the others
      return part.getBoundingClientRect().width + parseFloat(marginLeft) + parseFloat(marginRight) + gap;
    };
    const [first, last] = around(slots.map(wide), slots.findIndex((slot) => slot.matches('.now')), track.clientWidth + gap, wide(up));
    slots.forEach((slot, j) => (slot.hidden = j < first || j > last));
    for (const [end, more] of [[up, first], [down, slots.length - 1 - last]]) {
      end.hidden = !more;
      end.textContent = `+${more}`;
    }
  }
  // An end cut short shows the steps it counts, by name. The keyboard goes to the nearest of them.
  for (const end of ends) {
    end.addEventListener('click', () => {
      const items = [...$('chips').children];
      const next = end === ends[0] ? items.findIndex((item) => !item.hidden) - 1 : items.findLastIndex((item) => !item.hidden) + 1;
      const { step } = items[next].firstChild.dataset;
      nameSteps(true);
      byPress = true;
      paged = { step, by: end === ends[0] ? -1 : 1 };
      goTo($('chips'), itemFor($('chips'), step), { preventScroll: true });
    });
  }
  // The room changes with the frame's size, with the card's height, with how much of the bar the tools take, and with what
  // sets how tall a row is: the text, the font, the style and touch. So does where the page is shown.
  addEventListener('resize', layoutSteps);
  addEventListener('resize', showNext); // in the foot or under the card, by the width
  new MutationObserver(layoutSteps).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-display', 'data-style', 'data-touch', 'data-text', 'data-font'] });
  new ResizeObserver(fitSteps).observe($('cards'));
  new ResizeObserver(fitTrack).observe($('segs'));

  // ---- Contents and Settings, in the card's place -------------------------------------------------------------------
  // Settings, and on a phone Contents. One at a time, each a card with a main button that goes back to the step. The open
  // card waits out of sight, with anything it had running stopped, and is back where it was once the panel closes: by its
  // main button, by the button that opened it, by Esc, by Ask, or by going to a step.
  const PANELS = { contents: $('step-map'), settings: $('settings') };
  const openers = () => ({ contents: $('segs'), settings: $('settings-btn') });
  // The page as the card gave its place: how far down its view it was (y), how far down that the card they are on was
  // (top), and how tall the cards were. y is null once the page is to go to the card, wherever it was, and in a chat that
  // has the frame as tall as the page: it scrolls the frame, out of the page's sight.
  let behind = null;
  const cardTop = () => steps[at].row.getBoundingClientRect().top;
  const forCard = []; // what goes on once the card has its place back
  const cardBack = () => panel && new Promise((go) => forCard.push(go));
  function openPanel(name) {
    const due = inlineInChat() && Math.abs(frameOff()) > 1; // the chat has yet to fit the frame to the card
    closeAsk();
    if (name === 'settings') askFirst(false);
    if (!panel) {
      const inside = !inlineInChat() || document.documentElement.scrollHeight > innerHeight + 1;
      behind = { y: inside ? scrollY : null, top: cardTop(), height: $('cards').offsetHeight };
      for (const s of steps) s.c.leave?.({ covered: true });
    }
    panel = name;
    placePanels();
    // It opens at its top, with its heading in view: Contents with the step you are on.
    const first = name === 'settings' ? $('settings-h') : rove($('map-list'));
    first.focus({ preventScroll: true });
    inView(() => {
      scrollTo(0, 0);
      if (inlineInChat()) toScreen(first);
      else showPart(first);
    }, { due });
  }
  // back: the page goes back to where it was, by the card, which may be laid out for another width or view by now; else what
  // closes it takes the page somewhere itself. Where that is not known (y), the step is at the page's top, and the whole
  // lesson has the card they are on up. The chat may have scrolled past the step meanwhile, to the end of the panel: it comes
  // back onto the screen as a step that opens does (land).
  // The keyboard leaves it first: what closes it says where that goes on, and not to the same step in the rail (keepOn).
  function closePanel({ back = true } = {}) {
    if (!panel) return;
    const { y, top } = behind;
    if (PANELS[panel].contains(document.activeElement)) document.activeElement.blur();
    panel = behind = null;
    placePanels();
    fit(); // the card may have changed behind it
    for (const go of forCard.splice(0)) go();
    if (steps[at]) sayLate(steps[at]); // none as the lesson is cleared
    if (!back) return;
    const goesTo = () => (y ? scrollY + cardTop() - top : 0);
    if (paced) inView(() => land(steps[at], goesTo()));
    else if (y === null) bringUp();
    else inView(() => scrollTo(0, goesTo()));
    place.read = null; // the page moved, and not the student (follow)
  }
  function placePanels() {
    for (const [name, box] of Object.entries(PANELS)) box.hidden = name !== panel;
    $('cards').hidden = panel !== null;
    $('settings-btn').setAttribute('aria-expanded', String(panel === 'settings'));
    $('segs').setAttribute('aria-expanded', String(panel === 'contents'));
    layoutSteps();
  }
  // Closed by the button that opened it or by Esc: the keyboard goes back to that button if it was in the panel, or on
  // nothing.
  function putAway() {
    const [card, opener] = [PANELS[panel], openers()[panel]];
    const lost = card.contains(document.activeElement) || document.activeElement === document.body;
    closePanel();
    if (lost) opener.focus({ preventScroll: true });
  }
  // Closed by its main button: on with the step.
  function backToStep() {
    closePanel();
    focusStep(steps[at]);
  }
  const toggle = (name) => (panel === name ? putAway() : openPanel(name));
  $('segs').addEventListener('click', () => toggle('contents'));
  $('settings-btn').addEventListener('click', () => toggle('settings'));
  for (const id of ['map-back', 'settings-done']) {
    $(id).querySelector('.kbd').append(icon('enter'));
    $(id).addEventListener('click', backToStep);
  }

  // ---- The whole lesson: where the student is -----------------------------------------------------------------------
  // With every card open, "you are here" is the card the student picked (its row or its number), or pressed or typed in,
  // and as they scroll, the one they are reading. A card is seen once they scroll down past it, or stay on it to read it
  // (READS); one not seen yet is not marked done (lineOf). What takes the page past a card without them does not count:
  // the page bringing a card up, the way back up the page, a key that goes to its other end at once, a chat that scrolls
  // by itself.
  const READS = 5000; // a card they stay on for 5 seconds is one they read
  // The student is on step k now. theirs: they went there, and not the chat, scrolling by itself.
  function moveTo(k, theirs = true) {
    const [t, left] = [performance.now(), steps[at]];
    if (t - place.since > READS) {
      left.seen = true;
      if (left.kind !== 'intro' && left.kind !== 'recap') place.returnTo = left;
    }
    steps[k].again = steps[k].seen;
    [at, place.since] = [k, theirs ? t : Infinity];
    modeNote(null); // a line about the view was for the step left
  }
  $('steps').addEventListener('focusin', ({ target }) => (place.keysOn = steps.find((s) => s.row.contains(target)) ?? null));
  const tellStep = () => tell({ type: 'step', step: stepName(), block: steps[at].block?.id ?? null });
  // They picked step k, or pressed or typed in its card.
  function workOn(k) {
    const known = k === at && steps[k].seen;
    if (k !== at) moveTo(k);
    steps[k].seen = true;
    if (steps[k].kind !== 'intro') place.returnTo = steps[k];
    if (known) return;
    progress();
    tellStep();
  }
  // Brings up the card the student is on. It stays the one they are on until they scroll, tap or press a key: a short
  // card, or one near the lesson's end, comes up with the line they read at on another (reading). A chat can scroll
  // without the page hearing it, so a card that was up is let go once it is off the screen, too. In a frame of a new size
  // it comes up again.
  function bringUp(behavior = 'auto') {
    place.held = 'coming';
    const { row } = steps[at];
    markStuck(); // a phone's bar as tall as it is now, for the card to clear
    row.scrollIntoView({ block: 'start', behavior });
    // Watched afresh, the observer reports on it even if as much of it shows as before.
    watch.unobserve(row);
    watch.observe(row);
  }
  // In full screen the page scrolls in its frame. Inline the chat scrolls the frame, out of the page's sight, but an
  // observer in the frame sees how much of each card the screen cuts off, at its top and at its bottom. (A card that is
  // off the screen has no entry.)
  const cuts = new Map();
  const watch = new IntersectionObserver(
    (changes) => {
      for (const { target, isIntersecting, boundingClientRect: card, intersectionRect: part } of changes) {
        if (isIntersecting) cuts.set(target, { top: part.top - card.top, bottom: card.bottom - part.bottom });
        else cuts.delete(target);
      }
      if (inlineInChat()) follow();
    },
    { threshold: Array.from({ length: 101 }, (_, k) => k / 100) },
  );
  // The card the student is reading: the one across a line a third of the way down the view, but the first while its top
  // is in view, and the last in view once the lesson's end is. shows: every card in view; middle: how far down the page
  // the middle of the view is; size: the frame's. Null while no card shows.
  function reading() {
    const cards = steps.map((s) => ({ s, row: s.row.getBoundingClientRect() })).filter(({ row }) => row.height);
    let [top, bottom] = [0, innerHeight];
    if (inlineInChat()) {
      const parts = cards.filter(({ s }) => cuts.has(s.row)).map(({ s, row }) => [row.top + cuts.get(s.row).top, row.bottom - cuts.get(s.row).bottom]);
      [top, bottom] = [Math.min(...parts.map((p) => p[0])), Math.max(...parts.map((p) => p[1]))];
    }
    const shows = cards.filter(({ row }) => row.bottom > top && row.top < bottom).map(({ s }) => s);
    if (!shows.length) return null;
    const line = cards.at(-1).row.bottom <= bottom + 1 ? bottom - 1 : top + (bottom - top) / 3;
    const card = cards[0].row.top >= top - 1 ? cards[0] : cards.findLast(({ row }) => row.top <= line);
    return { card: card.s, shows, middle: (top + bottom) / 2 + scrollY, size: `${innerWidth} ${innerHeight}` };
  }
  function follow() {
    if (paced || panel || !lesson) return;
    const [was, now] = [place.read, reading()];
    const shows = Boolean(now?.shows.includes(steps[at])); // the card they are on
    if (place.held && shows) place.held = 'up';
    if (now && !now.shows.includes(place.keysOn)) place.keysOn = null;
    const by = was && now ? now.middle - was.middle : 0; // how far down they went
    if (now?.card === was?.card && Math.abs(by) < 16) return; // no further than the observer can be off by
    place.read = now;
    if (!now || (was && was.size !== now.size) || (place.held && (shows || place.held === 'coming'))) return;
    place.held = null;
    // "You are here" goes to the card they read. While the card they are on still shows, it goes only the way they
    // scroll: down, not back to a card over one they pressed; up, not on to the card under a short one they picked.
    const to = steps.indexOf(now.card);
    const next = !shows ? to : by > 0 ? Math.max(at, to) : by < 0 ? Math.min(at, to) : at;
    const theirs = byHand();
    const passed = by > 0 && theirs ? steps.slice(Math.min(at, steps.indexOf(was.card)), to + 1).filter((s) => was.shows.includes(s) || now.shows.includes(s)) : [];
    if (next === at && passed.every((s) => s.seen)) return;
    if (next !== at) {
      moveTo(next, theirs);
      if (scrolling()) place.keysOn = null;
    }
    for (const s of passed) s.seen = true;
    progress();
    if (theirs) tellStep();
  }
  addEventListener('scroll', () => inlineInChat() || follow(), { passive: true });
  // A frame of a new size moves the cards, not the student. (The observer can see the new size before the page hears of
  // it here.)
  addEventListener('resize', () => {
    if (paced || panel || !lesson) return;
    if (place.held) bringUp();
    place.read = reading();
  });
  // Whether the student is scrolling: just after a wheel, a finger or a scroll key on the lesson (a flick on a phone goes
  // on for up to about 3 seconds). And whether the page's moves are theirs. In full screen they are; a chat also scrolls
  // by itself, to Claude's answer, so there they are theirs only while the student is scrolling.
  let scrolledAt = -Infinity;
  const scrolling = () => performance.now() - scrolledAt < 3000;
  const byHand = () => !inlineInChat() || scrolling();
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
    addEventListener(
      type,
      (e) => {
        place.held = null;
        const scrolls = type === 'keydown' ? /^((Arrow|Page)(Up|Down)|Home|End| )$/.test(e.key) : type !== 'pointerdown';
        scrolledAt = scrolls ? performance.now() : -Infinity;
      },
      { capture: true, passive: true },
    );
  }
  // A press counts once it is let go (a click), so that nothing the student presses is drawn again under it.
  for (const type of ['click', 'input']) {
    $('steps').addEventListener(
      type,
      (e) => {
        const k = paced ? -1 : steps.findIndex((s) => s.row.contains(e.target));
        if (k < 0) return;
        place.held = null;
        workOn(k);
      },
      true,
    );
  }

  // Goes to a step: opens it (step by step), or scrolls to it (the whole lesson).
  function jump(k) {
    if (k < 0 || k >= steps.length) return;
    nameSteps(false);
    if (panel && k === at) return backToStep();
    closePanel({ back: false });
    if (paced) {
      // Alt and an arrow goes to the step beside this one, whatever the path; past the last block, the reviews go in
      // first, as Continue puts them.
      if (k === at + 1 && steps[at] === blockSteps().at(-1)) addReviews();
      return go(k);
    }
    modeNote(null);
    workOn(k);
    place.returnTo = steps[k]; // the goal too, picked
    bringUp(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
    // The keyboard goes with it, and the step is named, as one opened step by step is.
    focusStep(steps[k]);
    sayStep();
  }
  // The keyboard on a step: its heading.
  const focusStep = (step) => $(`${step.id}-title`).focus({ preventScroll: true });
  // The step the student is on, named aloud as it opens: where it is, with how many wait for the review, then its title,
  // unless they are the same word (the goal).
  function sayStep() {
    const step = steps[at];
    if (step.says) return say(step.says()); // a test's card
    const name = stepName();
    // Missed so far (not the ones still ahead), and not yet redone in the review.
    const waiting = [...outcomes].filter(([key, o]) => !o.right && !reviewed.has(key)).length;
    const where = { intro: step.title, block: `Step ${name}${waiting ? ` · ${waiting} to review` : ''}`, review: name.replace(/^r/, 'R'), recap: 'Done' }[step.kind];
    say(where === step.title ? where : `${where}, ${plain(step.title)}`);
  }
  $('settings-btn').append(icon('settings'));
  nameTip($('settings-btn'), 'Settings');
  $('full-btn').addEventListener('click', toggleFull);
  $('room-btn').prepend(icon('expand'));
  $('room-btn').addEventListener('click', (e) => askMode('fullscreen', e.currentTarget));
  // After a question sent from full screen on a phone, the way back to the chat, where Claude answers.
  $('tutor-back').addEventListener('click', (e) => askMode('inline', e.currentTarget));

  // ---- The settings ------------------------------------------------------------------------------------------------
  // The arrows move through the Show choices, and where the whole lesson would take the lesson out of the chat (it shows
  // in full screen), they only move the keyboard to it: Space, Enter or a click picks it.
  const views = [...document.querySelectorAll('input[name="view"]')];
  for (const r of views) {
    r.addEventListener('keydown', (e) => {
      if (!/^Arrow(Up|Down|Left|Right)$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
      const to = views[(views.indexOf(r) + (/Up|Left/.test(e.key) ? views.length - 1 : 1)) % views.length];
      if (to.value !== 'whole' || to.checked || wholeFits()) return;
      e.preventDefault();
      to.focus();
    });
  }
  for (const r of views) {
    r.addEventListener('change', async () => {
      const was = settings.view;
      settings.view = r.value;
      // In the chat, the whole lesson opens in full screen; if the host says no, the choice is undone. A choice the page
      // makes itself puts away a line about an earlier request.
      if (r.value !== 'whole' || wholeFits()) modeNote(null);
      else if (!(await askMode('fullscreen', r))) settings.view = was;
      keepSettings();
      setView(!showsWhole());
    });
  }
  for (const r of document.querySelectorAll('input[name="look"], input[name="style"], input[name="text"], input[name="font"], input[name="sure"]')) {
    r.addEventListener('change', () => {
      settings[r.name] = r.value;
      keepSettings();
      syncTheme();
    });
  }
  // Start over clears every answer, or in a short test those of that test, so it asks first; keeping them is the default.
  const restart = btn('Start over', 'compact');
  const clearAll = btn('Clear and start again', 'compact');
  const keep = btn('Keep my answers', 'compact');
  const confirm = el('div', { className: 'confirm', role: 'group', ariaLabel: 'Start over' }, el('p', {}), clearAll, keep);
  const askFirst = (on) => {
    restart.hidden = on;
    confirm.hidden = !on;
  };
  askFirst(false);
  $('restart').append(restart, confirm);
  restart.addEventListener('click', () => {
    confirm.querySelector('p').textContent = lessonPage ? 'Clear this short test? The lesson’s answers stay.' : 'Clear your answers and start again?';
    askFirst(true);
    keep.focus();
  });
  keep.addEventListener('click', () => {
    askFirst(false);
    restart.focus();
  });
  clearAll.addEventListener('click', () => {
    if (testing) forgetTest(testId);
    if (lessonPage) clearShort();
    else open(input);
    inView(() => land(steps[0]));
    focusStep(steps[0]);
  });

  // ---- About this view --------------------------------------------------------------------------------------------
  // What the host told the page, to check a host by: who it is, how it shows the page, the room it gives and what it
  // lets the page do. Folded at the foot of the settings, written when it opens and again whenever the host's context
  // or the window changes. It names nothing of the student's: not the lesson, their answers, their language or their
  // time zone. A host's value shows at most 1,000 characters and a list 20 entries, so a huge one cannot hold up the
  // page while it is laid out; real values are far shorter.
  const orNot = (text) => text || 'not given';
  const listed = (items) => (items.length <= 20 ? items.join(', ') : `${items.slice(0, 20).join(', ')} and ${(items.length - 20).toLocaleString('en')} more`);
  const shortened = (text) => (text.length <= 1000 ? text : `${text.slice(0, 1000).replace(/[\uD800-\uDBFF]$/, '')}… (${text.length.toLocaleString('en')} characters)`);
  // The numbers a host gave of these, each with its name: "width 620 · height 900".
  const measures = (given, names) => orNot(Object.entries(names).filter(([key]) => Number.isFinite(given?.[key])).map(([key, name]) => `${name} ${given[key]}`).join(' · '));
  const yesNo = (flag) => (flag ? 'yes' : 'no');
  // Whether the host takes these from the page, and in which forms (text, image).
  const takes = (cap) => (cap ? ['yes', listed(Object.keys(cap))].filter(Boolean).join(', ') : 'no');
  const TOLD = ['message', 'updateModelContext', 'serverTools', 'serverResources', 'sampling', 'openLinks', 'sandbox']; // the capabilities with a row of their own
  function aboutRows() {
    const ctx = host?.getHostContext?.() ?? {};
    const caps = host?.getHostCapabilities?.() ?? {};
    const app = host?.getHostVersion?.();
    const tool = ctx.toolInfo?.tool;
    const device = ctx.deviceCapabilities ?? {};
    const inputs = ['touch', 'hover'].filter((k) => typeof device[k] === 'boolean').map((k) => `${k} ${yesNo(device[k])}`);
    const rows = [
      ['Page', `Visualize lesson page ${VERSION}`],
      ['Address', orNot(tool?._meta?.ui?.resourceUri)],
      ['Opened by', orNot(tool?.name)],
      ['Page can show', MODES.join(', ')],
      ['Host', host ? `${orNot([app?.name, app?.version].filter(Boolean).join(' '))}${ctx.userAgent ? ` (${ctx.userAgent})` : ''}` : 'none, the page is open on its own'],
      ['Platform', orNot([ctx.platform, ...inputs].filter(Boolean).join(' · '))],
      ['Display mode', orNot(ctx.displayMode)],
      ['Modes on offer', Array.isArray(ctx.availableDisplayModes) ? listed(ctx.availableDisplayModes) || 'none' : 'not given'],
      ['Container', measures(ctx.containerDimensions, { width: 'width', maxWidth: 'max width', height: 'height', maxHeight: 'max height' })],
      ['Window', `${innerWidth} × ${innerHeight}`],
      ['Safe area', measures(ctx.safeAreaInsets, { top: 'top', right: 'right', bottom: 'bottom', left: 'left' })],
      ['Theme', orNot(ctx.theme)],
      // Of the variables the protocol names, the ones the host gave a value.
      ['Style variables', `${Object.values(ctx.styles?.variables ?? {}).filter(Boolean).length}, fonts ${yesNo(ctx.styles?.css?.fonts)}`],
      ['Messages', takes(caps.message)],
      ['Model context', takes(caps.updateModelContext)],
      ['Server tools', yesNo(caps.serverTools)],
      ['Server resources', yesNo(caps.serverResources)],
      ...(modelCame ? [['3D model', modelCame]] : []),
      ['Sampling', yesNo(caps.sampling)],
      ['Open links', yesNo(caps.openLinks)],
      // What the host says it let the frame use, of what the page asks for (the camera, to film a try).
      ['Permissions', caps.sandbox ? listed(Object.keys(caps.sandbox.permissions ?? {})) || 'none' : 'not given'],
      ['Also offered', listed(Object.keys(caps).filter((k) => !TOLD.includes(k))) || 'nothing else'],
    ];
    return rows.map(([name, value]) => [name, shortened(String(value))]);
  }
  // As text to copy, in two columns, as the rows stand on the page.
  const aboutText = () => ['About this view', ...aboutRows().map(([name, value]) => `${name.padEnd(17)}${value}`)].join('\n');
  function drawAbout() {
    if (!$('about').open) return;
    $('about-list').replaceChildren(...aboutRows().map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value))));
    if (!$('about-text').hidden) $('about-text').value = aboutText();
  }
  $('about').addEventListener('toggle', drawAbout);
  addEventListener('resize', drawAbout);
  // Copy puts it on the clipboard. Where the page may not write there (the frame's permissions policy refuses it, or
  // the browser does), the text shows in a box, selected, to copy by hand.
  const mayCopy = () => {
    const policy = document.permissionsPolicy ?? document.featurePolicy;
    return Boolean(navigator.clipboard?.writeText) && !(policy?.allowsFeature && !policy.allowsFeature('clipboard-write'));
  };
  $('about-copy').addEventListener('click', async () => {
    const text = aboutText();
    const box = $('about-text');
    const copied = mayCopy() && (await navigator.clipboard.writeText(text).then(() => true, () => false));
    box.value = text;
    box.hidden = copied;
    noteOn($('about-note'), copied ? 'Copied.' : 'Copy it from the box below.');
    if (copied) return;
    box.focus();
    box.select();
    box.scrollTop = 0; // selecting scrolls to the end: back to its first lines
  });

  // One step at a time, or every card open at once (nothing to press to move on). The student keeps their place: the
  // whole lesson opens with the card they are on up. Back from it (Esc there goes back to the chat), the card the keyboard
  // is on opens, with the keyboard where it was (keysOn); else the step they are on, or from the page's top the one to go
  // back to (returnTo). Chosen in the settings, it shows once they close.
  const whatShows = (control) => control.closest('label') ?? control; // an option's button is hidden in its label
  function setView(stepByStep) {
    const whole = !paced;
    const keys = steps.find((s) => s.row.contains(document.activeElement)); // the card the keyboard is on
    const back = keys && keys === place.keysOn && keys.kind !== 'intro' ? keys : steps[at]?.kind === 'intro' ? place.returnTo : steps[at];
    const k = whole ? steps.indexOf(back) : at;
    paced = stepByStep;
    $('nb').classList.toggle('whole', !paced);
    for (const r of document.querySelectorAll('input[name="view"]')) r.checked = r.value === (paced ? 'steps' : 'whole');
    if (!lesson) return;
    if (panel) behind.y = null; // the page goes to the card, wherever it was
    if (paced) {
      go(Math.max(0, k), { quiet: true });
      if (whole) scrollTo(0, 0);
      // The keyboard stays where it was on the card, which comes into view, the chat's size for the frame still to come;
      // from a card that has gone, it goes to the step.
      if (keys === steps[at]) inView(() => showPart(whatShows(document.activeElement)), { moved: true });
      else if (keys) focusStep(steps[at]);
      return;
    }
    Object.assign(place, { since: Infinity, returnTo: steps[at], held: null, read: null });
    steps[at].seen = true;
    showAll();
    progress();
    window.dispatchEvent(new Event('resize'));
    if (at === 0) return;
    syncTheme(); // the style goes by where the page is now, and how tall the cards are by the style
    if (!panel) bringUp();
  }
  // Every card, open.
  function showAll() {
    for (const s of steps) {
      build(s);
      s.refresh?.();
      s.row.dataset.state = 'now';
    }
  }
  // The whole lesson where it fits. In the chat, where Claude caps a view's height and clips the rest, a host that offers
  // full screen gets one step at a time, and the whole lesson opens in full screen. Where the page can't go full screen
  // (the practice page stays in the chat), a chat that caps the view doesn't offer the whole lesson (takeDisplay), and
  // one that grows the frame to the page shows it there.
  function wholeFits() {
    return !inlineInChat() || (!canFull && !chatCap());
  }
  function showsWhole() {
    return (settings.view ?? (lesson?.pace === 'page' ? 'whole' : 'steps')) === 'whole' && wholeFits();
  }

  // ---- The page in its frame ---------------------------------------------------------------------------------------
  // In the chat, a step whose main button is past the height Claude lets the view be gets a line under its heading with a
  // button to expand. Claude gives that height as containerDimensions.maxHeight. Without it, the steps that are tall at any
  // width get the line: the algorithm, the 3D model and the footage (TALL). Where the page can't expand (the practice page
  // stays in the chat), the line says the step goes on below, under a cap, with no button.
  const room = $('room');
  let roomFor = null; // the step the line was last fitted to
  function fit() {
    markStuck();
    if (panel) return; // the card waits behind it, as it was
    const step = steps[at];
    const box = (lesson && paced && inlineInChat() && host?.getHostContext()?.containerDimensions) || {};
    const cap = box.maxHeight ?? box.height;
    // How far past the cap the step's actions end (the row with its main button, which is what has to be in reach),
    // without the line and without Ask's list while it is open: it comes and goes, and the step is no taller for it.
    const line = isShown(room) ? room.offsetHeight + parseFloat(getComputedStyle(room).marginBottom) : 0;
    const past = () => actsEnd(step) - line - (asking?.list.offsetHeight ?? 0) - cap;
    const goal = steps.find((s) => s.kind === 'intro' && s.built);
    if (goal) keepKeys(() => photoFor(goal, goal === step && cap > 0 ? past : null));
    let tooTall = false;
    if (lesson && paced && step && inlineInChat() && host) tooTall = cap > 0 ? past() > 0 : canFull && TALL.has(step.block?.type);
    const says = canFull ? 'This step needs more room.' : 'This step goes on below. Scroll to see the rest.';
    if ($('room-text').textContent !== says) $('room-text').textContent = says;
    $('room-btn').hidden = !canFull;
    const inPlace = tooTall ? room.parentElement === step.cell && !room.hidden : room.hidden;
    if (!inPlace) {
      // While the same step stays open (it grew with an answer), the line comes or goes without moving what the student
      // is reading: the page scrolls by as much as the line moved the step's body.
      const kept = step && step === roomFor ? step.c.body : null;
      const top = kept?.getBoundingClientRect().top;
      const had = room.contains(document.activeElement); // the keyboard was on Expand
      if (tooTall) step.c.body.before(room);
      room.hidden = !tooTall;
      if (kept) scrollBy(0, kept.getBoundingClientRect().top - top);
      if (had && step) focusStep(step);
    }
    roomFor = step ?? null;
    refit.takeRecords(); // the line is in the steps too, and what is done here is no reason to fit them again
  }
  // Where a step's actions end down the page: the foot of the buttons in the row with its main button (not the room
  // under them), or of the step itself where that row shows nothing.
  function actsEnd(step) {
    const acts = step.cell.querySelector('.acts');
    if (!acts?.getClientRects().length) return step.row.getBoundingClientRect().bottom + scrollY;
    const style = getComputedStyle(acts);
    return acts.getBoundingClientRect().bottom - parseFloat(style.paddingBottom) - parseFloat(style.borderBottomWidth) + scrollY;
  }
  // The opening page in a chat that caps the view (past: how far past the cap its buttons end, as fit measures it). Where
  // it is taller, the list of steps folds to its count line; where that is not enough, as beside a tall photo, the photo
  // goes under the buttons, so Start is in reach. What fits is found once for each cap, setting and width of the card (none
  // before it shows), and again when what is on it may take more room or less: a font has come in, or a photo that came
  // without its size. A list the student opened counts as closed, and stays open. Without a cap everything is in its place.
  function photoFor(step, past) {
    const { cell, c } = step;
    const photo = cell.querySelector('.photo:not([hidden])');
    const sizes = past ? JSON.stringify([cell.offsetWidth, host.getHostContext().containerDimensions, photo?.querySelector('img').getAttribute('height'), getComputedStyle(cell).fontFamily, fontsIn, { ...document.documentElement.dataset }]) : '';
    if (sizes === (step.fitted ?? '')) return;
    step.fitted = sizes;
    const opened = cell.querySelector('.plan-more[open]');
    if (opened) opened.open = false;
    const put = (folded, low) => {
      step.fold?.(folded);
      if (!photo || low === (photo.parentElement === cell)) return;
      if (low) {
        cell.querySelector(':scope > .acts').after(photo);
        photo.querySelector('img').loading = 'eager'; // it may be out of view there, where a lazy one waits to be scrolled to
      } else c.body.prepend(photo);
    };
    for (const [folded, low] of [[false, false], [true, false], [false, true], [true, true]]) {
      if (low && !photo) continue;
      put(folded, low);
      if (!past || past() <= 0) break;
    }
    if (opened?.isConnected) opened.open = true;
  }
  // Fitted again whenever what shows changes: a step opens or grows (an answer appears under the question), the text size,
  // font, style or touch changes, the chat's font comes in (fontCame), or the frame changes size. The host's context
  // changes go through takeDisplay, the steps' through layoutSteps, and a panel's through closePanel.
  const refit = new MutationObserver(fit);
  refit.observe($('steps'), { subtree: true, childList: true, attributes: true, characterData: true });
  refit.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text', 'data-font', 'data-style', 'data-touch'] });
  addEventListener('resize', fit);
  // The chat's font can come after the lesson, as in a chat opened again, and the words in it are wider or narrower.
  let fontsIn = 0;
  function fontCame() {
    fontsIn += 1;
    fit();
    for (const s of steps) s.c.repaint?.();
  }

  // Parts of a card that go by where the page is shown (c.seat) are put right when the frame changes size, when its mode
  // changes (before what is brought into view is measured), and when touch comes or goes.
  const seatParts = () => steps.forEach((s) => s.c?.seat?.());
  addEventListener('resize', seatParts);
  new MutationObserver(seatParts).observe(document.documentElement, { attributes: true, attributeFilter: ['data-touch'] });
  // Puts parts of the page in another place in it (move). The browser takes the keyboard off what is moved: what had it
  // there gets it back, unless the keyboard is out in the chat, where the student may be writing.
  function keepKeys(move) {
    const on = document.hasFocus() ? document.activeElement : null;
    move();
    if (on && on !== document.activeElement) on.focus({ preventScroll: true });
  }

  // Brings part of the page into view: show() scrolls it there. The frame may not have the size it is going to yet:
  // inline, the chat fits it to the page once it hears the page's new height; and when the view has moved, to full screen
  // or back (moved), the page can hear so before the frame has its new size. A host may slide it there, too. A scroll made
  // on the way can come undone, so show() runs again each time the frame changes size, until the student scrolls, taps or
  // goes to another step. In the chat it stops once the frame has its size there, which may be from the start: the page
  // can't see the student scroll the chat, and would pull it back when the chat gets narrower. But a frame the chat was yet
  // to fit to what the page showed before (due) gets that size first, and may lose the scroll to it, whatever it has now. A
  // part brought into view while another is still to be shown again, or a step still to land, takes its place.
  function inView(show, { moved = showAgain?.moved, due = false } = {}) {
    markStuck(); // how tall what sticks is goes by the style, which changes as the view moves
    fitDrawings();
    fitSteps(); // before the page's height is told, so that it is the height the page keeps
    landing = null;
    show();
    showAgain = due || onItsWay(moved) ? { show, moved } : null;
  }
  function sizeChanged() {
    if (showAgain) inView(showAgain.show);
    if (boxInView) keepInView(boxInView, showWithActs);
  }
  // Whether the frame has yet to get the size it is going to. In the chat that is the page's height, up to the most the
  // chat lets the view be: the frame is shorter until the chat has fitted it, and after a move back it may be as full
  // screen left it. A pixel off is there: a browser zoomed out rounds it. In full screen the page can't tell, so after a
  // move it may still be on its way.
  function onItsWay(moved) {
    if (!inlineInChat()) return moved;
    return moved ? Math.abs(frameOff()) > 1 : frameOff() < -1;
  }
  // How far off that height it is.
  const frameOff = () => innerHeight - Math.min(document.documentElement.getBoundingClientRect().height, chatCap() || Infinity);
  addEventListener('resize', sizeChanged);
  const letGo = () => (showAgain = landing = boxInView = null);
  for (const type of ['wheel', 'touchmove', 'pointerdown']) addEventListener(type, letGo, { capture: true, passive: true });
  // A key that scrolls the page lets go too. In a field, the arrows, Home, End and Space are for what is typed there.
  addEventListener('keydown', (e) => {
    const inField = e.target.matches?.('input, textarea, select');
    if (/^Page(Up|Down)$/.test(e.key) || (!inField && /^(Arrow(Up|Down)|Home|End| )$/.test(e.key))) letGo();
  }, true);
  // The most height the chat lets the view be, where it says (containerDimensions.maxHeight); 0 where it doesn't, and in
  // full screen. Claude gives one to every view in the chat, and the page may not reach it.
  const chatCap = () => (inlineInChat() && host?.getHostContext()?.containerDimensions?.maxHeight) || 0;
  // How tall the view is once the chat has fitted the frame to the page: inline, where the chat caps the view, the
  // page's height up to the cap, though the frame may not have grown yet; else the frame as it is. A scroll worked out
  // for the frame as it will be does not come undone when it grows. What covers its end is not part of it: the host's
  // bottom inset (Claude's message box over a phone's full screen), and a foot that sticks.
  function viewHeight() {
    const cap = chatCap();
    return (cap ? Math.min(document.documentElement.scrollHeight, cap) : innerHeight) - footCover();
  }
  // Where the host gives the page its height, two parts stick (CSS): the head, on a phone and over the whole lesson, at the
  // top of the view, and the foot of what is open, the card or the panel in its place, at its end.
  const sticks = (part) => isShown(part) && getComputedStyle(part).position === 'sticky';
  const headSticks = () => sticks($('head'));
  const footNow = () => (panel ? PANELS[panel] : !lesson ? $('wait') : paced ? steps[at]?.cell : null)?.querySelector(':scope > .acts:not([hidden])') ?? null;
  const footSticks = () => sticks(footNow());
  const footCover = () => (AROUND && footNow() ? footNow().offsetHeight + UNDER : footSticks() ? footNow().offsetHeight + parseFloat(getComputedStyle(footNow()).bottom) : insets.bottom);
  // Nothing sticks in a frame as tall as the lesson. There the foot of what is open is moved up instead, by as much as it is past the end
  // of the window around the frame, UNDER px over that end, but no nearer to the top of its card than CARD px. As the card
  // scrolls by, the foot does what one that sticks does.
  const UNDER = 16;
  const CARD = 320;
  let lifted = { foot: null, by: 0 }; // the foot that is moved up, and by how much
  function holdFoot() {
    const foot = AROUND && footNow();
    if (lifted.foot !== foot) letDown();
    if (!foot) return null;
    const [{ top, bottom }, card] = [foot.getBoundingClientRect(), foot.parentElement.getBoundingClientRect()];
    const by = lifted.by + Math.min(AROUND.box.getBoundingClientRect().top + bottom + UNDER - AROUND.page.innerHeight, top - card.top - CARD);
    if (by <= 0) return letDown();
    foot.style.translate = `0 ${-by}px`;
    lifted = { foot, by };
    return foot;
  }
  function letDown() {
    if (lifted.foot) lifted.foot.style.translate = '';
    lifted = { foot: null, by: 0 };
    return null;
  }
  // What covers the top of the view: the host's top inset, or the head where it sticks, with as much room under it as over
  // it.
  function topClear() {
    const over = headSticks() ? parseFloat(getComputedStyle($('head')).top) - insets.top : 0;
    return insets.top + (over && $('head').offsetHeight + 2 * over);
  }
  // Tells the stylesheet how much of the view the two cover (--bar-h and --foot-h, for what is brought into view and the 3D
  // model to stay clear of), which of them, or of the pictures with a question, is out of its place in the page now (.stuck, for the ground behind it), and
  // whether the host leaves little of the view clear, as with a phone's keyboard up (.low, for the model to give its room to
  // the count) or next to nothing, as at 400% zoom (.lowest, for it to give its room to the words). A media query sees the frame's height and not what the host lays over it. In the chat that height is the
  // card's, too: each time a rule came or went by it, the browser would lay the code out again, with a bar at its side.
  function markStuck() {
    const [nb, head, foot] = [$('nb'), $('head'), footSticks() ? footNow() : holdFoot()];
    const { style } = document.documentElement;
    style.setProperty('--bar-h', `${topClear() - insets.top}px`);
    style.setProperty('--foot-h', `${footCover()}px`);
    const clear = inlineInChat() ? Infinity : innerHeight - insets.top - insets.bottom;
    nb.classList.toggle('low', clear < 550);
    nb.classList.toggle('lowest', clear < 340);
    const top = nb.getBoundingClientRect().top + parseFloat(getComputedStyle(nb).paddingTop);
    head.classList.toggle('stuck', headSticks() && head.getBoundingClientRect().top > top + 0.5);
    for (const look of document.querySelectorAll('.with-look .look, .pinned > :first-child')) look.classList.toggle('stuck', look.getBoundingClientRect().top > look.closest('.with-look, .steps-body').getBoundingClientRect().top + 0.5);
    for (const other of document.querySelectorAll('.acts.stuck')) if (other !== foot) other.classList.remove('stuck');
    if (!foot) return markMore(false);
    // Its place: over what comes after it in the card, else at the card's end.
    const card = getComputedStyle(foot.parentElement);
    let next = foot.nextElementSibling;
    while (next && !isShown(next)) next = next.nextElementSibling;
    const end = next ? next.getBoundingClientRect().top - parseFloat(getComputedStyle(next).marginTop) : foot.parentElement.getBoundingClientRect().bottom - parseFloat(card.paddingBottom) - parseFloat(card.borderBottomWidth);
    foot.classList.toggle('stuck', foot.getBoundingClientRect().bottom < end - 0.5);
    // Answers to pick from that are out of sight under it: one is in sight as long as its middle is.
    const edge = foot.getBoundingClientRect().top;
    const below = [...foot.parentElement.querySelectorAll('.opt:has(input:enabled)')].filter((row) => isShown(row) && row.getBoundingClientRect().top + row.offsetHeight / 2 > edge).length;
    // The question of a run's practice, too, while it waits for an answer: it opens as the run ends, and the foot is its from then on.
    const asked = foot.parentElement.querySelector('.algo-practice:has(input:not([readonly])) .q');
    if (below) foot.dataset.below = `${below} more ${below === 1 ? 'answer' : 'answers'} below`;
    else if (asked && isShown(asked) && asked.getBoundingClientRect().top + 12 > edge) foot.dataset.below = 'The question is below';
    else delete foot.dataset.below;
    // The words that are still under it, by at least half a line: all but the sources and a photo's credit.
    const more = [...foot.parentElement.querySelectorAll(SAYS)].some((part) => isShown(part) && part.getBoundingClientRect().bottom > edge + 12);
    foot.classList.toggle('more', more);
    if (!panel) markMore(more && !AROUND); // "More below" reads on in the page's own view
  }
  // What the open card says, or the panel in its place, in the parts that end it. A photo beside the words can end after them.
  const SAYS = ':scope > .body, .body > .photo > img, .body > .photo > figcaption > :not(.credit), :scope > .band > .comment > :not(.cites, .comment-more), .comment-more > details, :scope > .foot > :not(.cites), :scope.panel > :has(~ .acts)';
  let goesUnder = false; // whether some of it is under the foot now
  function markMore(more) {
    if (more === goesUnder) return;
    goesUnder = more;
    if (steps[at]) showNext();
  }
  // One view further down, less a few lines to go on reading from. What covers the view's top, a drawing that stays there
  // too, is in the scroll margin of the step's parts (CSS).
  function readOn() {
    const last = [...steps[at].c.body.querySelectorAll('*')].at(-1);
    scrollBy(0, (viewHeight() - parseFloat(getComputedStyle(last).scrollMarginTop)) * 0.85);
  }
  addEventListener('scroll', () => {
    markStuck();
    if (scrollY > 0 && !panel && !goesUnder && steps[at] && footSticks()) steps[at].read = true;
  }, { passive: true });
  for (const part of [$('head'), $('cards'), ...Object.values(PANELS)]) new ResizeObserver(markStuck).observe(part);
  // Brings part of the open card into view in its frame, scrolling as little as it can: from the top of first to the
  // bottom of last where that fits under what covers the top of the view, else first alone, else first's top, just
  // under it. A part not shown (a row of actions with nothing in it) is left out, and so is a foot that sticks: it is in
  // view already.
  function showPart(first, last = first) {
    const foot = footSticks() ? footNow() : null;
    const shown = [last, first].filter((part) => part !== foot && isShown(part));
    if (!shown.includes(first) || foot?.contains(first)) return;
    const under = topClear() + 8;
    const view = viewHeight() - 8; // room for a focus ring there, as at the top
    const top = first.getBoundingClientRect().top;
    const bottom = shown.map((part) => part.getBoundingClientRect().bottom).find((b) => b - top <= view - under);
    const by = bottom === undefined || top < under ? top - under : Math.max(0, bottom - view);
    if (by) scrollBy(0, by);
  }
  // Brings parts into view on the screen, inline, where the chat scrolls the frame: only scrollIntoView reaches the chat
  // from inside the frame. Each comes into view scrolling as little as it can, in turn, so where they don't all fit the
  // last wins: name the one that matters most last. Each scroll is there before the next is worked out, in a chat that
  // scrolls smoothly too. A foot that is held at the window's end is there already, as one that sticks is.
  function toScreen(...parts) {
    if (readerElsewhere()) return;
    const foot = AROUND && footNow();
    for (const part of parts) if (isShown(part) && !foot?.contains(part)) part.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (AROUND) markStuck();
  }
  // Whether the reader of the page around a tall frame has gone on, down that page or to something else on it, while the
  // lesson was still at work (Python on its way, a run that plays): then the page stays where they are. What covers the
  // window's top there is in that page's scroll padding.
  function readerElsewhere() {
    if (!AROUND) return false;
    const { top, bottom } = AROUND.box.getBoundingClientRect();
    const covered = parseFloat(AROUND.page.getComputedStyle(AROUND.page.document.documentElement).scrollPaddingTop) || 0;
    return !document.hasFocus() || bottom <= covered || top >= AROUND.page.innerHeight;
  }
  // Part of a card in view with the card's actions, where the student sees them: on the screen inline, else in the
  // frame. Where they don't both fit, the part does, from its first line. One that has gone since (a comment, once the
  // student tries again) moves nothing.
  function showWithActs(part) {
    const acts = part.closest('.cell')?.querySelector(':scope > .acts');
    if (inlineInChat()) toScreen(acts, part, part.firstElementChild);
    else showPart(part, acts);
  }
  // Parts of a card in view in turn, each scrolling as little as it can, where the student sees them: on the screen
  // inline, else in the frame. Where they don't all fit, the last wins (see toScreen).
  function showInTurn(...parts) {
    if (inlineInChat()) toScreen(...parts);
    else for (const part of parts) showPart(part);
  }
  // What a fold holds comes into view as the student opens it, clear of what lies over the view. One the page opens
  // itself moves nothing.
  $('steps').addEventListener('click', ({ target }) => {
    const line = target.closest('summary');
    if (!line || line.parentElement.open) return;
    const held = document.getElementById(line.getAttribute('aria-controls')) ?? line.parentElement;
    line.parentElement.addEventListener('toggle', () => inView(() => showInTurn(held)), { once: true });
  });

  // A step that opens comes into view from the page's top: the head, the steps down the side and the card's corner stay
  // where they always are, with the step's heading just under them. One that a panel gives its place back to is as far down
  // as it was (y). Inline the chat scrolls the frame, which the frame's own view can't see, so the page asks what of it is on
  // the screen, and where the card's top or its heading is not, scrollIntoView reaches the chat (unless the student had
  // scrolled the page past the card's top). A press, a scroll or another part brought into view since calls it off.
  function land(step, y = 0) {
    scrollTo(0, y);
    if (!inlineInChat()) return;
    if (TALL_FRAME && !document.hasFocus()) return; // started from outside, while the reader is somewhere else on that page
    const mine = (landing = {});
    onScreen().then(({ top, bottom }) => {
      if (landing !== mine || steps[at] !== step) return;
      const [card, heading] = [step.row, step.cell.querySelector('.cell-h')].map((part) => part.getBoundingClientRect());
      if (card.top >= 0 && (card.top < top - 1 || heading.bottom > bottom + 1)) $('nb').scrollIntoView({ block: 'start' });
    });
  }
  // What of the frame's own view is on the screen, by its top and its bottom there: an IntersectionObserver with no root
  // sees past that view, through every box the chat scrolls the frame in, to the screen.
  const onScreen = () =>
    new Promise((done) => {
      const watch = new IntersectionObserver(([page]) => {
        watch.disconnect();
        done(page.intersectionRect);
      });
      watch.observe(document.documentElement);
    });

  // The field the student is typing in, in a card, until they go to something else in the page or press anywhere else in
  // it. A press on a button that moves the view leaves it, and so does one out in the chat, where Claude has
  // its own button for that: the field may lose the keyboard to it.
  const VIEW_BUTTONS = '#full-btn, #room-btn';
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t === typing || t.closest?.(VIEW_BUTTONS)) return;
    typing = t.matches?.('input:not([type="radio"]):not([type="checkbox"]):not([readonly]), textarea:not([readonly])') && steps.some((s) => s.cell.contains(t)) ? t : null;
    // While a press is on it, it stays where it is, until the click: the words would move under the pointer, and be selected.
    if ((typing || t.matches?.('.cell textarea')) && !t.matches(':active')) keepInView(t);
  });
  document.addEventListener('click', (e) => {
    if (typing && e.target === typing) keepInView(typing);
    else if (document.activeElement !== typing && !e.target.closest?.(VIEW_BUTTONS)) typing = null;
  }, true);
  // Where the page scrolls itself, a text box they go to comes into view whole: the browser brings no more of it than the line
  // to type on. As the view changes size, as when a phone's keyboard comes up, it is kept there, with the card's actions,
  // until they scroll. One too tall for the view is the browser's to show, by that line.
  function keepInView(box, show = showPart) {
    boxInView = box;
    if (inlineInChat() || document.activeElement !== box) return;
    if (box.offsetHeight <= viewHeight() - topClear() - 16) show(box); // with the room showPart leaves at each end
  }
  // The view has moved, to full screen or back to the chat, and the student stays where they were. The steps are laid
  // out for where the view is now, which the page's height goes by; the parts of a card that belong elsewhere now go there
  // (seatParts); and the field the student is typing in, if any, keeps the keyboard and comes into view with the card's
  // actions. To full screen it is the student who goes, by a press of this page's button or the host's. Back in the chat
  // they may have closed the view to be in the chat, or Claude put it back by itself while they write there: the chat
  // stays as they have it, unless they pressed this page's button (requested) or are typing in the field still.
  function viewMoved(field) {
    layoutSteps();
    seatParts();
    if (panel || !field || field.readOnly || !steps[at]?.cell.contains(field)) return;
    if (display !== 'fullscreen' && !requested && !(document.hasFocus() && document.activeElement === field)) return;
    field.focus({ preventScroll: true });
    inView(() => document.activeElement === field && showWithActs(field), { moved: true });
  }

  // ---- Keys --------------------------------------------------------------------------------------------------------
  // The page's own keys work from the open card, or the panel in its place, and from the page itself: Enter presses its main
  // button (Ctrl or Cmd+Enter in a text box of lines), A to H pick an option (1 to 4 beside a picture, whose parts have the
  // letters), and Alt+← → go to the step before or after. A key pressed in a control acts on that control only: a choice in
  // the settings, a box, a clip, the 3D model, a button other than the main one, a step in a list, Ask's list. Esc closes
  // what is open, the innermost first. A key held down acts once.
  //
  // What a key pressed on t is pressed on, for the page's keys: what is open, and t's part in it: 'option' for an option,
  // or how sure the student is of it, 'main' for its main button, 'box' for a one-line answer, which the main button
  // checks, 'lines' for a text box of lines, 'page' for the page itself or the card's own words, which only the page gives
  // the keyboard to (tabindex -1: a heading). Null outside what is open, and at any other Tab stop: it has keys of its own,
  // if only the arrows to scroll by (a table wider than the card, code in another language) or to select with (the
  // settings' text to copy).
  const PARTS = { option: '.opt input, .sure input, .doubt input', main: '[data-primary]', box: 'input.answer', lines: '.step textarea', page: '[tabindex="-1"]' };
  function keyPlace(t) {
    if (t === document.body || t === document.documentElement) return steps[at] ? { cell: panel ? PANELS[panel] : steps[at].cell, is: 'page' } : null;
    const cell = t.closest?.('.step .cell, .panel');
    if (!cell || cell.closest('.step')?.dataset.state === 'done' || t.closest('.ask-list, .tutor')) return null;
    const is = Object.keys(PARTS).find((part) => t.matches(PARTS[part]));
    return is ? { cell, is } : null;
  }
  document.addEventListener('keydown', (e) => {
    // A key that ends a composition (an IME, some phone keyboards) only ends it.
    if (e.defaultPrevented || e.isComposing || !lesson) return;
    if (e.key === 'Escape') {
      if (!e.repeat) escape(e);
      return;
    }
    const t = e.target;
    // A choice in the settings: Enter picks it, as Space does, and does nothing else.
    if (e.key === 'Enter' && t.matches?.('#settings input[type="radio"]')) {
      e.preventDefault();
      if (!t.checked && !e.altKey && !e.ctrlKey && !e.metaKey) t.click();
      return;
    }
    const place = keyPlace(t);
    if (!place) return;
    const { cell, is } = place;
    const bare = !e.altKey && !e.ctrlKey && !e.metaKey;
    const onCard = is === 'page' || is === 'option' || is === 'main';
    if (onCard && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      if (!e.repeat) jump(at + (e.key === 'ArrowLeft' ? -1 : 1));
      return;
    }
    if (e.key === 'Enter') {
      // The main button presses itself; in a text box of lines, Enter is a new line.
      if (e.altKey || e.shiftKey || is === 'main' || (is === 'lines' && !(e.ctrlKey || e.metaKey))) return;
      const go = cell.querySelector('[data-primary]');
      if (!go || go.offsetParent === null) return;
      e.preventDefault();
      go.click();
      return;
    }
    if (onCard && bare && e.key.length === 1) {
      const k = (cell.querySelector('.opts')?.dataset.keys ?? LETTERS).indexOf(e.key.toUpperCase());
      if (k < 0) return;
      const radio = cell.querySelectorAll('.opt input')[k];
      if (!radio || radio.disabled) return;
      e.preventDefault();
      radio.checked = true;
      radio.focus();
      radio.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  // A key held down acts once: a repeated Enter presses nothing more, by the page's rule or on a button (the keyboard
  // moves to what a press brings, such as Continue after a check, and the next repeat would press that). In a text box
  // of lines it goes on making new lines.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' && e.repeat && !(e.target.matches?.('textarea:not([readonly])') && !e.ctrlKey && !e.metaKey)) e.preventDefault();
    },
    true,
  );
  // Esc closes what is open, the one on top first: the steps' names, Ask's list (its own listener, by openAsk), then
  // Contents or the settings, then the list of ways back tomorrow. Then a picture that shows one part from near goes back to the whole of it, first the one the
  // keyboard is in. With nothing open, in full screen, Esc goes back to the chat. In a text box or a menu of the card, Esc
  // is its own (in the code, it lets Tab leave).
  function escape(e) {
    if (namesOut) {
      e.preventDefault();
      if (rail.contains(document.activeElement)) $('map-btn').focus({ preventScroll: true });
      return nameSteps(false);
    }
    if (asking) return;
    if (panel) {
      e.preventDefault();
      return putAway();
    }
    const t = e.target;
    if (offering && !t.matches?.(TYPED)) {
      e.preventDefault();
      return offering.close();
    }
    if ([steps.find((s) => s.cell.contains(t)), nearLast, ...steps].some((s) => s?.c.back?.())) {
      e.preventDefault();
      return;
    }
    const inBox = t.matches?.(TYPED);
    if (display === 'fullscreen' && MODES.includes('inline') && !inBox) {
      e.preventDefault();
      askMode('inline', $('full-btn')); // as Back to the chat does
    }
  }

  // ---- Showing a lesson --------------------------------------------------------------------------------------------

  // The parts of the page that stand in a card, out of the ones they may be in, which go.
  function freeParts() {
    $('steps').after($('next'));
    freeBox();
    $('nb').append(room, $('tutor'));
  }
  function clear() {
    closeAsk();
    for (const s of steps) s.c.leave?.(); // a run of the lesson that goes stops with it
    freeParts();
    modeNote(null);
    $('steps').replaceChildren();
    media = {};
    lesson = null;
    brief = null;
    leftOut = [];
    notShown = [];
    unshown = null;
    focus = null;
    scores.clear();
    outcomes.clear();
    reviewed.clear();
    lastReview.clear();
    skippedKeys.clear();
    lost.clear();
    nearTold = false;
    nearLast = null;
    askedKeys.clear();
    cardsMade.clear();
    diagrams.clear();
    steps = [];
    at = -1;
    started = false;
    testPath = false;
    exam = shortTest = lessonPage = research = offering = null;
    onlyHere = false;
    drawn = new WeakMap(); // the lists of steps start afresh with the next lesson
    place = newPlace();
    $('nb').classList.remove('whole');
    $('next').hidden = true;
    room.hidden = true;
    closePanel({ back: false });
    drawSteps();
  }

  const showHeading = (text) => {
    $('title').replaceChildren(rich(text));
    $('title-h').parentElement.title = plain(text); // whole, where the head has to cut it: on a phone the bar's button covers it
    $('title-h').hidden = false;
  };
  const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  // ---- While there is no lesson ------------------------------------------------------------------------------------
  // The card in its place (#wait) is its opening page as far as Claude has written it, or says why there is none
  // (message).
  const PRACTISING = !MODES.includes('fullscreen'); // the practice page: problems come, not a lesson
  // What is on its way, or here, is a test: told anew by each call's arguments, since a page can get another call.
  let testing = false;
  const thing = () => (PRACTISING ? 'practice set' : testing ? 'test' : 'lesson');
  // The arguments say it, as soon as one of their fields is a lesson's or a test's own; before that, the tool's name does,
  // where the host gives it.
  function isTest(given) {
    if (PRACTISING) return false;
    if (isTable(given) && 'lesson' in given) return false;
    if (isTable(given) && ['title', 'level', 'topics', 'questions'].some((field) => field in given)) return true;
    return host?.getHostContext?.()?.toolInfo?.tool?.name === 'exam';
  }
  if (PRACTISING) document.querySelector('[name="view"][value="whole"]').nextSibling.data = 'Whole set'; // in Settings
  const nameView = () => PRACTISING || (document.querySelector('[name="view"][value="whole"]').nextSibling.data = testing || exam ? 'Whole test' : 'Whole lesson');
  function showWait(message) {
    $('wait').hidden = $('msg').hidden = false;
    $('msg').className = message ? '' : 'eyebrow';
    $('msg-title').hidden = !message;
    $('wait-goal').hidden = $('wait-body').hidden = $('wait-acts').hidden = message;
    $('msg-more').hidden = $('retry-row').hidden = $('tutor').hidden = true;
  }

  // The arguments a host sends while Claude writes them, as far as they are written for sure: the host closes what is
  // still open, so the last value may be half there ("Partition aro"). It counts once something comes after it.
  function written(args) {
    const sure = structuredClone(args);
    for (let part = sure, last; part && typeof part === 'object'; part = part[last]) {
      last = Object.keys(part).at(-1);
      if (typeof part[last] !== 'object') delete part[last];
    }
    return sure;
  }
  // A text of what is being written as the lesson will have it, without the dashes and colons that are taken out of that.
  const readsAs = (given) => {
    const language = languageOf(given);
    return (v) => (isText(v) ? mendSigns(cleanText(v), language) : '');
  };
  // What is happening (now), and the topic, the goal, the photo's caption and the steps' names, each as soon as Claude has
  // written it. What is empty shows as a bar (CSS). Once the arguments are whole, they are read as the lesson will be, and
  // the page is laid out as the opening page will be. A practice set has a title at most, and no photo or steps to wait
  // for (CSS).
  function waiting(args, now, whole) {
    if (lesson) return;
    const given = whole ? args : written(args);
    testing = isTest(args);
    $('wait-tip').hidden = !testing;
    if (testing) return waitingTest(given ?? {}, whole);
    const laidOut = whole && readLesson(given?.lesson, { wrongPicture: () => '' }).lesson; // a picture is only named yet: the server puts it in
    const { topic, goal, image, blocks } = laidOut || given?.lesson || {};
    const text = readsAs(PRACTISING ? given : given?.lesson);
    const about = text(PRACTISING ? given?.title : topic);
    const caption = text(image?.caption);
    const begun = Array.isArray(blocks); // the photo comes before them, if there is one
    const names = begun ? blocks.filter((b) => b?.step !== false).map((b) => text(laidOut ? titleOf(b) : b?.title)) : [];
    showWait(false);
    if ($('msg').textContent !== now) $('msg').textContent = now;
    if (about) showHeading(about);
    $('title-h').hidden = !about;
    $('wait-goal').replaceChildren(rich(PRACTISING ? about : text(goal) || (laidOut ? about : '')));
    $('wait-photo').hidden = begun && !image;
    $('wait-caption').replaceChildren(rich(caption));
    $('wait-caption').hidden = begun && !caption;
    $('wait-size').textContent = laidOut ? sizeOf(laidOut) : '';
    const row = (name, k) => el('div', { className: 'btn-row' }, el('span', { className: 'n' }, String(k + 1)), el('span', { dir: 'auto' }, rich(name)));
    $('wait-plan').replaceChildren(...Array.from({ length: laidOut ? names.length : Math.max(5, names.length) }, (_, k) => el('li', {}, names[k] && row(names[k], k))));
    $('wait-plan').hidden = Boolean(laidOut && names.length < 2); // a step on its own is not listed
    $('wait-body').classList.toggle('many', names.length > 6);
    $('wait-body').ariaHidden = names.some(Boolean) ? null : 'true';
  }

  // A test on its way: its subject, its level, and how many questions are written so far. Not its topics or its questions,
  // which are for the test itself; and something to do meanwhile, which is practice too.
  function waitingTest(given, whole) {
    const text = readsAs(given);
    const [title, count] = [text(given.title), Array.isArray(given.questions) ? given.questions.length : 0];
    const now = whole ? 'Checking your test' : 'Writing your test';
    showWait(false);
    if ($('msg').textContent !== now) $('msg').textContent = now;
    if (title) showHeading(title);
    $('title-h').hidden = !title;
    $('wait-goal').replaceChildren(rich(title));
    $('wait-photo').hidden = $('wait-plan').hidden = true;
    $('wait-size').textContent = [count && `${plural(count, 'question')}${whole ? '' : ' so far'}`, text(given.level)].filter(Boolean).join(' · ');
    $('wait-body').ariaHidden = null;
  }

  // Why there is no lesson, in a short heading, and what to do. One that didn't arrive, couldn't be read or was stopped
  // has a button that asks Claude to make it again (the third entry: what the request says happened); a failed call has
  // none, since Claude has the error and usually tries again by itself. What went wrong, as the checks or the error put
  // it, is folded under Details; when the page found it (not the tool, which told the model already), the model hears it
  // too.
  const SCREENS = (thing) => ({
    missing: [`No ${thing} to show`, `The ${thing} didn’t reach this page. Claude can make it again.`, 'It didn’t reach the page.'],
    unreadable: [`This ${thing} can’t be shown`, 'Claude can make it again. If you see this again, start a new chat.', 'The page couldn’t show it.'],
    failed: [`The ${thing} isn’t ready`, 'Claude was told what went wrong and usually tries again. If it doesn’t, ask it to.'],
    cancelled: [`The ${thing} was stopped`, 'Claude can make it again when you’re ready.', 'It was stopped before it was ready.'],
    nohost: [`No ${thing} here`, `This page shows a ${thing} in a chat. To open one on its own, use the link or the file in Claude’s reply.`],
  });
  let retryText = '';
  const showMessage = (screen, found = '', { tellModel = true } = {}) => {
    // What is wrong with a test names its topics and its answers: that is for Claude alone.
    const details = thing() === 'test' && screen !== 'cancelled' ? '' : found;
    if (lesson) $('title-h').hidden = true; // the topic of the one that goes; one on its way keeps its own
    clear();
    const [heading, text, happened] = SCREENS(thing())[screen];
    showWait(true);
    $('msg-title').textContent = heading;
    $('msg').textContent = MAY_ASK ? text : ''; // what Claude can do about it
    $('msg-detail').textContent = details;
    $('msg-more').open = false;
    $('msg-more').hidden = !details;
    // The request, then the first thing the page or the tool found, for Claude to go on. In a chat Claude has the lesson; a
    // page of its own names it.
    const topic = window.__PARAMS__?.lesson?.topic;
    retryText = [`Can you make the ${thing()}${typeof topic === 'string' ? ` ${quoted(clip(topic, 160))}` : ''} again? ${happened}`, details.split('\n')[0]].filter(Boolean).join('\n\n');
    $('retry-row').hidden = !happened || !MAY_ASK;
    document.title = 'Lesson';
    document.documentElement.dataset.ready = 'true';
    if (tellModel && found) unshown = `The student sees "${heading}". What the page found:\n${found}`;
    tellHost();
  };

  // A test from Claude is kept in the browser as it goes: each answer, and the card that is open (kept.js).
  let testId = null;
  let keptLast = null; // what they gave, as this page last read or wrote it (was), and whether it wrote
  function keepIt() {
    if (!testing || !lesson || !exam) return;
    const now = exam.state();
    if (keepTest(testId, at, now, keptLast, lesson.blocks[0].questions, steps.length)) keptLast = { was: now, wrote: true };
  }

  function open(given) {
    if (!isTable(given) || !isTable(given.brief) || !Array.isArray(given.brief.sources)) return showMessage('missing', 'The result did not have both a lesson and the research it was built from (brief, with its sources).');
    // Leniently, as a page older than the lesson may be: what it cannot show is left out, with a note where it was.
    const read = readLesson(given.lesson, { brief: given.brief });
    if (!read.lesson) {
      testing = !PRACTISING && JSON.stringify(given.lesson?.blocks ?? '').includes('"type":"exam"');
      return showMessage('unreadable', read.problems.join('\n'));
    }
    clear();
    $('wait').hidden = $('msg').hidden = true; // first, so the opening page is fitted to the room it has without this card
    input = given;
    let kept = null;
    ({ lesson, leftOut, problems: notShown } = read);
    lesson.blocks = lesson.blocks.map((b) => (b.type === 'scene' ? asQuestion(b) : b));
    brief = cleanBrief(given.brief);
    research = /^r-[0-9a-f]{24}$/.test(given.research) ? given.research : null;
    onlyHere = given.local === true;
    testing = isExam(lesson);
    nameView();
    seed = lesson.topic;
    onWords = isOnWords(lesson);
    // A drawing's name and labels are plain text wherever they show: in it, in a list to pick from, in the 3D model's key.
    for (const b of [...lesson.blocks, ...(lesson.drawings ?? [])]) if (b.type === 'diagram') diagrams.set(b.id, { ...b, title: b.title && plain(b.title), labels: b.labels?.map((l) => ({ ...l, text: plain(l.text) })) });
    showHeading(lesson.topic);
    document.title = plain(lesson.topic);
    media = isTable(given.media) ? given.media : {};
    // Python loads while the student reads, so it is ready by the first code step.
    pythonReady = null;
    if (lesson.blocks.some((b) => b.type === 'code')) loadPython();
    if (testing) {
      const [b] = lesson.blocks;
      const topics = b.topics.map(({ name }) => ({ name, of: b.questions.flatMap((q, i) => (q.topic === name ? [i] : [])) }));
      exam = examSteps({ questions: b.questions, topics }, examKit({ size: sizeOf(lesson), startsOver: Boolean(HOME), view: (i) => viewFor(null, b, b.questions[i], i, { again: true }), sources: (i) => b.topics.find((x) => x.name === b.questions[i].topic).sources, toChange: toChange(), ways: (c) => waysFor(c, () => exam.toComeBack()) }));
      exam.steps.forEach(addStep);
      testId = testName(research, lesson);
      kept = keptTest(testId, b.questions, exam.steps.length);
      if (kept) exam.putBack(kept);
      keptLast = { was: exam.state(), wrote: false };
    } else {
      addStep(introStep());
      lesson.blocks.forEach((b, k) => addStep(blockStep(b, k)));
      addStep(recapStep());
      const pictures = lesson.blocks.flatMap((b) => (b.questions ?? []).flatMap((q) => (q.kind === 'scene' ? [q.picture] : [])));
      for (const { id } of pictures) if (MODELS.includes(id)) modelOf(id, loadModel).catch(() => {}); // told where the picture is drawn
      buildAhead(pictures, { style: pageLook, card: () => document.querySelector('.step[data-state="now"] > .cell') });
    }
    at = kept?.at ?? 0;
    if (at) steps[0].seen = true;
    setView(!showsWhole());
    document.documentElement.dataset.ready = 'true';
    tellHost();
  }

  // ---- Talking to the chat -----------------------------------------------------------------------------------------
  // The student's questions go to the chat as their own message, in plain words. Each says where they are and what
  // they did there, so it stands on its own: where they are also goes to the model's context (tellHost), but Claude
  // reads that through a tool call, not with the message.

  // Every step opened, and every question, problem, code exercise and run's practice in them answered or skipped.
  const finished = () => blockSteps().every((s) => s.built && !itemKeys(s.block).some(isLeft));
  // How a message from a step starts: the lesson, and the step's number and name. On the opening card, whether the
  // student is starting or has come back to it (they left it, or answered something in the whole lesson on one page);
  // at the recap, whether they are done with every step. Lesson text in a message is in quotes it cannot close (quoted),
  // and every message goes as Claude takes one (tidy, in post).
  function whereAt(step) {
    if (exam) return `I took ${lessonPage ? `a short test at the end of the lesson ${quoted(lesson.topic)}` : `the test ${quoted(lesson.topic)}`}${step.kind === 'question' ? ' and am looking at its answers' : ''}.`;
    const topic = isSet() ? `the practice set ${quoted(subject())}` : `the lesson ${quoted(lesson.topic)}`;
    if (step.kind === 'intro') return started || outcomes.size || skippedKeys.size ? `I’m back at the start of ${topic}.` : `I’m starting ${topic}.`;
    if (step.kind === 'recap') return finished() ? `I’ve finished ${topic}.` : `I’m at the recap of ${topic}.`;
    const from = step.kind === 'review' ? blockSteps().find((s) => s.block === step.of) : step;
    const place = isSet() ? '' : `step ${blockSteps().indexOf(from) + 1} of ${blockSteps().length}, ${quoted(from.title)}, in `;
    return `I’m ${step.kind === 'review' ? 'reviewing' : 'on'} ${place}${topic}.`;
  }
  // A question from a step, sent from the student: where they are, then the question (text). What happened to it shows
  // by the button that sent it (from), where the student is looking: just below the part of the card that holds the
  // button (its actions row, a line's card), or where Ask's list was, over the actions. A part, not the row inside it: a
  // part stays in place while what is inside it is drawn again.
  function askTutor(text, step = steps[at], from = null, seen = null) {
    post([{ type: 'text', text: messageFrom(step, text, seen) }], tutorNote(from?.closest('.cell > *, .cell > .body > *') ?? step.cell.querySelector(':scope > .foot')));
  }
  // post for a block that sends messages of its own (a footage comparison, code Python couldn't run): they start with
  // where the student is too.
  const postFrom = (step) => (content, note) => post([{ type: 'text', text: messageFrom(step, content.map((c) => c.text).join('\n\n')) }], note);
  // Where the student is, then what they ask; on a page of its own, also what Claude has to know of the lesson. A message
  // from a test has the questions it is about in it.
  function messageFrom(step, text, seen = null) {
    const message = sentences(whereAt(step), text);
    return ALONE && !testing ? `${message}\n\n${background(lesson, message, { block: step.block ?? step.of, seen })}` : message;
  }

  // Ask, in the head, opens a few questions at the end of the open card's section, over its actions, each a button to tap:
  // what the student asks about stays where it was, and the list comes into view. They sit in the card's own flow, not over
  // it: the chat sizes the frame to the page, so a list hung over the card could be cut off at the frame's edge. The first
  // is the one for where the student is now (a hint on a check, why after a miss), and the keyboard starts on it, so Enter
  // sends it and someone who wants just that need not read the list. Then come a part of the lesson the page could not show
  // here, the lesson's own for the step (none while an answer there is still to give), and the page's for the kind of step.
  // One tap sends one question. The list is a small menu: Ask, which says Close while it is open, pressed again, Esc, the
  // keyboard leaving it, a tap anywhere else or leaving the step closes it.

  // What Ask offers on a step now: what the student is on and did there, in their words (about), and the questions,
  // each as [words, more] or [words, more, alone] (see askList).
  function asksFor(step) {
    const own = step.c.asks?.() ?? {};
    const list = own.list ?? STEP_ASKS[step.block?.type ?? step.kind] ?? STEP_ASKS.note;
    // The blocks left out just before this step (at the recap, after the last), which its card says to ask about.
    const k = step.kind === 'recap' ? lesson.blocks.length : step.kind === 'block' ? lesson.blocks.indexOf(step.block) : -1;
    const gone = leftOut.filter((x) => x.at === k && x.part === 'block');
    const unshown = gone.length ? [unshownAsk(gone, step.kind === 'recap' ? 'after the last step' : 'just before this step')] : [];
    return { about: own.about ?? '', seen: own.seen, questions: askList(list, [...unshown, ...(own.sealed ? [] : step.ask ?? [])]) };
  }
  function openAsk(step, button, list) {
    if (sending) return stillSending(tutorNote(step.cell.querySelector(':scope > .foot')));
    closeAsk();
    offering?.close({ refocus: false });
    // What happened to the last question, just over the list, gives way to the next one.
    if (list.previousElementSibling === $('tutor')) $('tutor').hidden = true;
    list.replaceChildren(
      eyebrow(icon('ask'), 'Ask'),
      // Each question reads in its own direction, as the lesson wrote it.
      ...asksFor(step).questions.map(([words, more, alone]) => {
        const q = el('button', { type: 'button', className: 'btn-row', dir: 'auto' }, el('span', {}, rich(words)), icon('arrow'));
        const { about, seen } = asksFor(step);
        const text = sentences(alone ? '' : about, words, more);
        q.addEventListener('click', () => {
          closeAsk({ refocus: true });
          askTutor(text, step, null, seen);
        });
        if (!ALONE) return q;
        const copy = tool('Copy this question', 'copy');
        copy.addEventListener('click', () => {
          closeAsk({ refocus: true });
          copyOut(tidy(messageFrom(step, text, seen)), tutorNote(step.cell.querySelector(':scope > .foot')));
        });
        return el('div', { className: 'ask-row' }, q, copy);
      }),
      el('p', { className: 'small-note', id: `${list.id}-note` }, ALONE ? 'A question opens in Claude in a new tab, typed in and ready to send.' : 'The answer comes in the chat. Ask anything else there.'),
    );
    list.hidden = false;
    askFace(button, true);
    button.setAttribute('aria-controls', list.id);
    asking = { button, list };
    list.querySelector('button').focus({ preventScroll: true });
    inView(() => showWithActs(list));
  }
  // refocus: the keyboard goes back to Ask. The page stays where it is, unless scroll says to bring Ask into view too.
  function closeAsk({ refocus = false, scroll = false } = {}) {
    if (!asking) return;
    const { button, list } = asking;
    asking = null;
    list.hidden = true;
    list.replaceChildren();
    askFace(button, false);
    if (refocus) button.focus({ preventScroll: !scroll });
  }
  // The button is for the card the student is on. In the whole lesson, where the head stays at the page's top with the goal,
  // that is the last one they picked, worked in or read (returnTo). It closes the panel in the card's place first; pressed
  // again, it closes the list.
  askFace($('ask-btn'), false);
  $('ask-btn').addEventListener('click', () => {
    if (asking) return closeAsk({ refocus: true });
    closePanel();
    const step = (!paced && !headSticks() && steps[at].kind === 'intro' && place.returnTo) || steps[at];
    openAsk(step, $('ask-btn'), $(`${step.id}-asks`));
  });
  $('ask-btn').addEventListener('keydown', (e) => asking && askKeys(e, asking.list, null));
  // The keys on Ask and in its list (items: the list's questions; null on Ask), while it is open: a letter picks no answer
  // (the page's letters for the options wait for the list to close), and the arrows, Home and End move through the
  // questions, round from the last to the first. The list stands at the end of the card's section, but for the keyboard it
  // comes right after Ask: Tab on Ask goes to the first question, and Shift+Tab there back to Ask.
  function askKeys(e, list, items) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^\p{L}$/u.test(e.key)) return e.preventDefault();
    const k = items?.indexOf(document.activeElement);
    const to = items
      ? { ArrowDown: items[(k + 1) % items.length], ArrowUp: items.at(k - 1), Home: items[0], End: items.at(-1), Tab: e.shiftKey && k === 0 && asking.button }[e.key]
      : e.key === 'Tab' && !e.shiftKey && list.querySelector('button');
    if (!to) return;
    e.preventDefault();
    to.focus();
  }
  // While the list is open, a press anywhere on the lesson keeps the focus where it is. Safari, Claude's iPhone app and
  // Firefox on a Mac focus no button that is pressed: they take the focus away from where it was, which would close the
  // list (the focusout below) before the press's click reached a question or Ask.
  $('nb').addEventListener('mousedown', (e) => asking && e.preventDefault(), true);
  // A tap on the lesson outside the open list and Ask only closes the list: it picks no answer, skips nothing and goes
  // to no other step (what is under the list moves up under the finger as it closes); its click goes no further. The buttons
  // that go on through the lesson are pressed for what they say, and do it at once, as the list closes: the main button, the
  // Next line, and those that turn the card back (data-turns). A click the page makes itself (not the student's) goes on as
  // usual, and so does one on the steps' names, which stay where they are.
  // The page's column listens, not the document: an iPhone sends no click for a tap on plain text unless an element inside
  // the body listens for one.
  $('nb').addEventListener(
    'click',
    (e) => {
      if (!asking || !e.isTrusted || asking.list.contains(e.target) || asking.button.contains(e.target) || (namesOut && rail.contains(e.target))) return;
      const goes = e.target.closest('[data-primary], #next, [data-turns]');
      if (goes) {
        goes.focus({ preventScroll: true }); // the press gave it no focus (mousedown, above), and the list's goes with it
        return closeAsk();
      }
      e.preventDefault();
      e.stopPropagation();
      closeAsk({ refocus: true });
    },
    true,
  );
  // The keyboard leaving the list and Ask closes it too, forward or back, as does the frame losing the focus.
  $('nb').addEventListener('focusout', (e) => {
    if (!asking || !(asking.list.contains(e.target) || asking.button === e.target)) return;
    const to = e.relatedTarget;
    if (to && (asking.list.contains(to) || asking.button === to)) return;
    closeAsk();
  });
  // Esc closes it, and gives the keyboard back to Ask, in view; not where it put away the names that lie over it.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !asking || e.defaultPrevented) return;
    e.preventDefault();
    closeAsk({ refocus: true, scroll: true });
  });

  // The box is for one message at a time. It stands under a part of a card, and the line in it says what happened to the
  // message (tutorNote); or under a part's own line, which says it there (boxUnder: ownLine is that line).
  let ownLine = null; // { note, asked, bare }: asked, its words where they speak of what is in the box; bare, without that
  // Closes the box for another message. The line it was under does not go on speaking of what is no longer there.
  function freeBox() {
    if (ownLine?.asked && ownLine.note.textContent === ownLine.asked) ownLine.note.textContent = ownLine.bare;
    ownLine = null;
    $('tutor').hidden = true;
  }
  // A part of the page is about to go: the box stays on the page, closed.
  function keepBox(part) {
    if (!part.contains($('tutor'))) return;
    freeBox();
    $('nb').append($('tutor'));
  }
  // The card turns to something else, the next question or part: what was said of a message about the last one goes.
  function turned(c) {
    if (!ownLine && c.step.row.contains($('tutor'))) $('tutor').hidden = true;
  }
  // The line that says what happened to a message, put just after a part of a card or a screen's button, with the box
  // for its text closed.
  function tutorNote(after) {
    freeBox();
    const box = $('tutor');
    if (box.previousElementSibling !== after) after.after(box);
    box.hidden = false;
    $('copy').hidden = true;
    return $('tutor-note');
  }

  function snapshot() {
    const from = research ? { research } : {}; // for the next test, practice or lesson on the same
    if (testing) return { test: lesson.topic, level: lesson.blocks[0].level, ...from, ...exam.snapshot(), step: stepName(), ...(notShown.length ? { leftOut: notShown } : {}) };
    const all = lesson.blocks.flatMap((b) => itemKeys(b).map((key, i) => [key, `${b.type} in "${b.id}" #${i + 1}`]));
    const opened = new Set(blockSteps().filter((s) => s.built).map((s) => s.block.id));
    return {
      lesson: lesson.topic,
      ...from,
      blocks: lesson.blocks.map((b) => `${b.type} "${b.id}"`),
      now: focus,
      quizzes: Object.fromEntries([...scores].map(([id, r]) => [id, { answered: r.size, rightFirstTime: [...r.values()].filter(Boolean).length }])),
      step: !paced ? 'whole lesson on one page' : stepName(),
      // Of every question, problem and code exercise: how many were answered, which were skipped on purpose, and which
      // were left unanswered in steps the student opened.
      answered: `${all.filter(([key]) => outcomes.has(key)).length} of ${all.length}`,
      skipped: all.filter(([key]) => !outcomes.has(key) && skippedKeys.has(key)).map(([key, name]) => (askedKeys.has(key) ? `${name} (Python didn't load: ${askedKeys.get(key) ? 'sent to you to check' : 'not checked'})` : name)),
      notAnswered: all.filter(([key]) => opened.has(key.slice(0, key.lastIndexOf(':'))) && isLeft(key)).map(([, name]) => name),
      missed: [...outcomes.values()].filter((o) => !o.right).map((o) => `${o.kind} in "${o.block}" #${o.i + 1}`),
      review: all.filter(([key]) => reviewed.has(key)).map(([key, name]) => {
        const r = reviewed.get(key);
        return `${name}: ${r.right === null ? 'explained' : r.right ? 'right' : 'not yet'}${r.variant ? ', on a new case' : ''}`;
      }),
      sureButWrong: [...outcomes.values()].filter((o) => !o.right && o.sure === 'sure').map((o) => `"${o.block}" #${o.i + 1}: answered ${JSON.stringify(o.said)}, right is ${JSON.stringify(o.truth)}`),
      rightButUnsure: [...outcomes.values()].filter((o) => o.right && o.sure === 'guess').map((o) => `"${o.block}" #${o.i + 1}`),
      ...triesSaid(),
      ...(shortTest ? { shortTest: shortTest.exam.snapshot() } : {}),
      // What the page could not show, and why: the tutor can teach it in the chat.
      ...(notShown.length ? { leftOut: notShown } : {}),
    };
  }

  const takesText = (cap) => Boolean(cap) && (Object.keys(cap).length === 0 || Boolean(cap.text));

  let lastTold = null;
  function tellHost() {
    if (!takesText(host?.getHostCapabilities()?.updateModelContext)) return;
    // The lesson's text is clean already; what the student typed is cleaned the same way.
    const text = lesson ? `Where the student is in the ${testing ? 'test' : 'lesson'} (JSON): ${JSON.stringify(snapshot(), (_, v) => (typeof v === 'string' ? cleanText(v) : v))}` : `No lesson is shown.${unshown ? ` ${cleanText(unshown)}` : ''}`;
    if (text === lastTold) return;
    lastTold = text;
    host.updateModelContext({ content: [{ type: 'text', text }] }).catch(() => {
      if (lastTold === text) lastTold = null;
    });
  }
  function tell(now) {
    focus = now;
    tellHost();
  }

  // A note, and the same words aloud, once: a note that is a live region of its own says them itself. Words it already
  // shows stay as they are, and are said here.
  const noteOn = (node, text) => {
    const again = node.textContent === text;
    if (!again) node.textContent = text;
    if (again || !node.closest('[role="status"], [aria-live]:not([aria-live="off"])')) say(text);
  };
  // Whether the lesson covers the chat: in full screen on a phone (the host says so, or the frame is a phone's width
  // and the host doesn't say), where Claude's answer is behind it. Beside the chat (Claude's side panel on a computer)
  // the chat is in sight.
  const coversChat = () => {
    const platform = host?.getHostContext()?.platform;
    return display === 'fullscreen' && (platform === 'mobile' || (!platform && !ROOMY.matches));
  };
  // The note comes into view, with the box it is in, which may hold the way back to the chat or the text to copy; and with
  // the card's actions, where it stands over them.
  function showNote(note) {
    const box = $('tutor');
    const said = box.contains(note) || (note.nextElementSibling === box && !box.hidden) ? box : note;
    inView(() => (said.matches('.foot + *') ? showWithActs(said) : inlineInChat() ? toScreen(said) : showPart(said)));
  }
  // The box right under a note that is a part's own line (the recap's, a code step's), for the way back to the chat or the
  // text to copy.
  function boxUnder(note) {
    if (ownLine?.note !== note) freeBox();
    ownLine = { note };
    $('tutor-note').textContent = '';
    $('copy').hidden = true;
    note.after($('tutor'));
    $('tutor').hidden = false;
  }
  // Posts to the chat as the student's message, in a form Claude takes (tidy), and says on note what happened to it.
  // The chat may put a message in the student's own message box, or ask them to allow it, before it is sent: so a
  // message the host took says to check the chat, and one it turned down or didn't answer in time may still be there,
  // so it is offered to copy rather than called a failure. With no host that takes messages, it is offered to copy
  // straight away. The buttons that post stay usable throughout. True once the host has it, false where it is offered to
  // copy, and null while another message is still on its way: the note says so until that one is through. dropped(): whether
  // the student has gone past this message, so that nothing more is said of it. bare: what the note says once the box
  // with the text to copy is gone from under it.
  let sending = false;
  let refused = null; // the note that says so
  function stillSending(note) {
    refused = note;
    noteOn(note, 'Your last message is still on its way to the chat. Try again in a moment.');
    showNote(note);
    return null;
  }
  async function post(content, note, { dropped = () => false, bare = '' } = {}) {
    const text = tidy(content.map((c) => c.text).join('\n\n'));
    if (ALONE) return openInClaude(text, note);
    if (!takesText(host?.getHostCapabilities()?.message)) return offerCopy(text, note, 'Copy this into the chat to send it.', { bare });
    if (sending) return stillSending(note);
    sending = true;
    // A box left open by an earlier message belongs to that one.
    if (!$('tutor').contains(note)) freeBox();
    $('tutor-back').hidden = true;
    if ($('tutor').contains($('mode-note'))) modeNote(null);
    noteOn(note, 'Sending to the chat…');
    // The note may stand past the end of the view, as under a card's foot. In the chat it comes into view once, as the
    // message goes: the chat then moves to Claude's answer. In full screen it does once more as the note says what became
    // of it, unless the student has gone on since.
    showNote(note);
    const [mine, y] = [(landing = {}), scrollY];
    const held = document.activeElement;
    try {
      const result = await host.sendMessage({ role: 'user', content: [{ type: 'text', text }] });
      if (dropped()) return !result?.isError;
      if (result?.isError) return offerCopy(text, note, undefined, { held, bare });
      if (!note.isConnected) note = $('tutor-note'); // the lesson was started over
      // In full screen on a phone the lesson covers the chat: the note says where the answer is, with the way back.
      const covered = coversChat();
      noteOn(note, covered ? 'Claude answers in the chat. Send it there if Claude asks.' : 'Check the chat. Send it there if Claude asks.');
      if (covered && !$('tutor').contains(note)) boxUnder(note);
      $('tutor-back').hidden = !covered;
      if (!inlineInChat() && landing === mine && scrollY === y) showNote(note);
      return true;
    } catch {
      return !dropped() && offerCopy(text, note, undefined, { held, bare });
    } finally {
      sending = false;
      if (refused && refused !== note) refused.textContent = '';
      refused = null;
    }
  }
  // A page of its own: the message opens in Claude in a new tab, and Copy stands under the note, for a browser that opens
  // none or a student who uses another assistant. One too long for an address is offered to copy whole. True once it is
  // on its way.
  function openInClaude(text, note) {
    const address = claudeAddress(text);
    if (!address) return offerCopy(text, note, 'This is too long to open in Claude by itself. Copy it, then paste it into a new chat.');
    window.open(address, '_blank', 'noopener');
    const sent = 'It’s in Claude, in the new tab. Send it there.';
    offerCopy(text, note, `${sent} No new tab? Copy it.`, { box: false, bare: sent });
    return true;
  }
  // The same text, to the clipboard at once.
  function copyOut(text, note) {
    offerCopy(text, note, '', { box: false });
    $('copy-btn').click();
  }
  // The message's text in a box under note, selected, ready to copy into the chat. If the student left the card it was
  // asked from while it was on its way, or closed the part of it the box was under, it shows over the actions of the
  // card they are on (the message says which step it was). held: what had the keyboard as the message went. The box takes it
  // from there, but not from what the student does since, nor the page from what they type in.
  function offerCopy(text, note, why = 'If it didn’t reach the chat, you can copy it from here.', { box: shows = true, held = null, bare = '' } = {}) {
    const box = $('tutor');
    if (!note.isConnected) note = $('tutor-note');
    const on = document.activeElement;
    const free = !held || on === held || on === document.body;
    if (!box.contains(note)) boxUnder(note);
    else if (box.parentElement === $('nb') || box.previousElementSibling?.hidden) (steps[at]?.cell.querySelector(':scope > .foot') ?? $('retry-row')).after(box);
    box.hidden = false;
    $('copy-text').value = text;
    $('copy').hidden = false;
    $('copy-text').hidden = !shows;
    noteOn(note, why);
    if (ownLine) Object.assign(ownLine, { asked: why, bare });
    if (shows && free) {
      $('copy-text').focus({ preventScroll: true });
      $('copy-text').select();
      $('copy-text').scrollTop = 0;
    }
    if (free || !on.matches(TYPED)) showNote(box);
    copyNote = note;
    return false;
  }
  // Copy puts it on the clipboard: itself, or where the frame may not write there, by the browser's own copy of what is
  // selected; and its line says what to do next. Where neither works the text stays selected, to copy by hand.
  let copyNote = null;
  $('copy-btn').addEventListener('click', async () => {
    const box = $('copy-text');
    const wrote = mayCopy() && (await navigator.clipboard.writeText(box.value).then(() => true, () => false));
    const byHand = () => {
      box.hidden = false;
      box.focus();
      box.select();
      box.scrollTop = 0;
      return document.execCommand('copy');
    };
    const copied = wrote || byHand();
    if (copied) $('copy-btn').focus({ preventScroll: true });
    noteOn(copyNote, copied ? ALONE ? 'Copied. Paste it into a new chat.' : 'Copied. Paste it into the chat.' : 'Copy it from the box below.');
  });

  $('retry').addEventListener('click', () => !sending && post([{ type: 'text', text: retryText }], tutorNote($('retry-row'))));

  // ---- Where the lesson comes from ---------------------------------------------------------------------------------

  let queue = Promise.resolve();
  const later = (fn) => {
    queue = queue.then(fn).catch((err) => showMessage('unreadable', `Could not show the lesson. ${err.message}`));
  };

  const WRITING = PRACTISING ? 'Writing your practice problems' : 'Writing your lesson';
  if (window.__PARAMS__) {
    later(() => open(window.__PARAMS__));
  } else {
    const app = new ExtApps.App({ name: 'Lesson', version: VERSION }, { availableDisplayModes: MODES });
    host = app;
    // The lesson comes with the tool's result, which carries the research sources the arguments only name. Until then,
    // the page shows what the arguments hold: as they stream in, where the host sends them, then whole.
    waiting(null, WRITING, false);
    let whole = false;
    let asked = null; // the arguments of the last call
    const heard = (args) => (asked = args);
    app.addEventListener('toolinputpartial', (p) => (heard(p?.arguments), later(() => !whole && waiting(p?.arguments, WRITING, false))));
    app.addEventListener('toolinput', (p) => {
      whole = true;
      heard(p?.arguments);
      later(() => waiting(p?.arguments, PRACTISING ? 'Getting your problems ready' : 'Getting photos and sources', true));
    });
    app.addEventListener('toolresult', (result) => {
      if (!result?.isError && result?.structuredContent) return later(() => open(result.structuredContent));
      // Neither a lesson nor an error: its text is for the model (the file, the tutoring notes), not the student.
      if (!result?.isError) return later(() => showMessage('missing', '', { tellModel: false }));
      const why = (result?.content ?? []).map((c) => c.text ?? '').join(' ').trim();
      const test = isTest(asked) || /^Test refused|\btool exam\b/.test(why); // while something is on the page, waiting doesn't say
      later(() => {
        testing = test;
        showMessage('failed', why, { tellModel: false });
      });
    });
    app.addEventListener('toolcancelled', (p) => later(() => showMessage('cancelled', p?.reason ? `Cancelled. ${capital(String(p.reason))}` : '', { tellModel: false })));
    app.addEventListener('hostcontextchanged', () => takeHostTheme(app.getHostContext()));
    app.onteardown = () => {
      clear();
      return {};
    };
    app.connect().then(
      () => {
        takeHostTheme(app.getHostContext());
        if (isTest(null)) later(() => !whole && waiting(null, WRITING, false)); // the host has said by now that it is a test
        tellHost();
      },
      (err) => showMessage('nohost', `No MCP Apps host answered. ${err.message}`, { tellModel: false }),
    );
  }
}
