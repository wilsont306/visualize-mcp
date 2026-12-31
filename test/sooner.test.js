// The wait before a lesson, and what is left of the research after it: the student gets a word before the search, the
// plan says when to stop, a skill needs no video, save_research's reply uses what was saved, the page lists the sources
// the lesson uses, and research on the student's own computer is there when they come back.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { BRIEF_LIMITS, KINDS, PLAN, checkBrief } from '../src/research/brief.js';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { hostedStore, localStore, userDataDir } from '../src/store.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const copy = (x) => structuredClone(x);
const without = (x, ...keys) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k)));

// The tools, on a server in this process. They are there before any test is, so that after() can close them even when no
// test here has the name asked for.
const tmp = await mkdtemp(join(tmpdir(), 'learn-sooner-'));
const [ours, theirs] = InMemoryTransport.createLinkedPair();
await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' })()).connect(ours);
const client = new Client({ name: 'learn-sooner-test', version: '0.0.0' });
await client.connect(theirs);
after(async () => {
  await client.close();
  await rm(tmp, { recursive: true, force: true });
});

async function call(name, args, on = client) {
  try {
    const r = await on.callTool({ name, arguments: args });
    return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
  } catch (err) {
    return { refused: true, text: String(err.message) };
  }
}
const plan = async (kind, more = {}) => (await call('research_plan', { topic: 'x', kind, ...more })).text;

// ---- A word to the student before the search ---------------------------------------------------------------------

const FIRST_WORDS = /Before you search, write the student one or two sentences: what it is in plain words, or what to get ready, and that a lesson is coming in a few minutes\. No dashes or colons in it\. Don't give away what the lesson will ask them to guess\./;

test('the instructions ask for a word to the student before the search, right after the order of the tools', () => {
  const [first] = INSTRUCTIONS.split('\n');
  const [order, next] = first.split('save_research, then teach, or exam for a test. ');
  assert.match(order, /research_plan, then your own web search, then $/);
  assert.equal(next, 'Before you search, write the student one or two sentences: what it is in plain words, or what to get ready, and that a lesson (or a test) is coming in a few minutes. If they only want a quick answer, give it and offer a lesson.');
  assert.ok(INSTRUCTIONS.length < 2048, `${INSTRUCTIONS.length} characters: some clients cut longer instructions there`);
});

test('the learn prompt has it as a step between the plan and the search', async () => {
  const { messages } = await client.getPrompt({ name: 'learn', arguments: { topic: 'tides' } });
  const steps = messages[0].content.text.split('\n');
  const at = (re) => steps.findIndex((s) => re.test(s));
  assert.ok(at(FIRST_WORDS) > at(/research_plan/), 'after the plan is asked for');
  assert.equal(at(/Search the web/), at(FIRST_WORDS) + 1, 'and just before the search');
  assert.match(steps[at(/Search the web/)], /stop when it says/);
});

// ---- The plan ----------------------------------------------------------------------------------------------------

// The longest plan before this one was rewritten, for the topic "x": a skill's.
const LONGEST = 2065;

