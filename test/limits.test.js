// The lengths and counts the tools' schemas state, so a lesson is not sent back for a limit nobody told the model:
// every text and list states its own, and each is the one the check uses. Then what a reply says of a list that is too
// long, what the model is told each kind of block is for, and the room teach takes in a chat.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { checkLesson, cleanLesson, lessonNotes, readLesson, BLOCK_TYPES, LIMITS, PROBLEM_KINDS, QUESTION_KINDS, SHAPE_KINDS } from '../src/lesson/check.js';
import { TONES } from '../src/lesson/rig.js';
import { pictureStock } from '../src/lesson/pictures.js';
import { createLearn, MAX_CALL } from '../src/learn.js';
import { BRIEF_LIMITS } from '../src/research/brief.js';
import { hostedStore } from '../src/store.js';
import { isAccepted, readNumber, reasonFor } from '../src/page/answers.js';

// Everything the tests wait for is waited for here, before the first of them. When only some are run, by name, Node can
// run after() while a before(), or an await between two tests, still has to end.
const FORMAT = await readFile(new URL('../docs/lesson-format.md', import.meta.url), 'utf8');
const QUICK = JSON.parse(await readFile(new URL('../docs/examples/quicksort.json', import.meta.url), 'utf8'));

// The tools as a chat gets them.
const store = hostedStore();
const [ours, theirs] = InMemoryTransport.createLinkedPair();
await (await createLearn(store, { page: () => '<!doctype html><title>Lesson</title>' })()).connect(ours);
const client = new Client({ name: 'learn-limits-test', version: '0.0.0' });
await client.connect(theirs);
const { tools } = await client.listTools();
after(() => client.close());
const [teach, practice] = ['teach', 'practice'].map((name) => tools.find((t) => t.name === name));
const kinds = () => teach.inputSchema.properties.lesson.properties.blocks.items.oneOf;

// ---- The fullest lesson -------------------------------------------------------------------------------------------
// A block of every kind, with questions, problems and shapes of every kind and every optional field, where each text is
// as long and each list as full as the check allows.

const upto = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const long = (max, end) => String(end).padStart(max, 'x'); // a text of max characters that ends in end
const line = (end) => long(LIMITS.line, end);
const named = (end) => String(end).padStart(LIMITS.id, 'n'); // a name, which has no letter of three bytes
const NOVEL = { topic: 'Flips', kind: 'skill', sources: [{ id: 1 }, { id: 2 }], references: [{ id: named('pro') }], examples: [{ text: 'Count the flips you land in a minute.', source: 1 }] };

