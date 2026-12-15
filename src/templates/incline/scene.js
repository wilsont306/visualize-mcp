// A block on a slope as a textbook draws it: the wedge and the floor, the slope's angle θ, the length the block can
// slide, where it starts and where it stops, and its free-body diagram: the weight mg with its parts along and
// across the slope, the normal force N and friction f, plus its velocity v and acceleration a. Lifted, the wedge
// stands up as a solid ramp and the printed diagram stays on the page behind it. Level ground is a low platform,
// so the ends the block can slide off show.
import { formatNumber as fmt } from '../../core/format.js';
import { rad } from '../../core/quantities.js';
import { inclineBasics } from './physics.js';

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['N', 'normal force: the slope pushing back on the block, square to the slope', 'N'],
    ['m', 'mass of the block', 'kg'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['θ', 'slope angle', '°'],
    ['a', 'acceleration along the slope, + up it', 'm/s²'],
    ['μ_k', 'kinetic friction coefficient: how hard the surfaces rub while sliding', ''],
    ['μ_s', 'static friction coefficient: how hard the surfaces grip at rest', ''],
  ],
  example(p, s) {
    return [
      `A ${fmt(p.mass)} kg block is pushed up a ${fmt(p.slopeAngle)}° slope at ${fmt(p.startVelocity)} m/s, with μ_s = ${fmt(p.staticFriction)} and μ_k = ${fmt(p.kineticFriction)}, where g = ${fmt(p.gravity)} m/s². Does it come back down?`,
      `N = m·g·cos θ = ${fmt(s.normalForce)} N, so friction while it slides is μ_k·N = ${fmt(inclineBasics(p).sliding)} N.`,
      `Sliding up, gravity and friction both pull it back: a = −g·sin θ − μ_k·N/m = ${fmt(s.accelerationUp)} m/s², so it stops after ${fmt(s.stopTime)} s.`,
      `At rest, tan θ = ${fmt(Math.tan(rad(p.slopeAngle)))} is more than μ_s = ${fmt(p.staticFriction)}, so static friction cannot hold it: it slides back down and leaves the bottom after ${fmt(s.endTime)} s.`,
    ];
  },
  mistakes: [
    "Taking the slope's push as m·g: on a slope it is only m·g·cos θ.",
    'Using μ_s while it slides, or μ_k while it sits still: static friction is for at rest, kinetic friction for sliding.',
  ],
};

