// The reaction on the first screen of the site, worked out again from where its atoms stand: which hand its carbon is, its angles, its lengths and its charges; that its page lies under it; and that what happens in its story is one single move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACROSS, DOWN } from '../site/hero/leaf.js';
import { ATOMS, BADGE, CHARGES, FLAT, RADIUS, TILT, block, bond, charge, height, moments, plan, seen, under } from '../site/hero/plans/sn2.js';
import scene from '../site/hero/scenes/sn2.js';
import { parts } from '../site/hero/scenes/sn2-parts.js';
import { FAR, reader } from '../site/hero/sheets.js';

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

// What the reader meets first where a line ends, on the way there from his eye: a ball of one of the molecules in `all`, or nothing. A ball is flatter than it is wide, and leans towards him: here all is measured as if it were round, and one unit from its middle to its edge.
function met(eye, at, all) {
  const hits = Object.entries(all).flatMap(([which, m]) =>
    ATOMS.map((what) => {
      const r = RADIUS[what];
      const round = ({ x, y, z }) => at.clone().set(x / r, y / (r * FLAT), (z - TILT * y) / r);
      const from = round(eye.clone().sub(m[what]));
      const way = round(at.clone().sub(eye));
      const nearest = -from.dot(way) / way.lengthSq();
      const beside = from.addScaledVector(way, nearest).length();
      return { name: `${which} ${what}`, far: beside < 1 ? nearest - Math.sqrt(1 - beside ** 2) / way.length() : Infinity };
    }),
  );
  const [first] = hits.sort((a, b) => a.far - b.far);
  return first.far < Infinity ? first.name : 'nothing';
}

