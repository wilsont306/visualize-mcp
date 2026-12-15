// A roller-coaster track side on, as a textbook draws it: the drop where the cart is let go, the valley, the run
// along the ground and the vertical loop, with the release height h, the loop's radius R and a dashed line at
// 2.5R, the least height that loops the loop. When the cart leaves the track the diagram marks where (N = 0) and
// the path of its fall; when it rolls back, where it stops. Lifted, the track stands up as a pair of rails, the
// loop's way out stepped to one side so it clears the way in, and the printed diagram stays flat beneath it.
import { formatNumber as fmt } from '../../core/format.js';
import { trackShape, trackPoint, leavePoint, LOOPS, LEAVES } from './physics.js';

export const formula = `<math display="block"><mtable columnalign="left">
<mtr><mtd><mi>v</mi><mo>=</mo><msqrt><mrow><mn>2</mn><mi>g</mi><mo>(</mo><mi>h</mi><mo>−</mo><mi>y</mi><mo>)</mo></mrow></msqrt><mo>,</mo><mspace width="1em"/><mi>N</mi><mo>=</mo><mi>m</mi><mrow><mo>(</mo><mi>g</mi><mspace width="0.17em"/><mi>cos</mi><mo>⁡</mo><mspace width="0.17em"/><mi>θ</mi><mo>+</mo><mfrac><msup><mi>v</mi><mn>2</mn></msup><mi>r</mi></mfrac><mo>)</mo></mrow></mtd></mtr>
<mtr><mtd><msub><mi>N</mi><mi>top</mi></msub><mo>=</mo><mi>m</mi><mi>g</mi><mrow><mo>(</mo><mfrac><mrow><mn>2</mn><mi>h</mi></mrow><mi>R</mi></mfrac><mo>−</mo><mn>5</mn><mo>)</mo></mrow><mo>≥</mo><mn>0</mn><mspace width="0.5em"/><mo>⇔</mo><mspace width="0.5em"/><mi>h</mi><mo>≥</mo><mfrac><mn>5</mn><mn>2</mn></mfrac><mi>R</mi></mtd></mtr>
</mtable></math>`;

// The track's push at the top of the loop, in words: a push that prints as 0 N just reaches zero.
function topPush(s) {
  return fmt(s.topNormal) === '0' ? "the track's push just reaches zero" : `the track still pushes down on it with ${fmt(s.topNormal)} N`;
}

// The cheat sheet: every symbol in the formula, a worked example from the physics module's numbers, and two
// common mistakes.
export const sheet = {
  symbols: [
    ['v', 'speed of the cart', 'm/s'],
    ['g', 'gravity: the pull on each kilogram', 'm/s²'],
    ['h', 'height it is let go from, at rest, above the bottom of the loop', 'm'],
    ['y', 'height of the cart now, above the bottom of the loop', 'm'],
    ['N', "the track's push on the cart, square to the track", 'N'],
    ['m', 'mass of the cart', 'kg'],
    ['θ', "how far the cart's direction of travel has turned from level: on the loop it is how far round the cart is, 0 at the bottom, π/2 (90°) at the side and π (180°) at the top", 'rad'],
    ['r', 'radius of the bend the cart is on (on a straight piece v²/r is 0)', 'm'],
    ['N_top', "the track's push at the top of the loop", 'N'],
    ['R', 'radius of the loop', 'm'],
  ],
  example(p, s) {
    return [
      `A ${fmt(p.mass)} kg cart is let go from ${fmt(p.releaseHeight)} m above the bottom of a loop of radius ${fmt(p.loopRadius)} m, with g = ${fmt(p.gravity)} m/s². Does it get round, and how hard does the track push at the top?`,
      `It needs h ≥ 2.5R = ${fmt(s.minHeight)} m, and ${fmt(p.releaseHeight)} m is enough.`,
      `At the top, y = 2R = ${fmt(2 * p.loopRadius)} m: v = √(2g(h − 2R)) = ${fmt(s.topSpeed)} m/s.`,
      `N_top = m·g·(2h/R − 5) = ${fmt(s.topNormal)} N.`,
    ];
  },
  mistakes: [
    'Thinking it only has to start above the top of the loop (2R): it needs 2.5R, because it must still be going fast at the top.',
    'Thinking a heavier cart goes faster: with no friction its speed at any height is √(2g(h − y)), whatever its mass.',
  ],
};

