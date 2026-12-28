// A lesson on a page of its own, behind a link: GET /l/<id> on the hosted server. For a student whose chat doesn't show the
// lesson, and to open it again. It is the page a chat gets, with the lesson and the 3D models of its pictures baked in, as in
// the file that a server on the student's own computer writes.
//
// The id is all that opens a lesson. So nothing here lists lessons, counts visits or keeps who came, and the page tells no
// other site its address.
import { bakeParams } from './bake.js';
import { randomHex } from './learn.js';
import { COMMONS } from './media/commons.js';
import { PYTHON } from './page/python.js';
import { TRACKER } from './page/tracker.js';

const bytes = (text) => new TextEncoder().encode(text);

// A program that makes links of plain text may take the full stop or the bracket after one along.
const ID = /^([0-9a-f]{32})[.,)]?$/;

// The page's own scripts and styles, each by its hash. They take a while to work out, so a Worker gets them with its page,
// from when it was built.
export async function pageHashes(html) {
  const hash = async ([, code]) => `'sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(code)))))}'`;
  const [scripts, styles] = await Promise.all([/<script[^>]*>([^]*?)<\/script>/g, /<style>([^]*?)<\/style>/g].map((tag) => Promise.all([...html.matchAll(tag)].map(hash))));
  return { scripts, styles };
}

// What a page may run and load: its own code, and what a lesson in a chat may load too (DOMAINS in learn.js), here down to the
// folder. Python runs in a worker, which the page makes itself, and the clips a student compares stay in the browser. Its
// scripts are known by their hashes, and the lesson, which is written into each page anew, by the nonce.
const FOLDERS = [PYTHON.base, new URL('.', TRACKER.lib).href].join(' ');
const policy = ({ scripts, styles }, nonce) =>
  [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' ${scripts.join(' ')} 'wasm-unsafe-eval' ${FOLDERS}`,
    `style-src ${styles.join(' ')}`,
    `img-src ${COMMONS.domains.join(' ')}`,
    `connect-src ${FOLDERS} ${Object.values(TRACKER.models).join(' ')}`,
    'worker-src blob:',
    'media-src blob:',
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');

const headers = (allowed, keep) => ({
  'content-type': 'text/html; charset=utf-8',
  'content-security-policy': allowed,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
  'permissions-policy': 'camera=(self), microphone=(), geolocation=()',
  'cache-control': keep,
});

// A page that says why there is no lesson. It is not kept: the lesson may be there when the page loads again.
function notice(status, title, lines, bare) {
  const nonce = randomHex(16);
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style nonce="${nonce}">:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:34rem;margin:20vh auto 0;padding:0 1.25rem}h1{font-size:1.375rem;line-height:1.3}</style></head>
<body><h1>${title}</h1>${lines.map((line) => `<p>${line}</p>`).join('')}</body></html>`;
  return new Response(bare ? null : page, { status, headers: headers(`default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, 'no-store') });
}

/**
 * Answers a request for a lesson by what its address ends in: the page; or a few plain words, with 404 where there is no such
 * lesson, or no longer, and 503 where the store fails. store.loadLesson(id) has the lessons (learn.js keeps them there), page() and
 * hashes are the lesson page and what pageHashes says of it, and modelsOf(lesson) the 3D models it needs.
 */
export function lessonPages({ store, page, hashes, modelsOf, log }) {
  let made;
  // The page before and after the lesson, once for all requests: it is 4 MB, and all the same for each.
  const parts = () =>
    (made ??= Promise.resolve(page())
      .then(async (html) => {
        const at = html.indexOf('<script');
        return { before: bytes(html.slice(0, at)), after: bytes(html.slice(at)), hashes: hashes ?? (await pageHashes(html)) };
      })
      .catch((err) => {
        made = undefined;
        throw err;
      }));

  return async function answer(last, { bare = false } = {}) {
    const [, id] = last.match(ID) ?? [];
    let kept = null;
    try {
      kept = id ? await store.loadLesson(id) : null;
    } catch (err) {
      log(`A lesson could not be read: ${err.stack ?? err}`);
      return notice(503, 'This lesson can’t be opened right now', ['Wait a minute, then load the page again.'], bare);
    }
    if (!kept) {
      const days = store.keeps?.days;
      return notice(404, 'There is no lesson here', [`${days ? `A lesson’s link works for ${days === 1 ? 'one day' : `${days} days`}. ` : ''}This one is over, or a part of the link is missing.`, 'If you got the link just now, wait a minute and load the page again. Or ask Claude to make the lesson again.'], bare);
    }
    const { before, after, hashes: own } = await parts();
    const nonce = randomHex(16);
    const answer = headers(policy(own, nonce), 'private, max-age=3600');
    if (bare) return new Response(null, { headers: answer });
    // Without its models, the page draws the pictures in plain 3D.
    const models = await modelsOf(kept.lesson).catch((err) => (log(`A lesson's 3D models did not come: ${err.message}`), {}));
    const lesson = bytes(bakeParams(kept, models, nonce));
    // One after the other: to put them into one piece of 4 MB would take most of the time.
    const whole = new ReadableStream({
      start(out) {
        for (const part of [before, lesson, after]) out.enqueue(part);
        out.close();
      },
    });
    return new Response(whole, { headers: answer });
  };
}
