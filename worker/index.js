// The hosted Visualize server on Cloudflare Workers. Same routes and tools as the Node server (src/web.js); research
// briefs and lessons live in Workers KV, and the lesson page and the pictures in 3D are taken in ahead of time (npm run build:worker),
// since a Worker cannot read files.
//
// The 3D models of the pictures are files beside the code, not in it: a Worker's code may only be so large, and few lessons need one.
//
// Bindings (wrangler.toml): LEARN_KV, a KV namespace; ASSETS, the files in worker/assets. Variables: LEARN_KEEP_DAYS (30).
import { createWebApp } from '../src/web.js';
import { kvStore } from '../src/kv-store.js';
import { LESSON_PAGE, ADDRESSES, HASHES, MODEL_IDS, PICTURES } from './lesson-page.js';

const modelsIn = (assets) => Object.fromEntries((assets ? MODEL_IDS : []).map((id) => [id, async () => {
  const answer = await assets.fetch(`https://assets.local/models/${id}.json`);
  if (!answer.ok) throw new Error(`The model of ${id} is not there: ${answer.status}`);
  return answer.text();
}]));

let app;
let boundTo;

export default {
  async fetch(request, env) {
    if (!env.LEARN_KV) return new Response('The LEARN_KV binding is missing: see wrangler.toml.\n', { status: 500 });
    // One app per isolate, made again only if the binding object changes.
    if (!app || boundTo !== env.LEARN_KV) {
      app = createWebApp({ store: kvStore(env.LEARN_KV, { days: Number(env.LEARN_KEEP_DAYS) || 30 }), page: () => LESSON_PAGE, addresses: ADDRESSES, hashes: HASHES, pictures: PICTURES, models: modelsIn(env.ASSETS) });
      boundTo = env.LEARN_KV;
    }
    return app.fetch(request);
  },
};
