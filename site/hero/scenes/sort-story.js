// "Run it": merge sort runs in its own picture, step by step: where everything that moves is at each moment, and where one looks from. Times are in seconds.
// A number that goes on is the pile of its next row: it sets out from the place it had before, which stays behind it, pale, and its strip of paper rolls out under it. So nothing is there that does not belong to the picture, and at the end all of it is as it was cut.
import { V, clamp, hyp, lift, mix, smooth } from '../sheets.js';
import { CARD, COMPARED, LAST, LINES, LIST, MANY, MARKS, ORDER, ROWS, SECTIONS, SHEET, across, frames, merges, plan, stack, strip, track, ways } from '../plans/sort.js';

// When each step begins, what is said (of several, another one each time; where a phone needs two lines, \u00a0 keeps words on one of them), and the moment that shows it best, where it waits.
const [{ n: FIRST, against: OTHER }] = ROWS[LAST].merges[0], STEPS = [
  [0, 'Eight numbers, in any order', 1.3], [1.5, 'One number alone is always in order', 3.8], [3.9, 'Merge two at a time, the smaller first', 5.2], [6.1, 'In round two, compare only the two in front', 7.55],
  [9.1, `${OTHER} or ${FIRST}? ${FIRST}\u00a0goes\u00a0first, as it is smaller`, 10.36], [11.3, 'And so on, until no number is left', 12.9], [15, [`In order, after ${COMPARED} comparisons`, 'Twice as many take only one round more', 'Python and Chrome sort by merging, too', `Comparing every pair would take ${MANY * (MANY - 1) / 2}`], 16.05],
], END = 17.6;
// From each row to the next: when the merging begins, and when the numbers set out, in the order in which they are taken (out of the list the outer ones first).
const ROUNDS = [{ out: LIST.map((_, i) => 2.4 + Math.min(i, MANY - 1 - i) * .13) }, { from: 4, out: [4.55, 5.25] }, { from: 6.2, out: [6.7, 7.6, 8.15, 8.5] }, { from: 9.2, out: [10.1, 11.3, 11.95, 12.5, 13, 13.45, 13.85, 14.15] }];
// When the rows empty, from the front to the back, when the list is cut, in the middle, in quarters and all through, when the marker runs over the sorted list and when the colours come back, from the back to the front; and how much later each one follows.
const EMPTY = [.1, .15], CUTS = [1.6, .28], DONE = [15.2, .09], BACK = [15.2, .12], STAYS = .9, HOME = 15.6, PALE = .62;   // `STAYS`: how long the marker stays there, so that all of the list is yellow for a moment; `HOME`: when the reader goes back; `PALE`: how pale a place is that its number has left
const READ = [3.92, .45, 1.5];         // the corner of the card with the code in the last merge, and how much larger it is there, so that one can read which line is at work
const soft = (t, a, b) => smooth(a, b, t), stroke = (t, a, b, quick = .16) => [soft(t, b, b + quick), soft(t, a, a + quick)], HERE = {};   // `stroke`: from where to where, of 1, the marker goes that is drawn at `a` and wiped off at `b`; `HERE`: a thing where it was cut
// A thing that was cut to stand one way, so that it stands another way: { at, wide } each.
const moved = ({ at: [x, y, z], wide: was }, { at, wide }) => { const s = wide / was; return { p: V(at[0] - x * s, at[1] - y, at[2] - z * s), size: [s, 1, s] }; };

// A line of points [x, z] to go along: how long it is, and for `u` from 0 to 1 the place, and between which two points that is.
function along(line) {
  const run = [0]; line.forEach(([x, z], i) => { if (i) run.push(run[i - 1] + hyp(x - line[i - 1][0], z - line[i - 1][1])); });
  return { far: run.at(-1), go: (u) => { const d = clamp(u) * run.at(-1); let i = 0; while (i < line.length - 2 && run[i + 1] < d) i++; const v = (d - run[i]) / (run[i + 1] - run[i]); return { at: line[i].map((c, k) => mix(c, line[i + 1][k], v)), i: i + v }; } };
}

