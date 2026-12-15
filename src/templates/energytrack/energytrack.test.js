import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECS, checkParams, lesson, liveRows, resultRows, withDefaults } from '../../registry.js';
import { LEAVES, LOOPS, ROLLS_BACK, assumptions, energy, energytrackSummary, graphs, leavePoint, lesson as questions, refuse, regimeOf, summary, track, trackPoint, trackShape } from './physics.js';
import { build, describe, notes, sheet } from './scene.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

const P = (releaseHeight, loopRadius, gravity, mass = 1) => withDefaults('energytrack', { releaseHeight, loopRadius, gravity, mass });

// [h, R, g, m]: each regime, both boundaries and the ends of the sliders.
const CASES = [
  [6, 2, 9.81, 1], // the defaults: loops
  [3, 1, 10, 1], // loops
  [5, 2, 10, 2], // exactly 2.5R: loops with N = 0 at the top
  [4.99, 2, 10, 2], // just under 2.5R: leaves near the top
  [2, 1, 10, 2], // leaves
  [1.01, 1, 10, 1], // just over R: leaves just past the side
  [1, 1, 10, 1], // exactly R: rolls back from the side
  [0.5, 1, 10, 1], // rolls back from 60°
  [16, 2, 25, 20], // h = 8R, the most allowed
  [60, 20, 1, 0.1], // the largest sizes, weakest gravity
  [0.8, 0.1, 25, 20], // the smallest loop
];

// The first time in [lo, hi] when the run's state passes, by halving: it must fail before and pass after.
function when(run, passes, lo = 0, hi = run.horizon) {
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (passes(run.at(mid))) hi = mid;
    else lo = mid;
  }
  return hi;
}

test('from h = 3R the cart loops the loop: v = √(2gh) at the bottom and √(2g(h − 2R)) at the top, N = mg(2h/R + 1) and mg(2h/R − 5)', () => {
  // h = 3 m, R = 1 m, g = 10 m/s², m = 1 kg.
  const s = energytrackSummary(P(3, 1, 10));
  assert.equal(s.regime, LOOPS);
  close(s.minHeight, 2.5, 1e-15, 'h_min = 2.5·1');
  close(s.bottomSpeed, 7.745966692414834, 1e-14, 'v = √(2·10·3) = √60');
  close(s.topSpeed, 4.47213595499958, 1e-14, 'v = √(2·10·(3 − 2)) = √20');
  close(s.bottomNormal, 70, 1e-14, 'N = 1·10·(2·3/1 + 1)');
  close(s.topNormal, 10, 1e-14, 'N = 1·10·(2·3/1 − 5)');
  close(s.highest, 2, 1e-15, 'the top of the loop, 2R');
  assert.equal(s.leaveAngle, null);
  assert.equal(s.leaveHeight, null);
});

test('the defaults (h = 6 m, R = 2 m, 1 kg) loop with N = mg at the top and 7mg where the loop starts', () => {
  assert.deepEqual(checkParams('energytrack', {}), []);
  const p = withDefaults('energytrack');
  const s = energytrackSummary(p);
  assert.equal(s.regime, LOOPS);
  close(s.minHeight, 5, 1e-15, '2.5·2');
  close(s.bottomSpeed, 10.849884792015075, 1e-14, '√(2·9.81·6) = √117.72');
  close(s.topSpeed, 6.26418390534633, 1e-14, '√(2·9.81·(6 − 4)) = √39.24');
  close(s.bottomNormal, 68.67, 1e-14, '1·9.81·(2·6/2 + 1) = 7·9.81');
  close(s.topNormal, 9.81, 1e-14, '1·9.81·(6 − 5)');
  close(s.highest, 4, 1e-15, '2R');
  // Drop (6 − 3/2)/sin 60° = 5.1961524 m from rest at 9.81·sin 60°: 1.1060025 s; valley (radius 3): 0.3037670 s by
  // Simpson's rule; run in 2.5/√117.72 = 0.2304172 s; loop 4·2·K(√(4/6))/√117.72 = 1.4960226 s (K by the AGM);
  // run out 3/√117.72 = 0.2765006 s.
  close(track(p).horizon, 3.412709940961316, 1e-11, 'the whole run');
});

test('at exactly h = 2.5R the cart just gets round with N = 0 at the top; just below, it leaves near the top', () => {
  // h = 5, R = 2, g = 10, m = 2: N_top = 2·10·(2·5/2 − 5) = 0, v_top = √(2·10·(5 − 4)) = √20, N_bottom = 2·10·6 = 120.
  const p = P(5, 2, 10, 2);
  const s = energytrackSummary(p);
  assert.equal(s.regime, LOOPS);
  close(s.topNormal, 0, 1e-15, 'N at the top');
  close(s.topSpeed, 4.47213595499958, 1e-14, '√20');
  close(s.bottomNormal, 120, 1e-14, 'N at the bottom');
  const run = track(p);
  const end = run.at(run.horizon);
  close(end.x, trackShape(p).endX, 1e-12, 'it reaches the end of the run out');
  assert.equal(end.flying, 0);
  // h = 4.99: cos φ = (2 − 2·4.99/2)/3 = −0.9966667, so φ = 175.3205°, at (R + 2h)/3 = 11.98/3 = 3.9933333 m.
  const near = energytrackSummary(P(4.99, 2, 10, 2));
  assert.equal(near.regime, LEAVES);
  close(near.leaveAngle, 175.3205187223403, 1e-13, 'φ just under 180°');
  close(near.leaveHeight, 3.9933333333333336, 1e-13, 'just under the top');
});

test('from h = 2R the cart leaves where N = 0, at cos φ = (2 − 2h/R)/3, rises to 50/27 R and lands after 4v_y/g', () => {
  // h = 2 m, R = 1 m, g = 10 m/s², m = 2 kg. cos φ = (2 − 4)/3 = −2/3, so φ = 131.8103°; it leaves at
  // R(1 − cos φ) = 5/3 m with v² = 2·10·(2 − 5/3) = 20/3: v_x = −(2/3)v = −1.7213259, v_y = (√5/3)v = 10/(3√3) =
  // 1.9245009. It rises v_y²/2g = (100/27)/20 = 5/27 m more, to 50/27 m, and meets the loop after
  // 4v_y/g = 0.7698004 s at −3φ = −395.43° = 324.569° = 5.6647987 rad round from the bottom.
  const p = P(2, 1, 10, 2);
  const s = energytrackSummary(p);
  assert.equal(s.regime, LEAVES);
  close(s.leaveAngle, 131.81031489577862, 1e-14, 'φ');
  close(s.leaveHeight, 5 / 3, 1e-14, '(R + 2h)/3');
  close(s.highest, 50 / 27, 1e-14, '5/3 + 5/27');
  close(s.bottomSpeed, 6.324555320336759, 1e-14, '√(2·10·2) = √40');
  close(s.bottomNormal, 100, 1e-14, '2·10·(2·2/1 + 1)');
  close(s.minHeight, 2.5, 1e-15, '2.5R');
  assert.equal(s.topSpeed, null);
  assert.equal(s.topNormal, null);
  const leave = leavePoint(p);
  close(leave.speed, 2.581988897471611, 1e-14, '√(20/3)');
  close(leave.vx, -1.7213259316477407, 1e-14, 'v_x');
  close(leave.vy, 1.9245008972987527, 1e-14, 'v_y');
  close(leave.time, 0.769800358919501, 1e-14, '4·v_y/g');
  close(leave.apex, 50 / 27, 1e-14, 'apex');
  close(leave.landPhi, 5.664798665293583, 1e-14, '4π − 3φ');
});

