// A student's account on the hosted server: signing in, whose lesson it is, My lessons, deleting, and what happens when the database
// or Google fails. The server is the Worker's own (worker/app.js), run in Node. The database is a real Postgres with the real
// tables, and Google a stand-in that holds a sign-in to its rules (page-tests/stand-ins.js).
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { appKeeper } from '../worker/app.js';
import { bakedIn, BUILT, claude, CLIENT, googleStandIn, kvStandIn, load, neonStandIn, served, settingsFor, SITE, visitor } from '../page-tests/stand-ins.js';

const [QUICK, LEAF, TEST] = [await load('quicksort'), await load('photosynthesis-notes'), await load('photosynthesis-test')];
const [ANN, BEN] = ['100000000000000000001', '100000000000000000002'];
const DAY = 24 * 60 * 60;

const [neon, google] = await Promise.all([neonStandIn(), googleStandIn()]);
const settings = settingsFor(neon, google);
let server, tutor;
after(() => Promise.all([neon.close(), google.close()]));
beforeEach(async () => {
  await tutor?.close();
  await neon.db.exec('truncate accounts, taken cascade');
  Object.assign(neon, { asked: [], trouble: null });
  Object.assign(google, { asked: [], trouble: null, claims: (said) => said });
  server = served(settings);
  tutor = await claude(server);
});
after(() => tutor?.close());

const browser = (more) => visitor(server, google, more);
const signedIn = async (person, more) => {
  const student = browser(more);
  assert.equal((await student.signIn(person)).status, 303);
  return student;
};
const newLesson = async (example = QUICK) => (await tutor.taught(example)).data;
const pathOf = (link) => new URL(link).pathname;
const rows = async (table) => (await neon.db.query(`select * from ${table}`)).rows;
const count = async (...tables) => Promise.all(tables.map(async (table) => (await rows(table)).length));
const titleOf = (page) => page.match(/<h1>(.*?)<\/h1>/)[1];
const said = async (answer) => ({ status: answer.status, title: titleOf(await answer.text()) });
const linksIn = (page) => [...page.matchAll(/<a href="(\/l\/[0-9a-f]{32})">([^<]*)<\/a>/g)].map(([, to, title]) => ({ to, title }));

// ---- The way of a lesson --------------------------------------------------------------------------------------------

test('a lesson’s link asks for a sign-in, opens the lesson after it, and the lesson is in My lessons from then on', async () => {
  const { link, brief, lesson, media } = await newLesson();
  const path = pathOf(link);
  assert.deepEqual(neon.asked, [], 'no call from Claude touches the database');
  const ann = browser();
  const closed = await (await ann.ask(link)).text();
  assert.equal(titleOf(closed), 'Sign in to open this lesson');
  assert.match(closed, new RegExp(`<a class="btn go" href="/signin/google\\?to=${encodeURIComponent(path)}">Sign in with Google</a>`));
  assert.ok(closed.includes(`<a href="/privacy?to=${encodeURIComponent(path)}">What we keep</a>`));
  assert.ok(!closed.includes(lesson.topic), 'nothing of the lesson before that');
  assert.deepEqual(neon.asked, [], 'and who only passes by does not wake the database');

  const back = await ann.signIn(ANN, path);
  assert.deepEqual([back.status, back.headers.get('location')], [303, path]);
  // One request takes it, and the browser asks for it once more. Two that do half of the work each stay inside the time that
  // Cloudflare's free plan gives to one.
  const taken = await ann.ask(path, { follow: false });
  assert.deepEqual([taken.status, taken.headers.get('location'), await taken.text()], [303, path, '']);
  const page = await ann.ask(path);
  assert.equal(page.status, 200);
  assert.deepEqual(bakedIn(await page.text()), { brief, lesson, media, home: '/lessons' });
  assert.deepEqual([...server.kv.kept.keys()].filter((key) => key.startsWith('lesson:')), [], 'it waits nowhere any longer');
  const [kept] = await rows('lessons');
  assert.deepEqual([kept.title, kept.kind, JSON.parse(kept.body)], [lesson.topic, 'lesson', { brief, lesson, media }]);

  // The second time it comes from the account, with one look into the database.
  neon.asked = [];
  assert.deepEqual(bakedIn(await (await ann.ask(path)).text()), { brief, lesson, media, home: '/lessons' });
  assert.equal(neon.asked.length, 1);
  assert.deepEqual(linksIn(await (await ann.ask('/lessons')).text()), [{ to: path, title: lesson.topic }]);
});

test('My lessons has each lesson, practice set and test with its day, newest first', async () => {
  const ann = await signedIn(ANN);
  assert.match(await (await ann.ask('/lessons')).text(), /There is nothing here yet/);
  const { data: { research } } = await tutor.call('save_research', LEAF.research);
  const made = [
    await tutor.call('teach', { research, lesson: LEAF.lesson }),
    await tutor.call('practice', { research, title: 'Leaves again', problems: [{ kind: 'number', q: 'How many are 2 leaves and 3 more?', answer: 5, solution: ['2 + 3 = 5'] }], sources: [1] }),
    await tutor.call('exam', { research, ...TEST }),
  ].map(({ data }) => data);
  for (const { link } of made) assert.equal((await ann.ask(link)).status, 200);
  for (const [i, { link }] of made.entries()) await neon.db.query('update lessons set made = $1 where id = $2', [`2026-12-0${i + 1}T03:00:00Z`, link.slice(-32)]);
  const page = await (await ann.ask('/lessons')).text();
  assert.deepEqual(linksIn(page), made.map(({ link, lesson }) => ({ to: pathOf(link), title: lesson.topic })).reverse());
  assert.deepEqual([...page.matchAll(/<span>(.*?)<\/span>/g)].map(([, line]) => line), ['Test, December 3, 2026', 'Practice, December 2, 2026', 'Lesson, December 1, 2026']);
  // The day is the one where the student is, as Cloudflare tells it.
  const there = await server.fetch(Object.assign(new Request(`${SITE}/lessons`, { headers: { cookie: `__Host-session=${ann.jar.get('__Host-session')}` } }), { cf: { timezone: 'America/New_York' } }));
  assert.match(await there.text(), /<span>Test, December 2, 2026<\/span>/);
});

