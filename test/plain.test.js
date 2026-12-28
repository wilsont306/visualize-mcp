// What teaches in a lesson is written as for a bright five-year-old, and what asks at the level of the course: what the
// model is told, and what teach's result says of a sentence that is hard to follow (src/lesson/plain.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { hostedStore } from '../src/store.js';
import { checkLesson, LIMITS } from '../src/lesson/check.js';
import { everyday, hardSentences, plainNotes, LONG } from '../src/lesson/plain.js';
import { EVERYDAY } from '../src/lesson/everyday.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const QUICK = await load('quicksort');
const BASICS = await load('python-basics');
const copy = (x) => structuredClone(x);

// A lesson of notes on a topic, and research that has the given words in it.
const notes = (...texts) => ({ topic: 'How it works', goal: 'Say how it works.', blocks: texts.map((text, i) => ({ type: 'note', id: `n${i}`, title: 'A note', text, sources: [1] })) });
const brief = (words = '') => ({ summary: '', facts: [{ text: words, sources: [1] }], misconceptions: [], sources: [] });
const whys = (lesson, research = brief()) => hardSentences(lesson, research).map((h) => h.why.join('; '));

const SN2 = 'Hydroxide takes the place of bromine on a carbon. An electron pair makes the new bond.';
const CHEMISTRY = 'Hydroxide brings a pair of electrons to the carbon. The bond to bromine breaks.';
const PLAIN = [
  'The ball in the middle can hold four hands. All four are taken. Now the orange one comes from behind and wants in. As it grabs on, the brown one lets go.\n\nThe orange one is hydroxide, the brown one bromine. The hands are bonds. Hydroxide pays for the new bond, and bromine keeps the old one.',
  'The bus stands still between two stops. Nothing here stands still: books call this halfway moment the transition state.',
  'A magnet pushes the wire on one side up and on the other side down. So the loop turns.',
];

// ---- What is hard ------------------------------------------------------------------------------------------------

test('a stretch of more than twenty words is named with its length; a colon, a semicolon or a dash ends one', () => {
  const twenty = Array(LONG).fill('stone').join(' ');
  assert.deepEqual(whys(notes(`${twenty}.`)), []);
  assert.deepEqual(whys(notes(`${twenty} falls.`)), [`${LONG + 1} words in one go: make it two sentences`]);
  for (const stop of [':', ';', ' –', '—', '.', '?”', '…']) assert.deepEqual(whys(notes(`${twenty}${stop} S${twenty.slice(1)}.`)), [], `a stop: ${stop}`);
  assert.deepEqual(whys(notes(`${twenty}\n${twenty}.`)), [], 'and so does a line’s end');
  // A piece of code is one word, and so is a sum: they are not read out.
  assert.deepEqual(whys(notes('Here `for x in range(1, 2 + 3 + 4): print(a, b, c, d, e, f, g, h, i, j)` prints 1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11 + 12 + 13 + 14 = 105 as one number.')), []);
});

test('a word of the course is named where it comes before what it is, once', () => {
  const [first, ...rest] = hardSentences(notes('Hydroxide comes from the left. Then hydroxide pushes the carbon.', 'Hydroxide wins. The carbon turns.'), brief(CHEMISTRY));
  assert.equal(first.where, 'blocks[0].text');
  assert.equal(first.sentence, 'Hydroxide comes from the left.');
  assert.deepEqual(first.why, ['"Hydroxide" comes before what it is: the idea first, then its name']);
  assert.deepEqual(rest.map((h) => h.why), [['"carbon" comes before what it is: the idea first, then its name']]);
});

