// After a rollback: research on the student's own notes, kept by the new server, taught by 0.5.0 in the fields 0.5.0 knows.
import { readFileSync, writeFileSync } from 'node:fs';
import { http, hello, tool } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
process.env.LEARN_DATA_DIR = `${W}/out/roll-data`;
const start = async (inst) => (await import(`${W}/${inst}/node_modules/visualize-mcp/src/http.js`)).startHttp({ port: 0 });
const oldS = await start('inst-old'), newS = await start('inst');
const O = http(oldS.url), N = http(newS.url); await hello(O); await hello(N);
const ex = JSON.parse(readFileSync(`${W}/ex/new/photosynthesis-notes.json`, 'utf8'));
const id = (await tool(N, 'save_research', ex.research)).structuredContent.research;
const NEW = ['summary', 'ask', 'keyPoints', 'wrong', 'step'];
const strip = (v, k) => Array.isArray(v) ? v.map((x) => strip(x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !NEW.includes(k)).map(([k, x]) => [k, strip(x)])) : v;
const lesson = strip(ex.lesson);
for (let i = 0; i < 12; i++) {
  const r = await tool(O, 'teach', { research: id, lesson });
  if (!r.isError && !r.error) { const { text, ...x } = r; writeFileSync(`${W}/res/x-old-taught-notes.json`, JSON.stringify({ args: { research: id, lesson }, result: x })); console.log('0.5.0 teaches it:\n' + r.text.slice(0, 700)); break; }
  const t = r.text ?? JSON.stringify(r.error); console.log('refused:', t.slice(0, 600));
  // take out the keys it names
  let did = false;
  for (const m of t.matchAll(/lesson((?:\.\w+)*): Unrecognized keys?: ([^,]*(?:, "[^"]+")*)/g)) { let o = lesson; for (const k of m[1].split('.').filter(Boolean)) o = o[k]; for (const k of m[2].matchAll(/"([^"]+)"/g)) { delete o[k[1]]; did = true; } }
  if (!did) break;
}
await oldS.close(); await newS.close();