test('another account can’t open a lesson or delete it, and is told whose it is not', async () => {
  const { link, lesson } = await newLesson();
  const [ann, ben] = [await signedIn(ANN), await signedIn(BEN)];
  assert.equal((await ann.ask(link)).status, 200);
  const closed = await ben.ask(link);
  assert.equal(closed.status, 403);
  const page = await closed.text();
  assert.equal(titleOf(page), 'This lesson belongs to another account');
  assert.ok(page.includes(`href="/signin/google?to=${encodeURIComponent(pathOf(link))}">Sign in with another account</a>`));
  assert.ok(!page.includes(lesson.topic));
  assert.equal((await ben.post(`${pathOf(link)}/delete`)).status, 303);
  assert.deepEqual(linksIn(await (await ben.ask('/lessons')).text()), []);
  assert.equal((await ann.ask(link)).status, 200, 'still there');

  // Who has both accounts signs in with the other one.
  assert.equal((await ben.signIn(ANN, pathOf(link))).headers.get('location'), pathOf(link));
  assert.equal((await ben.ask(link)).status, 200);
});

test('of accounts that open a new lesson at the same moment one has it, and the others are told so', async () => {
  const students = [];
  for (const person of [ANN, BEN, '3', '4', '5']) students.push(await signedIn(person));
  // All find it waiting before the first takes it.
  const { kv } = server;
  const { link } = await newLesson();
  let here = 0;
  let open;
  const together = new Promise((done) => (open = done));
  const find = kv.getWithMetadata;
  kv.getWithMetadata = async (...asked) => {
    const found = await find(...asked);
    if (++here === students.length) open();
    await together;
    return found;
  };
  const answers = await Promise.all(students.map((student) => student.ask(link)));
  assert.equal(here, students.length);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 403, 403, 403, 403]);
  const again = await Promise.all(students.map((student) => student.ask(link)));
  assert.deepEqual(again.map(({ status }) => status), answers.map(({ status }) => status));
  assert.deepEqual(await count('lessons', 'taken'), [1, 1]);
});

test('one student who opens a new lesson in two tabs at once gets it in both', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  assert.deepEqual((await Promise.all([ann.ask(link), ann.ask(link)])).map(({ status }) => status), [200, 200]);
  assert.deepEqual(await count('lessons'), [1]);
});

test('who presses the link of a new lesson twice, a moment apart, gets it both times, and someone else in that moment is told whose it is', async () => {
  const [ann, ben] = [await signedIn(ANN), await signedIn(BEN)];
  const { kv } = server;
  const { getWithMetadata } = kv;
  for (const [second, status] of [[ann, 200], [ben, 403]]) {
    const { link } = await newLesson();
    // The second one has seen that the lesson is nobody's. Before it looks where the lesson waits, Ann has taken it.
    let first;
    kv.getWithMetadata = async (...asked) => {
      kv.getWithMetadata = getWithMetadata;
      first = await ann.ask(link);
      return getWithMetadata(...asked);
    };
    assert.equal((await second.ask(link)).status, status);
    assert.equal(first.status, 200);
  }
});

test('a copy that Workers KV did not drop goes with the lesson or the account, and nobody can drop one that waits for someone else', async () => {
  const { kv } = server;
  const waits = ({ link }) => kv.kept.has(`lesson:${link.slice(-32)}`);
  const [ann, ben] = [await signedIn(ANN), await signedIn(BEN)];
  const [one, two, old, new_] = [await newLesson(), await newLesson(), await newLesson(), await newLesson()];
  const drop = kv.delete;
  kv.delete = async () => { throw new Error('KV DELETE failed: 429 Too Many Requests'); };
  for (const { link } of [one, two, old]) assert.equal((await ann.ask(link)).status, 200);
  assert.deepEqual(server.logged, Array(3).fill('A lesson that was taken still waits in KV: KV DELETE failed: 429 Too Many Requests'));
  const dropped = [];
  kv.delete = (key) => (dropped.push(key), drop(key));
  assert.deepEqual([one, two, old].map(waits), [true, true, true]);

  for (const { link } of [one, new_]) await ben.post(`${pathOf(link)}/delete`);
  assert.deepEqual([[one, new_].map(waits), dropped], [[true, true], []]);
  await ann.post(`${pathOf(one.link)}/delete`);
  assert.deepEqual([one, two].map(waits), [false, true]);
  // One that was taken more than a day ago waits nowhere any longer, and is not asked for.
  await neon.db.query(`update lessons set made = now() - interval '25 hours' where id = $1`, [old.link.slice(-32)]);
  dropped.length = 0;
  await ann.post('/account/delete');
  assert.deepEqual(dropped, [`lesson:${two.link.slice(-32)}`]);
  assert.equal(waits(new_), true);
});

test('a lesson its owner has deleted comes back for nobody, also while Workers KV still finds it', async () => {
  server.kv.late = true;
  const { link } = await newLesson();
  const [ann, ben] = [await signedIn(ANN), await signedIn(BEN)];
  assert.equal((await ann.ask(link)).status, 200);
  const gone = await ann.post(`${pathOf(link)}/delete`);
  assert.deepEqual([gone.status, gone.headers.get('location')], [303, '/lessons']);
  assert.ok(server.kv.kept.has(`lesson:${link.slice(-32)}`), 'KV has it still');
  for (const student of [ben, ann]) assert.deepEqual(await said(await student.ask(link)), { status: 404, title: 'There is no lesson here' });
  assert.deepEqual(await count('lessons'), [0]);

  // The same where the whole account went.
  const second = await newLesson();
  assert.equal((await ann.ask(second.link)).status, 200);
  assert.equal((await ann.post('/account/delete')).status, 200);
  assert.equal((await ben.ask(second.link)).status, 404);

  // What is kept for that is the lesson's id and when, for as long as KV can have it.
  assert.deepEqual(Object.keys((await rows('taken'))[0]).sort(), ['at', 'id']);
  await neon.db.query(`update taken set at = now() - interval '49 hours' where id = $1`, [link.slice(-32)]);
  await signedIn(BEN);
  assert.deepEqual((await rows('taken')).map(({ id }) => id), [second.link.slice(-32)]);
});

