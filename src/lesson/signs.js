// The signs that a machine's writing has and a friend's talk has not. What the student reads has no dash between the
// parts of a sentence, and no colon or semicolon between two of them. The writer is told so (learn.js). What slips
// through is mended here, so that nobody waits for it. A dash becomes a comma, a full stop or a pair of brackets, and a
// colon or a semicolon between two whole sentences becomes a full stop. Only these signs change, and the size of the
// letter after one. No word does.
// It would rather leave a sign than change what a text says. So these stay as they are: code, web addresses, what stands
// in quotes (the student's own notes, say), a minus, a range, a bond, a name with a dash in it, and whatever it can't
// tell. marks.js names what is left for the writer. The page mends a lesson in the same way (cleanLesson in check.js),
// since it shows one before the server has answered.

// ---- Which language ---------------------------------------------------------------------------------------------

const ENGLISH = /\b(?:the|of|and|is|are|it|you|that)\b/gi;
// Little words of the other languages in which a dash is only a pause: Spanish, French, German, Portuguese, Italian, Dutch,
// Danish, Norwegian and Swedish. In Polish or Russian it stands for "is", and in Chinese it is another sign.
const WESTERN = /(?<!\p{L})(?:el|los|las|una|que|del|por|le|les|des|est|dans|une|qui|der|die|das|und|ist|eine|nicht|het|een|van|não|uma|são|os|il|che|della|è|och|är|det|som|og|er|på)(?!\p{L})/giu;
const ENOUGH = 4000; // letters to tell a language by
/** The language of the texts in a lesson, as far as it matters here: 'english', 'western', or null for any other. */
export function languageOf(lesson) {
  let text = '';
  const read = (v) => {
    if (typeof v === 'string') text += `${v} `;
    else if (v && typeof v === 'object') for (const k in v) if (text.length < ENOUGH) read(v[k]);
  };
  read(lesson);
  const words = text.split(/\s+/).length - 1;
  const has = (re) => (text.match(re)?.length ?? 0) > words / 12;
  return has(ENGLISH) ? 'english' : has(WESTERN) ? 'western' : null;
}

// ---- What stays as it is ----------------------------------------------------------------------------------------

