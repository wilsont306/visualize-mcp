import { server } from './lib.mjs';
const s = await server(process.argv[2] ?? 'new');
const l = await s.rpc('tools/list', {});
for (const t of l.result.tools) { console.log(`\n===== ${t.name} (${JSON.stringify(t).length} bytes)\n${t.description}`); }
process.exit(0);