test('after it leaves, the cart flies on the exact parabola, inside the loop, until it meets the loop at −3φ', () => {
  // h = 2, R = 1, g = 10, m = 2. The drop is (2 − 1.5/2)/sin 60° = 2.5/√3 m, the valley 1.5 m in radius, so the
  // loop's centre is at x = 1.25/√3 + 1.5·sin 60° + 1.25 = 3.2707259. It leaves at (3.2707259 + √5/3, 5/3) =
  // (4.0160819, 1.6666667) at t = 1.5314894 s (1/√3 s down the drop; the valley and the climb up the loop by
  // Simpson's rule, the run in 1.25/√40 s). It tops out after v_y/g = 0.1924501 s at x = 4.0160819 −
  // 1.7213259·0.1924501 = 3.6848126, y = 50/27, with speed |v_x| = √(2·10·(2 − 50/27)) = √(80/27), and lands
  // 0.7698004 s after leaving, at t = 2.3012898 s, at (3.2707259 + sin 324.569°, 1 − cos 324.569°) =
  // (3.2707259 − 7√5/27, 1 − 22/27) = (2.6910046, 5/27).
  const p = P(2, 1, 10, 2);
  const run = track(p);
  const shape = trackShape(p);
  close(shape.loopX, 3.2707259421636903, 1e-14, 'loop centre x');
  const off = run.at(1.5314894483045782);
  close(off.x, 4.01608193466362, 1e-10, 'x where it leaves');
  close(off.y, 5 / 3, 1e-10, 'y where it leaves');
  assert.ok(Math.abs(off.normal) < 1e-8, `N = 0 where it leaves, not ${off.normal}`);
  const top = run.at(1.5314894483045782 + 0.19245008972987527);
  assert.equal(top.flying, 1);
  assert.equal(top.normal, 0);
  close(top.y, 50 / 27, 1e-10, 'apex height');
  close(top.x, 3.684812604663651, 1e-10, 'apex x');
  close(top.speed, 1.7213259316477407, 1e-8, 'speed at the apex');
  assert.ok(Math.abs(top.vy) < 1e-9, `v_y = 0 at the apex, not ${top.vy}`);
  close(run.horizon, 2.3012898072240793, 1e-11, 'it lands');
  const land = run.at(run.horizon);
  close(land.x, 2.6910046146637447, 1e-12, 'x where it lands');
  close(land.y, 5 / 27, 1e-12, 'y where it lands');
  const time = leavePoint(p).time;
  for (let i = 1; i < 40; i++) {
    const st = run.at(run.horizon - (time * i) / 40);
    assert.equal(st.flying, 1);
    assert.ok(Math.hypot(st.x - shape.loopX, st.y - 1) < 1, `inside the loop at ${st.t}`);
    close(0.5 * 2 * (st.vx ** 2 + st.vy ** 2), st.kinetic, 1e-12, 'its velocity carries the kinetic energy');
  }
});

test('from h = R the cart climbs to the side of the loop, stops there with N = 0 and rolls back to rest where it started', () => {
  // h = 1, R = 1, g = 10, m = 1. Up the loop v² = 2gR·cos φ, so it takes √(R/2g)·∫₀^{π/2} dφ/√cos φ =
  // √(1/20)·√2·K(1/√2) = 0.3162278·1.8540747 = 0.5863099 s to stop at φ = 90°, at x = loop centre + R. Down the drop
  // (1 − 1/2)/sin 60° = 1/√3 m takes √(2/15) = 0.3651484 s; the valley (radius 1) 0.2612098 s by Simpson's rule;
  // the run in 1.25/√20 = 0.2795085 s. So it stops at 1.4921765 s and is back at the start at 2.9843531 s. The
  // loop's centre is at 1/(2√3) + sin 60° + 1.25 = 2.4047005.
  const p = P(1, 1, 10);
  const s = energytrackSummary(p);
  assert.equal(s.regime, ROLLS_BACK);
  close(s.highest, 1, 1e-15, 'back up to h');
  assert.equal(s.topSpeed, null);
  assert.equal(s.topNormal, null);
  assert.equal(s.leaveAngle, null);
  assert.equal(s.leaveHeight, null);
  const run = track(p);
  close(run.horizon, 2.984353099570515, 1e-11, 'there and back');
  const stop = run.at(1.4921765497852575);
  close(stop.x, 3.4047005383792515, 1e-10, 'it stops at the side of the loop');
  close(stop.y, 1, 1e-10, 'at the height it started from');
  assert.ok(stop.speed < 1e-4 && Math.abs(stop.normal) < 1e-4, `at rest with N = 0: v ${stop.speed}, N ${stop.normal}`);
  const back = run.at(run.horizon);
  close(back.x, 0, 1e-12, 'back at the start');
  close(back.y, 1, 1e-12, 'at the release height');
  assert.ok(back.speed < 1e-6, `at rest again, not ${back.speed}`);
  // The way back is the way there, time reversed.
  for (const t of [0.2, 0.6, 1.1, 1.4]) {
    const there = run.at(t);
    const again = run.at(run.horizon - t);
    close(again.x, there.x, 1e-12, `x at ${t}`);
    close(again.y, there.y, 1e-12, `y at ${t}`);
    close(again.normal, there.normal, 1e-12, `N at ${t}`);
    close(again.vx, -there.vx, 1e-12, `v_x reversed at ${t}`);
    close(again.vy, -there.vy, 1e-12, `v_y reversed at ${t}`);
  }
});

test('from h = R/2 the cart stops 60° round the loop, where the track still pushes with mg·cos 60°', () => {
  // h = 0.5, R = 1, g = 10, m = 1: it stops where R(1 − cos φ) = h, φ = 60°, at x = loop centre + sin 60°, with
  // N = mg·cos 60° = 5 N. The drop is 0.25/sin 60° m and the valley 0.5 m in radius, so the loop's centre is at
  // 0.25/√3 + 0.5·sin 60° + 1.25 = 1.8273503. Back at the start after 2.7425358 s (climb by Simpson's rule).
  const p = P(0.5, 1, 10);
  assert.equal(energytrackSummary(p).regime, ROLLS_BACK);
  close(energytrackSummary(p).highest, 0.5, 1e-15, 'h');
  const run = track(p);
  close(run.horizon, 2.7425357563996955, 1e-10, 'there and back');
  const stop = run.at(run.horizon / 2);
  close(stop.x, 2.6933756729740645, 1e-10, 'x where it stops');
  close(stop.y, 0.5, 1e-10, 'y where it stops');
  close(stop.normal, 5, 1e-9, 'N = mg·cos 60°');
});

