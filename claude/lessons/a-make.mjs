// The zipper lesson as Claude would write it. The rig's numbers are worked out here, as a model would have to in its head.
import { writeFileSync } from 'node:fs';
const research = process.argv[2], out = process.argv[3];
const r1 = (x) => Math.round(x * 10) / 10;
// teeth: left at y 0, 4, 8; right half a step higher. Each hangs from a hinge out on the cloth and 8 below, so it tilts as it swings out.
const teeth = [['left', 1, 0], ['right', 1, 2], ['left', 2, 4], ['right', 2, 6], ['left', 3, 8], ['right', 3, 10]];
const lean = (u) => (u <= -2 ? 0 : u <= 3 ? 2.2 * (u + 2) : Math.min(25, 11 + 2.33 * (u - 3)));
const slide = (s) => r1((Math.asin((s - 5) / 200) * 180) / Math.PI * 10) / 10;
const pose = (s) => ({ slider: Math.round((Math.asin((s - 5) / 200) * 1800) / Math.PI) / 10, ...Object.fromEntries(teeth.map(([side, n, y]) => [`${side}-tooth-${n}`, r1((side === 'left' ? 1 : -1) * lean(y - s))])) });
const parts = [
  { id: 'bottom-stop', shape: 'box', size: [4, 1.2, 1.8], at: [0, 0, 0], offset: [0, -2.6, 0], tone: 'ink' },
  { id: 'slider', parent: 'bottom-stop', shape: 'box', size: [11, 6.6, 0.4], at: [-200, 5, -1.4], offset: [200, 0.3, 0], axis: 'z', tone: 'metal' },
  { id: 'left-wall', parent: 'slider', shape: 'box', size: [0.6, 6, 2.2], at: [194.8, 0, 1.2], axis: 'z', tone: 'metal' },
  { id: 'right-wall', parent: 'slider', shape: 'box', size: [0.6, 6, 2.2], at: [205.2, 0, 1.2], axis: 'z', tone: 'metal' },
  { id: 'wedge', parent: 'slider', shape: 'box', size: [1, 1, 2.2], at: [200, 3.1, 1.2], axis: 'z', tone: 'accent' },
  ...teeth.flatMap(([side, n, y]) => {
    const m = side === 'left' ? 1 : -1;
    return [
      { id: `${side}-tooth-${n}`, parent: 'bottom-stop', shape: 'box', size: [4.9, 1.5, 1.6], at: [-4 * m, y - 8, 0], offset: [2.45 * m, 8, 0], axis: 'z', tone: side === 'left' ? 'blue' : 'green' },
      { id: `${side}-bump-${n}`, parent: `${side}-tooth-${n}`, shape: 'box', size: [0.9, 0.9, 1], at: [4 * m, 9.1, 0], axis: 'z', tone: 'accent' },
    ];
  }),
];
const keyframes = [
  { t: 0, joints: { ...pose(-3), 'left-wall': 15, 'right-wall': -15, wedge: 45 }, caption: 'Open: the two rows stand apart. The slider waits at the bottom. Its front is left off, so you can see in.' },
  { t: 2, joints: pose(1), caption: 'The slider goes up. Its two slanted walls push the rows together.' },
  { t: 4, joints: pose(5), caption: 'One tooth from the left, then one from the right: each comes down onto the bump of the tooth below it.' },
  { t: 6, joints: pose(9), caption: 'Below the slider the teeth lie flat, a bump in every hollow.' },
  { t: 8, joints: pose(13), caption: 'Closed: the slider has passed, and the teeth hold each other.' },
  { t: 9.5, joints: pose(13), caption: 'Now the other way.' },
  { t: 12, joints: pose(5), caption: 'The slider goes down. Its wedge comes in between the rows and tips each tooth off the one below it.' },
  { t: 14, joints: pose(-3), caption: 'Open again, one tooth at a time.' },
];
const tooth = (m, y) => [[30, y], [92, y], [100, y - 8], [108, y], [120, y], [120, y + 22], [110, y + 22], [100, y + 13], [90, y + 22], [30, y + 22]].map(([x, yy]) => [m > 0 ? x : 200 - x, yy]);
const lesson = {
  topic: 'How a zipper works',
  level: 'beginner',
  goal: "Explain how a zipper's slider closes and opens the teeth, and why a zipper can split open behind it.",
  image: { file: 'Cursore zip con sicura.jpg', alt: 'Two close-ups of the metal slider on the brass zipper of a pair of blue jeans', caption: 'The metal slider on a pair of jeans, seen twice' },
  keyPoints: [
    'The teeth hold each other. The slider only tips them in and out, one at a time.',
    'The two rows stand half a step apart, so every bump has a hollow to land in.',
    'A zipper that splits behind the slider often has a slider that has spread. Bent or missing teeth do it too.',
  ],
  blocks: [
    { type: 'quiz', id: 'guess', title: 'Pull on a closed zipper', summary: 'Guess first: what will the teeth do?', sources: [1], questions: [
      { kind: 'predict', q: 'A jacket is zipped up to the top. You hold its two sides at chest height, far below the slider, and pull them apart hard. What happens?',
        options: ['The teeth pop open where you pull', 'The teeth stay locked all the way', 'The slider runs down and opens them'], answer: 1,
        why: ['Many expect this, since nothing but teeth is there. Think of how rarely it happens with a good jacket.', null, 'The slider moves when its tab is pulled. Your hands pull sideways, and far away from it.'],
        because: 'Each closed tooth sits in the one next to it, so the teeth hold each other without any help from the slider.',
        hint: 'Think of a good jacket or a full backpack: where do they give way?' },
    ] },
    { type: 'diagram', id: 'teeth', title: 'How two teeth hold on', summary: 'A close look at closed teeth', view: [200, 150], sources: [1, 5],
      text: 'Fold your hands: each finger sits in a gap of the other hand. The two rows do the same, because one stands half a step higher. Fingers slide straight out again. A tooth can not: the bump on top of it sits in the hollow of the tooth above.',
      shapes: [
        { kind: 'rect', id: 'left-cloth', at: [12, 14], size: [18, 122], style: 'shaded' },
        { kind: 'rect', id: 'right-cloth', at: [170, 14], size: [18, 122], style: 'shaded' },
        { kind: 'path', id: 'left-tooth', points: tooth(1, 30), closed: true },
        { kind: 'path', id: 'right-tooth', points: tooth(-1, 56), closed: true },
        { kind: 'path', id: 'left-tooth-2', points: tooth(1, 82), closed: true },
        { kind: 'path', id: 'right-tooth-2', points: tooth(-1, 108), closed: true },
        { kind: 'region', id: 'bump', points: [[92, 56], [100, 48], [108, 56]], style: 'filled' },
        { kind: 'path', id: 'hollow', points: [[90, 104], [100, 95], [110, 104]] },
      ],
      labels: [
        { on: 'left-cloth', text: 'cloth', side: 'above' },
        { on: 'left-tooth', text: 'tooth of the left row', side: 'above' },
        { on: 'right-tooth-2', text: 'tooth of the right row', side: 'below' },
        { on: 'bump', text: 'bump', side: 'right' },
        { on: 'hollow', text: 'hollow', side: 'left' },
      ],
      ask: ['Why does a zipper have a bump on every tooth, not just straight teeth?'] },
    { type: 'rig', id: 'slider-3d', title: 'The slider goes up, then down', summary: 'Play it slowly and turn it round', parts, keyframes,
      ask: ['Do zippers with a plastic coil in place of teeth work the same way?'] },
    { type: 'steps', id: 'up-down', title: 'What the slider does to a tooth', summary: 'Go up and down, one moment at a time', sources: [1, 2], items: [
      { text: 'Look at the open part. The two rows stand apart, and every tooth leans up.', rig: 'slider-3d', t: 0 },
      { text: 'Pull the slider up. Its two walls lean in, like a funnel, and push the rows together.', rig: 'slider-3d', t: 2, why: 'Books call this a Y-shaped channel: two rows go in at the arms, and one row comes out at the foot.' },
      { text: 'Watch one tooth inside the slider. It turns level and lands on the bump of the tooth below.', rig: 'slider-3d', t: 4, mistake: 'The rows do not close all at once. They close one tooth at a time, left, right, left.' },
      { text: 'Look below the slider. The teeth lie flat and hold each other, with nothing pressing on them.', rig: 'slider-3d', t: 8 },
      { text: 'Pull the slider down. The wedge at its top goes in between the rows and tips each tooth off the bump.', rig: 'slider-3d', t: 12, why: 'A wedge pushes to its two sides as it moves on, as the front of a boat does with water.' },
    ] },
    { type: 'quiz', id: 'check', title: 'Check what holds what', summary: 'Three questions on teeth and slider', sources: [1, 2, 5], questions: [
      { kind: 'choice', q: 'The slider of a closed zipper is at the very top. What keeps the teeth at the bottom of the zipper together?',
        options: ['The slider, which pulls the whole row tight', 'The cloth, which presses the two rows flat', 'The bumps, which sit in the hollows'], answer: 2,
        why: ['The slider touches only the few teeth inside it. These are far away from it.', 'The cloth is soft: it carries the teeth, but it does not press on them.', null],
        because: 'Once the slider has passed, each bump sits in a hollow, and the teeth hold each other.',
        diagram: 'teeth', hide: ['bump', 'hollow'], hint: 'Look at where one tooth touches the next.',
        again: { q: 'You cut the slider off a closed zipper with pliers and leave the teeth alone. What do the closed teeth do?', options: ['They stay closed, held by each other', 'They fall open, from the top down', 'They spring open all at once'], answer: 0, why: [null, 'That needs something to tip them off one by one, and nothing is there to do it.', 'Nothing pushes on the teeth when the slider goes.'], because: 'The slider locks and unlocks the teeth, but the teeth do the holding.' } },
      { kind: 'choice', q: 'A machine sews the two rows on by mistake so that every tooth stands exactly opposite another tooth. What happens when the slider goes up?',
        options: ['The zipper closes, but opens more easily', 'The tips meet head on and cannot mesh', 'The zipper closes only going down'], answer: 1,
        why: ['To close at all, a tooth needs a gap in front of it. What stands there now?', null, 'The way the slider moves does not change what stands opposite a tooth.'],
        because: 'A tooth needs a gap to go into, so one row has to stand half a step higher than the other.',
        diagram: 'teeth', highlight: ['left-tooth', 'right-tooth'], hint: 'Look at what is straight across from each tooth in the drawing.' },
      { kind: 'order', q: 'The slider moves up past one tooth. Put what happens to that tooth in order.',
        items: ['It leans outwards, away from the other row', 'It comes in at the top of the slider', 'A wall of the slider pushes it inwards', 'It turns level and lands on a bump', 'It lies locked below the slider'],
        because: 'The tooth has to be pushed in and turned level before a bump can hold it.', hint: 'Follow one tooth from the open part, through the slider, to the closed part.' },
    ] },
    { type: 'diagram', id: 'worn', title: 'A slider that has spread', summary: 'Look at the gap between its two plates', view: [200, 110], sources: [3, 4],
      text: 'Here you look into the slider from below. Its two plates press on the teeth from the front and the back. With years of use the plates spread, like a clothes peg gone weak. The slider still runs up, but it no longer presses every tooth onto its bump, so the row opens again behind it.',
      shapes: [
        { kind: 'rect', id: 'good-front', at: [15, 30], size: [70, 8], style: 'filled' },
        { kind: 'rect', id: 'good-teeth', at: [22, 41], size: [56, 14], style: 'shaded' },
        { kind: 'rect', id: 'good-back', at: [15, 58], size: [70, 8], style: 'filled' },
        { kind: 'rect', id: 'spread-front', at: [115, 20], size: [70, 8], style: 'filled' },
        { kind: 'rect', id: 'spread-teeth', at: [122, 41], size: [56, 14], style: 'shaded' },
        { kind: 'rect', id: 'spread-back', at: [115, 68], size: [70, 8], style: 'filled' },
      ],
      labels: [
        { on: 'good-front', text: 'front plate', side: 'above' },
        { on: 'good-back', text: 'good: it presses', side: 'below' },
        { on: 'good-teeth', text: 'teeth' },
        { on: 'spread-back', text: 'spread: it lets go', side: 'below' },
        { on: 'spread-teeth', text: 'teeth' },
      ],
      ask: ['Why does squeezing the slider with pliers help only for a while?'] },
    { type: 'practice', id: 'goal', title: 'Two zippers that will not stay shut', summary: 'Find the cause from what you see', sources: [3, 4], problems: [
      { kind: 'choice', q: 'The zipper of a tent door closes, but opens again a hand behind the slider. You check: every tooth is straight and none is missing. What do you do first?',
        options: ['Squeeze the two plates of the slider a little closer', 'Bend the teeth so that they lean up more', 'Rub soap on the teeth so that they run better'], answer: 0,
        why: [null, 'You checked the teeth: they are as they should be.', 'Soap helps a slider that sticks. This one runs, and still the teeth do not lock.'],
        hint: 'The teeth are fine. What has the job of pressing them together?',
        solution: ['The teeth are straight and all there, so they can still hold each other.', 'They open behind the slider, so the slider did not press them all the way together.', 'Its plates have spread. Pliers squeeze them closer again, a little at a time.', 'That often lasts for a while only. A new slider is the lasting cure.'],
        again: { q: 'The zipper of a bag opens behind the slider, always at the same place. There, two teeth are missing. A friend wants to squeeze the slider with pliers. What do you say?', options: ['Good idea: the slider has spread and presses too little', 'Squeeze it hard, so that it reaches over the gap', 'It will not help: no slider can lock teeth that are gone'], answer: 2, why: ['A spread slider would let go all along the zipper, not at one place only.', 'More pressing does not put anything into the gap.', null], solution: ['The zipper opens at one place only, and there two teeth are missing.', 'Their neighbours have no bump to sit on, so they come loose.', 'The slider works. The row of teeth has to be replaced.'] } },
      { kind: 'text', q: 'A friend says: "The slider keeps my jacket shut." Name the parts that really hold a closed zipper together.',
        accept: ['teeth', 'the teeth', 'tooth', 'the bumps', 'bumps', 'bumps and hollows', 'the bumps and hollows', 'hooks', 'the teeth hold each other', 'interlocked teeth'],
        wrong: [{ answer: 'slider', why: 'That is what your friend said. Think of the part of the zipper that the slider has already left.' }, { answer: 'cloth', why: 'The cloth only carries these parts. It has nothing to hold on with.' }],
        hint: 'They stand in two rows.', solution: ['The slider touches only the few teeth inside it.', 'All the others hold on by themselves: a bump of each sits in a hollow of the next.', 'So the teeth hold the jacket shut. The slider locks them and unlocks them.'] },
    ] },
  ],
};
writeFileSync(out, JSON.stringify({ research, lesson }, null, 1));
console.log('goal', lesson.goal.length, 'parts', parts.length, 'letters', JSON.stringify({ research, lesson }).length);
for (const b of lesson.blocks) console.log(b.id, b.type, (b.text ?? '').length, (b.summary ?? '').length);