test('a word of the course that has been given its idea is not named: said, explained on the spot, drawn, or read in the question', () => {
  const research = brief(CHEMISTRY);
  const given = [
    'The orange one is hydroxide.',
    'The brown one is a chain, the orange one hydroxide.',
    'Chemists call it hydroxide.',
    'It has a name: hydroxide.',
    'It is known as hydroxide.',
    'Hydroxide (the orange ball) comes in.',
    'The orange ball (hydroxide) comes in.',
    'The orange ball, hydroxide, comes in.',
    'Hydroxide, the orange ball, comes in.',
    'Hydroxide, a small ball with a tail, comes in.',
    'Hydroxide, tiny specks with a tail, comes in.',
    'Hydroxide, far too small to see, comes in.',
    'Hydroxide, which carries two sticks, comes in.',
    'Hydroxide is a small ball with a tail.',
    'Hydroxide works like a thief.',
    'Here comes hydroxide. It is the orange ball.',
    'The word “hydroxide” is the name of the orange ball.',
  ];
  given.push(
    // A sum says what a number is.
    'Multiply the balls by the hands to get the hydroxide, OH.',
    'Take away what is left, and you get the hydroxide.',
    'The balls times the hands gives you the hydroxide number.',
  );
  // The last note is long enough for the lesson to be read as English, whatever stands before it.
  const LATER = 'Hydroxide wins, and that is the end of it: the hydroxide is in the place of the bromine.';
  for (const text of given) assert.deepEqual(whys(notes(`${text} Then hydroxide pushes.`, LATER), research), [], text);
  assert.equal(whys(notes('Hydroxide pushes.', LATER), research).length, 1, 'read as English');
  for (const text of ['Press hard to get the hydroxide.', 'Multiply the hydroxide by the hands.', 'Add the balls to get the hydroxide that comes from the left.']) assert.equal(whys(notes(text, LATER), research).length, 1, `not said: ${text}`);
  const lesson = notes('Hydroxide pushes. Hydroxide wins.');
  assert.equal(whys(lesson, research).length, 1);
  const drawn = copy(lesson);
  drawn.blocks.unshift({ type: 'diagram', id: 'd', view: [10, 10], shapes: [{ id: 'o', kind: 'circle', at: [5, 5], r: 2 }], labels: [{ on: 'o', text: 'Hydroxide' }] });
  assert.deepEqual(whys(drawn, research), [], 'a label stands at the thing');
  const asked = { ...lesson, blocks: [{ type: 'quiz', id: 'q', questions: [{ kind: 'choice', q: 'Where does the hydroxide come in?', options: ['Behind', 'In front'], answer: 0, why: [null, 'Hydroxide has no room in front.'], because: 'Hydroxide needs an open side.' }], sources: [1] }] };
  assert.deepEqual(whys(asked, research), [], 'a comment may use the words of its question');
  assert.deepEqual(whys({ ...lesson, topic: 'What hydroxide does' }, research), [], 'the student’s own word');
});

test('a name of up to three words is given in the same ways as one of a single word', () => {
  const names = { arpeggio: 'an arpeggio', 'alternating current': 'an alternating current', 'rough endoplasmic reticulum': 'the rough endoplasmic reticulum' };
  for (const [name, one] of Object.entries(names)) {
    const research = brief(`The ${name} goes up and down.`);
    const lesson = (text) => notes(text, `So the ${name} is there all the time. You can feel the ${name}.`);
    for (const text of [
      `It keeps on turning round: ${name}.`,
      `It keeps on turning round – ${name}.`,
      `The thing that keeps on turning round, ${one}, is in the wall.`,
      `It keeps on turning round, and you have ${one}.`,
      `It keeps on turning round, and that makes ${one}.`,
      `It keeps on turning round. This is ${one}.`,
      `The thing that keeps on turning round is ${one}.`,
      `It keeps on turning round, and it is the “${name}” of the books.`,
    ]) assert.deepEqual(whys(lesson(text), research), [], text);
    // Used before its idea, it is still named.
    assert.ok(whys(lesson(`Then the ${name} pushes the lamp in the room until it is bright.`), research).length > 0, name);
  }
});

test('a word that is not the course’s is not named: a name, a word used once, or one the research does not have', () => {
  const research = brief('Petrie measured the ceiling. The chisel is of bronze. ER stands for something long.');
  assert.deepEqual(whys(notes('The man was Petrie, and Petrie had a chisel.', 'Here Petrie climbed. The ER came later, says Petrie. The ER is big.'), research), []);
  assert.deepEqual(whys(notes('Hydroxide comes. Hydroxide goes.'), brief('Something else.')), [], 'not in the research');
});

