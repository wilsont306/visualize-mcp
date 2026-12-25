// Writes the lesson for the owner (lesson.json) and bakes it into lesson.html as `teach` does.  node make.mjs <worktree>
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const WT = process.argv[2] ?? '/home/user/wt/scene-page';
const here = (file) => new URL(file, import.meta.url);
const picture = async (from) => JSON.parse(await readFile(from, 'utf8'));
const [wooden, lock] = [await picture(here('wooden.json')), await picture(`${WT}/docs/examples/scenes/lock.json`)];

const research = {
  topic: 'How a door lock works',
  kind: 'concept',
  summary: 'In a pin tumbler lock small pins stand across the edge between a plug and the body around it. The right key lifts every pair of pins until the two of a pair meet exactly at that edge. Then the plug can turn, and it moves the bolt. Wooden locks with pins that drop into the bolt itself are much older.',
  sources: [
    { id: 1, title: 'How Lock Picking Works: Cylinder Locks (HowStuffWorks)', url: 'https://home.howstuffworks.com/home-improvement/household-safety/lock-picking1.htm', type: 'article', note: 'The plug, the cam that pulls the bolt, the pairs of pins and the line where they have to meet.' },
    { id: 2, title: 'Pin tumbler lock (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Pin_tumbler_lock', type: 'article', note: 'The parts, what a wrong key does, and the wooden locks before it.' },
    { id: 3, title: 'J. Romilly Allen: Notes on Wooden Tumbler Locks (Society of Antiquaries of Scotland, 1880)', url: 'http://journals.socantscot.org/index.php/psas/article/download/5912/5882', type: 'paper', note: 'Wooden locks in Scotland, Egypt and Persia: the tumblers that fall into the bolt, and the key with a tooth for each.' },
    { id: 4, title: 'Locks & Keys: How did they come about? (Guernsey Donkey)', url: 'https://guernseydonkey.com/locks-keys-how-did-they-come-about/', type: 'article', note: 'The hollow wooden bolt, and the key that is pushed into it and lifted.' },
    { id: 5, title: 'Lock and key (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Lock_and_key', type: 'article', note: 'The pins fall back into the bolt when the key is taken out.' },
    { id: 6, title: 'Why Won’t My Key Work? Common Causes and Fixes (Engineer Fix)', url: 'https://engineerfix.com/why-wont-my-key-work-common-causes-and-fixes/', type: 'article', note: 'What a worn key does to the pins.' },
  ],
  facts: [
    { text: 'The key turns a plug, the plug turns a cam, and the cam pulls the bolt back.', sources: [1] },
    { text: 'Without the key each upper pin stands half in the plug and half in the housing, and keeps the plug from turning.', sources: [1] },
    { text: 'The right key pushes each pair up until the two pins meet at the edge of the plug: all upper pins are in the housing, all lower pins in the plug.', sources: [1] },
    { text: 'A key that lifts the pins too high or not high enough does not free the plug.', sources: [2] },
    { text: 'Wooden locks with pins that fall into the bolt have been used in Egypt, Persia and other parts of the East for at least two thousand years.', sources: [3] },
    { text: 'In the wooden lock the bolt was hollow. The key was pushed into it and lifted, which raised the pins, and then the bolt could be drawn back.', sources: [4, 3] },
    { text: 'When the key was taken out, the pins fell part of the way into the bolt again.', sources: [5] },
    { text: 'A worn key no longer lifts the pins exactly to the edge of the plug.', sources: [6] },
  ],
  misconceptions: [
    { text: 'The key pushes the bolt itself.', sources: [1] },
    { text: 'If most pins are right, the plug turns with a little force.', sources: [1] },
    { text: 'The further a key lifts the pins, the better.', sources: [2] },
  ],
};

