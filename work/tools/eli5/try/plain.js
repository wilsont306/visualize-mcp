// Prototype of src/lesson/plain.js
import { readFileSync } from 'node:fs';
import { ALGORITHMS } from '/home/user/work/wt/eli5/src/engines/algorithms.js';
const EVERYDAY = new Set(readFileSync('/home/user/work/eli5-work/all.txt', 'utf8').split(/\s+/));

export const LONG = 20;

const ENDINGS = [['s', ''], ['es', ''], ['ies', 'y'], ['ves', 'f', 'fe'], ...['ed', 'ing', 'ings', 'er', 'ers', 'est', 'en', 'ens', 'ened', 'ening', 'able', 'y'].map((e) => [e, '', 'e']), ...['ied', 'ier', 'iers', 'iest', 'ily', 'iness', 'iful', 'iable'].map((e) => [e, 'y']), ...['ly', 'ness', 'less', 'ful', 'fully', 'lessly', 'ward', 'wards', 'ish', 'like', 'ment', 'ments'].map((e) => [e, '']), ['ly', 'le']];
const STARTS = ['un', 're', 'mis', 'over', 'out', 'under', 'non', 'up', 'down'];
export function everyday(word, deeper = true) {
  const w = word;
  if (w.length < 3 || EVERYDAY.has(w)) return true;
  const roots = [];
  for (const [end, ...by] of ENDINGS) if (w.endsWith(end)) for (const x of by) roots.push(w.slice(0, -end.length) + x);
  for (const start of STARTS) if (w.startsWith(start)) roots.push(w.slice(start.length));
  roots.push(...roots.filter((r) => /([b-df-hj-np-tv-z])\1$/.test(r)).map((r) => r.slice(0, -1)));
  if (roots.some((r) => r.length > 1 && EVERYDAY.has(r))) return true;
  if (!deeper) return false;
  if (roots.some((r) => r.length > 3 && everyday(r, false))) return true;
  for (let i = 3; i <= w.length - 3; i++) if (EVERYDAY.has(w.slice(0, i)) && everyday(w.slice(i), false)) return true;
  return false;
}

