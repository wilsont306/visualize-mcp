// The hosted server's routes as a web-standard fetch handler, shared by the Node HTTP server (http.js) and the
// Cloudflare Worker (worker/index.js):
//   POST /mcp     the MCP endpoint (GET and DELETE answer 405: the server keeps no sessions)
//   GET  /        a short page that says how to add the connector
//   GET  /health  "ok", for the host's health checks
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createLearn } from './learn.js';

export const MAX_BODY = 4 * 1024 * 1024; // the largest brief or lesson is far smaller

// Any browser-based MCP client (such as the MCP Inspector) may call it; it holds no cookies or user data to protect.
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': '*',
};

const text = (status, body, type = 'text/plain; charset=utf-8') => new Response(body, { status, headers: { 'content-type': type, ...CORS } });

// The address people reach it at, behind the host's proxy.
function origin(request) {
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() || url.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
  return `${proto}://${host}`;
}

export function createWebApp({ store, page, log = (msg) => console.error(`[learn-mcp] ${msg}`) }) {
  const mcp = createMcpHandler(createLearn(store, { page }), { onerror: (err) => log(err.message) });
  async function fetch(request) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/health' && request.method === 'GET') return text(200, 'ok\n');
      if (pathname === '/' && request.method === 'GET') return text(200, HOME(origin(request)), 'text/html; charset=utf-8');
      if (pathname !== '/mcp') return text(404, 'Not found. The MCP endpoint is /mcp.\n');
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (Number(request.headers.get('content-length')) > MAX_BODY) return text(413, 'Request body too large\n');
      const response = await mcp.fetch(request);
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
<title>learn MCP</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#222}code{background:#f2f2f2;padding:.1em .3em;border-radius:3px}</style></head>
<body><h1>learn: an MCP server that teaches anything</h1>
<p>It researches a topic first, then builds an interactive lesson in the chat: diagrams, a 3D model of a move, algorithms it really runs, quizzes, practice, and a comparison of your footage with a pro's.</p>
<h2>Add it to Claude</h2>
<ol><li>In Claude, open Settings, then Connectors, then <b>Add custom connector</b>.</li>
<li>Paste this URL: <code>${base.replace(/[<>"&]/g, '')}/mcp</code></li>
<li>In a chat, turn on web search and ask: <i>Teach me quicksort.</i></li></ol>
<p>Source: <a href="https://github.com/wilsont306/visualize-mcp">github.com/wilsont306/visualize-mcp</a></p></body></html>`;
