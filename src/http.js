#!/usr/bin/env node
// The hosted learn MCP server: the same tools over Streamable HTTP, so anyone can add it to Claude as a custom
// connector by its URL, with nothing to install. Each HTTP request gets a fresh server instance; they share one store.
//
//   POST /mcp     the MCP endpoint (GET and DELETE answer 405: the server keeps no sessions)
//   GET  /        a short page that says how to add the connector
//   GET  /health  "ok", for the host's health checks
//
// Settings, from the environment:
//   PORT             port to listen on (3000)
//   HOST             address to listen on (127.0.0.1; 0.0.0.0 in the Docker image)
//   LEARN_DATA_DIR   a directory to keep research in, so it survives restarts (memory only if unset)
//   LEARN_KEEP_DAYS  how long saved research is kept (30)
//   LEARN_MAX_BRIEFS how many briefs are kept in memory at most, oldest dropped first (5000)
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createLearn } from './learn.js';
import { hostedStore } from './store.js';

const MAX_BODY = 4 * 1024 * 1024; // the largest brief or lesson is far smaller

const number = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

export function startHttp({ port = number('PORT', 3000), host = process.env.HOST || '127.0.0.1', store } = {}) {
  store ??= hostedStore({ dir: process.env.LEARN_DATA_DIR || null, days: number('LEARN_KEEP_DAYS', 30), max: number('LEARN_MAX_BRIEFS', 5000) });
  const mcp = createMcpHandler(createLearn(store), { onerror: (err) => console.error(`[learn-mcp] ${err.message}`) });

  const server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    try {
      if (path === '/health' && req.method === 'GET') return send(res, 200, 'ok\n');
      if (path === '/' && req.method === 'GET') return send(res, 200, HOME(origin(req)), 'text/html; charset=utf-8');
      if (path !== '/mcp') return send(res, 404, 'Not found. The MCP endpoint is /mcp.\n');
      if (req.method === 'OPTIONS') return send(res, 204, '');
      await forward(req, res, mcp);
    } catch (err) {
      console.error(`[learn-mcp] ${err.stack ?? err}`);
      if (!res.headersSent) send(res, err.status ?? 500, `${err.status ? err.message : 'Internal error'}\n`);
      else res.destroy();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);
      const { port: bound } = server.address();
      resolve({ server, port: bound, url: `http://${host === '0.0.0.0' ? 'localhost' : host}:${bound}/mcp`, close: () => Promise.all([mcp.close(), new Promise((r) => server.close(r))]) });
    });
  });
}

// Any browser-based MCP client (such as the MCP Inspector) may call it; it holds no cookies or user data to protect.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': '*',
};

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, ...CORS });
  res.end(body);
}

function origin(req) {
  const proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0].trim();
  return `${proto}://${req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost'}`;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Request body too large'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Node's request in, a web Request to the MCP handler, its Response streamed back (it may be an SSE stream).
async function forward(req, res, mcp) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const aborted = new AbortController();
  res.on('close', () => aborted.abort());
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
  const response = await mcp.fetch(new Request(new URL(req.url, origin(req)), { method: req.method, headers, body, signal: aborted.signal }));
  const out = { ...CORS };
  response.headers.forEach((v, k) => (out[k] = v));
  res.writeHead(response.status, out);
  if (!response.body) return res.end();
  for await (const chunk of response.body) if (!res.write(chunk)) await new Promise((r) => res.once('drain', r));
  res.end();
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

// Run directly (node src/http.js, or server.js --http).
const direct = Boolean(process.argv[1]) && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (direct || process.argv.includes('--http')) {
  const { url } = await startHttp();
  console.error(`[learn-mcp] serving ${url}`);
}
