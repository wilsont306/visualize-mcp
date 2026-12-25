// Does a call that is too large break the calls after it on the Node server? which: new or old.
import http from 'node:http';
const which = process.argv[2] ?? 'new';
const { startHttp } = await import(`./${which}/src/http.js`);
const h = await startHttp({ port: 0 });
const { port } = new URL(h.url);
const json = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
const body = (o) => JSON.stringify({ jsonrpc: '2.0', id: 1, ...o });
const read = body({ method: 'resources/read', params: { uri: 'ui://learn/lesson-0123456789ab.html' } });
const ping = body({ method: 'ping' });
const big = body({ method: 'tools/call', params: { name: 'teach', arguments: { research: 'r-000000000000000000000001', lesson: { topic: 'x'.repeat(2.5e6) } } } });
async function go(name, b) { try { const r = await fetch(h.url, { method: 'POST', headers: json, body: b }); const t = await r.text(); return `${name} ${r.status} ${t.length}`; } catch (e) { return `${name} FAILED ${e.cause?.code ?? e.message}`; } }
console.log('-- fetch (keeps its connections)');
for (const [n, b] of [['page', read], ['page', read], ['ping', ping], ['too large', big], ['ping', ping], ['page', read], ['page', read], ['ping', ping], ['too large', big], ['page', read], ['ping', ping]]) console.log(await go(n, b));
console.log('-- one connection kept alive, as a proxy in front keeps it');
const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
const post = (name, b) => new Promise((done) => { const req = http.request({ port, host: '127.0.0.1', path: '/mcp', method: 'POST', agent, headers: { ...json, 'content-length': Buffer.byteLength(b) } }, (res) => { let n = 0; res.on('data', (c) => (n += c.length)); res.on('end', () => done(`${name} ${res.statusCode} ${n}`)); res.on('error', (e) => done(`${name} reply FAILED ${e.code}`)); }); req.on('error', (e) => done(`${name} FAILED ${e.code}`)); req.end(b); });
for (const [n, b] of [['page', read], ['too large', big], ['ping', ping], ['page', read], ['ping', ping], ['too large', big], ['page', read], ['ping', ping]]) console.log(await post(n, b));
await h.close(); process.exit(0);
