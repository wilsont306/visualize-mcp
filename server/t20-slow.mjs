// Texts made to be slow for the patterns of the checks, each filling every field of a large lesson. In ms for one check.
import { hardSentences } from './new/src/lesson/plain.js';
import { checkLesson, cleanLesson, lessonNotes } from './new/src/lesson/check.js';
import { sameText } from './new/src/page/answers.js';
import { timeNote } from './new/src/lesson/time.js';
const fill = (piece, n = 400) => piece.repeat(Math.ceil(n / piece.length)).slice(0, n);
const PIECES = ['is a ', 'the ', 'a, the b, ', ', or the ', '(', '( ', ') ', '"', '“', "'", 'x is the ', 'coil ', 'and you have ', ', and you have a ', ': ', ' - ', '— ', 'is what ', 'are the coil, and the ', 'like ', 'which is ', ', which ', '. ', '.A', '. A ', '? ', 'the rapid ', 'the rotation of ', 'undergoes the ', 'increase in ', "it's ", '1 ', '1.', '1,', '1 + ', '- ', 'a-', 'a.b.', "'a'", 'é', 'क', 'क ', '中', '中。', 'م ', '` ', '`a`', '<b>', '\\', '%20', '$', '{', '{a}', '[a-', '/', 'ab/', 'x=', 'x = ', '\u200d', '👨‍👩‍👧', 'A', 'A ', 'called ', 'means '];
const brief = { summary: 'coil rotor', facts: [{ text: 'the coil turns in the rotor' }], misconceptions: [] };
const rows = [];
for (const p of PIECES) {
  const t = fill(p).trim() || 'a';
  const s = t.slice(0, 80), id = (i) => `b${i}`;
  const lesson = { topic: t.slice(0, 120), goal: t.slice(0, 160), blocks: Array.from({ length: 6 }, (_, i) => ({ type: 'practice', id: id(i), title: 'x', sources: [1], problems: Array.from({ length: 12 }, () => ({ kind: 'text', q: t, hint: t, accept: [s, `${s.slice(0, 70)} b`, 'coil'], wrong: [{ answer: `z${s.slice(0, 70)}`, why: t }, { answer: `y ${s.slice(0, 70)}`, why: t }], solution: [t, t, t] })) })) };
  const time = (f) => { const a = performance.now(); let r; try { r = f(); } catch (e) { r = 'CRASH ' + e.message; } return [performance.now() - a, r]; };
  const [clean] = time(() => cleanLesson(lesson)); const [check, c] = time(() => checkLesson(lesson)); const [plain, h] = time(() => hardSentences(lesson, brief)); const [notes, n] = time(() => lessonNotes(lesson)); const [tm] = time(() => timeNote(lesson, brief)); const [same] = time(() => sameText(t, t + 'x'));
  rows.push([p, clean, check, plain, notes, tm, same, [c, h, n].filter((x) => typeof x === 'string').join(' ')]);
}
rows.sort((a, b) => Math.max(...b.slice(1, 7)) - Math.max(...a.slice(1, 7)));
console.log('piece                     clean  check  plain  notes   time   sameText of 400');
for (const r of rows.slice(0, 14)) console.log(JSON.stringify(r[0]).padEnd(24), ...r.slice(1, 7).map((x) => x.toFixed(0).padStart(6)), r[7]);
process.exit(0);
