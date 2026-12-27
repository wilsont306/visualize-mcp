// How to build a 3D model, in research_plan's answer: which topics get it, how long it is, that its example is as good as it
// asks, and that teach's reply has the remarks on a model.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { framesAt, linkEnds } from '../src/engines/rig.js';
import { createLearn } from '../src/learn.js';
import { checkLesson } from '../src/lesson/check.js';
import { EXAMPLE, rigGuide } from '../src/lesson/rigguide.js';
import { HANDS, rigNotes } from '../src/lesson/rignotes.js';
import { hostedStore } from '../src/store.js';

const [ours, theirs] = InMemoryTransport.createLinkedPair();
await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' })()).connect(ours);
const client = new Client({ name: 'learn-rigguide-test', version: '0.0.0' });
await client.connect(theirs);
after(() => client.close());
const call = async (name, args) => {
  const r = await client.callTool({ name, arguments: args });
  return { text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent, refused: r.isError === true };
};

const guide = rigGuide('How an electric motor works', 'concept');

test('a topic a model can help gets the guide, and others don’t', () => {
  assert.match(guide, /^How to build a 3D model/);
  const yes = ['The SN2 reaction', 'Right-hand rule for a current', 'Gears and gear ratios', 'Shapes of molecules (VSEPR)', 'Why we have seasons', 'Angular momentum of a gyroscope', 'How a pin tumbler lock works', 'Torque', 'Lenses and images', 'Chirality', 'The four-stroke engine', 'Phases of the moon', 'The law of the lever', 'A hydraulic press', 'Euler angles', 'Coulomb’s law', 'Faraday’s law of induction', 'Lenz’s law', 'Hooke’s law', 'History of the steam engine', 'How a sewing machine works', 'Lens equation', 'Kinematic equations for projectile motion', 'How a padlock works', 'Cardan shaft', 'Universal joint', 'NaCl structure', 'Crystal structure of salt', 'Cyclohexane chair', 'Newman projections', 'How a differential works', 'Bonds in a water molecule', 'Induction in a coil'];
  for (const topic of yes) assert.equal(rigGuide(topic, 'concept'), guide, topic);
  assert.equal(rigGuide('Balisong Y2K rollover', 'skill'), guide);
  const no = ['x', 'Past tense in Spanish', 'The French Revolution', 'History of the First World War', 'Supply and demand', 'Tie a bowline', 'Fractions', 'Photosynthesis', 'Recursion in Python', 'Kneading dough', 'Key signatures in music', 'Locke and Hume', 'How a bill becomes a law', 'Law school', 'Criminal law and wheel clamps', 'Machine learning', 'Turing machine', 'Proof by induction', 'Public key cryptography', 'Foreign keys', 'Bond prices and yields', 'Government bonds', 'Search engines', 'Spring Boot', 'Cognitive bias', 'Transformers in deep learning', 'Matrix inversion', 'Cube roots', 'Hash collisions', 'Differential equations', 'Leverage in finance'];
  for (const topic of no) assert.equal(rigGuide(topic, 'concept'), '', topic);
  assert.equal(rigGuide('Sorting gears by size', 'algorithm'), '');
  assert.equal(rigGuide('How tides work, 3D model', 'concept'), guide, 'whoever asks for it gets it');
});

test('research_plan’s answer has it once, teach’s text says how to ask for it, and a test’s plan has none', async () => {
  const plan = async (topic, more) => (await call('research_plan', { topic, kind: 'concept', ...more })).text;
  const text = await plan('How an electric motor works');
  assert.equal(text.split(guide).length, 2);
  assert.ok(text.indexOf(guide) < text.indexOf('Then call save_research'), 'before what to do next');
  assert.doesNotMatch(await plan('Photosynthesis'), /How to build a 3D model/);
  assert.doesNotMatch(await plan('How an electric motor works', { exam: true }), /How to build a 3D model/);
  const { tools } = await client.listTools();
  assert.match(tools.find((t) => t.name === 'teach').description, /research_plan says how to build a good one when its topic has "3D model" in it/);
});

test('it is short, and written as it asks', () => {
  assert.ok(guide.length < 6400, `${guide.length} characters`);
  const [told] = guide.split('A whole one, to go by');
  assert.doesNotMatch(told, /[–—;]|: (?!$)/, 'no dashes, semicolons or colons');
  for (const [pose, size] of Object.entries(HANDS)) assert.ok(told.includes(`[${size.join(', ')}] ${pose}`), `the size of a ${pose} hand is the one the remarks go by`);
  assert.ok(guide.endsWith(JSON.stringify(EXAMPLE)));
});

test('its example breaks no rule, gets no remark, and is true: the rod stays as long as it was', () => {
  assert.deepEqual(checkLesson({ topic: 'T', goal: 'G', blocks: [EXAMPLE] }), []);
  assert.deepEqual(rigNotes(EXAMPLE), []);
  const rod = EXAMPLE.parts.find((p) => p.id === 'rod');
  for (const { t } of EXAMPLE.keyframes) {
    const [a, b] = linkEnds(EXAMPLE, rod, framesAt(EXAMPLE, t));
    assert.ok(Math.abs(Math.hypot(...a.map((v, i) => v - b[i])) - 3) < 0.01, `at ${t} s`);
  }
  const words = EXAMPLE.keyframes.flatMap((k) => [k.caption, ...Object.values(k.names ?? {}), ...(k.arrows ?? []).map((a) => a.says)]).join(' ');
  assert.doesNotMatch(words, /[–—;:]/);
});

test('teach’s reply has the remarks on a lesson’s models', async () => {
  const { research, lesson } = JSON.parse(readFileSync(new URL('../docs/examples/balisong-y2k.json', import.meta.url), 'utf8'));
  const { data } = await call('save_research', research);
  const hand = { id: 'hand', parent: 'safe', shape: 'hand', kind: 'right open', size: [2, 2, 2] };
  const blocks = lesson.blocks.map((b) => (b.type === 'rig' ? { ...b, parts: [...b.parts, hand] } : b));
  const { text, refused } = await call('teach', { research: data.research, lesson: { ...lesson, blocks } });
  assert.equal(refused, false, text);
  assert.match(text, /^For the next 3D model you make \(this lesson can stay as it is\):\nIn the 3D model/m, 'it asks for no second lesson');
  assert.match(text, /^In the 3D model "move" "hand" is pulled out of the form of a hand\./m);
  // That the lesson may stay is said once, by the first who has something to say, and these come last: nothing ends their list.
  const marked = { ...lesson, blocks: [{ type: 'note', id: 'last', text: `The rule: a pivot. ${'The bar turns and '.repeat(8)}it stops.`, sources: [1] }, blocks.find((b) => b.type === 'rig')], keyPoints: undefined };
  const more = await call('teach', { research: data.research, lesson: JSON.parse(JSON.stringify(marked)) });
  assert.equal(more.refused, false, more.text);
  assert.equal(more.text.match(/fine as it is|can stay as it is/g).length, 1, more.text);
  assert.match(more.text, /marks of a machine's writing\. Next time write/);
  const at = (words) => more.text.split('\n').findIndex((line) => line.startsWith(words));
  assert.ok(at('No "title" on') > 0 && at('No "title" on') < at('For the next 3D model you make:'), more.text);
});