const lesson = {
  topic: 'How a door lock works',
  goal: 'Say what the key does inside a door lock, and why a key that almost fits doesn’t open it.',
  level: 'beginner',
  blocks: [
    {
      type: 'note', id: 'idea', title: 'Something in the way', summary: 'What a lock is, in three sentences.',
      text: 'A door is locked when its bolt reaches into the door frame and can’t slide back. So something has to stand in the way of the bolt, and the key has to move it. In many locks, for two thousand years and more, that has been a row of small pins.',
      sources: [1, 3], ask: ['What else can stand in the way of a bolt?'],
    },
    {
      type: 'scene', id: 'wooden', title: 'A lock made of wood', summary: 'Guess how its key works.',
      picture: wooden, sources: [3, 4, 5], ask: ['Could you lock this door without the key?', 'How do we know what such old locks looked like?'],
    },
    {
      type: 'note', id: 'pairs', title: 'Today the pins come in pairs', summary: 'What is new in the lock of a front door.',
      text: 'In many door locks today the key turns a round plug inside a fixed body, and the plug moves the bolt. Small pins stand in pairs, one on top of the other, and springs push them down. As long as an upper pin reaches into the plug, the plug can’t turn.',
      sources: [1, 2], ask: ['Why does each pair have a spring?'],
    },
    {
      type: 'scene', id: 'lock', title: 'A key that almost fits', summary: 'Guess what one wrong notch does.',
      picture: lock, sources: [1, 2], ask: ['How can two different keys open the same lock?', 'How many different keys can such a lock have?'],
    },
    {
      type: 'quiz', id: 'check', title: 'Now without a picture', summary: 'Use what you saw on other keys.', sources: [1, 2, 6],
      questions: [
        {
          kind: 'choice', q: 'A neighbour’s key slides all the way into your lock, but it doesn’t turn. What stops it?',
          options: ['The springs push too hard', 'A pin stands across the edge of the plug', 'The bolt is stuck in the door frame'], answer: 1,
          why: ['They push just as hard on the right key, and that one turns.', null, 'The bolt only moves once the plug turns. Here the plug doesn’t even start.'],
          because: 'At least one notch of this key has the wrong height. One pin of that pair stands half in the plug and half in the body.',
          again: {
            q: 'One notch of a new key is not deep enough, so it lifts its pair too high. What happens?',
            options: ['The plug turns: the upper pin is out of the way', 'The plug stays: the lower pin now stands across its edge', 'The spring pushes the pair back to the right height'], answer: 1,
            why: ['The upper pin is out of the plug, but the lower one now reaches into the body.', null, 'The key holds the pair up as long as it is in the lock.'],
            because: 'Too high is as bad as too low. The two pins of a pair have to meet exactly at the edge of the plug.',
          },
        },
        {
          kind: 'predict', q: 'A key has been used for thirty years, and its edge has worn down a little everywhere. Where do the pins stop now?',
          options: ['A little too low', 'A little too high', 'Where they always did'], answer: 0,
          why: [null, 'A worn edge is lower, so it lifts less, not more.', 'They stand on the edge of the key, and that is lower now.'],
          because: 'A worn key lifts every pair a little less, so the upper pins can still reach into the plug. That is why an old key sticks, or doesn’t turn at all.',
        },
        {
          kind: 'order', q: 'You unlock your door. Put what happens in order.',
          items: ['The notches of the key lift the pins', 'Each pair of pins meets at the edge of the plug', 'The plug turns', 'The bolt slides out of the door frame'],
          because: 'The pins only get out of the way. It is the plug that moves the bolt.',
        },
      ],
    },
  ],
};

const { checkBrief } = await import(`${WT}/src/research/brief.js`);
const { checkLesson, cleanLesson, cleanBrief, lessonNotes } = await import(`${WT}/src/lesson/check.js`);
const { checkScene } = await import(`${WT}/src/scene/check.js`);
const wrong = [
  ...checkBrief(research).map((line) => `research: ${line}`),
  ...checkLesson(cleanLesson(lesson), { brief: research }).map((line) => `lesson: ${line}`),
  ...[wooden, lock].flatMap((p) => checkScene(p).problems.map((line) => `${p.id}: ${line}`)),
];
console.log(wrong.join('\n') || 'nothing wrong', '| notes:', lessonNotes(lesson));
if (wrong.length) process.exit(1);

// As in src/learn.js: the page gets what it shows of the brief, and the lesson as it is read. It has no photos.
const { buildLesson } = await import(`${WT}/src/page.js`);
const shown = cleanBrief({ topic: research.topic, kind: research.kind, sources: research.sources, references: research.references ?? [], safety: research.safety ?? [] });
const page = await buildLesson({ brief: shown, lesson: cleanLesson(lesson), media: {} });
await writeFile(here('lesson.json'), `${JSON.stringify({ research, lesson }, null, 1)}\n`);
await writeFile(here('lesson.html'), page);
console.log(page.length, 'letters', gzipSync(page).length, 'zipped');
