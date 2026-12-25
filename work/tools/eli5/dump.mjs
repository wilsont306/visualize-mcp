// Prints every text of a lesson by its path, with T (teaches) or A (asks) in front.
import { readFile } from 'node:fs/promises';
const file = process.argv[2];
const only = process.argv[3]; // T or A
const lesson = JSON.parse(await readFile(file, 'utf8'));
const L = lesson.lesson ?? lesson;
const out = [];
const put = (k, path, t) => { if (t !== undefined && t !== null) out.push([k, path, t]); };
put('A', 'topic', L.topic); put('A', 'goal', L.goal);
if (L.image) { put('T', 'image.caption', L.image.caption); put('-', 'image.alt', L.image.alt); }
(L.keyPoints ?? []).forEach((t, i) => put('T', `keyPoints[${i}]`, t));
const q = (p, x) => {
  put('A', `${p}.q`, x.q);
  (x.options ?? []).forEach((o, i) => put('A', `${p}.options[${i}]${i === x.answer ? '*' : ''}`, o));
  (x.items ?? []).forEach((o, i) => put('A', `${p}.items[${i}]`, o));
  if (x.accept) put('A', `${p}.accept`, x.accept.join(' | '));
  if (typeof x.answer === 'number' && !x.options) put('A', `${p}.answer`, `${x.answer} ${x.unit ?? ''}`);
  (x.why ?? []).forEach((o, i) => put('T', `${p}.why[${i}]`, o));
  (x.wrong ?? []).forEach((o, i) => put('T', `${p}.wrong[${i}] (${o.answer})`, o.why));
  put('T', `${p}.because`, x.because); put('T', `${p}.hint`, x.hint);
  (x.solution ?? []).forEach?.((o, i) => put('T', `${p}.solution[${i}]`, o));
  if (x.again) q(`${p}.again`, x.again);
};
L.blocks.forEach((b, i) => {
  const p = `[${i}:${b.id}]`;
  out.push(['#', p, `${b.type} | ${b.title ?? ''}`]);
  put('T', `${p}.summary`, b.summary);
  (b.ask ?? []).forEach((t, k) => put('A', `${p}.ask[${k}]`, t));
  if (b.type === 'note') { put('T', `${p}.text`, b.text); }
  if (b.image) { put('T', `${p}.image.caption`, b.image.caption); put('-', `${p}.image.alt`, b.image.alt); }
  if (b.type === 'diagram') { put('T', `${p}.text`, b.text); put('-', `${p}.labels`, (b.labels ?? []).map((l) => l.text).join(' | ')); }
  if (b.type === 'steps') { b.items.forEach((s, k) => { for (const f of ['text', 'tip', 'mistake', 'why']) put('T', `${p}.items[${k}].${f}`, s[f]); if (s.image) { put('T', `${p}.items[${k}].image.caption`, s.image.caption); put('-', `${p}.items[${k}].image.alt`, s.image.alt); } }); if (b.tries) put('A', `${p}.tries.what`, b.tries.what); }
  if (b.type === 'cycle') b.stages.forEach((s, k) => { put('-', `${p}.stages[${k}].name`, s.name); put('T', `${p}.stages[${k}].text`, s.text); });
  if (b.type === 'compare') { put('-', `${p}.columns`, b.columns.join(' | ')); b.rows.forEach((r, k) => { put('-', `${p}.rows[${k}].aspect`, r.aspect); r.cells.forEach((c, m) => put('T', `${p}.rows[${k}].cells[${m}]`, c)); }); }
  if (b.type === 'flashcards') b.cards.forEach((c, k) => { put('A', `${p}.cards[${k}].front`, c.front); put('T', `${p}.cards[${k}].back`, c.back); });
  if (b.type === 'quiz') b.questions.forEach((x, k) => q(`${p}.questions[${k}]`, x));
  if (b.type === 'practice') b.problems.forEach((x, k) => q(`${p}.problems[${k}]`, x));
  if (b.type === 'rig') { put('-', `${p}.parts`, b.parts.map((x) => x.id).join(' | ')); b.keyframes.forEach((f, k) => put('T', `${p}.keyframes[${k}].caption (t ${f.t})`, f.caption)); }
  if (b.type === 'footage') (b.checkpoints ?? []).forEach((c, k) => { put('-', `${p}.checkpoints[${k}].name`, c.name); put('T', `${p}.checkpoints[${k}].what`, c.what); });
  if (b.type === 'code') { put('A', `${p}.prompt`, b.prompt); put('A', `${p}.code`, `\n${b.code}`); if (b.solution) put('A', `${p}.solution`, `\n${b.solution}`); put('T', `${p}.hint`, b.hint); (b.notes ?? []).forEach((n, k) => put('T', `${p}.notes[${k}] (line ${n.line})`, n.text)); (b.also ?? []).forEach((a, k) => (a.differs ?? []).forEach((d, m) => put('T', `${p}.also[${k}:${a.language}].differs[${m}]`, d.text))); }
});
for (const [k, p, t] of out) if (!only || k === only || k === '#') console.log(`${k} ${p}: ${t}`);