// One key for a word's forms: merge, merges, merged, merging.
const stem = (w) => {
  let s = w.toLowerCase().replace(/[’']s?$/, '');
  s = s.replace(/ies$/, 'y').replace(/(s|x|z|ch|sh)es$/, '$1').replace(/([^su])s$/, '$1');
  s = s.replace(/([a-z]{3,})(?:ed|ing)$/, '$1').replace(/([b-df-hj-np-tv-z])\1$/, '$1').replace(/e$/, '');
  return s;
};

const DEEDS = Object.fromEntries(`absorption:soaks up acceleration:speeds up accumulation:piles up activation:switches on addition:adds alignment:lines up attachment:sticks to breakdown:breaks down calculation:works out circulation:goes round cleavage:breaks combustion:burns comparison:compares completion:finishes compression:squeezes condensation:turns to drops conduction:passes on consumption:uses up contraction:gets shorter conversion:turns into creation:makes decomposition:falls apart deletion:takes out destruction:breaks detection:notices diffusion:spreads displacement:pushes aside dissociation:comes apart distribution:shares out division:splits elimination:gets rid of emission:gives off evaluation:works out evaporation:dries up execution:runs expansion:gets bigger extension:gets longer extraction:pulls out flexion:bends formation:makes generation:makes inhalation:breathes in initiation:starts insertion:puts in interaction:pushes and pulls inversion:turns inside out iteration:goes round again manipulation:handles migration:moves modification:changes motion:moves movement:moves observation:sees penetration:goes through placement:puts preparation:gets ready production:makes propagation:travels reduction:gets smaller reflection:bounces back refraction:bends regulation:controls release:lets go removal:takes away repetition:does again replacement:swaps replication:copies repulsion:pushes away retention:keeps rotation:turns secretion:lets out selection:picks separation:comes apart substitution:swaps subtraction:takes away synthesis:builds termination:ends transfer:hands over transformation:turns into transmission:passes on transport:carries transportation:carries utilisation:uses utilization:uses vibration:shakes`
  .split(/ (?=[a-z]+:)/).map((p) => p.split(':')));
const NOUN = `(${Object.keys(DEEDS).join('|')})s?`;
const DEED = [
  new RegExp(`\\b(?:the|a|an|this|that|its|their|any|each|every|no)\\s+(?:[a-z]+\\s+)?${NOUN}\\s+of\\s+(?:(?:the|a|an|its|their|each|one|two)\\s+)?[a-z]+`, 'i'),
  new RegExp(`\\b(?:[a-z]+\\s+)?${NOUN}\\s+(?:occur(?:s|red)?|happen(?:s|ed)?|takes?\\s+place|took\\s+place|(?:is|are|was|were)\\s+(?:performed|done|made|carried\\s+out|required))\\b`, 'i'),
  new RegExp(`\\b(?:undergo(?:es)?|underwent|perform(?:s|ed)?|carr(?:y|ies|ied)\\s+out|result(?:s|ed)?\\s+in|leads?\\s+to|led\\s+to|causes?|caused|makes?|made|does|do)\\s+(?:(?:a|an|the|another|one|more|fewer|many)\\s+)?(?:[a-z]+\\s+)?${NOUN}\\b`, 'i'),
];
const CHANGE = /\b(?:an?|the|any|this)\s+(?:[a-z]+\s+)?(increase|decrease|reduction|rise|drop)\s+in\s+(?:the\s+)?[a-z]+/i;

// The sentences of a text: { text, longest } …
const CODE = /`[^`\n]+`/g;
export function sentencesOf(text) {
  return text
    .split(/\n+/)
    .flatMap((p) => p.split(/(?<=[.!?…]["”’')\]]*)\s+(?=["“‘'(\[]*[\p{Lu}\p{Lo}\p{N}`])|(?<=[。！？])/u))
    .map((s) => s.trim())
    .filter(Boolean);
}
const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'.,-][\p{L}\p{N}]+)*/gu;
const plainly = (s) => s.replace(CODE, 'x').replace(/[\d.,]+(?:\s*[+\-−–×·*/=]\s*[\d.,]+)+/g, '1');
const wordsIn = (s) => plainly(s).match(WORD) ?? [];
// The most words between two stops a reader pauses at.
export const longest = (s) => Math.max(0, ...s.split(/[;:]\s|\s[–—]\s|—/).map((part) => wordsIn(part).length));

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LITTLE = '(?:(?:a|an|the|its|their|your|our|his|her|one|two|three|four|both|also|just|really|simply|only|now|all|each|always|again)\\s+)*';
const NOT_ADJ = '(?!(?:in|on|at|by|of|to|inside|under|over|near|from|with|for|between|behind|like|as|than|into|not|out|up|down|off|there|when|where|what|and|or|the|a|an)\\b)';
// Whether the sentence says what a word stands for: names it after its idea, or explains it on the spot.
export function tells(s, form, next = '') {
  const W = `["“”‘’'*]*${esc(form)}(?:['’]s)?["“”‘’'*]*`;
  const is = (re) => new RegExp(re, 'iu').test(s);
  return (
    is(`\\b(?:call(?:s|ed)?|known\\s+as|names?|named|means?|meaning|stands?\\s+for|short\\s+for|words?|terms?|labell?ed|say|says)\\b`) ||
    is(`${W}\\s*\\(`) || is(`\\([^)]*${W}[^)]*\\)`) ||
    is(`\\b(?:is|are|was|were|be|it['’]s|that['’]s)\\s+${LITTLE}(?:${NOT_ADJ}\\p{L}+\\s+){0,1}${W}\\s*(?:[.,;:!?)]|$|and\\b|or\\b|that\\b|which\\b|with\\b|of\\b)`) ||
    is(`${W}\\s+(?:is|are|was|were)\\s+(?:(?:just|simply|really|only|also|nothing\\s+but|made\\s+of)\\s+)?(?:a|an|the|one|two|three|any|what|where|when|how|like|made|something|somebody|your|tiny|small|big|short|long)\\b`) ||
    is(`${W}\\s*,\\s+(?:(?:which|that|who)\\s+(?:is|are|means?)|or|a|an|one|your|two|three|like|where|made)\\b`) ||
    is(`,\\s+(?:or\\s+)?(?:a|an|the)?\\s*${W}\\s*[,.;:)]`) || is(`${W}\\s*,\\s+(?:the|its|their)\\s+[^,.]{2,60}[,.]`) ||
    is(`^\\W*(?:the\\s+|an?\\s+)?${W}\\s*[:–—]`) || is(`[:–—]\\s*(?:a|an|the)?\\s*${W}\\s*[.!?]?$`) ||
    is(`[“"‘]\\s*${esc(form)}\\s*[”"’]`) ||
    is(`${W}\\b.*\\b(?:like|the\\s+way|as\\s+if|acts?\\s+as|works?\\s+as)\\s+(?:a|an|the|your|two|people|when)\\b`) ||
    /^(?:That|This|It|They|These|Those|Each)\s+(?:is|are|means?)\b/.test(next)
  );
}