// A function name set off by thin spaces, as print sets it: MathML Core adds none, so "mg sin θ" would read "mgsinθ".
const fn = (name) => `<mspace width="0.17em"/><mi>${name}</mi><mo>⁡</mo><mspace width="0.17em"/>`;

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>N</mi><mo>=</mo><mi>m</mi><mi>g</mi>${fn('cos')}<mi>θ</mi></mtd></mtr>
<mtr><mtd><mi>m</mi><mi>a</mi><mo>=</mo><mo>−</mo><mi>m</mi><mi>g</mi>${fn('sin')}<mi>θ</mi><mo>∓</mo><msub><mi>μ</mi><mi>k</mi></msub><mi>N</mi><mspace width="0.6em"/><mtext>(friction against the motion)</mtext></mtd></mtr>
<mtr><mtd><mtext>at rest it stays if</mtext><mspace width="0.3em"/><mi>tan</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mo>≤</mo><msub><mi>μ</mi><mi>s</mi></msub></mtd></mtr>
</mtable></math>`;

// Which arrows the run draws at some moment, so the description names only what is on screen: v while it slides;
// a unless it is zero but for rounding (μk = tan θ); friction and the weight's parts unless they stay under 4% of
// the largest force, where the shared force scale makes them shorter than the kit's shortest arrow.
function drawn(p, s) {
  const b = inclineBasics(p);
  const slides = s.accelerationUp !== null || s.accelerationDown !== null;
  const friction = Math.max(slides ? b.sliding : 0, s.endTime === null ? b.pull : 0); // ending at rest, f = mg sin θ holds it
  const shows = (force) => force >= 0.04 * Math.max(b.weight, friction);
  return {
    parts: shows(b.pull),
    f: shows(friction),
    v: slides,
    a: [s.accelerationUp, s.accelerationDown].some((a) => a !== null && Math.abs(a) >= 1e-9 * p.gravity),
  };
}

const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

// Where it starts and how it ends, in words; on level ground the ends are left and right, not bottom and top.
function startText(p, level) {
  const [low, high, up, down] = level ? ['left end', 'right end', 'to the right', 'to the left'] : ['bottom', 'top', 'up the slope', 'down the slope'];
  if (p.startVelocity > 0) return `It starts at the ${low}, pushed ${up} at ${fmt(p.startVelocity)} m/s.`;
  if (p.startVelocity < 0) return `It starts at the ${high}, pushed ${down} at ${fmt(-p.startVelocity)} m/s.`;
  return `It starts at rest at the ${high}.`;
}

function endText(s, level) {
  if (s.endTime !== null && s.accelerationUp !== null && s.accelerationDown === null) {
    return `It slides off the ${level ? 'right end' : 'top'} at ${fmt(s.endSpeed)} m/s after ${fmt(s.endTime)} s.`;
  }
  if (s.endTime !== null && s.stopTime !== null) {
    return `It stops after ${fmt(s.stopTime)} s, slides back and reaches the bottom at ${fmt(s.endSpeed)} m/s after ${fmt(s.endTime)} s.`;
  }
  if (s.endTime !== null) return `It ${level ? 'slides off the left end' : 'reaches the bottom'} at ${fmt(s.endSpeed)} m/s after ${fmt(s.endTime)} s.`;
  if (s.stopTime > 0) return `It stops after ${fmt(s.stopTime)} s and ${level ? 'stays there' : 'static friction holds it there'}.`;
  return level ? 'It stays put.' : 'Static friction holds it there.';
}

export function describe(p, s) {
  const level = p.slopeAngle === 0;
  const show = drawn(p, s);
  const ground = level ? 'a level platform' : `a ${fmt(p.slopeAngle)}° slope`;
  const arrows = [
    show.parts ? "its weight mg with the weight's parts along and across the slope (mg sin θ, mg cos θ)" : 'its weight mg',
    'the normal force N',
    show.f && 'friction f',
    show.v && 'its velocity v',
    show.a && 'its acceleration a',
  ].filter(Boolean);
  return `Side view of a ${fmt(p.mass)} kg block on ${ground} ${fmt(p.slopeLength)} m long, with static friction μs = ${fmt(p.staticFriction)} and kinetic friction μk = ${fmt(p.kineticFriction)}. ${startText(p, level)} ${endText(s, level)} Arrows show ${list(arrows)}. A dimension marks the ${fmt(p.slopeLength)} m the block can slide; the ${level ? 'platform' : 'slope'} is drawn one block longer, so the block always sits fully on it.`;
}

// Margin notes, one idea each, worked from the results: what slows or speeds it, what static friction decides, and
// how the run ends.
export function notes(p, s, { track }) {
  const b = inclineBasics(p);
  const level = p.slopeAngle === 0;
  const rubs = b.sliding > 0; // μk > 0: kinetic friction does work
  const holds = `static friction needs only ${fmt(s.pull)} N of its ${fmt(s.staticLimit)} N limit`;
  const coasts = 'With no friction on a level floor, nothing changes its speed.';
  const out = [];
  if (s.accelerationUp === null && s.accelerationDown === null) {
    return [
      level ? 'On level ground nothing pulls it along: it stays put, with no friction.' : `It stays put: ${holds}.`,
      `It would slip on a slope steeper than ${fmt(b.repose)}°, where tan θ = μs = ${fmt(p.staticFriction)}.`,
    ];
  }
  if (s.accelerationUp !== null) {
    const slows = `${fmt(-s.accelerationUp)} m/s²`;
    if (level) out.push(rubs ? `Only friction (${fmt(b.sliding)} N) acts along the floor: it slows at ${slows}.` : coasts);
    else out.push(rubs ? `Going up, friction (${fmt(b.sliding)} N) and the ${fmt(s.pull)} N pull both slow it, at ${slows}.` : `Going up, only the ${fmt(s.pull)} N pull down the slope slows it, at ${slows}.`);
    if (s.accelerationDown !== null) {
      out.push(`At the stop the pull beats static friction's ${fmt(s.staticLimit)} N limit, so it slides back down.`);
      out.push(rubs ? `Friction now points up the slope: it speeds up at only ${fmt(-s.accelerationDown)} m/s², returning at ${fmt(s.endSpeed)} m/s.` : `With no friction it speeds up at the same ${fmt(-s.accelerationDown)} m/s² and returns at ${fmt(s.endSpeed)} m/s.`);
      return out;
    }
    if (s.endTime !== null) out.push(`It leaves the ${level ? 'right end' : 'top'} after ${fmt(s.endTime)} s, still moving at ${fmt(s.endSpeed)} m/s.`);
  } else {
    const a = s.accelerationDown;
    if (p.startVelocity === 0) out.push(`The ${fmt(s.pull)} N pull beats static friction's ${fmt(s.staticLimit)} N limit, so it slips.`);
    if (Math.abs(a) < 1e-9 * p.gravity) out.push(level ? coasts : `Friction (${fmt(b.sliding)} N) exactly balances the pull down the slope: it slides at a steady ${fmt(-p.startVelocity)} m/s.`);
    else if (a < 0) out.push(rubs ? `Friction (${fmt(b.sliding)} N) cancels part of the pull: it speeds up at ${fmt(-a)} m/s², not g·sin θ = ${fmt(b.freeAcc)} m/s².` : `With no friction it speeds up at the full ${fmt(-a)} m/s², g·sin θ.`);
    else out.push(level ? `Only friction (${fmt(b.sliding)} N) acts along the floor: it slows at ${fmt(a)} m/s².` : `Friction (${fmt(b.sliding)} N) beats the ${fmt(s.pull)} N pull down the slope, so it slows at ${fmt(a)} m/s².`);
    if (s.endTime !== null) {
      const start = track.at(0).total;
      const loss = rubs ? `${fmt(s.heat)} J of its ${fmt(start)} J became heat` : `none of its ${fmt(start)} J became heat`;
      out.push(`It ${level ? 'leaves the left end' : 'reaches the bottom'} after ${fmt(s.endTime)} s at ${fmt(s.endSpeed)} m/s; ${loss}.`);
    }
  }
  if (s.endTime === null) out.push(`It stops after ${fmt(s.stopTime)} s and stays: ${level ? 'nothing pulls it back' : holds}.`);
  if (level) out.push('On level ground, “up the slope” in the results means to the right (+).');
  return out;
}

