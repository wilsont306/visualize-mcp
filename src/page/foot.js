// The foot of a lesson's last card: which button is the main one, and which stands beside it. One rule for a lesson, a set
// of practice problems and a skill, so that nothing else on the page has to know it.

/**
 * left: something in the lesson is still to be done (a review, a question left, a step not opened).
 * missed: something was missed the first time, whatever the review made of it, or in the short test.
 * here: a short test can be taken here, now: the lesson has the questions for it, and it is not handed in.
 * skill: the lesson is on something to do with the hands or the body. Doing it is the test, so there is no other.
 * Gives { main, beside }, each 'left', 'test' or 'practise', and beside null for none. The first row that fits counts.
 */
export function footOf({ left, missed, here, skill }) {
  if (left) return { main: 'left', beside: null };
  if (skill) return { main: 'practise', beside: null };
  if (here && !missed) return { main: 'test', beside: 'practise' };
  return { main: 'practise', beside: 'test' };
}
