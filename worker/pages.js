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

// The look of the lesson page (docs/design/system.md), with its values for the few parts these pages have: the head, one card, its
// foot with the buttons, and the line under it. The names are the ones the lesson page has them under (src/page/lesson.html).
// As there, nothing is painted behind the card. All text is one size but the heading.
const STYLE = `:root { color-scheme: light dark;
  --ds-text: #141413; --ds-text-2: #3D3D3A; --ds-control: #73726C; --ds-edge: rgb(31 30 29 / 30%); --ds-hair: rgb(31 30 29 / 15%); --ds-fill: #F5F4ED;
  --ds-ring: rgb(20 20 19 / 70%); --ds-go: #15803D; --ds-on-go: #FFFFFF;
  --ds-s1: 4px; --ds-s2: 8px; --ds-s3: 12px; --ds-s4: 16px; --ds-s5: 24px; --ds-r-md: 8px; --ds-r-lg: 12px;
  --ds-tap: 36px; --ds-tap-main: 44px; --ds-page: 16px; --ds-pad: 16px;
  --font-ui: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif; }
@media (prefers-color-scheme: dark) { :root {
  --ds-text: #FAF9F5; --ds-text-2: #C2C0B6; --ds-control: #9C9A92; --ds-edge: rgb(222 220 209 / 30%); --ds-hair: rgb(222 220 209 / 15%); --ds-fill: #262624;
  --ds-ring: rgb(250 249 245 / 70%); --ds-go: #4ADE80; --ds-on-go: #052E16; } }
@media (pointer: coarse) { :root { --ds-tap: 44px; --ds-tap-main: 48px; } }
@media not all and (min-width: 360px) { :root { --ds-page: 12px; } }
@media (min-width: 600px) { :root { --ds-pad: 24px; } }
@media (min-width: 1050px) { :root { --ds-page: 32px; } }
* { box-sizing: border-box; margin: 0; }
body { max-width: calc(34em + 2 * (var(--ds-pad) + var(--ds-page)) + 2px); margin: 0 auto; padding: var(--ds-page); font: 400 17px/26px var(--font-ui); color: var(--ds-text); overflow-wrap: anywhere; -webkit-font-smoothing: antialiased; -webkit-text-size-adjust: 100%; }
header { display: flex; align-items: center; justify-content: space-between; min-height: var(--ds-tap); margin-bottom: var(--ds-s4); font-weight: 600; }
main { padding: var(--ds-pad); border: 1px solid var(--ds-edge); border-radius: var(--ds-r-lg); }
h1 { font: 600 22px/28px var(--font-ui); text-wrap: balance; }
h2 { margin-top: var(--ds-s5); font: 600 17px/26px var(--font-ui); }
p { margin-top: var(--ds-s3); text-wrap: pretty; }
header p, h2 + p { margin-top: 0; }
a { color: inherit; text-underline-offset: 4px; }
p a { white-space: nowrap; }
:focus-visible { outline: 3px solid var(--ds-ring); outline-offset: 2px; }
/* The words of a lesson read in their own direction. */
li a, .named { unicode-bidi: plaintext; }
.named { font-weight: 600; }
.btn { display: inline-flex; align-items: center; justify-content: center; min-height: var(--ds-tap-main); padding: var(--ds-s1) var(--ds-s4); border: 1px solid var(--ds-control); border-radius: var(--ds-r-md); background: none; font: 600 17px/26px var(--font-ui); color: inherit; text-align: center; text-decoration: none; cursor: pointer; }
.go { border-color: transparent; background: var(--ds-go); color: var(--ds-on-go); }
form .btn { width: 100%; }
header .btn { min-height: var(--ds-tap); padding-inline: var(--ds-s3); }
/* The foot: the main button at the right and the other one at the left. On a phone they share the row, or have one each. */
.acts { display: flex; flex-flow: row-reverse wrap; justify-content: space-between; gap: var(--ds-s2); margin: var(--ds-s4) calc(var(--ds-s3) - var(--ds-pad)) 0; padding: var(--ds-s4) calc(var(--ds-pad) - var(--ds-s3)) 0; border-top: 1px solid var(--ds-hair); }
@media not all and (min-width: 600px) { .acts > * { flex: 1 0 auto; } }
/* A lesson is a row, and all of it opens the lesson but its last word. */
ul { margin: var(--ds-s3) calc(-1 * var(--ds-s3)) calc(-1 * var(--ds-s3)); padding: 0; list-style: none; }
li { position: relative; display: flex; align-items: center; border-top: 1px solid var(--ds-hair); }
li div { flex: 1; min-width: 0; padding: var(--ds-s3); }
li div a { display: block; font-weight: 600; text-decoration: none; }
li div a::after { content: ''; position: absolute; inset: 0; border-radius: var(--ds-r-md); }
li div a:focus-visible { outline: none; }
li div a:focus-visible::after { outline: 3px solid var(--ds-ring); outline-offset: -3px; }
.drop { position: relative; flex: none; display: flex; align-items: center; min-height: var(--ds-tap-main); padding-inline: var(--ds-s3); border-radius: var(--ds-r-md); color: var(--ds-text-2); }
nav { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--ds-s5); padding: var(--ds-s2) calc(var(--ds-pad) + 1px); }
nav a { display: flex; align-items: center; min-height: var(--ds-tap-main); }
@media (hover: hover) {
  .btn:hover, .drop:hover, li:not(:has(.drop:hover)):hover { background-color: var(--ds-fill); }
  .go:hover { background-color: color-mix(in srgb, var(--ds-go) 90%, var(--ds-text)); }
}`;

