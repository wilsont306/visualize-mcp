// What is hard to follow in what a lesson teaches, for teach's result. A lesson's teaching texts (notes, steps, captions,
// hints, what a comment says after an answer, worked solutions, key points) are to read as for a bright five-year-old; its
// questions, options, problems, goal and code stay at the level of the course, and are never remarked on. Three things
// are looked for, each a sign a reader has to stop at:
// - a stretch of more than LONG words without a stop. In any language that puts spaces between its words.
// - a word of the course before its idea: not an everyday word, used more than once, in the research, and nothing up to
//   there has said what it is. English only.
// - a noun for a deed ("the rotation of the coil"), which hides who does what. English only.
// It would rather miss one than name a sentence that is fine: each line asks the model to write something again. Server
// only: the page does not load this, nor the list of everyday words.
import { ALGORITHMS } from '../engines/algorithms.js';
import { clip, quoted } from '../page/asks.js';
import { EVERYDAY } from './everyday.js';

// A sentence is asked to have about twelve words. A stretch ends at a full stop, a colon, a semicolon or a dash.
export const LONG = 20;
const SHOWN = 8; // the most sentences named in one reply

// ---- Everyday words ---------------------------------------------------------------------------------------------

// What an ending or a beginning leaves of a word: moved, moving, mover from move; happier from happy; unlock from lock.
const ENDINGS = [
  ['s', ''], ['es', ''], ['ies', 'y'], ['ves', 'f', 'fe'], ['ly', 'le'],
  ...['ed', 'ing', 'ings', 'er', 'ers', 'est', 'en', 'ens', 'ened', 'ening', 'able', 'y'].map((end) => [end, '', 'e']),
  ...['ied', 'ier', 'iers', 'iest', 'ily', 'iness', 'iful'].map((end) => [end, 'y']),
  ...['ly', 'ness', 'less', 'ful', 'fully', 'lessly', 'ward', 'wards', 'ish', 'like', 'ment', 'ments'].map((end) => [end, '']),
];
const STARTS = ['un', 're', 'mis', 'over', 'out', 'under', 'non', 'up', 'down'];

// Whether nobody would have to look the word up (in lower case): one of the list, one made from it (deeper: twice over),
// or two of it in one (halfway).
export function everyday(w, deeper = true) {
  if (w.length < 3 || EVERYDAY.has(w)) return true;
  const roots = [];
  for (const [end, ...by] of ENDINGS) if (w.endsWith(end)) for (const x of by) roots.push(w.slice(0, -end.length) + x);
  for (const start of STARTS) if (w.startsWith(start)) roots.push(w.slice(start.length));
  for (const r of [...roots]) if (/([b-df-hj-np-tv-z])\1$/.test(r)) roots.push(r.slice(0, -1)); // stopped, stop
  if (roots.some((r) => r.length > 1 && EVERYDAY.has(r))) return true;
  if (!deeper) return false;
  if (roots.some((r) => r.length > 3 && everyday(r, false))) return true;
  for (let i = 3; i <= w.length - 3; i++) if (EVERYDAY.has(w.slice(0, i)) && everyday(w.slice(i), false)) return true;
  return false;
}

// One key for the forms of a word: merge, merges, merged, merging.
const stem = (word) =>
  word
    .toLowerCase()
    .replace(/ies$/, 'y')
    .replace(/(s|x|z|ch|sh)es$/, '$1')
    .replace(/([^su])s$/, '$1')
    .replace(/([a-z]{3})(?:ed|ing)$/, '$1')
    .replace(/([b-df-hj-np-tv-z])\1$/, '$1')
    .replace(/e$/, '');

// ---- Sentences --------------------------------------------------------------------------------------------------

// The text as it is read aloud: a piece of code, or a row of numbers with their signs, is one word.
const plainly = (text) => text.replace(/`[^`\n]+`/g, 'x').replace(/\d[\d.,]*(?:[\s+\-−–×·*/=]+\d[\d.,]*)+/g, '1');
const sentencesOf = (text) =>
  text
    .split(/\n+|(?<=[.!?…]["”’')\]]?)\s+(?=["“‘'([]?[\p{Lu}\p{Lo}\p{N}`])/u)
    .map((s) => s.trim())
    .filter(Boolean);
