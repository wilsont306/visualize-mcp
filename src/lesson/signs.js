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

// ---- Whether some words are a sentence of their own, in English --------------------------------------------------

const list = (words) => new Set(words.split(/\s+/));
const HELPS = list("is are was were isn't aren't wasn't weren't has have had hasn't haven't hadn't does do did doesn't don't didn't can can't cannot could couldn't will won't would wouldn't should shouldn't may might must mustn't");
// Verbs that are nothing else, as "it" has them and as "they" have them...
const SURE_IT = list('goes went gets got takes took gives gave makes keeps becomes became comes came brings says knows knew thinks sees grows grew fell loses chooses chose carries builds eats ate seems lets puts happens opens closes joins follows contains begins began belongs depends produces absorbs attracts repels needs feels meets holds sits sat stood tells finds sends pays buys sells writes wrote reads learns adds asks works wants stays drew flew froze broke woke');
const SURE_THEY = list('go went get got take took give gave make keep become became come came bring say know knew think see grow grew lose choose chose carry build eat ate seem let put happen join follow contain begin began belong depend produce absorb attract repel need feel meet hold sit sat stood tell find send pay buy sell write wrote read learn add ask want stay rush push pull move turn stop start leave store lift fall rise flow break bend sink spin swim open close melt burn hit touch work run split drop slide swing fold float share help use show mean cause change cover fill pass reach live die');
// ...and those that are the name of a thing too. What comes next tells, or that nothing does: "the magnet pushes the wire" and
// "the coil turns", not "the last turns".
const MAYBE_IT = list('pushes pulls turns moves stops starts leaves runs falls rises breaks splits uses shows calls means causes flows changes helps rolls swings slides lands covers fills burns shines stands lies hits counts touches spins drops cuts points cools heats melts bends stretches passes reaches ends');
const COUNTED = /^(?:last|first|next|other|same|main|left|right|top|few|many|more|most|two|three|four|five|six|seven|eight|nine|ten|\d+|of|and|or)$/;
const AFTER_VERB = list("the a an its their your his her our my it them this that these those you us me each every one no nothing more less up down out away back off over apart together again faster slower into onto through round around");
const PERSON = list('i you we they he she it');
const THING = list('here this that these those there one each both all some none nobody nothing everybody everyone everything somebody someone something');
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
    if (HELPS.has(w) || (they !== true && SURE_IT.has(w)) || (they !== false && SURE_THEY.has(w))) return true;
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

