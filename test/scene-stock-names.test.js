// Where the names of the ready-made pictures in 3D (src/pictures/) stand beside them, and the words on the signs of the heart. The rest: scene-stock.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPictures } from '../src/pictures.js';
import { model } from '../src/scene/model.js';
import { CELL, frame, placing, prints } from '../src/scene/names.js';
import { measure } from './scene-stock-phone.js';

const PICTURES = await readPictures();

/** Where the names stand and where everything is, at every step, in a picture so wide and at most so high. A long name takes two lines, as on the page. */
function placed(m, W, high) {
  const steps = placing(m, frame(m, W, (name) => (name.length > 13 && name.includes(' ') ? { wide: Math.max(...name.split(' ').map((word) => word.length)) * 7.6 + 8, lines: 2 } : measure(name)), 1, high));
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
// As a phone, a chat and a wide window show them, the last also with four answers under them, and as low as it gets there.
const SIZES = [[230, 300], [324, 216], [345, 300], [620, 300], [828, 204], [828, 224], [828, 280], [828, 304]];
const HEART = model(PICTURES.heart);
let laid = null;
const heartAtEverySize = () => (laid ??= SIZES.map(([W, H]) => ({ W, H, ...placed(HEART, W, H) })));

test('the names of the heart stand on the side of their part, so that the line of one ventricle does not run across the other, at every width', () => {
  for (const { W, H, names } of heartAtEverySize()) {
    const on = (side) => names.filter((l) => l.side === side).map((l) => l.id);
    for (const id of ['ra', 'rv', 'tri1']) assert.ok(on(0).includes(id), `${W} by ${H}: ${id} is on the left, and so is its name`);
    for (const id of ['la', 'lv', 'mit2']) assert.ok(on(1).includes(id), `${W} by ${H}: ${id} is on the right, and so is its name`);
  }
});

test('hardly a name of a ready-made picture has a line that runs further over other named parts than it would from the other side', () => {
  const far = [];
  for (const [name, picture] of Object.entries(PICTURES)) {
    const m = model(picture);
    const named = new Set(picture.parts.filter((p) => p.name).map((p) => p.id));
    const home = (g) => (!g || named.has(g.id) ? g?.id : home(g.home)); // what is in a part and has no name of its own is the part's
    for (const [W, H] of [[324, 216], [620, 300], [828, 280]]) {
      const { names, seen } = (name === 'heart' && heartAtEverySize().find((l) => l.W === W && l.H === H)) || placed(m, W, H);
      const [{ page, pieces, W: wide }] = seen;
      const whose = pieces.map(home);
      const over = (x, y, [a, b], id) => {
        const n = Math.round(Math.abs(a - x));
        const met = Array.from({ length: n }, (_, i) => whose[page[Math.floor((y + ((b - y) * i) / n) / CELL) * wide + Math.floor((x + ((a - x) * i) / n) / CELL)] - 1]);
        return met.filter((other) => other && other !== id).length;
      };
      for (const { id, end: [x, y], tips: [tip] } of names) {
        if (!tip) continue; // not there yet
        const [here, there] = [x, W - x].map((from) => over(from, y, tip.page, id));
        if (here > there + 12) far.push(`${name}, ${W} by ${H}: ${id}, ${here}px and not ${there}px`);
      }
    }
  }
  assert.deepEqual(far.filter((f) => f.startsWith('heart')), []);
  assert.ok(far.length <= 6, far.join('; ')); // where eight names stand round something small, some have to
});

test('the word on a sign of the heart stands in the middle of it, also where an arrow comes out of the sign', () => {
  for (const { W, H, seen } of heartAtEverySize()) {
    let signs = 0;
    prints(seen).at.forEach((words, stage) => {
      const { page, pieces, W: wide } = seen[stage];
      for (const { id, text, page: at } of words) {
        const rows = [...page].flatMap((k, o) => (k && pieces[k - 1].id === id ? [Math.floor(o / wide)] : []));
        const middle = ((rows[0] + rows.at(-1) + 1) / 2) * CELL;
        assert.ok(Math.abs(at[1] - middle) <= 2, `${W} by ${H}, step ${stage}: "${text}" stands ${Math.round(at[1] - middle)}px off the middle of ${id}`);
        signs++;
      }
    });
    assert.ok(signs >= (H < 224 ? 5 : 7), `${W} by ${H}: ${signs} words`); // in the lowest, two signs are too small for a word
  }
});