const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'.,-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
// The words of the longest stretch of a sentence, where they make one to stop at: more than LONG, and not all short ones,
// as where a language writes each syllable by itself (Vietnamese). Else 0.
function stretch(sentence) {
  const words = plainly(sentence).split(/[;:]\s|\s[–—]\s|—/).map((part) => part.match(WORD) ?? []);
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), []);
  return longest.length > LONG && longest.join('').length > LONG * 4 ? longest.length : 0;
}

// ---- Words of the course ----------------------------------------------------------------------------------------

const LETTERS = /\p{L}[\p{L}\p{M}]*(?:[’']\p{L}+)?/gu;
// The words of a text one by one, each with where it stands. A word's 's is not part of it; "don't" is no word here.
const wordsOf = (text) =>
  [...text.matchAll(LETTERS)].map((m) => ({ word: m[0].replace(/[’']s$/, ''), at: m.index, end: m.index + m[0].length })).filter(({ word }) => !/[’']/.test(word));

// A sentence that gives a name...
const NAMING = /\b(?:call(?:s|ed)?|known\s+as|names?|named|means?|meaning|stands?\s+for|short\s+for|words?|terms?|labell?ed|says?)\b/i;
// ...or a word that is said to be what stands before it, by what comes just before the word and just after ("The orange
// one is hydroxide, the brown one bromine", "a small bag, the vesicle,", "(the pivot)", "and you have an arpeggio"). A name
// may have up to three words ("it keeps turning round: alternating current")...
const SAID = [
  [/(?:\b(?:is|are|was|were|be)|[’']s)\s+(?:(?:an?|the|its|their|your|our|one|two|three|four|both|also|just|really|only|all)\s+)*(?:(?!(?:in|on|at|by|of|to|inside|under|over|near|from|with|for|between|behind|like|as|than|into|not|out|up|down|off|there|when|where|what|and|or)\s)\p{L}+\s+){0,2}["“]?$/iu, /^(?:\s+\p{L}+){0,2}["”]?\s*(?:[.,;:!?)]|$|(?:and|or|that|which|with|of)\b)/iu],
  [/,\s+(?:or\s+)?(?:(?:an?|the|its|their)\s+)?["“]?$/i, /^["”]?\s*[,.;:)]/],
  [/,\s+(?:or\s+)?(?:an?|the|its|their)\s+(?:\p{L}+\s+){0,2}["“]?$/iu, /^(?:\s+\p{L}+){0,2}["”]?\s*[,.;:)]/u],
  [/,\s+(?:and|so)\s+(?:you|we|that|this|it)\s+(?:have|get|makes?|gives?|speak\s+of)\s+(?:(?:an?|the)\s+)?(?:\p{L}+\s+){0,2}["“]?$/iu, /^(?:\s+\p{L}+){0,2}["”]?\s*[.,;:!?)]/u],
  [/\b(?:is|are)\s[^,]*,\s+(?:and\s+)?the\s[\p{L}\s]{2,40}\s$/iu, /^\s*[.,;]/],
  [/[:–—]\s*(?:(?:an?|the)\s+)?(?:\p{L}+\s+){0,2}$/iu, /^(?:\s+\p{L}+){0,2}\s*[.!?]?$/u],
  [/^\W*(?:(?:an?|the)\s+)?$/i, /^\s*[:–—]/],
  [/\([^)]*$/, /^[^(]*\)/],
  [/[“"‘]\s*(?:\p{L}+\s+){0,2}$/u, /^(?:\s+\p{L}+){0,2}\s*[”"’]/u],
];
// ...or a word explained on the spot, by what comes after it ("the pivot (the last item)", "a vesicle is a tiny bag",
// "ribosomes, the small rings, build", "electrons, tiny specks", "the nucleus, which keeps the recipes", "an ion works like
// a magnet")...
const EXPLAINED = [
  /^\s*\(/,
  /^\s+(?:is|are|was|were)\s+(?:(?:just|simply|really|only|also|nothing\s+but)\s+)?(?:an?|the|one|two|three|any|what|where|when|how|like|made|something|somebody|your|tiny|small|big|short|long)\b/i,
  /^\s*,\s+(?:(?:which|that|who)\s+(?:is|are|means?|keeps?|holds?|makes?|builds?|carry|carries)|or|an?|one|your|two|three|like|where|made|tiny|small|big|far)\b/i,
  /^\s*,\s+(?:the|its|their)\s[^,.]{2,60}[,.]/i,
  /\b(?:like|the\s+way|as\s+if|acts?\s+as|works?\s+as)\s+(?:an?|the|your|two|people|when)\b/i,
];
// ...or in the sentence after it.
const NEXT = /^(?:That|This|It|They|These|Those|Each)\s+(?:is|are|means?)\b/;
const tells = (sentence, { at, end }, next = '') => {
  const [before, after] = [sentence.slice(0, at), sentence.slice(end)];
  return NAMING.test(sentence) || SAID.some(([b, a]) => b.test(before) && a.test(after)) || EXPLAINED.some((a) => a.test(after)) || NEXT.test(next);
};

// ---- Nouns for deeds --------------------------------------------------------------------------------------------

// Each with what somebody or something does.
const DEEDS = Object.fromEntries(
  `absorption: soaks up; acceleration: speeds up; accumulation: piles up; activation: switches on; addition: adds;
  alignment: lines up; attachment: sticks to; breakdown: breaks down; calculation: works out; circulation: goes round;
  cleavage: breaks; combustion: burns; comparison: compares; completion: finishes; compression: squeezes;
  condensation: turns to drops; conduction: passes on; consumption: uses up; contraction: gets shorter;
  conversion: turns into; creation: makes; decomposition: falls apart; deletion: takes out; destruction: breaks;
  detection: notices; diffusion: spreads; displacement: pushes aside; dissociation: comes apart;
  distribution: shares out; division: splits; elimination: gets rid of; emission: gives off; evaluation: works out;
  evaporation: dries up; execution: does, runs; expansion: gets bigger; extension: gets longer; extraction: pulls out;
  flexion: bends; formation: makes; generation: makes; inhalation: breathes in; initiation: starts; insertion: puts in;
  interaction: pushes or pulls; inversion: turns inside out; iteration: goes round again; manipulation: handles;
  migration: moves; modification: changes; motion: moves; movement: moves; observation: sees;
  penetration: goes through; placement: puts; preparation: gets ready; production: makes; propagation: travels;
  reduction: gets smaller; refraction: bends; regulation: controls; release: lets go; removal: takes away;
  repetition: does again; replacement: swaps; replication: copies; repulsion: pushes away; retention: keeps;
  rotation: turns; secretion: lets out; separation: comes apart; substitution: swaps; subtraction: takes away;
  synthesis: builds; termination: ends; transfer: hands over; transformation: turns into; transmission: passes on;
  transport: carries; transportation: carries; utilisation: uses; utilization: uses; vibration: shakes;
  increase: goes up; decrease: goes down`
    .split(';')
    .map((pair) => pair.trim().split(': ')),
);
const DEED = `(${Object.keys(DEEDS).join('|')})s?`;
const A = '(?:the|an?|this|that|its|their|any|each|every|no)';
const HOW = `(?:(?!${A}\\s)[a-z]+\\s+)?`; // "rapid", in "the rapid expansion of the gas"
const HIDDEN = [
  `${A}\\s+${HOW}${DEED}\\s+of\\s+(?:${A}\\s+)?[a-z]+`,
  `${A}\\s+${HOW}(increase|decrease|reduction)\\s+in\\s+(?:${A}\\s+)?[a-z]+`,
  `${DEED}\\s+(?:occur(?:s|red)?|takes?\\s+place|took\\s+place|(?:is|are|was|were)\\s+(?:performed|carried\\s+out))\\b`,
  `(?:undergo(?:es)?|underwent|perform(?:s|ed)?|carr(?:y|ies|ied)\\s+out|results?\\s+in|resulted\\s+in)\\s+(?:${A}\\s+)?${HOW}${DEED}\\b`,
].map((pattern) => new RegExp(`\\b${pattern}`, 'i'));

// ---- A lesson's texts, in the order the student meets them ------------------------------------------------------

// Each is { where, text, asked } for one that teaches (asked: the question it answers, whose words the student has read
// by then), { asks } for one that asks, whose words are not held against anybody, or { shown } for the names the page
// sets on a thing or over its text. What the review asks comes after the last block, and the key points last.
function inOrder(lesson) {
  const texts = [];
  const review = [];
  const teaches = (where, text, asked = '') => typeof text === 'string' && texts.push({ where, text, asked });
  const asks = (text) => typeof text === 'string' && texts.push({ asks: text });
  const shows = (...names) => texts.push({ shown: names.filter((n) => typeof n === 'string').join(' ') });
  const list = (v, each) => (v ?? []).forEach(each);
  const comments = (where, q) => {
    const asked = [q.q, ...(q.options ?? []), ...(q.items ?? []), ...(q.accept ?? [])].join(' ');
    asks(q.q);
    teaches(`${where}.hint`, q.hint, asked);
    list(q.why, (why, k) => teaches(`${where}.why[${k}]`, why, asked));
    list(q.wrong, (w, k) => teaches(`${where}.wrong[${k}].why`, w.why, asked));
    list(q.solution, (line, k) => teaches(`${where}.solution[${k}]`, line, asked));
    teaches(`${where}.because`, q.because, asked);
    if (q.again) review.push([`${where}.again`, q.again]);
  };
  teaches('image.caption', lesson.image?.caption);
  asks(lesson.goal);
  lesson.blocks.forEach((b, i) => {
    const at = `blocks[${i}]`;
    shows(...(b.labels ?? []).map((l) => l.text));
    teaches(`${at}.text`, b.text);
    teaches(`${at}.image.caption`, b.image?.caption);
    if (b.type === 'algorithm') shows(...Object.values(ALGORITHMS[b.algorithm]).flat(), 'comparisons');
    list(b.keyframes, (f, k) => teaches(`${at}.keyframes[${k}].caption`, f.caption));
    if (b.type === 'steps')
      b.items.forEach((s, k) => {
        teaches(`${at}.items[${k}].text`, s.text);
        teaches(`${at}.items[${k}].image.caption`, s.image?.caption);
        for (const f of ['tip', 'mistake', 'why']) teaches(`${at}.items[${k}].${f}`, s[f]);
      });
    list(b.stages, (s, k) => (shows(s.name), teaches(`${at}.stages[${k}].text`, s.text)));
    shows(...(b.columns ?? []));
    list(b.rows, (r, k) => (shows(r.aspect), r.cells.forEach((c, n) => teaches(`${at}.rows[${k}].cells[${n}]`, c))));
    list(b.cards, (c, k) => (teaches(`${at}.cards[${k}].back`, c.back, c.front), shows(c.front)));
    list(b.checkpoints, (c, k) => (shows(c.name), teaches(`${at}.checkpoints[${k}].what`, c.what)));
    list(b.questions, (q, k) => comments(`${at}.questions[${k}]`, q));
    list(b.problems, (q, k) => comments(`${at}.problems[${k}]`, q));
    if (b.type === 'code') {
      asks(b.prompt);
      teaches(`${at}.hint`, b.hint, b.prompt);
      list(b.notes, (n, k) => teaches(`${at}.notes[${k}].text`, n.text));
      list(b.also, (a, k) => list(a.differs, (d, n) => teaches(`${at}.also[${k}].differs[${n}].text`, d.text)));
    }
  });
  for (const [where, q] of review) comments(where, q);
  list(lesson.keyPoints, (p, k) => teaches(`keyPoints[${k}]`, p));
  return texts;
}

// ---- What is hard -----------------------------------------------------------------------------------------------

const COMMON = /^(?:the|of|and|is|are|it|you|to|that)$/i;
const RESEARCHED = ['summary', 'facts', 'misconceptions', 'steps', 'examples'];

// The hard sentences of what a lesson teaches: [{ where, sentence, why: [what makes it hard, and what to do] }]. brief
// is the research the lesson is built from. The lesson has passed checkLesson.
export function hardSentences(lesson, brief = {}) {
  const texts = inOrder(lesson);
  const questions = new Set(texts.map((t) => t.asked ?? '')); // each once, however many comments answer it
  const every = [...texts.map((t) => t.text ?? t.asks ?? ''), ...questions].flatMap((text) => sentencesOf(plainly(text)));
  const words = every.flatMap((s) => s.match(WORD) ?? []);
  const english = words.filter((w) => COMMON.test(w)).length > words.length / 10;

  // How often each word is used, and whether it is only ever written as a name is.
  const uses = new Map();
  for (const s of new Set(every)) {
    wordsOf(s).forEach(({ word }, k) => {
      const use = uses.get(stem(word)) ?? { count: 0, small: false, name: false };
      use.count++;
      if (!/^\p{Lu}/u.test(word)) use.small = true;
      else if (k > 0) use.name = true;
      uses.set(stem(word), use);
    });
  }
  const stems = (text) => new Set(wordsOf(plainly(text)).map(({ word }) => stem(word)));
  const read = new Map([...questions].map((q) => [q, stems(q)])); // the words of a question, read before its comments
  const topic = stems(lesson.topic);
  const researched = stems(JSON.stringify(RESEARCHED.map((k) => brief[k] ?? '')));
  const ofCourse = (word) => {
    const { count = 0, small, name } = uses.get(stem(word)) ?? {};
    return count > 1 && (small || !name) && !topic.has(stem(word)) && researched.has(stem(word)) && !everyday(word.toLowerCase());
  };

  const found = [];
  const given = new Set(); // the words of the course that the lesson has given so far
  for (const { where, text, asked, asks, shown } of texts) {
    if (shown !== undefined) stems(shown).forEach((key) => given.add(key));
    const sentences = sentencesOf(asks ?? text ?? '');
    sentences.forEach((sentence, k) => {
      const s = plainly(sentence);
      const why = [];
      const long = where && stretch(sentence);
      if (long) why.push(`${long} words in one go: make it two sentences`);
      for (const w of english ? wordsOf(s) : []) {
        const key = stem(w.word);
        if (given.has(key) || !ofCourse(w.word)) continue;
        if (tells(s, w, sentences[k + 1])) given.add(key);
        else if (where && !read.get(asked).has(key)) {
          why.push(`"${w.word}" comes before what it is: the idea first, then its name`);
          given.add(key); // named once
        }
      }
      const known = (noun) => topic.has(stem(noun)) || given.has(stem(noun));
      const deed = where && english && !NAMING.test(s) && HIDDEN.map((re) => s.match(re)).find((m) => m && !known(m[1]));
      if (deed) why.push(`"${deed[0]}" hides who does what: say it with a verb (${DEEDS[deed[1].toLowerCase()]})`);
      if (why.length) found.push({ where, sentence, why });
    });
  }
  return found;
}

// The same in lines for teach's result, or none. The lesson is shown all the same.
export function plainNotes(lesson, brief) {
  const hard = hardSentences(lesson, brief);
  if (!hard.length) return [];
  return [
    `Hard to follow, in what teaches (the page shows the lesson all the same). Say ${hard.length === 1 ? 'this' : 'these'} again as to a bright five-year-old, just as true and shorter, and call teach once more with the whole lesson. What can't be said more simply may stay.`,
    ...hard.slice(0, SHOWN).map(({ where, sentence, why }) => `- ${where}: ${quoted(clip(sentence, 120))} ${why.join('; ')}.`),
    ...(hard.length > SHOWN ? [`- and ${hard.length - SHOWN} more like these.`] : []),
  ];
}
