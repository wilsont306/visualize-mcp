// A lesson on a page of its own, at the address Claude gives with it (/l/<id>): the page a chat gets, with the lesson and the 3D
// models of its pictures baked in, as in the file that a server on the student's own computer writes. accounts.js says who may
// have it. This file says what the page may do.
//
// What is in a lesson comes from anyone's Claude, and the student's own code runs on its page. So the page is never on the
// server's own origin: its policy has a sandbox that gives it none. To the browser it is a stranger to the pages of the account.
// It can't use the session, read another lesson, or send anything in the student's name. Its way to My lessons is a link as on any
// page: the browser goes there itself, and the code stays behind.
import { bakeParams } from '../src/bake.js';
import { randomHex } from '../src/learn.js';
import { COMMONS } from '../src/media/commons.js';
import { PYTHON } from '../src/page/python.js';
import { TRACKER } from '../src/page/tracker.js';

const bytes = (text) => new TextEncoder().encode(text);

// The page's own scripts and styles, each by its hash. They take a while to work out, so the Worker gets them with its page,
// from when it was built.
export async function pageHashes(html) {
  const hash = async ([, code]) => `'sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(code)))))}'`;
  const [scripts, styles] = await Promise.all([/<script[^>]*>([^]*?)<\/script>/g, /<style>([^]*?)<\/style>/g].map((tag) => Promise.all([...html.matchAll(tag)].map(hash))));
  return { scripts, styles };
}

// What a page may run and load: its own code, and what a lesson in a chat may load too (DOMAINS in learn.js), here down to the
// folder. Python runs in a worker, which the page makes itself, and the clips a student compares stay in the browser. Its
// scripts are known by their hashes, and the lesson, which is written into each page anew, by the nonce. The sandbox lets it run
// them and open a new tab, for a source or for a question to Claude, and nothing else.
const FOLDERS = [PYTHON.base, new URL('.', TRACKER.lib).href].join(' ');
const policy = ({ scripts, styles }, nonce) =>
  [
    'sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox',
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

/**
 * Makes the answer with a lesson's page. page is the lesson page without a lesson, and hashes what pageHashes says of it. body is
 * the lesson as pending.js keeps it, and models its 3D models, each as text by its name.
 */
export function lessonPages({ page, hashes }) {
  // The page before and after the lesson, once for all requests: it is 4 MB, and all the same for each.
  const at = page.indexOf('<script');
  let parts;
  return function lessonPage(body, models) {
    parts ??= [page.slice(0, at), page.slice(at)].map(bytes);
    const nonce = randomHex(16);
    const [before, after] = parts;
    const lesson = bytes(bakeParams(body, { models, home: '/lessons', nonce }));
    // One after the other: to put them into one piece of 4 MB would take most of the time.
    const whole = new ReadableStream({
      start(out) {
        for (const part of [before, lesson, after]) out.enqueue(part);
        out.close();
      },
    });
    return new Response(whole, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': policy(hashes, nonce),
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'x-robots-tag': 'noindex, nofollow',
        'permissions-policy': 'camera=(), microphone=(), geolocation=()',
        'cache-control': 'no-store',
      },
    });
  };
}