test('down the drop at t = 0.5 s: s = ½·g·sin 60°·t², N = mg·cos 60°', () => {
  // h = 3, R = 1, g = 10, m = 1: a = 10·sin 60° = 8.6602540 m/s² from rest. s = ½·8.6602540·0.25 = 1.0825318 m,
  // x = s/2 = 0.5412659, y = 3 − s·sin 60° = 3 − 0.9375 = 2.0625; v = 8.6602540·0.5 = 4.3301270 m/s = √(2·10·0.9375),
  // (v_x, v_y) = v·(1/2, −√3/2) = (2.1650635, −3.75); N = 1·10·cos 60° = 5 N; K = ½·18.75 = 9.375 J;
  // U = 10·2.0625 = 20.625 J.
  const st = track(P(3, 1, 10)).at(0.5);
  close(st.s, 1.0825317547305482, 1e-14, 's');
  close(st.x, 0.5412658773652741, 1e-14, 'x');
  close(st.y, 2.0625, 1e-14, 'y');
  close(st.speed, 4.330127018922193, 1e-14, 'speed');
  close(st.vx, 2.1650635094610964, 1e-14, 'v_x');
  close(st.vy, -3.75, 1e-14, 'v_y');
  close(st.normal, 5, 1e-14, 'N');
  close(st.heading, -Math.PI / 3, 1e-15, 'heading');
  close(st.kinetic, 9.375, 1e-14, 'K');
  close(st.potential, 20.625, 1e-14, 'U');
  close(st.total, 30, 1e-14, 'mgh');
});

test('round the loop from h = 3R: where the cart is in the valley, on the flat, at the side and top of the loop, and at the end', () => {
  // h = 3, R = 1, g = 10, m = 1; the valley's radius is min(h, 1.5R) = 1.5. The drop is (3 − 1.5/2)/sin 60° =
  // 2.5980762 m, taken in √(2·2.5980762/8.6602540) = √0.6 = 0.7745967 s; the valley takes 0.2127454 s (Simpson's
  // rule) and the run in 1.25/√60 = 0.1613743 s, so the loop starts at 1.1487163 s at x = 1.2990381 + 1.2990381 +
  // 1.25 = 3.8480762. Round the loop takes 4R·K(√(2R/h))/√(2gh) = 4·2.0289591/√60 = 1.0477500 s (K by the AGM), at
  // the top half way round; then 1.5/√60 = 0.1936492 s to the end at x = 5.3480762, at 2.3901155 s, after
  // 2.5980762 + 1.5·π/3 + 1.25 + 2π + 1.5 = 13.2020578 m of track.
  const p = P(3, 1, 10);
  const run = track(p);
  const shape = trackShape(p);
  close(shape.pieces[0].length, 2.598076211353316, 1e-14, 'the drop');
  close(shape.loopX, 3.848076211353316, 1e-14, 'loop centre x');
  close(shape.endX, 5.348076211353316, 1e-14, 'end x');
  close(shape.length, 13.202057845327799, 1e-14, 'track length');
  // Half way round the valley, heading −30°: y = 1.5(1 − cos 30°) = 0.2009619, v² = 20(3 − y), and
  // N = 10·cos 30° + v²/1.5 = 5√3 + (20/1.5)(1.5 + 0.75√3) = 20 + 15√3 = 45.9807621 N.
  const mid = run.at(when(run, (st) => st.heading >= -Math.PI / 6, 0, 1.1));
  close(mid.y, 0.2009618943233421, 1e-9, 'y half way round the valley');
  close(mid.normal, 45.98076211353316, 1e-9, 'N half way round the valley');
  // On the flat between the valley and the loop: N = mg, v = √60.
  const flat = run.at(1.05);
  close(flat.normal, 10, 1e-14, 'N on the flat');
  close(flat.speed, 7.745966692414834, 1e-14, 'speed on the flat');
  close(flat.y, 0, 1e-15, 'on the ground');
  const start = run.at(1.148716330230978);
  close(start.x, 3.848076211353316, 1e-10, 'x where the loop starts');
  assert.ok(Math.abs(start.y) < 1e-9, `on the ground where the loop starts, not at ${start.y}`);
  // At the loop's side, φ = 90°: N = 10·(2·3 − 2 + 0) = 40 N, v = √(2·10·(3 − 1)) = √40.
  const side = run.at(when(run, (st) => st.heading >= Math.PI / 2, 1.15, 1.67));
  close(side.normal, 40, 1e-9, 'N at the side');
  close(side.speed, 6.324555320336759, 1e-9, 'speed at the side');
  close(side.y, 1, 1e-9, 'height of the side');
  const top = run.at(1.148716330230978 + 1.0477499753442803 / 2);
  close(top.x, 3.848076211353316, 1e-10, 'x at the top');
  close(top.y, 2, 1e-12, 'y at the top');
  close(top.speed, 4.47213595499958, 1e-10, 'speed at the top');
  close(top.normal, 10, 1e-10, 'N at the top');
  close(top.heading, Math.PI, 1e-10, 'upside down at the top');
  close(run.horizon, 2.390115472885629, 1e-11, 'the whole run');
  const end = run.at(run.horizon);
  close(end.x, 5.348076211353316, 1e-12, 'x at the end');
  close(end.s, 13.202057845327799, 1e-12, 's at the end');
  close(end.normal, 10, 1e-12, 'N on the flat again');
  close(end.speed, 7.745966692414834, 1e-12, 'speed on the flat again');
});

test('on the loop N = mg(2h/R − 2 + 3·cos φ), pointing at the centre of the loop', () => {
  for (const [h, R, g, m] of CASES) {
    const p = P(h, R, g, m);
    const run = track(p);
    const shape = trackShape(p);
    let seen = 0;
    for (let i = 0; i <= 300; i++) {
      const st = run.at((run.horizon * i) / 300);
      if (st.flying || st.s <= shape.loopStart || st.s >= shape.loopEnd) continue;
      seen++;
      const cos = (R - st.y) / R; // φ is measured round from the bottom
      const want = m * g * ((2 * h) / R - 2 + 3 * cos);
      assert.ok(Math.abs(st.normal - want) <= 1e-9 * m * g * (1 + (2 * h) / R), `N ${st.normal} vs ${want} at ${st.t} for ${[h, R, g, m]}`);
      close(st.nx, (shape.loopX - st.x) / R, 1e-9, 'N points at the centre (x)');
      close(st.ny, (R - st.y) / R, 1e-9, 'N points at the centre (y)');
    }
    assert.ok(seen > 20, `${seen} times on the loop for ${[h, R, g, m]}`);
  }
});

test('kinetic + potential is mgh all the way, with K = ½mv² and U = mgy, on the track and in flight', () => {
  for (const [h, R, g, m] of CASES) {
    const run = track(P(h, R, g, m));
    const start = run.at(0);
    close(start.potential, m * g * h, 1e-14, 'all potential at the start');
    close(start.kinetic, 0, 1e-15, 'at rest at the start');
    for (let i = 0; i <= 120; i++) {
      const st = run.at((run.horizon * i) / 120);
      close(st.total, m * g * h, 1e-12, `total at ${st.t} for ${[h, R, g, m]}`);
      close(st.kinetic, 0.5 * m * st.speed ** 2, 1e-12, 'K');
      close(st.potential, m * g * st.y, 1e-12, 'U');
      close(st.weight, m * g, 1e-15, 'mg');
      assert.ok(Math.abs(0.5 * m * (st.vx ** 2 + st.vy ** 2) - st.kinetic) <= 1e-12 * m * g * h, `velocity and K agree at ${st.t}`);
    }
  }
});

