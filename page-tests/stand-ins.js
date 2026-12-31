// Stand-ins for what the server on Cloudflare talks to: Workers KV, Neon's database and Google. Used by test/accounts.test.js and
// test/link.test.js, by page-tests/worker-accounts.js in Cloudflare's runtime, and by page-tests/host-link.js and host-account.js in
// a browser.
//
// The database is a real Postgres (PGlite) with the real tables from db/001.sql, asked in the words of Neon's HTTP address, and
// as the role that file makes: what the role may not do fails here too. Google is a server that holds a sign-in to Google's rules.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { neonConfig } from '@neondatabase/serverless';
import { pageAddresses } from '../src/learn.js';
import { buildLesson } from '../src/page.js';
import { readModels, readPictures } from '../src/pictures.js';
import { createApp } from '../worker/app.js';
import { GOOGLE } from '../worker/google.js';
import { pageHashes } from '../worker/link.js';

const ROLE = 'visualize_app';
export const CLIENT = { id: 'client-of-the-tests', secret: 'secret-of-the-tests' };
export const SITE = 'https://learn.example.com';

async function at(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((done) => (server.close(done), server.closeAllConnections())) };
}
async function listen(answer) {
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const piece of req) body += piece;
    const [status, said, headers = {}] = await answer(req, body).catch((err) => [500, `the stand-in failed: ${err.stack}`]);
    res.writeHead(status, { 'content-type': 'application/json', ...headers }).end(typeof said === 'string' ? said : JSON.stringify(said));
  });
  return at(server);
}

/**
 * Neon. db is the database itself, for a test to look into as its owner. asked has each request, as the texts of its questions, and
 * gave counts the letters of the answers.
 * trouble(body), when set, may answer in its place: [status, body], or undefined to let the request through, or a promise that
 * never settles for no answer at all. The server only ever asks in transactions, so it takes nothing else.
 */
export async function neonStandIn() {
  const db = await PGlite.create();
  await db.exec(await readFile(new URL('../db/001.sql', import.meta.url), 'utf8'));
  const { rows: [{ password }] } = await db.query('select new_app_password() as password');
  const plain = new Proxy({}, { get: () => (value) => value, has: () => true });
  const it = { db, asked: [], gave: 0, trouble: null };
  const server = await listen(async (req, body) => {
    const address = new URL(req.headers['neon-connection-string'].replace(/^postgresql/, 'http'));
    const { queries } = JSON.parse(body);
    it.asked.push(queries.map(({ query }) => query));
    const instead = await it.trouble?.(queries);
    if (instead) return instead;
    if (address.username !== ROLE || address.password !== password) return [400, { message: `password authentication failed for user '${address.username}'`, code: '28P01', severity: 'ERROR' }];
    try {
      const results = await db.transaction(async (tx) => {
        await tx.exec(`set local role ${ROLE}`);
        const all = [];
        for (const { query, params } of queries) {
          const { rows, fields, affectedRows } = await tx.query(query, params, { rowMode: 'array', parsers: plain, serializers: plain });
          all.push({ command: query.trim().split(/\s/)[0].toUpperCase(), rowCount: affectedRows || rows.length, rowAsArray: true, fields, rows });
        }
        return all;
      });
      const said = JSON.stringify({ results });
      it.gave += said.length;
      return [200, said];
    } catch ({ message, code, detail, constraint }) {
      return [400, { message, code, detail, constraint, severity: 'ERROR' }];
    }
  });
  return Object.assign(it, {
    endpoint: `${server.url}/sql`,
    address: `postgresql://${ROLE}:${password}@database.example.test/lessons?sslmode=require`,
    close: async () => (await server.close(), db.close()),
  });
}

const sha256 = (text) => createHash('sha256').update(text).digest('base64url');
/**
 * Google. person is the number of whoever is signed in there: the next sign-in is theirs, or nobody's where it is null and they
 * turn it down. claims(said) may change what the token says, trouble() may answer in place of the token's address, and asked has
 * what the server and the browsers sent.
 */
