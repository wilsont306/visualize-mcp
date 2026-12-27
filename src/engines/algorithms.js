// The algorithm engine: runs a real algorithm on an array and records every step it takes, so the page can animate
// it, ask the student to predict each round and set practice on fresh arrays, all from the run itself rather than
// from anything the model wrote. Each step names the pseudocode line it is on, says what happens in plain words and
// carries the array after it.

const PSEUDO = {
  bubble: [
    'repeat for pass = 1 to n−1:',
    '  for i = 0 to n−pass−1:',
    '    if a[i] > a[i+1]:',
    '      swap a[i] and a[i+1]',
    '  a[n−pass] is now in place',
  ],
  insertion: [
    'for i = 1 to n−1:',
    '  key = a[i]; j = i − 1',
    '  while j ≥ 0 and a[j] > key:',
    '    a[j+1] = a[j]; j = j − 1',
    '  a[j+1] = key',
  ],
  selection: [
    'for i = 0 to n−2:',
    '  min = i',
    '  for j = i+1 to n−1:',
    '    if a[j] < a[min]: min = j',
    '  if min ≠ i: swap a[i] and a[min]',
  ],
  merge: [
    'mergeSort(lo, hi):',
    '  if hi − lo < 1: return',
    '  mid = (lo + hi) / 2; mergeSort(lo, mid); mergeSort(mid+1, hi)',
    '  merge the two halves, taking the smaller front item each time',
    '  copy the merged run back into a[lo..hi]',
  ],
  quick: [
    'quickSort(lo, hi):',
    '  if lo ≥ hi: return',
    '  pivot = a[hi]; i = lo',
    '  for j = lo to hi−1: if a[j] < pivot: swap a[i], a[j]; i = i + 1',
    '  swap a[i] and a[hi]   (the pivot is now in place)',
    '  quickSort(lo, i−1); quickSort(i+1, hi)',
  ],
  heap: [
    'build a max-heap with siftDown(i) for i = n/2−1 down to 0',
    'for end = n−1 down to 1:',
    '  swap a[0] and a[end]   (the largest goes to the end)',
    '  siftDown(0) within a[0..end−1]',
    'siftDown(i): swap a[i] with its larger child while that child is bigger',
  ],
};

// short: the name in a sentence; round: what one outer round is called.
export const ALGORITHMS = {
  bubble: { title: 'Bubble sort', short: 'bubble sort', round: 'pass', stable: true, inPlace: true, time: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)' }, space: 'O(1)' },
  insertion: { title: 'Insertion sort', short: 'insertion sort', round: 'insertion', stable: true, inPlace: true, time: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)' }, space: 'O(1)' },
  selection: { title: 'Selection sort', short: 'selection sort', round: 'pass', stable: false, inPlace: true, time: { best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)' }, space: 'O(1)' },
  merge: { title: 'Merge sort', short: 'merge sort', round: 'merge', stable: true, inPlace: false, time: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)' }, space: 'O(n)' },
  quick: { title: 'Quicksort (Lomuto, last item as pivot)', short: 'quicksort', round: 'partition', stable: false, inPlace: true, time: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)' }, space: 'O(log n)' },
  heap: { title: 'Heapsort', short: 'heapsort', round: 'round', stable: false, inPlace: true, time: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)' }, space: 'O(1)' },
};
for (const [k, v] of Object.entries(ALGORITHMS)) v.pseudo = PSEUDO[k];

const numbers = (count) => (count === 1 ? '1 number' : `${count} numbers`);
const positions = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, k) => ({ text: String(lo + k), value: lo + k }));
const values = (list) => [...new Set(list)].sort((x, y) => x - y).map((v) => ({ text: String(v), value: v }));