test('a lesson nobody opened is over after a day, and HEAD doesn’t take one', async () => {
  let clock = Date.now();
  server = served(settings, { kv: kvStandIn({ now: () => clock }) });
  await tutor.close();
  tutor = await claude(server);
  const ann = await signedIn(ANN);
  const [first, second] = [await newLesson(), await newLesson()];
  assert.equal(server.kv.kept.get(`lesson:${first.link.slice(-32)}`).expirationTtl, DAY);
  clock += (DAY - 1) * 1000;
  const head = await ann.ask(first.link, { method: 'HEAD' });
  assert.deepEqual([head.status, await head.text()], [200, '']);
  assert.deepEqual(await count('lessons', 'taken'), [0, 0]);
  assert.equal((await ann.ask(first.link)).status, 200);
  clock += 2000;
  assert.deepEqual(await said(await ann.ask(second.link)), { status: 404, title: 'There is no lesson here' });
  assert.equal((await ann.ask(first.link)).status, 200, 'the one that was opened stays');
});

test('HEAD of a lesson doesn’t bring its text out of the database', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  await ann.ask(link);
  const [{ body }] = await rows('lessons');
  const gave = async (method) => {
    neon.gave = 0;
    assert.equal((await ann.ask(link, { method })).status, 200);
    return neon.gave;
  };
  assert.ok((await gave('GET')) > body.length);
  assert.ok((await gave('HEAD')) < 1000);
});

