// What teach's result says of the second cases of a lesson's questions ("again"). The review asks one in place of a question
// the student missed, so it has to fail whoever still has the same wrong idea. Turning the case round, from a price above
// the equilibrium to one below it, does the opposite: what was wrong before is right now, and saying it once more passes.
// So does a second case whose right answer is a wrong option of its question. It would rather miss one than name one that
// is fine. Server only: the page does not load this.
import { sameText } from '../page/answers.js';
import { stem } from './plain.js';

const LITTLE = new Set(['the', 'a', 'an', 'it', 'its', 'they', 'their', 'is', 'are', 'was', 'were', 'then', 'there']);
// An answer of these alone says nothing without its question: who turns "up" and "down" about does so in the new case too.
const SIDES = new Set(['to', 'up', 'down', 'left', 'right', 'clockwise', 'counterclockwise', 'anticlockwise', 'yes', 'no', 'true', 'false'].map(stem));
// Where an option goes on to its reason: "It shifted right, as people want more trips". Not at the full stop of a word cut
// short, which is part of a name: "S. pyogenes", "St. Paul", "the U.S. Senate".
const REASON = /,\s+(?:as|since|so|for|which|because)\s|\s+because\s|\s\(|\s[–—]\s|[;:]\s|(?<!(?:^|[\s(.])(?:\p{L}|St|Mt|Dr|Mrs?|Ms|Prof|vs|sp|e\.g|i\.e))\.\s/iu;
// What an option says, to hold against another: its words but the little ones, in any form, clause by clause in any order,
// without the reason. '' for one that goes by a number, too: the same wrong idea comes to another one in the new case.
function gist(option) {
  if (/(?:^|[^\p{L}\p{N}])\d/u.test(option)) return '';
  const says = option
    .split(REASON)[0]
    .toLowerCase()
    .split(/[,.]|\b(?:and|but|while)\b/)
    .map((clause) => (clause.match(/[\p{L}\p{M}\p{N}²³]+/gu) ?? []).filter((w) => !LITTLE.has(w)).map(stem).join(' '))
    .filter(Boolean)
    .sort()
    .join(', ');
  return says.split(/,? /).every((word) => SIDES.has(word)) ? '' : says;
}
// Whether the right option of a second case says what a wrong option of its question said, and no other of its own does.
function turned({ options, answer }, again) {
  const [first, then] = [options.map(gist), again.options.map(gist)];
  const right = then[again.answer];
  return right !== '' && right !== first[answer] && first.includes(right) && then.indexOf(right) === then.lastIndexOf(right);
}

/**
 * A line for each thing the second cases of a lesson that passed checkLesson could do better, or none.
 * again: the lesson is to be sent again, so the student will not miss a question of this one.
 */
export function againNotes(lesson, { again: resent = false } = {}) {
  const pairs = lesson.blocks.flatMap((b) => (b.questions ?? b.problems ?? []).flatMap((q, k) => (q.again ? [[`"${b.id}" #${k + 1}`, q, q.again]] : [])));
  const named = (test) => pairs.filter(([, q, again]) => test(q, again)).map(([name]) => name);
  const notes = [];
  const passes = named((q, again) => (q.options ? turned(q, again) : Boolean(q.accept && q.wrong?.some((w) => again.accept.some((a) => sameText(a, w.answer))))));
  if (passes.length) notes.push(`A wrong answer of ${passes.join(', ')} is the right one of its "again": a student who says the same once more in the review is marked right, and may still have the wrong idea.${resent ? '' : ' If they missed one of these, ask them why in the chat.'} Next time take a second case where the old mistake is wrong again, with options of its own.`);
  // Two reasons fewer than the question has, or none, is more than one mistake that can't be made there.
  const bare = named((q, again) => q.wrong && (!again.wrong || (q.wrong.length - again.wrong.length > 1 && again.wrong.length * 2 <= q.wrong.length)));
  if (bare.length) notes.push(`The "again" of ${bare.join(', ')} leaves out "wrong" answers that its question has. The same mistakes are as likely there: next time give each its new number or word, and its reason.`);
  return notes;
}