// photo: whether its photos are named by file or found by search, as a photo has one of the two.
function fullest(photo) {
  const image = () => ({ [photo]: photo === 'file' ? long(LIMITS.file, '.jpg') : long(LIMITS.short, 'words'), alt: long(LIMITS.alt, 'alt'), caption: long(LIMITS.alt, 'caption') });
  const pointing = () => ({ diagram: named('drawing'), highlight: upto(LIMITS.highlight, (i) => named(`s${i}`)) });
  const points = () => upto(LIMITS.points, (i) => [i, i]);
  const shape = {
    circle: () => ({ at: [9, 9], r: 2 }),
    ellipse: () => ({ at: [9, 9], r: [2, 1] }),
    rect: () => ({ at: [0, 0], size: [9, 9], corner: 1 }),
    path: () => ({ points: points(), curve: true, closed: true }),
    arrow: () => ({ points: points(), curve: true }),
    region: () => ({ points: points() }),
  };
  const choice = () => ({ options: upto(LIMITS.options, line), answer: LIMITS.options - 1, why: upto(LIMITS.options, (i) => (i < LIMITS.options - 1 ? line(i) : null)) });
  // A question shows a drawing or a photo, not both: the first of a kind has the one, the next the other.
  const shows = (round) => {
    if (round % 2 === 0) return { ...pointing(), hide: pointing().highlight };
    const { caption: _caption, ...shot } = image();
    return { image: shot };
  };
  const asked = () => ({ q: line('asked'), because: line('because'), hint: line('hint') });
  const twice = (make) => (round) => ({ ...make(round), again: make(round) });
  const pick = twice((round) => ({ ...asked(), ...choice(), reveal: pointing(), ...shows(round) }));
  const question = {
    choice: pick,
    predict: pick,
    order: twice((round) => ({ ...asked(), items: upto(LIMITS.order, (i) => long(LIMITS.short, i)), ...shows(round) })),
    label: twice(() => ({ ...asked(), diagram: named('drawing'), targets: upto(LIMITS.targets, (i) => named(`s${i}`)) })),
  };
  const set = () => ({ q: line('set'), hint: line('hint'), solution: upto(LIMITS.solution, line) });
  const wrong = (answer) => upto(LIMITS.wrong, (i) => ({ answer: answer(i), why: line('why') }));
  const problem = {
    number: twice((round) => ({ ...set(), answer: 8, tolerance: 1, unit: long(LIMITS.short, 'cm'), wrong: wrong((i) => 10 * (i + 1)), ...shows(round) })),
    text: twice((round) => ({ ...set(), accept: upto(LIMITS.accept, (i) => long(LIMITS.short, `yes ${i}`)), wrong: wrong((i) => long(LIMITS.short, `no ${i}`)), ...shows(round) })),
    choice: twice((round) => ({ ...set(), ...choice(), ...shows(round) })),
  };
  const every = (all, make) => (i) => ({ kind: all[i % all.length], ...make[all[i % all.length]](Math.floor(i / all.length)) });
  const lastLines = (n) => (i) => ({ line: LIMITS.codeLines - n + 1 + i, text: long(LIMITS.step, i) });
  const program = (start) => `${start}${'\n#'.repeat(LIMITS.codeLines - 1)}`.padEnd(LIMITS.code, '#');
  const block = {
    note: { text: long(LIMITS.note, 'note'), image: image() },
    diagram: {
      view: [LIMITS.view, LIMITS.view],
      shapes: upto(LIMITS.shapes, (i) => ({ ...every(SHAPE_KINDS, shape)(i), id: named(`s${i}`), style: 'dashed' })),
      labels: upto(LIMITS.shapes, (i) => ({ on: named(`s${i}`), text: long(LIMITS.short, i), side: 'left' })),
      text: line('text'),
      step: true,
    },
    // They go through a drawing and a rig, or through a program.
    steps: {
      ...(photo === 'file' ? { diagram: named('drawing') } : { code: named('code') }),
      items: upto(LIMITS.steps, (i) => ({
        text: long(LIMITS.step, i),
        image: image(),
        ...(photo === 'file' ? { highlight: pointing().highlight, rig: named('model'), t: LIMITS.seconds } : { lines: upto(LIMITS.highlight, (k) => LIMITS.codeLines - LIMITS.highlight + 1 + k) }),
        tip: line('tip'),
        mistake: line('mistake'),
        why: line('why'),
      })),
      tries: { count: LIMITS.tries, target: LIMITS.tries, what: long(LIMITS.step, 'what') },
    },
    cycle: { loop: true, stages: upto(LIMITS.stages, (i) => ({ name: long(LIMITS.short, i), text: line(i), ...pointing() })) },
    compare: { columns: upto(LIMITS.columns, (i) => long(LIMITS.title, i)), rows: upto(LIMITS.rows, (i) => ({ aspect: long(LIMITS.title, i), cells: upto(LIMITS.columns, line) })) },
    flashcards: { cards: upto(LIMITS.cards, (i) => ({ front: line(i), back: line(i), ...pointing() })) },
    quiz: { questions: upto(LIMITS.questions, every(QUESTION_KINDS, question)) },
    practice: { problems: upto(LIMITS.problems, every(PROBLEM_KINDS, problem)) },
    algorithm: { algorithm: 'quick', input: upto(LIMITS.array[1], () => 99) },
    // One part of each way to be there: a box on a hinge, a piece of a ring, a hand, a tube along a path, a rod between two.
    rig: {
      view: [180, 80],
      parts: [
        { id: named('p0'), shape: 'box', size: [1, 1, 1], at: [0, 0, 0], offset: [0, 0, 0], tilt: [0, 0, 0], tone: 'ink', print: 'xxx' },
        ...upto(LIMITS.parts - 5, (i) => ({ id: named(`p${i + 1}`), parent: named('p0'), shape: 'gear', size: [1, 1, 1], at: [0, 0, 0], offset: [0, 0, 0], tilt: [0, 0, 0], axis: 'x', tone: 'ink', n: 80, print: 'xxx' })),
        { id: named('ring'), parent: named('p0'), shape: 'ring', size: [1, 1, 1], arc: [0, 90], hole: LIMITS.hole[1] },
        { id: named('hand'), parent: named('p0'), shape: 'hand', size: [1, 1, 1], kind: 'right thumb' },
        { id: named('tube'), parent: named('p0'), shape: 'tube', path: upto(LIMITS.path[1], (i) => [i, 0, 0]), thick: 1 },
        { id: named('rod'), parent: named('p0'), shape: 'cylinder', between: [named('p1'), named('p2')], thick: 1 },
      ],
      keyframes: upto(LIMITS.keyframes, (i) => ({
        t: (LIMITS.seconds * i) / (LIMITS.keyframes - 1),
        caption: line(i),
        joints: { [named('p1')]: LIMITS.angle },
        slide: { [named('p1')]: [0, 0, 0] },
        turn: [0, 0, 0],
        move: [0, 0, 0],
        // In the last pose all but the root is hidden, so nothing in it can be named.
        ...(i < LIMITS.keyframes - 1
          ? {
              names: Object.fromEntries(upto(LIMITS.names, (k) => [named(`p${k + 5}`), long(LIMITS.says, k)])),
              arrows: upto(LIMITS.arrows, (k) => ({ on: named(`p${k + 1}`), way: [0, 1, 0], kind: 'push', says: long(LIMITS.says, k) })),
              flow: { [named('tube')]: 1 },
              half: upto(LIMITS.half, () => named('rod')),
            }
          : { hide: [...upto(LIMITS.parts - 5, (k) => named(`p${k + 1}`)), ...['ring', 'hand', 'tube', 'rod'].map(named)] }),
      })),
    },
    footage: { track: 'hands', references: upto(LIMITS.references, () => named('pro')), checkpoints: upto(LIMITS.checkpoints, (i) => ({ name: long(LIMITS.short, i), what: line(i) })) },
    code: {
      language: 'python',
      ...(photo === 'file' ? { task: 'modify', solution: program('a = 2') } : { task: 'predict', because: line('because') }),
      prompt: line('prompt'),
      code: program('a = 1'),
      hint: line('hint'),
      notes: upto(LIMITS.notes, lastLines(LIMITS.notes)),
      also: upto(LIMITS.also, (i) => ({ language: long(LIMITS.language, `Java ${i}`), code: program('a'), match: upto(LIMITS.codeLines, (k) => ({ python: k + 1, line: k + 1 })), differs: upto(LIMITS.notes, lastLines(LIMITS.notes)) })),
    },
    scene: { picture: named('picture') },
  };
  const id = { diagram: named('drawing'), rig: named('model') };
  return {
    topic: long(LIMITS.title, 'topic'),
    goal: long(LIMITS.goal, 'goal'),
    image: image(),
    level: 'beginner',
    pace: 'steps',
    keyPoints: upto(LIMITS.keyPoints, (i) => long(LIMITS.keyPoint, i)),
    // There is one kind more than a lesson may have blocks: one of the two has no scene, and the other no cycle.
    blocks: BLOCK_TYPES.filter((type) => type !== (photo === 'file' ? 'scene' : 'cycle')).map((type) => ({
      type,
      id: id[type] ?? named(type),
      title: long(LIMITS.title, 'title'),
      summary: long(LIMITS.summary, 'summary'),
      ask: upto(LIMITS.asks, (i) => long(LIMITS.ask, i)),
      ...(['algorithm', 'rig', 'footage', 'scene'].includes(type) ? {} : { sources: [1, 2] }),
      ...block[type],
    })),
  };
}

// ---- Going along a schema, and a lesson ---------------------------------------------------------------------------
// Each place has a name, such as "blocks[].quiz.questions[].order.items[]": the kind of a block, question, problem or
// shape is part of it, and "(name)" is a key the model picks.

