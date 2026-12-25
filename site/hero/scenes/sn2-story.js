// What happens in the reaction, step by step: where everything that moves is at each moment, and where one looks from. Times are in seconds.
// One molecule goes over the hill, from where it stands before to where it stands afterwards. How far the reaction has gone says where each of its atoms is: it is one single move, and what comes, what goes and the three that turn over all go at the same time.
import { T, V, between, clamp, mix, reader, smooth } from '../sheets.js';
import { ATOMS, CHARGES, HALFWAY, POINTS, RADIUS, arrows, aside, beside, bond, charge, course, discs, flank, hooped, moments, plan, reaction, rim, seen, two, under, ways } from '../plans/sn2.js';

// When each step begins, what is said (of several, another one each time), and the moment that shows it best, where it waits.
const STEPS = [
  [0, 'Hydroxide comes in from behind', 2.1], [2.4, 'Its two electrons go to the carbon', 3.9], [4.2, 'At the same time, two go to the bromine', 5.6], [5.9, 'Halfway, both bonds are half there', 8.6],
  [8.9, 'The three that stay flip, like an umbrella', 10.8], [11.1, 'Bromide leaves with both electrons', 12.9], [13.2, ['From a left hand (S) to a right hand (R)', 'All of it is one move, with no stop', 'This flip is called a Walden inversion'], 15.1],
], END = 15.4;
const soft = (t, a, b) => smooth(a, b, t), HERE = {};
const HOME = 14.8, RUN = 95, NEAR = 8;   // `HOME`: from then on one sees what one sees when nothing is told; from how much farther the hydroxide comes, in picometres, and there it still is above the paper; and how far off the reader stands from what he looks at
// How far the reaction has gone at `t`, from 0 to 1: half of it on the way up the hill; then, on the way down, nearly all of the rest; and the last of it when the bromide leaves. And how far over the hill the carbon is
const gone = (t) => .5 * soft(t, 6.1, 8.4) + .37 * soft(t, 8.9, 10.6) + .13 * soft(t, 11.1, 12), over = (t) => .5 * soft(t, 6.1, 8.4) + .5 * soft(t, 8.9, 10.6);
// How much one sees of a bond of which `share` is there: of less than LEAST nothing, for a few crumbs look like something else; from MOST on all of it, in one piece; and halfway as much as in the picture. So the old one is gone when the bromide has its whole minus.
const LEAST = .22, MOST = .85, drawn = (share) => clamp(share < HALFWAY ? (share - LEAST) / (HALFWAY - LEAST) * HALFWAY : mix(HALFWAY, 1, (share - HALFWAY) / (MOST - HALFWAY)));

// The turn of a thing whose x shall go one way, and its z another, square to that
const turned = (a, b) => { const [x, z] = [a, b].map((v) => v.clone().normalize()); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z)); };
// A thing that shrinks or grows around a place of its own, all of it or only one way
const around = (at, size, more) => { const by = [size].flat(); return by.at(-1) ? { p: V(...at.toArray().map((v, i) => v * (1 - (by[i] ?? by[0])))), size, ...more } : null; };

