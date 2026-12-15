import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPECS, TEMPLATES, checkParams, get, lesson, sheet, withDefaults } from '../src/registry.js';
import { percent, trend } from '../src/core/lesson.js';

test('trend reads up, down and same, and has no answer for a change too small to see', () => {
  assert.equal(trend(2, 3), 'up');
  assert.equal(trend(3, 2), 'down');
  assert.equal(trend(2, 2), 'same');
  // Rounding noise is the same; 1% is too small to call; 3% is not.
  assert.equal(trend(5, 5 + 1e-14), 'same');
  assert.equal(trend(100, 101), null);
  assert.equal(trend(100, 97), 'down');
  assert.equal(trend(100, 97.5), 'down'); // 2.5% is a clear change
  // Two values near 0 compared on their scale: noise is the same, a real move is not.
  assert.equal(trend(1e-16, -2e-16, { scale: 5 }), 'same');
  assert.equal(trend(0, 0.5, { scale: 5 }), 'up');
  assert.equal(trend(0, 0.05, { scale: 5 }), null);
  // No number, no answer.
  assert.equal(trend(null, 2), null);
  assert.equal(trend(2, NaN), null);
  // With no scale, small values are measured against themselves: 0.03 to 0.032 is 2/32 = 6.25% of 0.032, a clear
  // rise, though it is only 0.2% of 1 (atwood's 0.03031 to 0.03196 m/s² is such a case).
  assert.equal(trend(0.03, 0.032), 'up');
});

test('percent gives a change to 2 significant figures', () => {
  assert.equal(percent(2.886, 3.045), 5.5);
  assert.equal(percent(4, 3), 25);
});

test('every template asks 2 or 3 questions, and all of them have a clear answer at its defaults', () => {
  for (const t of TEMPLATES) {
    const posed = lesson(t);
    const written = get(t).physics.lesson;
    assert.ok(written.length >= 2 && written.length <= 3, t);
    assert.deepEqual(posed.map((q) => q.id), written.map((q) => q.id), `${t}: every question is posed at the defaults`);
    // Each is posed in its own words, with its own options.
    for (const [i, q] of posed.entries()) {
      assert.deepEqual([q.ask, q.about, q.options], [written[i].ask, written[i].about, Object.entries(written[i].options)], `${t}/${q.id}`);
    }
  }
});

test('each posed question changes params within their sliders, to a scene that is not refused, and answers with one of its options', () => {
  for (const t of TEMPLATES) {
    const before = withDefaults(t);
    for (const q of lesson(t)) {
      const where = `${t}/${q.id}`;
      assert.deepEqual(q.before, before, where);
      assert.ok(q.changes.length > 0, where);
      for (const c of q.changes) {
        const s = SPECS[t].params[c.key];
        assert.ok(s, `${where}: ${c.key} is a param`);
        assert.equal(c.from, before[c.key], where);
        assert.notEqual(c.to, c.from, where);
        assert.ok(c.to >= s.min && c.to <= s.max, `${where}: ${c.key} = ${c.to} is on the slider`);
        assert.equal(c.to, q.after[c.key], where);
      }
      assert.deepEqual(checkParams(t, q.after), [], where);
      assert.ok(q.options.some(([key]) => key === q.answer), `${where}: ${q.answer} is an option`);
      assert.ok(q.options.every(([, label]) => typeof label === 'string' && label.length > 0), where);
      assert.match(q.ask, /\S/, where);
      assert.match(q.about, /…$/, `${where}: the about line ends where an option finishes it`);
      // The explanation quotes the physics' numbers.
      assert.match(q.explain, /\d/, where);
    }
  }
});

