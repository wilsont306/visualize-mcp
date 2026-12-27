// The 3D models of the ready-made pictures (src/pictures/models/, made by models/bake.js): that each is whole, belongs to its picture,
// stays light, and that the server hands it to the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn } from '../src/learn.js';
import { readModels, readPictures } from '../src/pictures.js';
import { hostedStore } from '../src/store.js';
import { MODELS, atTime, moved, placeAt, shows, unpack } from '../src/page/solid/unpack.js';

const models = await readModels();
const texts = Object.fromEntries(await Promise.all(Object.entries(models).map(async ([id, read]) => [id, await read()])));
const pictures = await readPictures();
const HEAVY = 300_000; // bytes, zipped as a server sends it: the most that one picture may add to a lesson
const open = Object.fromEntries(await Promise.all(Object.entries(texts).map(async ([id, text]) => [id, await unpack(JSON.parse(text))])));
const each = (what, check) => {
  for (const [id, model] of Object.entries(open)) test(`${id}: ${what}`, () => check(model, pictures[id], id));
};

test('the page knows which pictures have a model', () => assert.deepEqual([...MODELS].sort(), Object.keys(texts).sort()));

each('it is of its picture: the same steps, and every name is one of the picture’s parts', (model, picture, id) => {
  assert.equal(model.id, id);
  assert.equal(model.steps, picture.stages.length);
  const parts = new Map(picture.parts.map((p) => [p.id, p]));
  // Every part with a name has it here too: beside the model, or from near.
  assert.deepEqual(model.names.map((n) => n.id).sort(), picture.parts.filter((p) => p.name).map((p) => p.id).sort());
  for (const p of picture.parts.filter((q) => q.small && !q.name)) assert.ok(model.small.some((n) => n.id === p.id), `${p.small} has no name from near`);
  for (const { id: sign, from, to } of model.signs ?? []) assert.ok(parts.get(sign)?.print && from < to, sign);
  // And every name is of something one can press.
  for (const n of [...model.names, ...model.small]) if (!parts.get(n.id).empty) assert.ok(model.pieces.some((piece) => piece.id === n.id), `nothing of the model is ${n.id}`);
});

each('it is light enough', (_, __, id) => {
  const bytes = deflateRawSync(texts[id]).length;
  assert.ok(bytes < HEAVY, `${bytes} bytes`);
});

each('its shapes are whole: every corner is a point, and no point goes astray at any step', (model) => {
  const far = 3 * model.view.reach;
  for (const piece of model.pieces) {
    assert.ok(piece.index.every((i) => i < piece.points));
    assert.equal(piece.base.length, 3 * piece.points);
    for (const t of [0, 0.31, 1]) assert.ok(moved(piece, t).every((v) => Math.abs(v) < far), piece.id);
  }
  for (const n of model.names) for (const t of [0, 0.31, 1]) assert.ok(placeAt(n.at, t).every((v) => Math.abs(v) < far), n.id);
});

test('the doors of the heart: those to the ventricles are shut while these squeeze and those out are open, and the other way round at rest', () => {
  const { names, steps } = open.heart;
  const says = (id, step) => names.find((n) => n.id === id).state[Math.round((step / steps) * (names[0].state.length - 1))];
  for (const step of [1, 2, 3]) assert.deepEqual(['tri1', 'mit2', 'pul1', 'aor1'].map((id) => says(id, step)), ['shut', 'shut', 'open', 'open'], `step ${step}`);
  for (const step of [4, 5]) assert.deepEqual(['tri1', 'mit2', 'pul1', 'aor1'].map((id) => says(id, step)), ['open', 'open', 'shut', 'shut'], `step ${step}`);
  // The way of one side at a time.
  const flows = (step) => open.heart.pieces.filter((p) => p.id === 'flow' && shows(p, step / steps)).length;
  assert.ok(flows(2) > flows(1) && flows(3) > flows(1));
});

test('a value between two moments lies between them, and one that never changes is told once', () => {
  assert.equal(atTime([0, 10, 20], 0.25), 5);
  assert.equal(atTime([7], 0.4), 7);
  assert.equal(atTime([0, 10], 2), 10);
});

test('a model of another format, and one that is cut short, are refused', async () => {
  const model = JSON.parse(texts.heart);
  await assert.rejects(unpack({ ...model, v: 2 }), /format 2/);
  await assert.rejects(unpack({ ...model, numbers: model.numbers + 1 }), /not whole/);
});

test('the server hands a page the model it asks for, lists none of them, and has no other', async () => {
  const [here, there] = InMemoryTransport.createLinkedPair();
  await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>', pictures, models })()).connect(here);
  const client = new Client({ name: 'learn-models-test', version: '0.0.0' });
  await client.connect(there);
  try {
    const { contents: [it] } = await client.readResource({ uri: 'ui://learn/model/heart' });
    assert.equal(it.mimeType, 'application/json');
    assert.equal(it.text, texts.heart);
    assert.equal((await client.listResources()).resources.some(({ uri }) => uri.includes('model')), false);
    // By the tool, which is for the page: only it is to see it, and in what a model would read there is no more than a line.
    const tool = (await client.listTools()).tools.find((t) => t.name === 'picture_model');
    assert.deepEqual(tool._meta.ui.visibility, ['app']);
    const got = await client.callTool({ name: 'picture_model', arguments: { id: 'heart' } });
    assert.equal(got.structuredContent.model, texts.heart);
    assert.ok(got.content[0].text.length < 60);
    assert.equal((await client.callTool({ name: 'picture_model', arguments: { id: 'constructor' } })).isError, true);
    for (const id of ['nothing', 'constructor']) await assert.rejects(client.readResource({ uri: `ui://learn/model/${id}` }));
  } finally {
    await client.close();
  }
});
