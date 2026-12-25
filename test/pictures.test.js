// The ready-made pictures in 3D (src/pictures/) and how a lesson gets one: research_plan names those that fit the topic, the
// lesson names one, and teach puts it in. (How pictures are drawn: scene.test.js.)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn } from '../src/learn.js';
import { ABOUT, pictureStock } from '../src/lesson/pictures.js';
import { cleanLesson, readLesson } from '../src/lesson/check.js';
import { readPictures } from '../src/pictures.js';
import { checkScene } from '../src/scene/check.js';
import { draw, print } from '../src/scene/draw.js';
import { model } from '../src/scene/model.js';
import { layout } from '../src/scene/names.js';
import { hostedStore } from '../src/store.js';

const PICTURES = await readPictures();
const NAMES = Object.keys(PICTURES);
const FORMAT = await readFile(new URL('../docs/lesson-format.md', import.meta.url), 'utf8');
const { research: BRIEF } = JSON.parse(await readFile(new URL('../docs/examples/quicksort.json', import.meta.url), 'utf8'));
const measure = (name) => ({ wide: name.length * 7.6 + 8, lines: 1 }); // about as wide as the page's font sets it

async function connect(pictures) {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>', pictures })()).connect(ours);
  const client = new Client({ name: 'learn-pictures-test', version: '0.0.0' });
  await client.connect(theirs);
  return client;
}
const client = await connect(PICTURES);
const without = await connect(undefined);
const call = async (name, args, on = client) => {
  const r = await on.callTool({ name, arguments: args });
  return { refused: r.isError === true, text: r.content.map((c) => c.text).join('\n'), data: r.structuredContent };
};
const save = async (brief) => (await call('save_research', brief)).data.research;
const RESEARCH = await save(BRIEF);
after(() => Promise.all([client.close(), without.close()]));

const note = { type: 'note', id: 'words', title: 'First', text: 'A few words.', sources: [1] };
const lessonWith = (picture, more = {}) => ({ topic: 'A picture', goal: 'Say what it shows.', keyPoints: ['One.', 'Two.'], blocks: [note, { type: 'scene', id: 'look', title: 'Look inside', picture, ...more }] });
const plan = async (topic, on) => (await call('research_plan', { topic, kind: 'concept' }, on)).text;
/** The names of the pictures that a plan offers. */
const offered = async (topic) => [...(await plan(topic)).matchAll(/^- "([\w-]+)": /gm)].map((m) => m[1]);

test('every ready-made picture passes the check, has the name of its file, words it is found by and a place in the format’s list', () => {
  assert.ok(NAMES.length >= 10);
  assert.deepEqual(Object.keys(ABOUT).sort(), NAMES);
  for (const [name, picture] of Object.entries(PICTURES)) {
    assert.equal(picture.id, name);
    assert.deepEqual(checkScene(picture, { stock: true }).problems, [], name);
    assert.deepEqual(cleanLesson(lessonWith(picture)), lessonWith(picture), `${name}: nothing in its texts that a reader can’t see`);
    assert.ok(FORMAT.includes(`\`${name}\``), `docs/lesson-format.md lists ${name}`);
  }
  for (const name of ['heart', 'eye', 'volcano', 'battery']) assert.ok(PICTURES[name].checked.sources.length >= 2, `${name} says what it was checked against`);
});

test('every ready-made picture is drawn at three widths and at every step, on the page and in 3D, with its names clear of each other', () => {
  for (const [name, picture] of Object.entries(PICTURES)) {
    const m = model(picture);
    for (const W of [270, 345, 620]) {
      const { v, H, names, faults } = layout(m, W, measure);
      assert.equal(faults, 0, `${name}, ${W}px: no name’s line crosses another`);
      assert.equal(names.length, picture.parts.filter((p) => p.name).length, `${name}, ${W}px: a name for each part`);
      for (let stage = 0; stage <= m.count; stage++) {
        for (const drawn of [print, draw]) {
          const { who, rgba } = drawn(m.at(stage), v, { lit: stage > 0 });
          assert.equal(rgba.length, W * H * 4);
          assert.ok(who.filter(Boolean).length > (W * H) / 20, `${name}, ${W}px, step ${stage}, ${drawn.name}: something is there`);
        }
      }
    }
  }
});

test('a lesson with each picture by its name builds, and the page gets the picture whole and can read it', async () => {
  for (const [name, picture] of Object.entries(PICTURES)) {
    const { refused, text, data } = await call('teach', { research: RESEARCH, lesson: lessonWith(name) });
    assert.equal(refused, false, `${name}: ${text}`);
    assert.deepEqual(data.lesson.blocks[1].picture, picture);
    const read = readLesson(data.lesson, { brief: data.brief });
    assert.deepEqual([read.problems, read.lesson?.blocks.length], [[], 2], name);
    // What the tutor has to know of it, with the names of its parts.
    assert.ok(text.includes(`- "${name}": ${picture.caption} It asks: "`), text);
    assert.doesNotMatch(text, /\{\w+\}|undefined/, name);
    assert.match(text, /marks 1 question beside a 3D picture by itself/);
  }
});

