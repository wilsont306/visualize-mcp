// Which words of the lessons the list does not cover, with how often and where.
import { execFileSync } from 'node:child_process';
import { everyday } from './proto.mjs';
const S = '/home/user/work';
const files = [
  ...['balisong-y2k', 'quicksort', 'python-basics'].map((n) => `${S}/wt/next/docs/examples/${n}.json`),
  ...['sn2', 'cell', 'sort', 'area', 'pyramid', 'salt'].map((n) => `${S}/lessons/${n}/lesson.json`),
  ...['bowline', 'joins', 'tides'].map((n) => `${S}/improve/make/${n}/lesson.json`),
];
for (const f of files) {
  const out = execFileSync('node', ['dump.mjs', f], { encoding: 'utf8' }).split('\n').filter((l) => /^[TA] /.test(l) && !/\.(code|solution): /.test(l));
  const seen = new Map();
  for (const l of out) {
    const text = l.replace(/^[TA] \S+(?: \([^)]*\))?: /, '').replace(/`[^`]*`/g, ' ');
    for (const m of text.matchAll(/[\p{L}][\p{L}\p{M}]*(?:[’'][\p{L}]+)?/gu)) {
      const w = m[0];
      const start = m.index === 0 || /[.!?:“"]\s*$/.test(text.slice(0, m.index));
      if (/\p{Lu}/u.test(w.slice(start ? 1 : 0))) continue;
      if (everyday(w)) continue;
      const k = w.toLowerCase();
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
  }
  console.log(`\n${f.replace(S, '')}\n  ${[...seen].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w}${n > 1 ? ` ${n}` : ''}`).join(', ')}`);
}