test('the RK4 clock agrees with energy: its speed along the track squared is 2g(h − y) to 1e-9 of 2gh', () => {
  for (const [h, R, g, m] of CASES) {
    const run = track(P(h, R, g, m));
    for (let i = 0; i <= 400; i++) {
      const st = run.at((run.horizon * i) / 400);
      if (st.flying) continue;
      assert.ok(Math.abs(st.ds ** 2 - st.speed ** 2) <= 1e-9 * 2 * g * h, `ds² ${st.ds ** 2} vs v² ${st.speed ** 2} at ${st.t} for ${[h, R, g, m]}`);
      const along = st.vx * Math.cos(st.heading) + st.vy * Math.sin(st.heading);
      if (Math.abs(st.ds) > 1e-6 * Math.sqrt(g * h)) assert.equal(Math.sign(along), Math.sign(st.ds), `the velocity points the way it moves at ${st.t}`);
    }
  }
});

test('regimes: round the loop from h = 2.5R, rolls back up to h = R (within rounding of it), leaves between', () => {
  assert.equal(regimeOf(5, 2), LOOPS);
  assert.equal(regimeOf(40, 2), LOOPS);
  assert.equal(regimeOf(5 * (1 - 1e-12), 2), LEAVES);
  assert.equal(regimeOf(2 * (1 + 1e-6), 2), LEAVES);
  assert.equal(regimeOf(2 * (1 + 1e-11), 2), LEAVES);
  assert.equal(regimeOf(2 * (1 + 1e-13), 2), ROLLS_BACK);
  assert.equal(regimeOf(2, 2), ROLLS_BACK);
  assert.equal(regimeOf(1, 2), ROLLS_BACK);
  assert.equal(energytrackSummary(P(1.01, 1, 10)).regime, LEAVES);
});

test('a hair above h = R the cart leaves at the side of the loop; the push it shows is never below zero', () => {
  // Typed h = 2.0000001 m, R = 2 m, g = 9.81 (the sliders cannot reach it): cos φ = (2 − 2h/R)/3 = −1e-7/3, so
  // φ = 90° + (1e-7/3 rad = 1.9099e-6°) = 90.0000019°, at (R + 2h)/3 = 6.0000002/3 = 2.0000000667 m, with
  // v² = 2g(h − R)/3 = 2·9.81·1e-7/3 = 6.54e-7 (v = 8.0870e-4 m/s), so it flies 4v/g = 3.2975e-4 s.
  const p = P(2.0000001, 2, 9.81);
  const s = energytrackSummary(p);
  assert.equal(s.regime, LEAVES);
  close(s.leaveAngle, 90.0000019099, 1e-11, 'φ just past the side');
  close(s.leaveHeight, 2.0000000667, 1e-10, '(R + 2h)/3');
  close(leavePoint(p).time, 3.2975e-4, 1e-4, 'a flight too short to see');
  const run = track(p);
  for (let i = 0; i <= 400; i++) {
    const st = run.at((run.horizon * i) / 400);
    assert.ok(st.normal >= 0, `N = ${st.normal} at ${st.t}`);
    assert.doesNotMatch(liveRows('energytrack', st)[2][1], /^-/, `the live N at ${st.t}`);
  }
  // Within rounding of h = R it rolls back; at the stop N = −mg(h/R − 1) ≥ −20·25·1e-13 = −5e-11 N prints as 0.
  const level = withDefaults('energytrack', { releaseHeight: 0.1 * (1 + 1e-13), loopRadius: 0.1, gravity: 25, mass: 20 });
  assert.equal(energytrackSummary(level).regime, ROLLS_BACK);
  const back = track(level);
  assert.deepEqual(liveRows('energytrack', back.at(back.horizon / 2))[2], ['Normal force N', '0 N']);
});

test('typed h a hair above R: the live push never prints below zero, also right where it leaves', () => {
  // The two guards near h = R (the roll-back band is relative to R; the leave clock stops where v turns) keep a
  // tiny negative N off the screen. 401 even samples, then 4001 in the last 0.2% of the run, where it leaves.
  const sets = [
    { loopRadius: 0.1, gravity: 25, mass: 20 },
    { loopRadius: 2, gravity: 25, mass: 20 },
    { loopRadius: 0.1, gravity: 1, mass: 0.1 },
  ];
  for (const set of sets) {
    for (const eps of [2e-12, 1e-11, 1e-9, 1e-7, 1e-6]) {
      const p = withDefaults('energytrack', { ...set, releaseHeight: set.loopRadius * (1 + eps) });
      assert.deepEqual(checkParams('energytrack', p), [], `accepted ${JSON.stringify(p)}`);
      const run = track(p);
      const H = run.horizon;
      const times = [];
      for (let i = 0; i <= 400; i++) times.push((H * i) / 400);
      const from = H * (1 - 2e-3) - leavePoint(p).time;
      for (let i = 0; i <= 4000; i++) times.push(from + ((H - from) * i) / 4000);
      for (const t of times) {
        const row = liveRows('energytrack', run.at(t))[2][1];
        assert.doesNotMatch(row, /^-/, `R ${set.loopRadius}, g ${set.gravity}, m ${set.mass}, eps ${eps}: N "${row}" at t = ${t}`);
      }
    }
  }
});

test('the release-height slider reaches 60 m: ratio 8 at R = 7.5 m is accepted', () => {
  assert.deepEqual(checkParams('energytrack', { releaseHeight: 60, loopRadius: 7.5 }), []);
});

test('a hill under half the loop radius or over 8 times it is refused, naming both params and the way out', () => {
  // R = 2 m: h = 1 m (ratio 0.5) and 16 m (ratio 8) are drawn; 0.98 m (0.49) and 16.2 m (8.1) are refused.
  assert.deepEqual(checkParams('energytrack', { releaseHeight: 1, loopRadius: 2 }), []);
  assert.deepEqual(checkParams('energytrack', { releaseHeight: 16, loopRadius: 2 }), []);
  const low = checkParams('energytrack', { releaseHeight: 0.98, loopRadius: 2 });
  assert.equal(low.length, 1);
  assert.match(low[0], /^energytrack: with a release height of 0\.98 m and a loop radius of 2 m, the hill is under half the loop's radius/);
  assert.match(low[0], /Raise releaseHeight or lower loopRadius\.$/);
  const high = checkParams('energytrack', { releaseHeight: 16.2, loopRadius: 2 });
  assert.equal(high.length, 1);
  assert.match(high[0], /^energytrack: with a release height of 16\.2 m and a loop radius of 2 m, the hill is over 8 times/);
  assert.match(high[0], /Lower releaseHeight or raise loopRadius\.$/);
  const label = (key) => SPECS.energytrack.params[key].label;
  assert.match(refuse(P(0.98, 2, 9.81), label), /Raise Release height or lower Loop radius\.$/);
  assert.match(refuse(P(16.2, 2, 9.81), label), /Lower Release height or raise Loop radius\.$/);
  // Rounding: a hair inside the ratio passes, a ten-millionth outside does not.
  assert.equal(refuse(P(0.99999999998, 2, 9.81)), null);
  assert.notEqual(refuse(P(0.9999998, 2, 9.81)), null);
  assert.equal(refuse(P(16.00000000002, 2, 9.81)), null);
  assert.notEqual(refuse(P(16.0000002, 2, 9.81)), null);
});

test('the pieces of the track join without a kink, from the release point down a 60° slope to the end of the run', () => {
  for (const [h, R] of [[3, 1], [0.5, 1], [1, 1], [16, 2], [60, 20]]) {
    const shape = trackShape(P(h, R, 10));
    const start = trackPoint(shape, 0);
    close(start.x, 0, 1e-15, 'starts above the origin');
    close(start.y, h, 1e-15, 'at the release height');
    close(start.heading, -Math.PI / 3, 1e-15, 'heading 60° down');
    for (const q of shape.pieces.slice(1)) {
      const a = trackPoint(shape, q.s0 - 1e-9 * shape.length);
      const b = trackPoint(shape, q.s0);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 2e-9 * shape.length, `no gap at s = ${q.s0}`);
      const turn = Math.abs(Math.atan2(Math.sin(a.heading - b.heading), Math.cos(a.heading - b.heading)));
      assert.ok(turn < 1e-7, `no kink at s = ${q.s0}: the heading jumps ${turn}`);
    }
    const valleyEnd = trackPoint(shape, shape.pieces[2].s0);
    close(valleyEnd.y, 0, 1e-12, 'the valley ends on the ground');
    close(valleyEnd.heading, 0, 1e-12, 'level');
    const top = trackPoint(shape, shape.loopStart + Math.PI * R);
    close(top.x, shape.loopX, 1e-12, 'the loop is a circle on the ground (x)');
    close(top.y, 2 * R, 1e-12, 'the loop is a circle on the ground (y)');
    const end = trackPoint(shape, shape.length);
    close(end.x, shape.endX, 1e-12, 'the run ends at endX');
    close(end.y, 0, 1e-12, 'on the ground');
  }
});

