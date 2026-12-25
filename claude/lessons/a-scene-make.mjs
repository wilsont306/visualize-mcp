// The zipper as a "scene" block, written by hand from docs/lesson-format.md
import { readFileSync, writeFileSync } from 'node:fs';
const r2 = (x) => Math.round(x * 100) / 100;
const shape = [[0, 0.6], [3.5, 0.6], [4, 1.05], [4.5, 0.6], [5, 0.6], [5, -0.6], [4.6, -0.6], [4, -0.05], [3.4, -0.6], [0, -0.6]];
const spread = (u) => (u <= -1.5 ? 0 : u <= 4 ? 2.4 * ((u + 1.5) / 5.5) ** 1.5 : 2.4 + 0.5 * (u - 4));
const lean = (u) => (u <= -1.5 ? 0 : Math.min(22, 4 * (u + 1.5)));
const tooth = (side, y, s) => { const u = y - s, a = (lean(u) * Math.PI) / 180, m = side === 'left' ? 1 : -1; return shape.map(([px, py]) => [r2(m * (-4 - spread(u) + px * Math.cos(a) - py * Math.sin(a))), r2(y + px * Math.sin(a) + py * Math.cos(a))]); };
const teeth = [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5].map((y, i) => ({ id: `t${i + 1}`, side: i % 2 ? 'right' : 'left', y }));
const at = (s) => ({ slider: { at: [0, s] }, ...Object.fromEntries(teeth.map((t) => [t.id, { points: tooth(t.side, t.y, s) }])) });
const s0 = 6;
const picture = {
  v: 1, id: 'zipper', caption: 'A half-closed zipper, seen from the front. The front of the slider is cut away.',
  simplified: 'The cloth and the pull tab are left out. Real teeth are much smaller.',
  guess: { q: 'You pull {slider} down. What happens to the closed teeth below it?', options: ['They stay closed, because the teeth hold each other', '{wedge} tips them apart, one after the other', 'They all come apart at the same moment'], answer: 1, because: '{wedge} comes in between the two rows and pushes to both sides. It tips each tooth off the bump of the tooth below it.', after: 1 },
  parts: [
    { id: 'slider', name: 'Slider', about: 'Runs up and down on the teeth. Your hand pulls it by its tab.', shape: 'box', at: [0, s0], size: [16, 8], deep: 4, tone: 'grey' },
    { id: 'channel', empty: true, in: 'slider', shape: 'path', points: [[-4.4, s0 - 4], [4.4, s0 - 4], [4.4, s0 - 1], [7.2, s0 + 4], [-7.2, s0 + 4], [-4.4, s0 - 1]], deep: 2.6 },
    { id: 'wedge', name: 'Wedge', about: 'Pushes to both sides as it moves, like the front of a boat.', in: 'channel', shape: 'path', points: [[0, s0 + 0.6], [1.3, s0 + 4], [-1.3, s0 + 4]], deep: 2.6, tone: 'rose' },
    ...teeth.map((t, i) => ({ id: t.id, ...(i === 0 ? { name: 'Left tooth', about: 'Has a bump on top and a hollow below.' } : i === 1 ? { name: 'Right tooth', about: 'Stands half a step higher than the teeth of the left row.' } : {}), shape: 'path', points: tooth(t.side, t.y, s0), deep: 1.8, tone: t.side === 'left' ? 'blue' : 'green' })),
  ],
  stages: [
    { do: 'Pull the slider down', then: 'The teeth open, one after the other', lit: ['wedge'], change: at(1.5) },
    { do: 'Pull it up again', then: 'The walls push the two rows together', say: 'Each tooth turns level and lands on the bump of the tooth below it. Under the slider they hold each other.', lit: ['slider'], change: at(12) },
  ],
};
writeFileSync('lessons/a-scene.json', JSON.stringify(picture, null, 1));
const x = JSON.parse(readFileSync('lessons/a-lesson-3.json', 'utf8'));
x.lesson.blocks = x.lesson.blocks.filter((b) => !['slider-3d', 'up-down'].includes(b.id)); x.lesson.blocks.splice(2, 0, { type: 'scene', id: 'zipper-cut', title: 'Look inside the slider', summary: 'Guess, then see it in 3D', sources: [1, 2], picture });
writeFileSync('lessons/a-lesson-scene.json', JSON.stringify(x, null, 1)); console.log('letters of the scene', JSON.stringify(picture).length, 'parts', picture.parts.length);
