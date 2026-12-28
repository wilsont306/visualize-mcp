// npm run test:worker
//
// Accounts in Cloudflare's own runtime (wrangler.js): the Worker as it is deployed, with Neon's driver in it, against stand-ins
// for Neon and Google (stand-ins.js). Whose a lesson is and all that can go wrong is in test/accounts.test.js. Here it is what the
// runtime has a part in: the driver, the cookies, the sign-in's proofs, the timeouts, and the page as it is sent.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { bakedIn, claude, googleStandIn, load, neonStandIn, settingsFor, visitor } from './stand-ins.js';
import { startWorker } from './wrangler.js';

const PY = await load('python-basics');
const [ANN, BEN] = ['100000000000000000001', '100000000000000000002'];
const port = 8900 + Math.floor(Math.random() * 100);
const [neon, google] = await Promise.all([neonStandIn(), googleStandIn({ back: [`http://127.0.0.1:${port}/signin/google/back`] })]);
const worker = await startWorker('worker-stand-ins.js', { ...settingsFor(neon, google), NEON: neon.endpoint, GOOGLE_SIGN_IN: google.signIn, GOOGLE_TOKEN: google.token }, port);
const server = { fetch: (request) => fetch(request) };
const tutor = await claude(server, { site: worker.base });
after(async () => {
  await tutor.close();
  worker.close();
  await Promise.all([neon.close(), google.close()]);
});
const browser = () => visitor(server, google, { site: worker.base });
const HEARTS = { ...PY, lesson: { ...PY.lesson, blocks: [PY.lesson.blocks[0], { type: 'scene', id: 'look', title: 'Inside', picture: 'heart' }] } };

test('in the Workers runtime a lesson waits at its link, opens after a sign-in with its 3D model, and stays in the account', { timeout: 60000 }, async () => {
  const { text, data } = await tutor.taught(HEARTS);
  assert.ok(data.link.startsWith(`${worker.base}/l/`) && /^[0-9a-f]{32}$/.test(data.link.slice(-32)), data.link);
  assert.ok(text.includes(`Link: ${data.link}\n${data.toClaude}\n`));
  const path = new URL(data.link).pathname;
  const ann = browser();
  assert.match(await (await ann.ask(path)).text(), /Sign in with Google/);
  assert.deepEqual(neon.asked, [], 'the database sleeps until someone signs in');
  assert.equal((await ann.signIn(ANN, path)).headers.get('location'), path);
  const taken = await ann.ask(path, { follow: false });
  assert.deepEqual([taken.status, taken.headers.get('location'), taken.headers.get('cross-origin-opener-policy')], [303, path, 'same-origin']);
  const page = await ann.ask(path);
  const html = await page.text();
  assert.deepEqual([page.status, page.headers.get('content-type')], [200, 'text/html; charset=utf-8']);
  const { models, home, ...shown } = bakedIn(html);
  assert.deepEqual(shown, { brief: data.brief, lesson: data.lesson, media: data.media });
  assert.equal(home, '/lessons');
  assert.deepEqual(models, { heart: JSON.parse(await readFile(new URL('../src/pictures/models/heart.json', import.meta.url), 'utf8')) });
  const policy = page.headers.get('content-security-policy');
  assert.match(policy, /^sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none';/);
  for (const [, marks, code] of html.matchAll(/<script([^>]*)>([^]*?)<\/script>/g)) {
    const nonce = marks.match(/nonce="([0-9a-f]{32})"/)?.[1];
    assert.ok(policy.includes(nonce ? `'nonce-${nonce}'` : `'sha256-${createHash('sha256').update(code).digest('base64')}'`), code.slice(0, 80));
  }
  assert.doesNotMatch(policy, /unsafe-inline|'unsafe-eval'/);
  const head = await ann.ask(path, { method: 'HEAD' });
  assert.deepEqual([head.status, await head.text()], [200, '']);
  assert.match(await (await ann.ask('/lessons')).text(), new RegExp(`<a href="${path}">`));
});

test('in the Workers runtime one of two accounts gets a lesson they open at once, and deleting takes it from everyone', { timeout: 60000 }, async () => {
  const [ann, ben] = [browser(), browser()];
  await ann.signIn(ANN);
  await ben.signIn(BEN);
  const { data: { link } } = await tutor.taught(PY);
  const answers = await Promise.all([ann.ask(link), ben.ask(link)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 403]);
  const [owner, other] = answers[0].status === 200 ? [ann, ben] : [ben, ann];
  assert.equal((await other.post(`${new URL(link).pathname}/delete`)).status, 303);
  assert.equal((await owner.ask(link)).status, 200);
  assert.equal((await owner.post(`${new URL(link).pathname}/delete`)).status, 303);
  for (const student of [owner, other]) assert.equal((await student.ask(link)).status, 404);
  assert.equal((await ann.post('/account/delete')).status, 200);
  assert.deepEqual((await neon.db.query('select subject from signins')).rows, [{ subject: BEN }]);
  assert.match(await (await ben.ask('/lessons')).text(), /<h1>My lessons<\/h1>/);
  assert.equal((await ben.post('/signout', { origin: 'null' })).status, 403);
  assert.equal((await ben.post('/signout')).status, 303);
  assert.match(await (await ben.ask('/lessons')).text(), /Sign in to see your lessons/);
});

test('in the Workers runtime a session cookie that somebody made up is turned away without a look into the database', { timeout: 30000 }, async () => {
  const ann = browser();
  await ann.signIn(ANN);
  const held = ann.jar.get('__Host-session');
  neon.asked = [];
  for (const made of ['0'.repeat(64), `${'0'.repeat(64)}.${'0'.repeat(64)}`, `${'0'.repeat(64)}.${held.slice(65)}`]) {
    ann.jar.set('__Host-session', made);
    assert.match(await (await ann.ask('/lessons')).text(), /Sign in to see your lessons/);
  }
  assert.deepEqual(neon.asked, []);
  ann.jar.set('__Host-session', held);
  assert.match(await (await ann.ask('/lessons')).text(), /<h1>My lessons<\/h1>/);
});

test('in the Workers runtime a database that does not answer is given up after 12 seconds, a lesson comes all the same, and the log has no password', { timeout: 90000 }, async () => {
  const ann = browser();
  await ann.signIn(ANN);
  neon.trouble = () => new Promise(() => {});
  const { data: { link } } = await tutor.taught(PY);
  const from = performance.now();
  const down = await ann.ask(link);
  const took = (performance.now() - from) / 1000;
  assert.deepEqual([down.status, took > 11 && took < 16], [503, true], `${took} s`);
  assert.match(await down.text(), new RegExp(`<a class="btn go" href="${new URL(link).pathname}">Try again</a>`));
  neon.trouble = () => [500, `no such host: ${neon.address}`];
  assert.equal((await ann.ask(link)).status, 503);
  neon.trouble = null;
  google.trouble = () => [401, { error: 'invalid_client' }];
  assert.equal((await browser().signIn(BEN)).status, 503);
  google.trouble = null;
  assert.equal((await ann.ask(link)).status, 200);
  const log = worker.output();
  for (const line of ['The database: no answer in 12 seconds', 'The database: it can’t be reached', 'Google: it does not take GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET']) assert.ok(log.includes(`[learn-mcp] ${line}`), line);
  assert.ok(!log.includes(new URL(neon.address).password));
});
