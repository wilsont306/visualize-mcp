// What each kind of step takes by the server's own clock, over my lessons and the project's four examples.
import { readFileSync } from 'node:fs';
import { secondsOf } from '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/src/lesson/time.js';
const D = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/docs/examples/';
const all = [];
for (const f of ['balisong-y2k', 'quicksort', 'python-basics', 'photosynthesis-notes']) { const { lesson, research } = JSON.parse(readFileSync(D + f + '.json', 'utf8')); all.push([f, lesson, research.references]); }
for (const f of ['a-lesson-1', 'a-lesson-2', 'a-lesson-3', 'b-lesson-1', 'b-lesson-2', 'c-lesson-2']) all.push([f, JSON.parse(readFileSync(`lessons/${f}.json`, 'utf8')).lesson, []]);
const by = {}; let ends = [];
for (const [f, lesson, refs] of all) {
  const { all: total, steps } = secondsOf(lesson, refs); const shown = lesson.blocks.filter((b) => b.step !== false);
  ends.push((total - steps.reduce((a, b) => a + b, 0)) / 60);
  shown.forEach((b, i) => { const n = b.questions?.length ?? b.problems?.length ?? 1; const kind = b.type === 'quiz' ? 'a quiz question' : b.type === 'practice' ? 'a practice problem' : b.type; (by[kind] ??= []).push(+(steps[i] / 60 / n).toFixed(1)); });
}
console.log('opening and recap:', ends.map((x) => x.toFixed(1)).join(' '));
for (const [k, v] of Object.entries(by)) console.log(k.padEnd(20), 'min each:', v.join(' '), ' mean', (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1));