export async function googleStandIn({ back = [`${SITE}/signin/google/back`] } = {}) {
  const codes = new Map();
  const it = { person: '100000000000000000001', back, claims: (said) => said, trouble: null, asked: [] };
  const server = await listen(async (req, body) => {
    const url = new URL(req.url, 'http://google.test');
    if (url.pathname === '/auth') {
      const given = Object.fromEntries(url.searchParams);
      it.asked.push(given);
      const wrong = given.client_id !== CLIENT.id ? 'invalid_client' : !it.back.includes(given.redirect_uri) ? 'redirect_uri_mismatch' : given.response_type !== 'code' || given.scope !== 'openid' || given.code_challenge_method !== 'S256' ? 'invalid_request' : '';
      if (wrong) return [400, wrong, { 'content-type': 'text/plain' }];
      const code = randomUUID();
      codes.set(code, { ...given, person: it.person });
      const answer = new URLSearchParams({ state: given.state, ...(it.person ? { code } : { error: 'access_denied' }) });
      return [302, '', { location: `${given.redirect_uri}?${answer}` }];
    }
    const given = Object.fromEntries(new URLSearchParams(body));
    it.asked.push(given);
    const instead = await it.trouble?.();
    if (instead) return instead;
    if (given.client_id !== CLIENT.id || given.client_secret !== CLIENT.secret) return [401, { error: 'invalid_client', error_description: 'Unauthorized' }];
    const asked = codes.get(given.code);
    codes.delete(given.code);
    if (!asked || asked.redirect_uri !== given.redirect_uri || asked.code_challenge !== sha256(given.code_verifier)) return [400, { error: 'invalid_grant', error_description: 'Bad Request' }];
    const now = Math.floor(Date.now() / 1000);
    const said = it.claims({ iss: 'https://accounts.google.com', azp: CLIENT.id, aud: CLIENT.id, sub: asked.person, nonce: asked.nonce, iat: now, exp: now + 3600 });
    const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    return [200, { access_token: 'an-access-token', expires_in: 3599, scope: 'openid', token_type: 'Bearer', id_token: `${part({ alg: 'RS256', typ: 'JWT' })}.${part(said)}.signature` }];
  });
  return Object.assign(it, { signIn: `${server.url}/auth`, token: `${server.url}/token`, close: server.close });
}

/** Workers KV. late: what was dropped can still be found, as in another part of the world for a while. */
export function kvStandIn({ now = Date.now } = {}) {
  const kept = new Map();
  const live = (key) => (kept.has(key) && kept.get(key).ends > now() ? kept.get(key) : null);
  const read = (value, type) => (value === null || type !== 'json' ? value : JSON.parse(value));
  const it = {
    kept,
    late: false,
    async put(key, value, { expirationTtl = Infinity, metadata = null } = {}) {
      kept.set(key, { value, metadata, expirationTtl, ends: now() + expirationTtl * 1000 });
    },
    get: async (key, type) => read(live(key)?.value ?? null, type),
    getWithMetadata: async (key, type) => ({ value: read(live(key)?.value ?? null, type), metadata: live(key)?.metadata ?? null }),
    delete: async (key) => void (it.late || kept.delete(key)),
  };
  return it;
}

const PAGE = await buildLesson();
const [PICTURES, MODELS] = [await readPictures(), await readModels()];
/** What scripts/build-worker.js writes for the Worker. */
export const BUILT = { LESSON_PAGE: PAGE, ADDRESSES: await pageAddresses(PAGE), HASHES: await pageHashes(PAGE), PICTURES, MODEL_IDS: Object.keys(MODELS) };
/** The files beside the Worker's code. */
export const ASSETS = {
  fetch: async (address) => {
    const id = new URL(address).pathname.match(/^\/models\/([\w-]+)\.json$/)?.[1];
    return Object.hasOwn(MODELS, id) ? new Response(await MODELS[id]()) : new Response('', { status: 404 });
  },
};

/** Points the driver and the sign-in at the stand-ins, and gives the settings that go with them. */
export function settingsFor(neon, google) {
  neonConfig.fetchEndpoint = neon.endpoint;
  Object.assign(GOOGLE, { signIn: google.signIn, token: google.token });
  return { DATABASE_URL: neon.address, GOOGLE_CLIENT_ID: CLIENT.id, GOOGLE_CLIENT_SECRET: CLIENT.secret };
}

/** The Worker's server in Node, with these settings: { fetch, kv, logged }. */
export function served(settings, { kv = kvStandIn(), assets = ASSETS, built = BUILT } = {}) {
  const logged = [];
  const later = [];
  const app = createApp({ LEARN_KV: kv, ASSETS: assets, ...settings }, built, (line) => logged.push(line));
  return {
    kv,
    logged,
    async fetch(request) {
      const answer = await app(request, (work) => later.push(work));
      await Promise.all(later.splice(0));
      return answer;
    },
  };
}

/**
 * A browser as far as signing in needs one: it keeps the cookies it is given, by the rules their settings make, and says where a
 * form came from. Every answer it gets from a page of an account is held to what all of them promise. Where a lesson's address says
 * to come again, it does, unless follow is false.
 */