test('every template lists what its model leaves out, and its cheat sheet works an example from the defaults', () => {
  for (const t of TEMPLATES) {
    const { physics, scene } = get(t);
    assert.ok(physics.assumptions.length > 0 && physics.assumptions.every((a) => /\S/.test(a)), t);
    // Lab notes show these as plain text, where C_d would print with its underscore.
    for (const a of physics.assumptions) assert.doesNotMatch(a, /_/, `${t}: write Cd, not C_d, in "${a}"`);
    const p = withDefaults(t);
    const lines = scene.sheet.example(p, physics.summary(p));
    assert.ok(lines.length >= 2, t);
    assert.match(lines[0], /\?$/, `${t}: the example starts with its question`);
    assert.ok(lines.slice(1).every((line) => /\d/.test(line)), `${t}: each working line has numbers`);
    assert.equal(scene.sheet.mistakes.length, 2, `${t}: two common mistakes`);
    for (const [symbol, meaning, unit] of scene.sheet.symbols) {
      assert.ok(symbol && meaning && typeof unit === 'string', `${t}: ${symbol}`);
    }
  }
});

test('a cheat sheet holds its template’s own formula, symbols, assumptions and mistakes, and the equation at the defaults', () => {
  for (const t of TEMPLATES) {
    const { physics, scene } = get(t);
    const p = withDefaults(t);
    const s = physics.summary(p);
    assert.deepEqual(
      sheet(t),
      { title: SPECS[t].title, formula: scene.formula, equation: s.equation, symbols: scene.sheet.symbols, assumptions: physics.assumptions, example: scene.sheet.example(p, s), mistakes: scene.sheet.mistakes },
      t,
    );
  }
});

test('in every formula sin, cos and tan have a thin space or a bracket on each side, as MathML Core sets none there', () => {
  const SPACE = '<mspace width="0.17em"/>';
  for (const t of TEMPLATES) {
    const { formula } = get(t).scene;
    // An entity such as &ApplyFunction; would hide a character from the checks below.
    assert.ok(!formula.includes('&'), `${t}: write each character itself, not as an entity`);
    const names = [...formula.matchAll(/<mi>(\w+)<\/mi><mo>\u2061<\/mo>/g)];
    assert.equal(names.length, formula.split('\u2061').length - 1, `${t}: each U+2061 follows a function name in <mi>`);
    for (const { 0: m, 1: name, index } of names) {
      // A visible operator sets its own space; the invisible ones (U+2061 to U+2064) and a zero-width space set none,
      // and nor does an mspace with no width.
      const spaced = /(<mspace width="\d*\.?\d*[1-9]\d*em"\/>|<mo[^>]*>[^<&\u200b\u2061-\u2064]+<\/mo>|<mtd>|<mrow>)$/;
      assert.match(formula.slice(0, index), spaced, `${t}: put ${SPACE} before ${name}`);
      const after = formula.slice(index + m.length);
      assert.ok([SPACE, '<mo stretchy="false">(', '<mrow><mo>(</mo>'].some((s) => after.startsWith(s)), `${t}: put ${SPACE} after ${name}'s U+2061`);
    }
  }
});

