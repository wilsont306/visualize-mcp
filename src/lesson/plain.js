// What is hard to follow in what a lesson teaches, for teach's result. A lesson's teaching texts (notes, steps, captions,
// hints, what a comment says after an answer, worked solutions, key points) are to read as for a bright five-year-old; its
// questions, options, problems, goal and code stay at the level of the course, and are never remarked on. Three things
// are looked for, each a sign a reader has to stop at:
// - a stretch of more than LONG words without a stop. In any language that puts spaces between its words.
// - a word of the course before its idea: not an everyday word, used more than once, in the research, and nothing up to
//   there has said what it is. English only.
// - a noun for a deed ("the rotation of the coil"), which hides who does what. English only.
// It would rather miss one than name a sentence that is fine: each line asks the model to write something again. Server
// only: the page does not load this, nor the list of everyday words. It runs at every teach call, and a hosted server has a
// few milliseconds for one (README, "On Cloudflare Workers"): each word is looked at once, and the dearer patterns only read
// the few words and sentences that can be something.
import { ALGORITHMS } from '../engines/algorithms.js';
import { clip, quoted } from '../page/asks.js';
import { isOwn } from '../research/brief.js';
import { EVERYDAY } from './everyday.js';
import { wordsOnly } from './lines.js';
import { UNSPACED } from './time.js';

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

// One key for the forms of a word (in lower case): merge, merges, merged, merging.
export const stem = (word) =>
  word
    .replace(/ies$/, 'y')
    .replace(/(s|x|z|ch|sh)es$/, '$1')
    .replace(/([^su])s$/, '$1')
    .replace(/([a-z]{3})(?:ed|ing)$/, '$1')
    .replace(/([b-df-hj-np-tv-z])\1$/, '$1')
    .replace(/e$/, '');

// ---- Sentences --------------------------------------------------------------------------------------------------

// The text as it is read aloud: a piece of code, or a row of numbers with their signs, is one word.
const plainly = (text) => text.replace(/`[^`\n]+`/g, 'x').replace(/\d[\d.,]*(?:[\s+\-−–×·*/=]+\d[\d.,]*)+/g, '1');
// A sentence ends at a stop with a space and a capital after it, or at a stop that is never anything else: the danda of
// Hindi and Bengali, the Urdu full stop, the Arabic question mark, those of Armenian, Burmese, Khmer and Ethiopic, and the
// wide ones of Chinese and Japanese, which no space follows.
const STOPS = '।॥۔؟։။។៕።。！？';
// What one starts with in place of a capital: a number ("5 cells", "−50 mV"), code, a sign ("√x"), the name of a quantity, one
// small letter with what is on it ("μ is", "p̂ =", "x₁ is", but not the word "a"), a name with a small letter before its
// capital ("mRNA", "pH"), or the letter of an item ("(b) the rate").
const OPENS = /[\p{Lu}\p{Lo}\p{N}\p{Sm}\p{Sc}`]|[-–]\p{N}|(?!a\s)\p{Ll}[\p{M}\p{N}′']*[\s,]|\p{Ll}{1,2}\p{Lu}|(?:\p{Ll}|[ivx]+)\)/.source;
// None ends after a word cut short, "e.g. x" or "Fig. (a)".
const CUT_SHORT = /(?<!(?:^|[\s(])(?:(?:e\.g|i\.e|cf|vs|viz|approx|ca|[Ff]igs?|[Ee]qs?|Dr|Mrs?|Ms|Prof|St)\.|[Nn]os?\.(?=\s+\p{N})))/.source;
const ENDS = new RegExp(`\\n+|(?<=[.!?…]["”’')\\]]?)${CUT_SHORT}\\s+(?=["“‘'([]?(?:${OPENS}))|(?<=[${STOPS}]["”’')\\]」』）]?)(?![${STOPS}"”’')\\]」』）])\\s*`, 'u');
const sentencesOf = (text) =>
  text
    .split(ENDS)
    .map((s) => s.trim())
    .filter(Boolean);
const PARTS = /[;:؛]\s|[；：፤]|\s[–—]\s|—/;
const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'.,-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu;
const LETTERS = LONG * 4; // the least a stretch to stop at has
// The words of the longest stretch of a sentence (as it is read aloud), where they make one to stop at: more than LONG, and
// not all short ones, as where a language writes each syllable by itself (Vietnamese). Else 0.
function stretch(s) {
  if (s.length < LETTERS + LONG) return 0; // too few, with what stands between them
  const words = s.split(PARTS).map((part) => part.match(WORD) ?? []);
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), []);
  return longest.length > LONG && longest.join('').length > LETTERS ? longest.length : 0;
}

