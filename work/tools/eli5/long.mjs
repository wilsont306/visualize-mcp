// stats.mjs files…: how long the sentences of the teaching texts are, by lesson.
import { execFileSync } from 'node:child_process';
const S = '/home/user/work';
const files = process.argv.slice(2).length ? process.argv.slice(2) : [
  ...['balisong-y2k', 'quicksort', 'python-basics'].map((n) => `${S}/wt/next/docs/examples/${n}.json`),
  ...['sn2', 'cell', 'sort', 'area', 'pyramid', 'salt'].map((n) => `${S}/lessons/${n}/lesson.json`),
  ...['bowline', 'joins', 'tides'].map((n) => `${S}/improve/make/${n}/lesson.json`),
];
for (const f of files) {
  const out = execFileSync('node', ['dump.mjs', f, 'T'], { encoding: 'utf8' }).split('\n').filter((l) => l.startsWith('T '));
  const lens = [];
  for (const l of out) {
    const text = l.replace(/^T \S+(?: \([^)]*\))?: /, '');
    for (const s of text.replace(/`[^`]*`/g, 'code').split(/(?<=[.!?…]["”’')\]]?)\s+(?=["“‘'(\[]?[\p{Lu}\d])/u)) {
      const n = (s.match(/[\p{L}][\p{L}\p{M}'’-]*/gu) ?? []).length;
      if (n) lens.push([n, s]);
    }
  }
  const v = lens.map(([n]) => n).sort((a, b) => a - b);
  const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  for (const [n, s] of lens.filter(([n]) => n > 18).sort((a, b) => b[0] - a[0])) console.log(f.replace(S, "").replace("/wt/next/docs/examples/", "").replace("/lesson.json", ""), n, s);
}
