// What the browser keeps of a test from Claude, so that it is as the student left it when the page loads again: a chat opened
// again, or a short lesson from the results opened in the test's place, starts the page from nothing. Only what they gave is
// kept, by the place of each question, and never a word of the test itself; and only of the last few tests.
//
// A browser may refuse a page in a frame its storage, or drop what is there. So nothing on the page counts on it, or speaks of it.
import { hashSeed } from './sketch/random.js';
import { readNumber } from './answers.js';
import { HOLDS } from './asks.js';

const KEY = 'learn-tests';
const FORM = 1; // of an entry: one more with each change to what it holds, so that no page reads what another one wrote its own way
const MOST = 5;

// Which test it is: the research it is from and all it says. The same subject asked again has other questions, so another name.
export const testName = (research, lesson) => {
  const all = JSON.stringify(lesson);
  return [research ?? '', all.length, hashSeed(all), hashSeed([...all].reverse().join(''))].join(':');
};

function entries() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list.filter((x) => typeof x?.id === 'string') : [];
  } catch {
    return [];
  }
}
function put(list) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // no storage, or no room in it: the test goes on without
  }
}

// The same test may be open in two tabs, so each writes only what it changed itself. given: { answers, unsure, counted, done },
// as examview.js has them; was: the same when this tab last read or wrote it, and wrote: whether
// it did write; at: the open card. Gives whether it wrote. A tab that only turns the cards of what is kept writes nothing, unless
// what is kept is its own.
const GIVEN = ['answers', 'unsure', 'counted'];
const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function keepTest(id, at, given, { was, wrote }, questions, cards) {
  const same = alike(given, was);
  if (same && !wrote) return false;
  const kept = keptTest(id, questions, cards);
  if (same && !(kept && kept.at !== at && kept.done === given.done && GIVEN.every((part) => alike(kept[part], given[part])))) return false;
  if (kept?.done && !given.done) return false; // handed in, in the other tab: that stays
  // This tab's was handed in before, and what is kept is no longer that one: the other tab started over. Its new test stays, and
  // the old one doesn't come back where there is none yet.
  if (given.done && was.done && !(kept?.done && alike(kept.answers, given.answers))) return false;
  // Handed in just now, it is kept as this tab shows it. Otherwise what the other tab changed stays beside it.
  const beside = kept && (!given.done || was.done);
  const all = Object.fromEntries(GIVEN.map((part) => [part, given[part].map((v, i) => (beside && alike(v, was[part][i]) ? kept[part][i] : v))]));
  const others = entries().filter((x) => x.id !== id);
  const any = given.done || all.answers.some((v) => v !== null) || all.unsure.includes(true);
  put(any ? [...others, { at, ...all, done: given.done, id, form: FORM }].slice(-MOST) : others);
  return true;
}
export const forgetTest = (id) => {
  const list = entries();
  if (list.some((x) => x.id === id)) put(list.filter((x) => x.id !== id));
};
/** What is kept of this test, whole and fit for these questions, or null. cards: how many cards it has. */
export function keptTest(id, questions, cards) {
  const x = entries().find((entry) => entry.id === id);
  const one = (list, fits) => Array.isArray(list) && list.length === questions.length && list.every((v, i) => fits(v, questions[i], i));
  const is = (v) => typeof v === 'boolean';
  if (x?.form !== FORM || !is(x.done) || !Number.isInteger(x.at) || x.at < 0 || x.at >= cards) return null;
  if (!one(x.answers, (v, q) => v === null || answers(v, q)) || !one(x.unsure, is)) return null;
  // Their own word that a miss is right comes after the test, on something they typed.
  if (!one(x.counted, (v, q, i) => is(v) && !(v && !(x.done && x.answers[i] !== null && (q.kind === 'text' || q.kind === 'number'))))) return null;
  if (x.done && x.answers.every((v) => v === null)) return null;
  const { at, answers: theirs, unsure, counted, done } = x;
  return { at, answers: theirs, unsure, counted, done };
}
// Whether this can be the answer to a question of that kind.
function answers(v, q) {
  if (q.kind === 'choice') return Number.isInteger(v) && v >= 0 && v < q.options.length;
  if (q.kind === 'order') return Array.isArray(v) && v.length === q.items.length && q.items.every((_, k) => v.includes(k));
  if (typeof v !== 'string' || !v.trim() || v.length > HOLDS.answer) return false;
  return q.kind === 'text' || (q.kind === 'number' && !Number.isNaN(readNumber(v, { unit: q.unit, question: q.q })));
}