export function story(phone) {
  const L = plan(phone), { rows } = L, { small, to } = lift(L.eye), plates = merges(L), empties = (r) => EMPTY[0] + (LAST - r) * EMPTY[1];   // when row `r` begins to empty

  /* The way of each number to the next row. `out`, `in`: when it sets out and when it is there; `front`: since when it is one of the two in front; `over`: how high it is lifted; `go`: where it is on the page. */
  const trips = ROUNDS.map(({ from, out }, r) => ways(r).map((w) => {
    const many = ROWS[r + 1].parts[0].length, q = r ? w.k % many : w.i, takes = r ? ROWS[r + 1].merges[Math.floor(w.k / many)] : [], before = takes.slice(0, q).findLastIndex(({ left }) => left === takes[q].left);
    const { far, go } = along([[across(L, r, w.i), rows[r][0]], ...track(L, r, w), [across(L, r + 1, w.k), rows[r + 1][0]]]);
    return { ...w, r, out: out[q], in: out[q] + .5 + far * .07, front: before < 0 ? from : out[before] + .12, over: ORDER.at(-1) * SHEET + .04, go, strip: strip(L, r, w), was: stack(L, r, w.i), will: stack(L, r + 1, w.k) };
  }));
  // How a number stands while it is on its way: the middle of its foot, how wide it is, and how high.
  const forth = ({ out, in: end }, t) => soft((t - out) / (end - out), .05, .9);
  function stands({ r, out, in: end, over, go, was, will }, t) {
    if (t <= out) return was; if (t >= end) return will; const u = (t - out) / (end - out), v = forth({ out, in: end }, t), { at: [x, z] } = go(v), foot = mix(was.at[1], will.at[1], v), high = foot + was.high, [X, , Z] = to(x, z, high);
    return { at: [X, foot + over * soft(u, 0, .3) * (1 - soft(u, .7, 1)), Z], wide: mix(rows[r][1], rows[r + 1][1], v) * small(high), high: was.high };
  }

  /* Where everything is at `t`: the number at a place of a row … */
  function number(r, k, t) {
    const next = trips[r]?.find(({ i }) => i === k), trip = trips[r - 1]?.find((w) => w.k === k), back = BACK[0] + r * BACK[1]; if (!trip || t >= trip.in) return { pale: next ? PALE * soft(t, next.out, next.out + .3) * (1 - soft(t, back, back + .5)) : 0 };
    if (t >= trip.out) return moved(trip.will, stands(trip, t)); const sunk = soft(t, empties(r), empties(r) + .45) * (trip.will.high + .02); return sunk <= trip.will.high ? moved(trip.will, stack(L, r, k, sunk)) : null;
  }
  // … a strip of paper, as far as it is rolled out: what lies beyond its end is folded up there …
  function paper({ r, out, in: end, go, strip: line }, t) {
    const from = empties(r + 1), all = SECTIONS - 1, upto = t < out ? all * (1 - soft(t, from, from + .45)) : t < end ? go(forth({ out, in: end }, t)).i - 1 : all; if (upto >= all || upto <= 0) return Array(SECTIONS).fill(upto > 0 ? HERE : null);
    const q = Math.ceil(upto), tip = line[q - 1].map((c, k) => mix(c, line[q][k], upto - q + 1)); return line.map((at, i) => (i < q ? HERE : i > q ? { p: V(...tip), size: 0 } : { p: V(...tip.map((c, k) => c - at[k])) }));
  }
  // … and the round plates: they lie on the rims of the trays until something is asked there. `asked`: they swell a little with each comparison.
  const asked = ({ out }, t) => out.slice(0, -1).reduce((s, o) => s + soft(t, o - .3, o - .05) * (1 - soft(t, o, o + .25)), 0), plate = ([r, x, z, R, h], t) => { const down = empties(r + 1), up = ROUNDS[r].from, high = mix(h, rows[r][5] + .4 * R, soft(t, down, down + .45) * (1 - soft(t, up - .45, up))); return { at: to(x, z, high), wide: R * small(high) * (1 + .1 * asked(ROUNDS[r], t)) }; };

  // The card with the code is down in the page until the last merge. There it comes up larger (`READ`), and when all is in order it goes back with the reader. `home`: how far it is at its own place, from 0 to 1.
  const card = (t) => { const { from } = ROUNDS[LAST - 1], down = soft(t, .1, .5) * (1 - soft(t, from - .5, from)), home = t < from - .5 ? 1 : soft(t, HOME, END - .1), [x, z, wide] = [...L.card, 1].map((v, i) => mix(READ[i], v, home)), [X, y, Z] = to(x, z, CARD.high); return down < 1 ? { at: [X, y - down * (CARD.high + .03), Z], wide } : null; };

  /* What the marker marks. `lay`: a stroke from `a` to `b`, of 1, across a place: its middle, how wide and how deep it is. */
  const lay = ([a, b], [x, y, z], wide, deep) => (b > a ? { p: V(x + wide * ((a + b) / 2 - .5), y, z), size: [wide * (b - a), 1, deep] } : null), face = (s, { at: [x, y, z], wide, high }) => lay(s, [x, y + high + .0035 * wide, z], wide, wide);   // on the face of a number the marker lies under the digits
  // In the last merge, the lines of the card that are at work, from when to when: the question, and then what is done.
  const works = ROWS[LAST].merges[0].flatMap(({ left, against }, q) => { const { from, out } = ROUNDS[LAST - 1], o = out[q], next = out[q + 1] - o; return against ? [[0, q ? o - Math.min(.8, (o - out[q - 1]) * .5) : from, o - .1], [left ? 1 : 3, o, o + Math.min(.6, next * .5 - .1)]] : []; });
  function marks(t) {
    const list = Array(MARKS.line + LINES.length).fill(null), mark = (i, thing) => { if (thing) list[i] = thing; };
    for (const trip of trips.slice(1).flat()) if (t >= trip.front) mark(MARKS.stroke + ORDER.indexOf(trip.n), face(stroke(t, trip.front, trip.in + .05), stands(trip, t)));   // the two in front of each merge, and the one that goes, until it is there
    ORDER.forEach((_, k) => { const a = DONE[0] + k * DONE[1]; mark(MARKS.stroke + k, face(stroke(t, a, a + STAYS), stack(L, LAST, k))); });
    const [[, z0, , z1]] = frames(L, 0), deep = z1 - z0 + .26, high = rows[0][5] + ORDER.at(-1) * SHEET; for (let i = 0; i < MANY - 1; i++) { const level = i === 3 ? 0 : i % 4 === 1 ? 1 : 2, [a, b] = stroke(t, CUTS[0] + level * CUTS[1], trips[0][i].out - .1, .2), [x, , z] = to(across(L, 0, i) + rows[0][2] / 2, (z0 + z1) / 2, high); if (b > a) mark(MARKS.cut + i, { p: V(x, high, z + deep * ((a + b) / 2 - .5)), size: [.055, 1, deep * (b - a)] }); }
    const code = L.card && card(t); if (code) for (const [i, a, b] of works) { const { at: [x, y, z], wide: s } = code, line = LINES[i], inset = line.search(/\S/), many = line.trim().length + 1, one = CARD.size * .6 * s; mark(MARKS.line + i, lay(stroke(t, a, b, .1), [x + CARD.inset * s + (inset + many / 2 - .5) * one, y + .0015, z + (CARD.first + i * CARD.row - CARD.size * .36) * s], many * one, CARD.row * .92 * s)); }
    plates.forEach((one, i) => { const { from, out } = ROUNDS[one[0]], [a, b] = stroke(t, from, out.at(-2) + .15, .2), { at: [x, y, z], wide } = plate(one, t), r = wide * (1 + .24 * (b - a)); if (b > a) mark(MARKS.rim + i, { p: V(x, y - .06, z), size: [r, 1, r] }); });
    return list;
  }

  return {
    end: END, steps: STEPS.map(([from, says, still]) => ({ from, says, still })),
    // Everything that moves, put where it is at `t`; without a time, as it was cut.
    put(light, t) {
      const told = t !== undefined; light.put('numbers', ROWS.flatMap((_, r) => ORDER.map((_, k) => (told ? number(r, k, t) : HERE)))); trips.forEach((all, r) => light.put(`way ${r}`, all.flatMap((trip) => (told ? paper(trip, t) : Array(SECTIONS).fill(HERE)))));
      light.put('plates', plates.map((one) => { if (!told) return HERE; const [, x, z, R, h] = one, { at, wide } = plate(one, t), s = wide / (R * small(h)); return { p: V(...to(x, z, h).map((c, k) => at[k] - c * s)), size: s }; }));
      if (L.card) { const code = told && card(t); light.put('card', [told ? code && moved({ at: to(...L.card, CARD.high), wide: 1 }, code) : HERE]); } light.put('called', [told ? null : HERE]); light.put('marks', told ? marks(t) : null);
    },
    // Where one looks at `t`: down the page with the numbers, up to the last merge and the code, a little back so that all of it is in sight once it is in order, and back.
    view(t) {
      const all = phone ? [[0, 0, -.2, 3.46]] : [[3.8, 0, -1.05, 2.2], [5, 0, -.55, 2], [6.1, 0, -.55, 2], [7.2, 0, .3, 2.2], [8.3, 0, .3, 2.2], [9.3, 1.5, .5, 2.35], [14.9, 1.5, .5, 2.35], [15.9, 1.4, .35, 2.95]], q = all.findLastIndex(([at]) => t >= at), [a, ...from] = all[Math.max(0, q)], [b, ...next] = all[q + 1] ?? all.at(-1), [x, z, r] = from.map((v, k) => mix(v, next[k], b > a ? soft(t, a, b) : 1));
      return { at: [x, .1, z], r, rise: L.eye.rise, turn: 0, whole: soft(t, HOME, END - .1) };
    },
  };
}
