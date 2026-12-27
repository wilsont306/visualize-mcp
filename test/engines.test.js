import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALGORITHMS, trace, freshArray, practiceProblem, checkAnswer } from '../src/engines/algorithms.js';
import { poseAt, partOrder } from '../src/engines/rig.js';
import { compareAttempts, frameFeatures, dtw } from '../src/engines/motion.js';
import { rng } from '../src/page/sketch/random.js';

const rand = rng(42);

for (const name of Object.keys(ALGORITHMS)) {
  test(`${name} sorts 300 random arrays, and its trace replays to the output`, () => {
    for (let k = 0; k < 300; k++) {
      const a = Array.from({ length: Math.floor(rand() * 12) }, () => Math.floor(rand() * 20));
      const t = trace(name, a);
      assert.deepEqual(t.output, [...a].sort((x, y) => x - y));
      assert.deepEqual(t.input, a, 'the input is not changed');
      if (t.steps.length) assert.deepEqual(t.steps.at(-1).array, t.output);
      assert.equal(t.steps.filter((s) => s.op === 'compare').length, t.comparisons);
    }
  });
}

test('Lomuto quicksort on a sorted array makes n(n−1)/2 comparisons', () => {
  for (const n of [3, 6, 10]) assert.equal(trace('quick', Array.from({ length: n }, (_, i) => i + 1)).comparisons, (n * (n - 1)) / 2);
});

test('bubble sort stops after one pass on a sorted array', () => {
  assert.equal(trace('bubble', [1, 2, 3, 4, 5]).comparisons, 4);
});

test('practice problems come from fresh arrays, and their answers are checked by running the algorithm', () => {
  const seen = new Set();
  for (let k = 0; k < 60; k++) {
    const name = Object.keys(ALGORITHMS)[k % 6];
    const p = practiceProblem(name, rand);
    seen.add(p.input.join());
    const typed = Array.isArray(p.answer) ? p.answer.join(', ') : String(p.answer);
    assert.ok(checkAnswer(p, typed), p.q);
    assert.ok(!checkAnswer(p, '0, 0, 0'), 'a wrong answer is not accepted');
  }
  assert.ok(seen.size > 55, 'arrays do not repeat');
  assert.ok(freshArray(6, rand).some((v, i, a) => i > 0 && a[i - 1] > v), 'a fresh array is never already sorted');
});

const knife = {
  parts: [
    { id: 'safe', shape: 'box', size: [1, 1, 1] },
    { id: 'blade', parent: 'safe', shape: 'box', size: [1, 1, 1], axis: 'z' },
    { id: 'bite', parent: 'blade', shape: 'box', size: [1, 1, 1], axis: 'z' },
  ],
  keyframes: [{ t: 0 }, { t: 2, joints: { blade: 180 }, turn: [0, 90, 0] }, { t: 3, joints: { bite: -90 } }],
};

test('a rig eases between keyframes and carries joints forward', () => {
  assert.equal(poseAt(knife, 0).joints.blade, 0);
  assert.equal(poseAt(knife, 1).joints.blade, 90, 'halfway in time is halfway in angle (smoothstep is symmetric)');
  assert.ok(poseAt(knife, 0.5).joints.blade < 45, 'it starts gently');
  assert.deepEqual(poseAt(knife, 3).joints, { blade: 180, bite: -90 });
  assert.deepEqual(poseAt(knife, 9).turn, [0, 90, 0]);
  assert.deepEqual(partOrder({ parts: [...knife.parts].reverse() }).map((p) => p.id), ['safe', 'blade', 'bite']);
});