test('every value of the run is a finite number at every time, before the start and after the end, across the sliders', () => {
  let count = 0;
  // R = 7.5 m at ratio 8 is the top of the release height slider, 60 m.
  for (const R of [0.1, 0.35, 2, 7.5, 20]) {
    for (const ratio of [0.5, 0.8, 1, 1 + 2e-12, 1 + 2e-7, 1.5, 2.4999, 2.5, 4, 8]) {
      for (const [gravity, mass] of [[1, 0.1], [9.81, 1], [25, 20]]) {
        const params = { releaseHeight: ratio * R, loopRadius: R, gravity, mass };
        if (checkParams('energytrack', params).length > 0) continue;
        count++;
        const p = withDefaults('energytrack', params);
        const run = track(p);
        assert.ok(Number.isFinite(run.horizon) && run.horizon > 0, `horizon ${run.horizon} for ${JSON.stringify(params)}`);
        for (const value of Object.values(energytrackSummary(p))) assert.ok(value === null || typeof value === 'string' || Number.isFinite(value));
        const times = [-1, 0, run.horizon, run.horizon + 1, 1e9, ...Array.from({ length: 21 }, (_, i) => (run.horizon * i) / 20)];
        for (const t of times) {
          for (const [key, value] of Object.entries(run.at(t))) {
            assert.ok(typeof value === 'number' && Number.isFinite(value), `${key} = ${value} at t = ${t} for ${JSON.stringify(params)}`);
          }
        }
      }
    }
  }
  assert.ok(count >= 70, `${count} cases`);
});

test('before the start the run shows the start, and after the end the end', () => {
  const strip = ({ t, ...rest }) => rest;
  for (const [h, R, g, m] of CASES) {
    const run = track(P(h, R, g, m));
    assert.deepEqual(strip(run.at(-3)), strip(run.at(0)));
    assert.deepEqual(strip(run.at(run.horizon + 3)), strip(run.at(run.horizon)));
  }
});

test('the server and the page read the summary tested here, with exactly the result rows and the equation', () => {
  assert.equal(summary, energytrackSummary);
  for (const p of [P(3, 1, 10), P(2, 1, 10), P(1, 1, 10)]) {
    assert.deepEqual(Object.keys(energytrackSummary(p)).sort(), [...Object.keys(SPECS.energytrack.results), 'equation'].sort());
  }
});

test('the live readout at the start of the default run: 6 m up, at rest, N = mg·cos 60° = 4.905 N', () => {
  const rows = liveRows('energytrack', track(withDefaults('energytrack')).at(0));
  assert.deepEqual(rows, [
    ['Height', '6 m'],
    ['Speed', '0 m/s'],
    ['Normal force N', '4.905 N'],
  ]);
});

test('the description and margin notes quote the results of each regime', () => {
  const words = (p) => {
    const s = energytrackSummary(p);
    const run = track(p);
    return `${describe(p, s)} ${notes(p, s, { track: run, summary: s, horizon: run.horizon }).join(' ')}`;
  };
  const loops = words(withDefaults('energytrack'));
  for (const bit of ['6.264 m/s over the top', '9.81 N', '68.67 N, 7 times its weight', '10.85 m/s']) assert.ok(loops.includes(bit), `"${bit}" in: ${loops}`);
  const leaves = words(P(2, 1, 10, 2));
  for (const bit of ['131.8° round, 1.667 m up', 'up to 1.852 m', '0.7698 s later']) assert.ok(leaves.includes(bit), `"${bit}" in: ${leaves}`);
  const back = words(P(1, 1, 10));
  for (const bit of ['rolls back', 'after 2.984 s', '2.5R = 2.5 m']) assert.ok(back.includes(bit), `"${bit}" in: ${back}`);
});

test('at the edges of each regime the words match the numbers, and every note is at most 25 words', () => {
  const words = (p) => {
    const s = energytrackSummary(p);
    const run = track(p);
    return { describe: describe(p, s), notes: notes(p, s, { track: run, summary: s, horizon: run.horizon }) };
  };
  // h = 2.5R exactly (5 m, R = 2 m): N_top = mg(2·5/2 − 5) = 0, so the push just reaches zero, not "0 N".
  const edge = words(P(5, 2, 9.81));
  assert.ok(edge.describe.includes("over the top, where the track's push just reaches zero."), edge.describe);
  assert.equal(edge.notes[0], "From 5 m, exactly 2.5R = 5 m, it loops the loop; at the top the track's push just reaches zero.");
  // h = R (2 m, 2 m): it stops at φ = 90°, level with the centre, where N = mg·cos 90° = 0.
  assert.equal(words(P(2, 2, 9.81)).notes[0], "From 2 m, the loop's radius, the cart climbs level with the loop's centre and stops there, where the track's push is zero.");
  // h = 1.3 m, R = 2 m, 0.7 kg: it stops where cos φ = 1 − 1.3/2 = 0.35, pressed on with 0.7·9.81·0.35 = 2.40345 N.
  assert.equal(words(P(1.3, 2, 9.81, 0.7)).notes[0], "From 1.3 m, under the loop's radius, the cart climbs back to 1.3 m and stops, still pressed on the track with 2.403 N.");
  // h = 2.1 m, R = 2 m: cos φ = (2 − 2.1)/3 = −1/30, φ = 90° + asin(1/30) = 91.91°, at the side of the loop, at
  // 6.2/3 = 2.067 m; v² = 2·9.81·(0.1/3) = 0.654, v_y² = 0.654·(1 − 1/900) = 0.6532733, so the top of the fall is
  // 2.0666667 + 0.6532733/19.62 = 2.0999630 m, which prints as 2.1 m, and it lands 4·0.8082532/9.81 = 0.3296 s later.
  assert.deepEqual(words(P(2.1, 2, 9.81)).notes, [
    'From 2.1 m, below 2.5R = 5 m, the cart is too slow to loop the loop.',
    "On its way up the loop the track's push falls to zero 91.91° round, 2.067 m up, and it leaves the track.",
    'It then flies like a thrown ball, up to 2.1 m, and meets the loop again 0.3296 s later, where the run stops.',
  ]);
  // The defaults, in full: N_top = 9.81·(6 − 5) = 9.81 N; v = √117.72 = 10.85 and √39.24 = 6.264 m/s;
  // 7·9.81 = 68.67 N is 1 + 2·6/2 = 7 weights.
  assert.deepEqual(words(withDefaults('energytrack')).notes, [
    'From 6 m, above 2.5R = 5 m, it loops the loop; at the top the track still pushes down on it with 9.81 N.',
    'Its speed depends only on its height, v = √(2g(h − y)): 10.85 m/s at the bottom and 6.264 m/s at the top.',
    'On the flat the track pushes up with mg = 9.81 N; where the loop starts that jumps to 68.67 N, 7 times its weight.',
  ]);
  for (const [h, R, g, m] of CASES) {
    for (const note of words(P(h, R, g, m)).notes) assert.ok(note.split(' ').length <= 25, `${note.split(' ').length} words: ${note}`);
  }
});

