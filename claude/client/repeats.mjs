// How much of what teach and practice answered in my chat (the four tasks) had I read word for word before?
import { readFileSync } from 'node:fs';
const rows = readFileSync('logs/head-calls.jsonl', 'utf8').trim().split('\n').map(JSON.parse).filter((r) => ['a', 'b', 'c', 'd'].includes(r.tag) && !r.isError);
const parts = (t) => t.split(/\n|(?<=[.!?:]) /).map((s) => s.trim()).filter((s) => s.length > 20);
const inst = readFileSync('logs/head/instructions.txt', 'utf8'); const seen = new Set(parts(inst)); const instructions = new Set(parts(inst));
let all = 0, again = 0, tutor = 0, tutorIn = 0;
for (const r of rows) { const j = JSON.parse(readFileSync(`logs/head/${String(r.n).padStart(3, '0')}-${r.name}.json`, 'utf8')); const t = j.result.content.map((c) => c.text ?? '').join('\n'); const mine = parts(t);
  if (/teach|practice/.test(r.name)) { all += t.length; again += mine.filter((s) => seen.has(s)).reduce((a, s) => a + s.length + 1, 0); const line = t.split('\n').find((l) => /^Tutor, don't lecture/.test(l)); if (line && !tutor) { tutor = line.length; tutorIn = parts(line).filter((s) => instructions.has(s)).reduce((a, s) => a + s.length + 1, 0); } }
  for (const s of mine) seen.add(s); }
console.log({ repliesOfTeachAndPractice: all, readBeforeWordForWord: again, tutorLine: tutor, ofItInTheInstructions: tutorIn });