test('a noun for a deed is named with a verb to say it with; the same noun for a thing is not', () => {
  const said = (text) => whys(notes(text)).join();
  for (const [text, noun, verb] of [
    ['Next comes the rotation of the coil.', 'the rotation of the coil', 'turns'],
    ['The removal of the lid takes a minute.', 'The removal of the lid', 'takes away'],
    ['A rapid expansion of the gas follows.', 'A rapid expansion of the gas', 'gets bigger'],
    ['An increase in pressure follows.', 'An increase in pressure', 'goes up'],
    ['Then evaporation takes place.', 'evaporation takes place', 'dries up'],
    ['The dough undergoes expansion.', 'undergoes expansion', 'gets bigger'],
  ]) assert.equal(said(text), `"${noun}" hides who does what: say it with a verb (${verb})`, text);
  for (const text of [
    'Put a drop of water on it.', 'They sell a selection of cheeses.', 'You see the reflection of the moon in the water.', 'In addition to salt, add oil.',
    'It turns the coil.', 'The motion is slow.', 'Books call this the evaporation of water.',
  ]) assert.equal(said(text), '', text);
  // Once its name is given, a deed may go by it.
  const research = brief('Evaporation cools the skin.');
  assert.deepEqual(whys(notes('Sweat dries, and drying takes heat away. Books call this evaporation.', 'So the evaporation of sweat cools you.'), research), []);
});

test('an everyday word is known in its forms, and a word some course teaches is not one', () => {
  for (const w of ['umbrella', 'grandmother', 'halfway', 'moved', 'stopped', 'happier', 'unlocked', 'fingertips', 'knives', 'carries', 'goes', 'heaviest', 'slippery', 'wobbly', 'seafront', 'neighbours', 'pliers', 'merged', 'pancreas', 'peg', 'faucet', 'valve', 'battery', 'batteries', 'calculators', 'receipt', 'escalator', 'trophies']) assert.ok(everyday(w), w);
  for (const w of ['atom', 'cell', 'molecule', 'electron', 'pivot', 'index', 'mutable', 'variable', 'function', 'vesicle', 'membrane', 'integral', 'photosynthesis', 'enzyme', 'recursion', 'commutator', 'velocity', 'catalyst', 'subjunctive', 'ion']) assert.ok(!everyday(w), w);
  for (const w of EVERYDAY) assert.match(w, /^[a-z]+$/, 'the list is words, in lower case');
});

// ---- Where it is looked for --------------------------------------------------------------------------------------

const LONG_ONE = 'The execution of the comparison between the hydroxide and every remaining electron in the whole arrangement is followed by the substitution of the bromine, which results in the inversion of the entire molecule.';

