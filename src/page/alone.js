// A lesson opened as a page of its own (from the website, or the file on the student's disk) has no chat to send a
// question to. There a press opens it in Claude in a new tab, typed in and ready to send. That Claude has not seen the
// lesson, so the message says what it is about and what the step says. There is no page in here: lesson.js opens it.
import { ownName } from '../research/brief.js';
import { MESSAGE, clip, closed, quoted, fenced, sentences } from './asks.js';

export const LEAVES = 'Opens in Claude, in a new tab.';

// Claude's address for a new chat with this typed in, or null for a text too long for one: an address holds about 6,000
// characters and still fits where Claude puts it in another while the student signs in.
const LONGEST = 6000;
// A text as a part of an address, its brackets and apostrophes too: a program that makes links of plain text stops at one.
export const inAddress = (text) => encodeURIComponent(text).replace(/[!'()*]/g, (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`);
export function claudeAddress(text) {
  const address = `https://claude.ai/new?q=${inAddress(text)}`;
  return address.length <= LONGEST ? address : null;
}

// A message with the lesson's sources after it, for that Claude to check it against. First the web pages the lesson cites
// (cited: their ids), which it can open. Then what the student gave, which it can't see, so each part comes with what it
// says in short; then the other pages. As many go in as fit an address, or a message that is copied where the text by itself is
// too long for one, and the last line says how many did not.
export function withSources(text, sources, cited) {
  const order = (s) => (!s.url ? 1 : cited.has(s.id) ? 0 : 2);
  const room = claudeAddress(text) ? (t) => claudeAddress(t) !== null : (t) => t.length <= MESSAGE;
  const left = (n) => `\n(${n} more did not fit in here.)`;
  let [all, out] = [`${text}\n\nThese are the lesson’s sources.`, 0];
  for (const s of [...sources].sort((a, b) => order(a) - order(b))) {
    const [name, where] = [clip(s.title, 80), s.url ? ` (${s.url})` : ` (my ${ownName(s.type, [s.part])})`];
    const line = [!s.url && s.note && `${name}${where}. ${clip(s.note, 200)}`, `${name}${where}`].find((says) => says && room(`${all}\n- ${says}${left(sources.length)}`));
    if (line) all += `\n- ${line}`;
    else out += 1;
  }
  return out ? all + left(out) : all;
}

// What a step that teaches says, in short; null for one that asks, whose answers are not to go along.
const TEACHES = {
  note: (b) => [b.text],
  diagram: (b) => [b.text, b.labels?.length && `A drawing with ${b.labels.length > 1 ? 'the parts' : 'one part,'} ${b.labels.map((l) => l.text).join(', ')}.`],
  steps: (b) => b.items.map((s, i) => `${i + 1}. ${s.text}`),
  cycle: (b) => b.stages.map((s) => `${s.name}. ${s.text}`),
  compare: (b) => [`It compares ${b.columns.join(' | ')}.`, ...b.rows.map((r) => `${[r.aspect, ...r.cells].join(' | ')}.`)],
  rig: (b) => ['A 3D model of a move.', ...b.keyframes.map((k) => k.caption)],
};
function gist(b) {
  const says = TEACHES[b?.type]?.(b).filter(Boolean).join(' ');
  return says ? `This step says ${quoted(clip(says, 700))}` : null;
}
// The picture a question shows with its words, in short, or null. A name the page still hides is not told here either.
function pictured(q, drawing) {
  if (q.picture) return `It shows a picture in 3D, ${closed(quoted(clip(q.picture.caption, 200)))}`;
  if (q.image) return `It shows a photo, ${closed(quoted(clip(q.image.alt, 200)))}`;
  if (!drawing) return null;
  const names = (ids) => (drawing.labels ?? []).filter((l) => ids(l.on)).map((l) => (q.hide?.includes(l.on) ? 'one marked “?”' : quoted(l.text)));
  const [all, lit] = [names(() => true), names((id) => q.highlight?.includes(id))];
  return `It shows a drawing${drawing.title ? `, ${quoted(clip(drawing.title, 120))}` : ''}${all.length ? `${drawing.title ? ',' : ''} with ${all.length > 1 ? 'the parts' : 'one part,'} ${all.join(', ')}` : ''}.${lit.length ? ` Lit up ${lit.length > 1 ? 'are' : 'is'} ${lit.join(', ')}.` : ''}`;
}
// What the student can choose from in a question, in an order that says nothing, and its picture; null for one they type
// that has none. drawing: the one the question shows, or whose parts it is about.
export function offered(q, drawing = null) {
  if (q.kind === 'label') {
    const names = q.targets.map((t) => drawing.labels.find((l) => l.on === t).text).sort();
    return `It shows a drawing${drawing.title ? `, ${quoted(clip(drawing.title, 120))},` : ''} with ${names.length} numbered parts to name. The names to choose from are ${names.map(quoted).join(', ')}.`;
  }
  const given = q.options ?? (q.items && [...q.items].sort());
  const says = [pictured(q, drawing), given && `${q.items ? 'I have to put in order' : 'I can choose from'} ${given.map((o) => quoted(clip(o, 200))).join(', ')}.`].filter(Boolean);
  return says.length ? says.join(' ') : null;
}

// What Claude has to know of the lesson to answer message, put after it. block: the step's, on a step. seen: what else is
// on the step (choices, above).
export function background(lesson, message, { block = null, seen = null } = {}) {
  const program = block?.type === 'code' ? block : block?.type === 'steps' && block.code ? lesson.blocks.find((b) => b.id === block.code) : null; // steps can go through the code of another
  const code = program && !message.includes('```') ? `Here is the code on this step.${fenced(program.code, 1500, 'python')}` : null;
  return sentences('(You can’t see the lesson.', lesson.goal && !message.includes(quoted(lesson.goal)) && `Its goal is ${closed(quoted(lesson.goal))}`, !block && `Its steps are ${lesson.blocks.map((b) => quoted(b.title ?? b.type)).join(', ')}.`, seen ?? (sentences(code, gist(block)) || null), ')').replace(/ \)$/, ')');
}