for (const kind of KINDS) {
  test(`the plan for ${kind === 'algorithm' ? 'an' : 'a'} ${kind}: a word to the student first, what is needed, what is extra, and when to stop`, async () => {
    const text = await plan(kind);
    const lines = text.split('\n');
    assert.match(lines[0], new RegExp(`^Research plan for "x" \\(${kind}\\)`));
    assert.match(lines[1], new RegExp(`^${FIRST_WORDS.source}$`), 'the student reads something before the search');
    // What is needed.
    assert.match(text, /3 or more sources from 2 or more websites, expert ones first/);
    assert.match(text, /facts the lesson needs \(3 or more\), each citing its sources/);
    assert.match(text, /Where sources disagree, or a simple rule stops being true .*, keep that as a fact too/);
    assert.match(text, /mistakes and wrong ideas learners have/);
    assert.match(text, /Then call save_research, with source ids on every fact and mistake/);
    // When to stop. Only searches of the web go together: find_photos, in the list above, asks for one at a time.
    assert.match(text, /About 6 to 10 web searches are enough; send them together when one doesn't need another's answer/);
    assert.match(text, /Stop with 3 sources, the facts.* in hand: the student is waiting/);
    // What is extra, and said to be. A video is for a skill, and is never on the list of what is needed.
    const extra = lines.find((l) => /^Only if it turns up on the way: /.test(l));
    assert.match(extra, /the sources' own exercises, what to know or have first, a fact that surprises/);
    assert.equal(/\bvideo\b/.test(extra), kind === 'skill');
    assert.doesNotMatch(text.replace(extra, ''), /\bvideo\b/);
    // Nothing is made up to get there faster. Where a page can't be opened, its extract in the search will do.
    assert.match(text, /Do not invent sources or URLs: cite only pages you found in this conversation\./);
    assert.match(text, /read only as a search extract counts, with "extract": true\./);
    assert.ok(text.length <= LONGEST, `${text.length} characters, at most ${LONGEST}`);
    // The line on photos, the last that every kind of topic has.
    assert.ok(text.includes(PLAN.common.at(-1)) && /photo/.test(PLAN.common.at(-1)));
  });
}

test('a skill’s plan asks what a beginner needs to know it came out right, and for a video’s times only as they are given', async () => {
  const text = await plan('skill');
  for (const re of [/the grip or stance, the motion, the timing/, /the names of the parts/, /tell it came out right/, /what each common mistake looks like/, /undo it or start again/, /what they need to hand/, /Find the safety advice: gear, a practice version, a safe place, and how beginners get hurt/]) assert.match(text, re);
  assert.match(text, /a professional or expert video\. Its start and end times come from its page or the player's chapters: don't guess them/);
  assert.match(text, /Stop with 3 sources, the facts, the mistakes and the safety advice in hand/);
});

test('an algorithm’s plan asks for its pseudocode, what it costs, and where it is used', async () => {
  const text = await plan('algorithm');
  for (const re of [/a standard description .* and its pseudocode/, /time and space complexity in the best, average and worst case, and whether it is stable and in place, each with a source/, /used in practice and what it is usually compared with/]) assert.match(text, re);
});

test('a concept’s plan asks what it is and how its parts relate, and for small programs when the topic is code', async () => {
  const text = await plan('concept');
  for (const re of [/a clear definition from an authoritative source, and how it is usually explained to beginners/, /how the parts relate: causes and effects, stages/]) assert.match(text, re);
  assert.match(text, /topic is code \(a language, SQL, a library\).*small programs that run as they are, what each prints, and the errors beginners meet/);
});

test('a topic of programming: which kind it is, and that code belongs in its lesson', async () => {
  const { tools } = await client.listTools();
  const kinds = ['research_plan', 'save_research'].map((name) => tools.find((t) => t.name === name).inputSchema.properties.kind.description);
  assert.match(kinds[0], /algorithm: a procedure a computer runs, such as quicksort; concept: anything else to understand, programming too \(recursion, a language\)/);
  assert.equal(kinds[1], kinds[0], 'in the same words');
  const { text } = await call('save_research', { ...without(BALI.research, 'references'), kind: 'concept', topic: 'Recursion in Python' });
  assert.match(text, /^- code, when the topic is programming: a program whose output they predict, then one they change$/m);
  // An algorithm the engine can't run, such as binary search, is a program too.
  const run = await call('save_research', { ...without(BALI.research, 'references'), kind: 'algorithm', topic: 'Binary search in Python' });
  assert.match(run.text, /^- algorithm: the engine runs it, .*\n- code, when the engine doesn't have it: a program whose output they predict, then one they change$/m);
  assert.doesNotMatch((await call('save_research', without(BALI.research, 'references'))).text, /^- code/m);
  // How a guess is marked stands at the task.
  const teach = tools.find((t) => t.name === 'teach').inputSchema.properties.lesson.properties.blocks.items.oneOf;
  assert.match(teach.find((b) => b.properties.type.const === 'code').properties.task.description, /predict: the student types what the code prints, a line for each line it prints, and the page marks it/);
});

test('the plan for a concept asks for the course’s own words, which the lesson then has', async () => {
  assert.match(await plan('concept'), /the course's own word for each part, state and step \("proton gradient"\): a test asks for it/);
  const { facts } = (await client.listTools()).tools.find((t) => t.name === 'save_research').inputSchema.properties;
  assert.match(facts.description, /with the course's own word for each part, state and step/);
});

test('research_plan takes the minutes the student has: a small part for a few, a lesson and then the next part for many', async () => {
  for (const kind of KINDS) {
    const short = await plan(kind, { minutes: 5 });
    assert.match(short, /They have 5 minutes: .*one small part.* 3 or 4 blocks whatever teach's text says, and offer the rest in the chat/, kind);
    assert.match(short, /About 4 web searches are enough/);
    assert.doesNotMatch(short, /6 to 10/);
    const long = await plan(kind, { minutes: 20 });
    assert.match(long, /They have 20 minutes: make a lesson of 12 minutes at most, then the next part\./);
    assert.match(long, /About 6 to 10 web searches are enough/);
    // From 8 to 16 minutes a lesson fits as it is: the plan only passes the minutes on.
    for (const minutes of [8, 16]) assert.equal((await plan(kind, { minutes })).replace(`\nGive save_research "minutes": ${minutes}.\n`, '\n'), await plan(kind), `${minutes} minutes`);
  }
  // A lesson on their own material takes fifteen as it is.
  for (const minutes of [10, 15]) assert.doesNotMatch(await plan('concept', { minutes, material: 'notes' }), /They have/);
  assert.match(await plan('concept', { minutes: 20, material: 'notes' }), /They have 20 minutes: make a lesson of 15 minutes at most, then the next part\./);
  assert.match(await plan('skill', { minutes: 7 }), /3 or 4 blocks/);
  assert.match(await plan('skill', { minutes: 17 }), /12 minutes at most, then the next part/);
  assert.match(await plan('skill', { minutes: 1 }), /They have 1 minute: /);
  for (const minutes of [0, 4.5, '5']) assert.equal((await call('research_plan', { topic: 'x', kind: 'skill', minutes })).refused, true, `${JSON.stringify(minutes)} is not a number of minutes`);
});

// ---- A skill with no video ----------------------------------------------------------------------------------------

test('research on a skill with no video is saved; with no safety advice it is still refused', async () => {
  for (const [what, brief] of [['left out', without(BALI.research, 'references')], ['empty', { ...BALI.research, references: [] }]]) {
    assert.deepEqual(checkBrief(brief), [], `references ${what}`);
    const saved = await call('save_research', brief);
    assert.equal(saved.refused, false, saved.text);
    // A lesson is taught from it, without the footage block that would need one.
    const lesson = { ...BALI.lesson, blocks: BALI.lesson.blocks.filter((b) => b.type !== 'footage') };
    const taught = await call('teach', { research: saved.data.research, lesson });
    assert.equal(taught.refused, false, taught.text);
    assert.deepEqual(taught.data.brief.references, []);
    // Footage to compare with still has to be in the research.
    const footage = await call('teach', { research: saved.data.research, lesson: BALI.lesson });
    assert.equal(footage.refused, true);
    assert.match(footage.text, /"pro-demo" is not a reference in the research brief/);

    for (const safety of [[], undefined]) {
      const unsafe = await call('save_research', { ...brief, safety });
      assert.equal(unsafe.refused, true);
      assert.match(unsafe.text, /^- safety: must (have 1 to 10 entries, not 0|be a list of 1 to 10)$/m);
    }
  }
});

test('a reference a skill does give still needs a video and its times', () => {
  const broken = (change) => {
    const b = copy(BALI.research);
    change(b.references[0]);
    return checkBrief(b).join('\n');
  };
  assert.match(broken((r) => delete r.start), /^references\[0\]\.start: must be the time it starts, in seconds$/m);
  assert.match(broken((r) => delete r.end), /^references\[0\]\.end: must be after start, in seconds$/m);
  assert.match(broken((r) => (r.source = 1)), /^references\[0\]\.source: source 1 is not a video$/m);
  const many = copy(BALI.research);
  many.references = Array.from({ length: 11 }, (_, i) => ({ ...many.references[0], id: `ref-${i}` }));
  assert.match(checkBrief(many).join('\n'), /^references: must have 0 to 10 entries, not 11$/m);
});

// ---- What save_research says it takes -----------------------------------------------------------------------------

const tool = async (name) => (await client.listTools()).tools.find((t) => t.name === name);

test('the tools say a video is optional and safety advice is not, in the words of the plan', async () => {
  const { description, inputSchema } = await tool('save_research');
  assert.match(description, /for a skill, safety advice/);
  assert.match(description, /professional or expert video.*optional|optional.*professional or expert video/);
  assert.doesNotMatch(description, /at least one pro video/);
  const { references, safety } = inputSchema.properties;
  assert.match(references.description, /optional/);
  assert.match(references.description, /professional or expert video/);
  assert.match(references.items.properties.start.description, /[Ss]econds.*its page or the player's chapters/);
  assert.ok(['source', 'start', 'end'].every((f) => references.items.required.includes(f)), 'a reference still needs its times');
  assert.match(safety.description, /at least one/);
  assert.match((await tool('research_plan')).description, /when to stop/);
  const { minutes } = (await tool('research_plan')).inputSchema.properties;
  assert.equal(minutes.type, 'integer');
  assert.match(minutes.description, /when they say so/);
  assert.ok(!(await tool('research_plan')).inputSchema.required.includes('minutes'));
});

// The example's research with every field it can have, and the same led by a page of the student's own notes.
const USUAL = { ...copy(BALI.research), exam: false, examples: [{ text: 'Land it 8 times out of 10.', source: 2 }] };
const NOTES = copy(USUAL);
NOTES.sources.unshift({ id: 9, title: 'The rollover', type: 'notes', part: 'page 1', note: 'What the class did.' });
for (const x of [...NOTES.facts, ...NOTES.steps]) x.sources.push(9);
NOTES.corrections = [{ text: 'The notes hold the bite handle. Hold the safe one.', sources: [9, 1] }];
// Every length and count in the schema is the one checkBrief goes by: a value at the limit passes, one past it is named
// by its path. The schema itself refuses neither, so the messages stay checkBrief's, with every problem at once. absent:
// the fields each has no use for.
for (const [whose, full, absent] of [['the web', USUAL, ['sources[0].part', 'sources[0].extract', 'corrections']], ['their notes', NOTES, ['sources[0].url', 'sources[0].extract']]]) test(`save_research states every length and count it checks, and checks what it states: research from ${whose}`, async () => {
  assert.deepEqual(checkBrief(full), []);
  const at = (path) => path.reduce((s, k) => (typeof k === 'number' ? `${s}[${k}]` : s ? `${s}.${k}` : k), '');
  // The brief with one value changed, and what checkBrief says of that value.
  const says = (path, value) => {
    const b = copy(full);
    path.slice(0, -1).reduce((x, k) => x[k], b)[path.at(-1)] = value;
    return checkBrief(b).filter((p) => p.startsWith(`${at(path)}: `));
  };
  const stated = [];
  const open = []; // texts with no limit stated
  const missing = []; // texts and lists this research has none of
  const walk = (s, value, path) => {
    if (value === undefined && s.type !== 'integer') return missing.push(at(path));
    if (s.type === 'string' && !s.enum) {
      if (s.maxLength === undefined) return open.push(at(path));
      stated.push(at(path));
      const start = path.at(-1) === 'url' ? 'https://a.org/' : '';
      assert.deepEqual(says(path, start.padEnd(s.maxLength, 'x')), [], `${at(path)} at ${s.maxLength}`);
      assert.equal(says(path, start.padEnd(s.maxLength + 1, 'x')).length, 1, `${at(path)} past ${s.maxLength}`);
    }
    if (s.type === 'array') {
      const n = (k) => says(path, Array.from({ length: k }, () => value[0])).filter((p) => /entries|must list/.test(p)).length;
      if (s.maxItems !== undefined) {
        stated.push(at(path));
        assert.equal(n(s.maxItems), 0, `${at(path)}: ${s.maxItems} entries`);
        assert.equal(n(s.maxItems + 1), 1, `${at(path)}: more than ${s.maxItems}`);
      }
      if (s.minItems) {
        assert.equal(n(s.minItems), 0, `${at(path)}: ${s.minItems} entries`);
        assert.equal(n(s.minItems - 1), 1, `${at(path)}: fewer than ${s.minItems}`);
      }
      walk(s.items, value[0], [...path, 0]);
    }
    if (s.type === 'object') for (const [k, p] of Object.entries(s.properties)) walk(p, value[k], [...path, k]);
  };
  const { inputSchema } = await tool('save_research');
  walk(inputSchema, full, []);
  assert.deepEqual(missing, absent);
  assert.deepEqual(open, [], 'every text says how long it may be');
  for (const list of ['sources', 'facts', 'misconceptions', 'steps', 'corrections', 'examples', 'references', 'safety', 'prerequisites']) assert.ok(stated.includes(list) || absent.includes(list), `${list} says how many it may have`);
  for (const list of ['sources', 'facts', 'misconceptions']) assert.equal(inputSchema.properties[list].minItems, BRIEF_LIMITS[list][0], `${list} says how many it needs`);
  // Too much of everything at once reaches the check, which lists it all.
  const over = await call('save_research', { ...full, summary: 'x'.repeat(501), facts: Array(41).fill(full.facts[0]), misconceptions: [] });
  assert.equal(over.refused, true);
  for (const re of [/^- summary: must be at most 500 characters, not 501$/m, /^- facts: must have 3 to 40 entries, not 41$/m, /^- misconceptions: must have 1 to 15 entries, not 0$/m]) assert.match(over.text, re);
});

test('a page read only as a search extract is said to be one by a field of its own: true or left out, and only on a web page', async () => {
  const problems = (k, extract) => {
    const b = copy(NOTES);
    b.sources[k].extract = extract;
    return checkBrief(b);
  };
  assert.equal(NOTES.sources[0].type, 'notes');
  for (const extract of [true, false]) assert.deepEqual(problems(1, extract), []);
  for (const extract of ['yes', 1, null]) assert.deepEqual(problems(1, extract), ['sources[1].extract: must be true, or left out']);
  assert.deepEqual(problems(0, true), ['sources[0].extract: must be left out: it is for a page on the web']);
  const { extract, note } = (await tool('save_research')).inputSchema.properties.sources.items.properties;
  assert.match(extract.description, /only what the search showed\. The page tells the student so, once for all of them: leave it out of the notes/);
  assert.doesNotMatch(note.description, /extract/, 'said in one place');
});

// ---- What save_research says of what it saved ---------------------------------------------------------------------

// The example's research as a rope skill: no video, and what goes wrong with a bowline.
const ROPE = {
  ...without(BALI.research, 'references'),
  topic: 'How to tie a bowline',
  misconceptions: [
    { text: 'It does not matter which way\n  the first small loop is twisted.', sources: [1] },
    { text: 'Once it is tied it stays tied. In fact it can work loose when it hangs slack, when the pull on it changes from one side to the other, or when the rope is stiff, wet or slippery, so look at it again.', sources: [2, 3] },
    { text: 'If it looks like a bowline, it is one.', sources: [2] },
  ],
  prerequisites: ['A piece of rope about a metre long', 'An overhand knot'],
};

test('the reply to save_research names each saved mistake on a line of its own, to be dealt with once', async () => {
  const { text } = await call('save_research', ROPE);
  const lines = text.split('\n');
  const from = lines.findIndex((l) => /Deal with each of these mistakes once/.test(l));
  assert.match(lines[from], /in a wrong option, a step's mistake line or a note/);
  assert.match(lines[from], /The minutes go first: take the ones nearest the goal, and offer in the chat what you leave out:$/);
  const named = lines.slice(from + 1, from + 4);
  assert.equal(named[0], '- It does not matter which way the first small loop is twisted.');
  assert.equal(named[1], `- ${ROPE.misconceptions[1].text}`, 'a long one whole: what is true comes last');
  assert.equal(named[2], '- If it looks like a bowline, it is one.');
  assert.doesNotMatch(lines[from + 4] ?? '', /^- /);
});

test('the reply says what to say first, and that the safety lines are on the first card already', async () => {
  const { text } = await call('save_research', ROPE);
  assert.match(text, /in the first block.*: A piece of rope about a metre long; An overhand knot$/m);
  assert.match(text, /safety lines show on the first card as written, so the lesson need not close by repeating them/);
  assert.doesNotMatch(text, /a note on safety/);
  // Research with neither says nothing of them.
  const plain = await call('save_research', without(QUICK.research, 'prerequisites', 'safety'));
  assert.equal(plain.refused, false, plain.text);
  assert.doesNotMatch(plain.text, /first block|first card/);
  const none = await call('save_research', { ...QUICK.research, prerequisites: [], safety: [] });
  assert.equal(none.refused, false, none.text);
  assert.doesNotMatch(none.text, /first block|first card/);
});

test('for a skill the reply puts steps with tries first, a rig only for stiff parts, and footage only with a video to compare', async () => {
  const { text } = await call('save_research', ROPE);
  const suggested = text.split('\n').filter((l) => l.startsWith('- '));
  assert.match(suggested[0], /^- steps\b.*\btries\b/);
  assert.doesNotMatch(suggested[0], /rig/);
  assert.match(text, /^- a rig .*only for stiff parts that turn or slide \(a balisong, gears, a key in a lock\), not for rope, cloth, dough, paper or a whole body$/m);
  assert.doesNotMatch(text, /footage/i, 'no video in the research, so nothing to compare with');
  const filmed = await call('save_research', BALI.research);
  assert.match(filmed.text, /^- footage, when the student wants to film themselves/m);
  assert.doesNotMatch((await call('save_research', QUICK.research)).text, /\brig\b|footage|tries/, 'an algorithm has other suggestions');
});

test('a rig is what the reply says: a key turns in its lock, and a bolt slides', async () => {
  const { data } = await call('save_research', ROPE);
  const opens = (part, frame) => {
    const parts = [{ id: 'case', shape: 'box', size: [4, 4, 1] }, { parent: 'case', shape: 'box', size: [2, 1, 1], ...part }];
    return call('teach', { research: data.research, lesson: { topic: 'A lock', goal: 'Say how it opens.', blocks: [{ type: 'rig', id: 'lock', parts, keyframes: [{ t: 0 }, { t: 1, ...frame }] }] } });
  };
  const turned = await opens({ id: 'key', axis: 'z' }, { joints: { key: 90 } });
  assert.equal(turned.refused, false, turned.text);
  const slid = await opens({ id: 'bolt' }, { slide: { bolt: [2, 0, 0] } });
  assert.equal(slid.refused, false, slid.text);
  const bolt = { id: 'bolt', axis: 'x' };
  for (const [what, part, frame] of [['its joint', bolt, { joints: { bolt: [2, 0, 0] } }], ['its own move', bolt, { move: { bolt: [2, 0, 0] } }], ['a joint and no hinge', { id: 'bolt' }, { joints: { bolt: 90 } }]]) {
    assert.equal((await opens(part, frame)).refused, true, `a bolt moved by ${what}`);
  }
});

// ---- The sources the page gets --------------------------------------------------------------------------------------

const idsOf = (r) => r.data.brief.sources.map((s) => s.id);

test('the page gets the sources the lesson cites, with their ids and in their order, and those of a skill’s references and safety lines', async () => {
  const quick = await call('save_research', QUICK.research);
  const taught = await call('teach', { research: quick.data.research, lesson: QUICK.lesson });
  assert.deepEqual(idsOf(taught), [1, 2, 4], 'source 3 is cited nowhere');
  assert.deepEqual(taught.data.brief.sources, QUICK.research.sources.filter((s) => s.id !== 3), 'each as it was saved');

  // In the research's order, whatever order the blocks cite them in.
  const turned = await call('save_research', { ...QUICK.research, sources: [...QUICK.research.sources].reverse() });
  assert.deepEqual(idsOf(await call('teach', { research: turned.data.research, lesson: QUICK.lesson })), [4, 2, 1]);

  // More practice gets the ones it draws on.
  const { problems } = QUICK.lesson.blocks.find((b) => b.type === 'practice');
  assert.deepEqual(idsOf(await call('practice', { research: quick.data.research, problems, sources: [2] })), [2]);

  // Every reference goes to the page with its video, and every safety line with its source, though no block here cites
  // those (2, 5 and 6): the page shows them all. Source 1 is used by nothing on it.
  const { references, safety } = BALI.research;
  const bali = await call('save_research', { ...BALI.research, safety: [{ ...safety[0], sources: [2] }] });
  const rig = { ...BALI.lesson, blocks: [BALI.lesson.blocks.find((b) => b.type === 'rig'), { type: 'note', id: 'why', text: 'Learn it on a trainer.', sources: [4] }] };
  const skill = await call('teach', { research: bali.data.research, lesson: rig });
  assert.equal(skill.refused, false, skill.text);
  assert.deepEqual(idsOf(skill), [2, 4, 5, 6]);
  assert.deepEqual(skill.data.brief.references, references);
});

test('a lesson with nothing to cite lists what it was made from: all the sources', async () => {
  const { data } = await call('save_research', QUICK.research);
  const run = await call('teach', { research: data.research, lesson: { ...QUICK.lesson, blocks: QUICK.lesson.blocks.filter((b) => b.type === 'algorithm') } });
  assert.equal(run.refused, false, run.text);
  assert.deepEqual(idsOf(run), [1, 2, 3, 4]);
});

// ---- Research on the student's own computer ------------------------------------------------------------------------

const SERVER = fileURLToPath(new URL('../src/server.js', import.meta.url));
// A local server, as an app starts it: with few variables. Returns its client.
async function local(env) {
  const c = new Client({ name: 'learn-sooner-test', version: '0.0.0' });
  await c.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...getDefaultEnvironment(), TMPDIR: tmp, TEMP: tmp, TMP: tmp, ...env } }));
  return c;
}
async function withLocal(env, use) {
  const c = await local(env);
  try {
    return await use(c);
  } finally {
    await c.close();
  }
}
const mode = async (path) => ((await stat(path)).mode & 0o777).toString(8);
const POSIX = process.platform !== 'win32';
const DAY = 24 * 60 * 60 * 1000;

test('a second local server teaches and sets practice from research the first one saved', async () => {
  const dir = join(tmp, 'again');
  const id = await withLocal({ LEARN_DATA_DIR: dir }, async (c) => (await call('save_research', QUICK.research, c)).data.research);
  assert.deepEqual(await readdir(dir), [`${id}.json`]);
  if (POSIX) assert.deepEqual([await mode(dir), await mode(join(dir, `${id}.json`))], ['700', '600'], 'for the user alone');
  await withLocal({ LEARN_DATA_DIR: dir }, async (c) => {
    const taught = await call('teach', { research: id, lesson: QUICK.lesson }, c);
    assert.equal(taught.refused, false, taught.text);
    assert.match(taught.text, /^File: /m, 'and the lesson is still written as a page of its own');
    assert.deepEqual(await readdir(dir), [`${id}.json`], 'somewhere else, as before');
    const { problems, sources } = QUICK.lesson.blocks.find((b) => b.type === 'practice');
    const more = await call('practice', { research: id, problems, sources }, c);
    assert.equal(more.refused, false, more.text);
  });
});

test('with no LEARN_DATA_DIR it is kept in the user’s own data folder', async () => {
  const home = await mkdtemp(join(tmp, 'home-'));
  const env = { HOME: home, USERPROFILE: home, LOCALAPPDATA: join(home, 'AppData', 'Local') };
  const id = await withLocal(env, async (c) => (await call('save_research', QUICK.research, c)).data.research);
  const dir = userDataDir({ env, home: () => home });
  assert.ok(dir.startsWith(home), dir);
  assert.deepEqual(await readdir(dir), [`${id}.json`]);
  if (POSIX) assert.deepEqual([await mode(dir), await mode(join(dir, `${id}.json`))], ['700', '600']);
});

test('the user’s own data folder on each system, and none where it can’t be told', () => {
  const dir = (platform, env, home) => userDataDir({ platform, env, home: () => home });
  assert.equal(dir('linux', {}, '/home/ada'), '/home/ada/.local/share/learn-mcp');
  assert.equal(dir('linux', { XDG_DATA_HOME: '/data/ada' }, '/home/ada'), '/data/ada/learn-mcp');
  assert.equal(dir('linux', { XDG_DATA_HOME: 'data' }, '/home/ada'), '/home/ada/.local/share/learn-mcp', 'a relative one is not to be used');
  assert.equal(dir('darwin', { XDG_DATA_HOME: '/data/ada' }, '/Users/ada'), '/Users/ada/Library/Application Support/learn-mcp');
  assert.equal(dir('win32', { LOCALAPPDATA: 'C:\\Users\\ada\\AppData\\Local' }, 'C:\\Users\\ada'), 'C:\\Users\\ada\\AppData\\Local\\learn-mcp');
  assert.equal(dir('win32', {}, 'C:\\Users\\ada'), 'C:\\Users\\ada\\AppData\\Local\\learn-mcp');
  assert.equal(dir('linux', {}, ''), null, 'not a folder under wherever the app was started');
  const homeless = () => {
    throw Object.assign(new Error('no home'), { code: 'ERR_SYSTEM_ERROR' });
  };
  assert.equal(userDataDir({ platform: 'linux', env: {}, home: homeless }), null);
});

// Waits for what a server does in the background, for as long as a busy machine may take.
async function until(done, what) {
  for (let i = 0; i < 200; i++) {
    if (await done()) return;
    await sleep(50);
  }
  assert.fail(`${what}: not within 10 s`);
}
const aged = async (path, days) => utimes(path, new Date(Date.now() - days * DAY), new Date(Date.now() - days * DAY));

test('on start, briefs older than 30 days go; newer ones, and files of any other name, stay', async () => {
  const dir = join(tmp, 'old');
  await mkdir(join(dir, `r-${'d'.repeat(24)}.json`), { recursive: true });
  // The old one has the name a server gave it: what the server writes is what it deletes.
  const old = `${await withLocal({ LEARN_DATA_DIR: dir }, async (c) => (await call('save_research', QUICK.research, c)).data.research)}.json`;
  const files = { [old]: 31, [`r-${'b'.repeat(24)}.json`]: 29 };
  // The user's own: a year, a word, a date and a checksum are hex digits too.
  for (const name of ['r-2024.json', 'r-cafe.json', 'r-20250131.json', `r-${'c'.repeat(32)}.json`, 'r-notes.json', 'notes.json', `r-${'c'.repeat(24)}.json.bak`, `my-r-${'c'.repeat(24)}.json`]) files[name] = 31;
  for (const [name, days] of Object.entries(files)) {
    await writeFile(join(dir, name), JSON.stringify({ at: Date.now() - days * DAY, brief: QUICK.research }));
    await aged(join(dir, name), days);
  }
  await aged(join(dir, `r-${'d'.repeat(24)}.json`), 31);
  const all = await readdir(dir);
  await withLocal({ LEARN_DATA_DIR: dir }, async (c) => {
    await until(async () => !(await readdir(dir)).includes(old), 'the old brief is deleted');
    const r = await call('teach', { research: `r-${'b'.repeat(24)}`, lesson: QUICK.lesson }, c);
    assert.equal(r.refused, false, r.text);
  });
  assert.deepEqual((await readdir(dir)).sort(), all.filter((n) => n !== old).sort());
});

test('a hosted server with a folder does the same, by the days it keeps research', async () => {
  const dir = join(tmp, 'hosted');
  await mkdir(dir);
  const [old, newer] = ['a', 'b'].map((c) => `r-${c.repeat(24)}`);
  for (const [id, days] of [[old, 3], [newer, 1]]) {
    await writeFile(join(dir, `${id}.json`), JSON.stringify({ at: Date.now() - days * DAY, brief: { id } }));
    await aged(join(dir, `${id}.json`), days);
  }
  const store = hostedStore({ dir, days: 2 });
  await until(async () => (await readdir(dir)).length === 1, 'the old brief is deleted');
  assert.deepEqual(await store.loadBrief(newer), { id: newer });
});

test('lessons and research in the temporary folders of earlier servers go after 30 days, with an empty folder; all else stays', async () => {
  const temps = join(tmp, 'temps');
  const page = (c) => `lesson-${c.repeat(8)}-${c.repeat(4)}-${c.repeat(4)}-${c.repeat(4)}-${c.repeat(12)}.html`;
  const brief = `r-${'a'.repeat(24)}.json`;
  // folder/file: how old, in days
  const files = { [`learn-mcp-AAAAAA/${page('a')}`]: 31, [`learn-mcp-AAAAAA/${brief}`]: 31, [`learn-mcp-BBBBBB/${page('b')}`]: 31, [`learn-mcp-BBBBBB/${page('c')}`]: 29, [`learn-mcp-CCCCCC/${page('a')}`]: 31, 'learn-mcp-CCCCCC/my-lesson.html': 31, [`learn-mcp-other/${page('a')}`]: 31, [`theirs/${page('a')}`]: 31 };
  for (const [name, days] of Object.entries(files)) {
    await mkdir(join(temps, name, '..'), { recursive: true });
    await writeFile(join(temps, name), 'x');
    await aged(join(temps, name), days);
  }
  for (const d of await readdir(temps)) await aged(join(temps, d), 31);
  const store = localStore({ temps });
  await store.cleaned;
  const left = (await readdir(temps, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => join(f.parentPath ?? f.path, f.name).slice(temps.length + 1).replaceAll(sep, '/'));
  assert.deepEqual(left.sort(), [`learn-mcp-BBBBBB/${page('c')}`, 'learn-mcp-CCCCCC/my-lesson.html', `learn-mcp-other/${page('a')}`, `theirs/${page('a')}`].sort());
  assert.ok(!(await readdir(temps)).includes('learn-mcp-AAAAAA'), 'the empty folder too');
  // What the server writes itself is what is deleted, a month on.
  const file = await store.saveLesson(page('d'), 'x');
  await localStore({ temps, now: () => Date.now() + 31 * DAY }).cleaned;
  await assert.rejects(stat(file));
});

test('research past its days is deleted when it is asked for, and memory holds only so many letters of it', async () => {
  const dir = join(tmp, 'late');
  let now = Date.now();
  const id = (c) => `r-${c.repeat(24)}`;
  await hostedStore({ dir, now: () => now }).saveBrief(id('a'), { x: 1 });
  const store = hostedStore({ dir, now: () => now });
  await store.ready;
  now += 31 * DAY;
  assert.equal(await store.loadBrief(id('a')), null);
  assert.deepEqual(await readdir(dir), []);
  const small = hostedStore({ memory: 250 });
  for (const c of ['a', 'b', 'c']) await small.saveBrief(id(c), { x: 'x'.repeat(90) });
  assert.equal(await small.loadBrief(id('a')), null, 'the oldest is dropped');
  for (const c of ['b', 'c']) assert.ok(await small.loadBrief(id(c)), c);
});

test('when the store fails, the model hears what to do, and the log what went wrong', async () => {
  const logged = [];
  const down = async () => { throw new Error('EIO: secret-path'); };
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn({ saveBrief: down, loadBrief: down }, { page: () => '<!doctype html><title>Lesson</title>', log: (m) => logged.push(m) })()).connect(a);
  const c = new Client({ name: 'learn-sooner-test', version: '0.0.0' });
  await c.connect(b);
  try {
    for (const [name, args] of [['save_research', QUICK.research], ['teach', { research: `r-${'a'.repeat(24)}`, lesson: QUICK.lesson }]]) {
      const r = await c.callTool({ name, arguments: args });
      assert.equal(r.isError, true);
      assert.match(r.content[0].text, /same call once more/);
      assert.doesNotMatch(r.content[0].text, /secret-path/);
    }
    assert.equal(logged.filter((m) => /secret-path/.test(m)).length, 2);
  } finally {
    await c.close();
  }
});

test('a data folder that can’t be made or written: research goes to the private temporary one, and the server works', async () => {
  const file = join(tmp, 'a-file');
  await writeFile(file, 'not a folder');
  const shut = join(tmp, 'shut');
  await mkdir(shut);
  await chmod(shut, 0o500);
  const gone = join(tmp, 'gone');
  const folders = [['can’t be made', join(file, 'data')], ['went away after the start', gone]];
  // Root may write to a folder that is shut, and Windows has no such mode.
  if (process.getuid?.()) folders.push(['can’t be written', shut]);
  for (const [what, dir] of folders) {
    const own = await mkdtemp(join(tmp, 'tmp-'));
    await withLocal({ LEARN_DATA_DIR: dir, TMPDIR: own, TEMP: own, TMP: own }, async (c) => {
      if (dir === gone) {
        await until(() => stat(gone).then(() => true, () => false), 'the folder is made');
        await rm(gone, { recursive: true });
      }
      const saved = await call('save_research', QUICK.research, c);
      assert.equal(saved.refused, false, `${what}: ${saved.text}`);
      const taught = await call('teach', { research: saved.data.research, lesson: QUICK.lesson }, c);
      assert.equal(taught.refused, false, `${what}: ${taught.text}`);
      const [folder] = await readdir(own);
      assert.match(folder, /^learn-mcp-.{6}$/, 'a new name each time, so nobody can make it first');
      assert.ok((await readdir(join(own, folder))).includes(`${saved.data.research}.json`));
      if (POSIX) assert.deepEqual([await mode(join(own, folder)), await mode(join(own, folder, `${saved.data.research}.json`))], ['700', '600']);
    });
  }
});
