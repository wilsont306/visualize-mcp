// The reaction on the first screen of the site, worked out again from where its atoms stand: which hand its carbon is, its angles, its lengths and its charges; and that its page lies under it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARGES, moments, plan } from '../site/hero/plans/sn2.js';
import scene from '../site/hero/scenes/sn2.js';

const PM = 125; // so many picometres is one unit of the picture
const THREE = ['H', 'Me', 'Et']; // the hydrogen, CH3 and C2H5: they stay with the carbon

// What a rank goes by: the atomic numbers of the atom next to the carbon, and of the atoms bound to that one.
const RANKED = { Br: [35], O: [8, 1], Et: [6, 6, 1, 1], Me: [6, 1, 1, 1], H: [1] };
const higher = (a, b) => {
  const i = RANKED[a].findIndex((n, k) => n !== RANKED[b][k]);
  return RANKED[b][i] - RANKED[a][i];
};

const from = (m, what, to) => m[to].clone().sub(m[what]);
const degrees = (a, b) => (a.angleTo(b) * 180) / Math.PI;
const near = (is, should, by, what) => assert.ok(Math.abs(is - should) <= by, `${what}: ${is.toFixed(1)}, not ${should}`);

// Seen with the lowest of the four behind the carbon, from the first over the second to the third: to the right is R, to the left is S.
function hand(bonds) {
  const [a, b, c, last] = Object.keys(bonds).sort(higher).map((what) => bonds[what]);
  const eye = last.clone().negate().normalize();
  const flat = [a, b, c].map((v) => v.clone().addScaledVector(eye, -v.dot(eye)));
  const turn = flat[0].cross(flat[1]).dot(eye); // over zero: against the clock, as the eye sees it
  assert.ok(Math.abs(turn) > 0.1 && Math.sign(flat[1].clone().cross(flat[2]).dot(eye)) === Math.sign(turn), 'the three go around the fourth');
  return turn > 0 ? 'S' : 'R';
}

for (const phone of [false, true]) {
  const where = phone ? 'on a phone' : 'on a computer';
  const L = plan(phone);
  const [before, halfway, after] = moments(L);
  const bonds = (m, fourth) => Object.fromEntries([...THREE, fourth].map((what) => [what, from(m, 'C', what)]));

  test(`${where} the bromide is S and the alcohol is R`, () => {
    assert.deepEqual(Object.keys(RANKED).sort(higher), ['Br', 'O', 'Et', 'Me', 'H']);
    assert.equal(hand(bonds(before, 'Br')), 'S');
    assert.equal(hand(bonds(after, 'O')), 'R');
  });

  test(`${where} they are the same hands in print, where the hydrogen has a wedge and CH3 has hashes`, () => {
    const rise = (L.eye.rise * Math.PI) / 180;
    const printed = (all) =>
      Object.fromEntries(
        Object.entries(all).map(([what, v]) => {
          const flat = v.clone().set(v.x, v.y * Math.cos(rise) - v.z * Math.sin(rise), 0); // as the reader sees it: right, up, and towards him
          return [what, flat.normalize().setZ({ H: 1, Me: -1 }[what] ?? 0)];
        }),
      );
    assert.equal(hand(printed(bonds(before, 'Br'))), 'S');
    assert.equal(hand(printed(bonds(after, 'O'))), 'R');
    for (const m of [before, halfway, after]) {
      const [h, me, et] = THREE.map((what) => from(m, 'C', what)).map(({ y, z }) => y * Math.sin(rise) + z * Math.cos(rise)); // how far towards the reader
      assert.ok(h > et && et > me && h > 0 && me < 0, 'the hydrogen is the nearest of the three, and CH3 the farthest');
    }
  });

  test(`${where} the carbon is a tetrahedron before and after, and flat halfway`, () => {
    for (const all of [bonds(before, 'Br'), bonds(after, 'O')]) {
      const list = Object.values(all);
      list.forEach((a, i) => list.slice(i + 1).forEach((b) => near(degrees(a, b), 109.5, 0.1, 'between two bonds')));
    }
    const [to, away] = [from(halfway, 'C', 'O'), from(halfway, 'C', 'Br')];
    near(degrees(to, away), 180, 0.01, 'from the one that comes to the one that goes');
    THREE.forEach((a, i) => {
      near(degrees(from(halfway, 'C', a), to), 90, 0.01, `${a} to the way in`);
      near(degrees(from(halfway, 'C', a), from(halfway, 'C', THREE[(i + 1) % 3])), 120, 0.01, 'between two of the three');
    });
    near(degrees(from(before, 'C', 'O'), from(before, 'C', 'Br')), 180, 0.01, 'the hydroxide comes from behind');
    for (const m of [before, halfway, after]) near(degrees(from(m, 'O', 'C'), from(m, 'O', 'Ho')), 108.5, 0.1, 'C-O-H');
  });

  test(`${where} the bonds are to scale, and those that are only half there are longer`, () => {
    const long = (m, a, b) => from(m, a, b).length() * PM;
    for (const m of [before, halfway, after]) {
      for (const [a, b, pm] of [['C', 'H', 109], ['C', 'Me', 153], ['C', 'Et', 153], ['O', 'Ho', 96]]) near(long(m, a, b), pm, 0.5, `${a}-${b}`);
    }
    near(long(before, 'C', 'Br'), 197, 0.5, 'C-Br');
    near(long(after, 'C', 'O'), 143, 0.5, 'C-O');
    assert.ok(long(halfway, 'C', 'O') > 1.4 * 143 && long(halfway, 'C', 'Br') > 1.1 * 197);
    assert.ok(long(before, 'C', 'O') > long(halfway, 'C', 'O') && long(after, 'C', 'Br') > long(halfway, 'C', 'Br'));
  });
}

// The page of the book lies under the 3D, and hero.css makes it as large as the scene says: first come its measures for a computer, then those for a phone.
test('the page and the 3D have the same measure', () => {
  const css = readFileSync(new URL('../site/hero/hero.css', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/(?:\.hero-frame|\[data-of=chemistry\]) \{ (--tall[^}]+)\}/g)].map(([, all]) => Object.fromEntries([...all.matchAll(/--(\w+): ([\d.]+)/g)].map(([, name, value]) => [name, Number(value)])));
  assert.equal(rules.length, 4);
  assert.deepEqual(Object.assign({}, ...rules.slice(0, 2)), scene.layout(false).fit);
  assert.deepEqual(Object.assign({}, ...rules), scene.layout(true).fit);
});

test('there is one minus charge in every moment: on the oxygen, on both, on the bromine', () => {
  const at = (moment) => CHARGES.filter(([, i]) => i === moment).map(([what, , text]) => [what, text]);
  assert.deepEqual([0, 1, 2].map(at), [[['O', '−']], [['O', 'δ−'], ['Br', 'δ−']], [['Br', '−']]]);
});