test('every text that teaches is read, and named by the field it is in', () => {
  const all = {
    topic: 'Everything', goal: 'Do it.', image: { search: 'x', alt: LONG_ONE, caption: LONG_ONE }, keyPoints: ['Fine.', LONG_ONE],
    blocks: [
      { type: 'note', id: 'a', text: LONG_ONE, image: { search: 'x', alt: 'x', caption: LONG_ONE }, sources: [1] },
      { type: 'diagram', id: 'b', view: [10, 10], shapes: [{ id: 'o', kind: 'circle', at: [5, 5], r: 2 }], text: LONG_ONE },
      { type: 'steps', id: 'c', items: [{ text: LONG_ONE, image: { search: 'x', alt: 'x', caption: LONG_ONE }, tip: LONG_ONE, mistake: LONG_ONE, why: LONG_ONE }, { text: 'Stop.' }], sources: [1] },
      { type: 'cycle', id: 'd', loop: false, stages: [{ name: 'One', text: LONG_ONE }, { name: 'Two', text: 'Stop.' }], sources: [1] },
      { type: 'compare', id: 'e', columns: ['A', 'B'], rows: [{ aspect: 'C', cells: ['Fine.', LONG_ONE] }], sources: [1] },
      { type: 'flashcards', id: 'f', cards: [{ front: 'F', back: LONG_ONE }], sources: [1] },
      { type: 'rig', id: 'g', parts: [{ id: 'p', shape: 'box', size: [1, 1, 1] }], keyframes: [{ t: 0, caption: LONG_ONE }, { t: 1 }] },
      { type: 'quiz', id: 'h', questions: [{ kind: 'choice', q: 'Q?', options: ['A', 'B'], answer: 0, why: [null, LONG_ONE], because: LONG_ONE, hint: LONG_ONE, again: { q: 'R?', options: ['A', 'B'], answer: 1, why: [LONG_ONE, null], because: LONG_ONE } }], sources: [1] },
      { type: 'practice', id: 'i', problems: [{ kind: 'number', q: 'Q?', answer: 1, hint: LONG_ONE, solution: ['Fine.', LONG_ONE], wrong: [{ answer: 2, why: LONG_ONE }] }], sources: [1] },
      { type: 'code', id: 'j', language: 'python', task: 'modify', prompt: 'P', code: 'x', solution: 'y', hint: LONG_ONE, because: LONG_ONE, notes: [{ line: 1, text: LONG_ONE }], also: [{ language: 'C', code: 'x', differs: [{ line: 1, text: LONG_ONE }] }], sources: [1] },
      { type: 'footage', id: 'k', track: 'hands', references: ['r'], checkpoints: [{ name: 'N', what: LONG_ONE }] },
    ],
  };
  assert.deepEqual(hardSentences(all, brief()).map((h) => h.where).sort(), [
    'image.caption', 'keyPoints[1]', 'blocks[0].text', 'blocks[0].image.caption', 'blocks[1].text',
    ...['text', 'image.caption', 'tip', 'mistake', 'why'].map((f) => `blocks[2].items[0].${f}`),
    'blocks[3].stages[0].text', 'blocks[4].rows[0].cells[1]', 'blocks[5].cards[0].back', 'blocks[6].keyframes[0].caption',
    ...['hint', 'why[1]', 'because', 'again.why[0]', 'again.because'].map((f) => `blocks[7].questions[0].${f}`),
    ...['hint', 'solution[1]', 'wrong[0].why'].map((f) => `blocks[8].problems[0].${f}`),
    'blocks[9].hint', 'blocks[9].because', 'blocks[9].notes[0].text', 'blocks[9].also[0].differs[0].text', 'blocks[10].checkpoints[0].what',
  ].sort());
});

test('what asks is never remarked on, however hard: the goal, questions, options, items, problems, answers, cards’ fronts, prompts and code', () => {
  const asks = {
    topic: LONG_ONE, goal: LONG_ONE,
    blocks: [
      { type: 'quiz', id: 'h', title: LONG_ONE, summary: LONG_ONE, ask: [LONG_ONE], sources: [1], questions: [
        { kind: 'choice', q: LONG_ONE, options: [LONG_ONE, `${LONG_ONE} Not.`], answer: 0, why: [null, 'No.'], again: { q: LONG_ONE, options: [LONG_ONE, `${LONG_ONE} Not.`], answer: 1, why: ['No.', null] } },
        { kind: 'order', q: LONG_ONE, items: [LONG_ONE, `${LONG_ONE} Then.`, 'Last'] },
      ] },
      { type: 'practice', id: 'i', sources: [1], problems: [{ kind: 'text', q: LONG_ONE, accept: [LONG_ONE], solution: ['Yes.'] }] },
      { type: 'flashcards', id: 'f', cards: [{ front: LONG_ONE, back: 'Yes.' }], sources: [1] },
      { type: 'code', id: 'j', language: 'python', task: 'modify', prompt: LONG_ONE, code: LONG_ONE, solution: LONG_ONE, sources: [1] },
      { type: 'steps', id: 'c', items: [{ text: 'Go.' }, { text: 'Stop.' }], tries: { count: 10, target: 8, what: LONG_ONE }, sources: [1] },
    ],
  };
  assert.deepEqual(hardSentences(asks, brief(LONG_ONE)), []);
});

test('in another language only the length counts, and none where words are not set apart', () => {
  const lesson = (...texts) => notes(...texts);
  const german = 'Wenn die Kugel von hinten kommt und die andere Kugel auf der anderen Seite loslässt, dann klappen die drei übrigen wie ein Regenschirm im Wind auf die andere Seite.';
  assert.deepEqual(whys(lesson(german, 'Das Hydroxid kommt. Das Hydroxid bleibt. Die Rotation der Spule folgt.'), brief('Das Hydroxid kommt.')), ['29 words in one go: make it two sentences']);
  for (const text of [
    '当新来的小球从后面靠近的时候，旧的小球就从另一边离开，剩下的三个像被大风吹翻的雨伞一样，一起翻到了另外一边，所以整个分子就反过来了。',
    '新しい玉が後ろから近づくと、古い玉は反対側から離れていき、残りの三つは強い風にあおられた傘のように、みんな一緒に反対側へひっくり返ります。',
    'Khi quả bóng mới đi từ phía sau tới thì quả bóng cũ rời đi ở phía bên kia và ba quả còn lại lật.', // each syllable a word of its own
  ]) assert.deepEqual(whys(lesson(text, text)), [], text);
});

