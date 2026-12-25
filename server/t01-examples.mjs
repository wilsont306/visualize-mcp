import { server, example } from './lib.mjs';
for (const which of ['old', 'new']) {
  const s = await server(which);
  const { result } = await s.rpc('tools/list', {});
  console.log(which, 'tools', result.tools.map((t) => `${t.name} desc ${t.description.length} schema ${JSON.stringify(t.inputSchema).length}`).join('; '), 'total', JSON.stringify(result).length);
  const init = await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } });
  console.log(which, 'instructions', init.result?.instructions?.length);
  for (const name of ['balisong-y2k', 'python-basics', 'quicksort', ...(which === 'new' ? ['photosynthesis-notes'] : [])]) {
    const { research, lesson } = example(which, name);
    const saved = await s.call('save_research', research);
    console.log(`==== ${which} ${name} save`, saved.refused, '\n' + saved.text);
    const t = await s.call('teach', { research: saved.data?.research, lesson });
    console.log(`---- ${which} ${name} teach`, t.refused, '\n' + t.text);
  }
}
process.exit(0);
