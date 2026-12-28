// The hosted Visualize server on Cloudflare Workers. Same routes and tools as the Node server (src/web.js), and besides them the
// students' accounts (accounts.js). Research briefs live in Workers KV, and the lesson page and the pictures in 3D are taken in
// ahead of time (npm run build:worker), since a Worker cannot read files.
//
// The 3D models of the pictures are files beside the code, not in it: a Worker's code may only be so large, and few lessons need one.
//
// Bindings (wrangler.toml): LEARN_KV, a KV namespace; ASSETS, the files in worker/assets. Variables: LEARN_KEEP_DAYS (30).
// Secrets, for accounts: DATABASE_URL, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Where one is missing there are no accounts.
import { createApp } from './app.js';
import * as built from './lesson-page.js';

let app;
let boundTo;

export default {
  async fetch(request, env, ctx) {
    if (!env.LEARN_KV) return new Response('The LEARN_KV binding is missing: see wrangler.toml.\n', { status: 500 });
    // One app per isolate, made again only if the binding object changes.
    if (!app || boundTo !== env.LEARN_KV) {
      app = createApp(env, built);
      boundTo = env.LEARN_KV;
    }
    return app(request, (work) => ctx.waitUntil(work));
  },
};
