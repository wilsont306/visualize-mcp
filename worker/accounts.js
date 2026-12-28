// A student's account, on Cloudflare only. Lessons are private: the address Claude gives with one opens it for the first account
// that comes with it, and from then on for that account alone.
//   GET  /l/<id>                  a lesson, on a page of its own (link.js)
//   GET  /l/<id>/delete           asks once more, and POST deletes it
//   GET  /lessons                 My lessons
//   GET  /signin/<provider>       off to sign in, and /signin/<provider>/back is where the browser comes back to
//   POST /signout                 ends this browser's session
//   GET  /account/delete          asks once more, and POST deletes the account with all that is in it
//   GET  /privacy                 what is kept
//
// What changes something is a POST from one of these pages, told by its Origin. No answer here says that another site may read it
// (access-control-allow-origin), and no copy of one is kept. Without a cookie that this server has sealed there is no look into the
// database, so nobody can wake it who has no account: not a program that previews a link, nor one that makes cookies up.
import { randomHex } from '../src/learn.js';
import { MOST_LESSONS, SESSION_DAYS, TAKEN_DAYS } from './database.js';
import * as pages from './pages.js';
import { saidOf } from './trouble.js';

const LESSON = /^\/l\/[0-9a-f]{32}$/;
// A program that makes links of plain text may take the full stop or the bracket after one along.
const LINKED = /^([0-9a-f]{32})[.,)]?$/;

