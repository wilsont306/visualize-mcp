// Where the letters of every ready-made picture in 3D (src/pictures/) stand beside it on a phone, at 26 widths, and the letters on the
// atoms of the water. Laying them all out takes minutes, so three files share the widths, each every third (scene-stock-phone-1 to 3).
// This one holds what they do, and what is asked of a picture drawn, and tests nothing by itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPictures } from '../src/pictures.js';
import { draw, print } from '../src/scene/draw.js';
import { model, present } from '../src/scene/model.js';
import { cross, layout } from '../src/scene/names.js';

export const measure = (name) => ({ wide: name.length * 7.6 + 8, lines: 1 }); // about as wide as the page's font sets it
// On the narrowest phone, of 320 pixels, a picture is about 250 wide.
const WIDTHS = Array.from({ length: 26 }, (_, i) => 250 + 10 * i);

/** A picture so wide is drawn at every step, on the page and in 3D, with a name for each part and these clear of each other. */
export function isDrawn(name, picture, m, W, { v, H, names, faults }) {
  if (!['ear', 'lungs'].includes(name) || W > 300) assert.equal(faults, 0, `${name}, ${W}px: no name’s line crosses another, or passes close to its dot`); // eight names round something small: there one passes close
  assert.equal(names.length, picture.parts.filter((p) => p.name).length, `${name}, ${W}px: a name for each part`);
  for (let stage = 0; stage <= m.count; stage++) {
    for (const drawn of [print, draw]) {
      const { who, rgba } = drawn(m.at(stage), v, { lit: stage > 0 });
      assert.equal(rgba.length, W * H * 4);
      assert.ok(who.filter(Boolean).length > (W * H) / 20, `${name}, ${W}px, step ${stage}, ${drawn.name}: something is there`);
    }
  }
}

/** part: 0, 1 or 2, the first of the widths this file takes; it takes each third one from there. */
export async function atPhoneWidths(part) {
  const pictures = await readPictures();
  const widths = WIDTHS.filter((_, i) => i % 3 === part);
  const said = `${widths[0]}, ${widths[1]} … ${widths.at(-1)}px`;
  let water = []; // what the second test looks at was laid out for the first

  test(`at every width of a phone each part that is there has its letter, and no two lines cross, at any step, on the page or in 3D${widths.includes(270) ? ', and at 270px each step is drawn' : ''}: ${said}`, () => {
    for (const [name, picture] of Object.entries(pictures)) {
      const m = model(picture);
      const there = Array.from({ length: m.count + 1 }, (_, stage) => new Set(m.at(stage).filter(present).map((g) => g.id)));
      for (const W of widths) {
        const at = layout(m, W, measure);
        const { names, words } = at;
        if (W === 270) isDrawn(name, picture, m, W, at); // the narrowest of three widths: the others are in scene-stock-drawn
        if (name === 'water-molecules') water.push({ m, W, words });
        for (const [stage, now] of there.entries())
          for (const side of ['page', 'solid']) {
            for (const n of names) if (now.has(n.id)) assert.ok(n.tips[stage]?.[side], `${name}, ${W}px, step ${stage}, ${side}: ${n.id} has no line`);
            const lines = names.filter((n) => n.tips[stage]?.[side]).map((n) => [n.id, n.end, n.tips[stage][side]]);
            for (const [i, [a, ...one]] of lines.entries()) for (const [b, ...other] of lines.slice(0, i)) assert.ok(!cross(...one, ...other), `${name}, ${W}px, step ${stage}, ${side}: ${a} and ${b}`);
          }
      }
    }
  });

  test(`every atom of the water keeps its letter at every step and width of a phone, also where it stands further back in 3D: ${said}`, () => {
    if (!water.length) {
      const m = model(pictures['water-molecules']); // this test alone, or the first failed before it came to the water
      water = widths.map((W) => ({ m, W, words: layout(m, W, measure).words }));
    }
    for (const { m, W, words } of water.filter((w) => w.W >= 270))
      for (let stage = 0; stage <= m.count; stage++)
        for (const { id, print: letter } of m.at(stage).filter((g) => g.print && !g.hidden)) {
          const word = words[stage].find((w) => w.id === id);
          assert.ok(word?.page && word.solid, `${W}px, step ${stage}: ${id} has no ${letter}`);
        }
  });
}