test('a sentence that starts with a sign, a small letter that names something, or the letter of an item is one of its own', () => {
  const stones = (n) => Array(n).fill('stone').join(' ');
  for (const start of ['−50 mV is', '+30 mV is', '-50 mV is', '50 mV is', 'Na⁺ is', 'p̂ = 1 is', 'x̄ is', 'μ is', 'x₁ is', 'x, the first,', '√49 is', '$5 is', 'mRNA is', 'pH 7 is', '(b) the', 'b) the', '(ii) the', '`x` is']) {
    const first = `Here the first ${stones(14)}.`;
    assert.deepEqual(whys(notes(`${first} ${start} ${stones(13)}.`)), [], start);
    assert.equal(whys(notes(`${first} ${start} ${stones(LONG)}.`)).length, 1, `${start}: a long one is still named`);
  }
  // After an abbreviation it goes on.
  for (const on of ['e.g. a stone', 'vs. the stone', 'etc. and so', 'approx. in one', 'e.g. x is one', '(i.e. μ is one)', 'as in Fig. (a) shows', 'as Fig. 3 shows', 'by Dr. Stone', 'as No. 5 is']) assert.equal(whys(notes(`Here the first ${stones(12)} ${on} ${stones(12)}.`)).length, 1, on);
});

test('a sentence ends where its own language ends it, with a space after it or none', () => {
  for (const [name, text] of [
    ['Hindi', 'पौधे अपना खाना खुद बनाते हैं। वे जड़ों से पानी लेते हैं। वे पत्तों से हवा लेते हैं। सूरज की रोशनी उन्हें ताकत देती है। ऐसे पत्तों में चीनी बनती है॥ यह हर दिन होता है।'],
    ['Bengali', 'গাছ নিজের খাবার নিজে তৈরি করে। তারা শিকড় দিয়ে জল নেয়। তারা পাতা দিয়ে বাতাস নেয়। সূর্যের আলো তাদের শক্তি দেয়। এভাবে পাতায় চিনি তৈরি হয়।'],
    ['Urdu', 'پودے اپنا کھانا خود بناتے ہیں۔ وہ جڑوں سے پانی لیتے ہیں۔ وہ پتوں سے ہوا لیتے ہیں۔ سورج کی روشنی انہیں طاقت دیتی ہے۔ اس طرح پتوں میں چینی بنتی ہے۔'],
    ['Arabic', 'هل تصنع النباتات طعامها بنفسها؟ من أين تأخذ الماء كل يوم؟ من أين تأخذ الهواء كل يوم؟ من أين تأخذ القوة كل يوم؟ أين يتكون السكر في الأوراق الخضراء؟'],
    ['Armenian', 'Բույսերն իրենց սնունդը պատրաստում են։ Նրանք ջուր են վերցնում արմատներից։ Նրանք օդ են վերցնում տերևներից։ Արևի լույսը նրանց ուժ է տալիս։ Այսպես տերևներում շաքար է առաջանում։'],
    ['Chinese', Array(8).fill('植物，每一天，都自己，做食物。它们，用根，吸水！真的，吗？').join('')],
    ['Chinese, in quotes', Array(12).fill('他说：“植物，自己，做食物。”她说：「是，吗？」').join('')],
  ]) assert.deepEqual(whys(notes(text)), [], name);
  assert.deepEqual(whys(notes(`${Array(LONG + 1).fill('पौधे').join(' ')}। वे पानी लेते हैं।`)), [`${LONG + 1} words in one go: make it two sentences`], 'one that is long is still named');
});

