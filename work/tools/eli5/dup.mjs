// Which descriptions of teach's schema cost the most, all their copies together.
const W = '/home/user/work/wt/eli5';
const { z } = await import(`${W}/node_modules/zod/index.js`);
const { lessonSchema } = await import(`${W}/src/lesson/schema.js`);
const json = z.toJSONSchema(lessonSchema, { target: 'draft-2020-12', io: 'input' });
const n = new Map();
const walk = (v) => {
  if (!v || typeof v !== 'object') return;
  if (typeof v.description === 'string') n.set(v.description, (n.get(v.description) ?? 0) + 1);
  for (const x of Object.values(v)) walk(x);
};
walk(json);
const all = [...n].map(([d, c]) => [c * d.length, c, d]).sort((a, b) => b[0] - a[0]);
console.log('schema', JSON.stringify(json).length, 'descriptions', all.reduce((a, [t]) => a + t, 0));
for (const [t, c, d] of all) console.log(t, `${c}x`, d);
