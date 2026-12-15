// A ball's flight, side on: the ground (and the cliff it leaves, if any), the launch angle, the whole path in
// pencil, the range and the highest point. The ball inks its path as it flies. Lifted, the path stands up over
// the page and the printed one stays below as its shadow.
import { formatNumber as fmt } from '../../core/format.js';
import { projectileAt } from './physics.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>x</mi><mo>=</mo><mi>v</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mspace width="0.17em"/><mi>t</mi></mtd></mtr>
<mtr><mtd><mi>y</mi><mo>=</mo><mi>h</mi><mo>+</mo><mi>v</mi><mspace width="0.17em"/><mi>sin</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mspace width="0.17em"/><mi>t</mi><mo>−</mo><mfrac><mn>1</mn><mn>2</mn></mfrac><mi>g</mi><msup><mi>t</mi><mn>2</mn></msup></mtd></mtr>
</mtable></math>`;

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['x', 'how far it has gone sideways', 'm'],
    ['y', 'its height above the ground it lands on', 'm'],
    ['v', 'launch speed', 'm/s'],
    ['θ', 'launch angle, above the horizontal', '°'],
    ['t', 'time since the launch', 's'],
    ['h', 'height it is launched from', 'm'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
  ],
  example(p, s) {
    const { vx, vy } = projectileAt(p, 0);
    const from = p.height > 0 ? `from ${fmt(p.height)} m up` : 'from the ground';
    return [
      `A ball is launched at ${fmt(p.speed)} m/s, ${fmt(p.launchAngle)}° above the horizontal, ${from}, where g = ${fmt(p.gravity)} m/s². How far away does it land?`,
      `Sideways speed v·cos θ = ${fmt(vx)} m/s; upward speed v·sin θ = ${fmt(vy)} m/s.`,
      `It lands when y = 0: t = (v·sin θ + √((v·sin θ)² + 2gh)) / g = ${fmt(s.flightTime)} s.`,
      `Range: x = v·cos θ·t = ${fmt(vx)} m/s × ${fmt(s.flightTime)} s = ${fmt(s.range)} m.`,
    ];
  },
  mistakes: [
    'Thinking it slows down sideways as it flies: with no drag, v·cos θ stays the same all the way.',
    'Thinking 45° always goes furthest: that is only true from flat ground; from a height a lower angle wins.',
  ],
};

export function describe(p, s) {
  const from = p.height > 0 ? `from ${fmt(p.height)} m up` : 'from the ground';
  return `Side view of a ball launched at ${fmt(p.speed)} m/s, ${fmt(p.launchAngle)}° above the horizontal, ${from}. It lands ${fmt(s.range)} m away after ${fmt(s.flightTime)} s, at most ${fmt(s.maxHeight)} m high. Arrows show its velocity and its weight (mg), and once it lands the ground's push (N) that holds it up.`;
}

export function notes(p, s, { track }) {
  const vx = track.at(0).vx;
  return [
    `The sideways speed stays ${fmt(vx)} m/s all the way; gravity only changes the upward part.`,
    p.height > 0
      ? `From ${fmt(p.height)} m up it stays in the air ${fmt(s.flightTime)} s and lands ${fmt(s.range)} m out.`
      : 'From level ground, with no air drag, 45° throws furthest.',
    `When it lands it stops: the ${fmt(track.at(s.flightTime).impact)} J/kg it hits with goes into the ground as heat and sound.`,
  ];
}

export function build(kit, p, { track, summary: s }) {
  const n = 160;
  const pts = [];
  const along = [];
  let apex = 0;
  let vmax = 1e-9;
  for (let i = 0; i < n; i++) {
    const st = track.at((s.flightTime * i) / (n - 1));
    pts.push([st.x, st.y]);
    along.push(i / (n - 1));
    if (st.y > pts[apex][1]) apex = i;
    vmax = Math.max(vmax, st.speed);
  }
  const ext = Math.max(s.range, s.maxHeight, 0.1);
  const rb = 0.022 * ext;
  const cliff = p.height > 0 ? 0.12 * ext : 0;
  const left = -cliff - 0.06 * ext;
  const right = Math.max(s.range + 0.09 * ext, left + 0.55 * ext);
  const fig = kit.figure({ mode: 'fold', bounds: [left, -0.14 * ext, right, s.maxHeight + 0.16 * ext], foldAt: 0, depth: 0.1 * ext, seed: 'projectile' });

  // The printed diagram.
  fig.paper.surface([left + 0.02 * ext, 0], [right - 0.02 * ext, 0], { side: -1 });
  if (p.height > 0) {
    fig.paper.line([-cliff, p.height], [0, p.height]);
    fig.paper.surface([0, 0], [0, p.height], { side: 1 });
    fig.post({ at: [-cliff, 0, -0.08 * ext], size: [cliff, p.height, 0.16 * ext] });
  }
  fig.paper.path(pts, { pen: 'pencil', dash: 9 });
  if (p.launchAngle > 0) {
    const r = 0.1 * ext;
    fig.paper.dashed([0, p.height], [1.6 * r, p.height]);
    fig.paper.angle([0, p.height], r, 0, (p.launchAngle * Math.PI) / 180, `θ = ${fmt(p.launchAngle)}°`);
  }
  const [ax, ay] = pts[apex];
  if (s.maxHeight > 0.08 * ext && ax > 0.02 * ext) {
    fig.paper.dashed([ax, 0], [ax, ay - rb]);
    fig.paper.label(`max height ${fmt(s.maxHeight)} m`, [ax, ay / 2], { side: 'e', gap: 5, tone: 'pencil', small: true });
  }
  if (s.range > 0.05 * ext) fig.paper.dim([0, 0], [s.range, 0], `range = ${fmt(s.range)} m`, { offset: -0.075 * ext, label: { side: 's', gap: 3 } });

  // Lifted, stakes from the ground up to the path show its height along the way.
  if (s.range > 0.05 * ext) {
    const w = 0.012 * ext;
    for (let i = 1; i < 8; i++) {
      const st = track.at((s.flightTime * i) / 8);
      if (st.y > 0.03 * ext) fig.post({ at: [st.x - w / 2, 0, -w / 2], size: [w, st.y - rb, w] });
    }
  }

  const trail = fig.trail(pts, { along, pen: 'ink', width: 1.7 });
  const shadow = fig.footprint({ half: [rb, rb] });
  const ball = fig.ball({ r: rb });
  const v = fig.arrow({ idea: 'velocity', label: 'v', from: rb });
  const W = fig.arrow({ idea: 'force', label: 'mg', from: rb });
  const N = fig.arrow({ idea: 'force', label: 'N', from: rb });
  const vScale = (0.24 * ext) / vmax;
  const fScale = (0.1 * ext) / p.gravity;

  return {
    update(st) {
      trail.reveal(Math.min(1, st.t / s.flightTime));
      ball.at(st.x, st.y).wash('kinetic', (0.8 * st.kinetic) / Math.max(st.total, 1e-12));
      shadow.at(st.x, 0).set(Math.max(0.35, 1 - (0.7 * st.y) / ext)); // on the ground under the ball, fainter as it climbs
      // Once it has landed it is at rest, so v goes; its weight still pulls, now balanced by the ground's push N.
      v.set(st.x, st.y, st.landed ? 0 : st.vx * vScale, st.landed ? 0 : st.vy * vScale);
      W.set(st.x, st.y, 0, -st.weight * fScale);
      N.set(st.x, st.y, 0, st.landed ? st.weight * fScale : 0);
    },
  };
}
