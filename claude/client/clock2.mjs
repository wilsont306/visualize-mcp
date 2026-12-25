import { readFileSync } from 'node:fs';
import { secondsOf, minutesSaid, timeNote } from '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/src/lesson/time.js';
const D = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/docs/examples/';
for (const f of ['balisong-y2k', 'quicksort', 'python-basics', 'photosynthesis-notes']) { const { lesson, research } = JSON.parse(readFileSync(D + f + '.json', 'utf8')); const { all, steps } = secondsOf(lesson, research.references); const shown = lesson.blocks.filter((b) => b.step !== false);
 const q = shown.reduce((n, b) => n + (b.questions?.length ?? b.problems?.length ?? 0), 0);
 console.log(f, `${shown.length} steps, ${q} questions/problems, ${(all / 60).toFixed(1)} min:`, timeNote(lesson, research) ? 'CUT IT AND SEND IT AGAIN' : 'fine', '|', shown.map((b, i) => `${b.type} ${(steps[i] / 60).toFixed(1)}`).join(', ')); }