// Two kinds with the same fields are described once, and are a place each.
const kindsOf = ({ type, kind } = {}) => [(type ?? kind)?.enum ?? (type ?? kind)?.const].flat().map((k) => (k ? `.${k}` : ''));
function* inSchema(s, name) {
  if (s.oneOf ?? s.anyOf) {
    for (const option of s.oneOf ?? s.anyOf) for (const kind of option.properties ? kindsOf(option.properties) : ['']) yield* inSchema(option, name + kind);
    return;
  }
  if (s.type !== 'null') yield [name, s];
  for (const [k, p] of Object.entries(s.properties ?? {})) {
    const at = name ? `${name}.${k}` : k;
    yield* inSchema(p, at);
    // An "again" is said to be the same object without kind and again: so are its places.
    if (k === 'again') for (const [own, field] of Object.entries(s.properties)) if (own !== 'kind' && own !== 'again') yield* inSchema(field, `${at}.${own}`);
  }
  if (s.propertyNames) yield* inSchema(s.propertyNames, `${name}.(name)`);
  if (s.additionalProperties?.type) yield* inSchema(s.additionalProperties, `${name}.(name)=`);
  if (s.type === 'array' && !s.prefixItems) yield* inSchema(s.items, `${name}[]`);
}
// Every place in a value, named the same way: { name, where, v, put }. where is how a message names it once it is v; put
// changes it.
const KINDS = [...BLOCK_TYPES, ...QUESTION_KINDS, ...PROBLEM_KINDS, ...SHAPE_KINDS];
function* inValue(v, name, where, put) {
  if (KINDS.includes(v?.type ?? v?.kind)) name += `.${v.type ?? v.kind}`;
  yield { name, where: () => where, v, put };
  if (Array.isArray(v)) {
    for (const [i, x] of v.entries()) yield* inValue(x, `${name}[]`, `${where}[${i}]`, (to) => (v[i] = to));
  } else if (v !== null && typeof v === 'object') {
    const at = (s, k) => (s ? `${s}.${k}` : k);
    for (const [k, x] of Object.entries(v)) {
      const joint = /\.(?:joints|slide|names|flow)$/.test(name); // a table by part
      if (joint) {
        const rename = (from, to) => Object.assign(v, { [to]: v[from] }) && delete v[from];
        let key = k;
        yield { name: `${name}.(name)`, where: (to) => `${where}.${to}`, v: k, put: (to) => { if (to !== key) rename(key, to); key = to; } };
      }
      yield* inValue(x, joint ? `${name}.(name)=` : at(name, k), at(where, k), (to) => (v[k] = to));
    }
  }
}

// ---- What the schemas state ---------------------------------------------------------------------------------------

test('every text in teach’s and practice’s schemas states its length, and every list its count', () => {
  for (const tool of [teach, practice]) {
    const missing = [];
    for (const [name, s] of inSchema(tool.inputSchema, '')) {
      const needs = (key) => Number.isInteger(s[key]) || missing.push(`${name}: ${key}`);
      if ([s.type].flat().includes('string') && !s.enum && !s.const) needs('maxLength'); // a reason may be text or null
      if (s.type === 'array' && !s.prefixItems) {
        needs('minItems');
        // A block may cite every source the research has.
        if (!name.endsWith('sources')) needs('maxItems');
      }
    }
    assert.deepEqual(missing, [], tool.name);
  }
});

test('the numbers stated are the ones checked: at each one a lesson passes, and one past it is refused with the field named', () => {
  const stated = new Map(inSchema(teach.inputSchema.properties.lesson, ''));
  const seen = new Set();
  const how = { brief: NOVEL, wrongPicture: pictureStock({ [named('picture')]: {} }).wrong };
  for (const photo of ['file', 'search']) {
    const lesson = fullest(photo);
    assert.deepEqual(checkLesson(lesson, how), [], 'the fullest lesson passes');
    const all = [...inValue(lesson, '', '', null)].filter((p) => p.v !== null);
    // What the check says of one place once its value is changed. Whole numbers to sort are named by their list.
    const said = (place, to) => {
      place.put(to);
      const where = place.where(to).replace(/(\.input)\[\d+\]$/, '$1');
      const problems = checkLesson(lesson, how).filter((p) => p.startsWith(`${where}: `));
      place.put(place.v);
      return problems;
    };
    for (const [name, s] of stated) {
      const [first, last] = [all.find((p) => p.name === name), all.findLast((p) => p.name === name)];
      if (!first) continue;
      const fits = (place, to, what) => assert.deepEqual(said(place, to), [], `${name}: ${what} is taken`);
      const refused = (place, to, what) => assert.notDeepEqual(said(place, to), [], `${name}: ${what} is refused`);
      seen.add(name);
      if (s.maxLength !== undefined) {
        assert.equal(last.v.length, s.maxLength, `${name} takes as many characters as its schema says`);
        refused(last, `x${last.v}`, `${s.maxLength + 1} characters`);
      }
      if (s.maxItems !== undefined && !s.prefixItems) {
        assert.equal(last.v.length, s.maxItems, `${name} takes as many entries as its schema says`);
        refused(last, [...last.v, last.v.at(-1)], `${s.maxItems + 1} entries`);
      }
      if (s.minItems > 0 && !s.prefixItems) {
        // There are as many reasons as options and cells as columns, so those are cut with them.
        const beside = all.find((p) => p.where() === first.where().replace(/\.why$/, '.options').replace(/\.rows\[\d+\]\.cells$/, '.columns'));
        if (beside !== first) beside.put(beside.v.slice(0, s.minItems));
        fits(first, first.v.slice(0, s.minItems), `${s.minItems} entries`);
        beside.put(beside.v);
        refused(first, first.v.slice(0, s.minItems - 1), `${s.minItems - 1} entries`);
      }
      if (s.maximum !== undefined) {
        assert.equal(last.v, s.maximum, `${name} goes as high as its schema says`);
        refused(last, s.maximum + 1, s.maximum + 1);
      }
      if (s.minimum !== undefined) {
        fits(first, s.minimum, s.minimum);
        refused(first, s.minimum - 1, s.minimum - 1);
      }
    }
  }
  assert.deepEqual([...stated.keys()].filter((name) => !seen.has(name)), [], 'every place in the schema was tried');
});

