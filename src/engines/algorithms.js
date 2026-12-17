// The algorithm engine: runs a real algorithm on an array and records every step it takes, so the page can animate
// it, ask the student to predict the next step and set practice on fresh arrays, all from the run itself rather than
// from anything the model wrote. Each step names the pseudocode line it is on and carries the array after it.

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
    '  swap a[i] and a[min]',
  ],
  merge: [
    'mergeSort(lo, hi):',
    '  if hi − lo < 1: return',
    '  mid = (lo + hi) / 2; mergeSort(lo, mid); mergeSort(mid+1, hi)',
    '  merge the two halves: take the smaller front item each time',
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
    'build a max-heap: siftDown(i) for i = n/2−1 down to 0',
    'for end = n−1 down to 1:',
    '  swap a[0] and a[end]   (the largest goes to the end)',
    '  siftDown(0) within a[0..end−1]',
    'siftDown(i): swap a[i] with its larger child while that child is bigger',
  ],
};

export const ALGORITHMS = {
  bubble: { title: 'Bubble sort', stable: true, inPlace: true, time: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)' }, space: 'O(1)' },
  insertion: { title: 'Insertion sort', stable: true, inPlace: true, time: { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)' }, space: 'O(1)' },
  selection: { title: 'Selection sort', stable: false, inPlace: true, time: { best: 'O(n²)', average: 'O(n²)', worst: 'O(n²)' }, space: 'O(1)' },
  merge: { title: 'Merge sort', stable: true, inPlace: false, time: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)' }, space: 'O(n)' },
  quick: { title: 'Quicksort (Lomuto, last item as pivot)', stable: false, inPlace: true, time: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)' }, space: 'O(log n)' },
  heap: { title: 'Heapsort', stable: false, inPlace: true, time: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n log n)' }, space: 'O(1)' },
};
for (const [k, v] of Object.entries(ALGORITHMS)) v.pseudo = PSEUDO[k];

// Runs `name` on a copy of `input`. Steps: { op, i, j, line, array, note }, where op is compare, swap, write, pivot,
// done (index i is in its final place), range (lo i to hi j is being worked on) or pass (a bubble pass ended).
// Also returns the counts of comparisons and writes, and the passes (the array after each outer round).
export function trace(name, input) {
  if (!ALGORITHMS[name]) throw new Error(`no algorithm "${name}"`);
  const a = input.slice();
  const steps = [];
  const rounds = [];
  let comparisons = 0;
  let writes = 0;
  const step = (op, i, j, line, note) => steps.push({ op, i, j, line, note, array: a.slice() });
  const compare = (i, j, line) => {
    comparisons++;
    step('compare', i, j, line, `compare a[${i}] = ${a[i]} with a[${j}] = ${a[j]}`);
  };
  const swap = (i, j, line) => {
    [a[i], a[j]] = [a[j], a[i]];
    writes += 2;
    step('swap', i, j, line, `swap a[${i}] and a[${j}]`);
  };
  const write = (i, v, line) => {
    a[i] = v;
    writes++;
    step('write', i, null, line, `a[${i}] = ${v}`);
  };
  const n = a.length;

  if (name === 'bubble') {
    for (let pass = 1; pass < n; pass++) {
      let swapped = false;
      for (let i = 0; i < n - pass; i++) {
        compare(i, i + 1, 2);
        if (a[i] > a[i + 1]) {
          swap(i, i + 1, 3);
          swapped = true;
        }
      }
      step('done', n - pass, null, 4, `a[${n - pass}] = ${a[n - pass]} is in place`);
      rounds.push(a.slice());
      if (!swapped) break; // no swaps: already sorted
    }
  } else if (name === 'insertion') {
    for (let i = 1; i < n; i++) {
      const key = a[i];
      let j = i - 1;
      step('pivot', i, null, 1, `key = a[${i}] = ${key}`);
      while (j >= 0) {
        comparisons++;
        step('compare', j, i, 2, `is a[${j}] = ${a[j]} > key ${key}?`);
        if (!(a[j] > key)) break;
        write(j + 1, a[j], 3);
        j--;
      }
      write(j + 1, key, 4);
      rounds.push(a.slice());
    }
  } else if (name === 'selection') {
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      step('pivot', i, null, 1, `smallest so far: a[${i}] = ${a[i]}`);
      for (let j = i + 1; j < n; j++) {
        compare(j, min, 3);
        if (a[j] < a[min]) {
          min = j;
          step('pivot', min, null, 3, `new smallest: a[${min}] = ${a[min]}`);
        }
      }
      if (min !== i) swap(i, min, 4);
      step('done', i, null, 4, `a[${i}] = ${a[i]} is in place`);
      rounds.push(a.slice());
    }
  } else if (name === 'merge') {
    const sort = (lo, hi) => {
      if (hi - lo < 1) return;
      const mid = Math.floor((lo + hi) / 2);
      sort(lo, mid);
      sort(mid + 1, hi);
      step('range', lo, hi, 3, `merge a[${lo}..${mid}] and a[${mid + 1}..${hi}]`);
      const out = [];
      let p = lo;
      let q = mid + 1;
      while (p <= mid && q <= hi) {
        compare(p, q, 3);
        out.push(a[p] <= a[q] ? a[p++] : a[q++]);
      }
      while (p <= mid) out.push(a[p++]);
      while (q <= hi) out.push(a[q++]);
      out.forEach((v, k) => write(lo + k, v, 4));
      rounds.push(a.slice());
    };
    sort(0, n - 1);
  } else if (name === 'quick') {
    const sort = (lo, hi) => {
      if (lo >= hi) {
        if (lo === hi) step('done', lo, null, 1, `a[${lo}] = ${a[lo]} is in place`);
        return;
      }
      step('range', lo, hi, 0, `partition a[${lo}..${hi}]`);
      step('pivot', hi, null, 2, `pivot = a[${hi}] = ${a[hi]}`);
      let i = lo;
      for (let j = lo; j < hi; j++) {
        compare(j, hi, 3);
        if (a[j] < a[hi]) {
          if (i !== j) swap(i, j, 3);
          i++;
        }
      }
      if (i !== hi) swap(i, hi, 4);
      step('done', i, null, 4, `pivot ${a[i]} is in place at ${i}`);
      rounds.push(a.slice());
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
        if (l < size) {
          compare(l, big, 4);
          if (a[l] > a[big]) big = l;
        }
        if (r < size) {
          compare(r, big, 4);
          if (a[r] > a[big]) big = r;
        }
        if (big === i) return;
        swap(i, big, 4);
        i = big;
      }
    };
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) siftDown(i, n);
    rounds.push(a.slice());
    for (let end = n - 1; end >= 1; end--) {
      swap(0, end, 2);
      step('done', end, null, 2, `a[${end}] = ${a[end]} is in place`);
      siftDown(0, end);
      rounds.push(a.slice());
    }
  }
  for (let i = 0; i < n; i++) if (!steps.some((s) => s.op === 'done' && s.i === i)) step('done', i, null, null, `a[${i}] = ${a[i]} is in place`);
  return { name, input: input.slice(), output: a, steps, rounds, comparisons, writes };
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

