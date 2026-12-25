import { COMMONS } from './media/commons.js';

// Cloudflare Workers KV: each brief under its id, dropped by KV itself after the days it is kept. KV is eventually
// consistent across locations, but a brief is read back by the same person soon after, nearly always in the same one.
export function kvStore(kv, { days = 30 } = {}) {
  const expirationTtl = Math.max(60, Math.round(days * 24 * 60 * 60));
  return {
    saveBrief: (id, brief) => kv.put(`brief:${id}`, JSON.stringify(brief), { expirationTtl }),
    loadBrief: async (id) => (await kv.get(`brief:${id}`, 'json')) ?? null,
    // What Wikimedia Commons said about a photo, by file name.
    savePhoto: (name, facts) => kv.put(`photo:${name}`, JSON.stringify(facts), { expirationTtl: COMMONS.days * 24 * 60 * 60 }),
    loadPhoto: async (name) => (await kv.get(`photo:${name}`, 'json')) ?? null,
  };
}