const KEPT = '\uE000'; // one of these for each character of what is not to be read
const hide = (s) => KEPT.repeat(s.length);
const CODE = /```[^]*?(?:```|$)|`[^`\n]+`/g;
const ADDRESS = /\bhttps?:\/\/\S+|\bwww\.\S+/g;
const QUOTED = /“[^”\n]*”|„[^“”\n]*[“”]|«[^»\n]*»|(?<![\p{L}\p{N}])"[^"\n]*"(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])‘[^‘\n]*?’(?!\p{L})/gu;
/** The text with nothing to read in its code, its web addresses and its quotes. It is as long as before, so places in it stay. */
export function readable(text) {
  let seen = text;
  if (text.includes('`')) seen = seen.replace(CODE, hide);
  if (/www\.|:\/\//.test(seen)) seen = seen.replace(ADDRESS, hide);
  return /["“„«‘]/.test(seen) ? seen.replace(QUOTED, hide) : seen;
}

/** Whether a question's options are what a program prints ("What does this print?"), which stays as the program has it. */
export const isPrinted = ({ q }) => typeof q === 'string' && /\bprint(?:s|ed)?\b|`[^]*\boutputs?\b|\boutputs?\b[^]*`/i.test(q);

// ---- Whether some words are a sentence of their own, in English --------------------------------------------------

const list = (words) => new Set(words.split(/\s+/));
const HELPS = list("is are was were isn't aren't wasn't weren't has have had hasn't haven't hadn't does do did doesn't don't didn't can can't cannot could couldn't will won't would wouldn't should shouldn't may might must mustn't");
// Verbs that are nothing else, as "it" has them and as "they" have them...
const SURE_IT = list('goes went gets got takes took gives gave makes keeps becomes became comes came brings says knows knew thinks sees grows grew fell loses chooses chose carries builds eats ate seems lets puts happens opens closes joins follows contains begins began belongs depends produces absorbs attracts repels needs feels meets holds sits sat stood tells finds sends pays buys sells writes wrote reads learns adds asks works wants stays drew flew froze broke woke');
const SURE_THEY = list('go went get got take took give gave make keep become became come came bring say know knew think see grow grew lose choose chose carry build eat ate seem let put happen join follow contain begin began belong depend produce absorb attract repel need feel meet hold sit sat stood tell find send pay buy sell write wrote read learn add ask want stay rush push pull move turn stop start leave store lift fall rise flow break bend sink spin swim open close melt burn hit touch work run split drop slide swing fold float share help use show mean cause change cover fill pass reach live die');
// Said of one and of many alike. None of them also stands before a thing, as "built" does in "a house built in 1900".
const SURE_PAST = list('went took gave became came knew grew fell chose ate wrote drew flew froze broke woke ran sank swam began drove spoke shook threw blew');
// ...and those that are the name of a thing too. What comes next tells, or that nothing does: "the magnet pushes the wire" and
// "the coil turns", not "the last turns".
const MAYBE_IT = list('pushes pulls turns moves stops starts leaves runs falls rises breaks splits uses shows calls means causes flows changes helps rolls swings slides lands covers fills burns shines stands lies hits counts touches spins drops cuts points cools heats melts bends stretches passes reaches ends');
const COUNTED = /^(?:last|first|next|other|same|main|left|right|top|few|many|more|most|two|three|four|five|six|seven|eight|nine|ten|\d+|of|and|or)$/;
const AFTER_VERB = list("the a an its their your his her our my it them this that these those you us me each every one no nothing more less up down out away back off over apart together again faster slower into onto through round around");
const PERSON = list('i you we they he she it');
const THING = list('here this that these those there one two three four five six seven eight nine ten many few each both all some none nobody nothing everybody everyone everything somebody someone something');
const SHORTENED = /^(?:(?:i|you|we|they|he|she|it|that|there|here|everything|nothing|everyone)'(?:s|re|ll|ve|m|d)|let's)$/;
const ARTICLES = list('the a an its their his her your our my every each no another some any two three four five six seven eight nine ten many most few both all');
const LITTLE = /^(?:also|just|only|always|never|still|then|now|really|often|usually|both|all|simply|even|already|soon|first|not|together|\p{L}+ly)$/u;
// What a sentence of its own does not start with: a word that joins it to what stands before, or that asks.
const JOINS = list("and but or nor yet so because since as which who whose whom where when while if unless until though although whereas like such with without within for to into in on at by from of off than not even especially particularly mostly perhaps maybe except including instead rather namely about around over under between before after during through how what why whether whatever wherever whenever almost nearly up down out plus minus per via that's");
const STOPS_IT = list("that which who whose whom where when while if as because than how what why whether until unless before after but or");
const WORDS = /[\p{L}\p{N}\uE000][\p{L}\p{M}\p{N}'\uE000-]*/gu;
/**
 * Whether the words say something on their own, with somebody or something and what it does. Only the first of them are looked
 * at, up to a comma, and only a sure one counts.
 */
export function isWhole(words) {
  const said = (words.replace(/’/g, "'").toLowerCase().split(/[,;:.!?()\n]/, 1)[0].slice(0, 120).match(WORDS) ?? []).slice(0, 10);
  let i = said.length > 2 && (/^(?:then|now|so|sometimes|usually|often|soon|later|today)$/.test(said[0]) || (said[0] === 'here' && PERSON.has(said[1]))) ? 1 : 0;
  const first = said[i];
  if (!first || said.length < 2) return false;
  if (SHORTENED.test(first)) return true;
  const past = (k) => {
    while (LITTLE.test(said[k] ?? '')) k++;
    return k;
  };
  // they: whether more than one does it, where that is known.
  const isVerb = (k, they) => {
    const [thing, w, next = ''] = [said[k - 1], said[k], said[k + 1]];
    if (!w) return false;
    if (HELPS.has(w) || SURE_PAST.has(w) || (they !== true && SURE_IT.has(w)) || (they !== false && SURE_THEY.has(w))) return true;
    if (they === true || COUNTED.test(thing)) return false;
    return MAYBE_IT.has(w) ? !next || AFTER_VERB.has(next) || /..er$|^\d/.test(next) : /[^sui]s$/.test(w) && ARTICLES.has(next);
  };
  if (PERSON.has(first)) {
    const v = said[past(i + 1)];
    return Boolean(v) && !JOINS.has(v) && !ARTICLES.has(v);
  }
  if (THING.has(first) && isVerb(past(i + 1))) return true;
  const named = ARTICLES.has(first);
  if (!named && (JOINS.has(first) || LITTLE.test(first) || /(?:ing|ed)$/.test(first))) return false;
  // Then the verb comes after the thing that does it, which may take a few words.
  for (let k = i + (named ? 2 : 1); k < Math.min(said.length, i + (named ? 6 : 3)); k++) {
    if (STOPS_IT.has(said[k]) || STOPS_IT.has(said[k - 1]) || PERSON.has(said[k])) return false; // "the part it needs"
    let thing = k - 1;
    while (thing > i && LITTLE.test(said[thing])) thing--; // "proteins still get in"
    const many = /(?:[^s]s|people|children|men|women|\bdata)$/.test(said[thing]);
    if (!LITTLE.test(said[k]) && isVerb(k, many)) return true;
  }
  return false;
}
const ASKS = /^\s*(?:what|which|who|whose|where|when|why|how|is|are|was|were|does|do|did|can|could|will|would|should|has|have)(?:n['’]t)?\s/i;
// What a sentence tells somebody to do: "Look at the tail", "Try it".
const DOES = /^\s*(?:(?:don['’]t|do\s+not|never)\s+\p{L}|(?:look|say|think|try|press|count|check|read|ask|guess|watch|notice|use|take|put|write|find|keep|do|go|see|hold|set|start|follow|make|give|draw|compare|pick|turn|push|pull|treat)\s+(?:the|a|an|at|it|its|them|this|that|these|those|again|about|how|what|which|for|your|twice|first|slowly|still|care|by|to|with|on)\b)/iu;
const UNLESS_JOINED = /^\s*(?:if|when|while|because|since|as|after|before|once|although|though|unless|until|whenever|where|by|in|on|at|for|with|without|to|from|during)\s/i;

// ---- What counts as a dash --------------------------------------------------------------------------------------

// A long dash, or two hyphens for one; or a shorter one or a hyphen. All but the long one have a space on each side.
const DASH = /[^\S\n]*[—―]+[^\S\n]*|[^\S\n]+(?:--?|–)[^\S\n]+/g;
const NEXT = /^[("'‘“\[¿¡*]*([\p{L}\p{N}\uE000$€£√−-][\p{L}\p{M}\p{N}\uE000'’.⁺⁻′″]*)/u;
const LAST = /([\p{L}\p{N}\uE000%°][\p{L}\p{M}\p{N}\uE000'’⁺⁻′″]*)[)\]"'’”.,;:!?…%*]*$/u;
const isWord = (w) => /^\p{L}?\p{Ll}[\p{Ll}\p{M}'’]*$/u.test(w) && (w.length > 1 || w === 'a');
const isName = (w) => /^\p{Lu}[\p{Ll}\p{M}'’]+$/u.test(w) && !SMALL.has(w);
const isUnit = (w) => /^(?:\p{Lu}\p{Ll}?|\p{Ll})[\p{N}\p{M}₀-₉⁰-⁹⁺⁻'’′″]*$|^[\p{Lu}\p{Ll}]{0,2}\p{N}[\p{L}\p{N}.,]*$|^\p{Lu}+[₀-₉⁰-⁹⁺⁻][\p{L}\p{N}₀-₉⁰-⁹⁺⁻]*$/u.test(w) && !/^(?:a|I|A)$/.test(w); // C, CH₃, n, 1914, 5
const DAY = /^(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
const SUM = /[=≈×÷+^√≤≥<>→]|\s\*\s|[\w)]\*[\w(]/;
const COMMAND = /\b(?:git|npm|npx|node|docker|cargo|grep|curl|SELECT|INSERT)\b/;
// Words between which a short dash may take away: "Profit is revenue – costs".
const TAKES_AWAY = /\b(?:is|are|equals?|gives?|means|be|of|by|find|get|subtract|compute|calculate|work\s+out)\s+(?:\S+\s+){0,4}\S+\s*$/i;
// The name of a part of something that goes in order: "Step 2 — Add salt".
const STEP = /^\s*(?:step|part|chapter|unit|lesson|section|stage|phase|level|act|scene|rule|case|example|figure|table|day|week|paso|parte|étape|partie|schritt|teil)\s+(?:\d+|[a-z]|[ivx]+)\s*$/i;

const count = (s) => s.split(/\s+/).filter(Boolean).length;
const firstOf = (s) => (s.match(/[\p{L}\p{N}\uE000][\p{L}\p{M}\p{N}'’\uE000]*/u)?.[0] ?? '').replace(/’/g, "'").toLowerCase();
// Whether some words have a verb in them, as far as that is sure.
function hasVerb(s) {
  if (s.split(/[,;:]/).some((some) => isWhole(some.replace(UNLESS_JOINED, '')) || DOES.test(some))) return true;
  const said = s.replace(/’/g, "'").toLowerCase().match(WORDS) ?? [];
  return said.some((w, k) => HELPS.has(w) || SURE_IT.has(w) || SURE_PAST.has(w) || (k > 0 && ((/[^sui]s$|..ed$/.test(w) && ARTICLES.has(said[k + 1])) || (PERSON.has(said[k - 1]) && !JOINS.has(w)))));
}
// Whether some words go on after what stood between two dashes: "is 5", "keeps the recipes", "protects the brain", "and then".
// sign: they start with a formula, which no word with an s can be the many of ("Ca²⁺ – the signal – rushes in").
const goesOnWith = (s, sign) => {
  const said = (s.replace(/’/g, "'").toLowerCase().match(WORDS) ?? []).slice(0, 4);
  while (said.length > 1 && LITTLE.test(said[0])) said.shift();
  const [w = '', next = ''] = said;
  return HELPS.has(w) || SURE_IT.has(w) || SURE_PAST.has(w) || JOINS.has(w) || /..ed$/.test(w) || (MAYBE_IT.has(w) && next !== '') || ((SURE_THEY.has(w) || /[^sui]s$/.test(w)) && (sign || AFTER_VERB.has(next) || ARTICLES.has(next)));
};
// What stands between two dashes and is no amount to take away: "a bare proton", "from 1914 to 1918", "not the nucleus", "red,
// green and blue".
const isAside = (s) => /,\s*(?!(?:and|so|but|or)\b)\S|^\s*(?:an?|\p{L}+ly)\s/iu.test(s) || THING.has(firstOf(s)) || (JOINS.has(firstOf(s)) && !/^\s*(?:plus|minus)\s/i.test(s));
// Only the name of a thing, or an order to do something with one: "costs", "the cost of the flour".
const isBare = (s) => count(s) < 6 && !/,/.test(s) && (/^\s*what\s/i.test(s) || !JOINS.has(firstOf(s))) && !/^\s*an?\s/i.test(s) && !isWhole(s) && !s.match(WORDS)?.some((v) => HELPS.has(v.toLowerCase()));

/**
 * Where a dash stands in a readable text: [{ from, to, long, is }]. Not a minus, a range, a bond, a name or an option of a
 * command. is: 'pause' between the parts of a sentence, 'doubt' where it may join two words or take one amount from another,
 * and 'odd' where nobody can tell. Only a pause is mended, and only where all the dashes of its sentence are one.
 */
export function dashesIn(seen) {
  if (!A_DASH.test(seen)) return [];
  return spans(seen).flatMap(([from, to]) => {
    const all = [...seen.slice(from, to).matchAll(DASH)].map(({ 0: sign, index }) => ({ from: from + index, to: from + index + sign.length, sign: sign.trim(), long: /[—―]|--/.test(sign), spaced: /^\s.*\s$/.test(sign) }));
    if (!all.length) return [];
    const line = seen.slice(seen.lastIndexOf('\n', from) + 1, (seen.indexOf('\n', from) + 1 || seen.length + 1) - 1);
    // Who speaks, line by line, as many languages write it: "—Hola —dijo Juan—".
    if (/^\s*[—―][\p{L}¿¡]/u.test(line)) return all.map(({ from, to, long }) => ({ from, to, long, is: 'odd' }));
    // Two of a kind round some words, after which the sentence goes on: "x – the unknown – is 5".
    const [one, two] = all;
    const pair = all.length === 2 && one.sign === two.sign && one.spaced === two.spaced && (isAside(seen.slice(one.to, two.from)) || goesOnWith(seen.slice(two.to, two.to + 80), isUnit(seen.slice(Math.max(from, one.from - 80), one.from).match(LAST)?.[1] ?? '')));
    return all.flatMap(({ from: at, to: end, long, ...sign }, k) => {
      const is = kindOf(seen, { at, end, long, ...sign }, { line, all, pair, k, from, to });
      return is ? [{ from: at, to: end, long, is }] : [];
    });
  });
}
const cut = (text) => text.split(/[.!?)\n]/, 1)[0];
function kindOf(seen, { at, end, sign, long, spaced }, { line, all, pair, k, from, to }) {
  const [before, after] = [seen.slice(Math.max(0, at - 80), at).replace(/[^\S\n]+$/, ''), seen.slice(end, end + 80)];
  const [last, next] = [before.slice(-40).match(LAST)?.[1], after.match(NEXT)?.[1]?.replace(/\.$/, '')];
  if (last === undefined || next === undefined) return 'odd';
  if (isUnit(last) && isUnit(next)) return null; // 1914—1918, C—C, n – 1
  if ((/^[-−–$€£]?\p{N}/u.test(next) && /\p{N}[^\S\n]?[\p{L}°%/.]{1,6}$/u.test(before)) || (DAY.test(last) && DAY.test(next))) return null; // 9 am – 5 pm, May – June
  const kept = last.includes(KEPT) || next.includes(KEPT);
  if (!spaced && !isWord(last) && !isWord(next) && !kept) return null; // NaCl—HCl
  // What stands on each side of it in its sentence, up to the next dash.
  const left = seen.slice(Math.max(k ? all[k - 1].to : from, at - 200), at);
  const right = cut(seen.slice(end, Math.min(all[k + 1]?.from ?? to, end + 200)));
  if (STEP.test(left) && k === 0) return 'pause';
  if (sign === '--' && COMMAND.test(line)) return null;
  if (long) {
    if (pair) return 'pause';
    if (SUM.test(left) && count(right) < 3) return null; // profit = revenue — costs
    // Two names, or two words that make one: "Hardy—Weinberg", "the supply — demand curve".
    if (all.length > 1 || kept || count(right) > 3 || count(left.replace(/^\s*(?:the|an?)\s/i, '')) !== 1) return 'pause';
    const joined = ![JOINS, PERSON, THING, ARTICLES].some((some) => some.has(firstOf(right))) && !/,/.test(right) && !hasVerb(right);
    return joined && !UNLESS_JOINED.test(left) && !/[.,;:!?…]$/.test(left) && (/^\s*(?:the|an?)\s/i.test(left) || !spaced || (isName(last) && isName(next))) ? 'doubt' : 'pause';
  }
  if (/^[^\p{L}\uE000]*$/u.test(before) || (isName(last) && isName(next))) return null;
  if (SUM.test(line) || /^\s*-\s/.test(line)) return null;
  if (pair && count(left) > 0) return 'pause';
  const [w, x] = [last, next].map((s) => isWord(s) || isName(s) || SMALL.has(s) || /^\p{Lu}{2,}$/u.test(s));
  if (!w || !x) return 'odd';
  if (!/\s/.test(right.trim()) && !/\s/.test(left.trim())) return all.length > 1 ? 'doubt' : null; // low – high
  // The last of its sentence, with only the name of a thing after it. So is each before it.
  const rest = cut(after).trim();
  if (TAKES_AWAY.test(before.replace(/\s(?:--?|–)\s/g, ' ')) && rest.split(/\s(?:--?|–)\s/).every(isBare)) return null;
  // One amount less another: "Revenue - cost is the profit", "Net force is push - friction, and so on", "comes from revenue - cost".
  const first = firstOf(right);
  if (JOINS.has(first) || PERSON.has(first) || THING.has(first) || SHORTENED.test(first)) return 'pause';
  if (!hasVerb(left)) return count(left) > 5 ? 'pause' : 'doubt'; // a long one has a verb we don't know
  const [thing, then] = right.split(/[,;:]/);
  if (!isBare(thing) || isWhole(right)) return 'pause';
  if (then !== undefined) return TAKES_AWAY.test(left) && /^\s*(?:and|so|but|which|where)\s/i.test(then) ? 'doubt' : 'pause';
  const told = /^\s*(?:the|its|their|this|that|these|those)\s/i.test(thing) || (left.match(WORDS) ?? []).slice(-3).some((v) => /^one$/i.test(v) || ARTICLES.has(v.toLowerCase()));
  return told && !DOES.test(left) ? 'pause' : 'doubt';
}

// ---- Mending ----------------------------------------------------------------------------------------------------

// Where a sentence ends. Not after a word cut short: "e.g. a stone".
const END = /[.!?…][”"’')\]\uE000]*(?=\s)|\n/gu;
const CUT_SHORT = /(?:^|[\s(])(?:e\.g|i\.e|vs|cf|approx|Dr|Mrs?|Ms|St|Fig|Nos?)\.$/;
const SMALL = list('The A An It This That These Those What How Why When Where Which Who And But Or So Its Their Your In On At For With To From As');
const spans = (seen) => {
  const all = [];
  let from = 0;
  const add = (to) => {
    while (from < to && /\s/.test(seen[from])) from++;
    if (to > from) all.push([from, to]);
    from = to;
  };
  for (const { 0: end, index } of seen.matchAll(END)) {
    const to = end === '\n' ? index : index + end.length;
    if (end !== '.' || !CUT_SHORT.test(seen.slice(Math.max(0, to - 8), to))) add(to);
  }
  add(seen.length);
  return all;
};
// What stands in brackets is a sentence part of its own: [from, to] of each pair, and the rest with nothing to read there.
const BRACKETS = /\([^()\n]*\)|\[[^[\]\n]*\]/g;

/** Whether there may be something to mend in a text. */
export const HAS_SIGN = /[—―]|\s(?:--?|–)\s|[:;]\s/;
const A_DASH = /[—―]|\s(?:--?|–)\s/;
/**
 * The texts of a lesson are mended one by one, with the language of the whole. Done again it changes nothing. Of a sentence all
 * the dashes go, or none does: with one of two taken out it would read worse than before.
 */
export function mendSigns(text, language = 'english') {
  if (!language || !HAS_SIGN.test(text)) return text;
  const seen = readable(text);
  const edits = []; // { from, to, put, up, down }: up, the next letter becomes a capital; down, a small one
  const dashes = dashesIn(seen);
  if (dashes.length) {
    for (const [from, to] of spans(seen)) {
      const here = dashes.filter((d) => d.from >= from && d.to <= to);
      if (!here.length || here.some((d) => d.is !== 'pause')) continue;
      const inner = [...seen.slice(from, to).matchAll(BRACKETS)].map((m) => [from + m.index + 1, from + m.index + m[0].length - 1]);
      const within = (d) => inner.find(([a, b]) => d.from >= a && d.to <= b);
      const outside = seen.slice(0, to).replace(BRACKETS, hide);
      for (const [a, b] of inner) edits.push(...part(seen, a, b, here.filter((d) => within(d)?.[0] === a), language, true));
      edits.push(...part(outside, from, to, here.filter((d) => !within(d)), language, false));
    }
  }
  const mended = apply(text, edits);
  if (language !== 'english' || !/[:;]\s/.test(mended)) return mended;
  return apply(mended, joints(readable(mended)));
}

// The first letter of a sentence, but not of what is code or the name of a quantity: "range(2, 5) stops", "a and b are", "pH is".
const LOWER = /^["'“‘([]*(?:\p{Ll}[\p{L}\p{N}\p{M}]*[\p{Lu}\p{N}_([=./]|\p{Ll}\s(?!(?<=a\s)(?!(?:and|or|is|are|was|has|gets?|grows?)\s)\p{L}))/u;
function apply(text, edits) {
  let out = text;
  for (const { from, to, put, up, down } of edits.sort((a, b) => b.from - a.from)) {
    let rest = out.slice(to);
    if (up && !LOWER.test(rest)) rest = rest.replace(/^(["'“‘([]*)(\p{Ll})/u, (_, open, letter) => open + letter.toUpperCase());
    if (down) rest = rest.replace(/^\p{Lu}/u, (letter) => letter.toLowerCase());
    out = out.slice(0, from) + put + rest;
  }
  return out;
}

const LEADS_ON = /\s(?:that|if|when|while|because|since|as|once|until|unless|although|though|where|for|in|on|at|with)\s/i;
// What the dashes of one sentence, or of what stands in brackets in it, become.
function part(seen, from, to, dashes, language, inBrackets) {
  if (!dashes.length || dashes.length > 2) return [];
  const [one, two] = dashes;
  const end = seen.slice(from, to).search(/[.!?…]+[”"’')\]]*$/);
  const close = end < 0 ? to : from + end;
  const asks = seen.slice(close, to).includes('?');
  const before = seen.slice(from, one.from);
  const words = (s) => s.split(/\s+/).filter(Boolean).length;
  if (two) {
    const [between, after] = [seen.slice(one.to, two.from), seen.slice(two.to, close)];
    const isPair = seen.slice(one.from, one.to).trim() === seen.slice(two.from, two.to).trim();
    // "If you pull, even gently, it moves", but "Water comes in. The gate shuts. Nothing gets out".
    const joined = JOINS.has(between.trim().split(/\s/)[0].toLowerCase());
    const goesOn = joined || !isWhole(after) || !isWhole(before) || UNLESS_JOINED.test(before) || LEADS_ON.test(before);
    if (isPair && goesOn) {
      if (words(between) > 25 || !between.trim()) return [];
      if (!/,/.test(between) && (joined || language !== 'english' || !isWhole(between)) && !/[;:]/.test(between)) {
        return [comma(seen, one, close), { from: two.from, to: two.to, put: /[,;:]$/.test(between) || /^[,;:.)]/.test(after) ? ' ' : ', ' }];
      }
      if (inBrackets || /\(|\uE000\uE000.*\)/.test(between)) return [];
      return [{ from: one.from, to: one.to, put: ' (' }, { from: two.from, to: two.to, put: /^[,;:.!?)]/.test(after) ? ')' : UNLESS_JOINED.test(before) && !before.includes(',') && isWhole(after) ? '), ' : ') ' }];
    }
    return [...single(seen, from, one, two.from, language, inBrackets, false), ...single(seen, one.to, two, close, language, inBrackets, asks)];
  }
  return single(seen, from, one, close, language, inBrackets, asks);
}

const comma = (seen, dash, close) => {
  const already = /[,;:]$/.test(seen.slice(0, dash.from).trimEnd());
  return { from: dash.from, to: dash.to, put: already ? ' ' : ', ', down: getsSmall(seen.slice(dash.to, close)) };
};
// Whether a sentence's first word loses its capital when it no longer opens one: "The amplitude", but not a name ("The Hague",
// "As You Like It") nor the letter of an answer ("A or B", "A is best").
function getsSmall(words) {
  const [, first, next] = words.match(/^(\p{L}+)(?:\s+(\p{Ll}[\p{L}'’]*|I\b))?/u) ?? [];
  if (/^(?:And|But|Or|So)$/.test(first)) return true;
  return next !== undefined && SMALL.has(first) && !(first === 'A' && (JOINS.has(next) || HELPS.has(next) || SURE_IT.has(next) || MAYBE_IT.has(next)));
}

function single(seen, from, dash, close, language, inBrackets, asks) {
  const [before, after] = [seen.slice(from, dash.from), seen.slice(dash.to, close)];
  const stop = { from: dash.from, to: dash.to, put: '. ', up: true };
  if (!before.trim()) return [{ ...stop, put: '' }]; // "Look first. — Then go."
  if (/[.!?…]$/.test(before)) return [{ ...stop, put: ' ' }];
  if (/[,;:]$/.test(before)) return [{ ...stop, put: ' ', up: false }];
  if (/\uE000$/.test(before) && /^\s*(?:\p{Lu}[\p{L}.'’-]+\s*){1,4}$/u.test(after)) return []; // who said it
  if (!inBrackets && STEP.test(before)) return [stop];
  if (inBrackets || language !== 'english') return [comma(seen, dash, close)];
  const first = after.trim().split(/[^\p{L}'’]/u)[0].toLowerCase();
  const question = asks && ASKS.test(`${after} `);
  if (question && !ASKS.test(before)) return [stop];
  if (asks) return isWhole(after) ? [] : [comma(seen, dash, close)]; // the whole of it asks
  if (/\b(?:is|are|was|were|of|like|by|with|as|to|the|a|an)$/i.test(before) && !isWhole(after)) return [{ ...stop, put: ' ', up: false, down: getsSmall(after) }];
  if (UNLESS_JOINED.test(before) && !before.includes(',')) return [comma(seen, dash, close)];
  if (isWhole(after) || DOES.test(after)) return [stop];
  // "The coil turns. When the current stops, it stops too."
  const [, then] = after.match(/^\s*(?:if|when|once|while|because|since|as|after|before|until|unless|although|though)\s[^,]*,(.*)$/is) ?? [];
  if (then && (isWhole(then) || DOES.test(then)) && (isWhole(before) || DOES.test(before))) return [stop];
  // "Plants need three things. Light, water and air."
  if (!JOINS.has(first) && !/(?:ing|ed)$/.test(first) && /,.*\s(?:and|or)\s|,.*,/.test(after) && !/,/.test(before)) return [stop];
  return [comma(seen, dash, close)];
}

// The colons and semicolons between two whole sentences, or before a question: a full stop. One after a word that leads up
// to it ("The question is: ...") or before anything else is for the writer.
const AND = /^\s*(?:and|but|so|now|then)\s/i;
const LEADS = /\b(?:is|are|was|were|be|been|say|says|said|ask|asks|asked|means?|think|thinks|thought|know|read|reads|write|writes|print|prints|calls?|called|of|to|for|by|with|in|at|on|the|an?|and|or|but|that|if|when|because|as|than|from|into|example|note|remember|namely)$/i;
// The first words of an answer, before its reason: "Nothing: no current can flow".
const ANSWERS = /^(?:yes|no|nothing|nowhere|nobody|none|neither|never|always|both|not\s+(?:at\s+all|yet)|(?:all|just|still)\s+the\s+same)$/i;
// What comes next is to be put right, as it stands: "Find the mistake: he go to school."
const WRONG = /^\s*(?:(?:now|please|then)\s+)?(?:(?:find|spot|mark|circle|underline|name|fix|mend)\s.*\b(?:mistakes?|errors?|sentences?|words?)\b|(?:correct|rewrite|translate|punctuate)\s|(?:what|which|where)\s.*\b(?:wrong|mistakes?|errors?)\b)/i;
const SAYS = /\b(?:ask|say|answer|think|wonder|tell|reply|replie|shout|call|write|read|print)s?\b/i;
function joints(seen) {
  const edits = [];
  const left = dashesIn(seen);
  for (const [from, to] of spans(seen)) {
    // A sentence too full of dashes to mend is for the writer, whole.
    if (!/[:;]\s/.test(seen.slice(from, to)) || left.some((d) => d.from >= from && d.to <= to)) continue;
    const sentence = seen.slice(from, to).replace(BRACKETS, hide);
    const signs = [...sentence.matchAll(/(?<=[\p{L})\]’”"'%\uE000])[:;](?=[^\S\n]+\S)|(?<=^(?:step|part|chapter|unit|lesson|section|stage|phase)\s\d{1,2}):(?=\s+\S)/giu)];
    let start = 0;
    for (const [k, { 0: sign, index }] of signs.entries()) {
      const [before, after] = [sentence.slice(start, index), sentence.slice(index + 1, signs[k + 1]?.index)];
      start = index + 1;
      const gap = after.length - after.trimStart().length;
      const said = after.trim();
      const put = { from: from + index, to: from + index + 1 + gap, put: '. ', up: true };
      const all = before.replace(AND, '');
      const tells = isWhole(all) || isWhole(all.slice(all.lastIndexOf(',') + 1).replace(AND, '')) || DOES.test(all) || ANSWERS.test(all.trim());
      if (WRONG.test(before)) continue;
      if (STEP.test(sentence.slice(0, index)) && /^\p{L}/u.test(said)) {
        edits.push(put); // "Step 2: Add salt"
        continue;
      }
      if ((LEADS.test(before) && !ANSWERS.test(all.trim())) || (ASKS.test(before) && sentence.includes('?') && !DOES.test(all))) continue;
      const waits = UNLESS_JOINED.test(before) && !before.includes(','); // "Before you add: which part is which?"
      const asks = k === signs.length - 1 && /\?[”"’')\]]*$/.test(said) && ASKS.test(said);
      if (asks && SAYS.test(before.replace(DOES, ''))) continue; // "The last one asks: how many are in front of you?"
      if (waits) {
        if (asks) edits.push({ ...put, put: ', ', up: false });
      } else if (/\w[([]|[{}]|\w = /.test(before)) continue; // code with no backticks round it
      else if (asks && (tells || (sign === ':' && before.trim().includes(' ') && !ARTICLES.has(before.trim().split(/\s/)[0].toLowerCase())))) edits.push(put);
      else if (tells && isWhole(said) && !said.includes('?')) edits.push(put);
      else if (sign === ';' && signs.length === 1 && [before.trim(), said].every((part) => part.includes(' ') && /\p{Ll}{2}/u.test(part))) {
        // One semicolon stands between two things said, and each can be said by itself: "The edge cuts; the spine never".
        const first = said.split(/[^\p{L}'’]/u)[0].toLowerCase();
        if (/^(?:and|but|so|or|yet)$/.test(first)) edits.push({ ...put, put: ', ', up: false });
        else if (!JOINS.has(first)) edits.push(put);
      }
    }
  }
  return edits;
}
