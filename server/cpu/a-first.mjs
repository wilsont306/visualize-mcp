import { start, bundle } from './run.mjs';
import { example } from '../lib.mjs';
for (const which of ['old', 'new']) {
  const w = await start(bundle(which));
  console.log(which, 'startup main', w.started.main.toFixed(0), 'all', w.started.all.toFixed(0));
  for (let i = 0; i < 3; i++) { const f = await w.measured('floor'); console.log(' floor', f.main.toFixed(2), f.all.toFixed(2)); }
  for (let i = 0; i < 6; i++) { const f = await w.measured('tools/list', {}); console.log(' tools/list', f.main.toFixed(2), f.all.toFixed(2), f.status, f.got); }
  const { research, lesson } = example(which, 'python-basics');
  for (let i = 0; i < 4; i++) { const f = await w.call('save_research', research); console.log(' save', f.main.toFixed(2), f.all.toFixed(2), f.refused, f.sent, f.got); if (!i) globalThis.id = f.message.result.structuredContent.research; }
  for (let i = 0; i < 6; i++) { const f = await w.call('teach', { research: globalThis.id, lesson }); console.log(' teach', f.main.toFixed(2), f.all.toFixed(2), f.refused, f.sent, f.got); }
  await w.stop();
  if (w.said()) console.log('said', w.said().slice(0, 500));
}
