#!/usr/bin/env node
// The hosted Visualize server on Node: the same tools over Streamable HTTP, so anyone can add it to Claude as a custom
// connector by its URL, with nothing to install. The routes are in web.js; this file only adapts Node's HTTP server
// to them. (worker/index.js does the same for Cloudflare Workers.)
//
// Settings, from the environment:
//   PORT             port to listen on (3000)
//   HOST             address to listen on (127.0.0.1; 0.0.0.0 in the Docker image)
//   LEARN_DATA_DIR   a directory to keep research and lessons in, so they survive restarts (memory only if unset)
//   LEARN_KEEP_DAYS  how long research and lessons are kept (30)
//   LEARN_MAX_BRIEFS how many of both are kept in memory at most, oldest dropped first (5000)
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLesson } from './page.js';
import { readModels, readPictures } from './pictures.js';
import { hostedStore } from './store.js';
import { MAX_CALL, TOO_LARGE } from './learn.js';
import { createWebApp } from './web.js';

const number = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

export async function startHttp({ port = number('PORT', 3000), host = process.env.HOST || '127.0.0.1', store } = {}) {
  store ??= hostedStore({ dir: process.env.LEARN_DATA_DIR || null, days: number('LEARN_KEEP_DAYS', 30), max: number('LEARN_MAX_BRIEFS', 5000) });
  const app = createWebApp({ store, page: () => buildLesson(), pictures: await readPictures(), models: await readModels() });

  const server = createServer(async (req, res) => {
    try {
      const response = await app.fetch(await toRequest(req, res));
      const headers = {};
      response.headers.forEach((v, k) => (headers[k] = v));
      res.writeHead(response.status, headers);
      if (!response.body) return res.end();
      for await (const chunk of response.body) if (!res.write(chunk)) await new Promise((r) => res.once('drain', r));
      res.end();
    } catch (err) {
      if (res.headersSent) return res.destroy();
      // A call that is too large is not read to its end, so this connection can take no other: the client is told.
      res.writeHead(err.status ?? 500, { 'content-type': 'text/plain; charset=utf-8', ...(err.status === 413 ? { connection: 'close' } : {}) });
      res.end(err.status ? `${err.message}\n` : 'Internal error\n');
      if (!err.status) console.error(`[learn-mcp] ${err.stack ?? err}`);
    }
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => {
      server.off('error', fail);
      const { port: bound } = server.address();
      done({ server, port: bound, url: `http://${host === '0.0.0.0' ? 'localhost' : host}:${bound}/mcp`, close: () => Promise.all([app.close(), new Promise((r) => server.close(r))]) });
    });
  });
}

// Node's request as a web Request, its body read up to MAX_CALL; aborted if the client goes away.
async function toRequest(req, res) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const aborted = new AbortController();
  res.on('close', () => aborted.abort());
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_CALL) throw Object.assign(new Error(TOO_LARGE), { status: 413 });
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  return new Request(new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`), { method: req.method, headers, body, signal: aborted.signal });
}

// Run directly (node src/http.js, or server.js --http).
const direct = Boolean(process.argv[1]) && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (direct || process.argv.includes('--http')) {
  const { url } = await startHttp();
  console.error(`[learn-mcp] serving ${url}`);
}