/**
 * One of these pages as an answer: { title, body } and, where it has them, acts, the buttons of its foot with the main one first,
 * corner, a button beside the name, and under, links under the card. It runs nothing and loads nothing, no other page may hold it
 * in a frame, and no copy of it is kept. Its forms go to this server alone, and same-origin as the policy for referrers lets the
 * browser say where a form came from, which the server asks for.
 */
export function answer(status, { title, body, acts, corner, under }, headers = {}) {
  const nonce = randomHex(16);
  const page = html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">
<title>${title}</title><style nonce="${nonce}">${new Markup(STYLE)}</style></head>
<body><header><p>Visualize</p>${corner}</header>
<main><h1>${title}</h1>${body}${acts && html`<div class="acts">${acts}</div>`}</main>${under && html`<nav>${under}</nav>`}</body></html>`;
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

const main = (to, words) => html`<a class="btn go" href="${to}">${words}</a>`;
const beside = (to, words) => html`<a class="btn" href="${to}">${words}</a>`;
// A button that changes something, by a POST.
const change = (to, words) => html`<form method="post" action="${to}"><button class="btn">${words}</button></form>`;
const link = (to, words) => html`<a href="${to}">${words}</a>`;
const MINE = ['/lessons', 'My lessons'];
const KEPT = ['/privacy', 'What we keep'];
const signInAt = (to) => `/signin/google?${new URLSearchParams({ to })}`;
const signInButton = (to) => main(signInAt(to), 'Sign in with Google');

/**
 * to: where it leads, a lesson or My lessons. The page has not looked whether there is such a lesson, or whose it is, so it says what
 * is true of any. inApp: the page is open inside another app, where Google may refuse to sign anyone in.
 */
export const signIn = ({ to, inApp }) => ({
  title: to === '/lessons' ? 'Sign in to see your lessons' : 'Sign in to open this lesson',
  body: html`<p>${to === '/lessons' ? 'Visualize keeps your lessons in an account of your own. No other student can open them.' : 'If you are the first to open it, it is yours to keep, and no other student can open it.'}</p>
<p>We keep your lessons and a number from Google that stands for you. We don’t get your name, your email address or your password. ${to === '/lessons' ? link(...KEPT) : link(`${KEPT[0]}?${new URLSearchParams({ to })}`, KEPT[1])}</p>
<p>You need to be 13 or older. Google may show the address of this website in place of its name.</p>
${inApp ? html`<p>If Google says no in this app, open this page in Safari or Chrome.</p>` : ''}`,
  acts: signInButton(to),
});

export const notSignedIn = ({ to, why }) => ({ title: 'You are not signed in', body: html`<p>${why}</p>`, acts: signInButton(to) });

const KINDS = { lesson: 'Lesson', 'practice set': 'Practice', test: 'Test' };
/** lessons: as the database gives them. zone: the time zone of the student's browser, as Cloudflare tells it. */
export function lessons({ all, zone = 'UTC' }) {
  let day;
  try {
    day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: zone });
  } catch {
    day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  }
  const row = ({ id, title, kind, made }) => html`<li><div><a href="/l/${id}">${title}</a><span>${KINDS[kind]}, ${day.format(made)}</span></div><a class="drop" href="/l/${id}/delete" aria-label="Delete ${title}">Delete</a></li>`;
  return {
    title: 'My lessons',
    body: all.length ? html`<ul>${all.map(row)}</ul>` : html`<p>There is nothing here yet. Ask Claude to teach you something. Then open the link that comes with the lesson, and it stays here.</p>`,
    corner: change('/signout', 'Sign out'),
    under: [link(...KEPT), link('/account/delete', 'Delete my account')],
  };
}

export const theirs = ({ to }) => ({
  title: 'This lesson belongs to another account',
  body: html`<p>A lesson belongs to the first account that opens it. If you have another Google account, it may be in that one.</p>
<p>If someone gave you this link, ask Claude for a lesson of your own.</p>`,
  acts: [main(signInAt(to), 'Sign in with another account'), beside(...MINE)],
});

/** again: the address that looks for it once more, where it is one a lesson can have. */
export const noLesson = ({ again } = {}) => ({
  title: 'There is no lesson here',
  body: html`<p>A new lesson waits at its link for one day. Once you open it, it stays in your lessons until you delete it.</p>
<p>If you got the link just now, wait a minute and try again. If that doesn’t help, ask Claude to make the lesson again.</p>`,
  acts: again ? [main(again, 'Try again'), beside(...MINE)] : main(...MINE),
});

export const full = ({ most }) => ({
  title: 'Your lessons are full',
  body: html`<p>You have ${most} lessons, and that is the most an account can hold. Delete one you don’t need, then open this link again. The lesson waits here for one day after it was made.</p>`,
  acts: main(...MINE),
});

/** again: the address that tries it once more. asked: they wanted something changed, and nobody can say whether it was. */
export const tryAgain = ({ again, asked }) => ({
  title: 'This didn’t work just now',
  body: html`<p>Something on our side isn’t answering. ${asked ? 'What you asked for may not be done yet.' : 'Your lessons are safe.'} Wait a minute, then try again.</p>`,
  acts: main(again, 'Try again'),
});

export const notFromHere = () => ({ title: 'This didn’t come from our page', body: html`<p>So nothing was changed. Go to your lessons and press the button there.</p>`, acts: main(...MINE) });
export const wrongWay = () => ({ title: 'There is nothing to see here', body: html`<p>Your lessons are on another page.</p>`, acts: main(...MINE) });

export const askDeleteLesson = ({ id, title }) => ({
  title: 'Delete this lesson?',
  body: html`<p class="named">${title}</p><p>Its link will no longer open it, and you can’t get it back.</p>`,
  acts: [main('/lessons', 'Keep it'), change(`/l/${id}/delete`, 'Delete it')],
});
export const askDeleteAccount = () => ({
  title: 'Delete your account?',
  body: html`<p>This deletes your account and all your lessons at once. You can’t get them back.</p>`,
  acts: [main('/lessons', 'Keep my account'), change('/account/delete', 'Delete my account')],
});
export const deleted = () => ({ title: 'Your account is deleted', body: html`<p>Your lessons are gone too. You can close this page. If you come back one day, sign in and start again.</p>` });

/**
 * to: where the student came from, to go back to. sessionDays: how long a browser stays signed in. takenDays: how long the number of a
 * lesson is kept at least from the day it was first opened. researchDays: how long research is kept (src/kv-store.js).
 */
export const privacy = ({ to, sessionDays, takenDays, researchDays }) => ({
  title: 'What we keep',
  body: html`<p>Visualize makes lessons with Claude. To learn in the chat you need no account. To open a lesson at its link, you sign in with Google.</p>
<h2>What is kept</h2>
<p>A number that Google gives us, which stands for you, and the day you first signed in. We use the number to find your lessons again, and for nothing else.</p>
<p>Your lessons, with their questions and answers and the day you opened each one. A lesson made from your own notes holds what your notes teach.</p>
<p>One line for each browser you are signed in with. In that browser, one cookie says that it is you.</p>
<h2>What is not kept</h2>
<p>Your name, your email address and your password. Google doesn’t give them to us. We also don’t get what you answer in a lesson.</p>
<h2>Where it is</h2>
<p>The website runs at Cloudflare. A new lesson waits there until you open it. Your account and your lessons are in a database at Neon. Google does the signing in, so Google knows that you signed in here.</p>
<p>No other student can open your lessons. Whoever runs this website can read what is in its database.</p>
<p>A lesson can load photos from Wikimedia Commons, and tools such as Python from jsDelivr and Google. Like every website you open, they and Cloudflare see your internet address. We don’t keep it, and we tell them nothing else about you.</p>
<h2>How long</h2>
<p>Your lessons stay until you delete them. A new lesson that nobody opens is gone after one day. A browser stays signed in for ${sessionDays} days, or until you sign out. The research behind a lesson stays at Cloudflare for ${researchDays} days, and we don’t note whose it is.</p>
<h2>How to delete it</h2>
<p>In ${link(...MINE)} you can delete one lesson, or your account with everything in it. It is gone from the website at once. Neon can look back a few hours to mend mistakes, so it holds what you deleted for some hours more.</p>
<p>The research behind a lesson is not in your account, so you can’t delete it. It goes by itself after ${researchDays} days. For a lesson made from your own notes it holds what your notes say.</p>
<p>When you open a lesson for the first time, we note its number for at least ${takenDays} days, also if you delete the lesson. That way nobody else can open its link. The number says nothing about you. It goes when someone next signs in here after that. So does the line of a browser whose ${sessionDays} days are over.</p>
<h2>Children</h2>
<p>Accounts are not for children under 13.</p>
<h2>Questions</h2>
<p>Write to us on <a href="${ISSUES}">our page at GitHub</a>. Everyone can read what is written there.</p>`,
  acts: to === MINE[0] ? main(...MINE) : main(to, 'Back to the lesson'),
});
