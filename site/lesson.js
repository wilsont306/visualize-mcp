// The lesson the home page opens on: why the sea goes up and down. One drawing, seen from the coast at first and from
// space once the visitor scrolls, with the lesson's card beside it. What the sea does is worked out from where the Moon
// (and at the end the Sun) stands, so dragging the Moon moves the water.
'use strict';

{
  const story = one('.story'), stage = one('.scene-stage', story), svg = one('.scene', stage), dock = one('.dock', stage);
  const handle = one('.moon-handle', stage), hint = one('.moon-hint', stage), pauseButton = one('.scene-pause', stage);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const STEPS = ['hero', 'ask', 'see', 'guess', 'turn', 'end'];
  const LUNAR_DAY = 24.84; // hours until the boat is under the Moon again: Earth has to catch up with it
  const SUN = Math.PI / 2, SUN_PULL = .46; // the Sun raises tides 0.46 times the Moon's

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const part = (name) => svg.querySelector(`[data-is="${name}"]`);
  const el = Object.fromEntries(['sea', 'ground', 'land', 'boat', 'gauge', 'moon', 'shade', 'sun', 'orbit', 'near', 'far', 'count'].map((n) => [n, part(n)]));
  const waves = [...svg.querySelectorAll('.wave')];

  // ---------- What is true at this moment ----------

  const now = { zoom: 0, moon: -1.12, spin: 0, sun: 0 }; // drawn
  const goal = { moon: -1.12, sun: 0 }; // where the Moon and Sun are headed
  let step = 0, touched = false, held = calm.matches, near = true, day = null, last = 0, clock = 0, W = 0, H = 0, box;
  const done = { see: false, guess: null, missed: false, turn: false }, began = { at: 0, ended: 0 };

  // How high the water stands at an angle: 1 is a plain high tide, -1 a plain low one.
  const tide = (angle) => Math.cos(2 * (angle - now.moon)) + now.sun * SUN_PULL * Math.cos(2 * (angle - SUN));
  const range = () => Math.hypot(1 + SUN_PULL * Math.cos(2 * (now.moon - SUN)), SUN_PULL * Math.sin(2 * (now.moon - SUN))) / (1 + SUN_PULL);

  // ---------- Drawing ----------

  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const wide = W > 860, r = dock.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const free = wide ? { left: r.right - s.left, right: W, top: 0, bottom: H } : { left: 0, right: W, top: 0, bottom: H - dock.offsetHeight - 12 };
    const orbit = Math.min((free.right - free.left) * .4, (free.bottom - free.top) * .4);
    for (const [name, words] of [['high', 'High'], ['low', 'Low']]) one(`.${name} text`, el.gauge).textContent = wide ? `${words} tide` : words;
    box = { wide, orbit, globe: orbit * .48, x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2, level: H * (wide ? .79 : .82) };
  }

  function draw() {
    const k = now.zoom, c = box;
    const radius = Math.exp(mix(Math.log(4200), Math.log(c.globe), k));
    const deep = mix(H * .26, c.globe * .27, k), high = mix(Math.min(46, H * .06), c.globe * .17, k);
    const cx = mix(W / 2, c.x, k), top = mix(c.level + deep, c.y - c.globe, k), cy = top + radius;
    const at = (angle, r) => [cx + Math.sin(angle) * r, cy - Math.cos(angle) * r];
    const ripple = (angle) => (1 - k) * 2.6 * Math.sin(angle * radius / 46 + clock * 1.7) + (1 - k) * 1.6 * Math.sin(angle * radius / 21 - clock * 1.1);
    const surface = (angle, under = 0) => at(angle, radius + deep + high * tide(angle) + ripple(angle + under) - under);
    const span = Math.min(Math.PI, W / radius * .62), n = 120, whole = span === Math.PI;

    const line = (under) => Array.from({ length: n + 1 }, (_, i) => surface(-span + 2 * span * i / n, under).map((v) => v.toFixed(1)).join(' '));
    const edge = `M${line(0).join('L')}`;
    el.sea.setAttribute('d', whole ? `${edge}Z` : `${edge}L${W + 60} ${H + 80}L-60 ${H + 80}Z`);
    waves.forEach((w, i) => {
      w.setAttribute('d', k > .6 ? '' : `M${line(24 + i * 30).join('L')}`);
      w.setAttribute('stroke-dashoffset', (clock * (9 + i * 4)).toFixed(1));
      w.setAttribute('opacity', clamp(1 - k * 2.4, 0, 1) * (.62 - i * .14));
    });

    el.ground.setAttribute('transform', `translate(${cx} ${cy}) scale(${radius})`);
    el.land.setAttribute('transform', `rotate(${now.spin * 180 / Math.PI})`);
    el.land.setAttribute('opacity', smooth(.45, .8, k));

    // The boat rides the water where it is, and Earth's turning carries it round.
    const boat = now.spin, [bx, by] = surface(boat), [ax, ay] = surface(boat - .5 / radius * 40), [zx, zy] = surface(boat + .5 / radius * 40);
    const lean = k > .5 ? boat : Math.atan2(zy - ay, zx - ax);
    el.boat.setAttribute('transform', `translate(${bx} ${by}) rotate(${lean * 180 / Math.PI}) scale(${mix(c.wide ? 1.25 : 1, clamp(c.globe / 280, .26, .55), smooth(0, .8, k))})`);

    const post = Math.min(W * .27, 330) / 4200, [gx] = at(post, radius);
    const mean = at(post, radius + deep)[1], mid = Math.min(46, H * .06);
    el.gauge.setAttribute('transform', `translate(${gx} ${mean}) scale(${mix(1, .1, smooth(0, .5, k))})`);
    el.gauge.setAttribute('opacity', clamp(1 - k * 3.2, 0, 1));
    el.gauge.querySelector('.high').setAttribute('transform', `translate(0 ${-mid})`);
    el.gauge.querySelector('.low').setAttribute('transform', `translate(0 ${mid})`);

    // The Moon: across the sky from the coast, round the globe from space.
    const mx0 = mix(W / 2, c.x, k), my0 = mix(c.level, c.y, k), rx = mix(W * .43, c.orbit, k), ry = mix(c.level * (c.wide ? .84 : .27), c.orbit, k);
    const mx = mx0 + Math.sin(now.moon) * rx, my = my0 - Math.cos(now.moon) * ry, size = mix(c.wide ? 44 : 27, Math.max(15, c.globe * .19), k);
    el.moon.setAttribute('transform', `translate(${mx} ${my}) scale(${size})`);
    el.shade.setAttribute('opacity', now.sun);
    handle.style.transform = `translate(${mx}px, ${my}px)`;
    hint.style.transform = `translate(${clamp(mx, 74, W - 74)}px, ${my + size + 14}px)`;
    hint.classList.toggle('behind', k < .5 && c.wide && Math.abs(mx - W / 2) < 470);
    el.orbit.setAttribute('transform', `translate(${c.x} ${c.y}) scale(${c.orbit})`);
    el.orbit.setAttribute('opacity', smooth(.7, 1, k));

    // Which way the water is pulled, and the two high waters.
    const labels = smooth(.9, 1, k) * (step === 2 ? 1 : 0);
    for (const [name, angle] of [['near', now.moon + .62], ['far', now.moon + Math.PI]]) {
      const [x, y] = at(angle, radius + deep + high * (name === 'near' ? .4 : 1) + 24), text = el[name], right = Math.sin(angle) > .35, left = Math.sin(angle) < -.35;
      text.setAttribute('x', x);
      text.setAttribute('y', y + 5);
      text.setAttribute('text-anchor', right ? 'start' : left ? 'end' : 'middle');
      text.setAttribute('opacity', name === 'near' && !c.wide ? 0 : labels);
    }

    // While the day goes by, each high water is counted where the boat meets it.
    const met = day ? [.25, .75].findIndex((f) => Math.abs(day.t - f * LUNAR_DAY) < 1.7) : -1, [tx, ty] = at(boat, radius + deep + high + 58);
    el.count.setAttribute('transform', `translate(${tx} ${ty})`);
    el.count.classList.toggle('on', met >= 0);
    if (met >= 0) one('text', el.count).textContent = met + 1;

    const sx = W + (c.wide ? 10 : -6), away = (1 - now.sun) * 160;
    el.sun.setAttribute('transform', `translate(${sx + away} ${c.y}) scale(${c.wide ? 92 : 48}) rotate(${clock * 2.2})`);
    el.sun.setAttribute('opacity', now.sun);
  }

  // ---------- The day: Earth turns once under the Moon and the tide is drawn as it goes ----------

  const chart = one('.tide-chart', dock), curve = one('.curve', chart), dot = one('.now', chart), peaks = all('.peak', chart);
  const CW = 340, CH = 92, hx = (t) => 8 + (CW - 16) * t / LUNAR_DAY, hy = (t) => 56 + 24 * Math.cos(4 * Math.PI * t / LUNAR_DAY);
  function plot(t) {
    const n = Math.max(1, Math.round(t * 5));
    curve.setAttribute('d', `M${Array.from({ length: n + 1 }, (_, i) => `${hx(t * i / n).toFixed(1)} ${hy(t * i / n).toFixed(1)}`).join('L')}`);
    dot.setAttribute('cx', hx(t));
    dot.setAttribute('cy', hy(t));
    peaks.forEach((p, i) => p.classList.toggle('on', t >= [.25, .75, .8][i] * LUNAR_DAY));
  }
  // Seen from above the North Pole, Earth turns and the Moon goes round counter-clockwise. The day starts at low water, a
  // quarter turn from the Moon, so both of its high waters are inside it.
  function turn(then) {
    day = { t: 0, moon: now.moon, boat: now.spin, then };
    chart.classList.add('on');
    if (held) endDay();
  }
  function turned(t) {
    now.spin = day.boat - 2 * Math.PI * t / 24;
    now.moon = goal.moon = day.moon - 2 * Math.PI * (t / 24 - t / LUNAR_DAY);
    plot(t);
  }
  function endDay() {
    const { then } = day;
    turned(LUNAR_DAY);
    day = null;
    then();
    dirty();
  }

  // ---------- One frame ----------

  let queued = false;
  function dirty() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  }
  function frame(time) {
    queued = false;
    const dt = Math.min(.05, (time - last) / 1000 || 0);
    last = time;
    const toward = (a, b, speed) => (held ? b : a + (b - a) * (1 - Math.exp(-dt * speed)));

    const p = clamp((scrollY - story.offsetTop) / H, 0, STEPS.length - 1);
    const zoom = smooth(.12, 1, p);
    now.zoom = held ? zoom : toward(now.zoom, zoom, 9);
    story.classList.toggle('moving', p > .04);
    enter(p < .5 ? 0 : Math.round(p));

    if (!held) clock += dt;
    if (!touched && !held && !day) {
      if (step < 2) goal.moon = -1.12 * Math.cos(clock * .3);
      else if (step === 2) goal.moon -= dt * .22;
    }
    if (day) {
      day.t += dt * 4.2;
      if (day.t >= LUNAR_DAY) endDay();
      else turned(day.t);
    } else now.moon = toward(now.moon, goal.moon, touched ? 16 : 5);
    now.sun = toward(now.sun, goal.sun, 5);
    draw();
    if (step === 4) judge();
    if (near && (!held || day)) dirty();
  }

  // ---------- The steps ----------

  function enter(next) {
    if (next === step) return;
    const was = step;
    step = next;
    stage.dataset.step = STEPS[step];
    for (const pane of all('[data-step-pane]', dock)) {
      const on = pane.dataset.stepPane.split(' ').includes(STEPS[step]);
      pane.classList.toggle('on', on);
      pane.inert = !on;
    }
    for (const [i, mark] of all('.track-live li', dock).entries()) mark.classList.toggle('at', i === step - 2);
    if (step >= 1 && !began.at) began.at = performance.now();
    if (step !== 3 && day) endDay();
    if (step >= 3 && was < 3) { // Earth goes back to where the boat is under the Moon
      if (done.guess === null) { now.spin = 0; goal.moon = now.moon = Math.PI / 2; }
      done.see = true;
    }
    goal.sun = step >= 4 ? 1 : 0;
    if (step === 4 && !done.turn) {
      now.spin %= 2 * Math.PI;
      goal.moon = nearest(.42, now.moon);
      touched = true;
    }
    if (step === 5) finish();
    marks();
    measure();
  }
  const nearest = (angle, to) => angle + 2 * Math.PI * Math.round((to - angle) / (2 * Math.PI));

  function marks() {
    const states = [done.see && 'right', done.guess && (done.missed ? 'wrong' : 'right'), done.turn && 'right'];
    all('.track-live li', dock).forEach((li, i) => { li.dataset.is = states[i] || ''; });
  }

  // Step 3: guess first, then watch the day go by.
  const guess = one('[data-step-pane="guess"]', dock), options = all('.option', guess), says = one('.says', guess), on3 = one('.go', guess);
  for (const option of options) {
    option.addEventListener('click', () => {
      if (day || done.guess) return;
      const right = option.dataset.right !== undefined;
      for (const o of options) o.classList.toggle('picked', o === option);
      const mark = () => {
        option.classList.add(right ? 'is-right' : 'is-wrong');
        says.replaceChildren(one(right ? '#says-right' : '#says-wrong').content.cloneNode(true));
        if (right) {
          done.guess = true;
          for (const o of options) o.disabled = true;
          guess.classList.add('answered');
          on3.disabled = false;
        } else {
          done.missed = true;
          option.disabled = true;
        }
        marks();
        measure();
      };
      says.textContent = '';
      if (chart.classList.contains('on')) mark();
      else turn(mark);
    });
  }

  // Step 4: line them up.
  const meter = one('.meter i', dock), reading = one('.reading', dock), won = one('.won', dock), on4 = one('[data-step-pane="turn"] .go', dock);
  function judge() {
    const r = range(), line = Math.cos(2 * (now.moon - SUN));
    meter.style.transform = `scaleX(${r})`;
    reading.textContent = line > .97 ? 'As big as it gets' : line < -.8 ? 'Small: the Sun and Moon pull at right angles' : r > .8 ? 'Bigger…' : 'Middling';
    if (line > .97 && !done.turn && Math.abs(goal.moon - now.moon) < .03) {
      done.turn = true;
      one('.phase', won).textContent = Math.sin(now.moon) > 0 ? 'new moon' : 'full moon';
      won.classList.add('on');
      on4.disabled = false;
      marks();
      measure();
    }
  }

  // The end: what they did, and how long it took them.
  function finish() {
    began.ended ||= done.guess && done.turn ? performance.now() : 0;
    const s = Math.round((began.ended - began.at) / 1000), took = one('.took', dock);
    const all3 = done.guess && done.turn;
    took.textContent = all3 ? (s < 100 ? `${s} seconds` : `${Math.floor(s / 60)} min ${s % 60} s`) : '';
    one('.whole', dock).hidden = !all3;
    one('.skipped', dock).hidden = Boolean(all3);
  }

  // ---------- Moving about ----------

  for (const button of all('[data-to-step]', story)) {
    button.addEventListener('click', () => {
      const to = STEPS.indexOf(button.dataset.toStep);
      scrollTo({ top: story.offsetTop + to * H, behavior: held ? 'auto' : 'smooth' });
    });
  }

  let dragging = false;
  const point = (e) => {
    const r = stage.getBoundingClientRect(), k = now.zoom;
    const x = e.clientX - r.left - mix(W / 2, box.x, k), y = e.clientY - r.top - mix(box.level, box.y, k);
    const angle = k < .5 ? clamp(Math.asin(clamp(x / (W * .43), -1, 1)), -1.35, 1.35) : Math.atan2(x, -y);
    goal.moon = nearest(angle, now.moon);
  };
  handle.addEventListener('pointerdown', (e) => {
    if (day) return;
    dragging = touched = true;
    stage.classList.add('touched');
    handle.setPointerCapture(e.pointerId);
    point(e);
    dirty();
  });
  handle.addEventListener('pointermove', (e) => { if (dragging) { point(e); dirty(); } });
  for (const end of ['pointerup', 'pointercancel']) handle.addEventListener(end, () => { dragging = false; });
  handle.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!by || day) return;
    e.preventDefault();
    touched = true;
    stage.classList.add('touched');
    goal.moon += by * .1;
    if (now.zoom < .5) goal.moon = clamp(goal.moon, -1.35, 1.35);
    dirty();
  });

  const showHeld = () => {
    pauseButton.classList.toggle('stopped', held);
    stage.classList.toggle('held', held);
    pauseButton.setAttribute('aria-label', held ? 'Play the moving sea' : 'Pause the moving sea');
  };
  pauseButton.addEventListener('click', () => { held = !held; showHeld(); dirty(); });
  calm.addEventListener('change', () => { held = calm.matches; showHeld(); dirty(); });

  addEventListener('scroll', dirty, { passive: true });
  new ResizeObserver(() => { measure(); dirty(); }).observe(stage);
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; if (near) dirty(); }).observe(stage);
  showHeld();
  plot(0);
  measure();
  now.zoom = smooth(.12, 1, clamp((scrollY - story.offsetTop) / H, 0, 5));
  dirty();
}
