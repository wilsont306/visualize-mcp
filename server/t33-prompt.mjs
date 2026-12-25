import { server } from './lib.mjs';
const s = await server('new');
const i = await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } });
console.log(i.result.instructions);
const l = await s.rpc('prompts/list', {});
console.log('\nPROMPTS', JSON.stringify(l.result, null, 1));
for (const args of [{ topic: 'Quicksort' }, {}, { topic: '' }, { topic: 'x', level: 'y' }]) { const p = await s.rpc('prompts/get', { name: 'learn', arguments: args }); console.log('\nGET', JSON.stringify(args), '\n', p.result ? p.result.messages.map((m) => m.content.text).join('\n') : JSON.stringify(p.error)); }
const r = await s.rpc('resources/list', {});
console.log('\nRESOURCES', JSON.stringify(r.result, null, 1));
process.exit(0);