// Runs `name` on a copy of `input`. Steps: { op, i, j, line, note, array, tag?, ptr?, merged? }, where op is compare,
// swap, write, pivot (the item that leads the round: the pivot, the key, the smallest so far), done (index i is in its
// final place; the last done may list several in `all`) or range (lo i to hi j is being worked on). tag is a word over one
// bar while it matters ({ at, text }: the pivot for its whole partition); ptr holds the pseudocode's index variables to
// draw under the bars ({ i }); merged is the new list a merge builds, for positions lo to hi ({ lo, hi, list }). Also
// returns the counts of comparisons and writes; rounds, the array after each outer round, and ends, the step that ends
// each; and asks: for each round after the first, a question about where it goes, asked at step `at`, before the round's
// first move ({ at, q, options: [{ text, value }], answer, why }).
export function trace(name, input) {
  if (!ALGORITHMS[name]) throw new Error(`no algorithm "${name}"`);
  const a = input.slice();
  const n = a.length;
  const steps = [];
  const rounds = [];
  const ends = [];
  const asks = [];
  let comparisons = 0;
  let writes = 0;
  let tag = null;
  let ptr = null;
  let merged = null;
  const step = (op, i, j, line, note) =>
    steps.push({ op, i, j, line, note, array: a.slice(), ...(tag && { tag: { ...tag } }), ...(ptr && { ptr: { ...ptr } }), ...(merged && { merged: { ...merged, list: [...merged.list] } }) });
  const compare = (i, j, line, note) => {
    comparisons++;
    step('compare', i, j, line, note);
  };
  const swap = (i, j, line, note) => {
    [a[i], a[j]] = [a[j], a[i]];
    writes += 2;
    step('swap', i, j, line, note);
  };
  const write = (i, v, line, note) => {
    a[i] = v;
    writes++;
    step('write', i, null, line, note);
  };
  const endRound = () => {
    rounds.push(a.slice());
    ends.push(steps.length - 1);
  };
  // The question for the round about to start, asked on the step just taken.
  const ask = (q, options, answer, why) => asks.push({ at: steps.length - 1, q, options, answer, why });

  if (name === 'bubble') {
    for (let pass = 1; pass < n; pass++) {
      const end = n - pass;
      if (pass > 1) {
        const top = Math.max(...a.slice(0, end + 1));
        ask(`Which number will pass ${pass} carry to position ${end}?`, values(a.slice(0, end + 1)), top, `${top} is the biggest from position 0 to ${end}, so every swap carries it right.`);
      }
      let swapped = false;
      for (let i = 0; i < end; i++) {
        const [x, y] = [a[i], a[i + 1]];
        compare(i, i + 1, 2, `Is ${x} bigger than ${y}, the next one? ${x > y ? 'Yes, they swap.' : 'No, they stay.'}`);
        if (x > y) {
          swap(i, i + 1, 3, `${x} and ${y} swap, and ${x} moves right.`);
          swapped = true;
        }
      }
      step('done', end, null, 4, swapped ? `Pass ${pass} ends, and ${a[end]} is in its final place.` : `No swaps in pass ${pass}, so nothing is out of order.`);
      endRound();
      if (!swapped) break; // no swaps: already sorted
    }
  } else if (name === 'insertion') {
    for (let i = 1; i < n; i++) {
      const key = a[i];
      tag = { at: i, text: 'key' };
      step('pivot', i, null, 1, `The key is ${key}. Bigger numbers before it shift right to make room.`);
      tag = null;
      if (i > 1) {
        const bigger = a.slice(0, i).filter((v) => v > key).length;
        const why = bigger ? `${numbers(bigger)} before it ${bigger === 1 ? 'is bigger and shifts' : 'are bigger and shift'} right, so ${key} goes to position ${i - bigger}.` : `No number before it is bigger, so ${key} stays at position ${i}.`;
        ask(`Where will the key ${key} go?`, positions(0, i), i - bigger, why);
      }
      let j = i - 1;
      while (j >= 0) {
        const bigger = a[j] > key;
        compare(j, null, 2, `Is ${a[j]} bigger than the key ${key}? ${bigger ? 'Yes, it shifts right.' : 'No, the key goes after it.'}`);
        if (!bigger) break;
        write(j + 1, a[j], 3, `${a[j]} shifts right to position ${j + 1}.`);
        j--;
      }
      write(j + 1, key, 4, `The key ${key} goes in at position ${j + 1}.`);
      endRound();
    }
  } else if (name === 'selection') {
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      tag = { at: i, text: 'smallest' };
      step('pivot', i, null, 1, `Find the smallest from position ${i} on. The smallest so far is ${a[i]}.`);
      if (i > 0) {
        const least = Math.min(...a.slice(i));
        ask(`Which number will pass ${i + 1} put at position ${i}?`, values(a.slice(i)), least, `${least} is the smallest from position ${i} on.`);
      }
      for (let j = i + 1; j < n; j++) {
        const smaller = a[j] < a[min];
        compare(j, min, 3, `Is ${a[j]} smaller than the smallest so far, ${a[min]}? ${smaller ? 'Yes.' : 'No.'}`);
        if (smaller) {
          min = j;
          tag = { at: min, text: 'smallest' };
          step('pivot', min, null, 3, `Now the smallest so far is ${a[min]}.`);
        }
      }
      if (min !== i) {
        const note = `${a[min]} swaps into position ${i}, and ${a[i]} goes to ${min}.`;
        tag = { at: i, text: 'smallest' };
        swap(i, min, 4, note);
      }
      step('done', i, null, 4, `${a[i]} is in its final place.`);
      tag = null;
      endRound();
    }
  } else if (name === 'merge') {
    const sort = (lo, hi) => {
      if (hi - lo < 1) return;
      const mid = Math.floor((lo + hi) / 2);
      sort(lo, mid);
      sort(mid + 1, hi);
      const out = [];
      merged = { lo, hi, list: out };
      step('range', lo, hi, 3, `Merge [${a.slice(lo, mid + 1).join(', ')}] and [${a.slice(mid + 1, hi + 1).join(', ')}]. Take the smaller front number each time.`);
      if (rounds.length) {
        const x = a[lo];
        const smaller = a.slice(mid + 1, hi + 1).filter((v) => v < x).length;
        const why = smaller ? `${numbers(smaller)} in the right half ${smaller === 1 ? 'is' : 'are'} smaller than ${x}, so it lands at position ${lo + smaller}.` : `No number in the right half is smaller than ${x}, so it stays at position ${lo}.`;
        ask(`Where will ${x} land after this merge?`, positions(lo, hi), lo + smaller, why);
      }
      let p = lo;
      let q = mid + 1;
      while (p <= mid && q <= hi) {
        const [x, y] = [a[p], a[q]];
        out.push(Math.min(x, y));
        compare(p, q, 3, x === y ? `${x} or ${y}? They are equal, so the left one goes next.` : `${x} or ${y}? ${Math.min(x, y)} is smaller, so it goes next.`);
        if (x <= y) p++;
        else q++;
      }
      const rest = [...a.slice(p, mid + 1), ...a.slice(q, hi + 1)]; // of the one half that has any left
      out.push(...rest);
      const last = `Only ${rest.join(', ')} ${rest.length === 1 ? 'is left, so it goes' : 'are left, so they go'} last. `;
      out.forEach((v, k) => write(lo + k, v, 4, `${k ? '' : last}Copy ${v} back to position ${lo + k}.`));
      endRound();
    };
    sort(0, n - 1);
  } else if (name === 'quick') {
    const sort = (lo, hi) => {
      if (lo >= hi) {
        if (lo === hi) step('done', lo, null, 1, `${a[lo]} is alone in its part, so it is in place.`);
        return;
      }
      step('range', lo, hi, 0, `Sort positions ${lo} to ${hi}. Split them around a pivot.`);
      const pivot = a[hi];
      let i = lo;
      tag = { at: hi, text: 'pivot' };
      ptr = { i };
      step('pivot', hi, null, 2, `The pivot is the last number, ${pivot}. The next smaller number goes to i = ${lo}.`);
      if (rounds.length) {
        const smaller = a.slice(lo, hi).filter((v) => v < pivot).length;
        const at = lo ? `position ${lo} + ${smaller} = ${lo + smaller}` : `position ${smaller}`;
        ask(`Where will the pivot ${pivot} land?`, positions(lo, hi), lo + smaller, `${smaller ? `${numbers(smaller)} here ${smaller === 1 ? 'is' : 'are'}` : 'No number here is'} smaller than ${pivot}, so it lands at ${at}.`);
      }
      for (let j = lo; j < hi; j++) {
        const x = a[j];
        if (!(x < pivot)) {
          compare(j, hi, 3, `Is ${x} smaller than the pivot ${pivot}? No, it stays (i = ${i}).`);
        } else if (i === j) {
          ptr = { i: i + 1 };
          compare(j, hi, 3, `Is ${x} smaller than the pivot ${pivot}? Yes, it is already at i = ${i}, so i moves to ${i + 1}.`);
          i++;
        } else {
          compare(j, hi, 3, `Is ${x} smaller than the pivot ${pivot}? Yes, it swaps to position i = ${i}.`);
          const note = `${x} and ${a[i]} swap places, and i moves to ${i + 1}.`;
          ptr = { i: i + 1 };
          swap(i, j, 3, note);
          i++;
        }
      }
      if (i !== hi) {
        tag = { at: i, text: 'pivot' };
        swap(i, hi, 4, `The pivot ${pivot} swaps into position i = ${i}, just after the smaller numbers.`);
      }
      step('done', i, null, 4, `The pivot ${pivot} is in its final place, position ${i}.`);
      tag = null;
      ptr = null;
      endRound();
      sort(lo, i - 1);
      sort(i + 1, hi);
    };
    sort(0, n - 1);
  } else if (name === 'heap') {
    const siftDown = (i, size) => {
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let big = i;
        for (const child of [l, r]) {
          if (child >= size) continue;
          const bigger = a[child] > a[big];
          compare(child, big, 4, `Is the child ${a[child]} bigger than ${a[big]}? ${bigger ? 'Yes.' : 'No.'}`);
          if (bigger) big = child;
        }
        if (big === i) return;
        swap(i, big, 4, `${a[big]} moves up and ${a[i]} sifts down.`);
        i = big;
      }
    };
    if (n > 1) step('range', 0, n - 1, 0, 'First build a max-heap. Each parent is at least as big as its children.');
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) siftDown(i, n);
    endRound();
    for (let end = n - 1; end >= 1; end--) {
      step('range', 0, end, 1, `The heap is now positions 0 to ${end}.`);
      ask(`Which number goes to position ${end} now?`, values(a.slice(0, end + 1)), a[0], `${a[0]} is on top of the heap, so it is the biggest left, and it swaps to the end.`);
      swap(0, end, 2, `The top, ${a[0]}, swaps to the end, position ${end}.`);
      step('done', end, null, 2, `${a[end]} is in its final place.`);
      siftDown(0, end);
      endRound();
    }
  }
  // Whatever was not marked in place on the way is in place now: one last step for all of them.
  const left = a.map((_, i) => i).filter((i) => !steps.some((s) => s.op === 'done' && s.i === i));
  if (left.length && steps.length) {
    tag = null;
    ptr = null;
    steps.push({ op: 'done', i: null, j: null, all: left, line: null, note: `${left.length === n ? 'Every number is' : left.length === 1 ? `${a[left[0]]} is` : 'The rest are'} in place, so the array is sorted.`, array: a.slice() });
  }
  return { name, input: input.slice(), output: a, steps, rounds, ends, asks, comparisons, writes };
}

