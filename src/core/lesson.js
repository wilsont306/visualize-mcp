// How a lesson question decides its answer about one number that a change moves. Shared by the templates' lesson
// questions, which the server, the page and the tests all ask through the catalog.

import { formatNumber, round } from './format.js';

// 'up', 'down' or 'same' for a number that goes from `before` to `after`; null when it moves, but by less than
// `least` of its size: too little to see, so the question has no clear answer and is not asked. `scale` is the size
// to measure against when both values can be near 0 (a total momentum of 0, say), so rounding noise reads as 'same'.
export function trend(before, after, { least = 0.02, scale = 0 } = {}) {
  if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
  const size = Math.max(Math.abs(before), Math.abs(after), Math.abs(scale));
  const change = after - before;
  if (Math.abs(change) <= 1e-9 * size) return 'same';
  if (Math.abs(change) < least * size) return null;
  return change > 0 ? 'up' : 'down';
}

// A factor a lesson text names: its word ('twice') when the run played that factor, to the 4 figures a text prints,
// else the factor played ('1.993 times'). A value asked for plays as its slider's step when that is within 1% of the
// change, so a doubling can play as 1.993 times.
export const factor = (k, asked, word) => (formatNumber(k) === formatNumber(asked) ? word : `${formatNumber(k)} times`);

// A change as a percentage, to 2 significant figures: 1.0548 times as much is "5.5%".
export const percent = (before, after) => round(100 * Math.abs(after / before - 1), 2);