export function visitor(server, google, { site = SITE, headers: own = {} } = {}) {
  const jar = new Map();
  async function ask(address, { method = 'GET', headers = {}, follow = true } = {}) {
    const cookies = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    const answer = await server.fetch(new Request(new URL(address, site), { method, redirect: 'manual', headers: { ...own, ...(cookies ? { cookie: cookies } : {}), ...(method === 'POST' ? { origin: site } : {}), ...headers } }));
    for (const set of answer.headers.getSetCookie()) {
      const [, name, value, seconds] = set.match(/^(__Host-[a-z]+)=([\w./]*); Path=\/; Max-Age=(\d+); HttpOnly; Secure; SameSite=Lax$/) ?? assert.fail(`a cookie with other settings: ${set}`);
      if (seconds === '0') jar.delete(name);
      else jar.set(name, value);
    }
    const { headers: said } = answer;
    assert.equal(said.get('access-control-allow-origin'), null, `${address} lets another site read it`);
    assert.equal(said.get('cache-control'), 'no-store', `${address} may be kept`);
    if (answer.status < 300 && method !== 'HEAD') assert.match(said.get('content-security-policy'), /(^|; )frame-ancestors 'none'(;|$)/, `${address} may be held in a frame`);
    if (method !== 'HEAD' && !said.get('content-security-policy')?.startsWith('sandbox ')) assert.equal(said.get('cross-origin-opener-policy'), 'same-origin', `${address} stays in the hands of the page that opened it`);
    // A lesson that was taken just now, at the same address once more.
    const [from, to] = [new URL(address, site).pathname, said.get('location')];
    return answer.status === 303 && [from, to].every((one) => one.startsWith('/l/')) && follow ? ask(to, { headers }) : answer;
  }
  const post = (address, headers) => ask(address, { method: 'POST', headers });
  // Off to Google and back, as this person. Gives the answer to the way back.
  async function signIn(person, to = '/lessons', more = '') {
    const off = await ask(`/signin/google?to=${encodeURIComponent(to)}${more}`);
    assert.equal(off.status, 302);
    google.person = person;
    const back = await fetch(off.headers.get('location'), { redirect: 'manual' });
    assert.equal(back.status, 302, await back.text());
    return ask(back.headers.get('location'));
  }
  return { jar, ask, post, signIn };
}

/** Claude, with this server's tools. */
export async function claude(server, { site = SITE } = {}) {
  const client = new Client({ name: 'learn-accounts-test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', site), { fetch: (address, init) => server.fetch(new Request(address, init)) }));
  const call = async (name, given) => {
    const answer = await client.callTool({ name, arguments: given });
    assert.notEqual(answer.isError, true, answer.content[0].text);
    return { text: answer.content[0].text, data: answer.structuredContent };
  };
  // A lesson from research, both as in docs/examples.
  const taught = async ({ research: brief, lesson }) => {
    const { data: { research } } = await call('save_research', brief);
    return { research, ...(await call('teach', { research, lesson })) };
  };
  return { client, call, taught, close: () => client.close() };
}
export const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
/** What a lesson's page opens, as its script says it. */
export const bakedIn = (page) => JSON.parse(page.match(/window\.__PARAMS__ = (\{.*\});<\/script>/)[1]);

/** The server at an address of its own on this computer, for a real browser: { url, close }. */
export async function listening(fetch) {
  const server = createServer(async (req, res) => {
    const pieces = [];
    for await (const piece of req) pieces.push(piece);
    const answer = await fetch(new Request(new URL(req.url, `http://${req.headers.host}`), { method: req.method, headers: Object.entries(req.headers), ...(pieces.length ? { body: Buffer.concat(pieces) } : {}) }));
    res.writeHead(answer.status, [...answer.headers].flat());
    res.end(Buffer.from(await answer.arrayBuffer()));
  });
  return at(server);
}

/**
 * All of it for a real browser: the server with accounts at an address of its own, the services behind it, and Claude (tutor).
 * through(request, serve) may stand between the browser and the server.
 */
export async function hostedSite({ through = (request, serve) => serve(request) } = {}) {
  const [neon, google] = await Promise.all([neonStandIn(), googleStandIn()]);
  const server = served(settingsFor(neon, google));
  const { url, close } = await listening((request) => through(request, server.fetch));
  google.back = [`${url}/signin/google/back`];
  const tutor = await claude(server, { site: url });
  return { url, neon, google, server, tutor, close: async () => (await tutor.close(), await close(), await Promise.all([neon.close(), google.close()])) };
}
