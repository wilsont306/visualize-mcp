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
// (access-control-allow-origin), and no copy of one is kept. With no cookie there is no look into the database, so those who only
// pass by, such as a program that previews a link, can't wake it.
import { randomHex } from '../src/learn.js';
import { MOST_LESSONS, SESSION_DAYS } from './database.js';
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

const sha256 = async (text) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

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
const go = (status, to, cookies = []) => withCookies(new Response(null, { status, headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } }), cookies);

/**
 * Answers a request for one of the addresses above, or gives null for any other. later(work) is given what may go on after the
 * answer. database is database.js, pending is pending.js, providers has the ways to sign in by their names (google.js), lessonPage
 * makes a lesson's page (link.js), modelsOf(lesson) gives the 3D models it needs, and researchDays is how long research is kept.
 */
export function createAccounts({ database, pending, providers, lessonPage, modelsOf, researchDays, log }) {
  // The page that asks to sign in. A session that is over goes from the browser too.
  const askSignIn = (visit, to) => withCookies(pages.answer(200, pages.signIn({ to, inApp: isInApp(visit.request) })), visit.token ? [cookie(SESSION, '', 0)] : []);

  async function showLesson(body) {
    // Without its models, the page draws the pictures in plain 3D.
    const models = await modelsOf(JSON.parse(body).lesson).catch((err) => (log(`A lesson's 3D models did not come: ${err.message}`), {}));
    return lessonPage(body, models);
  }

  async function openLesson(visit, last) {
    const [, id] = last.match(LINKED) ?? [];
    if (!id) return pages.answer(404, pages.noLesson());
    const to = (visit.again = `/l/${id}`);
    const mine = visit.token && (await database.lesson(visit.token, id));
    if (!mine) return askSignIn(visit, to);
    if (mine.body !== null) return showLesson(mine.body);
    if (mine.theirs) return pages.answer(403, pages.theirs({ to }));
    const waiting = await pending.find(id);
    if (!waiting) return pages.answer(404, pages.noLesson({ again: to }));
    if (visit.bare) return new Response(null, { headers: { 'cache-control': 'no-store' } }); // to ask about a lesson doesn't take it
    const whose = await database.take(mine.account, id, waiting);
    if (whose === 'full') return pages.answer(409, pages.full({ most: MOST_LESSONS }));
    visit.later(pending.drop(id).catch((err) => log(`A lesson that was taken still waits in KV: ${err.message}`)));
    if (whose === 'theirs') return pages.answer(403, pages.theirs({ to }));
    return whose === 'own' ? showLesson(waiting.body) : pages.answer(404, pages.noLesson());
  }

  async function askDeleteLesson(visit, id) {
    const all = visit.token && (await database.lessons(visit.token));
    if (!all) return askSignIn(visit, '/lessons');
    const lesson = all.find((one) => one.id === id);
    return lesson ? pages.answer(200, pages.askDeleteLesson(lesson)) : go(303, '/lessons');
  }
  async function deleteLesson(visit, id) {
    if (visit.token) await database.deleteLesson(visit.token, id);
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
    const address = await providers[name].address({ back: cameBackTo(visit, name), state, nonce, verifier, another: asked.has('another') });
    return go(302, address, [cookie(SIGNING_IN, [state, nonce, verifier, backTo(asked.get('to'))].join('.'), MINUTES * 60)]);
  }

  async function endSignIn(visit, name) {
    if (!Object.hasOwn(providers, name) || visit.bare) return pages.answer(404, pages.wrongWay());
    const came = visit.url.searchParams;
    const [state, nonce, verifier, path] = cookieOf(visit.request, SIGNING_IN).split('.');
    const to = backTo(path);
    visit.again = `/signin/${name}?${new URLSearchParams({ to })}`;
    const over = cookie(SIGNING_IN, '', 0);
    const refused = (why) => withCookies(pages.answer(400, pages.notSignedIn({ to, why })), [over]);
    // Only the browser that went off to sign in has the cookie, and the state in it is new each time.
    if (!state || came.get('state') !== state) return refused('It took too long, or you started twice. You can sign in once more.');
    if (!came.get('code')) return refused('Google didn’t sign you in. You can try once more.');
    const subject = await providers[name].who({ code: came.get('code'), back: cameBackTo(visit, name), nonce, verifier });
    const token = randomHex(32);
    await database.signIn({ provider: name, subject, token: await sha256(token), was: visit.token });
    return go(303, to, [over, cookie(SESSION, token, SESSION_DAYS * 24 * 60 * 60)]);
  }

  async function signOut(visit) {
    if (visit.token) await database.signOut(visit.token);
    return go(303, '/lessons', [cookie(SESSION, '', 0)]);
  }

  async function deleteAccount(visit) {
    visit.again = '/account/delete';
    if (!visit.token || !(await database.deleteAccount(visit.token))) return askSignIn(visit, '/lessons');
    return withCookies(pages.answer(200, pages.deleted()), [cookie(SESSION, '', 0)]);
  }

  const ROUTES = [
    [/^\/l\/([^/]*)$/, { GET: openLesson }],
    [/^\/l\/([0-9a-f]{32})\/delete$/, { GET: askDeleteLesson, POST: deleteLesson }],
    [/^\/lessons$/, { GET: myLessons }],
    [/^\/signin\/([a-z]+)$/, { GET: startSignIn }],
    [/^\/signin\/([a-z]+)\/back$/, { GET: endSignIn }],
    [/^\/signout$/, { POST: signOut }],
    [/^\/account\/delete$/, { GET: (visit) => (visit.token ? pages.answer(200, pages.askDeleteAccount()) : askSignIn(visit, '/lessons')), POST: deleteAccount }],
    [/^\/privacy$/, { GET: () => pages.answer(200, pages.privacy({ sessionDays: SESSION_DAYS, researchDays })) }],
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
        const secret = cookieOf(request, SESSION);
        if (/^[0-9a-f]{64}$/.test(secret)) visit.token = await sha256(secret);
        answer = await way(visit, url.pathname.match(at)[1]);
      }
    } catch (err) {
      log(saidOf(err));
      answer = pages.answer(503, pages.tryAgain({ again: visit.again, asked: request.method === 'POST' }));
    }
    return bare ? new Response(null, answer) : answer;
  };
}
