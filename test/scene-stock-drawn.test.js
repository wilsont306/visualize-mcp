// How every ready-made picture in 3D (src/pictures/) is drawn, and the letters on its balls. The rest: scene-stock.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPictures } from '../src/pictures.js';
import { model, whole } from '../src/scene/model.js';
import { BEND, frame, layout, lead, placing } from '../src/scene/names.js';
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

test('the line of the hydrogen end stops on the hydrogen, not at the seam to the oxygen, balls that show alike all have their letter, and on a phone no line runs over one', () => {
  const m = model(PICTURES['salt-dissolving']);
  const [H, O] = ['w1h1', 'w1'];
  for (const [W, high] of [[260, 300], [324, 216], [345, 300], [620, 300], [828, 280]]) {
    const { v, seen, words, names } = whole(placing(m, frame(m, W, measure, 1, high)));
    const { end, side: right, tips } = names.find((n) => n.id === H);
    seen.forEach(({ pieces, ...cells }, step) => {
      const at = (id) => pieces.find((g) => g.id === id);
      for (const side of ['page', 'solid']) {
        const what = `${W} by ${high}, step ${step}, ${side}`;
        if (tips[step]) {
          const [mid, other] = [H, O].map((id) => v.px(at(id).cx, at(id).cy));
          const tip = lead(end, right ? -1 : 1, tips[step][side]).d.split('L')[1].split(' ').map(Number);
          const [a, b] = [tip, other].map(([x, y]) => Math.atan2(y - mid[1], x - mid[0]));
          const between = Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * (180 / Math.PI);
          // The two balls run into each other up to 57 degrees from the line between their middles.
          assert.ok(between > 63, `${what}: it ends ${between.toFixed()} degrees from the oxygen`);
          assert.ok(Math.hypot(tip[0] - mid[0], tip[1] - mid[1]) < (at(H).w / 2) * v.s * 1.2, `${what}: and on its ball`);
        }
        for (const { id, end: from, side: on, tips: { [step]: there } } of W > 300 && W < 400 ? names.filter((n) => n.tips[step]) : [])
          for (const w of words[step].filter((w) => w.id !== id && w[side] && w.text.trim())) {
            const [a, b] = [[from[0] + (on ? -BEND : BEND), from[1]], there[side]];
            const t = Math.min(1, Math.max(0, ((w[side][0] - a[0]) * (b[0] - a[0]) + (w[side][1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)));
            assert.ok(Math.hypot(w[side][0] - a[0] - t * (b[0] - a[0]), w[side][1] - a[1] - t * (b[1] - a[1])) > w[side][2] * 0.35, `${what}: the line of ${id} runs over the ${w.text} of ${w.id}`);
          }
        const shows = (g) => cells[side].filter((k) => k === pieces.indexOf(g) + 1).length;
        for (const letter of ['O', 'H']) {
          const balls = pieces.filter((g) => g.print === letter && !g.hidden).map((g) => ({ id: g.id, n: shows(g) }));
          const most = Math.max(...balls.map((g) => g.n));
          for (const { id } of balls.filter((g) => g.n >= 0.9 * most)) assert.ok(words[step].find((w) => w.id === id)?.[side], `${what}: ${id} shows as well as the others and has no ${letter}`);
        }
      }
    });
  }
});
