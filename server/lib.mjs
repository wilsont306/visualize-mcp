// Drives the server's tools as Claude does: JSON-RPC over the web handler (src/web.js), with a store in memory and a
// stand-in for Wikimedia Commons. which: 'new' (3d5799c) or 'old' (origin/main).
import { readFileSync } from 'node:fs';
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
export const example = (which, name) => JSON.parse(readFileSync(`${W}/${which}/docs/examples/${name}.json`, 'utf8'));
export async function server(which = 'new', { fetch, store } = {}) {
  const { createWebApp } = await import(`${W}/${which}/src/web.js`);
  const { hostedStore } = await import(`${W}/${which}/src/store.js`);
  const { LESSON_PAGE } = await import(`${W}/${which}/worker/lesson-page.js`);
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = fetch ?? (async (url) => { calls.push(String(url)); return new Response('busy', { status: 429, headers: { 'retry-after': '100' } }); });
  const kept = store ?? hostedStore();
  const app = createWebApp({ store: kept, page: () => LESSON_PAGE, log: (m) => console.error('LOG', m) });
  let id = 0;
  const rpc = async (method, params) => {
    const r = await app.fetch(new Request('http://x/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) }));
    const body = await r.text();
    const data = body.startsWith('{') ? body : body.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).find((l) => l.startsWith('{'));
    return data ? JSON.parse(data) : { status: r.status, body };
  };
  const call = async (name, args) => {
    const m = await rpc('tools/call', { name, arguments: args });
    const r = m.result;
    return { refused: !r || r.isError === true, text: r ? r.content.map((c) => c.text ?? `[${c.type}]`).join('\n') : JSON.stringify(m), data: r?.structuredContent, raw: m };
  };
  return { rpc, call, app, store: kept, calls, restore: () => (globalThis.fetch = real) };
}
