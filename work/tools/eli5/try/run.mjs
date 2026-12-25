import { readFileSync, existsSync } from 'node:fs';
import { hard } from './plain.js';
const S = '/home/user/work';
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const useBrief = !process.argv.includes('--no-brief');
const files = names.length ? names : [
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
  brief = brief?.research ?? brief;
  const { english, found } = hard(lesson, { brief, useBrief });
  console.log(`\n== ${f.replace(S, '')} (${english ? 'English' : 'other'}): ${found.length}`);
  for (const x of found) console.log(`- ${x.at}: “${x.sentence}”\n    ${x.reasons.join(' | ')}`);
}
