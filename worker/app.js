// The Worker's parts put together, from its bindings and its settings (index.js) and the page built ahead of time.
import { kvStore } from '../src/kv-store.js';
import { pictureStock } from '../src/lesson/pictures.js';
import { createWebApp } from '../src/web.js';
import { createAccounts } from './accounts.js';
import { database } from './database.js';
import { google } from './google.js';
import { lessonPages } from './link.js';
import { pendingLessons } from './pending.js';

const modelsIn = (assets, ids) => Object.fromEntries((assets ? ids : []).map((id) => [id, async () => {
  const answer = await assets.fetch(`https://assets.local/models/${id}.json`);
  if (!answer.ok) throw new Error(`The model of ${id} is not there: ${answer.status}`);
  return answer.text();
}]));

/**
 * The server as a function that answers a request. later(work) is given what may go on after the answer. built is
 * worker/lesson-page.js, as scripts/build-worker.js writes it.
 *
 * There are accounts only where all three of their settings are there. Without them a lesson comes in the chat and nowhere else: no
 * address in the reply, nothing kept of it, and the addresses of accounts.js don't exist.
 */
export function createApp(env, { LESSON_PAGE, ADDRESSES, HASHES, PICTURES, MODEL_IDS }, log = (msg) => console.error(`[learn-mcp] ${msg}`)) {
  const { LEARN_KV, ASSETS, LEARN_KEEP_DAYS, DATABASE_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env;
  const store = kvStore(LEARN_KV, { days: Number(LEARN_KEEP_DAYS) || 30 });
  const models = modelsIn(ASSETS, MODEL_IDS);
  const web = (kept) => createWebApp({ store: kept, page: () => LESSON_PAGE, addresses: ADDRESSES, pictures: PICTURES, models, log });
  if (!(DATABASE_URL && GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET)) return web(store).fetch;

  const pending = pendingLessons(LEARN_KV);
  const app = web({ ...store, keepLesson: pending.keep });
  const accounts = createAccounts({
    database: database(DATABASE_URL),
    pending,
    providers: { google: google({ id: GOOGLE_CLIENT_ID, secret: GOOGLE_CLIENT_SECRET }) },
    lessonPage: lessonPages({ page: LESSON_PAGE, hashes: HASHES }),
    modelsOf: pictureStock(PICTURES, models).modelsOf,
    researchDays: store.keeps.days,
    log,
  });
  return async (request, later) => (await accounts(request, later)) ?? app.fetch(request);
}
