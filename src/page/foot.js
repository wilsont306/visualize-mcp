// The foot of a lesson's last card: which button is the main one, and which stands beside it. One rule for a lesson, a set
// of practice problems and a skill, so that nothing else on the page has to know it.

/**
 * left: something in the lesson is still to be done (a review, a question left, a step not opened).
 * missed: something was missed the first time, whatever the review made of it, or in the short test, or could not be checked.
 * here: a short test can be taken here, now: the lesson has the questions for it, and it is not handed in.
 * set: it is a set of practice problems: those are worth coming back to in a few days, also when all were right.
 * back: this chat has a way to bring the student back, and none was taken yet.
 * skill: the lesson is on something to do with the hands or the body. Doing it is the test, so there is no other.
 * Gives { main, beside }, each 'left', 'test', 'back' or 'practise', and beside null for none. The first row that fits counts.
 */
export function footOf({ left, missed, here, set, back, skill }) {
  if (left) return { main: 'left', beside: null };
  if (here && !missed && !skill) return { main: 'test', beside: 'practise' };
  if (back && (missed || set)) return { main: 'back', beside: 'practise' };
  return { main: 'practise', beside: skill ? null : 'test' };
}
