import { photoMemory } from './media/commons.js';

// Cloudflare Workers KV: each brief under its id, dropped by KV itself after the days it is kept. KV is eventually
// consistent across locations, but a brief is read back by the same person soon after, nearly always in the same one.
export function kvStore(kv, { days = 30 } = {}) {
  const expirationTtl = Math.max(60, Math.round(days * 24 * 60 * 60));
  return {
    ...photoMemory(), // not in KV: see there
    keeps: { days, where: 'on the server, under an id nobody can guess' },
    saveBrief: (id, brief) => kv.put(`brief:${id}`, JSON.stringify(brief), { expirationTtl }),
    loadBrief: async (id) => (await kv.get(`brief:${id}`, 'json')) ?? null,
  };
}
