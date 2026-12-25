// What a first teach spends its time on, each part in the order the server runs them, in a fresh process; then once warm.
import { readFileSync } from 'node:fs';
const [, , tree, exfile] = process.argv;
const T = `/tmp/claude-0/s/187930985799/scratchpad/whole/release/${tree}/src`;
const ex = JSON.parse(readFileSync(exfile, 'utf8'));
const { lessonSchema, briefSchema } = await import(`${T}/lesson/schema.js`);
const check = await import(`${T}/lesson/check.js`);
const { timeNote } = await import(`${T}/lesson/time.js`).catch(() => ({}));
const { plainNotes } = await import(`${T}/lesson/plain.js`).catch(() => ({}));
const { findPhotos } = await import(`${T}/media/commons.js`);
const round = async (label) => {
  const out = []; const lap = async (n, f) => { const t = performance.now(); const v = await f(); out.push(`${n} ${(performance.now() - t).toFixed(1)}`); return v; };
  const t0 = performance.now();
  const parsed = await lap('schema', () => lessonSchema.parse(ex.lesson));
  const lesson = await lap('cleanLesson', () => check.cleanLesson(parsed, []));
  await lap('checkLesson', () => check.checkLesson(lesson, { brief: ex.research, pictures: true }));
  await lap('findPhotos (no photos)', () => findPhotos(lesson, { fetch: () => { throw new Error('no'); }, store: {} }));
  await lap('cleanBrief', () => check.cleanBrief(ex.research));
  if (timeNote) await lap('timeNote', () => timeNote(lesson, ex.research));
  await lap('lessonNotes', () => check.lessonNotes?.(lesson));
  if (plainNotes) await lap('plainNotes', () => plainNotes(lesson, ex.research));
  console.log(`${label}: ${(performance.now() - t0).toFixed(1)} ms = ${out.join(', ')}`);
};
await round('first'); await round('second'); for (let i = 0; i < 30; i++) { const l = console.log; console.log = () => {}; await round(''); console.log = l; } await round('warm');