// The lesson's texts in the order a student meets them.
export function inOrder(lesson) {
  const out = [];
  const teach = (at, text, asked = '') => typeof text === 'string' && out.push({ at, text, asked });
  const ask = (text) => typeof text === 'string' && out.push({ asks: text });
  const shows = (...texts) => out.push({ shows: texts.filter((t) => typeof t === 'string').join(' ') });
  const photo = (at, image) => image && teach(`${at}.image.caption`, image.caption);
  const comments = (at, q, front) => {
    const asked = [front, q.q, ...(q.options ?? []), ...(q.items ?? []), ...(q.accept ?? [])].filter(Boolean).join(' ');
    ask(q.q);
    teach(`${at}.hint`, q.hint, asked);
    (q.why ?? []).forEach((w, k) => teach(`${at}.why[${k}]`, w, asked));
    (q.wrong ?? []).forEach((w, k) => teach(`${at}.wrong[${k}].why`, w.why, asked));
    (q.solution ?? []).forEach((w, k) => teach(`${at}.solution[${k}]`, w, asked));
    teach(`${at}.because`, q.because, asked);
    if (q.again) comments(`${at}.again`, q.again, asked);
  };
  photo('lesson', lesson.image);
  lesson.blocks.forEach((b, i) => {
    const at = `blocks[${i}]`;
    photo(at, b.image);
    if (b.type === 'diagram') shows(...(b.labels ?? []).map((l) => l.text));
    teach(`${at}.text`, b.text);
    if (b.type === 'steps') b.items.forEach((s, k) => {
      const w = `${at}.items[${k}]`;
      teach(`${w}.text`, s.text); photo(w, s.image);
      for (const f of ['tip', 'mistake', 'why']) teach(`${w}.${f}`, s[f]);
    });
    if (b.type === 'cycle') b.stages.forEach((s, k) => { shows(s.name); teach(`${at}.stages[${k}].text`, s.text); });
    if (b.type === 'compare') { shows(...b.columns); b.rows.forEach((r, k) => { shows(r.aspect); r.cells.forEach((c, n) => teach(`${at}.rows[${k}].cells[${n}]`, c)); }); }
    if (b.type === 'flashcards') b.cards.forEach((c, k) => { teach(`${at}.cards[${k}].back`, c.back, c.front); shows(c.front); });
    if (b.type === 'algorithm') shows(ALGORITHMS[b.algorithm].title, ...ALGORITHMS[b.algorithm].pseudo, 'comparison pivot key');
    if (b.type === 'rig') b.keyframes.forEach((f, k) => teach(`${at}.keyframes[${k}].caption`, f.caption));
    if (b.type === 'footage') b.checkpoints.forEach((c, k) => teach(`${at}.checkpoints[${k}].what`, c.what));
    if (b.type === 'quiz') b.questions.forEach((q, k) => comments(`${at}.questions[${k}]`, q));
    if (b.type === 'practice') b.problems.forEach((q, k) => comments(`${at}.problems[${k}]`, q));
    if (b.type === 'code') {
      ask(b.prompt);
      teach(`${at}.hint`, b.hint, b.prompt);
      (b.notes ?? []).forEach((n, k) => teach(`${at}.notes[${k}].text`, n.text ?? n.note));
      (b.also ?? []).forEach((a, k) => (a.differs ?? []).forEach((d, n) => teach(`${at}.also[${k}].differs[${n}].text`, d.text ?? d.note)));
    }
  });
  (lesson.keyPoints ?? []).forEach((p, k) => teach(`keyPoints[${k}]`, p));
  return out;
}

