// The hosted server's routes as a web-standard fetch handler, shared by the Node HTTP server (http.js) and the
// Cloudflare Worker (worker/index.js):
//   POST /mcp     the MCP endpoint (GET and DELETE answer 405: the server keeps no sessions)
//   GET  /l/<id>  a lesson on a page of its own (link.js)
//   GET  /        a short page that says how to add the connector
//   GET  /health  "ok", for the host's health checks
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createLearn, MAX_CALL, TOO_LARGE } from './learn.js';
import { pictureStock } from './lesson/pictures.js';
import { lessonPages } from './link.js';

// Any browser-based MCP client (such as the MCP Inspector) may call it; it holds no cookies or user data to protect.
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': '*',
};

const text = (status, body, type = 'text/plain; charset=utf-8') => new Response(body, { status, headers: { 'content-type': type, ...CORS } });

// The address people reach it at, behind the host's proxy. It goes into a page and into what Claude reads, so only the signs an
// address has are left of it.
function origin(request) {
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() || url.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
  return `${proto}://${host}`.replace(/[^\w.:/[\]-]/g, '');
}

// How many calls one request may hold. Each can be a lesson to check, and all of them together keep the server from others.
const MOST_CALLS = 5;
// A request's body, read once: { body } as the value it holds, { broken } its text where that is no JSON, for the answer
// MCP has for it, or { large } where it is over MAX_CALL bytes, and then the rest is not read.
async function readBody(request) {
  if (request.method !== 'POST' || !request.body) return {};
  const pieces = [];
  let size = 0;
  for await (const piece of request.body) {
    size += piece.length;
    if (size > MAX_CALL) return { large: true };
    pieces.push(piece);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  const written = new TextDecoder().decode(whole);
  try {
    return { body: JSON.parse(written) };
  } catch {
    return { broken: written };
  }
}

export function createWebApp({ store, page, addresses, hashes, pictures, models, log = (msg) => console.error(`[learn-mcp] ${msg}`) }) {
  const learn = createLearn(store, { page, addresses, pictures, models, log });
  const { modelsOf } = pictureStock(pictures ?? {}, models);
  const lesson = lessonPages({ store, page, hashes, modelsOf, log });
  const mcp = createMcpHandler(({ requestInfo }) => learn({ base: requestInfo && origin(requestInfo) }), { onerror: (err) => log(err.message), maxRequestBodySize: MAX_CALL });
  async function fetch(request) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/health' && request.method === 'GET') return text(200, 'ok\n');
      if (pathname === '/' && request.method === 'GET') return text(200, HOME(origin(request)), 'text/html; charset=utf-8');
      if (pathname.startsWith('/l/') && ['GET', 'HEAD'].includes(request.method)) return await lesson(pathname.slice('/l/'.length), { bare: request.method === 'HEAD' });
      if (pathname !== '/mcp') return text(404, 'Not found. The MCP endpoint is /mcp.\n');
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      const { body, large, broken } = await readBody(request);
      if (large) return text(413, `${TOO_LARGE}\n`);
      if (body?.length > MOST_CALLS) return text(400, `A request can hold ${MOST_CALLS} calls at most, not ${body.length}. Send them one after the other.\n`);
      const response = await (broken === undefined ? mcp.fetch(request, { parsedBody: body }) : mcp.fetch(new Request(request.url, { method: 'POST', headers: request.headers, body: broken })));
      const headers = new Headers(response.headers);
      for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    } catch (err) {
      log(err.stack ?? String(err));
      return text(500, 'Internal error\n');
    }
  }
  return { fetch, close: () => mcp.close() };
}

const HOME = (base) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Visualize</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#222}code{background:#f2f2f2;padding:.1em .3em;border-radius:3px}</style></head>
<body><h1>Visualize</h1>
<p>Learn anything in a few minutes, in your chat.</p>
<p>It looks a topic up on the web first. Then it builds a lesson you play with, right in the chat, with drawings, 3D models, code that runs and questions that say why.</p>
<h2>Add it to Claude</h2>
<ol><li>In Claude, open <a href="https://claude.ai/customize/connectors">Plugins</a>, then Add, then <b>Add custom connector</b>.</li>
<li>Paste this URL: <code>${base}/mcp</code></li>
<li>In a chat, turn on web search and ask: <i>Teach me quicksort.</i></li></ol>
<p>Source: <a href="https://github.com/wilsont306/visualize-mcp">github.com/wilsont306/visualize-mcp</a></p></body></html>`;
