// The Worker's parts put together, from its bindings and its settings (index.js) and the page built ahead of time.
//
// GOOGLE_CLIENT_SECRET has a second use: the sessions' cookies are sealed with it (accounts.js), so that the owner has no fourth
// secret to make. With a new one, students sign in again.
import { kvStore } from '../src/kv-store.js';
import { pictureStock } from '../src/lesson/pictures.js';
import { createWebApp } from '../src/web.js';
import { createAccounts } from './accounts.js';
import { database } from './database.js';
import { google } from './google.js';
import { lessonPages } from './link.js';
import { pendingLessons } from './pending.js';

const SECRETS = ['DATABASE_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];

const modelsIn = (assets, ids) => Object.fromEntries((assets ? ids : []).map((id) => [id, async () => {
  const answer = await assets.fetch(`https://assets.local/models/${id}.json`);
  if (!answer.ok) throw new Error(`The model of ${id} is not there: ${answer.status}`);
  return answer.text();
}]));

// What /privacy says without accounts, so that an owner who sets them up can tell this from a server that is too old for them.
const noAccounts = (missing) => new Response(`There are no accounts on this server yet. Missing: ${missing.join(', ')}.\n`, { status: 404 });

/**
 * The server as a function that answers a request. later(work) is given what may go on after the answer. built is
 * worker/lesson-page.js, as scripts/build-worker.js writes it.
 *
 * There are accounts only where all three of their settings are there. Without them a lesson comes in the chat and nowhere else: no
 * address in the reply, nothing kept of it, and the addresses of accounts.js don't exist.
 */
export function createApp(env, { LESSON_PAGE, ADDRESSES, HASHES, PICTURES, MODEL_IDS }, log = (msg) => console.error(`[learn-mcp] ${msg}`)) {
  const { LEARN_KV, ASSETS, LEARN_KEEP_DAYS } = env;
  // A space or a new line that came along when they were copied is no part of them.
  const { DATABASE_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = Object.fromEntries(SECRETS.map((name) => [name, env[name]?.trim()]));
  const store = kvStore(LEARN_KV, { days: Number(LEARN_KEEP_DAYS) || 30 });
  const models = modelsIn(ASSETS, MODEL_IDS);
  const web = (kept) => createWebApp({ store: kept, page: () => LESSON_PAGE, addresses: ADDRESSES, pictures: PICTURES, models, log });
  const missing = SECRETS.filter((name) => !env[name]?.trim());
  if (missing.length) {
    const { fetch } = web(store);
    return async (request) => (new URL(request.url).pathname === '/privacy' ? noAccounts(missing) : fetch(request));
  }

  const pending = pendingLessons(LEARN_KV);
  const app = web({ ...store, keepLesson: pending.keep });
  const accounts = createAccounts({
    database: database(DATABASE_URL),
    pending,
    providers: { google: google({ id: GOOGLE_CLIENT_ID, secret: GOOGLE_CLIENT_SECRET }) },
    sealedWith: GOOGLE_CLIENT_SECRET,
    lessonPage: lessonPages({ page: LESSON_PAGE, hashes: HASHES }),
    modelsOf: pictureStock(PICTURES, models).modelsOf,
    researchDays: store.keeps.days,
    log,
  });
  return async (request, later) => (await accounts(request, later)) ?? app.fetch(request);
}

/**
 * The app for env, from one request to the next: the same one until a setting is another, and then a new one. Cloudflare may give a
 * running copy of the Worker new secrets.
 */
export function appKeeper(built) {
  const from = ['LEARN_KV', 'LEARN_KEEP_DAYS', ...SECRETS];
  let app;
  let made;
  return (env) => {
    if (!app || from.some((name) => env[name] !== made[name])) {
      app = createApp(env, built);
      made = Object.fromEntries(from.map((name) => [name, env[name]]));
    }
    return app;
  };
}