// A long dash; or a shorter one, a hyphen or two of them, with a space on each side.
const DASH = /[^\S\n]*[—―]+[^\S\n]*|[^\S\n]+(?:--?|–)[^\S\n]+/g;
const NEXT = /^[("'‘“\[]*([\p{L}\p{N}\uE000$€£√−-][\p{L}\p{M}\p{N}\uE000'’.]*)/u;
const LAST = /([\p{L}\p{N}\uE000%°][\p{L}\p{M}\p{N}\uE000'’]*)[)\]"'’”.,;:!?…%]*$/u;
const isWord = (w) => /^\p{L}?\p{Ll}[\p{Ll}\p{M}'’]*$/u.test(w) && (w.length > 1 || w === 'a');
const isName = (w) => /^\p{Lu}[\p{Ll}\p{M}'’]+$/u.test(w);
const isUnit = (w) => /^(?:\p{Lu}\p{Ll}?|\p{Ll})[\p{N}\p{M}₀-₉⁰-⁹⁺⁻'’]*$|^[\p{Lu}\p{Ll}]{0,2}\p{N}[\p{L}\p{N}.,]*$|^\p{Lu}+[₀-₉⁰-⁹⁺⁻][\p{L}\p{N}₀-₉⁰-⁹⁺⁻]*$/u.test(w) && !/^(?:a|I|A)$/.test(w); // C, CH₃, n, 1914, 5
const DAY = /^(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i;
const SUM = /[=≈×÷+*^√≤≥<>→]/;
const COMMAND = /\b(?:git|npm|npx|node|docker|cargo|grep|curl|SELECT|INSERT)\b/;
// Words between which a short dash may take away: "Profit is revenue – costs".
const TAKES_AWAY = /\b(?:is|are|equals?|gives?|means|be|of|by|find|get|subtract|compute|calculate|work\s+out)\s+(?:\S+\s+){0,4}\S+\s*$/i;

/**
 * Where a dash stands between parts of a sentence, in a readable text: [{ from, to, long }]. Not a minus, a range, a bond, a name
 * or the start of a line.
 */
export function dashesIn(seen) {
  const found = [];
  const cut = (text) => text.split(/[.!?)\n]/, 1)[0];
  for (const { 0: sign, index } of seen.matchAll(DASH)) {
    const long = /[—―]/.test(sign);
    const [before, after] = [seen.slice(Math.max(0, index - 80), index), seen.slice(index + sign.length, index + sign.length + 80)];
    const [last, next] = [before.match(LAST)?.[1], after.match(NEXT)?.[1]];
    if (last === undefined || next === undefined) continue;
    if (isUnit(last) && isUnit(next)) continue; // 1914—1918, C—C, n – 1
    if ((/^[-−–$€£]?\p{N}/u.test(next) && /\p{N}[^\S\n]?[\p{L}°%/.]{1,6}$/u.test(before)) || (DAY.test(last) && DAY.test(next.replace(/\.$/, '')))) continue; // 9 am – 5 pm, May – June
    if (!/^\s.*\s$/.test(sign) && !isWord(last) && !isWord(next) && !last.includes(KEPT) && !next.includes(KEPT)) continue; // Paris—London
    const line = seen.slice(seen.lastIndexOf('\n', index) + 1, (seen.indexOf('\n', index) + 1 || seen.length + 1) - 1);
    if (long && SUM.test(line) && cut(after).trim().split(/\s+/).length < 3) continue; // profit = revenue — costs
    if (!long) {
      const [w, x] = [last, next].map((s) => isWord(s) || isName(s) || /^\p{Lu}{2,}$/u.test(s));
      if (!w || !x || /^[^\p{L}]*$/u.test(before) || (isName(last) && isName(next))) continue;
      if (SUM.test(line) || /^\s*-\s/.test(line) || (/--/.test(sign) && COMMAND.test(line))) continue;
      const rest = cut(after).trim();
      if (!/\s/.test(rest) && !/\s/.test(line.slice(0, line.indexOf(sign.trim())).trim())) continue; // low – high
      // The last of its sentence, with only the name of a thing after it. So is each before it.
      const next2 = rest.search(/\s(?:--?|–)\s/);
      const bare = (s) => s.trim().split(/\s+/).length < 6 && !/,/.test(s) && (/^\s*what\s/i.test(s) || !JOINS.has(s.trim().split(/\s+/)[0].toLowerCase())) && !/^\s*an?\s/i.test(s) && !isWhole(s) && !s.match(WORDS)?.some((v) => HELPS.has(v.toLowerCase()));
      if (TAKES_AWAY.test(before.replace(/\s(?:--?|–)\s/g, ' ')) && rest.split(/\s(?:--?|–)\s/).every(bare) && next2 !== 0) continue;
    }
    found.push({ from: index, to: index + sign.length, long });
  }
  return found;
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
/** The texts of a lesson are mended one by one, with the language of the whole. Done again it changes nothing. */
export function mendSigns(text, language = 'english') {
  if (!language || !HAS_SIGN.test(text)) return text;
  const seen = readable(text);
  const edits = []; // { from, to, put, up, down }: up, the next letter becomes a capital; down, a small one
  const dashes = dashesIn(seen);
  if (dashes.length) {
    for (const [from, to] of spans(seen)) {
      const here = dashes.filter((d) => d.from >= from && d.to <= to);
      if (!here.length) continue;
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
  const next = seen.slice(dash.to, close).match(/^\p{L}+/u)?.[0];
  const already = /[,;:]$/.test(seen.slice(0, dash.from).trimEnd());
  return { from: dash.from, to: dash.to, put: already ? ' ' : ', ', down: SMALL.has(next) };
};

function single(seen, from, dash, close, language, inBrackets, asks) {
  const [before, after] = [seen.slice(from, dash.from), seen.slice(dash.to, close)];
  const stop = { from: dash.from, to: dash.to, put: '. ', up: true };
  if (/[.!?…]$/.test(before)) return [{ ...stop, put: ' ' }];
  if (/[,;:]$/.test(before)) return [{ ...stop, put: ' ', up: false }];
  if (/\uE000$/.test(before) && /^\s*(?:\p{Lu}[\p{L}.'’-]+\s*){1,4}$/u.test(after)) return []; // who said it
  if (inBrackets || language !== 'english') return [comma(seen, dash, close)];
  const first = after.trim().split(/[^\p{L}'’]/u)[0].toLowerCase();
  const question = asks && ASKS.test(`${after} `);
  if (question && !ASKS.test(before)) return [stop];
  if (asks) return isWhole(after) ? [] : [comma(seen, dash, close)]; // the whole of it asks
  if (/\b(?:is|are|was|were|of|like|by|with|as|to|the|a|an)$/i.test(before) && !isWhole(after)) return [{ ...stop, put: ' ', up: false, down: SMALL.has(after.match(/^\p{L}+/u)?.[0]) }];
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
const SAYS = /\b(?:ask|say|answer|think|wonder|tell|reply|replie|shout|call|write|read|print)s?\b/i;
function joints(seen) {
  const edits = [];
  const left = dashesIn(seen);
  for (const [from, to] of spans(seen)) {
    // A sentence too full of dashes to mend is for the writer, whole.
    if (!/[:;]\s/.test(seen.slice(from, to)) || left.some((d) => d.from >= from && d.to <= to)) continue;
    const sentence = seen.slice(from, to).replace(BRACKETS, hide);
    const signs = [...sentence.matchAll(/(?<=[\p{L})\]’”"'%\uE000])[:;](?=[^\S\n]+\S)/gu)];
    let start = 0;
    for (const [k, { 0: sign, index }] of signs.entries()) {
      const [before, after] = [sentence.slice(start, index), sentence.slice(index + 1, signs[k + 1]?.index)];
      start = index + 1;
      const gap = after.length - after.trimStart().length;
      const said = after.trim();
      const put = { from: from + index, to: from + index + 1 + gap, put: '. ', up: true };
      const all = before.replace(AND, '');
      const tells = isWhole(all) || isWhole(all.slice(all.lastIndexOf(',') + 1).replace(AND, '')) || DOES.test(all) || ANSWERS.test(all.trim());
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
