// The wait before a lesson, and what is left of the research after it: the student gets a word before the search, the
// plan says when to stop, a skill needs no video, save_research's reply uses what was saved, the page lists the sources
// the lesson uses, and research on the student's own computer is there when they come back.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { BRIEF_LIMITS, KINDS, PLAN, checkBrief } from '../src/research/brief.js';
import { createLearn, INSTRUCTIONS } from '../src/learn.js';
import { hostedStore } from '../src/store.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../docs/examples/${name}.json`, import.meta.url), 'utf8'));
const BALI = await load('balisong-y2k');
const QUICK = await load('quicksort');
const copy = (x) => structuredClone(x);
const without = (x, ...keys) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k)));

let tmp;
let client; // the tools, on a server in this process
before(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'learn-sooner-'));
  const [a, b] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' })()).connect(a);
  client = new Client({ name: 'learn-sooner-test', version: '0.0.0' });
  await client.connect(b);
});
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
});

// Every length and count in the schema is the one checkBrief goes by: a value at the limit passes, one past it is named
// by its path. The schema itself refuses neither, so the messages stay checkBrief's, with every problem at once.
test('save_research states every length and count it checks, and checks what it states', async () => {
  const full = { ...copy(BALI.research), examples: [{ text: 'Land it 8 times out of 10.', source: 2 }] };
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
  const walk = (s, value, path) => {
    if (s.type === 'string' && !s.enum) {
      if (s.maxLength === undefined) return open.push(at(path));
      stated.push(at(path));
      assert.deepEqual(says(path, 'x'.repeat(s.maxLength)), [], `${at(path)} at ${s.maxLength}`);
      assert.equal(says(path, 'x'.repeat(s.maxLength + 1)).length, 1, `${at(path)} past ${s.maxLength}`);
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
  assert.deepEqual(open, ['sources[0].url'], 'every text but an address says how long it may be');
  for (const list of ['sources', 'facts', 'misconceptions', 'steps', 'examples', 'references', 'safety', 'prerequisites']) assert.ok(stated.includes(list), `${list} says how many it may have`);
  for (const list of ['sources', 'facts', 'misconceptions']) assert.equal(inputSchema.properties[list].minItems, BRIEF_LIMITS[list][0], `${list} says how many it needs`);
  // Too much of everything at once reaches the check, which lists it all.
  const over = await call('save_research', { ...full, summary: 'x'.repeat(501), facts: Array(41).fill(full.facts[0]), misconceptions: [] });
  assert.equal(over.refused, true);
  for (const re of [/^- summary: must be at most 500 characters, not 501$/m, /^- facts: must have 3 to 40 entries, not 41$/m, /^- misconceptions: must have 1 to 15 entries, not 0$/m]) assert.match(over.text, re);
});