// What each name and each number means: the hydroxide, the carbon from behind, no atom but the brackets, the carbon that has turned over, the bromide, and the carbon before and after.
const MEANT = { nucleophile: 'before O', backside: 'before C', halfway: 'nothing', inversion: 'after C', leaving: 'after Br', s: 'before C', r: 'after C' };
const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');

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

  test(`${where} the line of each name and of each number ends on what it means`, () => {
    const eye = before.C.clone().set(...reader(L.eye));
    const all = { before, halfway, after };
    const { names } = scene.layout(phone);
    for (const [part, at] of names) assert.equal(met(eye, before.C.clone().set(...at), all), MEANT[part], part);

    // In print there are letters: the nearest is the one that is meant. A place there is [right, down], in units from the middle.
    const rise = (L.eye.rise * Math.PI) / 180;
    const printed = (v) => {
      const { x, y, z } = v.clone().sub(eye);
      const near = -FAR / (y * Math.sin(rise) + z * Math.cos(rise));
      return [x * near, (z * Math.sin(rise) - y * Math.cos(rise)) * near];
    };
    const letters = Object.entries(all).flatMap(([which, m]) => ATOMS.map((what) => ({ name: `${which} ${what}`, at: printed(m[what]) })));
    const [, page] = html.match(new RegExp(`data-of="chemistry"[^]*?<g class="${phone ? 'phone' : 'wide'}">(.*)`));
    const ends = [...page.matchAll(/data-part="(\w+)"><line x1="[^"]*" y1="[^"]*" x2="([\d.]+)%" y2="([\d.]+)%"/g)];
    assert.deepEqual(ends.map(([, part]) => part).sort(), names.map(([part]) => part).sort());
    for (const [, part, x, y] of ends) {
      const far = ({ at }) => Math.hypot((x / 100 - 0.5) * ACROSS - at[0], (y / 100 - 0.5) * DOWN - at[1]);
      const nearest = letters.reduce((a, b) => (far(b) < far(a) ? b : a));
      assert.equal(far(nearest) < 0.6 ? nearest.name : 'nothing', MEANT[part], `the number of ${part}`);
    }
  });

  test(`${where} what is there for close by comes wherever one goes nearer, and never in the whole picture`, () => {
    const { fit, near: close } = scene.layout(phone);
    const { steps, view } = scene.story(phone);
    const limits = [...parts(phone)].flatMap(({ from, upto }) => [from, upto]).filter(Boolean);
    const wrong = new Set();
    assert.ok(limits.length && view(steps.at(-1).still).whole === 1, 'at the last step one sees the whole picture');
    for (const [W, H] of phone ? [[290, 418], [360, 418], [670, 418]] : [[659, 329], [1038, 288], [1038, 445], [1278, 578]]) {
      const k = Math.min((H - (H < 360 ? 32 : 0)) / fit.tall, (W - fit.words) / fit.wide); // so many pixels has a unit of the whole picture in a box so wide and so high
      const off = ({ r, wide = 0, words = 0 }, high) => FAR * k * Math.max(r / Math.min(high, W * (phone ? 0.42 : 0.27)), wide / (W - words)); // and so far off the kit puts the reader who goes nearer
      const nearer = [
        ...Object.keys(scene.parts).flatMap((part) => [before.Br, after.Br].map((at) => [`close to ${part}`, off(close(part, at.toArray()), H * (phone ? 0.36 : 0.43))])),
        ...steps.slice(0, -1).map(({ still }, i) => [`at step ${i + 1}`, off(view(still), phone ? H * 0.36 : (H - 60) * 0.46)]),
      ];
      for (const limit of limits) {
        const comes = (far) => (limit.length ? (far - limit[0]) / (limit[1] - limit[0]) : k * FAR >= limit * far); // over 0 it begins to come, at 1 it is there; or it is there at once from so many pixels to a unit
        if (comes(FAR) > 0) wrong.add(`there in the whole picture in ${W} x ${H}`);
        for (const [name, far] of nearer) if (comes(far) < 1) wrong.add(`missing ${name} in ${W} x ${H}`);
      }
    }
    assert.deepEqual([...wrong], []);
  });

  test(`${where} what throws a shade stands clear of the edge of the light, or its shade would run on beyond it in streaks`, () => {
    const [x0, z0, x1, z1] = L.bounds;
    const { left, right, top, foot, dagger: [x, y] } = L.bracket;
    const eye = before.C.clone().set(...reader(L.eye));
    const [a, b, c, d] = block(L);
    const thrown = [
      ...[[left, top], [right, top], [left, foot], [right, foot], [x, y - 0.16], [x + 0.09, y]].map(([p, q]) => ['a bracket or the double dagger', seen(L, p, q, 0.08), 0.03]),
      ...[before, halfway, after].flatMap((m) => ATOMS.map((what) => [`the disc under ${what}`, under(L, eye, m[what], RADIUS[what]), RADIUS[what]])),
      ['the hill', { x: a, z: b }, 0], ['the hill', { x: c, z: d }, 0],
    ];
    for (const [what, at, r] of thrown) {
      const room = Math.min(at.x - x0, at.z - z0, x1 - at.x, z1 - at.z) - r;
      assert.ok(room > 0.35, `${what}: ${room.toFixed(2)}`); // so far from a thing the paper gets darker in the kit
    }
  });

  test(`${where} the charge of the bromine hides nothing of the brackets and of the double dagger, from far or from near`, () => {
    const { right, top, foot, dagger: [x, y] } = L.bracket;
    const lines = [[right, foot, right, top], [right, top, right - 0.24, top], [x, y - 0.16, x, y + 0.2], [x - 0.09, y, x + 0.09, y]];
    const drawn = lines.flatMap(([a, b, c, d]) => Array.from({ length: 21 }, (_, i) => seen(L, a + ((c - a) * i) / 20, b + ((d - b) * i) / 20, 0.08)));
    const sign = charge(L, CHARGES[2]);
    const hides = (eye) => drawn.some((at) => {
      const over = eye.clone().lerp(at, (eye.y - sign.y) / (eye.y - at.y)); // where one looks through the height of the charge on the way there
      return Math.hypot(over.x - sign.x, over.z - sign.z) < 1.18 * BADGE;
    });
    const place = (at) => before.C.clone().set(...at);
    assert.ok(!hides(place(reader(L.eye))), 'from far');
    for (const part of ['halfway', 'broken', 'plane']) { // close to the bond that is made the bromine is out of the box
      const { at, r, rise, turn } = scene.layout(phone).near(part);
      const a = (rise * Math.PI) / 180;
      for (const off of phone ? [0.26, 0.29] : [0.34, 0.4]) assert.ok(!hides(place(at).add(place([Math.sin(turn) * Math.cos(a), Math.sin(a), Math.cos(turn) * Math.cos(a)]).multiplyScalar(FAR * r * off))), `close to ${part}`); // so far off is the reader, for each unit that he sees, in the boxes that are lowest and highest for their width
    }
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

/* ---- What happens, step by step ---- */
for (const phone of [false, true]) {
  const where = phone ? 'on a phone' : 'on a computer';
  const L = plan(phone);
  const told = scene.story(phone);
  const rests = told.steps.map(({ still }) => still);
  // What the story puts where at a moment: [the things of a player], those that are there; and where each atom is by then
  const put = (t) => {
    const all = {};
    told.put({ put: (player, list) => (all[player] = list ?? []) }, t);
    return all;
  };
  const atoms = (t) => Object.fromEntries(ATOMS.map((what, i) => [what, put(t).balls[i].p]));
  const every = Array.from({ length: Math.floor(told.end * 50) }, (_, i) => i / 50).filter((t) => put(t).balls.length); // all moments with the molecule that moves, a fiftieth of a second apart
  const lean = (m, what) => 90 - degrees(from(m, 'C', what), from(m, 'C', 'Br')); // how far one of the three leans to the side of the bromine: over zero, the umbrella has turned over

  test(`${where} the steps are few and short, and each comes to rest before the next begins`, () => {
    told.steps.forEach(({ from: begin, still, says }, i) => {
      assert.ok(begin < still && still <= (told.steps[i + 1]?.from ?? told.end));
      for (const words of [says].flat()) assert.ok(words.length <= 42, `“${words}” is long`);
    });
    assert.ok(told.steps.length <= 7 && told.end < 20 && told.end > rests.at(-1));
  });

  test(`${where} it is one single move: the three turn over together while one bond is made and the other breaks`, () => {
    let last = null;
    for (const t of every) {
      const m = atoms(t);
      const now = { lean: lean(m, 'H'), made: -from(m, 'C', 'O').length(), broken: from(m, 'C', 'Br').length() };
      const apart = THREE.map((what, i) => degrees(from(m, 'C', what), from(m, 'C', THREE[(i + 1) % 3])));
      THREE.forEach((what, i) => {
        near(lean(m, what), now.lean, 0.01, `${what} leans as the hydrogen does, at ${t}`);
        near(apart[i], apart[0], 0.01, `the three are equally far apart, at ${t}`);
      });
      near(degrees(from(m, 'C', 'O'), from(m, 'C', 'Br')), 180, 0.01, `from the one that comes to the one that goes, at ${t}`);
      if (last && t > 2 && t < 13) {
        const moves = Object.keys(now).filter((key) => now[key] - last[key] > 1e-5);
        assert.ok(Object.keys(now).every((key) => now[key] > last[key] - 1e-9), `something goes back at ${t}`);
        if (Math.abs(now.lean - last.lean) > 1e-3) assert.equal(moves.length, 3, `only ${moves} at ${t}`);
      }
      last = now;
    }
    near(lean(atoms(rests[0]), 'H'), -19.5, 0.1, 'before the flip');
    near(lean(atoms(rests[3]), 'H'), 0, 0.01, 'halfway they are flat');
    near(lean(atoms(rests[5]), 'H'), 19.5, 0.1, 'after the flip');
  });

  test(`${where} no atom goes through another one, or into the hill or the page`, () => {
    for (const t of every) {
      const m = atoms(t);
      ATOMS.forEach((a, i) => {
        for (const b of ATOMS.slice(i + 1)) assert.ok(m[a].distanceTo(m[b]) > RADIUS[a] + RADIUS[b], `${a} and ${b} at ${t}`);
        assert.ok(m[a].y > height(L, m[a].x, m[a].z), `${a} is in the hill at ${t}`);
      });
    }
  });

  test(`${where} each bond goes along with its atoms`, () => {
    for (const t of every) {
      const m = atoms(t);
      const { bonds } = put(t);
      const ends = bonds.map((it) => it && [it.p, it.p.clone().add(it.p.clone().set(it.size[0], 0, 0).applyQuaternion(it.q))]);
      [['O', 'Ho'], ['C', 'H'], ['C', 'Me'], ['C', 'Et']].forEach(([a, b], i) => {
        const [from, to] = ends[i];
        assert.ok(from.distanceTo(m[a]) < RADIUS[a] && to.distanceTo(m[b]) < RADIUS[b], `${a}-${b} at ${t}`);
      });
      // the one that is made, and the one that breaks: there is always one of them, and between its two atoms
      const [made, broken] = [4, 7].map((i) => ends.slice(i, i + 3).filter(Boolean));
      assert.ok(made.length || broken.length, `the carbon has lost a bond at ${t}`);
      for (const [pieces, a, b] of [[made, 'O', 'C'], [broken, 'C', 'Br']]) {
        for (const p of pieces.flat()) near(p.distanceTo(m[a]) + p.distanceTo(m[b]), m[a].distanceTo(m[b]), 0.001, `${a}-${b} at ${t}`);
      }
    }
  });

  test(`${where} there is one minus in all wherever it rests, and two electrons go to the carbon and two to the bromine`, () => {
    const signs = rests.map((t) => put(t).charges.map((it, i) => it && it.size > 0.99 && CHARGES[i].filter((_, k) => k !== 1).join(' ')).filter(Boolean));
    assert.deepEqual(signs, [['O −'], ['O −'], ['O −'], ['O δ−', 'Br δ−'], ['Br −'], ['Br −'], []]);
    const middle = (t, i) => {
      const two = put(t).electrons.slice(i, i + 2);
      return two[0] && two[1] && two[0].size > 0.5 ? two[0].p.clone().lerp(two[1].p, 0.5) : null;
    };
    const within = (t, i, a, b) => {
      const [[p, q]] = bond(atoms(t), a, b);
      near(middle(t, i).distanceTo(p.lerp(q, 0.5)), 0, 0.01, `in the middle of ${a}-${b}`);
    };
    assert.ok(middle(rests[0], 0).distanceTo(atoms(rests[0]).O) < 1 && !middle(rests[0], 2)); // the hydroxide has brought two
    within(rests[2], 2, 'C', 'Br');
    within(rests[3], 0, 'O', 'C');
    assert.equal(middle(rests[4], 0), null, 'the new bond is whole');
    for (const t of rests.slice(4, 6)) assert.ok(middle(t, 2).distanceTo(atoms(t).Br) < middle(t, 2).distanceTo(atoms(t).C), 'the bromine has the other two');
    const [first, second] = [0, 1].map((i) => put(rests[2]).arrows.slice(i * 41, i * 41 + 41).map((it) => it?.p));
    assert.ok(first.every(Boolean) && second.every(Boolean), 'both arrows are there before anything moves');
    assert.ok(put(rests[3]).arrows.every((it) => !it));
  });

  test(`${where} it never rests on a bond in pieces, but halfway`, () => {
    const pieces = (t) => [4, 7].map((i) => put(t).bonds.slice(i, i + 3).filter(Boolean).length); // of the one that is made, and of the one that breaks
    assert.deepEqual(rests.map(pieces), [[0, 1], [0, 1], [0, 1], [3, 3], [1, 0], [1, 0], [0, 0]]); // at the end all three moments are there again, and none of what moves
    for (const t of every) {
      const [came, , , left] = put(t).charges.map((it) => it?.size > 0.99);
      if (came) assert.deepEqual(pieces(t), [0, 1], `the hydroxide has its whole minus at ${t}`);
      if (left) assert.deepEqual(pieces(t), [1, 0], `the bromide has its whole minus at ${t}`);
    }
  });

  test(`${where} the line of each name ends on what it means, and who presses it reads about just that`, () => {
    const [before, halfway, after] = moments(L);
    const place = (at) => before.C.clone().set(...at);
    const meets = rests.map((t) => {
      const { at, rise, whole } = told.view(t);
      const a = (rise * Math.PI) / 180;
      const eye = whole ? place(reader(L.eye)) : place(at).add(place([0, Math.sin(a), Math.cos(a)]).multiplyScalar(8));
      return Object.fromEntries(told.names(t).map((name) => [name.part, met(eye, place(name.at), whole ? { before, halfway, after } : { now: atoms(t) })]));
    });
    assert.deepEqual(meets, [{ nucleophile: 'now O', backside: 'now C' }, { pair: 'nothing' }, { leaving: 'now Br' }, { halfway: 'nothing' }, { inversion: 'nothing' }, { leaving: 'now Br' }, { s: 'before C', r: 'after C' }]);
    const [{ at: two }] = told.names(rests[1]);
    assert.ok(put(rests[1]).electrons.some((it) => it?.p.distanceTo(place(two)) < 0.05), 'the pair is where the two electrons are');
    const [{ at: rim }] = told.names(rests[4]);
    const [hoop] = put(rests[4]).hoop;
    near(hoop.p.distanceTo(place(rim)), 0.6 * hoop.size, 0.05, 'it ends on the hoop around the carbon');

    const layout = scene.layout(phone);
    for (const { part, says, at } of rests.flatMap((t) => told.names(t))) {
      const [called, is] = scene.parts[part];
      assert.ok(!says || says === called, `“${says}” opens “${called}”`);
      assert.ok(is && layout.near(part, at), `one cannot go up to “${called}”`);
    }
    const [[s, left], [r, right]] = ['s', 'r'].map((part) => scene.parts[part]);
    assert.ok(/S$/.test(s) && /left/.test(left) && /R$/.test(r) && /right/.test(right) && /left hand \(S\).*right hand \(R\)/.test(told.steps.at(-1).says[0]), 'S is the left hand, and R the right one');
  });

  test(`${where} it begins with the S one and ends with the R one, where the picture has them`, () => {
    const [before, , after] = moments(L);
    for (const [t, m, fourth, is] of [[0, before, 'Br', 'S'], [every.at(-1), after, 'O', 'R']]) {
      const now = atoms(t);
      assert.equal(hand(Object.fromEntries([...THREE, fourth].map((what) => [what, from(now, 'C', what)]))), is);
      for (const what of ATOMS) near(now[what].distanceTo(m[what]), 0, 0.001, `${what} at ${t}`);
    }
    const quiet = put(); // nothing is told: what moves is away, and all three moments are there
    for (const player of ['balls', 'lines', 'letters', 'shadows', 'bonds', 'electrons', 'way', 'hoop', 'charges', 'arrows']) assert.equal(quiet[player].filter(Boolean).length, 0, player);
    for (const player of ['before', 'halfway', 'after', 'bracket', 'word']) assert.ok(quiet[player].length && quiet[player].every((it) => it && (it.p?.length() ?? 0) < 1e-9 && [it.size ?? 1].flat().every((n) => n === 1) && !it.lit), player);
  });
}
