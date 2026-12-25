import { readFileSync } from 'node:fs';
import { secondsOf, minutesSaid, timeNote } from '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/src/lesson/time.js';
for (const f of process.argv.slice(2)) { const { lesson } = JSON.parse(readFileSync(f, 'utf8')); const { all, steps } = secondsOf(lesson); const shown = lesson.blocks.filter((b) => b.step !== false);
 const q = shown.reduce((n, b) => n + (b.questions?.length ?? b.problems?.length ?? 0), 0), teach = shown.filter((b) => !b.questions && !b.problems).length;
 console.log(f.split('/').pop(), `${q} questions/problems + ${teach} steps that teach`, `= ${(all / 60).toFixed(1)} min, said ${minutesSaid(all)}, note: ${timeNote(lesson, {}) ? 'CUT IT' : 'fine'}`, '| opening+recap', ((all - steps.reduce((a, b) => a + b, 0)) / 60).toFixed(1), '|', shown.map((b, i) => `${b.id} ${(steps[i] / 60).toFixed(1)}`).join(', ')); }
