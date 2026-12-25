import { server } from './lib.mjs';
import { big } from './big.mjs';
for (const which of ['old', 'new']) for (const script of ['en', 'zh']) for (const own of [false, true]) {
  if (own && which === 'old') continue;
  const s = await server(which);
  const { lesson, research } = await big(which, { script });
  const r = research(own);
  const saved = await s.call('save_research', r);
  console.log(which, script, own ? 'own' : 'web', 'research', Buffer.byteLength(JSON.stringify(r)), 'lesson', Buffer.byteLength(JSON.stringify(lesson)), 'save refused', saved.refused, saved.refused ? saved.text.slice(0, 1500) : '');
  if (saved.refused) continue;
  const t = await s.call('teach', { research: saved.data.research, lesson });
  console.log('   teach refused', t.refused, 'reply', t.text.length, t.refused ? t.text.slice(0, 1200) : '');
  if (!t.refused && which === 'new' && !own && script === 'en') console.log(t.text);
}
process.exit(0);
