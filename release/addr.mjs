// The page addresses each version gave out, asked of the other version.
import { readFileSync } from 'node:fs';
import { http, hello } from './rpc.mjs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/release';
const start = async (inst) => (await import(`${W}/${inst}/node_modules/visualize-mcp/src/http.js`)).startHttp({ port: 0 });
const oldS = await start('inst-old'), newS = await start('inst');
const O = http(oldS.url), N = http(newS.url); await hello(O); await hello(N);
const o = JSON.parse(readFileSync(`${W}/res/old-pages.json`)), n = JSON.parse(readFileSync(`${W}/res/new-pages.json`));
const which = (t) => (t === readFileSync(`${W}/res/new-page-teach.html`, 'utf8') ? 'the new lesson page' : t === readFileSync(`${W}/res/new-page-practice.html`, 'utf8') ? 'the new practice page' : t === readFileSync(`${W}/res/old-page-teach.html`, 'utf8') ? 'the 0.5.0 page' : 'another page');
for (const [name, c] of [['new server', N], ['0.5.0 server', O]]) for (const uri of ['ui://learn/lesson.html', o.teach.uri, n.teach.uri, n.practice.uri, 'ui://learn/lesson-ffffffffffff.html', 'ui://learn/practice-ffffffffffff.html', 'ui://learn/other.html']) {
  const r = await c.request('resources/read', { uri });
  console.log(name, uri, '->', r.error ? `error ${r.error.code} ${r.error.message}` : `${which(r.result.contents[0].text)}, back under ${r.result.contents[0].uri}`);
}
await oldS.close(); await newS.close();