const ENGLISH = /^(the|of|and|is|are|it|you|to|that)$/i;
export function hard(lesson, { brief, min = 3, useBrief = true } = {}) {
  const parts = inOrder(lesson);
  const prose = parts.map((p) => plainly(`${p.text ?? p.asks ?? ''}`));
  const all = prose.flatMap((t) => t.match(WORD) ?? []);
  const english = all.filter((w) => ENGLISH.test(w)).length > all.length / 10;
  const found = []; // { at, sentence, reasons }
  const report = (at, sentence, reason) => {
    const last = found.find((f) => f.at === at && f.sentence === sentence);
    if (last) last.reasons.push(reason);
    else found.push({ at, sentence, reasons: [reason] });
  };
  // The words of the course: not everyday ones, used again and again, and in the research.
  const uses = new Map(); // stem -> { n, lower, forms }
  const again = parts.flatMap((p) => sentencesOf(plainly(`${p.text ?? p.asks ?? ''} ${''}`)).concat(p.asked ? sentencesOf(plainly(p.asked)) : []));
  for (const s of new Set(again)) {
    for (const m of s.matchAll(WORD)) {
      const w = m[0].replace(/[’']s$/, '');
      if (!/^\p{L}[\p{L}-]*$/u.test(w)) continue;
      const first = !/[\p{L}\p{N}]/u.test(s.slice(0, m.index)) || /[:]\s*$/.test(s.slice(0, m.index));
      const u = uses.get(stem(w)) ?? { n: 0, lower: 0, upper: 0 };
      u.n++;
      if (/^\p{Lu}/u.test(w)) { if (!first) u.upper++; } else u.lower++;
      uses.set(stem(w), u);
    }
  }
  const topic = new Set((plainly(lesson.topic).match(WORD) ?? []).map(stem));
  const researched = brief && useBrief ? new Set((JSON.stringify([brief.facts, brief.misconceptions, brief.steps, brief.examples, brief.summary]).match(WORD) ?? []).map(stem)) : null;
  const ofCourse = (w) => {
    const k = stem(w);
    const u = uses.get(k);
    if (!u || u.n < min || (u.upper && !u.lower) || topic.has(k)) return false;
    if (researched && !researched.has(k)) return false;
    return !everyday(w.toLowerCase());
  };
  const trail = []; const given = new Set(); const gave = (k, at, how) => { if (!given.has(k)) trail.push(`${k} [${how}] ${at}`); given.add(k); };
  for (const p of parts) {
    if (p.shows !== undefined) { if (english) for (const w of p.shows.match(WORD) ?? []) { if (ofCourse(w)) gave(stem(w), p.shows.slice(0, 60), 'shown'); given.add(stem(w)); } continue; }
    if (p.asks !== undefined) {
      if (english) { const ss = sentencesOf(plainly(p.asks)); ss.forEach((s, k) => { for (const w of wordsIn(s)) if (ofCourse(w) && tells(s, w, ss[k + 1])) gave(stem(w), s, 'told in a question'); }); }
      continue;
    }
    const known = new Set((plainly(p.asked).match(WORD) ?? []).map(stem));
    const raw = sentencesOf(p.text);
    raw.forEach((sentence, k) => {
      const s = plainly(sentence);
      const n = longest(sentence);
      if (n > LONG) report(p.at, sentence, `${n} words`);
      if (!english) return;
      for (const w of new Set(s.match(WORD) ?? [])) {
        const bare = w.replace(/[’']s$/, '');
        for (const one of [bare]) {
          if (!/^\p{L}[\p{L}-]*$/u.test(one) || given.has(stem(one)) || !ofCourse(one)) continue;
          if (tells(s, one, raw[k + 1])) { gave(stem(one), p.at + ' ' + sentence, 'told'); continue; }
          if (known.has(stem(one))) continue;
          given.add(stem(one));
          report(p.at, sentence, `"${one}" before what it is`);
        }
      }
      for (const re of DEED) {
        const m = s.match(re);
        if (m && !given.has(stem(m[1])) && !topic.has(stem(m[1]))) { report(p.at, sentence, `"${m[0]}": ${DEEDS[m[1].toLowerCase()]}`); break; }
      }
      const c = s.match(CHANGE);
      if (c) report(p.at, sentence, `"${c[0]}"`);
    });
  }
  return { english, found, trail };
}