test('what a picture was checked against stands among the lesson’s sources, under ids that no source of the research has', async () => {
  const { data } = await call('teach', { research: RESEARCH, lesson: lessonWith('heart') });
  const [cited, look] = [data.brief.sources, data.lesson.blocks[1]];
  const { sources } = PICTURES.heart.checked;
  assert.deepEqual(look.sources.map((id) => cited.find((s) => s.id === id).url), sources.map((s) => s.url));
  assert.ok(look.sources.every((id) => BRIEF.sources.every((s) => s.id !== id)));
  assert.deepEqual(cited.map((s) => s.id), [1, ...look.sources], 'and of the research, those that the lesson cites');
  // One that the research has too is not listed twice.
  const own = await save({ ...BRIEF, sources: [...BRIEF.sources, { ...BRIEF.sources[0], id: 77, url: sources[0].url }] });
  const again = (await call('teach', { research: own, lesson: lessonWith('heart') })).data;
  assert.equal(again.lesson.blocks[1].sources[0], 77);
  assert.equal(again.brief.sources.filter((s) => s.url === sources[0].url).length, 1);
});

test('research_plan names the pictures that fit the topic, with what each asks and how to take it; for another topic it is as before', async () => {
  const topics = { heart: 'How the heart pumps blood', eye: 'How our eyes focus', volcano: 'Why do volcanoes erupt?', battery: 'Batteries', cone: 'Volume of a cone', lock: 'Pick a pin tumbler lock', 'plant-cell': 'Osmosis', 'roman-bath': 'Daily life in ancient Rome', speaker: 'How loudspeakers make sound', geyser: 'Geysers' };
  assert.deepEqual(Object.keys(topics).sort(), NAMES);
  for (const [name, topic] of Object.entries(topics)) assert.deepEqual(await offered(topic), [name], topic);
  const heart = await plan(topics.heart);
  assert.match(heart, /Which valves are open while they eject blood\?" Right: "Pulmonary valve and Aortic valve"/);
  assert.match(heart, /\{ "type": "scene", "id": "heart", "title": "…", "picture": "heart" \}/);
  for (const topic of ['Quicksort', 'Baseball batters', 'How the blockchain works', 'A deadlock', 'Fractions']) {
    assert.deepEqual(await offered(topic), [], topic);
    assert.equal(await plan(topic), await plan(topic, without), topic);
  }
  // After the search it is named once more, beside the blocks to build with.
  assert.match((await call('save_research', { ...BRIEF, topic: topics.heart })).text, /^- a scene with the ready-made 3D picture "heart"/m);
  assert.doesNotMatch((await call('save_research', BRIEF)).text, /3D picture/);
});

test('an unknown name is refused with the nearest ones and what to use in their place, with all else that is wrong', async () => {
  const { wrong } = pictureStock(PICTURES);
  for (const [asked, near] of [['human-heart', 'heart'], ['Heart', 'heart'], ['hart', 'heart'], ['animal-cell', 'plant-cell'], ['cardiac cycle', 'heart'], ['volcanoe', 'volcano'], ['speaker_cut', 'speaker']]) {
    assert.match(wrong(asked), new RegExp(`^there is no ready-made picture "${asked}"\\. The nearest: "${near}"\\. .*use a diagram, or a photo from find_photos$`), asked);
  }
  for (const asked of ['suspension-bridge', 'constructor', '', '🫀', 'x'.repeat(10_000)]) assert.match(wrong(asked), /^there is no ready-made picture ".{0,60}", nor one near it: use a diagram, or a photo from find_photos$/u, asked.slice(0, 20));
  const { refused, text } = await call('teach', { research: RESEARCH, lesson: { ...lessonWith('hart'), goal: '' } });
  assert.ok(refused);
  assert.match(text, /^- goal: /m);
  assert.match(text, /^- blocks\[1\]\.picture: there is no ready-made picture "hart"\. The nearest: "heart"/m);
});

test('a chat gives a name and never the drawing', async () => {
  for (const [picture, on] of [[PICTURES.lock, client], ['lock', without], [undefined, client]]) {
    assert.ok((await call('teach', { research: RESEARCH, lesson: lessonWith(picture) }, on).catch(() => ({ refused: true }))).refused);
  }
  assert.match(pictureStock(PICTURES).wrong(PICTURES.lock), /^must be the name of a ready-made picture/);
});
