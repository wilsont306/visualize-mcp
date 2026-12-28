// The Worker of the repository as it is, with the 3D models read from its own KV namespace in place of Workers assets: assets go up with a
// short-lived key of their own, which the key store of a cloud session replaces. wrangler deploy from a computer needs none of this.
import worker from '../../worker/index.js';

const RELEASE = '0.8.0';
const stored = (kv) => ({
  async fetch(address) {
    const id = new URL(address).pathname.match(/^\/models\/([a-z0-9-]+)\.json$/)?.[1];
    const text = id && await kv.get(`model:${RELEASE}:${id}`, { cacheTtl: 86400 });
    return text ? new Response(text, { headers: { 'content-type': 'application/json' } }) : new Response(null, { status: 404 });
  },
});
export default { fetch: (request, env, context) => worker.fetch(request, env.LEARN_KV ? { ...env, ASSETS: stored(env.LEARN_KV) } : env, context) };
