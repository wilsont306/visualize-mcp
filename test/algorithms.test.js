import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALGORITHMS, PRACTICE, trace, freshArray, practiceProblem, checkAnswer, answerShape } from '../src/engines/algorithms.js';
import { rng } from '../src/page/sketch/random.js';

const QUICK = [38, 81, 22, 48, 13, 69, 93, 14]; // docs/examples/quicksort.json

test('no practice kind has the same answer every time, for any algorithm', () => {
  const rand = rng(11);
  for (const name of Object.keys(ALGORITHMS)) {
    for (const kind of PRACTICE[name]) {
      const seen = new Map();
      for (let k = 0; k < 300; k++) {
        const p = practiceProblem(name, rand, { kind });
        assert.equal(p.kind, kind);
        assert.equal(p.input.length, 6);
        const key = JSON.stringify(p.answer);
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
      const most = Math.max(...seen.values());
      assert.ok(seen.size >= 3, `${name} ${kind}: only ${seen.size} different answers`);
      assert.ok(most < 300 * 0.6, `${name} ${kind}: one answer in ${most} of 300 draws`);
    }
  }
});

test('a round to trace by hand always changes the list, so copying the question is never the answer', () => {
  const rand = rng(17);
  for (const name of Object.keys(ALGORITHMS)) {
    for (let k = 0; k < 1000; k++) {
      const p = practiceProblem(name, rand, { kind: 'round' });
      assert.notDeepEqual(p.answer, p.input, `${name}: [${p.input.join(', ')}] is its own answer`);
      assert.deepEqual(p.answer, trace(name, p.input).rounds[0], `${name}: the answer is the round the run makes`);
    }
  }
});

test('practice starts with one round traced by hand, and New problem gets the other kinds', () => {
  const rand = rng(5);
  for (const name of Object.keys(ALGORITHMS)) {
    assert.equal(PRACTICE[name][0], 'round', name);
    assert.equal(practiceProblem(name, rand).kind, 'round', `${name}: the first problem is the first round`);
    assert.ok(!PRACTICE[name].includes('next'), `${name}: "which two are compared first" is the same every time`);
  }
  assert.deepEqual(PRACTICE.selection, ['round', 'swaps'], 'selection sort always makes n(n−1)/2 comparisons, so it counts swaps');
});

test('a practice answer comes from the run, with a hint, a worked solution and a reason', () => {
  const rand = rng(3);
  for (const name of Object.keys(ALGORITHMS)) {
    for (const kind of PRACTICE[name]) {
      const p = practiceProblem(name, rand, { kind });
      const t = trace(name, p.input);
      const want = { round: t.rounds[0], comparisons: t.comparisons, swaps: t.steps.filter((s) => s.op === 'swap').length, lands: t.steps.find((s) => s.op === 'done').i }[kind];
      assert.deepEqual(p.answer, want, `${name} ${kind}`);
      assert.ok(p.q.includes(`[${p.input.join(', ')}]`), `${name} ${kind}: the question shows the array`);
      assert.doesNotMatch(p.q, /\(lomuto/i, `${name} ${kind}: plain words, not the title in brackets`);
      assert.ok(p.hint && p.hint.length <= 200, `${name} ${kind}: a short hint`);
      assert.ok(p.why, `${name} ${kind}: a reason the answer is right`);
      if (kind === 'round') assert.ok(p.solution.length >= 2 && p.solution.every((line) => typeof line === 'string' && line), `${name}: the round move by move`);
      const typed = Array.isArray(p.answer) ? p.answer.join(', ') : String(p.answer);
      assert.ok(checkAnswer(p, typed), `${name} ${kind}: the answer is accepted`);
      assert.equal(answerShape(p, typed), '', `${name} ${kind}: the answer has the right shape`);
      assert.ok(!checkAnswer(p, Array.isArray(p.answer) ? p.answer.map((v) => v + 1).join(', ') : String(p.answer + 1)), `${name} ${kind}: a wrong answer is not`);
    }
  }
});

test('the shape of an answer is checked before it is marked', () => {
  const rand = rng(8);
  const round = practiceProblem('quick', rand, { kind: 'round' });
  assert.equal(answerShape(round, ''), 'Type an answer first');
  assert.equal(answerShape(round, '1, 2, 3'), 'Type 6 numbers');
  assert.equal(answerShape(round, '1 2 3 4 5 6'), '');
  const count = practiceProblem('quick', rand, { kind: 'comparisons' });
  assert.equal(answerShape(count, 'eight'), 'Type a number');
  assert.equal(answerShape(count, '8, 9'), 'Type one number');
  assert.equal(answerShape(count, '8'), '');
});

test('quicksort words each move plainly, keeps the pivot tagged for its whole partition and names i', () => {
  const t = trace('quick', QUICK);
  const compare = t.steps.find((s) => s.op === 'compare' && s.array[s.i] === 48);
  assert.match(compare.note, /^Is 48 smaller than the pivot 14\? No: it stays/);
  assert.equal(t.steps[0].note, 'Sort positions 0 to 7: split them around a pivot.');
  for (const s of t.steps) assert.doesNotMatch(s.note, /a\[\d|compare a/, `plain words: ${s.note}`);

  // From the pivot to the step that puts it in place, the pivot is tagged and i is drawn and named.
  let partition = null;
  for (const s of t.steps) {
    if (s.op === 'pivot') partition = { pivot: s.array[s.i] };
    if (!partition) continue;
    assert.equal(s.tag?.text, 'pivot', s.note);
    assert.equal(s.array[s.tag.at], partition.pivot, `the tag is on the pivot: ${s.note}`);
    assert.equal(typeof s.ptr?.i, 'number', s.note);
    if (s.op !== 'done') assert.match(s.note, new RegExp(`i = ${s.ptr.i}\\b|i moves to ${s.ptr.i}\\b`), `the note names i: ${s.note}`);
    if (s.op === 'done') partition = null;
  }

  // i is Lomuto's boundary: everything from the start of the partition up to i is smaller than the pivot.
  for (const s of t.steps.filter((x) => x.ptr && x.op === 'compare')) {
    const range = [...t.steps.slice(0, t.steps.indexOf(s))].reverse().find((x) => x.op === 'range');
    const pivot = s.array[s.tag.at];
    for (let p = range.i; p < s.ptr.i; p++) assert.ok(s.array[p] < pivot, `${s.array[p]} at ${p} is left of i = ${s.ptr.i}`);
  }
});

test('every algorithm words its moves without array notation', () => {
  const rand = rng(21);
  for (const name of Object.keys(ALGORITHMS)) {
    for (let k = 0; k < 20; k++) {
      const t = trace(name, freshArray(3 + (k % 10), rand));
      for (const s of t.steps) {
        assert.ok(s.note && s.note.length <= 120, `${name}: ${s.note}`);
        assert.doesNotMatch(s.note, /a\[\d/, `${name}: ${s.note}`);
      }
      assert.ok(t.steps.filter((s) => s.op === 'done').length <= t.input.length, `${name}: no run of "is in place" moves at the end`);
    }
  }
});

// Where each round starts, read from the run: a question is asked there for every round after the first.
const ROUND_STARTS = {
  quick: (t) => t.steps.flatMap((s, k) => (s.op === 'pivot' ? [k] : [])),
  insertion: (t) => t.steps.flatMap((s, k) => (s.op === 'pivot' ? [k] : [])),
  selection: (t) => t.steps.flatMap((s, k) => (s.op === 'pivot' && s.line === 1 ? [k] : [])),
  merge: (t) => t.steps.flatMap((s, k) => (s.op === 'range' ? [k] : [])),
  heap: (t) => t.steps.flatMap((s, k) => (s.op === 'range' ? [k] : [])),
  // A pass starts after the previous one ends, so its question is asked on that step.
  bubble: (t) => [-1, ...t.steps.flatMap((s, k) => (s.op === 'done' && k < t.steps.length - 1 && t.steps[k + 1].op === 'compare' ? [k] : []))],
};

test('with Predict on, each round after the first asks one question about its result, answered by the run', () => {
  const rand = rng(4);
  for (const name of Object.keys(ALGORITHMS)) {
    for (let k = 0; k < 120; k++) {
      const t = trace(name, freshArray(3 + (k % 10), rand));
      const starts = ROUND_STARTS[name](t);
      assert.deepEqual(t.asks.map((x) => x.at), starts.slice(1), `${name}: one question per round after the first`);
      for (const x of t.asks) {
        assert.doesNotMatch(x.q, /^Is \d+ (smaller|bigger)|which goes next/i, `${name}: ${x.q}`);
        assert.ok(x.options.length >= 2, `${name}: ${x.q}`);
        assert.ok(x.options.some((o) => o.value === x.answer), `${name}: the answer is offered: ${x.q}`);
        assert.equal(new Set(x.options.map((o) => o.value)).size, x.options.length, `${name}: no option twice`);
        assert.ok(x.why, `${name}: a reason`);
        // The answer is what the run does next.
        const rest = t.steps.slice(x.at + 1);
        if (name === 'quick') assert.equal(rest.find((s) => s.op === 'done').i, x.answer, x.q);
        if (name === 'insertion') assert.equal(rest.find((s) => s.op === 'write' && s.line === 4).i, x.answer, x.q);
        if (name === 'selection' || name === 'bubble' || name === 'heap') {
          const done = rest.find((s) => s.op === 'done');
          assert.equal(done.array[done.i], x.answer, x.q);
        }
        if (name === 'merge') {
          const value = t.steps[x.at].array[t.steps[x.at].i];
          const after = rest.find((s) => s.op === 'range')?.array ?? t.output;
          const range = t.steps[x.at];
          assert.equal(after.slice(range.i, range.j + 1).indexOf(value) + range.i, x.answer, x.q);
        }
      }
    }
  }
});

test('the reasons agree in number: one number shifts, two numbers shift', () => {
  const one = trace('insertion', [10, 30, 20]).asks[0];
  assert.equal(one.why, '1 number before it is bigger and shifts right, so 20 goes to position 1.');
  const two = trace('insertion', [20, 30, 10]).asks[0];
  assert.equal(two.why, '2 numbers before it are bigger and shift right, so 10 goes to position 0.');
  assert.equal(trace('quick', [9, 1, 8, 2, 5]).asks[0].why, '1 number here is smaller than 2, so it lands at position 1.');
});

test('the quicksort example asks where each pivot lands, from the second partition on', () => {
  const t = trace('quick', QUICK);
  const pivots = t.steps.filter((s) => s.op === 'pivot').length;
  assert.equal(t.asks.length, pivots - 1);
  const [x] = t.asks;
  assert.match(x.q, /^Where will the pivot \d+ land\?$/);
  const range = [...t.steps.slice(0, x.at)].reverse().find((s) => s.op === 'range');
  assert.deepEqual(x.options.map((o) => o.value), Array.from({ length: range.j - range.i + 1 }, (_, k) => range.i + k), 'the positions in the part');
});

test('at every move of a merge each number is in the list or in the new one, and the new one goes back as it was built', () => {
  const rand = rng(11);
  for (let k = 0; k < 60; k++) {
    const t = trace('merge', freshArray(3 + (k % 10), rand));
    for (const [at, s] of t.steps.entries()) {
      if (s.op === 'done') {
        assert.deepEqual([at, s.merged], [t.steps.length - 1, undefined], 'after the last merge there is none');
        continue;
      }
      assert.ok(s.merged, `the new list at: ${s.note}`);
      const { lo, hi, list } = s.merged;
      for (const v of t.input) assert.ok(s.array.includes(v) || list.includes(v), `${v} is in sight in: ${s.note}`);
      if (s.op === 'range') assert.deepEqual([list, lo, hi], [[], s.i, s.j]);
      if (s.op === 'compare') assert.equal(list.at(-1), Math.min(s.array[s.i], s.array[s.j]), 'the one the caption says goes next');
      // The numbers the comparisons left over join the list at once, and the caption names them.
      const before = t.steps[at - 1]?.merged?.list ?? [];
      const left = s.op === 'write' && t.steps[at - 1].op === 'compare' ? list.slice(before.length) : [];
      assert.equal(s.note.match(/^Only (.+?) (?:is|are) left, so (?:it goes|they go) last\. /)?.[1] ?? '', left.join(', '), s.note);
      if (s.op === 'write') assert.deepEqual([list.length, list[s.i - lo]], [hi - lo + 1, s.array[s.i]]);
    }
  }
});