test('practice states the same numbers for its problems, and its own title and research id take what they say', async () => {
  const teaches = kinds().find((b) => b.properties.type.const === 'practice');
  const { research, title, problems, sources } = practice.inputSchema.properties;
  // The same problems, but for the pictures, which a set has none of.
  const plain = structuredClone(teaches.properties.problems);
  for (const { properties } of plain.items.oneOf) for (const of of [properties, properties.again.properties]) for (const shown of ['diagram', 'highlight', 'hide', 'image']) assert.ok(of[shown] && delete of[shown]);
  assert.deepEqual(problems, plain);
  assert.equal(sources.minItems, 1);
  assert.equal(teach.inputSchema.properties.research.maxLength, research.maxLength);
  const id = `r-${'a'.repeat(research.maxLength - 2)}`;
  await store.saveBrief(id, NOVEL);
  const given = { research: id, title: 'x'.repeat(title.maxLength), problems: [{ kind: 'number', q: 'How many is 2 more than 6?', answer: 8, solution: ['6 + 2 = 8.'] }], sources: [1] };
  const call = async (args) => client.callTool({ name: 'practice', arguments: args });
  assert.equal((await call(given)).isError, undefined, 'at both limits');
  assert.match((await call({ ...given, title: `${given.title}x` })).content[0].text, new RegExp(`at most ${title.maxLength} characters`));
  assert.match((await call({ ...given, research: `${id}a` })).content[0].text, /no saved research/);
});

test('practice works for every topic research takes: the heading and the goal it writes keep to the limits', async () => {
  const problems = [{ kind: 'number', q: 'How many is 2 more than 6?', answer: 8, solution: ['6 + 2 = 8.'] }];
  const set = async (topic, title) => {
    const saved = await client.callTool({ name: 'save_research', arguments: { ...QUICK.research, topic } });
    const r = await client.callTool({ name: 'practice', arguments: { research: saved.structuredContent.research, title, problems, sources: [1] } });
    assert.equal(r.isError, undefined, `a topic of ${topic.length}: ${r.content[0].text}`);
    return r.structuredContent.lesson;
  };
  const said = (goal) => goal.match(/^More practice on (.*), new problems each time\.$/)[1];
  // One that fits is there whole.
  const short = await set('Quicksort');
  assert.deepEqual([short.topic, said(short.goal)], ['Practice: Quicksort', 'Quicksort']);
  const words = 'How the moon makes the tides: why most coasts get two high tides a day, what spring and neap tides are, and how to read a tide table before a walk on the beach.'.padEnd(BRIEF_LIMITS.short, '.');
  // Writing with next to no spaces, and characters that count as two.
  for (const [what, long, cut] of [['words', words, /^How the moon .*[a-z]…$/], ['one space', '潮汐 '.padEnd(BRIEF_LIMITS.short, '潮'), /^潮汐 潮{80,}…$/], ['pairs', '🌊'.repeat(BRIEF_LIMITS.short / 2), /^(?:🌊){45,}…$/u]]) {
    const { topic, goal } = await set(long);
    assert.match(topic.replace(/^Practice: /, ''), cut, what);
    assert.match(said(goal), cut, what);
    assert.ok(topic.length <= LIMITS.title && goal.length <= LIMITS.goal, what);
    assert.ok(long.startsWith(said(goal).slice(0, -1)), what);
    // The title the model gives is the heading, whatever the topic.
    assert.equal((await set(long, 'Tides, again')).topic, 'Tides, again');
  }
  assert.ok(`${words} `.startsWith(`${said((await set(words)).goal).slice(0, -1)} `), 'cut after a word');
  // Every length from where the topic first has to be cut.
  for (const n of [109, 110, 111, 118, 119, 120]) await set(words.slice(0, n));
});

// ---- The two limits raised ----------------------------------------------------------------------------------------

const base = (type, fields) => ({ type, id: type, sources: [1], ...fields });
const lessonOf = (...blocks) => ({ topic: 'T', goal: 'G', blocks });
const check = (lesson) => checkLesson(lesson, { brief: NOVEL });

test('a problem takes 20 accepted answers and a photo the longest name Commons has, on the server and on the page', () => {
  assert.equal(LIMITS.accept, 20);
  assert.equal(LIMITS.file, 240);
  const accept = (n) => upto(n, (i) => `answer ${i}`);
  const typed = (n) => lessonOf(base('practice', { problems: [{ kind: 'text', q: 'Which one?', accept: accept(n), solution: ['This one.'], again: { q: 'And here?', accept: accept(n), solution: ['That one.'] } }] }));
  const pictured = (n) => ({ ...lessonOf(base('note', { text: 'A note.', image: { file: long(n, '.jpg'), alt: 'A beach' } })), image: { file: long(n, '.jpg'), alt: 'A beach' } });
  for (const lesson of [typed(9), typed(20), pictured(125), pictured(240)]) {
    assert.deepEqual(check(lesson), []);
    assert.deepEqual(readLesson(lesson, { brief: NOVEL }), { lesson, leftOut: [], problems: [] });
  }
  assert.deepEqual(check(typed(21)), ['blocks[0].problems[0].accept: must have 1 to 20 entries, not 21', 'blocks[0].problems[0].again.accept: must have 1 to 20 entries, not 21']);
  assert.deepEqual(check(pictured(241)), ['image.file: must be at most 240 characters, not 241', 'blocks[0].image.file: must be at most 240 characters, not 241']);
  assert.match(FORMAT, /1 to 20 answers/);
  assert.match(FORMAT, /at most 240 characters/);
});

// ---- A list that is too long --------------------------------------------------------------------------------------