export function describe(p, s) {
  const what =
    s.regime === LOOPS
      ? `It goes round the loop, at ${fmt(s.topSpeed)} m/s over the top, where ${topPush(s)}.`
      : s.regime === LEAVES
        ? `It is too low to loop: ${fmt(s.leaveAngle)}° round the loop, ${fmt(s.leaveHeight)} m up, the track's push falls to zero, and the cart leaves the track and falls inside the loop until it meets the track again.`
        : `It climbs ${fmt(s.highest)} m up the loop, stops and rolls back to where it started.`;
  return `Side view of a roller-coaster track with no friction: a ${fmt(p.mass)} kg cart is let go from rest ${fmt(p.releaseHeight)} m up a 60° drop, runs through a valley onto the ground at ${fmt(s.bottomSpeed)} m/s and into a vertical loop of radius ${fmt(p.loopRadius)} m. ${what} Arrows show its velocity (v), the track's push (N) and its weight (mg); a dashed line marks 2.5R = ${fmt(s.minHeight)} m, the least release height that loops the loop.`;
}

// Margin notes, worked from the results: two or three short sentences.
export function notes(p, s, { track, horizon }) {
  const h = fmt(p.releaseHeight);
  if (s.regime === LOOPS) {
    return [
      `From ${h} m, ${fmt(s.topNormal) === '0' ? 'exactly' : 'above'} 2.5R = ${fmt(s.minHeight)} m, it loops the loop; at the top ${topPush(s)}.`,
      `Its speed depends only on its height, v = √(2g(h − y)): ${fmt(s.bottomSpeed)} m/s at the bottom and ${fmt(s.topSpeed)} m/s at the top.`,
      `On the flat the track pushes up with mg = ${fmt(track.at(0).weight)} N; where the loop starts that jumps to ${fmt(s.bottomNormal)} N, ${fmt(s.bottomRatio)} times its weight.`,
    ];
  }
  if (s.regime === LEAVES) {
    return [
      `From ${h} m, below 2.5R = ${fmt(s.minHeight)} m, the cart is too slow to loop the loop.`,
      `On its way up the loop the track's push falls to zero ${fmt(s.leaveAngle)}° round, ${fmt(s.leaveHeight)} m up, and it leaves the track.`,
      `It then flies like a thrown ball, up to ${fmt(s.highest)} m, and meets the loop again ${fmt(leavePoint(p).time)} s later, where the run stops.`,
    ];
  }
  // It stops half way through the run; the push there is zero only when it stops level with the loop's centre.
  const stop = fmt(track.at(horizon / 2).normal);
  return [
    stop === '0'
      ? `From ${h} m, the loop's radius, the cart climbs level with the loop's centre and stops there, where the track's push is zero.`
      : `From ${h} m, under the loop's radius, the cart climbs back to ${h} m and stops, still pressed on the track with ${stop} N.`,
    `With no friction it rolls back and is at rest where it started after ${fmt(horizon)} s; looping the loop needs 2.5R = ${fmt(s.minHeight)} m.`,
  ];
}

