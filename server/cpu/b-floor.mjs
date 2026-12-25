import { start, bundle, middle } from './run.mjs';
// What the first request of a fresh isolate costs before the Worker's own code runs, and the start.
for (const which of ['old', 'new', 'old', 'new', 'old', 'new']) {
  const w = await start(bundle(which));
  const f = []; for (let i = 0; i < 4; i++) f.push(await w.measured('floor'));
  console.log(which, 'start', w.started.main.toFixed(0), '/', w.started.all.toFixed(0), 'floor', f.map((x) => `${x.main.toFixed(1)}/${x.all.toFixed(1)}`).join(' '));
  await w.stop();
}