export function story(phone) {
  const L = plan(phone), [before, halfway, after] = moments(L), { way } = ways(L), far = V(...reader(L.eye)), bows = arrows(L), long = bows.map((l) => l.slice(1).reduce((s, p, i) => s + p.distanceTo(l[i]), 0)), word = V(L.energy.at[0], .72, L.energy.at[1]), [OFF, ASIDE] = phone ? [40, 0] : [70, .35];   // `OFF`: by how much farther the bromide goes, in picometres; `ASIDE`: how far the right bracket goes aside up close, where it would be behind the charge; on a phone there is less room
  const ground = [before, halfway, after].map(({ C }) => under(L, far, C, 0));   // where one sees each of the three moments on the ground: there it comes out of it, and goes into it
  const at = (t) => reaction(L, gone(t), over(t), { from: RUN * soft(t, 0, .7) * (1 - soft(t, .7, 1.9)), to: OFF * soft(t, 11.3, 12.8) * (1 - soft(t, 13.2, HOME)) });

  // One goes along with the carbon. What is there afterwards one sees from higher up
  function look(t) {
    const { C } = at(t), [x, y, z, r, rise] = (phone ? [[-.25, .19, .55], [-.1, -.1, -.1], [.3, -.4, .05], [2.15, 2.42, 2.15], [62, 62, 69]] : [[-.5, .2, .45], [-.2, -.1, -.1], [.4, .47, .3], [1.36, 1.36, 1.36], [56, 56, 66]]).map((all) => course(all, over(t))); return { at: [C.x + x, C.y + y, C.z + z], r, rise, turn: 0 };
  }
  // Where his eye is: from far at first and at last, and in between so near
  const eye = (t) => { const { at, rise } = look(t), a = rise * Math.PI / 180; return far.clone().lerp(V(0, Math.sin(a), Math.cos(a)).multiplyScalar(NEAR).add(V(...at)), soft(t, 0, 1) * (1 - soft(t, 13.2, 14.7))); };

  // A bond of which `share` is there, in things: at first and at last its three pieces are thin, too
  const pieces = (eye, m, a, b, share) => (share > .02 ? bond(m, a, b, share) : []).map(([p, q]) => { const along = q.clone().sub(p), thick = clamp(share * 2.5); return { p, q: turned(along, flank(eye, p, q)), size: [along.length(), thick, thick] }; }), three = (list) => Object.assign([null, null, null], list);
  // An arrow, drawn from `a` to `b` of its way: the points before and beyond that are where it begins and ends, and there is its head, which comes first. `off`: how far the carbon has gone since
  function arrow(i, a, b, off) {
    if (b <= a) return Array(POINTS + 1).fill(null); const line = bows[i], head = .21 / long[i], end = Math.max(a, b - head), on = (u) => { const q = clamp(u) * (POINTS - 1), k = Math.min(POINTS - 2, Math.floor(q)); return line[k].clone().lerp(line[k + 1], q - k); };
    const tip = on(end), to = on(end + .02).sub(on(end - .02)); return [...line.map((p, k) => (end - a > .06 ? { p: on(clamp(k / (POINTS - 1), a, end)).sub(p).add(off) } : null)), { p: tip.add(off), q: turned(to, V(-to.z, 0, to.x)), size: clamp((b - a) / head) }];
  }
  // All of the molecule at `t`: the things of each player
  function molecule(t) {
    const u = gone(t), m = at(t), e = eye(t), made = drawn(course([0, HALFWAY, 1], u)), broken = drawn(course([1, HALFWAY, 0], u)), middle = (a, b) => { const [[p, q]] = bond(m, a, b); return p.lerp(q, .5); };
    // the two that the hydroxide brings: beside it, then in the new bond, where they are gone when it is whole; and the two of the old bond, which stay with the bromine
    const brought = m.O.clone().addScaledVector(way, RADIUS.O + .4), took = m.Br.clone().addScaledVector(way, -RADIUS.Br - .22), pairs = [[brought.clone().lerp(middle('O', 'C'), soft(u, 0, .4)), 1 - soft(u, .6, .81)], [middle('C', 'Br').lerp(took, soft(u, .3, 1)), soft(t, 4.3, 4.6)]];
    const half = soft(u, .25, .32) * (1 - soft(u, .68, .75)), signs = [1 - soft(u, .18, .25), half, half, soft(u, .75, .82)], hoop = hooped(L, u), off = m.C.clone().sub(before.C), gives = soft(t, 5.9, 6.3), dashed = 1 - soft(t, 2.4, 2.7), round = Math.max(1 - soft(t, 0, .5), soft(t, 5.9, 6.6)) * hoop.size;
    return {
      balls: ATOMS.map((what) => ({ p: m[what] })), lines: ATOMS.map((what) => { const [a, b] = rim(e, what, m[what]); return { p: m[what], q: turned(a, b), size: [a.length(), 1, b.length()] }; }),
      letters: [...(u < .5 ? [] : ATOMS.map(() => null)), ...ATOMS.map((what) => ({ p: aside(e, m[what], discs(what).at(-1)).add(m[what]) }))], shadows: ATOMS.map((what) => ({ p: under(L, e, m[what], RADIUS[what]) })),
      bonds: [...[['O', 'Ho'], ['C', 'H'], ['C', 'Me'], ['C', 'Et']].flatMap(([a, b]) => pieces(e, m, a, b, 1)), ...three(pieces(e, m, 'O', 'C', made)), ...three(pieces(e, m, 'C', 'Br', broken))],
      electrons: pairs.flatMap(([p, size]) => two(L, p, 0).map((p) => (size ? { p, size } : null))), way: dashed ? [between(brought, m.C.clone().addScaledVector(way, -RADIUS.C - .04), dashed)] : null, hoop: round ? [{ p: hoop.p.add(m.C), size: round, lit: soft(t, 8.9, 9.4) * (1 - soft(t, 11.1, 11.5)) }] : null,
      charges: CHARGES.map((one, i) => (signs[i] ? { p: charge(L, one, m), size: signs[i] } : null)), arrows: [...arrow(0, gives, soft(t, 2.6, 3.6), off), ...arrow(1, gives, soft(t, 4.6, 5.4), off)],
    };
  }
  // One word of the course for each step: from when to when it is there, the place its line goes to, and where it stands, on a computer and on a phone; and at the end which hand it is, before and after
  const words = (t) => {
    const m = at(t), by = (what, right, up) => beside(L, m[what], right, up); return [
      ['nucleophile', 1.3, 2.4, phone ? by('O', -.08, .32) : by('O', -.3, .02), [[-2.3, .05], [-2, -1.1]]], ['backside', 1.3, 2.4, by('C', -.36, 0), [[-.3, .18], [-.6, .3]], { lit: false }],
      ['pair', 2.4, 4.2, two(L, m.O.clone().addScaledVector(way, RADIUS.O + .4), 0)[1], [[-1, -1.25], [-1, -1.14]]], ['leaving', 4.2, 5.9, by('Br', .36, .28), [[2.9, -1], [1, -1.36]]],
      ['halfway', 8.1, 8.9, seen(L, L.bracket.right + ASIDE, phone ? L.bracket.top : -1.62, .08), [[2.75, -.7], [.86, -1.8]]], ['inversion', 9.9, 11.1, hooped(L, gone(t)).p.add(m.C).addScaledVector(ways(L).up, .55), [[-.57, -1.32], [.55, -1.4]]],
      ['leaving', 11.1, 13.5, phone ? by('Br', -.05, .42) : by('Br', .27, -.34), [[3.2, .8], [2.4, -1.34]]], ['s', 14.7, END, beside(L, before.C, -.15, .22), [[-3.9, -.9], [-2.35, -1.1]]], ['r', 14.7, END, beside(L, after.C, -.24, -.14), [[2.05, 2.11], [-.45, 3.17]]],
    ].filter(([, a, b]) => t >= a && t < b).map(([part, , , at, to, more]) => ({ part, at: at.toArray(), to: to[+phone], lit: true, ...more }));
  };
  const NONE = Object.fromEntries(['balls', 'lines', 'letters', 'shadows', 'bonds', 'electrons', 'way', 'hoop', 'charges', 'arrows'].map((name) => [name, null]));

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it is when nothing is told: then the three moments are there, and none of what moves. On a computer the word on the hill makes room for the last name, and comes back when that goes.
    put(light, t = END) {
      const home = soft(t, 13.7, 14.7), away = 1 - soft(t, 0, .5), { left, right, top, foot } = L.bracket; for (const [name, list] of Object.entries(t < HOME ? molecule(t) : NONE)) light.put(name, list);
      light.put('before', [around(ground[0], home)]); light.put('halfway', [around(ground[1], Math.max(away, home))]); light.put('after', t < HOME ? Array(2).fill(around(ground[2], away)) : [HERE, HERE]);
      const lit = soft(t, 7.3, 8.3) * (1 - soft(t, 8.9, 9.5)); light.put('bracket', [left, right].map((x, i) => { const it = around(seen(L, x, (top + foot) / 2, .08), [1, 1, Math.max(away, lit, home)], { lit }); if (i && lit) it.p.x += ASIDE; return it; })); light.put('word', [around(word, Math.max(away, phone ? home : soft(t, 8.9, 9.5) * (1 - soft(t, 13.2, 13.9)), soft(t, STEPS.at(-1)[2], END)))]);
    },
    // At the end one is back at the whole picture, on a phone a little farther off, so that what is said lies over nothing. On a computer one stands so far off in a narrow box that the brackets have room beside the way back, and the names beside the brackets.
    view: (t) => ({ ...look(t), whole: soft(t, 13.2, 14.7), ...(phone ? { farther: 1.13 } : { wide: 5.8, words: 240 }) }),
    names: words,
  };
}