// ---- Words of the course ----------------------------------------------------------------------------------------

// A word in an English text. Its 's is not part of it; "don't" is no word here.
const ENGLISH = /[a-zA-ZÀ-ɏ]+(?:[’'][a-zA-Z]+)?/g;
const COMMON = new Set(['the', 'of', 'and', 'is', 'are', 'it', 'you', 'to', 'that']);
const NOTHING = { key: null, common: false, deed: false };
const FREQUENT = { ...NOTHING, common: true };
// What there is to know of a word: key, which its forms share, or null for one on the list of everyday words.
function about(whole) {
  const word = whole.replace(/[’']s$/, '');
  if (/[’']/.test(word)) return NOTHING;
  const w = word.toLowerCase();
  if (COMMON.has(w)) return FREQUENT;
  const deed = isDeed(w);
  if (!deed && EVERYDAY.has(w)) return NOTHING;
  return { word, key: stem(w), common: false, deed, small: word[0] === w[0] };
}
// What stands in a text: words, those not on the list, each as about() says, with its place among all; deed, whether one of
// them is a noun for a deed; and how many words it has, how many of them are among the commonest, and how many letters.
// known: what about() said of each word met so far, so that it is asked once.
function read(text, known) {
  const all = text.match(ENGLISH) ?? [];
  const found = { words: [], deed: false, count: all.length, common: 0, letters: 0 };
  for (let place = 0; place < all.length; place++) {
    let it = known.get(all[place]);
    if (it === undefined) known.set(all[place], (it = LISTED.get(all[place]) ?? about(all[place])));
    found.letters += all[place].length;
    if (it.common) found.common++;
    if (it.deed) found.deed = true;
    if (it.key !== null) found.words.push({ ...it, place });
  }
  return found;
}
// Where such a word stands in its text.
function standing(text, { word, place }) {
  let k = 0;
  for (const { index } of text.matchAll(ENGLISH)) if (k++ === place) return { at: index, end: index + word.length };
}

// A sentence that gives a name...
const NAMING = /\b(?:call(?:s|ed)?|known\s+as|names?|named|means?|meaning|stands?\s+for|short\s+for|words?|terms?|labell?ed|says?)\b/i;
// ...or a word that is said to be what stands before it, by what comes just before the word and just after ("The orange
// one is hydroxide, the brown one bromine", "a small bag, the vesicle,", "(the pivot)", "and you have an arpeggio"). A name
// may have up to three words ("it keeps turning round: alternating current"). A sum says what a number is, too ("Multiply it
// by the beats in a minute to get the cardiac output")...
const SAID = [
  [/(?:\b(?:is|are|was|were|be)|[’']s)\s+(?:(?:an?|the|its|their|your|our|one|two|three|four|both|also|just|really|only|all)\s+)*(?:(?!(?:in|on|at|by|of|to|inside|under|over|near|from|with|for|between|behind|like|as|than|into|not|out|up|down|off|there|when|where|what|and|or)\s)[a-zà-ɏ]+\s+){0,2}["“]?$/i, /^(?:\s+[a-zà-ɏ]+){0,2}["”]?\s*(?:[.,;:!?)]|$|(?:and|or|that|which|with|of)\b)/i],
  [/,\s+(?:or\s+)?(?:(?:an?|the|its|their)\s+)?["“]?$/i, /^["”]?\s*[,.;:)]/],
  [/,\s+(?:or\s+)?(?:an?|the|its|their)\s+(?:[a-zà-ɏ]+\s+){0,2}["“]?$/i, /^(?:\s+[a-zà-ɏ]+){0,2}["”]?\s*[,.;:)]/i],
  [/,\s+(?:and|so)\s+(?:you|we|that|this|it)\s+(?:have|get|makes?|gives?|speak\s+of)\s+(?:(?:an?|the)\s+)?(?:[a-zà-ɏ]+\s+){0,2}["“]?$/i, /^(?:\s+[a-zà-ɏ]+){0,2}["”]?\s*[.,;:!?)]/i],
  [/\b(?:multiply|divide|add|subtract|times|plus|minus|take\s+away)\b.*\b(?:to\s+(?:get|find)|(?:you|we)\s+(?:get|have)|gives?|makes?)\s+(?:(?:you|an?|the|its|their|your|one)\s+){0,2}(?:[a-zà-ɏ]+\s+){0,2}$/i, /^(?:\s+[a-zà-ɏ]+){0,2}\s*(?:[.,;:!?)]|$)/i],
  [/\b(?:is|are)\s[^,]*,\s+(?:and\s+)?the\s[a-zà-ɏ\s]{2,40}\s$/i, /^\s*[.,;]/],
  [/[:–—]\s*(?:(?:an?|the)\s+)?(?:[a-zà-ɏ]+\s+){0,2}$/i, /^(?:\s+[a-zà-ɏ]+){0,2}\s*[.!?]?$/i],
  [/^\W*(?:(?:an?|the)\s+)?$/i, /^\s*[:–—]/],
  [/\([^)]*$/, /^[^(]*\)/],
  [/[“"‘]\s*(?:[a-zà-ɏ]+\s+){0,2}$/i, /^(?:\s+[a-zà-ɏ]+){0,2}\s*[”"’]/i],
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
  return NAMING.test(sentence) || NEXT.test(next) || EXPLAINED.some((a) => a.test(after)) || SAID.some(([b, a]) => b.test(before) && a.test(after));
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
const isDeed = (w) => Object.hasOwn(DEEDS, w) || Object.hasOwn(DEEDS, w.replace(/s$/, ''));
// Where one hides who does what, by what stands before it and after it: "the rotation of the coil", "an increase in pressure",
// "evaporation takes place", "undergoes a rapid expansion".
const HIDDEN = [
  { before: /\b(?:the|an?|this|that|its|their|any|each|every|no)\s+(?:[a-z]+\s+)?$/i, after: /^\s+of\s+(?:(?:the|an?|this|that|its|their|any|each|every|no)\s+)?[a-z]+/i },
  { of: /^(?:increase|decrease|reduction)$/i, before: /\b(?:the|an?|this|that|its|their|any|each|every|no)\s+(?:[a-z]+\s+)?$/i, after: /^\s+in\s+(?:(?:the|an?|this|that|its|their|any|each|every|no)\s+)?[a-z]+/i },
  { before: /$/, after: /^\s+(?:occur(?:s|red)?|takes?\s+place|took\s+place|(?:is|are|was|were)\s+(?:performed|carried\s+out))\b/i },
  { before: /\b(?:undergo(?:es)?|underwent|perform(?:s|ed)?|carr(?:y|ies|ied)\s+out|results?\s+in|resulted\s+in)\s+(?:(?:the|an?|this|that|its|their|any|each|every|no)\s+)?(?:[a-z]+\s+)?$/i, after: /^/ },
];
// The first of a sentence's nouns for a deed that does so, as { noun, said }: the noun, and with what stands round it.
function hides(sentence, nouns) {
  const each = nouns.map((w) => ({ noun: w.word, ...standing(sentence, w) }));
  for (const { of = /^/, before, after } of HIDDEN) {
    for (const { noun, at, end } of each) {
      const front = of.test(noun) && sentence.slice(0, at).match(before);
      const back = front && sentence.slice(end).match(after);
      if (back) return { noun, said: nearest(front[0]) + noun + back[0] };
    }
  }
}
// "the coil the rotation" has two articles before the noun: only the nearer one goes with it.
const nearest = (front) => front.replace(/^(?:the|an?|this|that|its|their|any|each|every|no)\s+(?=(?:the|an?|this|that|its|their|any|each|every|no)\s+$)/i, '');

// What about() says of the words of the list, once for all lessons.
const LISTED = new Map([...EVERYDAY].map((w) => [w, about(w)]));

// ---- A lesson's texts, in the order the student meets them ------------------------------------------------------

// Each is { where, text, asked, beside } for one that teaches (asked: the question it answers, whose words the student has read
// by then; beside: whether the idea it may name stands to its left, in the same row of a table), { asks } for one that asks, whose words are not held against anybody, or { shown } for the names the page
// sets on a thing or over its text. What the review asks comes after the last block, and the key points last.
const IDEA = 4; // words, at least, that say what something is
function inOrder(lesson) {
  const texts = [];
  const review = [];
  const teaches = (where, text, asked = '', beside = false) => typeof text === 'string' && texts.push({ where, text: wordsOnly(text), asked, beside });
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
    list(b.keyframes, (f, k) => (shows(...Object.values(f.names ?? {}), ...(f.arrows ?? []).map((a) => a.says)), teaches(`${at}.keyframes[${k}].caption`, f.caption)));
    if (b.type === 'steps')
      b.items.forEach((s, k) => {
        teaches(`${at}.items[${k}].text`, s.text);
        teaches(`${at}.items[${k}].image.caption`, s.image?.caption);
        for (const f of ['tip', 'mistake', 'why']) teaches(`${at}.items[${k}].${f}`, s[f]);
      });
    list(b.stages, (s, k) => (shows(s.name), teaches(`${at}.stages[${k}].text`, s.text)));
    // A ready-made picture names its parts and says what each is.
    if (b.type === 'scene') shows(...(b.picture.parts ?? []).flatMap((p) => [p.name, p.small, p.about]));
    shows(...(b.columns ?? []));
    list(b.rows, (r, k) => (shows(r.aspect), r.cells.forEach((c, n) => teaches(`${at}.rows[${k}].cells[${n}]`, c, '', r.cells.slice(0, n).some((left) => left.trim().split(/\s+/).length >= IDEA)))));
    list(b.cards, (c, k) => (teaches(`${at}.cards[${k}].back`, c.back, c.front), shows(c.front)));
    list(b.checkpoints, (c, k) => (shows(c.name), teaches(`${at}.checkpoints[${k}].what`, c.what)));
    list(b.questions, (q, k) => comments(`${at}.questions[${k}]`, q));
    list(b.problems, (q, k) => comments(`${at}.problems[${k}]`, q));
    if (b.type === 'code') {
      asks(b.prompt);
      teaches(`${at}.hint`, b.hint, b.prompt);
      teaches(`${at}.because`, b.because, b.prompt);
      list(b.notes, (n, k) => teaches(`${at}.notes[${k}].text`, n.text));
      list(b.also, (a, k) => list(a.differs, (d, n) => teaches(`${at}.also[${k}].differs[${n}].text`, d.text)));
    }
  });
  for (const [where, q] of review) comments(where, q);
  list(lesson.keyPoints, (p, k) => teaches(`keyPoints[${k}]`, p));
  return texts;
}

// ---- What is hard -----------------------------------------------------------------------------------------------

const RESEARCHED = ['summary', 'facts', 'misconceptions', 'steps', 'examples'];
const FIRST_IDEA = 'comes before what it is: the idea first, then its name';

// The hard sentences of what a lesson teaches: [{ where, sentence, why: [what makes it hard, and what to do] }]. brief
// is the research the lesson is built from. The lesson has passed checkLesson.
export const hardSentences = (lesson, brief) => readThrough(lesson, brief).found;

// Those sentences (found), and what they could be found to be in the lesson's language (sought): hard to follow in English,
// too long in another that puts spaces between its words, nothing (null) in one that puts none there.
function readThrough(lesson, brief = {}) {
  const known = new Map();
  const asRead = new Map();
  const sentences = (text = '') => {
    if (!asRead.has(text)) {
      asRead.set(text, sentencesOf(text).map((sentence) => {
        const s = plainly(sentence);
        return { sentence, s, ...read(s, known) };
      }));
    }
    return asRead.get(text);
  };
  const texts = inOrder(lesson);
  for (const { text, asks, asked } of texts) [text, asks, asked].forEach(sentences);
  const every = new Map([...asRead.values()].flat().map((one) => [one.s, one])); // each once, however often it stands there
  const total = (of) => [...every.values()].reduce((n, one) => n + of(one), 0);
  const english = total((one) => one.common) > total((one) => one.count) / 10 && total((one) => one.letters) > total((one) => one.s.length) / 2;

  // How often each word is used, and whether it is only ever written as a name is.
  const uses = new Map();
  for (const { words } of english ? every.values() : []) {
    for (const { key, small, place } of words) {
      let use = uses.get(key);
      if (use === undefined) uses.set(key, (use = { count: 0, small: false, name: false }));
      use.count++;
      if (small) use.small = true;
      else if (place > 0) use.name = true;
    }
  }
  const keys = (...all) => new Set(all.flatMap((one) => one.words.map((w) => w.key)));
  // The words of the topic, of what the student's own material is about, and of what the research says they need to know
  // first, are theirs already.
  const topic = keys(...[lesson.topic, ...(brief.sources ?? []).filter(isOwn).map((s) => s.title), ...(brief.prerequisites ?? [])].flatMap(sentences));
  let researched;
  const inResearch = (key) => (researched ??= keys(read(JSON.stringify(RESEARCHED.map((k) => brief[k] ?? '')).replace(/\\[nrt]/g, ' '), known))).has(key);
  const lookUp = new Map(); // whether somebody may have to look a word up
  const ofCourse = ({ word, key }) => {
    const { count, small, name } = uses.get(key);
    if (count < 2 || (name && !small) || topic.has(key)) return false;
    if (!lookUp.has(word)) lookUp.set(word, !everyday(word.toLowerCase()) && inResearch(key));
    return lookUp.get(word);
  };

  const found = [];
  const given = new Set(); // the words of the course that the lesson has given so far
  for (const { where, text, asked, beside, asks, shown } of texts) {
    if (shown) keys(read(plainly(shown), known)).forEach((key) => given.add(key));
    const all = sentences(asks ?? text);
    const said = asked && keys(...sentences(asked)); // the words of a question, read before its comments
    all.forEach(({ sentence, s, words, deed: noun }, k) => {
      const why = [];
      const long = where ? stretch(s) : 0;
      if (long) why.push(`${long} words in one go: make it two sentences`);
      for (const w of english ? words : []) {
        if (given.has(w.key) || !ofCourse(w)) continue;
        if (beside || tells(s, standing(s, w), all[k + 1]?.sentence)) given.add(w.key);
        else if (where && !said?.has?.(w.key)) {
          why.push(`"${w.word}" ${FIRST_IDEA}`);
          given.add(w.key); // named once
        }
      }
      if (where && english && noun && !NAMING.test(s)) {
        const deed = hides(s, words.filter((w) => w.deed && !topic.has(w.key) && !given.has(w.key)));
        const verb = deed && (DEEDS[deed.noun.toLowerCase()] ?? DEEDS[deed.noun.toLowerCase().replace(/s$/, '')]);
        if (deed) why.push(`"${deed.said}" hides who does what: say it with a verb (${verb})`);
      }
      if (why.length) found.push({ where, sentence, why });
    });
  }
  const unspaced = english ? 0 : total((one) => UNSPACED.reduce((n, [signs]) => n + (one.s.match(signs)?.length ?? 0), 0));
  const sought = english ? 'hard to follow' : unspaced > total((one) => one.s.length) / 5 ? null : 'too long';
  return { found, sought };
}

// The same in lines for teach's result, or none. The lesson is shown all the same. A new round costs the student a wait and
// what they have done, so it is asked for only when MANY sentences are hard; a word that comes too early is no reason for
// one either: the model can say what it is in the chat. again: the lesson is to be sent again (in: for another reason, so
// these are mended in the same go; out: whether it is now).
// test: it is a test, whose reasons and solutions are read once it is over, in no order. It is never asked for again.
const MANY = 4;
export function plainNotes(lesson, brief, { again = false, test = false } = {}) {
  const { found, sought } = readThrough(lesson, brief);
  const hard = test ? found.map((h) => ({ ...h, why: h.why.filter((w) => !w.endsWith(FIRST_IDEA)) })).filter(({ why }) => why.length) : found;
  if (!hard.length) return { lines: [], again, fine: sought && `no sentence was found ${sought}` };
  const heavy = hard.filter(({ why }) => why.some((w) => !w.endsWith(FIRST_IDEA))).length;
  const one = hard.length === 1;
  const lines = [
    test
      ? `The test is fine as it is: don't send it again for this. Of what they read once it is handed in, ${one ? 'a sentence is' : 'some sentences are'} hard to follow, so say ${one ? 'it' : 'them'} more simply when they ask, and next time write so from the start:`
      : again
        ? "In the same go, say these as to a bright five-year-old, just as true and shorter, where you keep them. What can't be said more simply may stay:"
        : heavy >= MANY
      ? "Hard to follow, in what teaches (the page shows the lesson all the same). Unless they have begun, say these again as to a bright five-year-old, just as true and shorter, and call teach once more with the whole lesson. What can't be said more simply may stay."
      : heavy
      ? `The lesson is fine as it is: don't send it again. ${one ? 'A sentence is' : 'Some sentences are'} hard to follow, so say ${one ? 'it' : 'them'} more simply when they ask about that step, and next time write so from the start:`
      : `The lesson is fine as it is: don't send it again. ${one ? 'A word' : 'Some words'} may come before the student knows what ${one ? 'it is' : 'they are'}, so say it in a few plain words when they ask about that step:`,
    ...hard.slice(0, SHOWN).map(({ where, sentence, why }) => `- ${where}: ${quoted(clip(sentence, 120))} ${why.join('; ')}.`),
    ...(hard.length > SHOWN ? [`- and ${hard.length - SHOWN} more like these.`] : []),
  ];
  return { lines, again: again || heavy >= MANY, fine: null };
}