test('the graphs plot N and mg, and kinetic, potential and total energy, and the bar stacks kinetic and potential, each from its own state value', () => {
  assert.deepEqual(graphs, [
    {
      title: 'Normal force against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'F', unit: 'N' },
      series: [
        { key: 'normal', label: 'N', idea: 'force' },
        { key: 'weight', label: 'mg', idea: 'force', dash: true },
      ],
    },
    {
      title: 'Energy against time',
      x: { key: 't', label: 't', unit: 's' },
      y: { label: 'E', unit: 'J' },
      series: [
        { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
        { key: 'potential', label: 'potential', idea: 'potential' },
        { key: 'total', label: 'total', idea: 'total' },
      ],
    },
  ]);
  assert.deepEqual(energy, {
    unit: 'J',
    stores: [
      { key: 'kinetic', label: 'kinetic', idea: 'kinetic' },
      { key: 'potential', label: 'potential', idea: 'potential' },
    ],
  });
  // h = 3, R = 1, g = 10, m = 1 at t = 0.5 s on the drop (worked out in the drop test): N = 10·cos 60° = 5 N,
  // mg = 10 N, K = ½·1·4.3301270² = 9.375 J, U = 10·2.0625 = 20.625 J, total 30 J. The five differ, so a curve or a
  // part of the bar that reads another key shows the wrong number.
  const st = track(P(3, 1, 10)).at(0.5);
  const want = { N: 5, mg: 10, kinetic: 9.375, potential: 20.625, total: 30 };
  for (const g of graphs) {
    close(st[g.x.key], 0.5, 1e-15, `${g.title}: time`);
    for (const series of g.series) close(st[series.key], want[series.label], 1e-14, `${g.title}: ${series.label}`);
  }
  for (const store of energy.stores) close(st[store.key], want[store.label], 1e-14, `energy bar: ${store.label}`);
});

test('the live readout while the cart runs down the drop and while it flies', () => {
  // On the drop at t = 0.5 s (h = 3, R = 1, g = 10, m = 1): y = 2.0625 m, speed 4.3301270 m/s (v_x is only
  // 2.1650635), N = 5 N.
  assert.deepEqual(liveRows('energytrack', track(P(3, 1, 10)).at(0.5)), [
    ['Height', '2.063 m'],
    ['Speed', '4.33 m/s'],
    ['Normal force N', '5 N'],
  ]);
  // At the top of its fall (h = 2, R = 1, g = 10, m = 2), v_y/g = 0.1924501 s after it leaves at 1.5314894 s:
  // y = 50/27 = 1.8518519 m, speed √(2·10·(2 − 50/27)) = √(80/27) = 1.7213259 m/s (v_x is −1.7213259), no push.
  assert.deepEqual(liveRows('energytrack', track(P(2, 1, 10, 2)).at(1.5314894483045782 + 0.19245008972987527)), [
    ['Height', '1.852 m'],
    ['Speed', '1.721 m/s'],
    ['Normal force N', '0 N'],
  ]);
});

test('in flight v_x keeps its leave value and v_y falls at g: the heading goes from φ through π to −φ', () => {
  // h = 2, R = 1, g = 10, m = 2: it leaves at φ = acos(−2/3) = 2.3005240 rad with v_x = −(2/3)·√(20/3) =
  // −1.7213259 and v_y = (√5/3)·√(20/3) = 1.9245009 m/s, and flies 4v_y/g = 0.7698004 s. A quarter of the way it
  // tops out (v_y = 0, heading ±π); half way v_y = −1.9245009 and the heading is −(π − atan(1.9245009/1.7213259)) =
  // −(π − atan(√5/2)) = −(3.1415927 − 0.8410687) = −2.3005240 = −φ; where it lands v_y = 1.9245009 − 10·0.7698004
  // = −5.7735027 = −10/√3.
  const run = track(P(2, 1, 10, 2));
  const flight = 0.769800358919501;
  const left = run.horizon - flight;
  for (let i = 1; i <= 40; i++) {
    const st = run.at(left + (flight * i) / 40);
    assert.equal(st.flying, 1);
    close(st.vx, -1.7213259316477407, 1e-13, `v_x ${i}/40 of the way`);
  }
  const apex = run.at(left + flight / 4);
  close(Math.cos(apex.heading), -1, 1e-12, 'heading ±π at the top of the fall');
  const half = run.at(left + flight / 2);
  close(half.vy, -1.9245008972987527, 1e-12, 'v_y half way');
  close(half.heading, -2.300523983021863, 1e-12, 'heading −φ half way');
  const end = run.at(run.horizon);
  close(end.vy, -5.773502691896258, 1e-12, 'v_y where it lands');
});

test('the tool result states the equation and the refusal rule word for word', () => {
  assert.equal(energytrackSummary(withDefaults('energytrack')).equation, 'v = √(2g(h − y)),   N = m(g·cos θ + v²/r),   round the loop when h ≥ 2.5R');
  assert.equal(SPECS.energytrack.rules, 'energytrack is also rejected when releaseHeight is less than 0.5 or more than 8 times loopRadius, since the hill or the loop would be too small to see.');
});

test('the results as the page and the tool print them, with the push at the bottom in weights', () => {
  // Defaults: √117.72 = 10.85 m/s, √39.24 = 6.264 m/s, 7·9.81 = 68.67 N = 1 + 2·6/2 = 7 weights, N_top 9.81 N, top 2R.
  assert.deepEqual(resultRows('energytrack', energytrackSummary(withDefaults('energytrack'))), [
    ['What happens', 'goes round the loop'],
    ['Least release height to loop (2.5R)', '5 m'],
    ['Speed at the bottom', '10.85 m/s'],
    ['Speed at the top of the loop', '6.264 m/s'],
    ['Normal force at the bottom of the loop', '68.67 N'],
    ['Normal force at the bottom ÷ weight', '7'],
    ['Normal force at the top of the loop', '9.81 N'],
    ['Leaves the track at (from the bottom)', 'stays on the track'],
    ['Height where it leaves', 'stays on the track'],
    ['Highest point in the loop', '4 m'],
  ]);
  // h = 2, R = 1, g = 10, m = 2: √40 = 6.325 m/s, 2·10·5 = 100 N = 1 + 2·2/1 = 5 weights, φ = 131.81°, 5/3 m, 50/27 m.
  assert.deepEqual(resultRows('energytrack', energytrackSummary(P(2, 1, 10, 2))), [
    ['What happens', 'leaves the track'],
    ['Least release height to loop (2.5R)', '2.5 m'],
    ['Speed at the bottom', '6.325 m/s'],
    ['Speed at the top of the loop', 'never gets there'],
    ['Normal force at the bottom of the loop', '100 N'],
    ['Normal force at the bottom ÷ weight', '5'],
    ['Normal force at the top of the loop', 'never gets there'],
    ['Leaves the track at (from the bottom)', '131.8°'],
    ['Height where it leaves', '1.667 m'],
    ['Highest point in the loop', '1.852 m'],
  ]);
  close(energytrackSummary(P(16, 2, 25, 20)).bottomRatio, 17, 1e-15, 'h = 8R: 1 + 2·8');
  close(energytrackSummary(P(1, 1, 10)).bottomRatio, 3, 1e-15, 'h = R: 1 + 2·1');
  close(energytrackSummary(P(0.5, 1, 10)).bottomRatio, 2, 1e-15, 'h = R/2: 1 + 2·0.5');
});

// ---- The lesson and the cheat sheet ----

const asked = (params, id) => lesson('energytrack', params).find((q) => q.id === id);

test('the loop lesson answers from the physics at the defaults', () => {
  // h = 6 m, R = 2 m, 1 kg, g = 9.81. Twice the mass: still √(2·9.81·6) = 10.85 m/s. From 4.5 m, under 2.5R = 5 m
  // but over 2R = 4 m, it falls off where cos φ = (2 − 2·4.5/2)/3 = −5/6: φ = 146.4°, at R·(1 + 5/6) = 3.667 m.
  // A loop of 4 m: N = mg(2h/R + 1) goes from 9.81·7 = 68.67 N to 9.81·4 = 39.24 N.
  assert.deepEqual(lesson('energytrack').map((q) => [q.id, q.answer]), [['heavier', 'same'], ['lower', 'leaves'], ['bigger', 'down']]);
  assert.match(asked({}, 'heavier').explain, /^It reaches the ground at 10\.85 m\/s before and 10\.85 m\/s after\./);
  assert.match(asked({}, 'lower').explain, /^Let go from 4\.5 m instead of 6 m, it is below 2\.5R = 5 m, even though that is higher than the top of the loop \(4 m\)\. .* 146\.4° round, 3\.667 m up/);
  assert.match(asked({}, 'bigger').explain, /^The push at the bottom went from 68\.67 N to 39\.24 N\. The cart still arrives at 10\.85 m\/s/);
  // Each question in full. The 10.85 m/s is the speed on the ground, where the loop starts, not at the foot of the
  // 60° drop, which is 1.5 m up.
  assert.deepEqual(
    lesson('energytrack').map((q) => [q.ask, q.about, q.options, q.answer, q.changes, q.explain]),
    [
      ['Use a cart twice as heavy.', 'Its speed at the bottom, on the ground…', [['up', 'goes up'], ['same', 'stays the same'], ['down', 'goes down']], 'same', [{ key: 'mass', from: 1, to: 2 }], 'It reaches the ground at 10.85 m/s before and 10.85 m/s after. Twice the mass gets twice the energy from falling the same height but has twice the mass to speed up, so v = √(2gh) has no mass in it.'],
      ['Let it go from three quarters of the height.', 'Going round the loop, the cart…', [['loops', 'makes it all the way round'], ['leaves', 'falls off the track'], ['rolls', 'rolls back down']], 'leaves', [{ key: 'releaseHeight', from: 6, to: 4.5 }], 'Let go from 4.5 m instead of 6 m, it is below 2.5R = 5 m, even though that is higher than the top of the loop (4 m). On its way up the loop it gets too slow for the track to keep pushing: the push falls to zero 146.4° round, 3.667 m up, and it falls off.'],
      ['Make the loop twice as big.', "At the bottom of the loop, the track's push on the cart…", [['up', 'gets bigger'], ['same', 'stays the same'], ['down', 'gets smaller']], 'down', [{ key: 'loopRadius', from: 2, to: 4 }], 'The push at the bottom went from 68.67 N to 39.24 N. The cart still arrives at 10.85 m/s, but a wider loop bends its path less sharply, so the track has less turning to do: N = m·(g + v²/R).'],
    ],
  );
});

test('the loop lesson answers from the physics at other settings', () => {
  // h = 10 m, R = 2.5 m, 2 kg, g = 1.62: the bottom speed stays √(2·1.62·10) = 5.692 m/s; from 7.5 m, over 2.5R =
  // 6.25 m, it loops at √(2·1.62·(7.5 − 5)) = 2.846 m/s at the top; N at the bottom 3.24·(8 + 1) = 29.16 N falls to
  // 3.24·(4 + 1) = 16.2 N.
  const p = { releaseHeight: 10, loopRadius: 2.5, mass: 2, gravity: 1.62 };
  assert.deepEqual(lesson('energytrack', p).map((q) => [q.id, q.answer]), [['heavier', 'same'], ['lower', 'loops'], ['bigger', 'down']]);
  assert.match(asked(p, 'heavier').explain, /^It reaches the ground at 5\.692 m\/s before and 5\.692 m\/s after\./);
  assert.match(asked(p, 'lower').explain, /^Let go from 7\.5 m instead of 10 m, it is still at least 2\.5R = 6\.25 m up, so it is going 2\.846 m\/s at the top/);
  assert.match(asked(p, 'bigger').explain, /^The push at the bottom went from 29\.16 N to 16\.2 N\./);
  // From h = R = 2 m, three quarters is 1.5 m: no higher than the loop's middle, so it rolls back.
  assert.equal(asked({ releaseHeight: 2, loopRadius: 2 }, 'lower').answer, 'rolls');
  assert.match(asked({ releaseHeight: 2, loopRadius: 2 }, 'lower').explain, /^Let go from 1\.5 m instead of 2 m, it is no higher than the middle of the loop \(R = 2 m\)\./);
  // A 12 m loop doubled is off the slider. From 1 m beside a 1.8 m loop, 0.8 m is under half the radius, which is
  // refused as too small to see.
  assert.equal(asked({ releaseHeight: 30, loopRadius: 12 }, 'bigger'), undefined);
  assert.equal(asked({ releaseHeight: 1, loopRadius: 1.8 }, 'lower'), undefined);
});

test('the loop cheat sheet works its example from the physics module', () => {
  // Defaults: 2.5R = 5 m; at the top v = √(2·9.81·(6 − 4)) = 6.264 m/s and N = 9.81·(6 − 5) = 9.81 N.
  const p = withDefaults('energytrack');
  assert.deepEqual(sheet.example(p, summary(p)), [
    'A 1 kg cart is let go from 6 m above the bottom of a loop of radius 2 m, with g = 9.81 m/s². Does it get round, and how hard does the track push at the top?',
    'It needs h ≥ 2.5R = 5 m, and 6 m is enough.',
    'At the top, y = 2R = 4 m: v = √(2g(h − 2R)) = 6.264 m/s.',
    'N_top = m·g·(2h/R − 5) = 9.81 N.',
  ]);
});

test('the loop cheat sheet gives each symbol its unit, and the model lists what it leaves out', () => {
  assert.deepEqual(sheet.symbols.map(([s, , u]) => [s, u]), [['v', 'm/s'], ['g', 'm/s²'], ['h', 'm'], ['y', 'm'], ['N', 'N'], ['m', 'kg'], ['θ', 'rad'], ['r', 'm'], ['N_top', 'N'], ['R', 'm']]);
  assert.equal(assumptions.length, 4);
  assert.equal(assumptions[0], 'The cart is a point: its size and its wheels are left out.');
});

// The scene drawn with a kit that draws nothing but keeps what goes on the paper, as [what, ...its arguments].
function paperOf(p) {
  const any = new Proxy(function () {}, { get: () => any, apply: () => any });
  const drawn = [];
  const paper = new Proxy({}, { get: (_, what) => (...args) => (drawn.push([what, ...args]), any) });
  const fig = new Proxy({ paper, unit: 0.01 }, { get: (t, key) => (key in t ? t[key] : any) });
  const run = track(p);
  build({ figure: () => fig }, p, { track: run, summary: summary(p), horizon: run.horizon });
  return drawn;
}

test('θ in N = m(g·cos θ + v²/r) is how far the direction of travel has turned, π at the top, and the figure calls it θ', () => {
  // Defaults: at the top v² = 2·9.81·(6 − 4) = 39.24 m²/s², so N = 1·(9.81·cos π + 39.24/2) = 9.81 N. Read as the
  // track's slope, θ would be 0 there and N would come out 29.43 N.
  assert.deepEqual(sheet.symbols[6], ['θ', "how far the cart's direction of travel has turned from level: on the loop it is how far round the cart is, 0 at the bottom, π/2 (90°) at the side and π (180°) at the top", 'rad']);
  const p = withDefaults('energytrack');
  close(energytrackSummary(p).topNormal, 9.81, 1e-12, 'N at the top');
  // All the way round, with θ the direction of the velocity and r = R. The push's scale is mg(2h/R + 1) = 68.67 N.
  const run = track(p);
  const shape = trackShape(p);
  let seen = 0;
  for (let i = 0; i <= 300; i++) {
    const st = run.at((run.horizon * i) / 300);
    if (st.flying || st.s <= shape.loopStart || st.s >= shape.loopEnd) continue;
    seen++;
    const want = 1 * (9.81 * Math.cos(Math.atan2(st.vy, st.vx)) + st.speed ** 2 / 2);
    assert.ok(Math.abs(st.normal - want) <= 1e-9 * 68.67, `N ${st.normal} vs ${want} at ${st.t} s`);
  }
  assert.ok(seen > 20, `${seen} times on the loop`);
  // From 6 m beside a 4 m loop it leaves where cos θ = (2 − 2·6/4)/3 = −1/3, θ = 109.47°: the figure names it θ too.
  const angles = paperOf(P(6, 4, 9.81)).filter(([what]) => what === 'angle').map((args) => args.at(-1));
  assert.deepEqual(angles, ['θ = 109.5°']);
});

test("the 'falls off' verdict says the cart slows on its way up the loop, not near the top: from 2.1 m it leaves at the side", () => {
  // h = 2.8 m, R = 2 m: three quarters is 2.1 m, between R and 2.5R = 5 m and under 2R = 4 m, so no 'higher than the
  // top'. cos θ = (2 − 2·2.1/2)/3 = −1/30, so θ = 91.91°, at R·(1 + 1/30) = 2.067 m: just above the loop's middle.
  const q = asked({ releaseHeight: 2.8, loopRadius: 2 }, 'lower');
  assert.equal(q.answer, 'leaves');
  assert.equal(q.explain, 'Let go from 2.1 m instead of 2.8 m, it is below 2.5R = 5 m. On its way up the loop it gets too slow for the track to keep pushing: the push falls to zero 91.91° round, 2.067 m up, and it falls off.');
});

test("at exactly 2.5R the 'lower' verdict says the cart only just gets round: the push at the top is zero", () => {
  // h = 2 m, R = 0.6 m: three quarters is 1.5 m = 2.5R. At the top v = √(2·9.81·(1.5 − 1.2)) = 2.426 m/s and
  // N = mg(2·1.5/0.6 − 5) = 0.
  const q = asked({ releaseHeight: 2, loopRadius: 0.6 }, 'lower');
  assert.equal(q.answer, 'loops');
  assert.equal(q.explain, "Let go from 1.5 m instead of 2 m, it is still at least 2.5R = 1.5 m up, so it is going 2.426 m/s at the top, only just fast enough: the track's push falls to zero there.");
  // From 6.7 m beside a 2 m loop the slider lands on 5 m = 2.5R: at the top v = √(2·9.81·(5 − 4)) = 4.429 m/s.
  const lower = questions.find((x) => x.id === 'lower');
  assert.equal(lower.outcome(P(6.7, 2, 9.81), P(5, 2, 9.81)).explain, "Let go from 5 m instead of 6.7 m, it is still at least 2.5R = 5 m up, so it is going 4.429 m/s at the top, only just fast enough: the track's push falls to zero there.");
});

test("'lower' is not asked where the slider's step lands across 2.5R or R from exactly three quarters", () => {
  // h = 1.8 m, R = 0.55 m: three quarters is 1.35 m, under 2.5R = 1.375 m, so it falls off; the 0.1 m steps land on
  // 1.4 m, which loops. A student who works from three quarters would be marked wrong.
  const lower = questions.find((x) => x.id === 'lower');
  assert.equal(lower.outcome(P(1.8, 0.55, 9.81), P(1.4, 0.55, 9.81)), null);
  // h = 6.66 m, R = 2 m: three quarters is 4.995 m, under 2.5R = 5 m; the step lands on 5 m, only 0.3% of the change
  // away, so only the regime keeps it from being asked.
  assert.equal(asked({ releaseHeight: 6.66, loopRadius: 2 }, 'lower'), undefined);
  // h = 4.01 m, R = 3 m: three quarters is 3.0075 m, over R, so it falls off; the step lands on 3 m = R, where it
  // rolls back, 0.75% of the change away.
  assert.equal(asked({ releaseHeight: 4.01, loopRadius: 3 }, 'lower'), undefined);
  // Where the step lands in the same regime it is still asked: 2.8 m to 2.1 m, and the defaults, 6 m to 4.5 m.
  assert.equal(asked({ releaseHeight: 2.8, loopRadius: 2 }, 'lower').answer, 'leaves');
  assert.equal(asked({}, 'lower').answer, 'leaves');
});

test("'lower' leaves out 'higher than the top of the loop' where the step lands on the top, and 'heavier' names the factor played", () => {
  // Three quarters of 33.1 m is 24.825 m, which plays as the step 24.8 m: level with the top of a 12.4 m loop, 2R.
  const lower = asked({ releaseHeight: 33.1, loopRadius: 12.4, mass: 17.5, gravity: 1.26 }, 'lower');
  assert.equal(lower.changes[0].to, 24.8);
  assert.ok(!lower.explain.includes('higher than the top'), lower.explain);
  // 2.01 kg asked twice as heavy plays the step 4 kg, 1.99 times. v = √(2gh) = √(2·9.81·6) = 10.85 m/s both times.
  assert.equal(asked({ mass: 2.01 }, 'heavier').explain, 'It reaches the ground at 10.85 m/s before and 10.85 m/s after. 1.99 times the mass gets 1.99 times the energy from falling the same height but has 1.99 times the mass to speed up, so v = √(2gh) has no mass in it.');
});