test('a list that is too long is named with its count, and what is wrong inside it too, and nothing that is not wrong', () => {
  const circles = (n) => upto(n, (i) => ({ kind: 'circle', id: `s${i}`, at: [10 + i, 20], r: i === 3 ? -1 : 2 }));
  const drawing = (n) => ({ type: 'diagram', id: 'd', view: [200, 200], shapes: circles(n), labels: [{ on: 's0', text: 'First' }, { on: `s${n - 1}`, text: 'Last' }] });
  assert.deepEqual(check(lessonOf(drawing(41))), ['blocks[0].shapes: must have 1 to 40 entries, not 41', 'blocks[0].shapes[3].r: must be a number above 0']);
  // Also far over, where the end of the list is not read: a label on it is not said to be on nothing.
  assert.deepEqual(check(lessonOf({ ...drawing(150), view: [200, 200] })).filter((p) => /not a shape/.test(p)), []);

  // A path of too many points is still held against the drawing's edges.
  const path = { kind: 'path', id: 'p', points: upto(41, (i) => (i === 40 ? [201, 0] : [i, i])) };
  assert.deepEqual(check(lessonOf({ type: 'diagram', id: 'd', view: [200, 200], shapes: [path] })), ['blocks[0].shapes[0].points: must have 2 to 40 entries, not 41', 'blocks[0].shapes[0]: goes outside the diagram\'s view, 0 to 200 across and 0 to 200 down']);

  // Six options with five reasons: one option has to go, so a sixth reason is not asked for.
  const ask = { kind: 'choice', q: 'Which?', options: upto(6, (i) => `option ${i}`), answer: 0, why: [null, 'no', 'x'.repeat(401), 'no', 'no'] };
  assert.deepEqual(check(lessonOf(base('quiz', { questions: [ask] }))), ['blocks[0].questions[0].options: must have 2 to 5 entries, not 6', 'blocks[0].questions[0].why[2]: must be at most 400 characters, not 401']);
  // The same for five columns, with four cells in a row.
  const table = base('compare', { columns: upto(5, (i) => `column ${i}`), rows: [{ aspect: 'A row', cells: ['a', 'b', 'c', 'x'.repeat(401)] }] });
  assert.deepEqual(check(lessonOf(table)), ['blocks[0].columns: must have 2 to 4 entries, not 5', 'blocks[0].rows[0].cells[3]: must be at most 400 characters, not 401']);

  // Forty-one parts: a keyframe that turns the last one, and a part that hangs from it, are right.
  const parts = upto(41, (i) => ({ id: `p${i}`, shape: 'box', size: [1, 1, 1], ...(i ? { parent: i === 1 ? 'p40' : 'p0', axis: 'x' } : {}) }));
  assert.deepEqual(check(lessonOf({ type: 'rig', id: 'r', parts, keyframes: [{ t: 0 }, { t: 1, joints: { p40: 90 }, caption: '' }] })), ['blocks[0].parts: must have 1 to 40 entries, not 41', 'blocks[0].keyframes[1].caption: must be some text']);

  // Thirteen blocks: a step may point at the diagram in the last one.
  const blocks = [base('steps', { diagram: 'd', items: [{ text: 'Look.', highlight: ['s0'] }, { text: 'x'.repeat(201) }] }), ...upto(11, (i) => ({ ...base('note', { text: 'A note.' }), id: `n${i}` })), drawing(3)];
  assert.deepEqual(check(lessonOf(...blocks)), ['blocks: must have 1 to 12 entries, not 13', 'blocks[0].items[1].text: must be at most 200 characters, not 201']);
});

test('a list of too few entries has them checked too', () => {
  const [n, w] = [{ text: 'x'.repeat(201) }, 'x'.repeat(401)];
  assert.deepEqual(check(lessonOf(base('steps', { items: [n] }))), ['blocks[0].items: must have 2 to 15 entries, not 1', 'blocks[0].items[0].text: must be at most 200 characters, not 201']);
  const ask = { kind: 'choice', q: 'Which?', options: ['a', 'b', 'c'], answer: 0, why: [null, w] };
  assert.deepEqual(check(lessonOf(base('quiz', { questions: [ask] }))), ['blocks[0].questions[0].why: must have one entry per option (3): why each wrong option is wrong, and null for the right one', 'blocks[0].questions[0].why[1]: must be at most 400 characters, not 401']);
  assert.deepEqual(check({ topic: 'T', goal: 'G', blocks: [] }), ['blocks: must have 1 to 12 entries, not 0']);
});

test('two parts with one name: the second is told so, and the rest is checked as if it had another', () => {
  const part = (id, parent) => ({ id, shape: 'box', size: [1, 1, 1], ...(parent ? { parent, axis: 'x' } : {}) });
  const rig = (parts, joints) => check(lessonOf({ type: 'rig', id: 'r', parts, keyframes: [{ t: 0 }, { t: 1, joints }] }));
  const taken = (id) => `blocks[0].parts[2].id: "${id}" is used by another part`;
  const loop = (...ks) => ks.map((k) => `blocks[0].parts[${k}].parent: the parents go round in a loop`);
  // The first arm has the hinge a keyframe turns.
  assert.deepEqual(rig([part('base'), part('arm', 'base'), part('arm')], { arm: 90 }), [taken('arm'), 'blocks[0].parts: must have exactly one part with no parent (the root), not 2']);
  // A balisong with two handles called "handle": the blade hangs from the first, and the second from the blade or the first.
  for (const on of ['blade', 'handle']) assert.deepEqual(rig([part('handle'), part('blade', 'handle'), part('handle', on)], { blade: 90 }), [taken('handle')]);
  // Parents that do go round in a loop are named, and what hangs from them.
  assert.deepEqual(rig([part('base'), part('a', 'b'), part('b', 'a'), part('c', 'a'), part('d', 'd')], {}), loop(1, 2, 3, 4));
  assert.deepEqual(rig([part('a', 'b'), part('b', 'a'), part('a')], {}), [taken('a'), ...loop(0, 1)]);
});

test('a step that names a rig hears only what is wrong with the step, whatever is wrong with the rig’s keyframes', () => {
  const part = { id: 'base', shape: 'box', size: [1, 1, 1] };
  const said = (keyframes, step) => check(lessonOf({ type: 'rig', id: 'r', parts: [part], keyframes }, base('steps', { items: [{ text: 'Start.', rig: 'r', t: 0 }, { text: 'Turn it.', rig: 'r', ...step }] })));
  const frame = (k, before) => `blocks[0].keyframes[${k}].t: must be after the keyframe before (${before} s) and at most 60 s`;
  const past = (end) => [`blocks[1].items[1].t: must be a time in the rig's move, 0 to ${end} s`];
  // With no time on the last keyframe, or one that goes back, the move's end is not known: any time a move may have is taken.
  for (const last of [{}, { t: '3' }, { t: 0 }, { t: -1 }]) {
    assert.deepEqual(said([{ t: 0 }, last], { t: 3 }), [frame(1, 0)]);
    assert.deepEqual(said([{ t: 0 }, last], { t: 61 }), [frame(1, 0), ...past(60)]);
  }
  assert.deepEqual(said([{ t: 0 }, { t: 2 }, { t: 1 }], { t: 2 }), [frame(2, 2)]);
  assert.deepEqual(said([], { t: 3 }), ['blocks[0].keyframes: must have 2 to 40 entries, not 0']);
  assert.deepEqual(said(undefined, { t: 3 }), ['blocks[0].keyframes: must be a list of 2 to 40']);
  // The end of a move that has one is still the last time a step may name, and a rig that is not there is still not there.
  assert.deepEqual(said([{ t: 0 }, { t: 2 }], { t: 2 }), []);
  assert.deepEqual(said([{ t: 0 }, { t: 2 }], { t: 3 }), past(2));
  assert.deepEqual(said([{ t: 0 }, {}], { rig: 'x', t: 1 }), [frame(1, 0), 'blocks[1].items[1].rig: "x" is not a rig block in this lesson']);
  assert.deepEqual(said([{ t: 0 }, { t: 2 }], { rig: undefined, t: 1 }), ['blocks[1].items[1].rig: must name the rig block that t is a time in']);
});

