// How every ready-made picture in 3D (src/pictures/) is drawn, and the letters on its balls. The rest: scene-stock.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPictures } from '../src/pictures.js';
import { model } from '../src/scene/model.js';
import { layout } from '../src/scene/names.js';
import { isDrawn, measure } from './scene-stock-phone.js';

const PICTURES = await readPictures();
const BALLS = ['battery', 'salt-dissolving', 'water-molecules'];
const kept = new Map(); // where the names of those stand at each width, which both tests look at
function laid(name, m, W) {
  const key = `${name} ${W}`;
  const at = kept.get(key) ?? layout(m, W, measure);
  if (BALLS.includes(name)) kept.set(key, at);
  return at;
}

// The third width, 270px, is in scene-stock-phone-3, where the pictures are laid out at it anyway.
test('every ready-made picture is drawn at 345 and 620px and at every step, on the page and in 3D, with its names clear of each other', () => {
  for (const [name, picture] of Object.entries(PICTURES)) {
    const m = model(picture);
    for (const W of [345, 620]) isDrawn(name, picture, m, W, laid(name, m, W));
  }
});

test('balls of one size have their letter in one size, and no dot of a name lies on a letter, at any step, on the page or in 3D', () => {
  for (const name of BALLS) {
    const m = model(PICTURES[name]);
    let compared = 0;
    for (const W of [345, 620, 860]) {
      const { seen, words, names } = laid(name, m, W);
      const sizes = {};
      words.forEach((printed, stage) => {
        const where = `${name}, ${W}px, step ${stage}`;
        const { page, pieces } = seen[stage];
        for (const word of printed) {
          for (const side of ['page', 'solid'])
            for (const { id, tips } of names) {
              const [at, dot] = [word[side], tips[stage]?.[side]];
              if (!at || !dot || dot[4] !== undefined) continue; // there the line ends at the edge and has no dot
              assert.ok(Math.abs(dot[0] - at[0]) > at[2] * word.text.length * 0.3 || Math.abs(dot[1] - at[1]) > at[2] * 0.37, `${where}, ${side}: the dot of ${id} lies on the "${word.text}" of ${word.id}`);
            }
          const i = pieces.findIndex((g) => g.id === word.id && !g.hidden);
          if (word.page) (sizes[`${word.text} ${pieces[i].shape} ${pieces[i].w.toFixed(2)}`] ??= []).push({ id: word.id, size: word.page[2], shows: page.filter((k) => k === i + 1).length, where: `${where}: ${word.id}` });
        }
      });
      for (const kind of Object.values(sizes)) {
        if (kind.every((k) => k.id === kind[0].id)) continue;
        const most = Math.max(...kind.map((k) => k.shows));
        const whole = kind.filter((k) => k.shows >= 0.8 * most); // the others are half covered and have less room
        compared += whole.length;
        for (const { size, where } of whole) assert.equal(size, whole[0].size, `${where} and ${whole[0].where}`);
      }
    }
    assert.ok(compared > 50, `${name}: ${compared} letters`);
  }
});
