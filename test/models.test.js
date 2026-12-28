// The 3D models of the ready-made pictures (src/pictures/models/, made by models/bake.js): that each is whole, belongs to its picture,
// stays light, and that the server hands it to the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createLearn } from '../src/learn.js';
import { readModels, readPictures } from '../src/pictures.js';
import { hostedStore } from '../src/store.js';
import { clearOf, edgeOf, tangled } from '../src/page/solid/stage.js';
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
  for (const { at, room, from, to } of model.free ?? []) assert.ok(at.every((v) => Math.abs(v) < far) && room > 0 && from < to, 'a place that has to stay free');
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

test('the line of a name ends on the edge of what is drawn: a circle round a letter, a pill, or a box', () => {
  const near = (is, should) => is.forEach((v, i) => assert.ok(Math.abs(v - should[i]) < 0.01, `${is} is not ${should}`));
  const letter = { lx: 100, ly: 100, hw: 13, hh: 13, round: 999 };
  near(edgeOf({ ...letter, x: 100, y: 0 }), [100, 87]);
  near(edgeOf({ ...letter, x: 0, y: 0 }), [100 - 13 * Math.SQRT1_2, 100 - 13 * Math.SQRT1_2]);
  const pill = { ...letter, hw: 40 };
  near(edgeOf({ ...pill, x: 110, y: 200 }), [110, 113]);
  near(edgeOf({ ...pill, x: 227, y: 200 }), [127 + 13 * Math.SQRT1_2, 100 + 13 * Math.SQRT1_2]);
  near(edgeOf({ ...pill, round: 8, x: 232, y: -5 }), [132 + 8 * Math.SQRT1_2, 95 - 8 * Math.SQRT1_2]);
  near(edgeOf({ ...pill, round: 0, x: 200, y: 0 }), [140, 87]);
  // The name lies on its own dot: there is no line to draw then.
  near(edgeOf({ ...pill, x: 105, y: 102 }), [105, 102]);
});

test('two names are not taken for each other: no line runs through another name or another line, and no dot lies under a name', () => {
  const letter = (x, y, lx, ly) => ({ x, y, lx, ly, hw: 13, hh: 13, round: 999 });
  const a = letter(200, 100, 30, 100);
  const either = (b) => {
    assert.equal(tangled(a, b), tangled(b, a));
    return tangled(a, b);
  };
  assert.equal(either(letter(200, 160, 30, 160)), false, 'one below the other');
  assert.equal(either(letter(200, 160, 100, 108)), true, 'its line runs through the other');
  assert.equal(either(letter(200, 60, 60, 160)), true, 'their lines cross');
  assert.equal(either(letter(205, 98, 205, 98)), true, 'its dot lies under the other');
  assert.equal(either(letter(200, 160, 100, 114)), true, 'its line all but touches the other');
  assert.equal(either(letter(200, 160, 100, 118)), false, 'its line runs past the other');
});

test('a part one goes near to moves aside only where that shows more of it, and never far', () => {
  const back = [12, 13, 144, 49];
  const slip = [12, 373, 294, 457];
  let [w, h] = [828, 470];
  const all = ([x0, y0, x1, y1], seen = () => true) => Array.from({ length: 100 }, (_, i) => {
    const [x, y] = [x0 + ((i % 10) / 9) * (x1 - x0), y0 + (Math.floor(i / 10) / 9) * (y1 - y0)];
    return { x, y, seen: () => seen(x, y) };
  });
  const under = (places, [dx, dy], corners) => places.filter((p) => corners.some(([l, t, r, b]) => p.x + dx > l && p.x + dx < r && p.y + dy > t && p.y + dy < b)).length;
  const out = (places, [dx, dy]) => places.filter((p) => p.x + dx < 0 || p.x + dx > w || p.y + dy < 0 || p.y + dy > h).length;
  // It says how it moves, and how much of it is hidden before and then.
  const moved = (places, corners = [back, slip]) => {
    const way = clearOf(places, corners, w, h);
    const [was, is] = [[0, 0], way].map((it) => ({ under: under(places, it, corners), out: out(places, it) }));
    assert.ok(way[0] >= 0 && way[0] <= w / 4 && way[1] <= 0 && way[1] >= -h / 4, `${way} is too far`);
    assert.ok(is.under + is.out <= was.under + was.out, `${way} hides more of it, or pushes more of it out than it frees`);
    // What its name points at is in the middle to begin with, and stays in sight.
    assert.ok(corners.every(([l, t, r, b]) => w / 2 + way[0] < l - 13 || w / 2 + way[0] > r + 13 || h / 2 + way[1] < t - 13 || h / 2 + way[1] > b + 13), `${way} brings it to a corner`);
    return { way, was: was.under, is: is.under };
  };
  assert.deepEqual(moved(all([350, 100, 600, 440])).way, [0, 0], 'it stands clear');
  const [up, right] = [moved(all([120, 147, 427, 440])), moved(all([120, 60, 427, 440]))];
  assert.ok(up.was > 10 && up.is === 0 && up.way[0] === 0, 'up, clear of the slip');
  assert.ok(right.was > 10 && right.is === 0 && right.way[1] === 0, 'to the right, where the top of the picture is close');
  // What the slip lies on is behind something else of the model: nothing is won, however far it goes.
  assert.deepEqual(moved(all([120, 147, 427, 440], (x, y) => y < 373 || x > 294)).way, [0, 0], 'nothing one sees of it is hidden');
  assert.deepEqual(moved(all([280, 60, 620, 380])).way, [0, 0], 'next to nothing of it is hidden');
  // On a phone the way back lies over it: up from the slip is under that.
  for (const wide of [144, 300, 500, 700]) for (const y0 of [50, 60, 100, 150]) moved(all([20, y0, 640, 440]), [[12, 13, wide, 49], slip]);
  const between = moved(all([20, 55, 300, 440]), [[12, 13, 700, 49], slip]);
  assert.ok(between.way[0] > 0 && between.is < between.was, 'aside, for over it there is no room');
  // Much of it is out of the picture already: it would only be more.
  assert.deepEqual(moved(all([200, 100, 828, 440]), [back, [12, 373, 500, 457]]).way[0], 0, 'as much would leave the picture as comes free');
  // A small picture, where the way back reaches almost to the middle.
  [w, h] = [300, 294];
  for (const low of [49, 70, 90, 110]) moved(all([20, 120, 160, 280]), [[12, 13, 250, low], [12, 200, 288, 282]]);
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
