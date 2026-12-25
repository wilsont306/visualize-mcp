import { readFileSync, existsSync } from 'node:fs';
import { hard } from './plain.js';
const S = '/home/user/work';
const files = process.argv.length > 2 ? process.argv.slice(2) : [
  ...['balisong-y2k', 'quicksort', 'python-basics'].map((n) => `${S}/wt/next/docs/examples/${n}.json`),
  ...['sn2', 'cell', 'sort', 'area', 'pyramid', 'salt'].map((n) => `${S}/lessons/${n}/lesson.json`),
  ...['bowline', 'joins', 'tides'].map((n) => `${S}/improve/make/${n}/lesson.json`),
];
for (const f of files) {
  const it = JSON.parse(readFileSync(f, 'utf8'));
  const lesson = it.lesson ?? it;
  const dir = f.replace(/\/[^/]*$/, '');
  let brief = it.research;
  for (const n of ['brief.json', 'research.json']) if (!brief && existsSync(`${dir}/${n}`)) brief = JSON.parse(readFileSync(`${dir}/${n}`, 'utf8'));
  const { trail, found } = hard(lesson, { brief: brief?.research ?? brief, min: Number(process.env.MIN ?? 3), useBrief: !process.env.NOBRIEF });
  console.log(`\n== ${f.replace(S, '')}\n  ${trail.join('\n  ')}\n  HARD: ${found.flatMap((x) => x.reasons.filter((r) => /before/.test(r)).map((r) => `${r} @${x.at}`)).join('; ')}`);
}