// A fresh array of n distinct whole numbers from 1 to max, in a random order. rand returns numbers in [0, 1).
export function freshArray(n, rand, max = 99) {
  const pool = Array.from({ length: max }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out = pool.slice(0, n);
  if (out.every((v, i) => i === 0 || out[i - 1] < v)) [out[0], out[1]] = [out[1], out[0]]; // never already sorted
  return out;
}

// The kinds of practice problem for each algorithm, the first one first: 'round' (the array after the first round,
// traced by hand), 'comparisons' (how many in all), 'swaps' (selection sort, whose comparisons are always n(n−1)/2)
// and 'lands' (quicksort: where the first pivot lands). None has an answer that is the same every time.
export const PRACTICE = {
  bubble: ['round', 'comparisons'],
  insertion: ['round', 'comparisons'],
  selection: ['round', 'swaps'],
  merge: ['round', 'comparisons'],
  quick: ['round', 'lands', 'comparisons'],
  heap: ['round', 'comparisons'],
};

const ROUND = {
  bubble: (list) => `Do one pass of bubble sort on ${list}. What is the array after it?`,
  insertion: (list, input) => `Do insertion sort on ${list}. What is the array once the key ${input[1]}, at position 1, is in place?`,
  selection: (list) => `Do one pass of selection sort on ${list}. What is the array after it?`,
  merge: (list) => `Merge sort on ${list} first merges positions 0 and 1. What is the array after that merge?`,
  quick: (list, input) => `Partition ${list} once, with the last number, ${input.at(-1)}, as the pivot. What is the array after it?`,
  heap: (list) => `Build a max-heap from ${list}. Sift down from the middle back to the front. What is the array then?`,
};
const ROUND_HINT = {
  bubble: () => 'Go from the left. Compare each pair of neighbours, and swap them when the left one is bigger.',
  insertion: () => 'Take the key out, shift each bigger number before it one place right, then put the key in the gap.',
  selection: () => 'Find the smallest number, then swap it with the number at position 0.',
  merge: () => 'Positions 0 and 1 are each one number, and the merge puts the smaller one first.',
  quick: (input) => `Go from the left. Each number smaller than ${input.at(-1)} swaps to position i, and i moves on one. Last, ${input.at(-1)} swaps to position i.`,
  heap: (input) => `Start at position ${Math.floor(input.length / 2) - 1} and go back to 0. Swap each number with its bigger child while that child is bigger.`,
};
// Why the array after the first round is what it is, in a sentence. The round always changes it (practiceProblem).
const ROUND_WHY = {
  bubble: (input) => `${Math.max(...input)} is the biggest, so the pass carries it to the end.`,
  insertion: ([x, y]) => `${x} is bigger than the key ${y}, so it shifts right and ${y} goes first.`,
  selection: (input) => `${Math.min(...input)} is the smallest, so it swaps with ${input[0]} at position 0.`,
  merge: ([x, y]) => `${y} is smaller than ${x}, so it goes first.`,
  quick: (input) => {
    const pivot = input.at(-1);
    const smaller = input.filter((v) => v < pivot).length;
    if (!smaller) return `No number is smaller than ${pivot}, so ${pivot} lands at position 0.`;
    return `${numbers(smaller)} smaller than ${pivot} ${smaller === 1 ? 'goes' : 'go'} before it, so ${pivot} lands at position ${smaller}.`;
  },
  heap: () => 'Now every parent is at least as big as its children, so the biggest is on top.',
};
const COUNT_HINT = {
  bubble: 'A pass compares each pair of neighbours in the unsorted part once. Bubble sort stops after a pass with no swaps.',
  insertion: 'Each key is compared with the bigger numbers before it, and one more unless it reaches the front.',
  merge: 'A merge compares the two front numbers until one half runs out.',
  quick: 'Each partition compares every other number in it with the pivot once. Add them up over every partition.',
  heap: 'Each step of a sift-down compares a parent with each of its children.',
};

// How many steps of one kind each round has, read from the run: "5 + 2 + 1 = 8".
function perRound(t, op) {
  const counts = t.ends.map((end, r) => t.steps.slice(r ? t.ends[r - 1] + 1 : 0, end + 1).filter((s) => s.op === op).length);
  const total = t.steps.filter((s) => s.op === op).length;
  return counts.length > 1 ? `${counts.join(' + ')} = ${total}` : String(total);
}

// Practice on a fresh array, with the answer computed by running the algorithm: { name, kind, input, q, answer (a
// number or a list of numbers), format, hint, why, solution (the moves of the first round, for 'round') }. kind is
// one of PRACTICE[name], the first by default: a missed problem can come back as a fresh one of the same kind.
export function practiceProblem(name, rand, { kind = PRACTICE[name][0], n = 6 } = {}) {
  if (!PRACTICE[name]?.includes(kind)) throw new Error(`no practice "${kind}" for "${name}"`);
  // A round to trace by hand changes the array: one the round leaves as it is (a quicksort pivot that is already the
  // largest, say) is drawn again, so copying the question is never the answer.
  let input = freshArray(n, rand);
  let t = trace(name, input);
  while (kind === 'round' && t.rounds[0].every((v, i) => v === input[i])) {
    input = freshArray(n, rand);
    t = trace(name, input);
  }
  const info = ALGORITHMS[name];
  const list = `[${input.join(', ')}]`;
  const each = `Add up each ${info.round} in turn. That makes`;
  if (kind === 'round') {
    const moves = t.steps.slice(0, t.ends[0] + 1).filter((s) => s.op !== 'range' || name === 'heap');
    return { name, kind, input, q: ROUND[name](list, input), answer: t.rounds[0], format: `${n} numbers, separated by commas`, hint: ROUND_HINT[name](input), why: ROUND_WHY[name](input), solution: moves.map((s) => s.note) };
  }
  if (kind === 'lands') {
    const pivot = input.at(-1);
    const smaller = input.filter((v) => v < pivot).length;
    return { name, kind, input, q: `Partition ${list} with the last number, ${pivot}, as the pivot. At which position (counting from 0) does ${pivot} land?`, answer: smaller, format: 'a position, such as 2', hint: `Count the numbers smaller than ${pivot}. The pivot lands just after them.`, why: `${smaller ? `${numbers(smaller)} ${smaller === 1 ? 'is' : 'are'}` : 'No number is'} smaller than ${pivot}, so it lands at position ${smaller}.`, solution: [] };
  }
  if (kind === 'swaps') {
    const swaps = t.steps.filter((s) => s.op === 'swap').length;
    return { name, kind, input, q: `How many swaps does selection sort make to sort ${list}? It skips the swap when the smallest is already in place.`, answer: swaps, format: 'a whole number', hint: 'Each pass swaps the smallest of the rest to the front of the rest, unless it is there already.', why: `${each} ${perRound(t, 'swap')}.`, solution: [] };
  }
  return { name, kind, input, q: `How many comparisons does ${info.short} make to sort ${list}?`, answer: t.comparisons, format: 'a whole number', hint: COUNT_HINT[name], why: `${each} ${perRound(t, 'compare')}.`, solution: [] };
}

const numbersIn = (typed) => String(typed).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];

// What is wrong with the shape of a typed answer, or '' when it can be marked: the right count of numbers.
export function answerShape(problem, typed) {
  const nums = numbersIn(typed);
  if (!String(typed).trim()) return 'Type an answer first';
  if (Array.isArray(problem.answer)) return nums.length === problem.answer.length ? '' : `Type ${problem.answer.length} numbers`;
  return nums.length === 1 ? '' : nums.length ? 'Type one number' : 'Type a number';
}

// Whether a typed answer matches a practice answer: a number, or a list of numbers in order.
export function checkAnswer(problem, typed) {
  const nums = numbersIn(typed);
  if (typeof problem.answer === 'number') return nums.length === 1 && nums[0] === problem.answer;
  return nums.length === problem.answer.length && nums.every((v, i) => v === problem.answer[i]);
}