// The names say __Host-, so a browser takes these cookies from this host alone, and only with these settings. The page of a
// sign-in comes from Google, and a link to a lesson from a chat: both still bring them (Lax), and a form elsewhere doesn't.
const SESSION = '__Host-session';
const SIGNING_IN = '__Host-signin';
const MINUTES = 10; // to sign in with the provider
const cookie = (name, value, seconds) => `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
const cookieOf = (request, name) => (request.headers.get('cookie') ?? '').split(/; */).find((one) => one.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';

const bytes = (text) => new TextEncoder().encode(text);
const hex = (buffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', bytes(text)));

// What a session's cookie holds: a random number, and a seal on it that only this server can make (an HMAC). A number somebody made
// up is turned away by its seal. Only one of ours is looked up, by its SHA-256, which is all the database has of it.
const SEALED = /^([0-9a-f]{64})\.([0-9a-f]{64})$/;
function sessionCookies(sealedWith) {
  let key;
  const keyed = async () => (key ??= await crypto.subtle.importKey('raw', bytes(sealedWith), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']));
  const said = (number) => bytes(`session ${number}`);
  return {
    async make() {
      const number = randomHex(32);
      return { held: `${number}.${hex(await crypto.subtle.sign('HMAC', await keyed(), said(number)))}`, token: await sha256(number) };
    },
    /** The token that the database knows a cookie by, or null for one this server never gave out. */
    async tokenOf(held) {
      const [, number, seal] = held.match(SEALED) ?? [];
      if (!number) return null;
      const ours = await crypto.subtle.verify('HMAC', await keyed(), Uint8Array.from(seal.match(/../g), (two) => parseInt(two, 16)), said(number));
      return ours ? sha256(number) : null;
    },
  };
}

// Where a sign-in may lead back to: a lesson or My lessons, and no other address.
const backTo = (path) => (LESSON.test(path ?? '') ? path : '/lessons');

// Pages open in another app's own browser. Google signs nobody in there.
function isInApp(request) {
  const agent = request.headers.get('user-agent') ?? '';
  return /; wv\)|\bFBA[NV]\/|\bInstagram\b/.test(agent) || (/\b(iPhone|iPad|iPod)\b/.test(agent) && !/\bSafari\//.test(agent));
}

function withCookies(response, cookies) {
  for (const one of cookies) response.headers.append('set-cookie', one);
  return response;
}
// The page that opened this window loses hold of it on the way (cross-origin-opener-policy), as it does at every page of an account.
const go = (status, to, cookies = []) =>
  withCookies(new Response(null, { status, headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'cross-origin-opener-policy': 'same-origin' } }), cookies);

/**
 * Answers a request for one of the addresses above, or gives null for any other. later(work) is given what may go on after the
 * answer. database is database.js, pending is pending.js, providers has the ways to sign in by their names (google.js), sealedWith is
 * a secret of the server that the cookies are sealed with, lessonPage makes a lesson's page (link.js), modelsOf(lesson) gives the 3D
 * models it needs, and researchDays is how long research is kept.
 */
export function createAccounts({ database, pending, providers, sealedWith, lessonPage, modelsOf, researchDays, log }) {
  const { make, tokenOf } = sessionCookies(sealedWith);
  // The page that asks to sign in. A session that is over goes from the browser too.
  const askSignIn = (visit, to) => withCookies(pages.answer(200, pages.signIn({ to, inApp: isInApp(visit.request) })), cookieOf(visit.request, SESSION) ? [cookie(SESSION, '', 0)] : []);

  // body is null for HEAD, whose answer is the same without the lesson.
  async function showLesson(body) {
    // Without its models, the page draws the pictures in plain 3D.
    const models = body === null ? {} : await modelsOf(JSON.parse(body).lesson).catch((err) => (log(`A lesson's 3D models did not come: ${err.message}`), {}));
    return lessonPage(body ?? '{}', models);
  }

  // Takes the copies of these lessons out of where they waited (pending.js).
  const drop = (visit, ids) =>
    visit.later(
      Promise.allSettled(ids.map((id) => pending.drop(id))).then((all) => {
        const failed = all.find(({ status }) => status === 'rejected');
        if (failed) log(`A lesson that was taken still waits in KV: ${failed.reason.message}`);
      }),
    );

  async function openLesson(visit, last) {
    const [, id] = last.match(LINKED) ?? [];
    if (!id) return pages.answer(404, pages.noLesson());
    const to = (visit.again = `/l/${id}`);
    const look = async () => visit.token && database.lesson(visit.token, id, { whole: !visit.bare });
    let held = await look();
    const isNew = held && !held.own && !held.theirs;
    const waiting = isNew ? await pending.find(id) : null;
    // It may have been taken between the two looks, by the same student in another tab, and then it waits no longer.
    if (isNew && !waiting) held = await look();
    if (!held) return askSignIn(visit, to);
    if (held.own) return showLesson(held.body);
    if (held.theirs) return pages.answer(403, pages.theirs({ to }));
    if (!waiting) return pages.answer(404, pages.noLesson({ again: to }));
    if (visit.bare) return new Response(null, { headers: { 'cache-control': 'no-store' } }); // to ask about a lesson doesn't take it
    const whose = await database.take(held.account, id, waiting);
    if (whose === 'full') return pages.answer(409, pages.full({ most: MOST_LESSONS }));
    drop(visit, [id]);
    if (whose === 'theirs') return pages.answer(403, pages.theirs({ to }));
    // It is in the account now, and the browser asks for it once more. To take it and to make its page is a lot for one request on
    // Cloudflare's free plan. And a page elsewhere that opened this window loses it here (go), so it can't go on and fill the
    // account with one lesson after the other. The lesson's own page can't see to that: a page in a sandbox may not have that policy.
    return whose === 'own' ? go(303, to) : pages.answer(404, pages.noLesson());
  }

  async function askDeleteLesson(visit, id) {
    const all = visit.token && (await database.lessons(visit.token));
    if (!all) return askSignIn(visit, '/lessons');
    const lesson = all.find((one) => one.id === id);
    return lesson ? pages.answer(200, pages.askDeleteLesson(lesson)) : go(303, '/lessons');
  }
  async function deleteLesson(visit, id) {
    // The copy goes once more, for when it could not be dropped as the lesson was taken.
    if (visit.token && (await database.deleteLesson(visit.token, id))) drop(visit, [id]);
    return go(303, '/lessons');
  }

  async function myLessons(visit) {
    const all = visit.token && (await database.lessons(visit.token));
    return all ? pages.answer(200, pages.lessons({ all, zone: visit.request.cf?.timezone })) : askSignIn(visit, '/lessons');
  }

  const cameBackTo = (visit, name) => `${visit.url.origin}/signin/${name}/back`;
  async function startSignIn(visit, name) {
    if (!Object.hasOwn(providers, name)) return pages.answer(404, pages.wrongWay());
    const asked = visit.url.searchParams;
    const [state, nonce, verifier] = Array.from({ length: 3 }, () => randomHex(32));
    const address = await providers[name].address({ back: cameBackTo(visit, name), state, nonce, verifier });
    return go(302, address, [cookie(SIGNING_IN, [state, nonce, verifier, backTo(asked.get('to'))].join('.'), MINUTES * 60)]);
  }

  async function endSignIn(visit, name) {
    if (!Object.hasOwn(providers, name) || visit.bare) return pages.answer(404, pages.wrongWay());
    const came = visit.url.searchParams;
    const [state, nonce, verifier, path] = cookieOf(visit.request, SIGNING_IN).split('.');
    const to = backTo(path);
    visit.again = `/signin/${name}?${new URLSearchParams({ to })}`;
    const refused = (why) => pages.answer(400, pages.notSignedIn({ to, why }));
    // Only the browser that went off to sign in has the cookie, and the state in it is new each time. Another tab may have started
    // since, and the cookie is that one's now: it stays.
    if (!state || came.get('state') !== state) return refused('It took too long, or you started twice. You can sign in once more.');
    const over = cookie(SIGNING_IN, '', 0);
    if (!came.get('code')) return withCookies(refused('Google didn’t sign you in. You can try once more.'), [over]);
    const subject = await providers[name].who({ code: came.get('code'), back: cameBackTo(visit, name), nonce, verifier });
    const { held, token } = await make();
    await database.signIn({ provider: name, subject, token, was: visit.token });
    return go(303, to, [over, cookie(SESSION, held, SESSION_DAYS * 24 * 60 * 60)]);
  }

  // The browser forgets the session in any case, and nobody else has its number. So the student need not wait for the database, which
  // may be down.
  function signOut(visit) {
    if (visit.token) visit.later(database.signOut(visit.token).catch((err) => log(saidOf(err))));
    return go(303, '/lessons', [cookie(SESSION, '', 0)]);
  }

  async function deleteAccount(visit) {
    visit.again = '/account/delete';
    const gone = visit.token && (await database.deleteAccount(visit.token));
    if (!gone) return askSignIn(visit, '/lessons');
    drop(visit, gone.mayWait);
    return withCookies(pages.answer(200, pages.deleted()), [cookie(SESSION, '', 0)]);
  }

  // to: the lesson whose link they came from, to go back to.
  function showPrivacy(visit) {
    const to = backTo(visit.url.searchParams.get('to'));
    return pages.answer(200, pages.privacy({ to, sessionDays: SESSION_DAYS, takenDays: TAKEN_DAYS, researchDays }));
  }

  const ROUTES = [
    [/^\/l\/([^/]*)$/, { GET: openLesson }],
    [/^\/l\/([0-9a-f]{32})\/delete$/, { GET: askDeleteLesson, POST: deleteLesson }],
    [/^\/lessons$/, { GET: myLessons }],
    [/^\/signin\/([a-z]+)$/, { GET: startSignIn }],
    [/^\/signin\/([a-z]+)\/back$/, { GET: endSignIn }],
    [/^\/signout$/, { POST: signOut }],
    [/^\/account\/delete$/, { GET: (visit) => (visit.token ? pages.answer(200, pages.askDeleteAccount()) : askSignIn(visit, '/lessons')), POST: deleteAccount }],
    [/^\/privacy$/, { GET: showPrivacy }],
  ];

  return async function fetch(request, later = () => {}) {
    const url = new URL(request.url);
    const [at, ways] = ROUTES.find(([path]) => path.test(url.pathname)) ?? [];
    if (!at) return null;
    const bare = request.method === 'HEAD';
    const way = ways[bare ? 'GET' : request.method];
    const visit = { request, url, bare, later, token: null, again: '/lessons' };
    let answer;
    try {
      if (!way) answer = pages.answer(405, pages.wrongWay(), { allow: Object.keys(ways).join(', ') });
      else if (request.method === 'POST' && request.headers.get('origin') !== url.origin) answer = pages.answer(403, pages.notFromHere());
      else {
        visit.token = await tokenOf(cookieOf(request, SESSION));
        answer = await way(visit, url.pathname.match(at)[1]);
      }
    } catch (err) {
      log(saidOf(err));
      answer = pages.answer(503, pages.tryAgain({ again: visit.again, asked: request.method === 'POST' }));
    }
    return bare ? new Response(null, answer) : answer;
  };
}