test('a lesson with nothing hard is said to be so only as far as its language is read', () => {
  const fine = (...texts) => {
    const { lines, fine } = plainNotes(notes(...texts), brief());
    assert.deepEqual(lines, [], texts[0]);
    return fine;
  };
  assert.equal(fine(...PLAIN), 'no sentence was found hard to follow');
  assert.equal(fine('The sign for a tree, 木, is a picture. Two of them, 林, are a wood. Three of them, 森, are a forest.'), 'no sentence was found hard to follow', 'an English one on Chinese signs');
  // Of a language with spaces between its words, only the length of the sentences is looked at.
  for (const text of [
    'Die Pflanze macht ihr Essen selbst. Sie holt Wasser aus der Erde. Das Licht gibt ihr die Kraft dazu.',
    'पौधे अपना खाना खुद बनाते हैं। वे जड़ों से पानी लेते हैं। वे पत्तों से हवा लेते हैं।',
  ]) assert.equal(fine(text), 'no sentence was found too long', text);
  // One that puts none there is not read at all, however long its sentences are.
  for (const text of [
    '植物用光把水和二氧化碳（CO₂）变成糖和氧气，这个过程非常复杂，因为它包括很多不同的步骤，而且每个步骤都需要不同的酶，所以我们必须一步一步地学习它。',
    '植物は光を使って、水と二酸化炭素から糖と酸素を作りますが、この過程はとても複雑で、たくさんの段階があるので、一つずつ学ばなければなりません。',
    'พืชสร้างอาหารของตัวเองได้ รากดูดน้ำจากดินขึ้นมา ใบรับอากาศเข้าไป แสงแดดให้พลังงานแก่ใบ แล้วใบก็สร้างน้ำตาลขึ้นมา',
  ]) assert.equal(fine(text), null, text);
  assert.equal(plainNotes(notes(LONG_ONE), brief()).fine, null, 'one with a hard sentence');
});