// A triangular prism through the points (counterclockwise in x, y), from z0 to z1: flat faces for the hatching.
function prism(THREE, [a, b, c], z0, z1) {
  const v = (q, z) => [q[0], q[1], z];
  const tris = [v(a, z1), v(b, z1), v(c, z1), v(a, z0), v(c, z0), v(b, z0)];
  for (const [q, r] of [[a, b], [b, c], [c, a]]) tris.push(v(q, z0), v(r, z0), v(r, z1), v(q, z0), v(r, z1), v(q, z1));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

const bounds = (pts) => [0, 1, 0, 1].map((k, i) => (i < 2 ? Math.min : Math.max)(...pts.map((q) => q[k])));

export function build(kit, p, { track, summary: s, horizon }) {
  const th = (p.slopeAngle * Math.PI) / 180;
  const cos = Math.cos(th);
  const sin = Math.sin(th);
  const L = p.slopeLength;
  const level = sin <= 1e-9;
  // Scene units are metres. The block (w along the slope, h across it) slides with its lower face from the
  // foot of the slope (s = 0) to s = L, so the drawn slope is L + w long and the block is always on it. Level
  // ground is a platform `base` thick standing on the floor.
  const w = 0.18 * L;
  const h = 0.12 * L;
  const D = L + w;
  const base = level ? 0.08 * L : 0;
  const at = (d, out = 0) => [d * cos - out * sin, d * sin + out * cos]; // d along the slope, out of it
  const along = (k) => [k * cos, k * sin];
  const across = (k) => [-k * sin, k * cos];
  const tv = along(1);
  const nv = across(1);
  const drop = sin > 1e-9 ? Math.min(h / 2 / cos, w / 2 / sin) : h / 2; // from the block's middle to its edge, straight down
  const show = drawn(p, s);

  // One scale for the forces, one for the velocity and one for the acceleration, from the whole run.
  const n = 200;
  const states = Array.from({ length: n + 1 }, (_, i) => track.at((horizon * i) / n));
  const fmax = Math.max(1e-9, ...states.flatMap((st) => [st.weight, Math.abs(st.friction)]));
  const vmax = Math.max(1e-9, ...states.map((st) => Math.abs(st.v)));
  const amax = Math.max(1e-9, ...states.map((st) => Math.abs(st.a)));
  const fScale = (0.22 * L) / fmax;
  const vScale = (0.22 * L) / vmax;
  const aScale = (0.15 * L) / amax;
  const gapV = 0.04 * L;
  const gapA = 0.095 * L;
  const nudge = 0.025 * L;

  // Every arrow as [origin, vector, from], in scene units, for one state of the run.
  function arrows(st) {
    const mid = st.s + w / 2;
    const centre = at(mid, h / 2);
    return {
      N: [centre, across(st.normal * fScale), h / 2],
      W: [centre, [0, -st.weight * fScale], drop],
      pull: [at(mid, 0.62 * h), along(-st.pull * fScale), w / 2],
      press: [centre, across(-st.normal * fScale), h / 2],
      f: [at(mid, 0.18 * h), along(st.friction * fScale), w / 2],
      // v and a start just beside N's shaft, on the side they point to, so they never cross it.
      v: [at(mid + Math.sign(st.v) * nudge, h + gapV), along(st.v * vScale), 0],
      a: [at(mid + Math.sign(st.a) * nudge, h + gapA), along(st.a * aScale), 0],
    };
  }
  const drawsArrow = { N: true, W: true, pull: show.parts, press: show.parts, f: show.f, v: show.v, a: show.a };
  const tags = { N: 'N', W: 'mg', f: 'f', v: 'v', a: 'a', pull: 'mg sin θ', press: 'mg cos θ' }; // their labels
  const tip = ([[ox, oy], [vx, vy], from]) => {
    const len = Math.hypot(vx, vy) || 1;
    return [ox + (vx * (from + len)) / len, oy + (vy * (from + len)) / len];
  };

  // The frame: the wedge or platform and the floor, the block at both ends of its run, every arrow tip along the
  // way, and (added below) the labels that stay put.
  const pts = [[0, -base], at(D), [D * cos, 0], at(0, h), at(D, h)];
  for (const st of states) for (const [key, a] of Object.entries(arrows(st))) if (drawsArrow[key]) pts.push(tip(a));
  const [fx0, fy0, fx1, fy1] = bounds(pts);
  // Scene units per CSS px once the camera fits this frame into the stage (about 500 by 300 px inside its margins),
  // with room to spare: the labels that stay put are sized with it.
  const u = 1.15 * Math.max((fx1 - fx0) / 500, (fy1 - fy0) / 300);

  // Those labels (θ, start, stops, the slope's length) go where the block, its arrows and the arrows' labels pass
  // least. busy holds points over the block and the arrows, sampled over the run and weighted by how long they
  // stay there, and the drawing's own lines; words holds the arrows' labels, which θ's arc should not cross either.
  // The first moment counts as much as the run twice over: the page opens on it, drawn and held (with reduced
  // motion, until Play), then plays lifted, where these labels fade. The last counts ten times: it is where the run
  // ends. The drawing's lines count most, being there at every moment. Points of a moment keep the block's place s
  // then, for labels hidden while the block covers their outline.
  const busy = [];
  const words = [];
  const FIXED = 1000;
  const mark = (a, b, weight, into = busy, s) => {
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (4 * u)));
    for (let i = 0; i <= k; i++) into.push([a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k, weight, s]);
  };
  // A label's half-size, and where the kit's labeller centres it: gap px beyond anchor in direction dir.
  const size = (text, small) => [((text.length * (small ? 5.8 : 6.6) + 10) / 2) * u, ((small ? 16 : 19) / 2) * u];
  const beyond = (anchor, [dx, dy], gap, [hw, hh]) => {
    const reach = gap * u + Math.abs(dx) * hw + Math.abs(dy) * hh;
    return [anchor[0] + dx * reach, anchor[1] + dy * reach];
  };
  const fill = ([x, y], [hw, hh], weight, into, s) => {
    for (let k = -2; k <= 2; k++) mark([x - hw, y + (k * hh) / 2], [x + hw, y + (k * hh) / 2], weight, into, s);
  };
  // Arrow labels sit beyond the tip, except where that would put them on a line of the drawing. mg's label on the
  // floor's line moves beside the tip, to its left (inside the wedge), clear of the floor. mg cos θ's label across
  // the wedge's back edge (the block near the top) moves left, clear of it, when it only just reaches the edge;
  // else just past the edge, level with the tip. Returns null, or the moved label's spot and the way it leaves that
  // spot, both in the arrow's own frame (x along it), and its centre.
  function moveTag(key, [[ox, oy], [vx, vy], from]) {
    const len = Math.hypot(vx, vy);
    if (len === 0 || (key !== 'W' && key !== 'press')) return null;
    const [dx, dy] = [vx / len, vy / len];
    const press = key === 'press';
    const half = size(tags[key], press);
    const tipAt = [ox + dx * (from + len), oy + dy * (from + len)];
    const [cx, cy] = beyond(tipAt, [dx, dy], press ? 4 : 5, half);
    const local = ([x, y]) => [(x - ox) * dx + (y - oy) * dy - from, (y - oy) * dx - (x - ox) * dy];
    const toward = ([ex, ey]) => [ex * dx + ey * dy, ey * dx - ex * dy];
    if (!press) {
      if (Math.abs(cy + base) >= half[1] + 2 * u) return null;
      const y = Math.max(tipAt[1], -base + half[1] + 3 * u);
      return { spot: local([tipAt[0], y]), ahead: toward([-1, 0]), at: [tipAt[0] - 5 * u - half[0], y] };
    }
    const over = cx + half[0] + 2 * u - D * cos; // how far the box reaches past the edge
    if (level || over <= 0 || over >= 2 * half[0] + 4 * u || cy - half[1] >= D * sin || cy + half[1] <= 0) return null;
    if (over <= half[0] / 2) return { spot: local([tipAt[0] - over, tipAt[1]]), ahead: [1, 0], at: [cx - over, cy] };
    return { spot: local([D * cos, tipAt[1]]), ahead: toward([1, 0]), at: [D * cos + 4 * u + half[0], tipAt[1]] };
  }
  states.forEach((st, i) => {
    const weight = i === 0 ? 2 * n : i === n ? 10 : 1;
    for (const k of [0, 0.25, 0.5, 0.75, 1]) mark(at(st.s, k * h), at(st.s + w, k * h), weight, busy, st.s);
    for (const [key, a] of Object.entries(arrows(st))) {
      const [[ox, oy], [vx, vy], from] = a;
      const len = Math.hypot(vx, vy);
      if (!drawsArrow[key] || len < 2 * u) continue;
      const dir = [vx / len, vy / len];
      const point = (r) => [ox + dir[0] * r, oy + dir[1] * r];
      mark(point(from), point(from + len), weight, busy, st.s);
      const thin = key === 'pull' || key === 'press'; // the weight's parts: small labels, 4 px off the tip
      const half = size(tags[key], thin);
      const moved = moveTag(key, a);
      if (moved) pts.push([moved.at[0] - half[0], moved.at[1]], [moved.at[0] + half[0], moved.at[1]]);
      fill(moved ? moved.at : beyond(point(from + len), dir, thin ? 4 : 5, half), half, weight, words, st.s);
    }
  });
  const hatch = 7 * u; // how deep a surface's hatching reaches
  for (const y of [-base, -base - hatch]) mark([fx0 - 40 * u, y], [fx1 + 40 * u, y], FIXED);
  if (level) {
    for (const y of [0, -hatch]) mark([0, y], [D, y], FIXED);
    mark([0, 0], [0, -base], FIXED);
    mark([D, 0], [D, -base], FIXED);
  } else {
    mark([0, 0], at(D), FIXED);
    mark(at(0, -hatch), at(D, -hatch), FIXED);
    mark(at(D), [D * cos, 0], FIXED);
  }
  const dimOff = 9 * u; // the slope's length is dimensioned just above it
  mark(at(0, dimOff), at(L, dimOff), FIXED);

  // Each candidate is an anchor, a direction and a gap in px; the label's box sits beyond the anchor that way. The
  // first one with the least in its box wins, counting only moments when shown(block's place) and adding extra().
  function place(text, small, candidates, { extra = () => 0, shown = () => true } = {}) {
    const half = size(text, small);
    const [hw, hh] = half;
    const counts = (x, y, s, [cx, cy]) => Math.abs(x - cx) <= hw + 2 * u && Math.abs(y - cy) <= hh + 2 * u && (s === undefined || shown(s));
    const inside = (list, centre) => list.reduce((sum, [x, y, weight, s]) => (counts(x, y, s, centre) ? sum + weight : sum), 0);
    let best = null;
    for (const c of candidates) {
      const centre = c.at ?? beyond(c.anchor, c.dir, c.gap, half);
      const cost = inside(busy, centre) + inside(words, centre) + extra(c);
      if (!best || cost < best.cost) best = { ...c, at: centre, cost };
    }
    fill(best.at, half, FIXED, busy);
    pts.push([best.at[0] - hw, best.at[1] - hh], [best.at[0] + hw, best.at[1] + hh]);
    return best;
  }

  // θ: a small arc at the foot (50 to 90 px, and within 60% of the wedge's base, clear of its back corner), labelled
  // under the floor, below its end or just right of it, or on the angle's middle line clear of the arc, the slope's
  // hatching and the floor, when that is not too far out.
  let theta = null;
  if (!level) {
    const text = `θ = ${fmt(p.slopeAngle)}°`;
    const [hw, hh] = size(text, false);
    const [hs, hc] = [Math.sin(th / 2), Math.cos(th / 2)];
    const candidates = [50, 70, 90].flatMap((px) => {
      const arc = Math.min(px * u, 0.6 * D * cos);
      const d = Math.max((hw * sin + hh * cos + 9 * u) / hs, (hh + 2 * u) / hs, arc + hw * hc + hh * hs + 4 * u);
      const under = { arc, anchor: [arc, 0], dir: [0, -1], gap: 10 };
      const right = { arc, at: [arc + hw - 8 * u, -(10 * u + hh)] }; // under the floor, hanging off the arc's end
      return d <= 2.2 * arc ? [{ arc, at: [d * hc, d * hs] }, under, right] : [under, right];
    });
    const crossed = ({ arc }) => words.reduce((sum, [x, y, weight]) => (Math.abs(Math.hypot(x, y) - arc) <= 3 * u && y >= 0 && Math.atan2(y, x) <= th ? sum + weight : sum), 0);
    theta = { text, ...place(text, false, candidates, { extra: crossed }) };
    const arcAt = (k) => [theta.arc * Math.cos((th * k) / 12), theta.arc * Math.sin((th * k) / 12)];
    for (let k = 0; k < 12; k++) mark(arcAt(k), arcAt(k + 1), FIXED);
  }

  // Dashed outlines where the block starts and where it stops or turns (left out within a block of the start).
  const outlines = [];
  const start = track.at(0).s;
  if (s.stopTime !== 0) outlines.push({ d: start, text: 'start' });
  if (s.stopTime > 0) {
    const stop = track.at(s.stopTime).s;
    if (Math.abs(stop - start) >= w) outlines.push({ d: stop, text: s.endTime === null ? 'stops' : 'turns back' });
  }
  const corners = (d) => [at(d), at(d + w), at(d + w, h), at(d, h)];
  for (const { d } of outlines) for (const [q, r] of [[0, 3], [3, 2], [2, 1]]) mark(corners(d)[q], corners(d)[r], FIXED);
  const diagonal = (a, b) => [(a[0] + b[0]) / Math.SQRT2, (a[1] + b[1]) / Math.SQRT2];
  const back = [-tv[0], -tv[1]];
  for (const o of outlines) {
    o.off = (d) => Math.abs(d - o.d) >= w / 2; // its label hides while the block covers over half the outline
    o.at = place(o.text, true, [
      { anchor: at(o.d + w / 2, h), dir: nv, gap: 5 },
      { anchor: at(o.d + w, h / 2), dir: tv, gap: 5 },
      { anchor: at(o.d, h / 2), dir: back, gap: 5 },
      { anchor: at(o.d + w, h), dir: diagonal(nv, tv), gap: 4 },
      { anchor: at(o.d, h), dir: diagonal(nv, back), gap: 4 },
    ], { shown: o.off }).at;
  }

  // The length it can slide, beside its dimension line; or just under the surface if the line is crowded.
  const length = `${fmt(L)} m`;
  const lengthAt = place(length, true, [
    ...[0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map((k) => ({ anchor: at(k * L, dimOff), dir: nv, gap: 3 })),
    ...[0.5, 0.4, 0.6, 0.3, 0.7].map((k) => ({ anchor: at(k * L), dir: [-nv[0], -nv[1]], gap: 10 })),
  ]).at;

  const [x0, y0, x1, y1] = bounds(pts);
  const pad = 0.04 * Math.max(x1 - x0, y1 - y0);
  const depth = 0.9 * w;
  const fig = kit.figure({ mode: 'fold', bounds: [x0 - pad, Math.min(y0, -base) - pad, x1 + pad, y1 + pad], foldAt: -base, depth, seed: 'incline' });

  // The printed diagram: the floor, the wedge or platform, θ, the slope's length, and the outlines.
  fig.paper.surface([x0 - 0.5 * pad, -base], [x1 + 0.5 * pad, -base], { side: -1 });
  if (level) {
    fig.paper.surface([0, 0], [D, 0], { side: -1 });
    fig.paper.line([0, 0], [0, -base]).line([D, 0], [D, -base]);
  } else {
    fig.paper.surface([0, 0], at(D), { side: -1 });
    fig.paper.line(at(D), [D * cos, 0]);
    fig.paper.angle([0, 0], theta.arc, 0, th);
    fig.paper.label(theta.text, theta.at, { side: 'c' });
  }
  fig.paper.dim(at(0), at(L), '', { offset: dimOff });
  fig.paper.label(length, lengthAt, { side: 'c', tone: 'pencil', small: true });
  for (const o of outlines) {
    const c = corners(o.d);
    fig.paper.dashed(c[1], c[2]).dashed(c[2], c[3]).dashed(c[3], c[0]);
    o.tag = fig.part({ parent: fig.paper.object, stage: 1 }); // a paper label that can hide
    o.tag.label(o.text, o.at, { side: 'c', tone: 'pencil', small: true });
  }

  // Lifted: the wedge as a solid ramp with its outline, or the platform as a slab; and its shadow on the page.
  if (level) {
    fig.post({ at: [0, -base, -depth], size: [D, base, 2 * depth] });
    fig.footprint({ half: [D / 2, depth] }).at(D / 2, -base);
  } else {
    const ramp = fig.part();
    const tri = [[0, 0], [D * cos, 0], at(D)];
    const material = fig.solid(ramp, prism(fig.THREE, tri, -depth, depth), 2);
    material.transparent = true;
    for (let i = 0; i < 3; i++) {
      const [q, r] = [tri[i], tri[(i + 1) % 3]];
      for (const z of [-depth, depth]) ramp.line([...q, z], [...r, z], { pen: 'ink', width: 1.6 });
      ramp.line([...q, -depth], [...q, depth], { pen: 'ink', width: 1.6 });
    }
    fig.posts.push({ part: ramp, material });
    fig.footprint({ half: [(D * cos) / 2, depth] }).at((D * cos) / 2, 0);
  }

  const block = fig.block({ w, h, d: 0.8 * w });
  block.turn(th);
  fig.label(block.group, [0, 0], `${fmt(p.mass)} kg`, { side: 'c', stage: 2 });

  // The free-body arrows. The weight's two parts are thin: they are the weight again, not extra forces.
  const N = fig.arrow({ idea: 'force', label: tags.N, from: h / 2 });
  const W = fig.arrow({ idea: 'force', from: drop });
  W.tag = fig.label(W.group, [0, 0], tags.W, { idea: 'force', away: [0, 0], gap: 5 }); // as the kit labels it, but movable
  const F = fig.arrow({ idea: 'force', label: tags.f, from: w / 2 });
  const part = (text, from) => {
    const arrow = fig.arrow({ idea: 'force', width: 1.5, from });
    arrow.tag = fig.label(arrow.group, [0, 0], text, { idea: 'force', small: true, away: [0, 0], gap: 4 });
    return arrow;
  };
  const pull = part(tags.pull, w / 2);
  const press = part(tags.press, h / 2);
  const V = fig.arrow({ idea: 'velocity', label: tags.v });
  const A = fig.arrow({ idea: 'position', label: tags.a });
  const total = Math.max(track.at(0).total, 1e-12);
  const pieces = [[N, 'N'], [W, 'W'], [F, 'f'], [V, 'v'], [A, 'a'], [pull, 'pull'], [press, 'press']];

  return {
    update(st) {
      for (const o of outlines) o.tag.group.visible = o.off(st.s);
      const [cx, cy] = at(st.s + w / 2, h / 2);
      block.at(cx, cy).wash('kinetic', (0.8 * st.kinetic) / total);
      const vec = arrows(st);
      for (const [arrow, key] of pieces) {
        const [[ox, oy], [vx, vy]] = vec[key];
        arrow.set(ox, oy, vx, vy);
        if (arrow.tag) arrow.tag.local.set(Math.hypot(vx, vy), 0, 0);
        arrow.show(drawsArrow[key] && arrow.group.visible);
      }
      for (const [arrow, key] of [[W, 'W'], [press, 'press']]) {
        const moved = moveTag(key, vec[key]);
        if (moved) arrow.tag.local.set(...moved.spot, 0);
        arrow.tag.away.set(moved ? moved.spot[0] - moved.ahead[0] : 0, moved ? moved.spot[1] - moved.ahead[1] : 0, 0);
      }
    },
  };
}
