// A small MCP client without the SDK: over stdio (a command) or HTTP (a url), as a chat app speaks to the server.
import { spawn } from 'node:child_process';
export function stdio(command, args, opts = {}) {
  const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], ...opts });
  let buf = '', err = '';
  const waits = new Map(); let n = 0;
  const other = [];
  child.stderr.on('data', (d) => (err += d));
  child.stdout.on('data', (d) => {
    buf += d;
    for (let i; (i = buf.indexOf('\n')) >= 0; ) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (!line.trim()) continue;
      let m; try { m = JSON.parse(line); } catch { other.push(line); continue; }
      if (waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } else other.push(m);
    }
  });
  const exited = new Promise((r) => child.on('exit', (code, sig) => { for (const w of waits.values()) w({ error: { message: `the server ended (${code ?? sig}): ${err.slice(-1500)}` } }); r({ code, sig, err }); }));
  const request = (method, params) => new Promise((r) => { const id = ++n; waits.set(id, r); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const notify = (method, params) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  return { child, request, notify, other, stderr: () => err, exited, close: () => { child.stdin.end(); setTimeout(() => child.kill(), 1500).unref(); return exited; } };
}
export function http(url, { headers = {}, version = '2025-06-18' } = {}) {
  let n = 0;
  const last = {};
  const request = async (method, params) => {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': version, ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) });
    const text = await res.text();
    last.status = res.status; last.headers = Object.fromEntries(res.headers); last.text = text;
    if (/text\/event-stream/.test(res.headers.get('content-type') ?? '')) {
      const data = text.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).filter(Boolean).map((l) => JSON.parse(l));
      return data.find((m) => m.id === n) ?? data.at(-1);
    }
    try { return JSON.parse(text); } catch { return { error: { message: `HTTP ${res.status}: ${text.slice(0, 300)}` } }; }
  };
  const notify = (method, params) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': version, ...headers }, body: JSON.stringify({ jsonrpc: '2.0', method, params }) }).then((r) => r.text());
  return { request, notify, last, close: async () => {} };
}
export async function hello(c, { version = '2025-06-18', capabilities = {}, name = 'claude-ai' } = {}) {
  const r = await c.request('initialize', { protocolVersion: version, capabilities, clientInfo: { name, version: '0.1.0' } });
  if (!r.error) await c.notify('notifications/initialized');
  return r;
}
export const tool = async (c, name, args) => {
  const r = await c.request('tools/call', { name, arguments: args });
  if (r.error) return { error: r.error };
  return { ...r.result, text: (r.result.content ?? []).filter((x) => x.type === 'text').map((x) => x.text).join('\n') };
};