export function build(kit, p, { track, summary: s, horizon }) {
  const R = p.loopRadius;
  const h = p.releaseHeight;
  const shape = trackShape(p);
  const leave = s.regime === LEAVES ? leavePoint(p) : null;
  const high = Math.max(h, 2.5 * R);
  const ext = Math.max(shape.endX, high);
  const len = Math.min(0.42 * R, 0.065 * ext); // the cart's length
  const rw = 0.15 * len; // the wheels' radius
  const tall = 0.36 * len;
  const lift = 1.15 * rw + tall / 2; // the body's centre above the rails

  // One scale for the forces and one for the velocity. The run's largest push is drawn 1.5R long, so from the
  // body's edge every N arrow ends inside the loop.
  let most = s.bottomNormal;
  for (let i = 0; i <= 240; i++) most = Math.max(most, track.at((horizon * i) / 240).normal);
  const fScale = (1.5 * R) / most;
  const vScale = (0.85 * R) / s.bottomSpeed;

  // On the ground mg hangs from the body's underside, 1.15 rw up. Below h = 2.5R it is drawn long enough for its
  // tip to near the stage's bottom, which then sits 16 px (at 600 px) below the tip; the stage's margin holds the label.
  const left = -0.12 * ext;
  const right = shape.endX + 0.55 * len;
  const sink = fScale * track.at(0).weight - 1.15 * rw;
  const fig = kit.figure({
    mode: 'fold',
    bounds: [left, -Math.max(0.075 * ext, sink + (16 * (right - left)) / 540), right, high + 0.075 * ext],
    foldAt: 0,
    depth: 0.6 * len,
    seed: 'energytrack',
  });

  // The track's centre line, with the sideways step that carries the loop's way out clear of its way in.
  const w = 0.24 * len; // half the gap between the rails
  const zIn = -(w + 0.12 * len);
  const zOut = -zIn;
  const zOf = (along) => zIn + (zOut - zIn) * Math.min(1, Math.max(0, (along - shape.loopStart) / (shape.loopEnd - shape.loopStart)));
  const line = [];
  const n = Math.ceil(shape.length / (0.004 * ext));
  for (let i = 0; i <= n; i++) {
    const along = (shape.length * i) / n;
    const pt = trackPoint(shape, along);
    line.push([pt.x, pt.y, zOf(along)]);
  }
  const centre = [shape.loopX, R];

  // The printed diagram: the ground, the track in pencil, h, R, the 2.5R line and where the cart starts.
  fig.paper.surface([-0.1 * ext, 0], [shape.endX + 0.5 * len, 0], { side: -1 });
  fig.paper.path(line.map(([x, y]) => [x, y]), { pen: 'pencil' });
  fig.paper.dashed([0, 0], [0, h]);
  fig.paper.dim([0, 0], [0, h], `h = ${fmt(h)} m`, { offset: 0.05 * ext, label: { side: 'c' } });
  fig.paper.dashed([0, s.minHeight], [shape.loopX + R, s.minHeight]);
  fig.paper.label(`h_{min} = 2.5R = ${fmt(s.minHeight)} m`, [shape.valleyX, s.minHeight], { side: 'n', gap: 3, tone: 'pencil', small: true });
  fig.paper.circle(centre, 0.012 * ext, { pen: 'ink' });
  // R beside the loop, from the height of its centre up to its top: outside the loop, clear of the arrows inside it.
  const rX = shape.loopX - R - 50 * fig.unit;
  fig.paper.dashed(centre, [rX, R]);
  fig.paper.dashed([shape.loopX, 2 * R], [rX, 2 * R]);
  fig.paper.dim([rX, R], [rX, 2 * R], `R = ${fmt(R)} m`, { label: { side: 'c' } });
  const front = ghostCart(fig, trackPoint(shape, 0), len);
  fig.paper.label('let go at rest', front, { side: 'e', gap: 6, tone: 'pencil', small: true });

  if (leave) {
    // Where N reaches zero, the angle round from the bottom, and the fall inside the loop.
    const off = trackPoint(shape, shape.loopStart + R * leave.phi);
    fig.paper.dashed(centre, [shape.loopX, 0]);
    fig.paper.dashed(centre, [off.x, off.y]);
    fig.paper.angle(centre, 0.3 * R, -Math.PI / 2, leave.phi - Math.PI / 2, `θ = ${fmt(s.leaveAngle)}°`);
    fig.paper.label('N = 0', [off.x, off.y], { side: 'e', gap: 6, small: true });
    const fall = [];
    for (let i = 0; i <= 60; i++) {
      const st = track.at(horizon - leave.time + (leave.time * i) / 60);
      fall.push([st.x, st.y]);
    }
    fig.paper.path(fall, { pen: 'pencil', dash: 9 });
  }
  if (s.regime === LOOPS) {
    // Above the top of the loop, clear of the cart, which rides inside it.
    fig.paper.label(`N_{top} = ${fmt(s.topNormal)} N`, [shape.loopX, 2 * R], { side: 'n', gap: 5, tone: 'pencil', small: true });
  } else if (!leave) {
    // It climbs back to the height it started from and turns round there, half way through the run.
    const stop = track.at(horizon / 2);
    fig.paper.dashed([0, h], [stop.x, stop.y]);
    fig.paper.label('v = 0', [stop.x, stop.y], { side: 'e', gap: 8, small: true });
  }

  // In 3D only: a trestle under the start.
  const post = 0.14 * len;
  fig.post({ at: [-post, 0, zIn - w], size: [post, h, 2 * w] });

  // The rails, one each side of the centre line: the same strokes, so while flat they draw as one line.
  const railA = fig.part();
  railA.path(line, { pen: 'ink', width: 2.1 });
  railA.at(0, 0, w);
  const railB = fig.part();
  railB.sketch.strokes.push(...railA.sketch.strokes);
  railB.at(0, 0, -w);

  // The fall, inked as it happens.
  let trail = null;
  let zLeave = zOut;
  let zLand = zOut;
  if (leave) {
    const tLeave = horizon - leave.time;
    zLeave = zOf(shape.loopStart + R * leave.phi);
    zLand = zOf(shape.loopStart + R * leave.landPhi);
    const pts = [];
    const along = [];
    for (let i = 0; i <= 60; i++) {
      const st = track.at(tLeave + (leave.time * i) / 60);
      pts.push([st.x, st.y, zLeave + ((zLand - zLeave) * i) / 60]);
      along.push(i / 60);
    }
    trail = fig.trail(pts, { along, pen: 'ink', width: 1.6 });
  }

  // The cart: a hatched body on four wheels, which run on the rails.
  const shadow = fig.footprint({ half: [len / 2, 0.8 * w] });
  const body = fig.block({ w: len, h: tall, d: 1.6 * w });
  const cart = fig.part();
  const wheelsA = fig.part({ parent: cart.group });
  for (const x of [-0.3 * len, 0.3 * len]) wheelsA.circle([x, rw], rw, { pen: 'ink', width: 1.8 });
  wheelsA.at(0, 0, w);
  const wheelsB = fig.part({ parent: cart.group });
  wheelsB.sketch.strokes.push(...wheelsA.sketch.strokes);
  wheelsB.at(0, 0, -w);

  const v = fig.arrow({ idea: 'velocity', label: 'v' });
  const N = fig.arrow({ idea: 'force', label: 'N' });
  const W = fig.arrow({ idea: 'force', label: 'mg' });
  const total = Math.max(track.at(0).total, 1e-12);

  return {
    update(st) {
      const flown = leave ? Math.min(1, Math.max(0, (st.t - (horizon - leave.time)) / leave.time)) : 0;
      const z = st.flying ? zLeave + (zLand - zLeave) * flown : zOf(st.s);
      // In flight the cart keeps its wheels to the loop, square to the line from the loop's centre, so it falls
      // inside the loop; that is the track's own heading where it leaves and where it lands.
      const pose = st.flying ? Math.atan2(st.y - R, st.x - shape.loopX) + Math.PI / 2 : st.heading;
      const c = Math.cos(pose);
      const sn = Math.sin(pose);
      const at = (lx, ly) => [st.x + lx * c - ly * sn, st.y + lx * sn + ly * c];
      const [bx, by] = at(0, lift);
      body.group.position.set(bx, by, z);
      body.group.rotation.z = pose;
      body.wash('kinetic', (0.8 * st.kinetic) / total);
      cart.group.position.set(st.x, st.y, z);
      cart.group.rotation.z = pose;
      shadow.at(st.x, -z).set(Math.max(0.3, 1 - (0.8 * st.y) / ext));
      if (trail) trail.reveal(st.flying ? flown : 0);
      // Each arrow starts at the body's edge, so all of it shows: v ahead of the body, N from near the back of the
      // side the track pushes it towards (so at the top of the loop it runs beside mg, not along it), mg from where
      // a line straight down leaves the body.
      const ahead = st.vx * c + st.vy * sn < 0 ? -1 : 1;
      const front = at((ahead * len) / 2, lift);
      const top = at(-0.45 * len, lift + tall / 2);
      const down = Math.min(len / 2 / Math.max(Math.abs(sn), 1e-9), tall / 2 / Math.max(Math.abs(c), 1e-9));
      v.set(front[0], front[1], st.vx * vScale, st.vy * vScale);
      N.set(top[0], top[1], st.nx * st.normal * fScale, st.ny * st.normal * fScale);
      W.set(bx, by - down, 0, -st.weight * fScale);
      for (const arrow of [v, N, W]) arrow.group.position.z = z;
    },
  };
}

// The cart where it starts, in pencil: body and wheels, tilted down the drop. Returns the bottom corner of its
// front, down the slope, where its label goes clear of the cart.
function ghostCart(fig, start, len) {
  const c = Math.cos(start.heading);
  const sn = Math.sin(start.heading);
  const at = (lx, ly) => [start.x + lx * c - ly * sn, start.y + lx * sn + ly * c];
  const rw = 0.15 * len;
  const y0 = 1.15 * rw;
  const y1 = y0 + 0.36 * len;
  const corners = [at(-len / 2, y0), at(len / 2, y0), at(len / 2, y1), at(-len / 2, y1)];
  for (let i = 0; i < 4; i++) fig.paper.dashed(corners[i], corners[(i + 1) % 4], { dash: 5 });
  for (const x of [-0.3 * len, 0.3 * len]) fig.paper.circle(at(x, rw), rw, { pen: 'pencil' });
  return at(len / 2, y0);
}