test('a word that comes too early, or a few hard sentences, are no reason to send the whole lesson again', () => {
  const early = notes('Hydroxide comes from the left. Then hydroxide pushes the ball, and that is the end of it.');
  const [head, line] = plainNotes(early, brief(CHEMISTRY)).lines;
  assert.match(head, /don't send it again/);
  assert.match(line, /"Hydroxide" comes before what it is/);
  // One to three hard sentences are for the next lesson too: a new round is for many, and not once they have begun.
  const some = (n) => plainNotes(notes(...Array.from({ length: n }, (_, i) => `${i} ${LONG_ONE}`)), brief()).lines[0];
  for (const n of [1, 3]) assert.match(some(n), /^The lesson is fine as it is: don't send it again\. .*next time write so/);
  assert.match(some(4), /Unless they have begun, .*call teach once more/);
});

// The two are measured in turn and the quickest of each counts: what else runs on the machine makes some rounds slower, not all.
test('reading a lesson for hard sentences costs little beside checking it', () => {
  const took = (f) => {
    const from = performance.now();
    f();
    return performance.now() - from;
  };
  const { lesson, research } = BASICS;
  let [plain, check] = [Infinity, Infinity];
  for (let i = 0; i < 60; i++) {
    plain = Math.min(plain, took(() => hardSentences(lesson, research)));
    check = Math.min(check, took(() => checkLesson(lesson, { brief: research })));
  }
  assert.ok(plain < 3 * check, `${plain.toFixed(2)} ms, and the checks ${check.toFixed(2)} ms`);
});

test('plain texts get no remark; the same said as a textbook does gets one', () => {
  assert.deepEqual(hardSentences(notes(...PLAIN), brief(`${SN2} ${CHEMISTRY} The halfway moment is the transition state. A magnet pushes a wire.`)), []);
  for (const [book, research] of [
    ['A force acts on the conductor owing to the interaction of the current with the magnetic field, and the conductor moves.', 'The conductor moves in the field.'],
    ['Chlorophyll exhibits strong absorption of light. Chlorophyll is green.', 'Chlorophyll absorbs light.'],
    ['Fermentation results in the production of gas by the yeast, and the retention of the gas by the gluten network causes the dough to rise.', ''],
  ]) assert.ok(hardSentences(notes(book), brief(research)).length > 0, book);
});

test('the worked examples, which a model copies, have no sentence to say again', async () => {
  for (const name of ['balisong-y2k', 'quicksort', 'python-basics']) {
    const { research, lesson } = await load(name);
    assert.deepEqual(hardSentences(lesson, research), [], name);
  }
});

test('the worked examples teach a rule before they ask for it, and tell it whole', async () => {
  const [python, quicksort] = [(await load('python-basics')).lesson.blocks, QUICK.lesson.blocks];
  const asked = python.findIndex((b) => b.type === 'practice' && JSON.stringify(b.problems).includes('fruits[1:3]'));
  assert.ok(asked > 0);
  assert.ok(python.slice(0, asked).some((b) => /\bslice\b.* stops before /.test(b.text ?? '')), 'a slice leaves out its end');
  assert.match(quicksort[0].text, /shorter goes to the left, everyone taller to the right/);
});

// ---- What teach says ---------------------------------------------------------------------------------------------

async function connect() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>', fetch: async () => { throw new Error('offline'); } })()).connect(a);
  const client = new Client({ name: 'learn-plain-test', version: '0.0.0' });
  await client.connect(b);
  return client;
}

test('teach shows a lesson that is hard to follow and names the sentences, eight at most; practice says nothing of it', async () => {
  const client = await connect();
  try {
    const { structuredContent } = await client.callTool({ name: 'save_research', arguments: QUICK.research });
    const lesson = copy(QUICK.lesson);
    lesson.blocks.find((b) => b.type === 'note').text = LONG_ONE;
    lesson.blocks.find((b) => b.type === 'practice').problems[0].solution = [LONG_ONE, `So: ${LONG_ONE}`, `Then: ${LONG_ONE}`];
    const taught = await client.callTool({ name: 'teach', arguments: { research: structuredContent.research, lesson } });
    assert.notEqual(taught.isError, true, 'the lesson is shown');
    assert.deepEqual(taught.structuredContent.lesson, lesson);
    const lines = taught.content[0].text.split('\n');
    const at = lines.findIndex((l) => /^Hard to follow/.test(l));
    assert.match(lines[at], /as to a bright five-year-old, just as true and shorter, and call teach once more with the whole lesson/);
    assert.match(lines[at + 1], /^- blocks\[\d+\]\.text: “The execution of the comparison .*…” \d+ words in one go: make it two sentences; .*\.$/);
    assert.ok(!lines.some((l) => /Next time/.test(l)), 'the examples get no line on what the next lesson should do better');

    const hard = notes(...Array(12).fill(0).map((_, i) => `${i} ${LONG_ONE}`));
    const said = plainNotes(hard, brief()).lines;
    assert.equal(said.length, 10);
    assert.equal(said.at(-1), '- and 4 more like these.');

    const problems = [{ kind: 'number', q: 'How many?', answer: 1, solution: [LONG_ONE], hint: LONG_ONE }];
    const practised = await client.callTool({ name: 'practice', arguments: { research: structuredContent.research, problems, sources: [1] } });
    assert.notEqual(practised.isError, true, practised.content[0].text);
    assert.doesNotMatch(practised.content[0].text, /Hard to follow/);
  } finally {
    await client.close();
  }
});

test('the fullest lesson the limits allow is read in a moment', () => {
  const text = `${'Hydroxide moves the electron and the bond on '.repeat(12)}`.slice(0, LIMITS.line - 1).concat('.');
  const question = { kind: 'choice', q: text, options: Array(5).fill(0).map((_, k) => `${k} ${text}`.slice(0, LIMITS.line)), answer: 0, why: [null, text, text, text, text], because: text, hint: text };
  const lesson = { ...notes(), blocks: Array(LIMITS.blocks).fill(0).map((_, i) => ({ type: 'quiz', id: `q${i}`, title: 'Q', questions: Array(LIMITS.questions).fill(0).map(() => ({ ...question, again: { ...question, kind: undefined } })), sources: [1] })) };
  const start = performance.now();
  assert.ok(hardSentences(lesson, brief(CHEMISTRY)).length > 1000);
  const took = performance.now() - start;
  assert.ok(took < 5000, `${Math.round(took)} ms`);
});

// ---- What the model is told ---------------------------------------------------------------------------------------

test('the tutor explains the same way, the plan asks for a comparison, and practice says it of its hints and solutions', async () => {
  const rule = INSTRUCTIONS.split('\n').filter((l) => /five-year-old/.test(l));
  assert.equal(rule.length, 1, 'once');
  assert.match(rule[0], /^- Explain as to a bright five-year-old: start from something they have seen or done, .*the course's word last\. Keep it true and short/);
  assert.match(INSTRUCTIONS, /"explain it like I'm 5"/);
  const client = await connect();
  try {
    for (const kind of ['skill', 'algorithm', 'concept']) {
      const { content } = await client.callTool({ name: 'research_plan', arguments: { topic: 'x', kind } });
      assert.equal(content[0].text.split('\n').filter((l) => /everyday thing it is like, and where the likeness stops/.test(l)).length, 1, kind);
    }
    const saved = await client.callTool({ name: 'save_research', arguments: QUICK.research });
    assert.match(saved.content[0].text, /^Write what teaches as for a bright five-year-old, as teach's text says; what asks stays at the level of the course\. All of it, titles too, in full stops and commas, with no dash and no colon\.$/m);
    const { tools } = await client.listTools();
    assert.match(tools.find((t) => t.name === 'practice').description, /problems stay at the level of the course; hints and worked solutions explain as to a bright five-year-old/);
  } finally {
    await client.close();
  }
});

test('the lessons built here are ones the server takes', () => {
  assert.deepEqual(checkLesson(notes(...PLAIN)), []);
});

test('a word of what the research says they need to know first is theirs already; the others are not', () => {
  const lesson = notes('Atoms hold electrons. Then an enzyme moves the electrons on, and the enzyme lets go.');
  const research = { ...brief('An enzyme moves electrons from atom to atom.') };
  const named = (more) => hardSentences(lesson, { ...research, ...more }).flatMap((h) => h.why).join('; ');
  assert.match(named({}), /"electrons" comes before what it is/);
  const known = named({ prerequisites: ['What an atom and an electron are'] });
  assert.doesNotMatch(known, /electrons/);
  assert.match(known, /"enzyme" comes before what it is/);
});

test('a word that a pose of a 3D model has named is known from then on, as one on a drawing is', () => {
  const model = (more) => ({ type: 'rig', id: 'm', title: 'The motor', parts: [{ id: 'coil', shape: 'box', size: [1, 1, 1] }], keyframes: [{ t: 0, caption: 'Look at the ring.', ...more }, { t: 1, turn: [0, 0, 90], names: { coil: '' } }] });
  const lesson = (more) => ({ ...notes(), blocks: [model(more), ...notes('The commutator turns. So the commutator swaps the ends.').blocks] });
  const research = brief('The commutator swaps the ends of the coil.');
  assert.equal(whys(lesson({ names: { coil: '' } }), research).length, 1);
  assert.deepEqual(whys(lesson({ names: { coil: 'Commutator' } }), research), []);
  assert.deepEqual(whys(lesson({ arrows: [{ on: 'coil', way: [1, 0, 0], says: 'The commutator' }] }), research), []);
});

test('in a table a cell’s idea may stand to its left, in the same row', () => {
  const table = (...cells) => ({ ...notes(), blocks: [{ type: 'compare', id: 'e', columns: ['What happens', 'Its name'], rows: [{ aspect: 'In water', cells }], sources: [1] }, ...notes('Then the hydration holds it in place.').blocks] });
  const research = brief('In hydration water goes round an ion.');
  assert.deepEqual(whys(table('Water sits round it as a coat.', 'Hydration'), research), []);
  const early = (...cells) => whys(table(...cells), research).filter((why) => why.startsWith('"Hydration" comes before')).length;
  assert.equal(early('No', 'Hydration'), 1, 'a word or two is no idea');
  assert.equal(early('Hydration', 'Water sits round it as a coat.'), 1, 'to its right is too late');
});

test('a word that names a part of the student’s own notes is theirs already', () => {
  const lesson = notes('Osmosis starts here. Then osmosis pushes water in, and that is the end of it.');
  const source = { id: 1, title: 'Osmosis in short', part: 'page 1', type: 'notes', note: 'x' };
  assert.equal(whysOf(lesson, [{ ...source, url: 'https://example.org/a' }]).length, 1);
  assert.deepEqual(whysOf(lesson, [source]), []);
  function whysOf(l, sources) {
    return hardSentences(l, { ...brief('Osmosis moves water.'), sources });
  }
});