test('a slide is eased and stays; what a pose leaves out goes and comes back; names, arrows, what flows and what is half there are of their own pose', () => {
  const rig = {
    parts: [{ id: 'base', shape: 'box', size: [1, 1, 1] }, { id: 'cart', parent: 'base', shape: 'box', size: [1, 1, 1] }, { id: 'loop', parent: 'base', shape: 'ring', size: [1, 1, 1] }],
    keyframes: [
      { t: 0, names: { cart: 'Go' }, arrows: [{ on: 'cart', way: [1, 0, 0] }] },
      { t: 2, slide: { cart: [4, 0, 2] }, hide: ['loop'], flow: { loop: -1 }, half: ['loop'] },
      { t: 4 },
    ],
  };
  assert.deepEqual(poseAt(rig, 1).slide, { cart: [2, 0, 1] }, 'half way');
  assert.ok(poseAt(rig, 0.4).slide.cart[0] < 0.8, 'it starts gently');
  assert.deepEqual(poseAt(rig, 4).slide, { cart: [4, 0, 2] }, 'it stays until it is changed');
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => poseAt(rig, t).hidden.loop ?? 0), [0, 0.5, 1, 0.5, 0]);
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => poseAt(rig, t)).map((f) => [Object.keys(f.names).length, f.arrows.length, f.flow.loop ?? 0, f.half.length]), [[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, -1, 1], [0, 0, -1, 1], [0, 0, 0, 0]]);
});

test('at a keyframe a rig shows that keyframe: its caption and number, as Next pose lands there', () => {
  const rig = { ...knife, keyframes: knife.keyframes.map((k, i) => ({ ...k, caption: `pose ${i + 1}` })) };
  for (const [i, k] of rig.keyframes.entries()) {
    const f = poseAt(rig, k.t);
    assert.equal(f.index, i, `at ${k.t} s`);
    assert.equal(f.caption, `pose ${i + 1}`, `at ${k.t} s`);
  }
  assert.equal(poseAt(rig, 1.5).caption, 'pose 1', 'between two, the caption of the one passed');
  assert.equal(poseAt(rig, 2).joints.blade, 180);
});

// A hand whose fingers all bend by `bend` degrees at the middle joint.
function hand(bend) {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const set = (i, x, y) => (p[i] = { x, y, z: 0 });
  set(0, 0.5, 0.8);
  set(9, 0.5, 0.5);
  for (const [m, j, tip] of [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20], [1, 2, 4]]) {
    const x = 0.45 + m * 0.005;
    set(m, x, 0.55);
    set(j, x, 0.45);
    const r = (bend * Math.PI) / 180;
    set(tip, x + Math.sin(r) * 0.1, 0.45 - Math.cos(r) * 0.1);
  }
  return p;
}
const attempt = (n, bendAt) => Array.from({ length: n }, (_, k) => ({ t: k / 30, features: frameFeatures('hands', hand(bendAt(k / (n - 1)))) }));

test('an attempt compared with itself matches fully', () => {
  const a = attempt(40, (s) => 60 * Math.sin(Math.PI * s));
  const r = compareAttempts('hands', a, a);
  assert.equal(r.similarity, 100);
  assert.equal(r.tempo, 1);
  assert.equal(r.feedback.length, 0);
});

test('a slower attempt with straighter fingers mid-move is reported as both', () => {
  const pro = attempt(60, (s) => 60 * Math.sin(Math.PI * s));
  const you = attempt(90, (s) => 60 * Math.sin(Math.PI * s) * (s > 0.3 && s < 0.7 ? 0.5 : 1));
  you[10].features = null; // a frame where tracking lost the hand
  const r = compareAttempts('hands', pro, you);
  assert.ok(r.ok);
  assert.ok(r.tempo > 1.4 && r.tempo < 1.6, `tempo ${r.tempo}`);
  assert.match(r.summary, /as long as the pro/);
  assert.ok(r.feedback.length > 0);
  assert.match(r.feedback[0].text, /straighter/);
  const mid = r.feedback[0].proTime / pro.at(-1).t;
  assert.ok(mid > 0.25 && mid < 0.75, 'the difference is found in the middle of the move');
});

test('too little tracked footage is refused with advice, not compared', () => {
  const a = attempt(30, () => 30).map((f, k) => (k % 3 ? { ...f, features: null } : f));
  const r = compareAttempts('hands', a, a);
  assert.equal(r.ok, false);
  assert.match(r.why, /too few frames/);
});

test('time warping pairs the same move at different speeds diagonally', () => {
  const path = dtw([0, 1, 2, 3], [0, 0, 1, 1, 2, 2, 3, 3], (x, y) => Math.abs(x - y));
  assert.deepEqual(path[0], [0, 0]);
  assert.deepEqual(path.at(-1), [3, 7]);
  assert.ok(path.every(([i, j]) => Math.floor(j / 2) === i));
});
