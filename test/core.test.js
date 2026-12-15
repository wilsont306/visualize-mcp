import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SPECS, TEMPLATES, catalog, checkParams, get, resultRows, withDefaults } from '../src/registry.js';
import { formatNumber, round, typeset } from '../src/core/format.js';
import { IDEAS, ideaRules } from '../src/page/palette.js';
import { rk4Step } from '../src/core/rk4.js';

const close = (a, b, rel, msg) => {
  const tol = Math.max(Math.abs(b) * rel, 1e-12);
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (tol ${tol})`);
};

// The summary the server prints and the page's Result card shows, for a template and its params.
const summaryOf = (template, params) => get(template).physics.summary(withDefaults(template, params));

test('checkParams flags out-of-range values and unknown names', () => {
  assert.deepEqual(checkParams('spring', {}), []);
  assert.equal(checkParams('spring', { mass: 1000 }).length, 1);
  const typo = checkParams('spring', { lenght: 2 });
  assert.equal(typo.length, 1);
  assert.match(typo[0], /"lenght" does not apply/);
  assert.match(checkParams('nope', {})[0], /^unknown template/);
});

test('checkParams treats inherited names as unknown, not as templates or params', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const problems = checkParams(name, {});
    assert.equal(problems.length, 1, `template ${name}`);
    assert.match(problems[0], /^unknown template/);
    const inherited = checkParams('spring', { [name]: 1 });
    assert.match(inherited[0], /does not apply to spring/, `param ${name}`);
  }
});

test('refusals can name params by their slider labels, as the page does', () => {
  const byLabel = (template) => (key) => `"${SPECS[template].params[key].label}"`;
  assert.match(
    checkParams('orbit', { centralMass: 1, orbitRadius: 7000, speedRatio: 0.5 }, byLabel('orbit'))[0],
    /Raise "Start radius \(from centre\)" or "Speed \/ circular speed", or lower "Central mass"\.$/,
  );
  assert.deepEqual(checkParams('spring', { mass: 0 }, byLabel('spring')), ['"Mass" must be between 0.1 and 20']);
  assert.match(checkParams('projectile', { launchAngle: 0 }, byLabel('projectile'))[0], /Raise "Launch angle" or "Launch height"\.$/);
});

test('numbers print with 4 significant figures, and rounding noise around zero prints as 0', () => {
  assert.equal(formatNumber(7545.777), '7546');
  assert.equal(formatNumber(0.6), '0.6');
  assert.equal(formatNumber(-28469750), '-2.85e+7');
  assert.equal(formatNumber(0.0005), '5.00e-4');
  assert.equal(formatNumber(-3.6e-12), '0');
  assert.equal(formatNumber(Number.NaN), '—');
  // A tie rounds up, as on paper, though 14.715, g·sin 30°/2 = 2.4525 and 1.2345 are stored just under it; just under a
  // tie rounds down. The percentages and 2-figure numbers round the same way.
  const ties = [14.715, 9.81 * 1.5, (9.81 * Math.sin(Math.PI / 6)) / 2, -14.715, 1.2345, 14.714999];
  assert.deepEqual(ties.map((v) => formatNumber(v)), ['14.72', '14.72', '2.453', '-14.72', '1.235', '14.71']);
  assert.deepEqual([0.145 * 100, 14.49, 0.0145 * 1000, 49.5].map((v) => round(v, 2)), [15, 14, 15, 50]);
});

test('a value under a millionth of its scale prints as 0, so noise beside a large quantity does not flicker', () => {
  // A circular orbit's height energy is noise of about 7.45e-9 J/kg beside 2.85e7 J/kg; a millionth of 2.85e7 is 28.5.
  assert.equal(formatNumber(7.45e-9, 2.85e7), '0');
  assert.equal(formatNumber(28.4, 2.85e7), '0');
  assert.equal(formatNumber(28.5, 2.85e7), '28.5');
  assert.equal(formatNumber(-28.5, 2.85e7), '-28.5');
  assert.equal(formatNumber(7.45e-9), '7.45e-9', 'with no scale only the absolute cut-off applies');
});

test('the page typesets numbers: a minus sign before a negative number, and a power of ten for e-notation', () => {
  assert.equal(typeset('-2.85e+7 J/kg'), '−2.85 × 10⁷ J/kg');
  assert.equal(typeset('5.00e-4 s'), '5.00 × 10⁻⁴ s');
  assert.equal(typeset('x = -0.5 m, from -2 to 2'), 'x = −0.5 m, from −2 to 2');
  assert.equal(typeset('mass-spring, 1-2, e = 0.8, v′_A'), 'mass-spring, 1-2, e = 0.8, v′_A', 'words, ranges and names stay as written');
});

test('each live row is rounded against the largest size its unit reaches over the run', () => {
  // Collision defaults: A (2 kg, 3 m/s) meets B (1 kg, −1 m/s) with e = 0.8. Momentum 5 = 2·v′A + v′B and
  // v′B − v′A = 0.8·4 = 3.2 give v′A = 0.6 and v′B = 3.8, so both velocity rows (one unit, m/s) share the scale 3.8.
  const scales = catalog.liveScales('collision', get('collision').physics.track(withDefaults('collision')));
  close(scales.v1, 3.8, 1e-12, 'v1');
  close(scales.v2, 3.8, 1e-12, 'v2');
  close(scales.momentum, 5, 1e-12, 'momentum');
});

test('the idea colours are named once, in palette.js, which gives the page one rule per idea', async () => {
  const rules = ideaRules().split('\n');
  assert.equal(rules.length, Object.keys(IDEAS).length);
  assert.equal(rules[Object.keys(IDEAS).indexOf('kinetic')], '[data-idea="kinetic"] { --idea: var(--kinetic); --idea-text: var(--kinetic-text); }');
  const page = await readFile(new URL('../src/page/page.html', import.meta.url), 'utf8');
  assert.equal(page.match(/\[data-idea="[a-z]+"\]\s*\{\s*--idea:/g), null, 'page.html names no idea colour itself');
});

test('every summary value has one row in the shared table, so it always prints with a label and unit', () => {
  for (const template of TEMPLATES) {
    const keys = Object.keys(summaryOf(template)).filter((k) => k !== 'equation');
    assert.deepEqual(Object.keys(SPECS[template].results).sort(), keys.sort(), template);
  }
  // At e = 1 the energy lost is rounding noise (about −3.6e-12 J here) and prints as 0.
  const elastic = summaryOf('collision', { restitution: 1, mass1: 0.1, mass2: 100, velocity1: 20, velocity2: -20 });
  assert.equal(Object.fromEntries(resultRows('collision', elastic))['Kinetic energy lost'], '0 J');
  const orbit = Object.fromEntries(resultRows('orbit', summaryOf('orbit', { centralMass: 1, orbitRadius: 7000, speedRatio: 1 })));
  assert.equal(orbit['Circular speed'], '7546 m/s');
  assert.equal(orbit['Energy per kg'], '-2.85e+7 J/kg');
  assert.equal(orbit.Eccentricity, '0');
  const apart = Object.fromEntries(resultRows('collision', summaryOf('collision', { velocity1: 1, velocity2: 2 })));
  assert.equal(apart['Collision happens'], 'no');
  assert.equal(apart['Contact at'], 'no contact');
  const over = Object.fromEntries(resultRows('spring', summaryOf('spring', { damping: 8 })));
  assert.equal(over['Period (one swing)'], 'none (not underdamped)');
  assert.equal(over.Regime, 'overdamped');
});

// ---- Shared code added with the template folders ----

test('a param that is not a finite number is out of range', () => {
  // A null is given, not missing: the server's schema refuses it, so the page must not draw it with the default.
  for (const mass of [Number.NaN, Number.POSITIVE_INFINITY, '2', null]) {
    assert.deepEqual(checkParams('spring', { mass }), ['mass must be between 0.1 and 20'], `mass ${String(mass)}`);
  }
  assert.deepEqual(checkParams('spring', { mass: undefined }), [], 'a param left undefined takes its default');
});

test('a template’s own refusal is checked only once every param is in range', () => {
  // A flat launch from below the ground: only the range is reported, not also that it never leaves the ground.
  assert.deepEqual(checkParams('projectile', { launchAngle: 0, height: -0.5 }), ['height must be between 0 and 100']);
  // Twice the circular speed escapes, so the orbit has no perigee to check; only the range is reported.
  assert.deepEqual(checkParams('orbit', { centralMass: 1, orbitRadius: 7000, speedRatio: 2 }), ['speedRatio must be between 0.5 and 1.3']);
});

test('withDefaults fills in the missing params, keeps the given ones, a 0 included, and drops unknown names', () => {
  assert.deepEqual(withDefaults('spring'), { mass: 1, stiffness: 4, damping: 0.2, displacement: 0.5, velocity: 0 });
  assert.deepEqual(withDefaults('projectile', { launchAngle: 0, height: 45, lenght: 2 }), { speed: 20, launchAngle: 0, height: 45, gravity: 9.81 });
  for (const template of TEMPLATES) {
    const p = withDefaults(template);
    assert.deepEqual(Object.keys(p), Object.keys(SPECS[template].params), template);
    for (const [name, s] of Object.entries(SPECS[template].params)) assert.equal(p[name], s.def, `${template} ${name}`);
  }
});

test('one RK4 step of a linear system is its Taylor series to the h⁴ term', () => {
  // y′ = λ·y: one step is y·(1 + λh + (λh)²/2 + (λh)³/6 + (λh)⁴/24), exactly, for any step.
  for (const [lambda, h] of [[1, 0.5], [-2, 0.1], [3, 1]]) {
    const z = lambda * h;
    const [y] = rk4Step([2], h, ([v]) => [lambda * v]);
    close(y, 2 * (1 + z + z ** 2 / 2 + z ** 3 / 6 + z ** 4 / 24), 1e-15, `λ = ${lambda}, h = ${h}`);
  }
  // x″ = −x from x = 1 at rest: one step of h gives x = 1 − h²/2 + h⁴/24 and v = −h + h³/6.
  const y0 = [1, 0];
  const [x, v] = rk4Step(y0, 0.5, ([x, v]) => [v, -x]);
  close(x, 1 - 0.5 ** 2 / 2 + 0.5 ** 4 / 24, 1e-15, 'x after one step');
  close(v, -0.5 + 0.5 ** 3 / 6, 1e-15, 'v after one step');
  assert.deepEqual(y0, [1, 0], 'the start state is left as it was');
});