test("each template's equation writes a rate of change as d²x/dt², not with primes", () => {
  for (const t of TEMPLATES) {
    const { equation } = get(t).physics.summary(withDefaults(t));
    // ′ before a subscript marks a velocity after a crash (v′_A); x'' or x″ for a second derivative reads as "x after".
    // The class takes each look-alike: ' ’ ʹ ″ ‴ ⁗.
    assert.doesNotMatch(equation, /['’ʹ″‴⁗]|′(?!_)/, `${t}: write d²x/dt², not x'', in "${equation}"`);
  }
});

test("a lesson question plays its slider's step when that lands within 1% of the change asked, and the value asked when not", () => {
  const changes = (t, p, id) => lesson(t, p).find((q) => q.id === id).changes;
  // Half of 1.225 kg/m³ is 0.6125, and the step at 0.615 is 0.0025 off, 0.41% of the 0.6125 change: near enough.
  assert.deepEqual(changes('drag', {}, 'thinner'), [{ key: 'airDensity', from: 1.225, to: 0.615 }]);
  // Three quarters of 10.1 m is 7.575 m: the step at 7.6 m is 0.025 off, 0.99% of the 2.525 m change. Of 9.9 m it is
  // 7.425 m: the step at 7.4 m is 0.025 off, 1.01% of 2.475 m, so it plays 7.425 m itself.
  assert.deepEqual(changes('energytrack', { releaseHeight: 10.1 }, 'lower'), [{ key: 'releaseHeight', from: 10.1, to: 7.6 }]);
  assert.deepEqual(changes('energytrack', { releaseHeight: 9.9 }, 'lower'), [{ key: 'releaseHeight', from: 9.9, to: 7.425 }]);
  // Air density steps by 0.005 kg/m³: half of 0.045 is 0.0225, and the step at 0.025 is 11% of the change off.
  assert.deepEqual(changes('drag', { airDensity: 0.045 }, 'thinner'), [{ key: 'airDensity', from: 0.045, to: 0.0225 }]);
  // One and a half times 510 kg/m³ is 765, and the step at 770 is 1.96% of the 255 kg/m³ change off.
  assert.deepEqual(changes('buoyancy', { fluidDensity: 510 }, 'denser'), [{ key: 'fluidDensity', from: 510, to: 765 }]);
  // A tool call may give 0.11 kg, off the 0.1 kg steps: four times is 0.44 kg, 12% of the change from the step at 0.4.
  assert.deepEqual(lesson('drag', { mass: 0.11 }).map((q) => [q.id, q.changes[0].to]), [['heavier', 0.44], ['vacuum', 0.44], ['thinner', 0.615]]);
  // The amplitude steps by 0.5 mm: one and a half times 0.5 mm is 0.75 mm itself; from 1 mm it is the step at 1.5 mm.
  assert.deepEqual(changes('wave', { amplitude: 0.5 }, 'bigger'), [{ key: 'amplitude', from: 0.5, to: 0.75 }]);
  assert.deepEqual(changes('wave', { amplitude: 1 }, 'bigger'), [{ key: 'amplitude', from: 1, to: 1.5 }]);
  // Three quarters of 1.8 m is 1.35 m, under 2.5R = 1.375 m when R = 0.55 m; the step at 1.4 m would make it loop.
  const lower = lesson('energytrack', { releaseHeight: 1.8, loopRadius: 0.55 }).find((q) => q.id === 'lower');
  assert.deepEqual([lower.changes[0].to, lower.answer], [1.35, 'leaves']);
  // Each change of a question goes its own way: 1.225 kg doubled is 2.45 kg itself (the step at 2.5 kg is 4.1% of the
  // change off), and 1 kg and the 2 kg beam double onto steps. Every mass is twice as heavy, so the time is the same:
  // the net torque goes from (1.225·(−1) + 1·1.2)·9.81 = −0.2453 N·m to −0.4905 N·m.
  const all = lesson('seesaw', { mass1: 1.225, position1: -1, mass2: 1, position2: 1.2 }).find((q) => q.id === 'allHeavier');
  assert.deepEqual(all.changes, [{ key: 'mass1', from: 1.225, to: 2.45 }, { key: 'mass2', from: 1, to: 2 }, { key: 'beamMass', from: 2, to: 4 }]);
  assert.equal(all.answer, 'same');
  assert.match(all.explain, /^It touches the ground after 3\.851 s both times\. .*\(0\.4905 N·m instead of 0\.2453 N·m\)/);
});

test('a lesson question waits while its change would leave a slider or be refused', () => {
  // The pendulum's longest rod is 10 m, so 6 m cannot double; at 10° a doubled swing changes the period by 0.6%.
  assert.deepEqual(lesson('pendulum', { length: 6, startAngle: 10 }).map((q) => q.id), ['moon']);
  // Twice 50.1 m/s is 100.2 m/s, past the fastest launch, 100 m/s, though the step at 100 is within 1% of it.
  assert.equal(lesson('projectile', { speed: 50.1 }).find((q) => q.id === 'faster'), undefined);
});

test('the README lists each template with its title and its questions as the card asks them', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const rows = readme.split('\n').filter((line) => line.startsWith('| `'));
  assert.deepEqual(
    rows,
    TEMPLATES.map((t) => `| \`${t}\` | ${SPECS[t].title} | ${get(t).physics.lesson.map((q) => `${q.ask} ${q.about}`).join('<br>')} |`),
  );
});