test('a short list with a few entries too many hides nothing else: one reply names it and what is wrong elsewhere', async () => {
  const saved = await client.callTool({ name: 'save_research', arguments: QUICK.research });
  const lesson = lessonOf(base('note', { text: 'A note.', ask: upto(12, (i) => `Question ${i}?`) }), base('flashcards', { cards: [{ front: '', back: 'b' }] }));
  const { isError, content } = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson } });
  assert.equal(isError, true);
  assert.match(content[0].text, /blocks\[0\]\.ask: must have 0 to 2 entries, not 12/);
  assert.match(content[0].text, /blocks\[1\]\.cards\[0\]\.front: must be some text/);
});

test('a list far too long is read to twice its limit, and no further', () => {
  const cards = upto(1000, () => ({ front: '', back: 'b' }));
  const found = check(lessonOf(base('flashcards', { cards })));
  assert.equal(found[0], 'blocks[0].cards: must have 1 to 30 entries, not 1000');
  assert.deepEqual(found.slice(1), upto(60, (i) => `blocks[0].cards[${i}].front: must be some text`));
});

test('the page still leaves out a block with a list it takes to be too long, and shows the rest', () => {
  const l = structuredClone(QUICK.lesson);
  l.blocks.splice(1, 0, base('flashcards', { title: 'Too many', cards: upto(31, (i) => ({ front: `f${i}`, back: '' })) }));
  const { lesson, leftOut, problems } = readLesson(l, { brief: QUICK.research });
  assert.deepEqual(lesson, QUICK.lesson);
  assert.deepEqual(leftOut, [{ where: 'blocks[1]', part: 'block', title: 'Too many', at: 1 }]);
  assert.equal(problems[0], 'blocks[1].cards: must have 1 to 30 entries, not 31');
});

// ---- A call that is far too large ---------------------------------------------------------------------------------
// The hosted server does one thing at a time: while it checks a lesson, other students wait.

