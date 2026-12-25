// general words in the texts of the lessons and briefs (all prose fields)
import { readFileSync, existsSync } from 'node:fs';
import { everyday } from './plain.js';
const S = '/home/user/work';
const files = [
  ...['balisong-y2k', 'quicksort', 'python-basics'].map((n) => `${S}/wt/next/docs/examples/${n}.json`),
  ...['sn2', 'cell', 'sort', 'area', 'pyramid', 'salt'].flatMap((n) => [`${S}/lessons/${n}/lesson.json`, `${S}/lessons/${n}/brief.json`]),
  ...['bowline', 'joins', 'tides'].flatMap((n) => [`${S}/improve/make/${n}/lesson.json`, `${S}/improve/make/${n}/research.json`]),
];
const n = new Map();
for (const f of files) {
  if (!existsSync(f)) continue;
  JSON.parse(readFileSync(f, 'utf8'), (k, v) => {
    if (typeof v === 'string' && !/^(id|type|kind|code|url|file|license|tone|shape|diagram|on|side|unit|solution)$/.test(k)) {
      for (const m of v.replace(/`[^`]*`/g, ' ').matchAll(/(?<![\p{L}\d_.\/-])\p{Ll}\p{L}+/gu)) if (!everyday(m[0])) n.set(m[0], (n.get(m[0]) ?? 0) + 1);
    }
    return v;
  });
}
console.log(n.size, [...n].sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w}${c > 1 ? ' ' + c : ''}`).join(', '));