// Practice on a fresh array, with the answer computed by running the algorithm. Kinds: 'round' (the array after the
// first round), 'comparisons' (how many comparisons in all), 'next' (which two are compared first, as "i,j").
export function practiceProblem(name, rand, n = 6) {
  const input = freshArray(n, rand);
  const t = trace(name, input);
  const kinds = ['round', 'comparisons', 'next'];
  const kind = kinds[Math.floor(rand() * kinds.length)];
  const round = { bubble: 'pass', insertion: 'insertion of a[1]', selection: 'pass', merge: 'merge', quick: 'partition', heap: 'round (building the heap)' }[name];
  if (kind === 'round') return { kind, input, q: `Run ${ALGORITHMS[name].title.toLowerCase()} on [${input.join(', ')}]. What is the array after the first ${round}?`, answer: t.rounds[0], format: 'numbers separated by commas' };
  if (kind === 'comparisons') return { kind, input, q: `How many comparisons does ${ALGORITHMS[name].title.toLowerCase()} make to sort [${input.join(', ')}]?`, answer: t.comparisons, format: 'a whole number' };
  const first = t.steps.find((s) => s.op === 'compare');
  return { kind, input, q: `${ALGORITHMS[name].title} on [${input.join(', ')}]: which two positions (counting from 0) are compared first?`, answer: [Math.min(first.i, first.j), Math.max(first.i, first.j)], format: 'two positions, such as 0,1' };
}

// Whether a typed answer matches a practice answer: a number, or a list of numbers in order (positions in any order
// for 'next').
export function checkAnswer(problem, typed) {
  const nums = String(typed).match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (typeof problem.answer === 'number') return nums.length === 1 && nums[0] === problem.answer;
  const want = problem.kind === 'next' ? [...problem.answer].sort((x, y) => x - y) : problem.answer;
  const got = problem.kind === 'next' ? [...nums].sort((x, y) => x - y) : nums;
  return got.length === want.length && got.every((v, i) => v === want[i]);
}
