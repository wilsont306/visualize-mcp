// Copies of the built Worker with one thing changed, to see what each costs (nothing of this is in the repository).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const src = readFileSync(`${W}/bundle-new/index.js`, 'utf8');
const { LESSON_PAGE } = await import(`${W}/new/worker/lesson-page.js`);
const swap = (s, from, to) => { if (s.split(from).length !== 2) throw new Error(`${s.split(from).length - 1} times: ${from.slice(0, 80)}`); return s.replace(from, () => to); };
const address = (name, html) => `ui://learn/${name}-${createHash('sha256').update(html).digest('hex').slice(0, 12)}.html`;
// A: without the plain-words check
const noplain = swap(src, 'function plainNotes(lesson, brief) {', 'function plainNotes(lesson, brief) { return [];');
// B: the plain-words check with each word's stem worked out once
const memo = swap(src, 'var stem = /* @__PURE__ */ __name((word) => word.toLowerCase()', 'var stemsKnown = new Map(); var stem = (word) => { let s = stemsKnown.get(word); if (s === undefined) { if (stemsKnown.size > 5000) stemsKnown.clear(); stemsKnown.set(word, s = stemOf(word)); } return s; }; var stemOf = /* @__PURE__ */ __name((word) => word.toLowerCase()');
// C: the pages' addresses worked out when the Worker is built
const known = JSON.stringify({ lesson: address('lesson', LESSON_PAGE), practice: address('practice', LESSON_PAGE.replace('data-modes="inline fullscreen"', 'data-modes="inline"')) });
const hash = (s) => swap(s, 'async function pageAddress(name2, html) {', `async function pageAddress(name2, html) { return ${known}[name2];`);
writeFileSync(`${W}/cpu/tries/noplain.js`, noplain);
writeFileSync(`${W}/cpu/tries/hash.js`, hash(src));
writeFileSync(`${W}/cpu/tries/both.js`, hash(memo));
console.log(known);
