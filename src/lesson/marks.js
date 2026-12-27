// The marks of a machine's writing that are left in what a student reads, for the result of teach, practice and exam: a
// colon, a semicolon or a dash inside a sentence or a title, an exclamation mark, a little picture among the words, and
// the phrases everybody knows it by ("Here's the catch"). What can be mended without a doubt has been by then (signs.js),
// so these are for the writer. All that is shown is looked at, what asks as well as what teaches.
// It would rather miss one than name a line that is fine: a time, a ratio, code, a formula, what stands in quotes and a
// value after its name ("mass: 2 kg") are left alone. The phrases are looked for in English only, the signs in every
// language that puts spaces between its words. Server only: the page does not load this. Each text is looked at once.
import { clip, quoted } from '../page/asks.js';
import { AS_WRITTEN } from './check.js';
import { dashesIn, isPrinted, languageOf, readable } from './signs.js';
import { UNSPACED } from './time.js';

// A sign after a word and before another, or before a masked piece (code, a quote), which it may lead up to.
const COLON = /(?<=[\p{L}\p{N}\p{M})\]’”"'%*\uE000])[^\S\n]?:(?=[^\S\n]+(\S+))/gu;
const SEMICOLON = /(?<=[\p{L}\p{N}\p{M})\]’”"'%\uE000]);(?=\s+(\S))/gu;
const LEFT_OUT = /^[\uE000(["“‘]*\uE000/; // code or a quote comes next
// "mass: 2 kg", "At rest: 130 − 60 = 70 mL", "slope: Δy/Δx", "y: −3".
const VALUE = /^[(\[]?[-+−±≈<>~]?[$€£]?\p{N}|^\S*[=→+×÷/^√Δ₀-₉⁰-⁹]/u;
const FORMULA = /^[^.!?\n]{0,40}[=→≈≠≤≥<>]/;
// What stands before the colon is code with no backticks round it, or the name of a claim ("H₀: the app makes no difference").
const BEFORE = /\bfor \w+ in \S[^\n]*$|\b(?:def \w+\(|lambda\b)[^\n]*$|\b(?:while|if)\b[^\n]*(?:[=!<>]=?|\bin\b)[^\n]*\)?$|(?:^|\n)\s*(?:else|try|finally|\p{L}[₀-₉ₐ])$/u;

// The name of a film or a book with a colon of its own, inside a sentence: "Star Wars: A New Hope", "Act 1, Scene 2: Verona".
// In a title of ours the same shape is one the writer chose.
const WORK = /\p{Lu}[\p{L}'’]+\s+(?:\p{Lu}[\p{L}'’]+|\p{N}+)$/u;
const WORKS = /^\p{Lu}[\p{L}'’]*\s+\p{Lu}[\p{L}'’]+\s+\p{Lu}/u;
const OUR_TITLE = /(?:^|\.)(?:topic|title|summary|goal|name|aspect)$/;
// A piece of a program with no backticks round it: "for (i = 0; i < 3; i++)", "print(a); print(b)".
const IN_CODE = /[\p{L}\p{N}_\]]\([^()\n]*\)$|\([^()\n]*=[^()\n]*$/u;

const PRAISE = 'Great|Excellent|Awesome|Perfect|Well done|Good job|Great job|Nice work|Good work|Good question|Great question|Congratulations';
// Each with what it is told as. The first of a text is named, and no other.
const PHRASES = [
  /\bnot (?:just|only|merely|simply)\b[^.!?\n]{2,90}?[,;]? but\b(?! (?:not|when|if|only)\b)/i,
  /(?:\b(?:is|are|was|were)(?:n['’]t| not)|['’](?:s|re) not) (?:just|only|merely|simply|about)\b[^.!?\n]{2,70}[,;:—.] ?(?:it|they|this|that|these)(?:['’](?:s|re)| is| are| was| were)\b/i,
  /\bHere(?:['’]s| is) (?:the|a) (?:\w+ )?(?:thing|catch|kicker|twist|trick|secret|magic|deal|best part|fun part|punchline)(?=[.:,!?—]|$)/i,
  /\bThink of (?:it|this|that|them|these) (?:as|like)\b/i,
  /(?<![\p{L},] )\b(?:In essence|Simply put|Put simply|To put it simply|In a nutshell|In summary|To sum up|In conclusion|At the end of the day)(?=,)/u,
  /\bit(?:['’]s| is) (?:worth (?:noting|remembering|mentioning)|important to (?:note|remember))\b/i,
  /\blet['’]s\b/i,
  /\b(?:text)?books? calls? (?:it|this|that|these|them)\b/i,
  /\b(?:delv(?:e|es|ed|ing)|crucial(?:ly)?|testament to|(?:key|main) takeaways?|(?:vital|pivotal) role)\b/i,
  /(?<![\p{L},] )\bRemember:/u,
  new RegExp(`^(?:${PRAISE})[!,.]`),
];
// Most texts have none of these, and are read no further.
const SIGNS = /[:;!]/;
const DASHES = /[—―]|\s(?:--?|–)\s/;
const WORDS = /\b(?:not|n['’]t|here|think of|put|essence|nutshell|sum|conclusion|end of the day|worth|important|let|delv|crucial|testament|takeaway|role|remember|(?:text)?books? calls?|great|excellent|awesome|perfect|well done|good|nice|congratulations)/i;
// "Stop!", but not "5!" or "n!", nor in a name in the middle of a sentence ("Yahoo! was"), in Spanish, where it has another
// before it, or in what a first program prints. Nor in an option or on a card with a few words, which may be a greeting to
// learn by heart or what a program prints.
const SHOUT = /(?<=\p{L}\p{Ll}[”"’')]?)(?<!\b[Hh]ello,? [Ww]orld)!(?=[”"’')]?(?:\s+(?!\p{Ll}|\s)|$))/u;
const FEW = /\.(?:options\[\d+\]|items\[\d+\]|front|back)$/;
const PICTURE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;

// What is left in one text, as [{ at, what }].
// light: the sign may be right where it stands, so it is told and no more.
function marksIn(text, where, language) {
  const seen = readable(text);
  const found = [];
  for (const { index, 1: next } of seen.includes(': ') ? seen.matchAll(COLON) : []) {
    const [before, rest] = [seen.slice(Math.max(0, index - 80), index), seen.slice(index, index + 80).replace(/^\s?:\s+/, '')];
    if (LEFT_OUT.test(next) || VALUE.test(next) || FORMULA.test(rest) || BEFORE.test(before)) continue;
    if (!OUR_TITLE.test(where) && /^\p{Lu}/u.test(rest) && (WORK.test(before) || WORKS.test(rest))) continue;
    found.push({ at: index, what: 'a colon' });
  }
  for (const { index } of seen.includes(';') ? seen.matchAll(SEMICOLON) : []) if (!/\p{sc=Greek}\p{sc=Greek}$/u.test(seen.slice(Math.max(0, index - 2), index)) && !IN_CODE.test(seen.slice(Math.max(0, index - 80), index))) found.push({ at: index, what: 'a semicolon' });
  if (language && DASHES.test(seen)) for (const { from, is } of dashesIn(seen)) if (is !== 'odd' && !isSaidBy(seen, from)) found.push({ at: from, what: 'a dash', light: is === 'doubt' });
  const shout = seen.includes('!') && !seen.includes('¡') && !(FEW.test(where) && text.split(/\s+/).length < 5) ? seen.search(SHOUT) : -1;
  if (shout >= 0) found.push({ at: shout, what: 'an exclamation mark', light: true });
  const picture = seen.search(PICTURE);
  if (picture >= 0) found.push({ at: picture, what: 'an emoji' });
  if (language === 'english' && WORDS.test(seen)) {
    for (const phrase of PHRASES) {
      const said = seen.match(phrase);
      if (said) found.push({ at: said.index, what: `"${clip(said[0].trim(), 50)}"` });
    }
  }
  return found.sort((a, b) => a.at - b.at);
}
const isSaidBy = (seen, at) => /\uE000\s*$/.test(seen.slice(0, at)) && /^\s*[—―–-]+\s*(?:\p{Lu}[\p{L}.'’-]+[\s,]*){1,4}/u.test(seen.slice(at));

/** All that is left in a lesson that passed checkLesson: [{ where, sentence, what: ['a colon', ...], light }], one for each text. */
export function marksLeft(lesson) {
  const found = [];
  let language;
  let unspaced;
  const look = (text, where) => {
    if (!(SIGNS.test(text) || DASHES.test(text) || WORDS.test(text) || PICTURE.test(text)) || AS_WRITTEN.test(where)) return;
    if (language === undefined) {
      language = languageOf(lesson);
      unspaced = language === null && isUnspaced(lesson);
    }
    if (unspaced) return;
    const marks = marksIn(text, where, language);
    if (!marks.length) return;
    found.push({ where, sentence: around(text, marks[0].at), what: [...new Set(marks.map((m) => m.what))], light: marks.every((m) => m.light) });
  };
  const go = (v, where) => {
    if (typeof v === 'string') return look(v, where);
    if (Array.isArray(v)) return v.forEach((x, k) => go(x, `${where}[${k}]`));
    if (v && typeof v === 'object') for (const k in v) if (k !== 'picture' && !((k === 'options' || k === 'items') && isPrinted(v))) go(v[k], where ? `${where}.${k}` : k);
  };
  go(lesson, '');
  return found;
}

// ---- In lines ---------------------------------------------------------------------------------------------------

const SHOWN = 8; // the most texts shown in one reply
// A new round costs the student a minute or two, and what they have done. So a lesson is asked for once more only when its
// writer has passed the rule by: a colon here and there is for the next one. Lessons written before there was a rule have
// about six of these texts, and one written by it has none or a few. What may be right as it is counts for nothing: an
// exclamation mark in a lesson on greetings, a dash that may be a minus.
const MANY = 10;
export const isMany = (left) => left.filter((x) => !x.light).length >= MANY;
const HOW = 'full stops and commas, as you would say it to a friend';
/**
 * What is left (marksLeft), in lines for the result, or none. asks: the lesson is to be sent again for these. again: it is
 * to be sent again for another reason, so these go in the same go. set: "problems" or "test" for what is not a lesson,
 * which is never asked for again. mended: how many texts had a sign taken out before the page showed them. told: another
 * remark has said that the lesson is fine as it is.
 */
export function markNotes(left, { asks = false, again = false, set = null, mended = 0, told = false } = {}) {
  const rest = left.slice(SHOWN);
  const fine = told ? '' : ` ${{ problems: "The problems are fine as they are, so don't send them again.", test: "The test is fine as it is, so don't send it again." }[set] ?? "The lesson is fine as it is, so don't send it again."}`;
  const lead = asks
    ? `What the student reads has the marks of a machine's writing in ${left.length} places (the page shows the lesson all the same). Unless they have begun, write these again with ${HOW}, change no fact, and call teach once more with the whole lesson:`
    : again
      ? `In the same go, write these with ${HOW}, and change no fact:`
      : `Some of what the student reads has the marks of a machine's writing.${fine} Next time write ${HOW}:`;
  const [text, its] = mended === 1 ? ['One text', 'its dash, colon or semicolon'] : [`${mended} texts`, 'their dashes, colons or semicolons'];
  return [
    ...(left.length ? [lead, ...left.slice(0, SHOWN).map(({ where, sentence, what }) => `- ${where}: ${quoted(clip(sentence, 120))} has ${what.join(', ')}.`)] : []),
    ...(rest.length ? [asks || again ? `- and ${rest.length} more: ${rest.map((x) => x.where).join(', ')}.` : `- and ${rest.length} more like these.`] : []),
    // One reply says how to write once. What was mended needs no word when the rest is to be written again.
    ...(mended && !(left.length && (asks || again)) ? [`${text} had ${its} taken out before the page showed ${mended === 1 ? 'it' : 'them'}.${left.length ? '' : ` Next time write ${HOW}.`}`] : []),
  ];
}

const isUnspaced = (lesson) => {
  const all = JSON.stringify(lesson);
  return UNSPACED.reduce((n, [signs]) => n + (all.match(signs)?.length ?? 0), 0) > all.length / 10;
};
// The sentence that holds the place.
function around(text, at) {
  const from = Math.max(0, ...['. ', '? ', '! ', '\n'].map((end) => text.lastIndexOf(end, at - 1) + end.length).filter((k) => k <= at && k > 1));
  const end = text.slice(at).search(/[.?!](?=\s)|\n/);
  return text.slice(from, end < 0 ? text.length : at + end + 1).trim();
}
