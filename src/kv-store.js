import { photoMemory } from './media/commons.js';

// Cloudflare Workers KV: each brief and each lesson under its id, dropped by KV itself after the days it is kept. KV is
// eventually consistent across locations: what was just written can take a minute to be found from another one. A brief is
// read back from the same one, nearly always, and the page that says a lesson isn't there says to try again (link.js).
export function kvStore(kv, { days = 30 } = {}) {
  const expirationTtl = Math.max(60, Math.round(days * 24 * 60 * 60));
  return {
    ...photoMemory(), // not in KV: see there
    keeps: { days, where: 'on the server, under ids nobody can guess' },
    saveBrief: (id, brief) => kv.put(`brief:${id}`, JSON.stringify(brief), { expirationTtl }),
    loadBrief: async (id) => (await kv.get(`brief:${id}`, 'json')) ?? null,
    keepLesson: (id, lesson) => kv.put(`lesson:${id}`, JSON.stringify(lesson), { expirationTtl }),
    loadLesson: async (id) => (await kv.get(`lesson:${id}`, 'json')) ?? null,
  };
}