test('an account holds 200 lessons: the next one waits, and opens once there is room', async () => {
  const ann = await signedIn(ANN);
  const [{ id: account }] = await rows('accounts');
  await neon.db.query(`insert into lessons (id, account, title, kind, body) select lpad(to_hex(n), 32, '0'), $1, 'Lesson ' || n, 'lesson', '{}' from generate_series(1, 200) n`, [account]);
  const { link } = await newLesson();
  const full = await ann.ask(link);
  assert.equal(full.status, 409);
  const page = await full.text();
  assert.equal(titleOf(page), 'Your lessons are full');
  assert.match(page, /You have 200 lessons, and that is the most an account can hold\. Delete one you don’t need, then open this link again\./);
  assert.ok(server.kv.kept.has(`lesson:${link.slice(-32)}`));
  await ann.post(`/l/${'1'.padStart(32, '0')}/delete`);
  neon.asked = [];
  assert.equal((await ann.ask(link)).status, 200);
  assert.deepEqual(await count('lessons'), [200]);
  // The database of these tests answers one after the other. A real one has many at it at once, and there an account's lessons are
  // only counted right when each waits for the one before.
  const taking = neon.asked.find((questions) => questions.some((one) => /insert into lessons/.test(one)));
  assert.match(taking[0], /^select pg_advisory_xact_lock\(/);
});

// ---- Signing in -----------------------------------------------------------------------------------------------------

test('Google is asked for a number and nothing else, each time with a new state, nonce and proof', async () => {
  const ann = await signedIn(ANN);
  await ann.signIn(ANN);
  const [first, traded, second] = google.asked;
  assert.deepEqual(Object.keys(first).sort(), ['client_id', 'code_challenge', 'code_challenge_method', 'nonce', 'prompt', 'redirect_uri', 'response_type', 'scope', 'state']);
  assert.deepEqual([first.scope, first.response_type, first.code_challenge_method, first.redirect_uri], ['openid', 'code', 'S256', `${SITE}/signin/google/back`]);
  for (const name of ['state', 'nonce', 'code_challenge']) {
    assert.ok(first[name].length >= 43, name);
    assert.notEqual(first[name], second[name], name);
  }
  assert.equal(createHash('sha256').update(traded.code_verifier).digest('base64url'), first.code_challenge);
  assert.ok(!Object.values(first).includes(CLIENT.secret));
  // All that is kept of a person, in every table.
  assert.deepEqual((await rows('signins')).map(({ provider, subject }) => [provider, subject]), [['google', ANN]]);
  assert.deepEqual(Object.keys((await rows('accounts'))[0]).sort(), ['id', 'made']);
  assert.deepEqual(await count('accounts', 'signins', 'sessions'), [1, 1, 1], 'signing in again makes no second account, and the session before it ends');
});

test('two first sign-ins at once make one account', async () => {
  const [one, two] = [browser(), browser()];
  await Promise.all([one, two].map((tab) => tab.signIn(ANN)));
  assert.deepEqual(await count('accounts', 'signins', 'sessions'), [1, 1, 2]);
});

test('a way back that this browser did not start, or no longer waits for, signs nobody in', async () => {
  const ann = browser();
  const off = await ann.ask('/signin/google?to=/lessons');
  google.person = ANN;
  const back = (await fetch(off.headers.get('location'), { redirect: 'manual' })).headers.get('location');
  const { searchParams } = new URL(back);
  const [code, state] = [searchParams.get('code'), searchParams.get('state')];
  const refused = async (student, address) => {
    const answer = await student.ask(address);
    const page = await answer.text();
    assert.deepEqual([answer.status, titleOf(page)], [400, 'You are not signed in'], address);
    assert.match(page, /<a class="btn go" href="\/signin\/google\?to=/);
    assert.equal(student.jar.has('__Host-session'), false);
    return page;
  };
  const asked = google.asked.length;
  // Someone else's way back, sent to a student as a link: they would be in another's account.
  await refused(browser(), back);
  // A state that is made up, empty or missing.
  for (const forged of [`code=${code}&state=${'0'.repeat(64)}`, `code=${code}&state=`, `code=${code}`]) await refused(ann, `/signin/google/back?${forged}`);
  // The one before, after a newer start.
  await ann.ask('/signin/google?to=/lessons');
  await refused(ann, `/signin/google/back?code=${code}&state=${state}`);
  assert.equal(google.asked.length, asked, 'none of it goes to Google');
  assert.deepEqual(await count('accounts', 'sessions'), [0, 0]);
});

test('of two tabs that both went off to sign in, the one that started last gets through', async () => {
  const [one, two] = [pathOf((await newLesson()).link), pathOf((await newLesson()).link)];
  const ann = browser();
  google.person = ANN;
  const backs = [];
  for (const to of [one, two]) {
    const off = await ann.ask(`/signin/google?to=${encodeURIComponent(to)}`);
    backs.push((await fetch(off.headers.get('location'), { redirect: 'manual' })).headers.get('location'));
  }
  assert.deepEqual(await said(await ann.ask(backs[0])), { status: 400, title: 'You are not signed in' });
  const back = await ann.ask(backs[1]);
  assert.deepEqual([back.status, back.headers.get('location')], [303, two]);
  assert.equal(ann.jar.has('__Host-signin'), false);
  assert.equal((await ann.ask(one)).status, 200, 'and the first one needs no second sign-in');
});

test('Google asks which account it is to be, each time, also after someone signed out', async () => {
  const ann = await signedIn(ANN);
  await ann.post('/signout');
  await ann.signIn(BEN);
  assert.deepEqual(google.asked.filter(({ client_secret }) => !client_secret).map(({ prompt }) => prompt), ['select_account', 'select_account']);
});

test('the page to sign in on promises what is true of any link, also of one that is over, and says for whom accounts are', async () => {
  const ann = await signedIn(ANN);
  const [mine, over] = [(await newLesson()).link, `/l/${'0'.repeat(32)}`];
  await ann.ask(mine);
  const pages = await Promise.all([mine, over].map(async (link) => (await (await browser().ask(link)).text()).replaceAll(new URL(link, SITE).pathname.slice(3), '').replace(/nonce[-="0-9a-f]+/g, '')));
  assert.equal(pages[0], pages[1], 'it says nothing of whether there is such a lesson');
  for (const words of ['If you are the first to open it, it is yours to keep, and no other student can open it.', 'You need to be 13 or older.', 'Google may show the address of this website in place of its name.']) assert.ok(pages[0].includes(words), words);
  assert.doesNotMatch(pages[0] + (await (await browser().ask('/lessons')).text()), /Nobody else/);
});

test('who turns the sign-in down at Google is told so and can start again, to the same lesson', async () => {
  const { link } = await newLesson();
  const ann = browser();
  const answer = await ann.signIn(null, pathOf(link));
  assert.equal(answer.status, 400);
  const page = await answer.text();
  assert.match(page, /Google didn’t sign you in\./);
  assert.ok(page.includes(`href="/signin/google?to=${encodeURIComponent(pathOf(link))}"`));
});

test('a token that is for another server or another sign-in, over, or not Google’s signs nobody in', async () => {
  const wrong = {
    'whom it is for': { aud: 'another-client' },
    'its nonce': { nonce: '0'.repeat(64) },
    'its time': { exp: Math.floor(Date.now() / 1000) - 1 },
    'who made it': { iss: 'https://accounts.example.com' },
    'the account': { sub: '' },
  };
  const more = [{ aud: [CLIENT.id, 'another-client'] }, { aud: undefined }, { nonce: undefined }, { exp: undefined }, { exp: 'later' }, { iss: undefined }, { sub: undefined }, { sub: 7 }];
  for (const [why, change] of [...Object.entries(wrong), ...more.map((one) => ['', one])]) {
    server.logged.length = 0;
    google.claims = (all) => ({ ...all, ...change });
    const student = browser();
    const answer = await student.signIn(ANN);
    assert.deepEqual([answer.status, student.jar.has('__Host-session')], [503, false], JSON.stringify(change));
    assert.match(await answer.text(), /<a class="btn go" href="\/signin\/google\?to=%2Flessons">Try again<\/a>/);
    assert.ok(server.logged.length === 1 && server.logged[0].startsWith(`Google: the token is not one to go by, for ${why}`), server.logged[0]);
  }
  google.claims = (all) => all;
  google.trouble = () => [200, { id_token: 'no.token' }];
  assert.equal((await browser().signIn(ANN)).status, 503);
  assert.deepEqual(await count('accounts', 'signins', 'sessions'), [0, 0, 0]);
  google.trouble = null;
  google.claims = (all) => ({ ...all, iss: 'accounts.google.com' });
  assert.equal((await browser().signIn(ANN)).status, 303, 'Google writes its name in two ways');
});

test('a sign-in leads back to a lesson or to My lessons, and to no other address', async () => {
  const id = 'a'.repeat(32);
  for (const to of ['https://evil.example/', '//evil.example', '/\\evil.example', `/l/${id}@evil.example`, `/l/${id}/delete`, `/l/${id}.`, '/signout', '/account/delete', `/l/${id}\r\nset-cookie: a=b`, `https://evil.example/l/${id}`, 'javascript:alert(1)', '']) {
    const back = await browser().signIn(ANN, to);
    assert.deepEqual([back.status, back.headers.get('location')], [303, '/lessons'], to);
  }
  assert.equal((await browser().signIn(ANN, `/l/${id}`)).headers.get('location'), `/l/${id}`);
  // Nor does what the browser keeps in the meantime.
  const ann = browser();
  const off = await ann.ask('/signin/google');
  const back = (await fetch(off.headers.get('location'), { redirect: 'manual' })).headers.get('location');
  ann.jar.set('__Host-signin', ann.jar.get('__Host-signin').replace('/lessons', '//evil/example'));
  assert.equal((await ann.ask(back)).headers.get('location'), '/lessons');
  assert.equal((await ann.ask('/signin/facebook')).status, 404);
  assert.equal((await ann.ask('/signin/constructor')).status, 404);
});

test('inside another app’s own browser the page says to open it in Safari or Chrome, and nowhere else', async () => {
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const says = async (agent) => /open this page in Safari or Chrome/.test(await (await browser({ headers: { 'user-agent': agent } }).ask(`/l/${'a'.repeat(32)}`)).text());
  for (const agent of [`${phone} Mobile/15E148`, `${phone} Mobile/15E148 Instagram 390.0`, 'Mozilla/5.0 (Linux; Android 16; Pixel 10; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36']) assert.equal(await says(agent), true, agent);
  for (const agent of [`${phone} Version/19.0 Mobile/15E148 Safari/604.1`, 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15']) assert.equal(await says(agent), false, agent);
});

// ---- Sessions -------------------------------------------------------------------------------------------------------

test('a session is a random number the database knows by its hash, and it ends after 90 days', async () => {
  const ann = await signedIn(ANN);
  const token = ann.jar.get('__Host-session');
  assert.match(token, /^[0-9a-f]{64}\.[0-9a-f]{64}$/);
  const [session] = await rows('sessions');
  assert.equal(session.token, createHash('sha256').update(token.slice(0, 64)).digest('hex'));
  assert.ok(Math.abs(session.ends - Date.now() - 90 * DAY * 1000) < 60_000);
  const { link } = await newLesson();
  assert.equal((await ann.ask(link)).status, 200);

  await neon.db.exec("update sessions set ends = now() - interval '1 second'");
  for (const address of [link, '/lessons']) {
    ann.jar.set('__Host-session', token);
    const page = await (await ann.ask(address)).text();
    assert.match(titleOf(page), /^Sign in to (open this lesson|see your lessons)$/);
    assert.equal(ann.jar.has('__Host-session'), false, 'the browser forgets it too');
  }
  ann.jar.set('__Host-session', token);
  await ann.post(`${pathOf(link)}/delete`);
  ann.jar.set('__Host-session', token);
  assert.match(titleOf(await (await ann.post('/account/delete')).text()), /^Sign in/);
  assert.deepEqual(await count('accounts', 'lessons'), [1, 1], 'and nothing goes by it');
  await signedIn(BEN);
  assert.deepEqual(await count('sessions'), [1], 'what is over goes when someone signs in');
});

test('signing out ends this browser’s session in the database, and only this one', async () => {
  const [phone, desk] = [await signedIn(ANN), await signedIn(ANN)];
  const token = phone.jar.get('__Host-session');
  const out = await phone.post('/signout');
  assert.deepEqual([out.status, out.headers.get('location'), phone.jar.size], [303, '/lessons', 0]);
  phone.jar.set('__Host-session', token);
  assert.match(titleOf(await (await phone.ask('/lessons')).text()), /^Sign in/);
  assert.equal(titleOf(await (await desk.ask('/lessons')).text()), 'My lessons');
});

test('a cookie that is no session of ours opens nothing, and costs no look into the database', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  // Not one that has the form of ours either, nor one with the hash that the database has, or with another number under a true seal:
  // only this server can make the seal that goes with a number.
  const [number, seal] = ann.jar.get('__Host-session').split('.');
  const hash = (await rows('sessions'))[0].token;
  const sealWith = (secret, one) => createHmac('sha256', secret).update(`session ${one}`).digest('hex');
  assert.equal(sealWith(CLIENT.secret, number), seal);
  const made = [...[number, '0'.repeat(64), hash].flatMap((one) => [one, `${one}.`, `${one}.${'0'.repeat(64)}`, `${one}.${sealWith('', one)}`, `${one}.${sealWith('another-secret', one)}`]), `${'0'.repeat(64)}.${seal}`, `${hash}.${seal}`, `${number}.${seal}0`, `${number}.${seal.toUpperCase()}`];
  neon.asked = [];
  for (const value of ['x', 'A'.repeat(64), "' or true --", ...made]) {
    for (const [address, title] of [[link, 'Sign in to open this lesson'], [`${pathOf(link)}/delete`, 'Sign in to see your lessons'], ['/lessons', 'Sign in to see your lessons'], ['/account/delete', 'Sign in to see your lessons']]) {
      const student = browser();
      student.jar.set('__Host-session', value);
      assert.equal(titleOf(await (await student.ask(address)).text()), title, `${address} with ${value}`);
      assert.equal(student.jar.has('__Host-session'), false, 'the browser forgets it');
    }
    for (const address of [`${pathOf(link)}/delete`, '/signout', '/account/delete']) {
      const student = browser();
      student.jar.set('__Host-session', value);
      await student.post(address);
    }
  }
  assert.deepEqual(neon.asked, [], 'and none of it wakes the database');
  assert.equal(titleOf(await (await ann.ask('/lessons')).text()), 'My lessons');
});

// ---- Changing things -------------------------------------------------------------------------------------------------

test('only a form on our own page changes anything', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  await ann.ask(link);
  const change = [`${pathOf(link)}/delete`, '/signout', '/account/delete'];
  const { fetch } = server;
  for (const address of change) {
    // 'null' is what the browser says for the page of a lesson, which has no origin.
    for (const origin of ['https://evil.example', 'null', SITE.replace('https', 'http'), `${SITE}.evil.example`, '']) assert.deepEqual(await said(await ann.post(address, { origin })), { status: 403, title: 'This didn’t come from our page' }, `${address} from ${origin}`);
    const bare = await fetch(new Request(new URL(address, SITE), { method: 'POST', headers: { cookie: `__Host-session=${ann.jar.get('__Host-session')}` } }));
    assert.equal(bare.status, 403, 'and none that doesn’t say where it is from');
    for (const method of ['PUT', 'DELETE', 'PATCH', 'OPTIONS']) assert.equal((await ann.ask(address, { method })).status, 405, method);
  }
  assert.equal((await ann.ask('/signout')).status, 405);
  for (const address of ['/lessons', pathOf(link), '/privacy', '/signin/google', '/signin/google/back']) assert.equal((await ann.post(address)).status, 405, address);
  assert.deepEqual(await count('accounts', 'sessions', 'lessons'), [1, 1, 1]);
});

test('deleting a lesson asks once, by its name, and only who has it', async () => {
  const [ann, ben] = [await signedIn(ANN), await signedIn(BEN)];
  const { link, lesson } = await newLesson();
  const ask = `${pathOf(link)}/delete`;
  await ann.ask(link);
  assert.ok((await (await ann.ask('/lessons')).text()).includes(`<a class="drop" href="${ask}" aria-label="Delete ${lesson.topic}">Delete</a>`));
  const page = await (await ann.ask(ask)).text();
  assert.equal(titleOf(page), 'Delete this lesson?');
  assert.ok(page.includes(`<p class="named">${lesson.topic}</p>`));
  assert.ok(page.includes(`<form method="post" action="${ask}">`) && page.includes('<a class="btn go" href="/lessons">Keep it</a>'), page);
  assert.deepEqual(await count('lessons'), [1], 'the question deletes nothing');
  assert.equal(titleOf(await (await browser().ask(ask)).text()), 'Sign in to see your lessons');
  const his = await ben.ask(ask);
  assert.deepEqual([his.status, his.headers.get('location'), await his.text()], [303, '/lessons', ''], 'whoever else asks hears nothing of it');
  assert.equal((await ann.post(ask)).headers.get('location'), '/lessons');
  assert.deepEqual(await count('lessons'), [0]);
  assert.equal((await ann.ask(ask)).headers.get('location'), '/lessons', 'and once it is gone there is nothing to ask');
});

test('deleting the account asks once, and then takes its sessions and its lessons with it, and nobody else’s', async () => {
  const [phone, desk, ben] = [await signedIn(ANN), await signedIn(ANN), await signedIn(BEN)];
  const [hers, his] = [await newLesson(), await newLesson(LEAF)];
  await phone.ask(hers.link);
  await ben.ask(his.link);
  const page = await (await phone.ask('/account/delete')).text();
  assert.equal(titleOf(page), 'Delete your account?');
  assert.match(page, /<form method="post" action="\/account\/delete">/);
  assert.deepEqual(await count('accounts'), [2]);
  const gone = await phone.post('/account/delete');
  assert.deepEqual([await said(gone), phone.jar.size], [{ status: 200, title: 'Your account is deleted' }, 0]);
  assert.deepEqual(await count('accounts', 'signins', 'sessions', 'lessons'), [1, 1, 1, 1]);
  assert.match(titleOf(await (await desk.ask('/lessons')).text()), /^Sign in/);
  assert.equal((await ben.ask(his.link)).status, 200);
  assert.equal((await ben.ask(hers.link)).status, 404);
  // Who comes back starts from nothing.
  assert.deepEqual(linksIn(await (await (await signedIn(ANN)).ask('/lessons')).text()), []);
});

test('no title becomes markup in My lessons', async () => {
  const ann = await signedIn(ANN);
  const lesson = structuredClone(QUICK.lesson);
  lesson.topic = `Sorting "</a><script>alert('1')</script>&amp;`;
  const { link } = (await tutor.taught({ research: QUICK.research, lesson })).data;
  await ann.ask(link);
  const page = await (await ann.ask('/lessons')).text();
  assert.doesNotMatch(page, /<script/);
  const safe = 'Sorting &quot;&lt;/a&gt;&lt;script&gt;alert(&#39;1&#39;)&lt;/script&gt;&amp;amp;';
  assert.ok(page.includes(`>${safe}</a>`) && page.includes(`aria-label="Delete ${safe}"`), page);
});

test('these pages have the lesson page’s colours, spaces and sizes, in light and in dark', async () => {
  const { readFile } = await import('node:fs/promises');
  // The values under their names, in each look: what is written there, or what it is where the chat gives none.
  const valuesIn = (rules = '') => Object.fromEntries([...rules.matchAll(/(--ds-[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.replace(/^var\(--color-[\w-]+,\s*(.*)\)$/, '$1')]));
  const lesson = await readFile(new URL('../src/page/lesson.html', import.meta.url), 'utf8');
  const there = [/^:root \{([^]*?)^\}/m, /^\[data-theme="dark"\] \{([^]*?)^\}/m].map((look) => valuesIn(lesson.match(look)[1]));
  const style = (await (await browser().ask('/privacy')).text()).match(/<style[^>]*>([^]*?)<\/style>/)[1];
  const here = [/^:root \{([^]*?)\}/m, /\(prefers-color-scheme: dark\) \{ :root \{([^]*?)\}/].map((look) => valuesIn(style.match(look)[1]));
  // The page's padding and the card's go by the width: the lesson page has these two by the names of the spaces.
  const width = { '--ds-page': '16px', '--ds-pad': '16px' };
  for (const [i, look] of here.entries()) {
    assert.ok(Object.keys(look).length >= 8);
    for (const [name, value] of Object.entries(look)) assert.equal(value, width[name] ?? there[i][name], `${name}, ${i ? 'dark' : 'light'}`);
  }
});

test('the privacy page says what the tables hold, and is there for everyone', async () => {
  const answer = await browser().ask('/privacy');
  assert.equal(answer.status, 200);
  const page = (await answer.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  for (const words of ['A number that Google gives us', 'Your name, your email address and your password.', 'Cloudflare', 'Neon', 'gone after one day', 'signed in for 90 days', 'some hours more', 'at Cloudflare for 30 days', 'the day you first signed in', 'the day you opened each one', 'one cookie', 'not for children under 13', 'Whoever runs this website can read what is in its database.', 'The research behind a lesson is not in your account, so you can’t delete it. It goes by itself after 30 days.', 'we note its number for at least 2 days, also if you delete the lesson', 'It goes when someone next signs in here after that.']) assert.ok(page.includes(words), words);
  assert.deepEqual(neon.asked, []);
  // Its button leads back to the lesson they came from, and to no other address.
  const wayOn = async (to) => (await (await browser().ask(`/privacy?to=${encodeURIComponent(to)}`)).text()).match(/<a class="btn go" href="(.*?)">(.*?)<\/a>/).slice(1);
  const lesson = `/l/${'a'.repeat(32)}`;
  assert.deepEqual(await wayOn(lesson), [lesson, 'Back to the lesson']);
  for (const to of ['', '/lessons', 'https://evil.example/', '//evil.example', `${lesson}/delete`]) assert.deepEqual(await wayOn(to), ['/lessons', 'My lessons'], to);
  // What a table has beyond these is not in that text yet.
  const { rows: columns } = await neon.db.query(`select table_name || '.' || column_name as name from information_schema.columns where table_schema = 'public' order by 1`);
  assert.deepEqual(columns.map(({ name }) => name), ['accounts.id', 'accounts.made', 'lessons.account', 'lessons.body', 'lessons.id', 'lessons.kind', 'lessons.made', 'lessons.title', 'sessions.account', 'sessions.ends', 'sessions.token', 'signins.account', 'signins.provider', 'signins.subject', 'taken.at', 'taken.id']);
});

// ---- When something fails --------------------------------------------------------------------------------------------

test('with the database down a lesson still comes to the chat, and the pages say to try again', async (t) => {
  const ann = await signedIn(ANN);
  const { link: kept } = await newLesson();
  await ann.ask(kept);
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  // A question gets 5 seconds, and once more what is left of 12. A change gets them all, as it is asked once.
  const waited = [];
  const waits = t.mock.method(AbortSignal, 'timeout', (ms) => (waited.push(ms), timeout(60)));
  for (const [trouble, words] of [
    [() => [500, 'Internal Server Error'], 'it can’t be reached'],
    [() => [400, { message: 'relation "sessions" does not exist', code: '42P01' }], 'a table is not there: run db/001.sql'],
    [() => new Promise(() => {}), 'no answer in 12 seconds'],
  ]) {
    neon.trouble = trouble;
    server.logged.length = 0;
    const { link } = await newLesson();
    assert.ok(link, 'Claude gets its lesson and the link');
    const down = async (answer, again, words = 'Your lessons are safe.') => {
      const page = await (await answer).text();
      assert.ok(page.includes(`Something on our side isn’t answering. ${words} Wait a minute, then try again.`), page);
      assert.equal(titleOf(page), 'This didn’t work just now');
      assert.ok(page.includes(`<a class="btn go" href="${again.replace(/&/g, '&amp;')}">Try again</a>`), page);
    };
    neon.asked = [];
    waited.length = 0;
    await down(ann.ask(link), pathOf(link));
    assert.ok(waited[0] === 5000 && waited.slice(1).every((ms) => ms >= 7000 && ms <= 12_000), waited.join());
    assert.equal(neon.asked.length, words.startsWith('a table') ? 1 : 2, 'a question is asked once more where no answer came');
    await down(ann.ask(kept), pathOf(kept));
    await down(ann.ask('/lessons'), '/lessons');
    neon.asked = [];
    const undone = 'What you asked for may not be done yet.';
    await down(ann.post(`${pathOf(kept)}/delete`), '/lessons', undone);
    await down(ann.post('/account/delete'), '/account/delete', undone);
    // Who signs out is signed out in this browser all the same.
    const session = ann.jar.get('__Host-session');
    const out = await ann.post('/signout');
    assert.deepEqual([out.status, out.headers.get('location'), ann.jar.size], [303, '/lessons', 0]);
    ann.jar.set('__Host-session', session);
    assert.equal(neon.asked.length, 3, 'a change is not');
    await down(browser().signIn(BEN, pathOf(link)), `/signin/google?to=${encodeURIComponent(pathOf(link))}`);
    assert.deepEqual([...new Set(server.logged)], [`The database: ${words}`]);
    neon.trouble = null;
    assert.equal((await ann.ask(link)).status, 200, 'and once it is back, the lesson is there');
  }
  waits.mock.restore();
});

test('the database that was asleep answers the second time, and the student sees nothing of it', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  let first = true;
  neon.trouble = () => (first ? ((first = false), [503, 'waking up']) : undefined);
  assert.equal((await ann.ask(link)).status, 200);
  assert.deepEqual(server.logged, []);
});

test('no password, secret, code or address of the database gets into the log or onto a page', async (t) => {
  const { password } = new URL(settings.DATABASE_URL);
  const { link } = await newLesson();
  const session = (await signedIn(ANN)).jar.get('__Host-session');
  const seen = [];
  const cases = [
    ['The database: DATABASE_URL is not the address of a database', { DATABASE_URL: settings.DATABASE_URL.replace('://', ':/') }],
    ['The database: DATABASE_URL is not the address of a database', { DATABASE_URL: `psql '${settings.DATABASE_URL}'` }],
    ['The database: it does not take the password in DATABASE_URL', { DATABASE_URL: settings.DATABASE_URL.replace(password, `${password}x`) }],
    ['The database: it can’t be reached', {}, () => { neon.trouble = () => [502, `no such host: ${settings.DATABASE_URL}`]; }],
    ['The database: it turned a request down', {}, () => { neon.trouble = () => [400, { message: `bad: ${settings.DATABASE_URL}`, code: 'XX000' }]; }],
    ['Google: it does not take GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET', { GOOGLE_CLIENT_SECRET: 'an-old-secret' }],
    ['Google: it turned the sign-in down', {}, () => { google.trouble = () => [400, { error: 'constructor', error_description: `${CLIENT.secret} is wrong` }]; }],
    ['Google: its answer can’t be read', {}, () => { google.trouble = () => [500, `<p>${CLIENT.secret}</p>`]; }],
    ['Google: its answer can’t be read', {}, () => { google.trouble = () => [302, '', { location: 'https://evil.example/' }]; }],
  ];
  // What the driver says by itself, to know that there is something to hold back.
  const { neon: driver } = await import('@neondatabase/serverless');
  await assert.rejects(async () => driver(cases[1][1].DATABASE_URL).query('select 1'), (err) => err.message.includes(password));
  const console = t.mock.method(globalThis.console, 'error', (...line) => void seen.push(line.join(' ')));
  for (const [words, change, prepare = () => {}] of cases) {
    neon.trouble = google.trouble = null;
    prepare();
    server = served({ ...settings, ...change }, { kv: server.kv });
    const student = browser();
    const answers = [await student.signIn(ANN, pathOf(link))];
    student.jar.set('__Host-session', session);
    answers.push(await student.ask(link), await student.ask('/lessons'), await student.post('/account/delete'));
    assert.equal(answers[0].status, 503, words);
    assert.equal(server.logged[0], words);
    seen.push(...server.logged, ...(await Promise.all(answers.map(async (one) => `${JSON.stringify([...one.headers])} ${await one.text()}`))));
  }
  const codes = google.asked.map(({ code }) => code).filter(Boolean);
  assert.ok(codes.length > 5);
  for (const secret of [password, 'database.example.test', CLIENT.secret, 'an-old-secret', ...codes]) assert.deepEqual(seen.filter((line) => line.includes(secret)), [], secret);
  assert.equal(console.mock.callCount(), 0);
});

test('an error nobody foresaw is logged by where it came from, without its words', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  server.kv.getWithMetadata = () => { throw new TypeError(`cannot read ${settings.DATABASE_URL}`); };
  assert.equal((await ann.ask(link)).status, 503);
  assert.match(server.logged[0], /^An error that is not foreseen\n\s+at .*accounts\.test\.js/);
  assert.doesNotMatch(server.logged.join('\n'), /postgresql|TypeError/);
});

test('where Workers KV fails, a waiting lesson can be tried again, and one that was taken opens all the same', async () => {
  const ann = await signedIn(ANN);
  const { link } = await newLesson();
  const { kv } = server;
  const { getWithMetadata } = kv;
  kv.getWithMetadata = async () => { throw new Error('KV GET failed: 429 Too Many Requests'); };
  assert.equal((await ann.ask(link)).status, 503);
  Object.assign(kv, { getWithMetadata, delete: async () => { throw new Error('KV DELETE failed: 429 Too Many Requests'); } });
  assert.equal((await ann.ask(link)).status, 200);
  assert.deepEqual(server.logged, ['Workers KV: KV GET failed: 429 Too Many Requests', 'A lesson that was taken still waits in KV: KV DELETE failed: 429 Too Many Requests']);
});

// ---- Without the settings ---------------------------------------------------------------------------------------------

test('where a setting is missing the server is as it was without accounts: lessons in the chat, no link, nothing kept of them, no pages', async () => {
  for (const missing of Object.keys(settings)) {
    for (const none of [undefined, '', ' \n']) {
      server = served({ ...settings, [missing]: none });
      await tutor.close();
      tutor = await claude(server);
      const { text, data, research } = await tutor.taught(LEAF);
      const test = await tutor.call('exam', { research, ...TEST });
      for (const reply of [{ text, data }, test]) {
        assert.equal('link' in reply.data, false);
        assert.doesNotMatch(reply.text, /^Link:|\/l\/|this link|sign in/im);
        assert.ok(reply.data.lesson.blocks.length > 0);
      }
      assert.deepEqual([...server.kv.kept.keys()], [`brief:${research}`]);
      assert.deepEqual((await tutor.client.listTools()).tools.find(({ name }) => name === 'exam').annotations, { readOnlyHint: true, destructiveHint: false });
      const answers = async (address) => {
        const answer = await server.fetch(new Request(new URL(address, SITE)));
        return [answer.status, await answer.text()];
      };
      for (const address of ['/lessons', `/l/${'a'.repeat(32)}`, '/signin/google', '/signin/google/back', '/signout', '/account/delete']) assert.deepEqual(await answers(address), [404, 'Not found. The MCP endpoint is /mcp.\n'], address);
      // An owner who is setting accounts up looks here, and an older server says what the addresses above say.
      assert.deepEqual(await answers('/privacy'), [404, `There are no accounts on this server yet. Missing: ${missing}.\n`]);
      assert.equal((await server.fetch(new Request(`${SITE}/health`))).status, 200);
      assert.deepEqual(server.logged, []);
    }
  }
  assert.deepEqual(neon.asked, []);
});

test('a space or a new line that was copied along with a setting does no harm', async () => {
  server = served(Object.fromEntries(Object.entries(settings).map(([name, value]) => [name, ` ${value} \n`])));
  assert.equal(titleOf(await (await (await signedIn(ANN)).ask('/lessons')).text()), 'My lessons');
  assert.deepEqual(server.logged, []);
});

test('a running copy of the Worker takes new settings, and stays as it is while they are the same', async () => {
  const appFor = appKeeper(BUILT);
  const env = { LEARN_KV: kvStandIn(), LEARN_KEEP_DAYS: '30' };
  const privacy = async (now) => (await appFor(now)(new Request(`${SITE}/privacy`), () => {})).status;
  assert.equal(await privacy(env), 404);
  assert.equal(await privacy({ ...env, ...settings }), 200);
  const app = appFor({ ...env, ...settings });
  assert.equal(appFor({ ...env, ...settings }), app);
  for (const [name, value] of Object.entries({ ...settings, LEARN_KEEP_DAYS: '30' })) assert.notEqual(appFor({ ...env, ...settings, [name]: `${value}1` }), appFor({ ...env, ...settings }), name);
  assert.equal(await privacy({ ...env, ...settings, DATABASE_URL: undefined }), 404);
});

// ---- The database itself ------------------------------------------------------------------------------------------------

test('db/001.sql can run again, and the server’s role reads, adds and deletes rows and does nothing else', async () => {
  const { readFile } = await import('node:fs/promises');
  await signedIn(ANN);
  await neon.db.exec(await readFile(new URL('../db/001.sql', import.meta.url), 'utf8'));
  assert.deepEqual(await count('accounts', 'sessions'), [1, 1]);
  const { rows: [role] } = await neon.db.query("select rolsuper, rolcreaterole, rolcreatedb, rolbypassrls from pg_roles where rolname = 'visualize_app'");
  assert.deepEqual(role, { rolsuper: false, rolcreaterole: false, rolcreatedb: false, rolbypassrls: false });
  const may = async (question) => {
    await neon.db.exec('begin; set local role visualize_app');
    try {
      await neon.db.exec(question);
      return true;
    } catch (err) {
      assert.match(err.message, /permission denied|must be owner/, question);
      return false;
    } finally {
      await neon.db.exec('rollback');
    }
  };
  for (const no of ['update lessons set account = account', "update sessions set ends = now() + interval '9 years'", 'delete from signins', 'update signins set subject = subject', 'truncate lessons', 'drop table lessons', 'alter table lessons add column more text', 'create table more (id int)', 'select new_app_password()']) assert.equal(await may(no), false, no);
  assert.equal(await may('select id from lessons'), true);
  // A lesson past the size an account takes is turned down there too.
  const [{ id: account }] = await rows('accounts');
  const add = (body) => neon.db.query(`insert into lessons (id, account, title, kind, body) values ('${'b'.repeat(32)}', $1, 'x', 'lesson', $2)`, [account, body]);
  await assert.rejects(add('é'.repeat(500_001)), /lessons_body_check/);
  await add('é'.repeat(500_000));
});
