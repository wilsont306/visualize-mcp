// The tool as an author meets it, without a server.
//   node draw_scene.mjs                    how to write a picture
//   node draw_scene.mjs <picture.json>     what is wrong with it, or how it was understood and where the small picture is
// It is also the model for the answers of draw_scene in src/learn.js.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { arrows, mended, opened, understood } from '../src/scene/author.js';
import { HOWTO } from '../src/scene/howto.js';
import { png, thumb } from '../src/scene/thumb.js';

/** All answers are amounts that go up or down: then their order says nothing about which is right. */
const amounts = (options) => {
  const n = options.map((o) => parseFloat(String(o).replace(/[^\d.,-]/g, '').replace(',', '.')));
  const up = (a, b) => n.every((v, i) => !i || (v - n[i - 1]) * (b - a) > 0);
  return n.every(Number.isFinite) && (up(0, 1) || up(1, 0));
};
/** The same picture with its answers in another order, always the same for the same picture. */
export function turned(s) {
  const { options, answer } = s.guess;
  if (amounts(options)) return s;
  const seed = createHash('sha256').update(JSON.stringify([s.id, options])).digest();
  const order = options.map((_, i) => i).sort((a, b) => seed[a] - seed[b]);
  return { ...s, guess: { ...s.guess, options: order.map((i) => options[i]), answer: order.indexOf(answer) } };
}
export const nameOf = (s) => `${s.id}-${createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 4)}`;

export function answer(given) {
  const { scene, did, problems, notes, m } = mended(given);
  if (problems.length) {
    const more = problems.length - 12;
    return { ok: false, text: ['Not drawn. Mend these, then send the whole picture again:', ...problems.slice(0, 12).map((p) => `- ${p}`), ...(more > 0 ? [`- and ${more} more`] : []), ...(problems.length > 5 ? ['', HOWTO] : [])].join('\n') };
  }
  const { type, v, checked, ...own } = scene; // what the lesson and the server add is no part of the picture, nor of its name
  const { id, guess, stages = [], parts } = own;
  const kept = turned(own);
  const name = nameOf(kept);
  const proof = ` Here the student learns that this is right: "${guess.options[guess.answer]}". It must be seen in this picture, as a shape, a place or a way, not only said. If it isn't, change ${stages.length ? 'guess.after, the stage or the question' : 'the question'}.`;
  const at = (n) => (n === (guess.after ?? 0) ? proof : '');
  const [open, ...ways] = opened(m);
  const runs = arrows(m).map((l) => (l.length ? ` Arrows: ${l.join('; ')}.` : ''));
  const printed = [...parts, ...stages.flatMap((s) => Object.values(s.change ?? {}))].some((p) => p.print);
  const text = [
    `Drawn, and kept as "${name}". In teach: { "type": "scene", "id": "${name}", ... }.`,
    'How each part was understood (the letter is the one the student sees):',
    ...understood(m).map((p) => `- ${p}`),
    'What the student sees, picture by picture. Look at them as one who does not know the answer:',
    `1. The flat page with the question. Right is "${guess.options[guess.answer]}". The page gives that away if only this answer speaks of something that is drawn there, like a fold or a hole, of a way that is open there, or of how it is already. Then ask another question.${open.length ? ` Open there: ${open.join('; ')}.` : ''}${runs[0]}`,
    `2. The same in 3D.${at(0)}`,
    ...stages.map((s, i) => `${i + 3}. After "${s.do}": "${s.then}".${ways[i].length ? ` ${ways[i].join('; ')}.` : ''}${runs[i + 1]}${at(i + 1)}`),
    `In every picture: is it true, does each letter point at the right thing${runs.some(Boolean) ? ', does each arrow go from what to what the words beside it say' : ''}, and would someone who knows the thing know it again?`,
    ...(printed ? ['Printed words are not in these small pictures. In the lesson each stands on its part.'] : []),
    ...did,
    ...notes,
    'If something is not as you meant it, change it and send the whole picture again: it gets a new name.',
  ].join('\n');
  return { ok: true, id, name, kept, text, picture: () => png(thumb(m)) };
}
if (process.argv[1]?.endsWith('draw_scene.mjs')) {
  const file = process.argv[2];
  if (!file) console.log(HOWTO);
  else {
    const r = answer(JSON.parse(readFileSync(file, 'utf8')));
    console.log(r.text);
    if (r.ok) {
      const to = file.replace(/\.json$/, '.png');
      writeFileSync(to, await r.picture());
      console.log(`[the small picture: ${to}]`);
    } else process.exitCode = 1;
  }
}
