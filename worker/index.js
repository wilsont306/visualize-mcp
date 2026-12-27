// The hosted learn MCP server on Cloudflare Workers. Same routes and tools as the Node server (src/web.js); research
// briefs live in Workers KV, and the lesson page and the pictures in 3D are taken in ahead of time (npm run build:worker),
// since a Worker cannot read files.
//
// Bindings (wrangler.toml): LEARN_KV, a KV namespace. Variables: LEARN_KEEP_DAYS (30).
import { createWebApp } from '../src/web.js';
import { kvStore } from '../src/kv-store.js';
import { LESSON_PAGE, ADDRESSES, MODELS, PICTURES } from './lesson-page.js';

let app;
let boundTo;

export default {
  async fetch(request, env) {
    if (!env.LEARN_KV) return new Response('The LEARN_KV binding is missing: see wrangler.toml.\n', { status: 500 });
    // One app per isolate, made again only if the binding object changes.
    if (!app || boundTo !== env.LEARN_KV) {
      app = createWebApp({ store: kvStore(env.LEARN_KV, { days: Number(env.LEARN_KEEP_DAYS) || 30 }), page: () => LESSON_PAGE, addresses: ADDRESSES, pictures: PICTURES, models: MODELS });
      boundTo = env.LEARN_KV;
    }
    return app.fetch(request);
  },
};
