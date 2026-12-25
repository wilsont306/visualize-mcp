// Once more, the two versions by turns, 7 fresh processes each: a usual lesson from its first call to its page, as a chat
// makes them, in an isolate that has served nothing; then teach again and again in the same one; then the page alone.
import { start, bundle, middle } from './run.mjs';
import { example } from '../lib.mjs';
const id = 'r-000000000000000000000001';
const rows = {};
const put = (which, name, ms) => ((rows[name] ??= { new: [], old: [] })[which].push(ms));
const NAMES = ['python-basics', 'quicksort'];
const page = async (w) => (await w.measured('resources/list', {})).message.result.resources.map((r) => r.uri);
for (let round = 0; round < 7; round++)
  for (const which of round % 2 ? ['old', 'new'] : ['new', 'old']) {
    for (const name of NAMES) {
      const { research, lesson } = example(which, name);
      const w = await start(bundle(which), { seed: { [id]: research } });
      await w.measured('floor');
      const step = async (label, method, params) => { const r = await w.measured(method, params); if (!r.message?.result || r.message.result.isError) throw new Error(`${which} ${label}: ${JSON.stringify(r.message).slice(0, 300)}`); put(which, `${name} | ${label}`, r.main); return r; };
      const tool = (label, n, args) => step(label, 'tools/call', { name: n, arguments: args });
      await step('1 initialize (first of the isolate)', 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude', version: '1' } });
      await step('2 tools/list', 'tools/list', {});
      await tool('3 research_plan', 'research_plan', { topic: 'Python basics', kind: 'concept' });
      await tool('4 save_research', 'save_research', research);
      await tool('5 teach (first of the isolate)', 'teach', { research: id, lesson });
      const uris = (await w.measured('resources/list', {})).message.result.resources.map((r) => r.uri);
      await step('6 the page (resources/read)', 'resources/read', { uri: uris[0] });
      const again = [];
      for (let k = 0; k < 20; k++) again.push((await w.measured('tools/call', { name: 'teach', arguments: { research: id, lesson } })).main);
      put(which, `${name} | 7 teach, calls 2 to 6`, middle(again.slice(0, 5)));
      put(which, `${name} | 8 teach, calls 12 to 21`, middle(again.slice(10)));
      const pages = [];
      for (let k = 0; k < 4; k++) pages.push((await w.measured('resources/read', { uri: uris[0] })).main);
      put(which, `${name} | 9 the page, again`, middle(pages));
      await w.stop();
    }
  }
const f = (l) => `${middle(l).toFixed(1).padStart(6)} (${Math.min(...l).toFixed(1)} to ${Math.max(...l).toFixed(1)})`.padEnd(26);
console.log('processor time of the main thread in ms, middle of 7 (lowest to highest)');
console.log(''.padEnd(56), 'new'.padEnd(26), 'main');
for (const [name, r] of Object.entries(rows)) console.log(name.padEnd(56), f(r.new), f(r.old));
process.exit(0);