test('the largest call holds the fullest lesson with room to spare, in letters of three bytes too', () => {
  // x and # are what its texts are filled out with.
  const size = Buffer.byteLength(JSON.stringify(fullest('file')).replace(/[x#]/g, '潮'));
  assert.ok(size > MAX_CALL / 10 && size * 1.5 < MAX_CALL, `${size} bytes`);
});

test('a list of far too many entries is refused by its count, in no time, whatever its entries are', async () => {
  const saved = await client.callTool({ name: 'save_research', arguments: QUICK.research });
  const { research } = saved.structuredContent;
  const most = (entry) => Array(Math.floor(MAX_CALL / (JSON.stringify(entry).length + 1))).fill(entry); // as many as a call holds
  const joints = Object.fromEntries(upto(Math.floor(MAX_CALL / 11), (i) => [`p${i.toString(36).padStart(5, '0')}`, 0]));
  const taught = (blocks) => ['teach', { research, lesson: { topic: 'T', goal: 'G', blocks } }];
  const calls = [
    [...taught(most(0)), 'lesson.blocks: must have 1 to 12 entries'],
    [...taught(most({})), 'lesson.blocks: must have 1 to 12 entries'],
    [...taught([base('quiz', { questions: most({}) })]), 'lesson.blocks.0.questions: must have 1 to 15 entries'],
    [...taught([base('note', { text: 'A note.', sources: most(9) })]), 'lesson.blocks.0.sources: must have 1 to 40 entries'],
    [...taught([{ type: 'rig', id: 'r', parts: [], keyframes: [{ t: 0, joints }] }]), 'lesson.blocks.0.keyframes.0.joints: must name 40 parts at most'],
    ['practice', { research, problems: most({}), sources: [1] }, 'problems: must have 1 to 12 entries'],
    ['save_research', { ...QUICK.research, sources: most({}) }, 'sources: must have 3 to 20 entries'],
    ['save_research', { ...QUICK.research, facts: [{ text: 'A fact.', sources: most('') }] }, 'facts.0.sources: must have 1 to 40 entries'],
  ];
  for (const [name, args, said] of calls) {
    const from = process.cpuUsage();
    const { isError, content } = await client.callTool({ name, arguments: args });
    const took = process.cpuUsage(from).user / 1e6;
    assert.equal(isError, true);
    assert.match(content[0].text, new RegExp(`^Input validation error: Invalid arguments for tool ${name}: ${said.replaceAll('.', '\\.')}, not \\d+$`));
    // With a look at each entry, most of these took 2 to 25 s, and some a reply of 100 MB.
    assert.ok(took < 1, `${said}: ${took.toFixed(1)} s`);
  }
});

// ---- A text that is far too long ----------------------------------------------------------------------------------

// Text of the given length, other words for each n: an exercise, or a question that copies none.
const exercise = (n, length) => upto(length / 4, (i) => (((200 * n + i) * 7919) % 46656).toString(36).padStart(3, '0')).join(' ').padEnd(length, '.');
const EXERCISES = upto(30, (n) => ({ text: exercise(n, 500), source: 1 }));
const ordering = (q) => ({ kind: 'order', q, items: ['a', 'b', 'c'] });
const quiz = (...questions) => base('quiz', { questions });

test('a text far too long is gone through once, so a lesson made of one is refused in no time', () => {
  const [spaces, lines] = [100_000, 1_000_000];
  const question = upto(1000, (n) => exercise(n, 1000)).join(' ');
  const program = `a${'\n'.repeat(lines - 1)}b`;
  const tooLong = (where) => [`${where}.code: must be at most 3000 characters, not ${lines + 1}`, `${where}.code: must be at most 60 lines, not ${lines}`];
  // Six languages with 120 pairs of lines each: twice as many of both as they may be, which is as far as they are read. The
  // last one's program is as long as the Python.
  const also = upto(6, (i) => ({ language: `Language ${i}`, code: i === 5 ? program : 'a', match: upto(120, () => ({ python: lines, line: i === 5 ? lines : 1 })) }));
  const lessons = {
    'a run of spaces': [{ ...lessonOf(base('note', { text: 'A note.' })), topic: `A${' '.repeat(spaces)}topic` }, [`topic: must be at most 120 characters, not ${spaces + 6}`]],
    'a question, with 30 exercises to hold it against': [lessonOf(quiz(ordering(question))), [`blocks[0].questions[0].q: must be at most 400 characters, not ${question.length}`]],
    'code, with 720 pairs of its lines and another’s': [
      lessonOf(base('code', { language: 'python', task: 'run', prompt: 'Run it.', code: program, also })),
      [...tooLong('blocks[0]'), 'blocks[0].also: must have 1 to 3 entries, not 6', ...upto(6, (i) => [...(i === 5 ? tooLong('blocks[0].also[5]') : []), `blocks[0].also[${i}].match: must have 1 to 60 entries, not 120`]).flat()],
    ],
  };
  for (const [what, [lesson, problems]] of Object.entries(lessons)) {
    // The processor's time, which other programs add little to. Gone through again for every space, exercise or pair, each
    // of these took more than 3 s.
    const from = process.cpuUsage();
    const found = checkLesson(cleanLesson(lesson), { brief: { ...NOVEL, examples: EXERCISES } });
    const took = process.cpuUsage(from).user / 1e6;
    assert.deepEqual(found, problems, what);
    assert.ok(took < 1, `${what}: ${took.toFixed(1)} s`);
  }
});

test('the research’s exercises are read once for a lesson, however many questions are held against them', () => {
  let reads = 0;
  const examples = EXERCISES.map(({ text, source }) => ({ get text() { reads++; return text; }, source }));
  const readFor = (questions) => {
    reads = 0;
    assert.deepEqual(checkLesson(lessonOf(quiz(...upto(questions, (i) => ordering(exercise(30 + i, 400))))), { brief: { ...NOVEL, examples } }), []);
    return reads;
  };
  assert.equal(readFor(15), readFor(1));
});

test('a diagram’s name that is far too long is said by its start, as every step and shape that points at it says it', () => {
  const [name, other] = ['d'.repeat(100_000), 'e'.repeat(100_000)];
  const drawing = { type: 'diagram', id: name, view: [9, 9], shapes: [{ kind: 'circle', id: 's', at: [5, 5], r: 1 }], labels: [] };
  const steps = (diagram) => base('steps', { diagram, items: upto(30, () => ({ text: 'Look.', highlight: upto(20, () => 'x') })) });
  const labels = quiz({ kind: 'label', q: 'Which?', diagram: name, targets: ['s', 'x'] });
  const found = check(lessonOf(drawing, steps(name), { ...steps(other), id: 'more' }, labels));
  const [short, otherShort] = [name, other].map((s) => `${s.slice(0, 64)}…`);
  for (const said of [
    `blocks[1].items[29].highlight[19]: "x" is not a shape on diagram "${short}"`,
    `blocks[2].items[29].diagram: "${otherShort}" is not a diagram in this lesson (diagrams: ${short})`,
    `blocks[3].questions[0].targets[0]: "s" has no label on diagram "${short}" to name it with`,
    `blocks[3].questions[0].targets[1]: "x" is not a shape on diagram "${short}"`,
  ]) assert.ok(found.includes(said), said);
  assert.ok(found.length > 600 && Math.max(...found.map((p) => p.length)) < 220, 'hundreds of lines, each a short one');
});

test('spaces are kept as they are, and a line break with the spaces round it becomes one', () => {
  const title = (given) => cleanLesson({ blocks: [{ type: 'steps', title: given }] }).blocks[0].title;
  assert.equal(title('a   b \t c  '), 'a   b \t c  ');
  assert.equal(title('  a \n\t \r\n b   c\n'), '  a b   c ');
});

test('a question that is too long and copies an exercise is told both in one reply, up to twice its length', () => {
  const said = (q) => checkLesson(lessonOf(quiz(ordering(q))), { brief: { ...NOVEL, examples: EXERCISES } }).map((p) => p.replace(/ \(".*/, ''));
  // Research may give an exercise in up to 500 characters; a question has 400.
  const q = EXERCISES[0].text;
  const more = (length) => `${q} ${exercise(30, length - q.length - 1)}`;
  const copies = 'blocks[0].questions[0].q: copies an exercise from source 1';
  assert.deepEqual(said(q), ['blocks[0].questions[0].q: must be at most 400 characters, not 500', copies]);
  assert.deepEqual(said(more(800)), ['blocks[0].questions[0].q: must be at most 400 characters, not 800', copies]);
  assert.deepEqual(said(more(801)), ['blocks[0].questions[0].q: must be at most 400 characters, not 801']);
});

// ---- What the model is told of the blocks, and the room it takes ----------------------------------------------------

test('each kind of block says what it is for, in the schema and in teach’s description', () => {
  const lines = kinds().map((b) => [b.properties.type.const, b.description]);
  assert.deepEqual(lines.map(([type]) => type).sort(), [...BLOCK_TYPES].sort());
  for (const [type, said] of lines) {
    assert.ok(said?.length > 20 && said.length <= 120, `${type}: ${said} (${said?.length})`);
    assert.match(teach.description, new RegExp(`^- ${type}( \\(Python\\))?: .{20,}$`, 'm'), `${type} has a line of its own`);
  }
  assert.equal(new Set(lines.map(([, said]) => said)).size, BLOCK_TYPES.length);
});

test('teach’s description says what the page can do: SQL, small tables, the rig’s colours and names, and where lines break', () => {
  const about = (type) => teach.description.split('\n').find((l) => l.startsWith(`- ${type}`));
  assert.match(about('code'), /standard library works: `import sqlite3` runs real SQL .*numpy, pandas, .* don't/);
  assert.match(kinds().find((b) => b.properties.type.const === 'code').description, /SQL/, 'also where a chat cuts the description short');
  assert.match(about('compare'), /table/);
  for (const tone of TONES) assert.match(about('rig'), new RegExp(`\\b${tone}\\b`), `what ${tone} looks like`);
  assert.match(about('rig'), /stiff parts/);
  assert.match(about('rig'), /ids? .*words a student can read/);
  assert.match(about('rig'), /named in it/);
  assert.doesNotMatch(teach.description, /key under/, 'a model has a key only for what its picture has no room to name');
  assert.match(about('note'), /blank line starts a new paragraph/);
  assert.match(teach.description.split('\n').at(-1), /lengths and counts in the schema are checked/);
});

test('a drawing only a question shows is no step of a lesson, and still one of the most blocks it may have: the description says both', () => {
  const drawing = (k) => base('diagram', { id: `d${k}`, step: false });
  const lesson = lessonOf(...Array.from({ length: 8 }, (_, k) => base('note', { id: `n${k}` })), ...Array.from({ length: LIMITS.blocks - 7 }, (_, k) => drawing(k)));
  assert.equal(check(lesson)[0], `blocks: must have 1 to ${LIMITS.blocks} entries, not ${LIMITS.blocks + 1}`);
  assert.match(teach.description, /in 4 to 8 blocks \(a diagram with "step": false is not counted\)/);
  // What such a drawing shows where it is used, said once: the page puts its text there, and no title.
  assert.equal(kinds().find((b) => b.properties.type.const === 'diagram').properties.step.description, 'false: no step of its own. It shows, with its text under it and without its title, only where a question, step, stage or card names it');
  assert.equal(teach.description.match(/"step": false/g).length, 1);
  assert.match(teach.description, new RegExp(`^Blocks, shown in order \\(at most ${LIMITS.blocks}, with every diagram counted\\)\\.`, 'm'));
});

test('a part of a rig that keeps still needs no axis, one that a keyframe turns does, and the schema says so', () => {
  const [base, blade] = [{ id: 'base', shape: 'box', size: [1, 1, 1] }, { id: 'blade', parent: 'base', shape: 'box', size: [1, 1, 1], axis: 'x' }];
  const handle = { id: 'handle', parent: 'blade', shape: 'box', size: [1, 1, 1] };
  const rig = (joints, ...parts) => check(lessonOf({ type: 'rig', id: 'r', parts, keyframes: [{ t: 0 }, { t: 1, joints }] }));
  assert.deepEqual(rig({ blade: 90 }, base, blade, handle), []);
  assert.deepEqual(rig({ handle: 90 }, base, blade, { ...handle, axis: 'x' }), []);
  assert.deepEqual(rig({ handle: 90 }, base, blade, handle), ['blocks[0].keyframes[1].joints.handle: has no axis, so it is fixed: give the part the "axis" it turns about, or push it along with "slide"']);
  const { axis } = kinds().find((b) => b.properties.type.const === 'rig').properties.parts.items.properties;
  assert.match(axis.description, /Without, it is fixed/);
});

test('the model is told how a typed answer is compared, where it writes the right ones and the likely wrong ones, and so it is', () => {
  for (const tool of [teach, practice]) {
    const problems = [];
    JSON.stringify(tool.inputSchema, (k, v) => {
      if (v?.properties?.accept?.description || (v?.properties?.tolerance && v.properties.wrong?.description)) problems.push(v.properties);
      return v;
    });
    const [number, words] = [problems.find((p) => p.tolerance), problems.find((p) => p.accept)];
    assert.match(words.accept.description, /other names, not other spellings\. Capitals, articles, H2O for H₂O or a plain minus change nothing\. Add a word's plural/, tool.name);
    assert.match(words.wrong.description, /Matched as accept is: one per mistake, not per spelling/, tool.name);
    assert.match(number.wrong.description, /A number typed within tolerance of one counts as it, also with its unit or a decimal comma/, tool.name);
  }
  for (const [name, typed] of [['Glial cells', 'the glial cell'], ['H₂O', 'h2o'], ['−5 mV', '-5 mV'], ['OH⁻', 'OH-']]) {
    assert.ok(isAccepted(typed, { q: 'What is it called?', accept: [name] }), typed);
    assert.equal(reasonFor(typed, { q: 'What is it called?', accept: ['x'], wrong: [{ answer: name, why: 'So.' }] }), 'So.', typed);
  }
  // A word's plural has to be in the list: the page takes no short word for its plural.
  const cell = { q: 'What is a nerve cell called?', accept: ['neuron'] };
  assert.ok(!isAccepted('neurons', cell) && isAccepted('neurons', { ...cell, accept: ['neuron', 'neurons'] }));
  assert.deepEqual(['4,5', '4.5 kg', '4.5'].map((typed) => readNumber(typed, { unit: 'kg' })), [4.5, 4.5, 4.5]);
});

test('teach takes less room in each chat: its entry is short, and no long description is said many times over', () => {
  const size = JSON.stringify(teach).length;
  assert.ok(size < 47000, `${size} characters`);
  const said = new Map();
  JSON.stringify(teach, (k, v) => {
    if (k === 'description' && typeof v === 'string' && v.length > 80) said.set(v, (said.get(v) ?? 0) + 1);
    return v;
  });
  assert.deepEqual([...said].filter(([, times]) => times > 6), []);
});

test('names and answers made to be slow to compare hold a lesson up no longer than others', () => {
  // As many as the limits allow of what the comparison takes longest for, and one pair far past them.
  const slow = (k) => `${'√a-a %pxaa '.repeat(6)}${k % 2 ? ' ' : ''}${'- '.repeat(k % 7)}b`.slice(0, LIMITS.short);
  const drawing = { type: 'diagram', id: 'd', title: 'D', view: [100, 100], shapes: [], labels: [] };
  for (let i = 0; i < 40; i++) {
    drawing.shapes.push({ kind: 'circle', id: `s${i}`, at: [50, 50], r: 2 });
    drawing.labels.push({ on: `s${i}`, text: slow(i) });
  }
  const problem = { kind: 'text', q: 'What?', accept: Array.from({ length: 20 }, (_, i) => slow(i + 3)), wrong: Array.from({ length: 4 }, (_, i) => ({ answer: slow(i + 1), why: 'No.' })), solution: ['So.'], diagram: 'd' };
  const { kind: _k, ...again } = problem;
  const most = lessonOf(drawing, ...Array.from({ length: 11 }, (_, i) => base('practice', { id: `p${i}`, problems: Array(12).fill({ ...problem, again }) })));
  const long = (end) => `${`5'10"`.repeat(4000)}${end}`;
  const past = lessonOf({ ...drawing, shapes: drawing.shapes.slice(0, 1), labels: [{ on: 's0', text: long(')') }] }, base('quiz', { questions: [{ kind: 'choice', q: 'What?', options: [long(' )'), 'b'], answer: 0, why: [null, 'No.'], diagram: 'd' }] }));
  for (const [what, lesson] of Object.entries({ most, past })) {
    const began = process.cpuUsage().user;
    checkLesson(lesson, { brief: QUICK.research });
    lessonNotes(lesson);
    const took = (process.cpuUsage().user - began) / 1000;
    assert.ok(took < 1000, `${what}: ${Math.round(took)} ms`);
  }
});
