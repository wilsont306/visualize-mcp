// The pages round a student's lessons: signing in, My lessons, what is kept, and what to do when something went wrong. Plain HTML
// with no script. Everything a page shows goes through html, which writes any text in it so that it can't become markup.
import { randomHex } from '../src/learn.js';

// Where people write to. The owner may change it.
const ISSUES = 'https://github.com/wilsont306/visualize-mcp/issues';

const SIGNS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Markup {
  constructor(text) {
    this.text = text;
  }
}
const written = (part) => (part instanceof Markup ? part.text : Array.isArray(part) ? part.map(written).join('') : String(part ?? '').replace(/[&<>"']/g, (sign) => SIGNS[sign]));
export const html = (texts, ...parts) => new Markup(texts.reduce((all, text, i) => all + written(parts[i - 1]) + text));

const STYLE = `:root{color-scheme:light dark;--go:#1a7f4b;--on-go:#fff}
@media (prefers-color-scheme:dark){:root{--go:#7ddba3;--on-go:#10261a}}
body{font:17px/1.55 system-ui,sans-serif;max-width:34rem;margin:12vh auto 4rem;padding:0 1.25rem;overflow-wrap:anywhere}
h1{font-size:1.375rem;line-height:1.3}h2{font-size:1.0625rem;margin-top:2rem}
.go,button{display:inline-block;font:inherit;font-weight:600;padding:.6rem 1rem;border-radius:.6rem;border:1px solid;background:none;color:inherit;text-decoration:none;cursor:pointer}
.go{background:var(--go);border-color:var(--go);color:var(--on-go)}
ul.lessons{list-style:none;padding:0}ul.lessons li{display:flex;gap:1rem;align-items:center;justify-content:space-between;padding:.75rem 0;border-top:1px solid}
ul.lessons span{display:block}form{margin:0}.row{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:2rem}`;

/**
 * One of these pages as an answer. It runs nothing and loads nothing, no other page may hold it in a frame, and no copy of it is
 * kept. Its forms go to this server alone, and same-origin as the policy for referrers lets the browser say where a form came
 * from, which the server asks for.
 */
export function answer(status, { title, body }, headers = {}) {
  const nonce = randomHex(16);
  const page = html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style nonce="${nonce}">${new Markup(STYLE)}</style></head>
<body><main><h1>${title}</h1>${body}</main></body></html>`;
  return new Response(page.text, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-resource-policy': 'same-origin',
      'x-robots-tag': 'noindex, nofollow',
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

const signInAt = (to, another) => `/signin/google?${new URLSearchParams({ to, ...(another ? { another: '1' } : {}) })}`;
const signInButton = (to) => html`<p><a class="go" href="${signInAt(to)}">Sign in with Google</a></p>`;
const MINE = html`<p><a href="/lessons">My lessons</a></p>`;

/** inApp: the page is open inside another app, where Google may refuse to sign anyone in. */
export const signIn = ({ to, inApp }) => ({
  title: to === '/lessons' ? 'Sign in to see your lessons' : 'Your lesson is here',
  body: html`<p>${to === '/lessons' ? 'Visualize keeps your lessons in your own account.' : 'Claude made this lesson with Visualize. Sign in once, and it is kept in your own account.'} Only you can open them.</p>
${signInButton(to)}
${inApp ? html`<p>If Google says no in this app, open this page in Safari or Chrome.</p>` : ''}
<p>We keep a number from Google that stands for you, and your lessons. We don’t get your name, your email address or your password. <a href="/privacy">What we keep</a></p>`,
});

export const notSignedIn = ({ to, why }) => ({ title: 'You are not signed in', body: html`<p>${why}</p>${signInButton(to)}` });

const KINDS = { lesson: 'Lesson', 'practice set': 'Practice', test: 'Test' };
/** lessons: as the database gives them. zone: the time zone of the student's browser, as Cloudflare tells it. */
export function lessons({ all, zone }) {
  let day;
  try {
    day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: zone });
  } catch {
    day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  }
  const row = ({ id, title, kind, made }) => html`<li><div><a href="/l/${id}">${title}</a><span>${KINDS[kind]}, ${day.format(made)}</span></div>
<form method="post" action="/l/${id}/delete"><button aria-label="Delete ${title}">Delete</button></form></li>`;
  return {
    title: 'My lessons',
    body: html`${all.length ? html`<ul class="lessons">${all.map(row)}</ul>` : html`<p>There is nothing here yet. Ask Claude to teach you something, then open the link it gives you.</p>`}
<div class="row"><form method="post" action="/signout"><button>Sign out</button></form></div>
<p><a href="/account/delete">Delete my account</a></p><p><a href="/privacy">What we keep</a></p>`,
  };
}

export const theirs = ({ to }) => ({
  title: 'This lesson belongs to another account',
  body: html`<p>A lesson belongs to the first account that opens it. If you have another Google account, it may be in that one.</p>
<p><a class="go" href="${signInAt(to, true)}">Sign in with another account</a></p>${MINE}`,
});

export const noLesson = () => ({
  title: 'There is no lesson here',
  body: html`<p>A new lesson waits at its link for one day. Once you open it, it stays in your lessons until you delete it.</p>
<p>If you got the link just now, wait a minute and load the page again. If that doesn’t help, ask Claude to make the lesson again.</p>${MINE}`,
});

export const full = ({ most }) => ({
  title: 'Your lessons are full',
  body: html`<p>You have ${most} lessons, and that is the most an account can hold. Delete one you don’t need, then open this link again. The lesson waits here for one day after it was made.</p>
<p><a class="go" href="/lessons">My lessons</a></p>`,
});

/** again: the address that tries it once more. */
export const tryAgain = ({ again }) => ({
  title: 'This didn’t work just now',
  body: html`<p>Nothing is lost. Wait a minute, then try again.</p><p><a class="go" href="${again}">Try again</a></p>`,
});

export const notFromHere = () => ({ title: 'This didn’t come from our page', body: html`<p>So nothing was changed. Go to your lessons and press the button there.</p>${MINE}` });
export const wrongWay = () => ({ title: 'There is nothing to see here', body: MINE });

export const askDelete = () => ({
  title: 'Delete your account?',
  body: html`<p>This deletes your account and all your lessons at once. You can’t get them back.</p>
<div class="row"><a class="go" href="/lessons">Keep my account</a><form method="post" action="/account/delete"><button>Delete my account</button></form></div>`,
});
export const deleted = () => ({ title: 'Your account is deleted', body: html`<p>Your lessons are gone too. If you come back one day, you can sign in and start again.</p>` });

export const privacy = ({ sessionDays }) => ({
  title: 'What we keep',
  body: html`<p>Visualize makes lessons with Claude. To learn in the chat you need no account. To open a lesson at its link, you sign in with Google.</p>
<h2>What is kept</h2>
<p>A number that Google gives us, which stands for you. Your lessons, with their questions and answers. A lesson made from your own notes holds what your notes teach. And one line for each browser you are signed in with.</p>
<h2>What is not kept</h2>
<p>Your name, your email address and your password. Google doesn’t give them to us. We also don’t get what you answer in a lesson.</p>
<h2>Where it is</h2>
<p>The website runs at Cloudflare. A new lesson waits there until you open it. Your account and your lessons are in a database at Neon. Google does the signing in, so Google knows that you signed in here.</p>
<h2>How long</h2>
<p>Your lessons stay until you delete them. A new lesson that nobody opens is gone after one day. A browser stays signed in for ${sessionDays} days, or until you sign out. The research behind a lesson stays at Cloudflare for 30 days, and nothing in it says whose it is.</p>
<h2>How to delete it</h2>
<p>In <a href="/lessons">My lessons</a> you can delete one lesson, or your account with everything in it. It is gone from the website at once. Neon can look back a few hours to mend mistakes, so it holds what you deleted for some hours more. The number of a deleted lesson stays for a few days, so that nobody else can open its link. It says nothing about you.</p>
<h2>Children</h2>
<p>Accounts are not for children under 13.</p>
<h2>Questions</h2>
<p>Write to us on <a href="${ISSUES}">our page at GitHub</a>. Everyone can read what is written there.</p>`,
});
