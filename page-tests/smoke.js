// npm run test:page
//
// Runs the built page in a cached headless Chromium (scripts/browser.js): every template as a standalone file, and
// every template inside a stand-in MCP Apps host, a page that iframes the scene page and talks to it through the
// ext-apps AppBridge running here in Node. It takes a minute or two, so it is its own command, not part of npm test.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge';
import { buildPage, buildSheet } from '../src/page.js';
import { SPECS, TEMPLATES, checkParams, get, lesson, liveRows, liveScales, resultRows, sheet, withDefaults } from '../src/registry.js';
import { typeset } from '../src/core/format.js';
import { NO_BROWSER, TWO_FRAMES, launch, openTab, readyScript } from '../scripts/browser.js';

const ROOT = new URL('../', import.meta.url);
const WIDTH = 600; // a chat column
const INKED = 150; // dark pixels a drawn figure has at least (the sparsest has about 320); a blank stage has none

const browser = await launch();
if (!browser) throw new Error(NO_BROWSER);
after(() => browser.close());

// What the page shows, read from its DOM.
const STATE = `(() => {
  const $ = (id) => document.getElementById(id);
  const text = (id) => $(id).textContent.trim();
  return {
    view: document.documentElement.dataset.view,
    title: text('title'),
    msg: text('msg'),
    msgShown: !$('msg').classList.contains('quiet'),
    results: text('results'),
    live: text('live'),
    notes: text('notes'),
    assumptions: text('assumptions'),
    lesson: !$('lesson').hidden,
    describe: text('describe'),
    announce: text('announce'),
    formula: $('formula').children.length,
    graphs: document.querySelectorAll('#graphs .graph').length,
    stores: document.querySelectorAll('#energy .stores li').length,
    legend: [...document.querySelectorAll('#energy .stores li')].map((li) => [...li.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('').trim()),
    sliders: document.querySelectorAll('#sliders input').length,
    labels: $('labels').children.length,
    playDisabled: $('play').disabled,
    full: $('full').hidden ? null : $('full').querySelector('.label-text').textContent,
    outputs: document.querySelectorAll('output').length,
    liveRegions: [...document.querySelectorAll('[aria-live]')].map((el) => el.id),
  };
})()`;

// Every graph and the energy bar drawn at their boxes' width: true once the page has laid itself out.
const SIZED = `(() => {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const graphs = document.getElementById('graphs').clientWidth;
  const energy = document.getElementById('energy').clientWidth;
  const plots = [...document.querySelectorAll('#graphs .plot canvas')];
  const bar = document.querySelector('#energy canvas');
  return graphs > 0 && plots.length > 0 && plots.every((c) => c.width === Math.round(graphs * ratio)) && bar?.width === Math.round(energy * ratio);
})()`;

// Hides the labels and the message that sit on the scene canvas (shows them again with false).
const BARE = (on) => `for (const id of ['labels', 'msg']) document.getElementById(id).style.visibility = ${on ? "'hidden'" : "''"}`;
const BOX = `(() => {
  window.scrollTo(0, 0);
  const r = document.getElementById('scene').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
})()`;

// Counts the dark pixels of a PNG, decoded by the page itself; sum tells two drawings apart.
const COUNT = (png) => `new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (Math.max(d[i], d[i + 1], d[i + 2]) < 110) {
        ink++;
        sum = (sum * 31 + i) % 2147483647;
      }
    }
    resolve({ ink, sum });
  };
  img.onerror = () => reject(new Error('the screenshot did not decode'));
  img.src = 'data:image/png;base64,${png}';
})`;

// What the student sees of the drawing: a screenshot of the scene canvas without the text on top of it, taken once
// two frames have settled the layout. The scene page sits at the top left of the tab (or of the host page, in its
// iframe), scrolled to its top, so its coordinates are the tab's.
async function drawing(tab, context) {
  await tab.evaluate(BARE(true), context);
  try {
    await tab.evaluate(TWO_FRAMES, context);
    const clip = await tab.evaluate(BOX, context);
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } });
    return await tab.evaluate(COUNT(data), context);
  } finally {
    await tab.evaluate(BARE(false), context);
  }
}

const pick = (name) => `document.querySelector('input[name="view"][value="${name}"]').click()`;

// The first param whose one step from its default changes the results, and that value.
function nudgeOf(template) {
  const base = withDefaults(template);
  const before = JSON.stringify(resultRows(template, get(template).physics.summary(base)));
  for (const [key, s] of Object.entries(SPECS[template].params)) {
    const value = base[key] + s.step <= s.max ? base[key] + s.step : base[key] - s.step;
    const p = { ...base, [key]: value };
    if (checkParams(template, p).length === 0 && JSON.stringify(resultRows(template, get(template).physics.summary(p))) !== before) return { key, value };
  }
  throw new Error(`${template}: no one-step change alters its results`);
}

// Moves a slider as a student does; returns the value it settled on (the slider rounds to its step).
const slide = (key, value) => `(() => {
  const input = document.getElementById('param-${key}');
  input.value = '${value}';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return Number(input.value);
})()`;

// The Results table's text for a list of rows, and what the page announces for them.
const resultsText = (rows) => rows.map(([name, value]) => name + typeset(value)).join('');
const announced = (rows) => typeset(`${rows.map(([name, value]) => `${name} ${value}`).join(', ')}.`);

// Reads until ok(value), or fails saying what it waited for.
async function until(read, ok, what, ms = 15000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    last = await read();
    if (ok(last)) return last;
    await sleep(50);
  }
  assert.fail(`${what}: still ${JSON.stringify(last)} after ${ms / 1000} s`);
}

// Reads the card (PREDICTION) until ok, while a run plays. A loaded machine plays it slowly, so this fails only when
// the page's clock stops moving, not after a set time.
async function untilPlayed(read, ok, what, stillMs = 10000) {
  let last = await read();
  let moved = Date.now();
  while (!ok(last)) {
    await sleep(50);
    const next = await read();
    if (next.time !== last.time) moved = Date.now();
    else if (Date.now() - moved > stillMs) assert.fail(`${what}: the clock stopped, at ${JSON.stringify(next)}`);
    last = next;
  }
  return last;
}

// A standalone page file in a new tab at chat width, opening drawn and still (reduced motion, unless motion is asked
// for). init: a script to run in the page before its own.
async function openFile(html, name, hash, { motion = false, init = '' } = {}) {
  const file = join(browser.work, name);
  await writeFile(file, html);
  const tab = await openTab(browser.cdp);
  await tab.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 900, deviceScaleFactor: 1, mobile: false });
  if (!motion) await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (init) await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await tab.navigate(`${pathToFileURL(file).href}${hash}`);
  assert.ok(await tab.evaluate(readyScript(20000)), `${name} opens`);
  return tab;
}

// ---- Predict, then test ----

// The card's state: the question, the button, the verdict, the progress, and each slider's value. locked: the options
// can't be changed; marks: the tick by the answer and a cross by a wrong pick, once tested.
const PREDICTION = `(() => {
  const $ = (id) => document.getElementById(id);
  return {
    open: $('predict').open,
    ask: $('q-ask').textContent,
    change: $('q-change').textContent,
    options: [...document.querySelectorAll('#options input')].map((i) => i.value),
    locked: $('ask').disabled,
    next: !$('next').hidden,
    testShown: !$('test').hidden,
    button: $('test').querySelector('.label-text').textContent,
    busy: $('test').getAttribute('aria-disabled') === 'true',
    verdict: $('verdict').textContent,
    tried: $('tried').textContent,
    marks: [...$('ticks').children].map((m) => m.id + ':' + m.dataset.sketch),
    answerMarks: [...document.querySelectorAll('#options .mark')].map((m) => m.parentElement.querySelector('input').value + ':' + m.dataset.sketch),
    announce: $('announce').textContent,
    results: $('results').textContent.trim(),
    playing: $('play').querySelector('.label-text').textContent === 'Pause',
    time: $('time').textContent,
    stage: $('stage').clientHeight,
    focused: document.activeElement.id || (document.activeElement.name ? document.activeElement.name + '=' + document.activeElement.value : null),
    sliders: Object.fromEntries([...document.querySelectorAll('#sliders input')].map((i) => [i.id.slice(6), Number(i.value)])),
  };
})()`;
// Opens the card, picks an option the way a student does (a click on its label) and presses Test it.
const PREDICT = (choice) => `(() => {
  document.getElementById('predict').open = true;
  document.querySelector('#options input[value="${choice}"]').closest('label').click();
  document.getElementById('test').click();
})()`;
// Opens the card and presses Next until it asks q.
const SHOW = (q) => `(() => {
  document.getElementById('predict').open = true;
  for (let i = 0; i < 9 && document.getElementById('q-ask').textContent !== ${JSON.stringify(typeset(q.ask))}; i++) document.getElementById('next').click();
})()`;
const optionText = (q, key) => q.options.find(([k]) => k === key)[1];
// What the card says once the run is over, as the page sets it.
const verdictText = (q, choice) => {
  const result = `${q.about.replace(/…$/, '')} ${optionText(q, q.answer)}. ${q.explain}`;
  return typeset(choice === q.answer ? `Your prediction held. ${result}` : `Not this time: you picked “${optionText(q, choice)}”. ${result}`);
};
// A param value as a slider shows it: 30°, 2 m, 1 Earth mass.
const valueText = (s, v) => (s.unit === '°' ? `${v}°` : `${v} ${v === 1 && s.one ? s.one : s.unit}`.trim());
const resultsOf = (template, p) => resultsText(resultRows(template, get(template).physics.summary(p)));
// The line under a question that says what it changes: "Length: 2 m → 4 m".
const changeLine = (template, q) =>
  q.changes.map((c) => {
    const s = SPECS[template].params[c.key];
    return `${s.label}: ${typeset(valueText(s, c.from))} → ${typeset(valueText(s, c.to))}`;
  }).join(', ');
// What the page says as a test starts, and as it puts a test's changes back (before typeset).
const testingLine = (template, q) => `Testing: ${q.changes.map((c) => `${SPECS[template].params[c.key].label} ${valueText(SPECS[template].params[c.key], c.from)} → ${valueText(SPECS[template].params[c.key], c.to)}`).join(', ')}.`;
const putBackLine = (template, changes) => `Put back: ${changes.map((c) => `${SPECS[template].params[c.key].label} ${valueText(SPECS[template].params[c.key], c.from)}`).join(', ')}.`;
// A wrong option of a question.
const wrong = (q) => q.options.find(([k]) => k !== q.answer)[0];

// Real input, as the browser gets it from a mouse or keyboard. clickAt presses the first element matching selector,
// at the shares `at` of its width and `atY` of its height (the middle unless asked), once for each entry of clicks:
// [1, 2] is a double-click.
async function clickAt(tab, selector, { clicks = [1], at = 0.5, atY = 0.5 } = {}) {
  const [x, y] = await tab.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return [r.x + r.width * ${at}, r.y + r.height * ${atY}];
  })()`);
  for (const clickCount of clicks) {
    for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount });
  }
}
const KEYS = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
};
// Presses a key on the focused element; held: auto-repeats before it comes up, sent once pressed() (a wait for what
// the first press does) is done.
async function press(tab, name, held = 0, pressed = async () => {}) {
  const { text, ...key } = KEYS[name];
  await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, ...(text ? { text } : {}) });
  await pressed();
  for (let i = 0; i < held; i++) await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, ...(text ? { text } : {}), autoRepeat: true });
  await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
}

// A template, and params at one slider's end, at which lesson() poses n questions.
function posing(n) {
  for (const template of TEMPLATES) {
    for (const [key, s] of Object.entries(SPECS[template].params)) {
      for (const v of [s.min, s.max]) {
        const params = withDefaults(template, { [key]: v });
        if (checkParams(template, params).length === 0 && lesson(template, params).length === n) return { template, params };
      }
    }
  }
  throw new Error(`no template poses ${n} question(s) at a slider’s end`);
}

// The lab notes as the page sets them: the scene's notes, typeset.
function notesOf(template, p) {
  const { physics, scene } = get(template);
  const summary = physics.summary(p);
  const track = physics.track(p);
  return (scene.notes?.(p, summary, { track, summary, horizon: track.horizon }) ?? []).map(typeset).join('').trim();
}

// ---- Each template as a file ----

for (const template of TEMPLATES) {
  test(`${template}: the file draws, lifts into 3D and back, and a slider updates its results`, { timeout: 60000 }, async () => {
    const tab = await openFile(await buildPage({ template, params: withDefaults(template) }), `${template}.html`, '#view=diagram&t=0.3&paused');
    try {
      const opened = await tab.evaluate(STATE);
      assert.equal(opened.title, SPECS[template].title);
      assert.equal(opened.msgShown, false, opened.msg);
      assert.equal(opened.view, 'diagram');
      assert.ok(opened.graphs > 0 && opened.stores > 0 && opened.live && opened.describe, 'graphs, energy bar, live values and description');
      const { energy } = get(template).physics;
      assert.deepEqual(opened.legend, [...energy.stores.map((s) => s.label), energy.total ?? 'total'], 'the energy legend: each store, then the total by the template’s own name for it (orbit, rolling) or "total"');
      assert.equal(opened.outputs, 0, 'no <output>, which would be a live region');
      assert.deepEqual(opened.liveRegions, ['announce'], 'one live region, for what the student does');
      assert.equal(await tab.evaluate(SIZED), true, 'graphs and energy bar sized');
      const flat = await drawing(tab);
      assert.ok(flat.ink > INKED, `the diagram is drawn (${flat.ink} dark pixels)`);

      await tab.evaluate(pick('lift'));
      assert.equal((await tab.evaluate(STATE)).view, 'lift');
      const lifted = await drawing(tab);
      assert.ok(lifted.ink > INKED, `the lifted drawing is drawn (${lifted.ink} dark pixels)`);
      assert.notEqual(lifted.sum, flat.sum, 'lifted, the drawing changes');
      await tab.evaluate(pick('diagram'));
      assert.equal((await tab.evaluate(STATE)).view, 'diagram');
      assert.ok((await drawing(tab)).ink > INKED, 'the diagram is drawn again');

      // A prediction, end to end: the first question at the defaults, the right answer for every other template
      // and a wrong one for the rest. With reduced motion the result comes at once.
      const p = withDefaults(template);
      const [q] = lesson(template, p);
      const choice = TEMPLATES.indexOf(template) % 2 ? q.options.find(([k]) => k !== q.answer)[0] : q.answer;
      const held = choice === q.answer;
      const asked = await tab.evaluate(PREDICTION);
      assert.equal(asked.open, false, 'at 600 px the card is one line until opened');
      assert.equal(asked.ask, typeset(q.ask));
      assert.equal(asked.change, changeLine(template, q), 'the line under the question says what the test changes, from and to');
      assert.deepEqual(asked.options, q.options.map(([k]) => k));
      assert.deepEqual(asked.marks, get(template).physics.lesson.map((x) => `mark-${x.id}:dash`), 'one pencil dash per question, none tried');
      await tab.evaluate(PREDICT(choice));
      const tested = await tab.evaluate(PREDICTION);
      assert.equal(tested.verdict, verdictText(q, choice), 'the verdict quotes the physics module');
      assert.equal(tested.announce, tested.verdict, 'the result is announced');
      assert.equal(tested.button, 'Put it back');
      assert.deepEqual(tested.answerMarks, q.options.filter(([k]) => k === q.answer || k === choice).map(([k]) => `${k}:${k === q.answer ? 'tick' : 'cross'}`), 'a tick by the answer, a cross by a wrong pick');
      assert.equal(tested.stage, asked.stage, 'the stage keeps its height while the test is on, so the card does not move');
      assert.equal(tested.tried, `: 1 of ${get(template).physics.lesson.length} tried, ${held ? 1 : 0} held`);
      assert.ok(tested.marks.includes(`mark-${q.id}:${held ? 'tick' : 'cross'}`), tested.marks.join(' '));
      for (const c of q.changes) assert.equal(tested.sliders[c.key], c.to, `the test sets ${c.key}`);
      assert.equal(tested.results, resultsOf(template, q.after), 'the results are the changed scene’s');
      await tab.evaluate(`document.getElementById('test').click()`);
      const back = await tab.evaluate(PREDICTION);
      assert.deepEqual(back.sliders, p, 'Put it back restores every param');
      assert.equal(back.results, resultsOf(template, p));
      assert.deepEqual([back.button, back.verdict], ['Test it', '']);
      assert.equal(back.announce, typeset(`Put back: ${q.changes.map((c) => `${SPECS[template].params[c.key].label} ${valueText(SPECS[template].params[c.key], c.from)}`).join(', ')}.`));
      assert.equal((await tab.evaluate(STATE)).assumptions, get(template).physics.assumptions.map(typeset).join(''), 'the lab notes list what the model leaves out');
      assert.equal(opened.notes, notesOf(template, p), 'the lab notes, with − and × 10ⁿ set as print sets them');

      const { key, value } = nudgeOf(template);
      const moved = await tab.evaluate(slide(key, value));
      const rows = resultRows(template, get(template).physics.summary({ ...withDefaults(template), [key]: moved }));
      const changed = await tab.evaluate(STATE);
      assert.equal(changed.msgShown, false, changed.msg);
      assert.notEqual(changed.results, opened.results, `moving ${key} changes the results`);
      assert.equal(changed.results, resultsText(rows), 'the results are the physics module’s');
      assert.equal(changed.announce, announced(rows), 'the new results are announced, once');
      assert.ok((await drawing(tab)).ink > INKED, 'the new scene is drawn');
      assert.deepEqual(tab.problems, []);
    } finally {
      await tab.close();
    }
  });
}

// ---- The smallest template (the fixture in test/registry.test.js and the README), which draws no figure ----

const FIXTURE_PHYSICS = `export const spec = {
  title: 'Gliding puck',
  topic: 'a puck gliding over frictionless ice at a steady speed (the test fixture).',
  params: {
    glide: { label: 'Glide speed', unit: 'm/s', def: 2, min: 0.5, max: 10, step: 0.5 },
    puckMass: { label: 'Puck mass', unit: 'kg', def: 0.2, min: 0.1, max: 1, step: 0.05 },
  },
  results: {
    distance: { label: 'Distance in 3 s', unit: 'm' },
    kinetic: { label: 'Kinetic energy', unit: 'J' },
  },
  live: { x: { label: 'Position', unit: 'm' } },
};
export function refuse() {
  return null;
}
export function summary(p) {
  return { distance: 3 * p.glide, kinetic: 0.5 * p.puckMass * p.glide ** 2, equation: 'x = v·t' };
}
export function track(p) {
  return { horizon: 3, at: (t) => ({ t, x: p.glide * t, kinetic: 0.5 * p.puckMass * p.glide ** 2 }) };
}
export const graphs = [
  { title: 'Position', x: { key: 't', label: 't', unit: 's' }, y: { label: 'x', unit: 'm' }, series: [{ key: 'x', label: 'x', idea: 'position' }] },
];
export const energy = { unit: 'J', stores: [{ key: 'kinetic', label: 'moving', idea: 'kinetic' }] };
export const assumptions = ['No friction and no air drag: the puck keeps its speed.'];
export const lesson = [
  {
    id: 'faster',
    ask: 'Make it glide twice as fast.',
    change: (p) => ({ glide: 2 * p.glide }),
    about: 'How far it goes in 3 s…',
    options: { up: 'goes up', same: 'stays the same', down: 'goes down' },
    outcome: (a, b) => ({ answer: 'up', explain: 'It went ' + 3 * a.glide + ' m and now goes ' + 3 * b.glide + ' m.' }),
  },
  {
    id: 'heavier',
    ask: 'Make the puck twice as heavy.',
    change: (p) => ({ puckMass: 2 * p.puckMass }),
    about: 'How far it goes in 3 s…',
    options: { up: 'goes up', same: 'stays the same', down: 'goes down' },
    outcome: (a) => ({ answer: 'same', explain: 'It goes ' + 3 * a.glide + ' m both times: nothing slows it, whatever its mass.' }),
  },
];
`;
const FIXTURE_SCENE = `export const formula = '<math><mi>x</mi><mo>=</mo><mi>v</mi><mi>t</mi></math>';
export function describe(p, s) {
  return 'A puck glides ' + s.distance + ' m in 3 s.';
}
export function build() {
  return { update() {} };
}
export const sheet = {
  symbols: [['x', 'how far it has gone', 'm'], ['v', 'glide speed', 'm/s'], ['t', 'time', 's']],
  example: (p, s) => ['A puck glides at ' + p.glide + ' m/s. How far does it go in 3 s?', 'x = v·t = ' + s.distance + ' m.'],
  mistakes: ['Thinking it slows down: on frictionless ice nothing slows it.'],
};
`;

test('a template that draws no figure opens with a note, and its numbers, graph, sliders and play still work', { timeout: 60000 }, async () => {
  const root = await mkdtemp(join(tmpdir(), 'visualize-page-fixture-'));
  const modules = join(root, 'node_modules');
  try {
    await cp(fileURLToPath(new URL('src/', ROOT)), join(root, 'src'), { recursive: true });
    await copyFile(fileURLToPath(new URL('package.json', ROOT)), join(root, 'package.json'));
    await symlink(fileURLToPath(new URL('node_modules', ROOT)), modules, 'dir');
    await mkdir(join(root, 'src', 'templates', 'puck'));
    await writeFile(join(root, 'src', 'templates', 'puck', 'physics.js'), FIXTURE_PHYSICS);
    await writeFile(join(root, 'src', 'templates', 'puck', 'scene.js'), FIXTURE_SCENE);
    const copy = await import(pathToFileURL(join(root, 'src', 'page.js')).href);
    const tab = await openFile(await copy.buildPage({ template: 'puck', params: { glide: 2, puckMass: 0.2 } }), 'puck.html', '');
    try {
      const shown = await tab.evaluate(STATE);
      assert.equal(shown.title, 'Gliding puck');
      assert.equal(shown.msg, 'This scene has no drawing; its numbers are below.');
      assert.equal(shown.msgShown, true);
      // 2 m/s for 3 s is 6 m; ½·0.2·2² = 0.4 J.
      assert.equal(shown.results, 'Distance in 3 s6 mKinetic energy0.4 J');
      assert.deepEqual([shown.graphs, shown.stores, shown.sliders, shown.playDisabled], [1, 2, 2, false], 'one graph, the store and its total, two sliders');
      assert.equal(await tab.evaluate(SIZED), true, 'the graph and energy bar are sized');
      // 2.5 m/s: 7.5 m and ½·0.2·2.5² = 0.625 J.
      assert.equal(await tab.evaluate(slide('glide', 2.5)), 2.5);
      assert.equal((await tab.evaluate(STATE)).results, 'Distance in 3 s7.5 mKinetic energy0.625 J');
      await tab.evaluate(pick('lift'));
      await tab.evaluate(`document.getElementById('play').click()`);
      await tab.evaluate(TWO_FRAMES);
      assert.equal((await drawing(tab)).ink, 0, 'nothing is drawn');
      assert.deepEqual(tab.problems, []);
    } finally {
      await tab.close();
    }
  } finally {
    await unlink(modules).catch(() => {}); // the link first, so nothing can reach the repo's node_modules
    await rm(root, { recursive: true, force: true });
  }
});

// The opening draws the diagram, lifts it and starts to play: about 4 s, longer on a loaded machine.
const playing = (tab) => until(() => tab.evaluate(PREDICTION), (st) => st.playing, 'the opening plays', 50000);
const pendulumFile = async (name, options) => openFile(await buildPage({ template: 'pendulum', params: withDefaults('pendulum') }), name, '', options);

test('with motion, a test plays its run once to the end and gives its result; Put it back returns to the scene as it was', { timeout: 120000 }, async () => {
  const p = withDefaults('pendulum');
  const [q] = lesson('pendulum', p);
  const other = Object.keys(p).find((key) => !q.changes.some((c) => c.key === key)); // a slider the test leaves alone
  const tab = await pendulumFile('pendulum-motion.html', { motion: true });
  try {
    await playing(tab);
    await tab.evaluate(PREDICT(q.answer));
    await tab.evaluate(`document.getElementById('test').click()`); // pressed again while it plays
    const running = await tab.evaluate(PREDICTION);
    assert.deepEqual([running.button, running.busy, running.locked, running.verdict, running.playing], ['Testing…', true, true, '', true], 'it plays with the answers locked, a second press changes nothing, and the result waits');
    for (const c of q.changes) assert.equal(running.sliders[c.key], c.to, `the test sets ${c.key}`);
    assert.equal(running.announce, typeset(testingLine('pendulum', q)), 'the change is announced as the test starts');
    const done = await untilPlayed(() => tab.evaluate(PREDICTION), (st) => st.verdict !== '', 'the result at the end of the run');
    const horizon = get('pendulum').physics.track(q.after).horizon; // two periods of the 4 m rod: 8.164 s
    assert.equal(done.time, `t = ${horizon.toFixed(3)} s`, 'it stopped at the end of the run');
    assert.deepEqual([done.playing, done.button, done.verdict, done.announce], [false, 'Put it back', verdictText(q, q.answer), verdictText(q, q.answer)]);
    await tab.evaluate(`document.getElementById('test').click()`);
    const back = await tab.evaluate(PREDICTION);
    assert.deepEqual([back.button, back.sliders, back.playing], ['Test it', p, true], 'the params as they were, and the scene plays on as it did before the test');

    // Another slider moved during the run ends the test, and the test's change goes back.
    await tab.evaluate(PREDICT(q.answer));
    const moved = await tab.evaluate(slide(other, p[other] + 10 * SPECS.pendulum.params[other].step));
    const ended = await tab.evaluate(PREDICTION);
    assert.deepEqual([ended.button, ended.busy, ended.sliders], ['Test it', false, { ...p, [other]: moved }]);
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a test taken to the end of its run by the time slider or a graph gives its result, and a paused test plays on from its button', { timeout: 120000 }, async () => {
  const [q] = lesson('pendulum', withDefaults('pendulum'));
  const end = `t = ${get('pendulum').physics.track(q.after).horizon.toFixed(3)} s`;
  const tab = await pendulumFile('pendulum-seek.html', { motion: true });
  try {
    await playing(tab);
    await tab.evaluate(PREDICT(q.answer));
    await tab.evaluate(`(() => {
      const clock = document.getElementById('clock');
      clock.value = '1000';
      clock.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await tab.evaluate(TWO_FRAMES); // the time shown is drawn with the next frame
    const slid = await tab.evaluate(PREDICTION);
    assert.deepEqual([slid.time, slid.button, slid.verdict], [end, 'Put it back', verdictText(q, q.answer)], 'the time slider at its end gives the result');
    await tab.evaluate(`document.getElementById('test').click()`);

    await tab.evaluate(PREDICT(q.answer));
    await clickAt(tab, '#graphs .plot canvas', { at: 0.999 }); // a press at the right end scrubs the graph to the end of the run
    await tab.evaluate(TWO_FRAMES);
    const scrubbed = await tab.evaluate(PREDICTION);
    assert.deepEqual([scrubbed.time, scrubbed.button, scrubbed.verdict], [end, 'Put it back', verdictText(q, q.answer)], 'a graph scrubbed to its end gives the result');
    await tab.evaluate(`document.getElementById('test').click()`);

    await tab.evaluate(PREDICT(q.answer));
    await tab.evaluate(`document.getElementById('play').click()`);
    const paused = await tab.evaluate(PREDICTION);
    assert.deepEqual([paused.button, paused.busy, paused.playing], ['Play the test', false, false], 'paused, the test waits, and its button says what a press does');
    await tab.evaluate(`document.getElementById('test').click()`);
    assert.equal((await tab.evaluate(PREDICTION)).playing, true, 'a press plays the rest of the run');
    const done = await untilPlayed(() => tab.evaluate(PREDICTION), (st) => st.verdict !== '', 'the result at the end of the run');
    assert.deepEqual([done.time, done.verdict], [end, verdictText(q, q.answer)]);
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a graph scrubbed to its end gives the result where its last sample falls short of the end of the run', { timeout: 120000 }, async () => {
  // The spring's 4 kg block on 4 N/m runs two periods of 2π s, to 4π = 12.566 s, and 4π·240/240 is a hair under 4π. A
  // projectile's path stops where it lands: at 40 m/s and 45° after 2·40·sin 45°/9.81 = 5.767 s, of a 6.766 s run.
  for (const [template, id, atY, end] of [
    ['spring', 'heavier', 0.5, 't = 12.57 s'],
    ['projectile', 'faster', 0.999, 't = 6.766 s'], // the landing is the path's bottom right
  ]) {
    const p = withDefaults(template);
    const q = lesson(template, p).find((x) => x.id === id);
    const tab = await openFile(await buildPage({ template, params: p }), `${template}-scrub.html`, '#view=diagram', { motion: true });
    try {
      await tab.evaluate(SHOW(q));
      await tab.evaluate(PREDICT(q.answer));
      await clickAt(tab, '#graphs .plot canvas', { at: 0.999, atY });
      await tab.evaluate(TWO_FRAMES);
      const scrubbed = await tab.evaluate(PREDICTION);
      assert.deepEqual([scrubbed.time, scrubbed.button, scrubbed.verdict], [end, 'Put it back', verdictText(q, q.answer)], template);
      assert.deepEqual(tab.problems, []);
    } finally {
      await tab.close();
    }
  }
});

test('the time slider stops the clock at a time it shows, and the readouts are of that time', { timeout: 60000 }, async () => {
  // At its defaults the pendulum runs two periods of the 2 m rod at 30°, 5.773 s, so tick 622 is 3.5907 s, shown as
  // 3.591 s. At 3.591 s the rod is at 1.116°; at 3.5907 s it was at 1.137°.
  const tab = await pendulumFile('pendulum-tick.html');
  try {
    await tab.evaluate(`(() => {
      const clock = document.getElementById('clock');
      clock.value = '622';
      clock.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await tab.evaluate(TWO_FRAMES);
    const angle = `[...document.getElementById('live').rows].find((r) => r.cells[0].textContent === 'Angle').cells[1].textContent`;
    assert.deepEqual(await tab.evaluate(`[document.getElementById('time').textContent, ${angle}]`), ['t = 3.591 s', '1.116°']);
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a slider move the scene refuses, after a test, says what the test put back', { timeout: 60000 }, async () => {
  const p = withDefaults('seesaw');
  const q = lesson('seesaw', p).find((x) => x.id === 'allHeavier');
  const tab = await openFile(await buildPage({ template: 'seesaw', params: p }), 'seesaw-refused.html', '');
  try {
    await tab.evaluate(SHOW(q));
    await tab.evaluate(PREDICT(q.answer));
    assert.equal((await tab.evaluate(PREDICTION)).button, 'Put it back');
    await tab.evaluate(slide('beamLength', 0.5)); // A at −0.9 m and B at 1.5 m are off a 0.5 m beam
    const problems = checkParams('seesaw', { ...p, beamLength: 0.5 }, (key) => `"${SPECS.seesaw.params[key].label}"`);
    assert.equal((await tab.evaluate(STATE)).msg, typeset(`Scene not updated: ${problems.join('; ')}. Put back: Mass A 2 kg, Mass B 1 kg, Beam mass 2 kg.`));
    assert.deepEqual((await tab.evaluate(PREDICTION)).sliders, { ...p, beamLength: 0.5 });
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a slider moved after a result ends the test and puts back its other changes; testing again keeps the first mark', { timeout: 60000 }, async () => {
  const p = withDefaults('pendulum');
  const [q] = lesson('pendulum', p);
  const other = Object.keys(p).find((key) => !q.changes.some((c) => c.key === key));
  const tab = await pendulumFile('pendulum-slide.html');
  try {
    await tab.evaluate(PREDICT(wrong(q)));
    await tab.evaluate(`document.getElementById('test').click()`);
    await tab.evaluate(PREDICT(q.answer)); // the answer the first result showed
    const again = await tab.evaluate(PREDICTION);
    assert.deepEqual([again.verdict, again.tried], [verdictText(q, q.answer), `: 1 of ${get('pendulum').physics.lesson.length} tried, 0 held`]);
    assert.ok(again.marks.includes(`mark-${q.id}:cross`), `the first prediction's mark stays: ${again.marks.join(' ')}`);

    const moved = await tab.evaluate(slide(other, p[other] + 10 * SPECS.pendulum.params[other].step));
    const now = { ...p, [other]: moved };
    const after = await tab.evaluate(PREDICTION);
    assert.deepEqual(after.sliders, now, 'the test’s change is put back; the moved slider keeps its value');
    assert.deepEqual([after.button, after.verdict, after.change], ['Test it', '', changeLine('pendulum', lesson('pendulum', now)[0])]);
    assert.equal(after.results, resultsOf('pendulum', now));
    const rows = resultRows('pendulum', get('pendulum').physics.summary(now));
    assert.equal(after.announce, typeset(`${putBackLine('pendulum', q.changes)} ${rows.map(([name, value]) => `${name} ${value}`).join(', ')}.`), 'what was put back is said, then the new results');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a double-click on Test it keeps the result, Test it with no answer picked says so, and Enter on a picked answer tests it', { timeout: 60000 }, async () => {
  const [q] = lesson('pendulum', withDefaults('pendulum'));
  const tab = await pendulumFile('pendulum-double.html');
  try {
    await tab.evaluate(`document.getElementById('predict').open = true`);
    await clickAt(tab, '#test');
    const none = await tab.evaluate(PREDICTION);
    assert.deepEqual([none.button, none.verdict, none.announce, none.focused], ['Test it', 'Pick an answer first.', 'Pick an answer first.', `prediction=${q.options[0][0]}`], 'it says so, and the focus goes to the answers');
    await tab.evaluate(`document.querySelector('#options input[value="${q.answer}"]').closest('label').click()`);
    assert.equal((await tab.evaluate(PREDICTION)).verdict, '', 'a pick clears the note');
    await clickAt(tab, '#test', { clicks: [1, 2] });
    const tested = await tab.evaluate(PREDICTION);
    assert.deepEqual([tested.button, tested.verdict], ['Put it back', verdictText(q, q.answer)], 'the second click does not put it back');
    for (const c of q.changes) assert.equal(tested.sliders[c.key], c.to);

    await clickAt(tab, '#test'); // Put it back
    await tab.evaluate(`(() => {
      const input = document.querySelector('#options input[value="${q.answer}"]');
      input.closest('label').click();
      input.focus();
    })()`);
    await press(tab, 'Enter');
    const entered = await tab.evaluate(PREDICTION);
    assert.deepEqual([entered.button, entered.verdict, entered.focused], ['Put it back', verdictText(q, q.answer), 'test'], 'Enter on the picked answer');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a window resized during a test sizes the stage as the scene before the test would be, so Put it back moves nothing', { timeout: 60000 }, async () => {
  const p = withDefaults('projectile');
  const [q] = lesson('projectile', p); // aimed higher, the drawing is taller
  const tab = await openFile(await buildPage({ template: 'projectile', params: p }), 'projectile-resize.html', '');
  // Sets the window's width and returns the stage's height once the page has laid itself out.
  const stageAt = async (width) => {
    await tab.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await tab.evaluate(TWO_FRAMES);
    return tab.evaluate(`document.getElementById('stage').clientHeight`);
  };
  try {
    const wide = await stageAt(1200); // with no test
    const narrow = await stageAt(WIDTH);
    await tab.evaluate(PREDICT(q.answer));
    assert.equal(await stageAt(WIDTH), narrow, 'the test keeps the stage');
    assert.equal(await stageAt(1200), wide, 'widened during the test');
    await tab.evaluate(`document.getElementById('test').click()`);
    assert.equal(await stageAt(1200), wide, 'after Put it back');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a param off its slider’s steps is shown as the scene uses it, not as the slider rounds it', { timeout: 60000 }, async () => {
  const p = { ...withDefaults('collision'), mass2: 0.25 }; // between the Mass B slider's 0.1 kg steps
  const [offStep, onStep] = [0.25, 0.5].map((v) => valueText(SPECS.collision.params.mass2, v)); // "0.25 kg", "0.5 kg"
  const tab = await openFile(await buildPage({ template: 'collision', params: p }), 'collision-off-step.html', '');
  const read = `(() => {
    const slider = document.getElementById('param-mass2');
    return [slider.closest('.given-row').querySelector('.value').textContent, slider.getAttribute('aria-valuetext'), Number(slider.value)];
  })()`;
  try {
    const [shown, said, held] = await tab.evaluate(read);
    assert.notEqual(held, 0.25, 'the slider itself holds a step');
    assert.deepEqual([shown, said], [offStep, offStep], 'the label and what a screen reader hears');
    const [q] = lesson('collision', p);
    await tab.evaluate(PREDICT(q.answer));
    await tab.evaluate(`document.getElementById('test').click()`);
    assert.deepEqual((await tab.evaluate(read)).slice(0, 2), [offStep, offStep], 'after a test is put back');
    await tab.evaluate(slide('mass2', 0.5));
    assert.deepEqual((await tab.evaluate(read)).slice(0, 2), [onStep, onStep], 'moved by hand');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('Next shows each question in turn; with one question there is no Next, and with none the card says so; at 600 px the card sits between the controls and the sliders', { timeout: 60000 }, async () => {
  const qs = lesson('pendulum', withDefaults('pendulum'));
  const tab = await pendulumFile('pendulum-next.html');
  try {
    const tops = await tab.evaluate(`Object.fromEntries(['.figure', '.controls', '#lesson', '.given'].map((s) => [s, document.querySelector(s).getBoundingClientRect().top]))`);
    assert.ok(tops['.figure'] < tops['.controls'] && tops['.controls'] < tops['#lesson'] && tops['#lesson'] < tops['.given'], `one column: figure, controls, card, sliders: ${JSON.stringify(tops)}`);
    for (const q of [...qs.slice(1), qs[0]]) {
      assert.equal((await tab.evaluate(PREDICTION)).next, true, 'Next is shown'); // .click() would press a hidden button too
      await tab.evaluate(`document.getElementById('next').click()`);
      const shown = await tab.evaluate(PREDICTION);
      assert.deepEqual([shown.ask, shown.change, shown.options], [typeset(q.ask), changeLine('pendulum', q), q.options.map(([k]) => k)]);
    }
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
  for (const n of [1, 0]) {
    const { template, params } = posing(n);
    const one = await openFile(await buildPage({ template, params }), `posing-${n}.html`, '');
    try {
      const shown = await one.evaluate(PREDICTION);
      if (n) assert.deepEqual([shown.next, shown.testShown, shown.ask], [false, true, typeset(lesson(template, params)[0].ask)], `${template} ${JSON.stringify(params)}: one question, no Next`);
      else assert.deepEqual([shown.next, shown.testShown, shown.options, shown.verdict], [false, false, [], 'No question fits these settings. Move a slider and look again.'], `${template} ${JSON.stringify(params)}: no question`);
      assert.deepEqual(one.problems, []);
    } finally {
      await one.close();
    }
  }
});

// Counts from before the page's own code runs: the page's frame() runs in each animation frame (all callbacks of one
// frame get its timestamp; one render loop runs frame() once), and the shader programs WebGL makes.
const COUNTERS = `(() => {
  const frames = new Map();
  window.__frames = frames;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) => raf((now) => {
    if (callback.name === 'frame') frames.set(now, (frames.get(now) ?? 0) + 1);
    callback(now);
  });
  window.__programs = 0;
  for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const create = gl.prototype.createProgram;
    gl.prototype.createProgram = function () {
      window.__programs++;
      return create.call(this);
    };
  }
})()`;

test('while the pendulum plays its readouts hold still; there is one render loop, and slider moves reuse the shader programs', { timeout: 120000 }, async () => {
  const tab = await pendulumFile('pendulum-loops.html', { motion: true, init: COUNTERS });
  try {
    await playing(tab);
    const seen = await tab.evaluate(`new Promise((resolve) => {
      const clock = document.getElementById('clock');
      let writes = 0;
      new MutationObserver((records) => (writes += records.length)).observe(clock, { attributeFilter: ['aria-valuetext'] });
      const frames = [];
      const look = () => {
        frames.push({
          items: [...document.querySelectorAll('#energy .stores li')].map((li) => li.getBoundingClientRect().width),
          values: [...document.querySelectorAll('#energy .stores .value')].map((v) => v.textContent).join('|'),
          time: document.getElementById('time').textContent,
        });
        if (frames.length < 40) requestAnimationFrame(look);
        else resolve({ frames, writes, valuetext: clock.getAttribute('aria-valuetext'), timeHidden: document.getElementById('time').getAttribute('aria-hidden') });
      };
      requestAnimationFrame(look);
    })`);
    assert.ok(new Set(seen.frames.map((f) => f.time)).size > 5, 'it plays');
    assert.ok(new Set(seen.frames.map((f) => f.values)).size > 5, 'the energy readings change as it swings');
    assert.equal(new Set(seen.frames.map((f) => JSON.stringify(f.items))).size, 1, 'the legend keeps its widths');
    assert.deepEqual([seen.writes, seen.valuetext, seen.timeHidden], [0, 'playing', 'true'], 'the time slider says "playing" once, not a time each frame; the clock text is not read out');

    const programs = await tab.evaluate('window.__programs');
    assert.ok(programs > 0, 'the drawing is made with shader programs');
    for (const v of [2.5, 3, 3.5]) {
      await tab.evaluate(slide('length', v));
      await tab.evaluate(TWO_FRAMES);
    }
    for (const view of ['diagram', 'lift']) {
      await tab.evaluate(pick(view));
      await tab.evaluate(TWO_FRAMES);
    }
    assert.equal(await tab.evaluate('window.__programs'), programs, 'slider moves and view changes make no new shader programs');
    assert.equal(await tab.evaluate('Math.max(...window.__frames.values())'), 1, 'one frame() an animation frame, through slider moves and view changes');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('the page code writes markup only for the templates’ own MathML formulas', async () => {
  const root = fileURLToPath(new URL('src/page/', ROOT));
  const hits = [];
  for (const file of (await readdir(root, { recursive: true })).filter((f) => /\.(js|html)$/.test(f)).sort()) {
    for (const line of (await readFile(join(root, file), 'utf8')).split('\n')) {
      if (/innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|setHTMLUnsafe|parseHTMLUnsafe|srcdoc/.test(line)) hits.push(`${relative(root, join(root, file))}: ${line.trim()}`);
    }
  }
  assert.deepEqual(hits, [
    "app.js: $('formula').innerHTML = entry.scene.formula; // MathML from the template's own module",
    "sheet.js: maths.innerHTML = s.formula; // MathML from the template's own module",
  ]);
});

// ---- The cheat sheet ----

// Elements that stick out past the right edge of the window (the maths scrolls in its own frame, so its insides may).
const OVERFLOW = `[...document.querySelectorAll('body *')]
  .filter((el) => !el.parentElement.closest('.maths, .sketch') && el.getBoundingClientRect().right > window.innerWidth + 0.5)
  .map((el) => el.tagName + (el.id ? '#' + el.id : '') + (el.className?.baseVal ?? el.className ? '.' + (el.className.baseVal ?? el.className) : ''))`;
const SHEET = `(() => [...document.querySelectorAll('.card')].map((card) => ({
  title: card.querySelector('h2').textContent,
  formula: card.querySelector('.maths math') !== null,
  symbols: card.querySelectorAll('.symbols dt').length,
  subs: card.querySelectorAll('.symbols dt sub').length,
  fractions: [...card.querySelectorAll('.symbols dt mfrac')].map((f) => [...f.children].map((c) => c.textContent).join('/')),
  column: card.querySelector('.symbols dd').getBoundingClientRect().left - card.querySelector('.symbols').getBoundingClientRect().left,
  units: [...card.querySelectorAll('.symbols .unit')].map((u) => u.textContent),
  example: [...card.querySelectorAll('.example p')].map((p) => p.textContent),
  lists: [...card.querySelectorAll('ul')].map((ul) => ul.children.length),
})))()`;
// What a line of the sheet reads as on the page: typeset, with "m_A" set as m and a subscript A.
const sheetLine = (text) => typeset(text).replace(/_([A-Za-z0-9]+)/g, '$1');

test('the cheat sheet of every template reads at 600 px with no overflow and no console errors, and prints plain, each card on one Letter page', { timeout: 60000 }, async () => {
  const tab = await openFile(await buildSheet({ templates: TEMPLATES }), 'sheet.html', '');
  try {
    const cards = await tab.evaluate(SHEET);
    assert.equal(cards.length, TEMPLATES.length);
    TEMPLATES.forEach((template, i) => {
      const s = sheet(template);
      const card = cards[i];
      assert.equal(card.title, s.title);
      assert.ok(card.formula, `${template}: the formula is there, as MathML`);
      assert.equal(card.symbols, s.symbols.length, `${template}: every symbol`);
      assert.equal(card.subs, s.symbols.filter(([sym]) => sym.includes('_')).length, `${template}: subscripts are set as subscripts`);
      const derivatives = s.symbols.filter(([sym]) => sym.includes('/')).map(([sym]) => typeset(sym));
      assert.deepEqual(card.fractions, derivatives, `${template}: a derivative is stacked, as in the formula`);
      // Written in a line, d²𝐫/dt² put the meanings 62 px in; stacked, they start where a two-letter symbol's do.
      if (derivatives.some((d) => d.includes('²'))) assert.ok(card.column < 45, `${template}: meanings start ${card.column} px in`);
      assert.deepEqual(card.units, s.symbols.map(([, , unit]) => `(${unit || 'no unit'})`));
      assert.deepEqual(card.example, s.example.map(sheetLine), `${template}: the worked example from the physics module`);
      assert.deepEqual(card.lists, [s.assumptions.length, 2], `${template}: its assumptions and two common mistakes`);
    });
    // The pendulum's example, checked by hand: 4·√(2/9.81)·K(sin 15°) = 2.886 s.
    assert.ok(cards[TEMPLATES.indexOf('pendulum')].example[1].endsWith('= 2.886 s.'));
    assert.deepEqual(await tab.evaluate(OVERFLOW), [], 'nothing sticks out at 600 px');
    await tab.send('Emulation.setEmulatedMedia', { media: 'print' });
    assert.equal(await tab.evaluate(`getComputedStyle(document.getElementById('paper')).display`), 'none', 'printed on plain paper');
    // Letter less the sheet's 12 mm print margins: 725 × 965 px. A card taller than that splits across two pages.
    await tab.send('Emulation.setDeviceMetricsOverride', { width: 725, height: 965, deviceScaleFactor: 1, mobile: false });
    const tall = await tab.evaluate(`[...document.querySelectorAll('.card')].filter((c) => c.getBoundingClientRect().height > 965).map((c) => c.querySelector('h2').textContent + ' ' + Math.round(c.getBoundingClientRect().height) + ' px')`);
    assert.deepEqual(tall, [], 'every card fits on one printed Letter page');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

// Markup where the page expects a name; if it were read as HTML, its image would fail to load and retitle the page.
const MARKUP = `<img src="x" onerror="document.title = 'INJECTED'">`;
// Elements that markup in a message would have made, and the document's title.
const INJECTED = `[document.querySelectorAll('#msg *, #tutor-note *, #verdict *, img').length, document.title]`;

test('the cheat sheet holds bad arguments to the server’s shape, and shows a name as text', { timeout: 60000 }, async () => {
  for (const [args, message] of [
    [['pendulum'], `The cheat sheet needs a list of 1 to ${TEMPLATES.length} templates.`], // the list, not an object holding it
    [{}, `The cheat sheet needs a list of 1 to ${TEMPLATES.length} templates.`], // no templates
    [{ templates: [] }, `The cheat sheet needs a list of 1 to ${TEMPLATES.length} templates.`],
    [{ templates: ['pendulum', 'warp-drive'] }, 'There is no template "warp-drive".'],
    [{ templates: ['spring', 'spring'] }, 'List each template once.'],
    [{ templates: ['orbit'], format: 'A4' }, 'The cheat sheet takes only templates, not "format".'],
    [{ templates: [{ toString: 'pendulum' }] }, 'The templates are names, such as "pendulum".'],
    [{ templates: [MARKUP] }, `There is no template "${MARKUP}".`],
  ]) {
    const tab = await openFile(await buildSheet(args), 'bad-sheet.html', '');
    try {
      assert.deepEqual(await tab.evaluate(`[document.getElementById('msg').textContent, document.querySelectorAll('.card').length]`), [message, 0], JSON.stringify(args));
      assert.deepEqual(await tab.evaluate(INJECTED), [0, 'Cheat sheet'], 'nothing in a message is read as HTML');
      assert.deepEqual(tab.problems, []);
    } finally {
      await tab.close();
    }
  }
});

// ---- Inside an MCP Apps host ----

// The host: a page in an iframe that starts with no width, as a host shows it before laying it out. The frame is
// sandboxed with scripts allowed and nothing else, as the MCP Apps docs show it: no forms, no same origin.
// Messages from the iframe go to Node through a binding; Node's go in with postMessage.
const HOST = (resource) => `<!doctype html><html><body style="margin:0">
<iframe id="f" src="${resource}" sandbox="allow-scripts" style="display:block;width:0;height:1400px;border:0"></iframe>
<script>
const f = document.getElementById('f');
window.addEventListener('message', (e) => {
  if (e.source === f.contentWindow) __toNode(JSON.stringify(e.data));
});
window.__send = (m) => f.contentWindow.postMessage(m, '*');
</script></body></html>`;

// Opens a page (the scene unless html is given) in the stand-in host with these host capabilities, reduced motion
// unless motion is asked for. init: a script to run in the host page and in the frame before their own. Returns the
// tab, the bridge, and ways to reach into the frame.
async function openHost(capabilities, { html, name = 'resource.html', motion = false, init = '' } = {}) {
  await writeFile(join(browser.work, name), html ?? (await buildPage()));
  await writeFile(join(browser.work, `host-${name}`), HOST(name));
  const tab = await openTab(browser.cdp);
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1400, deviceScaleFactor: 1, mobile: false });
  if (!motion) await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (init) await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await tab.send('Runtime.addBinding', { name: '__toNode' });
  const transport = {
    async start() {},
    async send(message) {
      await tab.evaluate(`window.__send(${JSON.stringify(message)})`);
    },
    async close() {},
  };
  tab.on(({ method, params }) => {
    if (method === 'Runtime.bindingCalled' && params.name === '__toNode') transport.onmessage?.(JSON.parse(params.payload));
  });
  const bridge = new AppBridge(null, { name: 'page test host', version: '0.0.0' }, capabilities, { hostContext: { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] } });
  const initialized = new Promise((resolve) => {
    bridge.oninitialized = resolve;
  });
  bridge.onrequestdisplaymode = async ({ mode }) => ({ mode });
  await bridge.connect(transport);
  await tab.navigate(pathToFileURL(join(browser.work, `host-${name}`)).href);
  await initialized;

  // The page's own DOM, through an isolated world in its frame. Each step is a student's act, so it runs with a user
  // gesture: without one, a sandboxed frame may not move the focus.
  const { frameTree } = await tab.send('Page.getFrameTree');
  const { executionContextId: frame } = await tab.send('Page.createIsolatedWorld', { frameId: frameTree.childFrames[0].frame.id, worldName: 'page-test' });
  const inFrame = (expression) => tab.evaluate(expression, frame, { userGesture: true });
  const state = () => inFrame(STATE);
  return {
    tab,
    bridge,
    frame,
    inFrame,
    state,
    width: (px) => tab.evaluate(`document.getElementById('f').style.width = '${px}px'`),
    call: (args) => bridge.sendToolInput({ arguments: args }),
    opened: (template) => until(state, (s) => s.title === SPECS[template].title && !s.msgShown, `${template} opens`),
  };
}

test('in an MCP Apps host the page shows each tool call, recovers from a hidden frame and keeps nothing of a refused scene', { timeout: 300000 }, async (t) => {
  const { tab, bridge, frame, inFrame, state, width, call, opened } = await openHost({});
  const contexts = [];
  bridge.onupdatemodelcontext = async (params) => {
    contexts.push(params);
    return {};
  };
  try {

    for (const template of TEMPLATES) {
      await t.test(`${template}: opened while hidden, drawn once it has a width, then refused with nothing left over`, async () => {
        await width(0);
        await call({ template, params: withDefaults(template) });
        await opened(template);
        await width(WIDTH);
        await until(() => inFrame(SIZED), (ok) => ok, 'graphs and energy bar sized once the frame has a width');
        const shown = await drawing(tab, frame);
        assert.ok(shown.ink > INKED, `the figure is drawn once the frame has a width (${shown.ink} dark pixels)`);

        const [first, s] = Object.entries(SPECS[template].params)[0];
        await call({ template, params: { [first]: s.max + 10 * s.step } });
        const refused = await until(state, (st) => st.msgShown, 'the refusal');
        assert.equal(refused.msg, typeset(`Scene not shown: "${s.label}" must be between ${s.min} and ${s.max}`));
        assert.deepEqual(
          [refused.title, refused.graphs, refused.stores, refused.sliders, refused.labels, refused.results, refused.live, refused.describe, refused.notes, refused.assumptions, refused.lesson, refused.formula, refused.playDisabled],
          ['Mechanics scene', 0, 0, 0, 0, '', '', '', '', '', false, 0, true],
          'nothing of the last scene is left',
        );
        assert.equal((await drawing(tab, frame)).ink, 0, 'the last drawing is gone from the canvas');
      });
    }

    await t.test('a refusal clears the drawing even when the stage keeps its size', async () => {
      // So narrow that the pendulum and the empty stage are equally tall: no resize clears the canvas.
      await width(280);
      await call({ template: 'pendulum' });
      await opened('pendulum');
      const height = `document.getElementById('stage').clientHeight`;
      const tall = await inFrame(height);
      assert.ok((await drawing(tab, frame)).ink > INKED, 'the pendulum is drawn');
      const [first, s] = Object.entries(SPECS.pendulum.params)[0];
      await call({ template: 'pendulum', params: { [first]: s.max + 10 * s.step } });
      await until(state, (st) => st.msgShown, 'the refusal');
      assert.equal((await drawing(tab, frame)).ink, 0, 'the last drawing is gone from the canvas');
      assert.equal(await inFrame(height), tall, 'the stage kept its size');
      await width(WIDTH);
    });

    await t.test('arguments the server would refuse are refused here too, and a name in them is shown as text', async () => {
      const cases = [
        [{ template: 'spring', params: null }, 'Scene not shown: params must be named numbers.'],
        [{ template: 'spring', params: [1] }, 'Scene not shown: params must be named numbers.'],
        [{ template: 'spring', params: {}, extra: 1 }, 'Scene not shown: visualize takes a template and params, not "extra".'],
        [{ template: 'spring', params: {}, '': 1 }, 'Scene not shown: visualize takes a template and params, not "".'],
        [{ template: 7 }, 'Unknown scene "7".'],
        [{ template: MARKUP }, `Unknown scene "${MARKUP}".`],
        [{ template: 'spring', params: { [MARKUP]: 1 } }, `Scene not shown: "${MARKUP}" does not apply to spring`],
        [{ template: 'spring', params: { mass: '2' } }, 'Scene not shown: "Mass" must be between 0.1 and 20'],
      ];
      for (const [args, message] of cases) {
        await call({ template: 'pendulum' });
        await opened('pendulum');
        await call(args);
        const shown = await until(state, (s) => s.msgShown, `the refusal of ${JSON.stringify(args)}`);
        assert.equal(shown.msg, message);
        assert.deepEqual([shown.title, shown.graphs], ['Mechanics scene', 0], 'no stale scene');
        assert.deepEqual(await inFrame(INJECTED), [0, 'Mechanics scene'], 'nothing in the message is read as HTML');
      }
    });

    await t.test('in the sandboxed frame the card and the tutor box work from the keyboard: Enter and Space press their buttons', async () => {
      await call({ template: 'pendulum' });
      await opened('pendulum');
      const [q] = lesson('pendulum', withDefaults('pendulum'));
      await inFrame(`document.getElementById('predict').open = true; document.getElementById('test').focus()`);
      await press(tab, 'Enter');
      const none = await inFrame(PREDICTION);
      assert.deepEqual([none.button, none.verdict, none.focused], ['Test it', 'Pick an answer first.', `prediction=${q.options[0][0]}`], 'with nothing picked it says so and goes to the answers');
      await inFrame(`document.querySelector('#options input[value="${q.answer}"]').checked = true; document.getElementById('test').focus()`);
      await press(tab, 'Enter');
      const tested = await inFrame(PREDICTION);
      assert.deepEqual([tested.button, tested.verdict, tested.focused], ['Put it back', verdictText(q, q.answer), 'test']);
      await press(tab, 'Space');
      const back = await inFrame(PREDICTION);
      assert.deepEqual([back.button, back.verdict, back.sliders], ['Test it', '', withDefaults('pendulum')]);
      // A key held down presses once: its repeats neither put the result back nor ask for a pick.
      await inFrame(`document.querySelector('#options input[value="${q.answer}"]').checked = true; document.getElementById('test').focus()`);
      await press(tab, 'Enter', 4);
      const held = await inFrame(PREDICTION);
      assert.deepEqual([held.button, held.verdict, held.focused], ['Put it back', verdictText(q, q.answer), 'test'], 'Enter held on Test it');
      await press(tab, 'Space', 4);
      const heldBack = await inFrame(PREDICTION);
      assert.deepEqual([heldBack.button, heldBack.verdict, heldBack.sliders], ['Test it', '', withDefaults('pendulum')], 'Space held on Put it back');
      // Only Enter's repeats are held back: a held arrow or page key still scrolls the page from these buttons.
      const repeats = `['test', 'send'].flatMap((id) => ['Enter', 'ArrowDown', 'PageDown', 'ArrowUp', 'PageUp', ' '].map((key) => {
        const e = new KeyboardEvent('keydown', { key, repeat: true, cancelable: true, bubbles: true });
        document.getElementById(id).dispatchEvent(e);
        return e.defaultPrevented;
      }))`;
      const enterOnly = [true, false, false, false, false, false];
      assert.deepEqual(await inFrame(repeats), [...enterOnly, ...enterOnly], 'repeats held back: Enter only');
      await inFrame(`document.getElementById('tutor').open = true; document.getElementById('tutor-text').value = 'Typed, then sent from the keyboard.'; document.getElementById('send').focus()`);
      await press(tab, 'Space');
      const note = await until(() => inFrame(`document.getElementById('tutor-note').textContent`), (text) => text !== '', 'the tutor box answers');
      assert.equal(note, 'This page cannot post to the chat here. Copy the text below into the chat instead.');
      await inFrame(`document.getElementById('tutor-text').value = ''; document.getElementById('send').focus()`);
      await press(tab, 'Enter');
      assert.deepEqual(await inFrame(`[document.getElementById('tutor-note').textContent, document.activeElement.id]`), ['Write what you think first.', 'tutor-text'], 'an empty box says so and takes the focus');
    });

    await t.test('a failed or cancelled tool call says so and drops the scene', async () => {
      await call({ template: 'spring' });
      await opened('spring');
      await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'Scene refused: no.' }] });
      const failed = await until(state, (s) => s.msgShown, 'the failure');
      assert.deepEqual([failed.msg, failed.title, failed.graphs], ['The tool call failed: Scene refused: no.', 'Mechanics scene', 0]);
      await call({ template: 'spring' });
      await opened('spring');
      await bridge.sendToolCancelled({ reason: 'stopped' });
      const cancelled = await until(state, (s) => s.msgShown, 'the cancellation');
      assert.deepEqual([cancelled.msg, cancelled.title, cancelled.graphs], ['The tool call was cancelled (stopped), so there is no scene to show.', 'Mechanics scene', 0]);
    });

    await t.test('while it plays nothing is announced and the legend and time slider hold still; a pause is announced', async () => {
      await call({ template: 'orbit', params: { centralMass: 1, orbitRadius: 7000, speedRatio: 1 } });
      const before = await opened('orbit');
      assert.deepEqual([before.outputs, before.liveRegions], [0, ['announce']]);
      await inFrame(`document.getElementById('play').click()`);
      const frames = await inFrame(`new Promise((resolve) => {
        const seen = [];
        const look = () => {
          seen.push({
            items: [...document.querySelectorAll('#energy .stores li')].map((li) => li.getBoundingClientRect().width),
            potential: document.querySelectorAll('#energy .stores .value')[1].textContent,
            clock: document.getElementById('clock').getBoundingClientRect().width,
            time: document.getElementById('time').textContent,
          });
          if (seen.length < 40) requestAnimationFrame(look);
          else resolve(seen);
        };
        requestAnimationFrame(look);
      })`);
      assert.ok(new Set(frames.map((f) => f.time)).size > 5, 'it plays');
      assert.equal(new Set(frames.map((f) => JSON.stringify(f.items))).size, 1, 'the legend keeps its widths');
      assert.deepEqual([...new Set(frames.map((f) => f.potential))], ['0 J/kg'], 'on a circle the height energy stays 0');
      assert.equal(new Set(frames.map((f) => f.clock)).size, 1, 'the time slider keeps its width');
      assert.equal((await state()).announce, before.announce, 'nothing is announced while it plays');
      await inFrame(`document.getElementById('play').click()`);
      const paused = await inFrame(`(() => {
        const rows = [...document.getElementById('live').rows].map((r) => r.cells[0].textContent + ' ' + r.cells[1].textContent);
        return { said: document.getElementById('announce').textContent, shown: 'Paused at ' + document.getElementById('time').textContent + '. ' + rows.join(', ') + '.' };
      })()`);
      assert.equal(paused.said, paused.shown, 'a pause announces the time and the live values');
      // A circle at 7000 km round one Earth mass: energy per kg −GM/(2r) = −3.986e14 / 1.4e7 = −2.85 × 10⁷ J/kg.
      assert.ok(paused.said.includes('Energy per kg −2.85 × 10⁷ J/kg'), paused.said);
    });

    await t.test('the full-page button follows the mode the host sets', async () => {
      assert.equal((await state()).full, 'Full page');
      await inFrame(`document.getElementById('full').click()`);
      await until(state, (s) => s.full === 'Back to the chat', 'fullscreen');
      await inFrame(`document.getElementById('full').click()`);
      await until(state, (s) => s.full === 'Full page', 'back inline');
    });

    await t.test('a host that takes no messages gets the student’s words to copy, and no context updates; a new scene or a refusal leaves nothing of the old one to copy', async () => {
      await call({ template: 'spring' });
      await opened('spring');
      const copy = await inFrame(TUTOR('I think a heavier block swings faster.'));
      assert.equal(copy.note, 'This page cannot post to the chat here. Copy the text below into the chat instead.');
      assert.deepEqual([copy.copyShown, copy.focused, copy.top], [true, 'copy-text', 0], 'shown, selected for copying, and scrolled to the student’s words');
      const [words, data] = copy.copy.split('\n\nWhat I am looking at (JSON): ');
      assert.equal(words, 'I think a heavier block swings faster.');
      assert.deepEqual(JSON.parse(data).params, withDefaults('spring'));
      const BOX = `[document.getElementById('copy').hidden, document.getElementById('copy-text').value, document.getElementById('tutor-note').textContent, document.getElementById('tutor-text').value]`;
      await call({ template: 'pendulum' });
      await opened('pendulum');
      assert.deepEqual(await inFrame(BOX), [true, '', '', 'I think a heavier block swings faster.'], 'the next scene: no spring snapshot to copy; the student’s words stay');

      const marked = await inFrame(TUTOR(`My words: ${MARKUP}`));
      assert.ok(marked.copy.startsWith(`My words: ${MARKUP}\n\n`), 'the student’s words, as they typed them');
      assert.deepEqual(await inFrame(INJECTED), [0, 'Mechanics scene'], 'and read as text');
      await call({ template: 'pendulum', params: { length: 99 } });
      await until(state, (s) => s.msgShown, 'the refusal');
      assert.deepEqual(await inFrame(BOX), [true, '', '', `My words: ${MARKUP}`], 'a refusal: nothing to copy');
      assert.equal(contexts.length, 0, 'no updateModelContext without the capability');
    });

    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

// Setting a text with "!throw!" in it throws, as a bug in one of the page's steps would.
const THROWS = `(() => {
  const own = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  Object.defineProperty(Node.prototype, 'textContent', { ...own, set(text) {
    if (String(text).includes('!throw!')) throw new Error('a step broke');
    own.set.call(this, text);
  } });
})()`;

test('in an MCP Apps host a step that throws says why, and the tool calls after it are still shown', { timeout: 60000 }, async () => {
  const { tab, bridge, state, width, call, opened } = await openHost({}, { init: THROWS });
  try {
    await width(WIDTH);
    await call({ template: 'spring' });
    await opened('spring');
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: '!throw!' }] }); // throws as the page shows it
    const broke = await until(state, (s) => s.msgShown, 'the step that threw says so');
    assert.deepEqual([broke.msg, broke.title, broke.graphs], ['Could not show this scene: a step broke', 'Mechanics scene', 0]);
    await call({ template: 'pendulum' });
    await opened('pendulum');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

// Types into the tutor box and presses Send; reads what the box shows once it has answered.
const TUTOR = (words) => `(async () => {
  const $ = (id) => document.getElementById(id);
  $('tutor').open = true;
  $('tutor-note').textContent = '';
  $('tutor-text').value = ${JSON.stringify(words)};
  $('send').click();
  const end = Date.now() + 10000;
  while (['', 'Sending…'].includes($('tutor-note').textContent) && Date.now() < end) await new Promise((r) => requestAnimationFrame(r));
  return { note: $('tutor-note').textContent, copyShown: !$('copy').hidden, copy: $('copy-text').value, focused: document.activeElement?.id, left: $('tutor-text').value, top: $('copy-text').scrollTop };
})()`;
// The Now table's values as the page shows them, by name; and a snapshot's live values as the page would show them.
const LIVE = `Object.fromEntries([...document.getElementById('live').rows].map((r) => [r.cells[0].textContent, r.cells[1].textContent]))`;
const shownLive = (live) => Object.fromEntries(Object.entries(live).map(([name, value]) => [name, typeset(value)]));

// A slider value, at one slider's end, that its template refuses (an orbit inside its central body, say).
function refusedSlide() {
  for (const template of TEMPLATES) {
    for (const [key, s] of Object.entries(SPECS[template].params)) {
      for (const value of [s.min, s.max]) {
        if (checkParams(template, withDefaults(template, { [key]: value })).length) return { template, key, value };
      }
    }
  }
  throw new Error('no slider value is refused');
}
// Moves a slider to value and lets it go, as a student's drag ends.
const slideAndLetGo = (key, value) => `(() => {
  const input = document.getElementById('param-${key}');
  input.value = '${value}';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
})()`;

test('in a host that takes messages and model context, the tutor box sends the student’s words with a snapshot, and the context follows each change once, not frames', { timeout: 180000 }, async () => {
  const { tab, bridge, inFrame, state, width, call, opened } = await openHost({ message: { text: {} }, updateModelContext: { text: {} } }, { motion: true });
  const PREFIX = 'What the student sees now (JSON): ';
  const contexts = [];
  const messages = [];
  let refuse = false;
  let hold = null; // while set, the host answers a message only once it settles
  bridge.onupdatemodelcontext = async (params) => {
    const { text } = params.content[0];
    contexts.push(text.startsWith(PREFIX) ? JSON.parse(text.slice(PREFIX.length)) : text);
    return {};
  };
  bridge.onmessage = async (params) => {
    messages.push(params);
    await hold;
    return refuse ? { isError: true } : {};
  };
  // Waits for the update an act sends and returns it. Updates arrive in the order they are sent, so an act that sent
  // two would show at the next act's check.
  let told = 0;
  const update = async (what) => {
    await until(() => contexts.length, (n) => n > told, `the update for ${what}`);
    told += 1;
    assert.equal(contexts.length, told, `${what}: one update`);
    return contexts.at(-1);
  };
  // Real pointer input in the frame, which fills the host page from its top left: pressed at the first x, moved
  // through the rest and let go at the last, at height y.
  const pointer = async (y, ...xs) => {
    for (const [i, x] of xs.entries()) await tab.send('Input.dispatchMouseEvent', { type: i ? 'mouseMoved' : 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    await tab.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: xs.at(-1), y, button: 'left', buttons: 0, clickCount: 1 });
  };
  const timeShown = () => inFrame(`document.getElementById('time').textContent`);
  try {
    await width(WIDTH);
    const p = { length: 1.5, startAngle: 20, gravity: 9.81 };
    await call({ template: 'pendulum', params: p });
    await opened('pendulum');
    const first = await update('the scene opening');
    assert.deepEqual([first.template, first.params], ['pendulum', p]);

    // It plays from the opening on, which is one update; while it plays nothing new goes to the host, frame after frame.
    await inFrame(`document.getElementById('play').querySelector('.label-text').textContent === 'Play' && document.getElementById('play').click()`);
    assert.equal((await update('play')).playing, true);
    const times = await inFrame(`new Promise((resolve) => {
      const seen = [];
      const look = () => {
        seen.push(document.getElementById('time').textContent);
        if (seen.length < 40) requestAnimationFrame(look);
        else resolve(seen);
      };
      requestAnimationFrame(look);
    })`);
    assert.ok(new Set(times).size > 5, 'it plays');
    assert.equal(contexts.length, told, 'no updateModelContext while it plays');
    await inFrame(`document.getElementById('play').click()`);
    const paused = await update('a pause');
    assert.equal(paused.playing, false);
    assert.equal(`t = ${paused.time}`, await timeShown(), 'the time it paused at, as shown');
    const track = get('pendulum').physics.track(p);
    assert.deepEqual(paused.live, Object.fromEntries(liveRows('pendulum', track.at(parseFloat(paused.time)), liveScales('pendulum', track))), 'the live values at that time');
    assert.deepEqual(Object.keys(paused.live), Object.values(SPECS.pendulum.live).map((l) => l.label));
    assert.deepEqual(shownLive(paused.live), await inFrame(LIVE), 'the live values the page shows at the pause');
    assert.deepEqual(paused.results, Object.fromEntries(resultRows('pendulum', get('pendulum').physics.summary(p))));

    // A slider dragged and let go is one update, not one an input; so is a key held on it, sent when it comes up.
    await inFrame(`(() => {
      const input = document.getElementById('param-length');
      for (const v of ['1.6', '1.7', '1.8']) {
        input.value = v;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    assert.equal((await update('the slider let go')).params.length, 1.8);
    await inFrame(`document.getElementById('param-length').focus()`);
    await press(tab, 'ArrowRight', 9);
    const now = { ...p, length: 2.3 }; // ten 0.05 m steps up from 1.8 m
    assert.deepEqual((await update('a held arrow key')).params, now);
    await inFrame(`(() => {
      const clock = document.getElementById('clock');
      clock.value = '400';
      clock.dispatchEvent(new Event('input', { bubbles: true }));
      clock.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    const scrubbed = await update('the time slider let go');
    assert.equal(scrubbed.time, `${Number((0.4 * get('pendulum').physics.track(now).horizon).toPrecision(4))} s`);
    await inFrame(`document.getElementById('reset').click()`);
    const reset = await update('Reset');
    assert.equal(reset.time, '0.000 s');

    // A press on a graph moves the time there and pauses; let go, it is one update.
    const [gx, gy, gw] = await inFrame(`(() => {
      const canvas = document.querySelector('#graphs .plot canvas');
      canvas.scrollIntoView({ block: 'center' });
      const r = canvas.getBoundingClientRect();
      return [r.x, r.y + r.height / 2, r.width];
    })()`);
    await pointer(gy, gx + gw * 0.5);
    const graphed = await update('a graph pressed and let go');
    assert.deepEqual([`t = ${graphed.time}`, graphed.playing], [await timeShown(), false]);
    assert.notEqual(graphed.time, reset.time);

    // The next question is one update; a test of it with a wrong pick is one, and its result another.
    const questions = lesson('pendulum', now);
    assert.ok(questions.length > 1, 'a next question to go to');
    const q = questions[(questions.findIndex((x) => x.ask === reset.question.ask) + 1) % questions.length];
    // Enter held on Next moves on once.
    await inFrame(`document.getElementById('predict').open = true; document.getElementById('next').focus()`);
    await press(tab, 'Enter', 10);
    assert.deepEqual((await update('Next question, Enter held')).question, { ask: q.ask, about: q.about, changes: q.changes });
    const choice = wrong(q);
    await inFrame(`document.querySelector('#options input[value="${choice}"]').closest('label').click(); document.getElementById('test').click()`);
    const testing = await update('Test it');
    assert.deepEqual([testing.params, testing.question], [q.after, { ask: q.ask, about: q.about, changes: q.changes }]);
    await untilPlayed(() => inFrame(PREDICTION), (st) => st.verdict !== '', 'the result');
    const outcome = { ask: q.ask, about: q.about, changes: q.changes, picked: optionText(q, choice), answer: optionText(q, q.answer), held: false, explain: q.explain };
    assert.deepEqual((await update('the result')).question, outcome);

    // I disagree opens the tutor box, ready to type in.
    assert.deepEqual(await inFrame(`(() => {
      const disagree = document.getElementById('disagree');
      const was = !disagree.hidden;
      disagree.click();
      return [was, document.getElementById('tutor').open, document.activeElement.id];
    })()`), [true, true, 'tutor-text']);

    // The student argues: their words as plain text, then the snapshot. Send pressed twice before the host answers
    // sends once, and words typed while it sends stay in the box.
    let answer;
    hold = new Promise((resolve) => (answer = resolve));
    const live = await inFrame(LIVE);
    const sending = await inFrame(`(() => {
      const $ = (id) => document.getElementById(id);
      $('tutor-text').value = 'I picked the other way, and I still think so.';
      $('send').click();
      $('send').click();
      return [$('tutor-note').textContent, $('send').getAttribute('aria-disabled')];
    })()`);
    assert.deepEqual(sending, ['Sending…', 'true']);
    await until(() => messages.length, (n) => n > 0, 'the message');
    await inFrame(`document.getElementById('tutor-text').value = 'And another thought'`);
    answer();
    const sent = await until(() => inFrame(`[document.getElementById('tutor-note').textContent, document.getElementById('tutor-text').value, document.getElementById('copy').hidden]`), ([note]) => note !== 'Sending…', 'the send');
    assert.deepEqual(sent, ['Sent to the chat. The tutor answers there.', 'And another thought', true], 'sent, with nothing to copy, and the new words kept');
    hold = null;
    assert.equal(messages.length, 1, 'two presses, one message');
    const [said, snap] = messages[0].content;
    assert.equal(messages[0].role, 'user');
    assert.deepEqual(said, { type: 'text', text: 'I picked the other way, and I still think so.' });
    const data = JSON.parse(snap.text.replace(/^What I am looking at \(JSON\): /, ''));
    assert.deepEqual(data.params, q.after);
    assert.deepEqual(data.question, outcome, 'the wrong pick, as picked: held false');
    assert.deepEqual(shownLive(data.live), live, 'the live values the page shows');
    assert.deepEqual(data.results, Object.fromEntries(resultRows('pendulum', get('pendulum').physics.summary(q.after))));

    await inFrame(`document.getElementById('test').click()`);
    const back = await update('Put it back');
    assert.deepEqual([back.params, back.question], [now, { ask: q.ask, about: q.about, changes: q.changes }]);

    // Tested again with the right pick, the snapshot says so; a message sent with nothing typed meanwhile clears the box.
    await inFrame(PREDICT(q.answer));
    await update('Test it again');
    // The time slider taken to its end gives the result: one update, though the slider's change comes after it.
    await inFrame(`(() => {
      const clock = document.getElementById('clock');
      clock.value = '1000';
      clock.dispatchEvent(new Event('input', { bubbles: true }));
      clock.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    const held = { ...outcome, picked: optionText(q, q.answer), held: true };
    assert.deepEqual((await update('the second result, by the time slider')).question, held);
    const again = await inFrame(TUTOR('A longer rod should swing faster, not slower!'));
    assert.equal(again.note, 'Sent to the chat. The tutor answers there.');
    assert.deepEqual([again.copyShown, again.left], [false, ''], 'nothing to copy, and the box is cleared');
    assert.equal(messages.length, 2);
    const second = JSON.parse(messages[1].content[1].text.replace(/^What I am looking at \(JSON\): /, ''));
    assert.deepEqual(messages[1].content[0], { type: 'text', text: 'A longer rod should swing faster, not slower!' });
    assert.deepEqual([second.params, second.question], [q.after, held]);

    // A slider dragged away and back to where it was fires no change, but the moves end the test: let go, it is one
    // update, with the test's change put back.
    const other = Object.keys(now).find((key) => !q.changes.some((c) => c.key === key));
    const [tx, ty] = await inFrame(`(() => {
      const input = document.getElementById('param-${other}');
      input.scrollIntoView({ block: 'center' });
      const r = input.getBoundingClientRect();
      const share = (input.value - input.min) / (input.max - input.min);
      return [r.x + 9 + (r.width - 18) * share, r.y + r.height / 2]; // the thumb is 18 px wide
    })()`);
    await pointer(ty, tx, tx + 40, tx + 80, tx + 40, tx);
    const ended = await update('a slider dragged away and back');
    assert.deepEqual([ended.params, ended.question], [now, { ask: q.ask, about: q.about, changes: q.changes }]);

    // Enter held on Send sends once: its repeats after the chat has answered neither send again nor ask for words.
    await inFrame(`(() => {
      const $ = (id) => document.getElementById(id);
      $('tutor-note').textContent = '';
      $('tutor-text').value = 'Held down.';
      $('send').focus();
    })()`);
    const note = `document.getElementById('tutor-note').textContent`;
    await press(tab, 'Enter', 4, () => until(() => inFrame(note), (text) => text === 'Sent to the chat. The tutor answers there.', 'the first press sent'));
    assert.deepEqual(await inFrame(`[${note}, document.activeElement.id, document.getElementById('tutor-text').value]`), ['Sent to the chat. The tutor answers there.', 'send', ''], 'Enter held on Send');
    assert.deepEqual([messages.length, messages[2].content[0].text], [3, 'Held down.'], 'one message');

    // A host that turns the message down: the words are kept to copy.
    refuse = true;
    const turned = await inFrame(TUTOR('Still not convinced.'));
    assert.equal(turned.note, 'It could not be sent (the chat turned it down). Copy the text below into the chat instead.');
    assert.ok(turned.copyShown && turned.copy.startsWith('Still not convinced.\n\nWhat I am looking at (JSON): {'));

    // With no scene shown the context says just that, once per act: never the refusal, which may be the tool's text.
    const refused = refusedSlide();
    await call({ template: refused.template });
    await opened(refused.template);
    assert.equal((await update(`${refused.template} opening`)).template, refused.template);
    assert.equal((await update(`${refused.template} plays`)).playing, true);
    await inFrame(slideAndLetGo(refused.key, refused.value));
    await until(state, (s) => s.msgShown, 'the refused slider value');
    assert.equal(await update('a refused slider value let go'), 'No scene is shown.');
    await call({ template: 'pendulum' });
    await opened('pendulum');
    await update('the pendulum opening');
    await update('the pendulum plays');
    await call({ template: 'pendulum', params: { length: 99 } });
    await until(state, (s) => s.msgShown, 'the refused call');
    assert.equal(await update('a refused tool call'), 'No scene is shown.');
    for (const [what, end] of [
      ['a failed tool call', () => bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: `Scene refused: ${MARKUP}` }] })],
      ['a cancelled tool call', () => bridge.sendToolCancelled({ reason: 'stopped' })],
    ]) {
      await call({ template: 'spring' });
      await opened('spring');
      await update('the spring opening');
      await update('the spring plays');
      await end();
      await until(state, (s) => s.msgShown, what);
      assert.equal(await update(what), 'No scene is shown.');
    }
    await call({ template: 'pendulum' });
    await opened('pendulum');
    assert.equal((await update('the last scene')).template, 'pendulum', 'and nothing more came after a refusal');
    assert.deepEqual((await state()).liveRegions, ['announce']);
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('a host that lists the kinds of content it takes gets text only where it lists text, or lists nothing', { timeout: 60000 }, async () => {
  const { tab, bridge, inFrame, width, call, opened } = await openHost({ message: {}, updateModelContext: { image: {} } });
  const contexts = [];
  const messages = [];
  bridge.onupdatemodelcontext = async (params) => {
    contexts.push(params);
    return {};
  };
  bridge.onmessage = async (params) => {
    messages.push(params);
    return {};
  };
  try {
    await width(WIDTH);
    await call({ template: 'spring' });
    await opened('spring');
    const sent = await inFrame(TUTOR('A heavier block swings more slowly.'));
    assert.deepEqual([sent.note, messages.length], ['Sent to the chat. The tutor answers there.', 1], 'message: {} lists no kinds, so it takes text');
    assert.equal(contexts.length, 0, 'updateModelContext lists images only, so no text goes to it (an update would have come before the message)');
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});

test('in an MCP Apps host the cheat sheet shows the templates the tool was called with, and a refused call does not stop the ones after it', { timeout: 60000 }, async () => {
  const { tab, inFrame, width, call, bridge } = await openHost({}, { html: await buildSheet(), name: 'sheet-resource.html' });
  try {
    await width(WIDTH);
    await call({ templates: ['orbit', 'wave'] });
    await until(() => inFrame(`[...document.querySelectorAll('.card h2')].map((h) => h.textContent).join('|')`), (t) => t === `${SPECS.orbit.title}|${SPECS.wave.title}`, 'two cards');
    assert.equal(await inFrame(`document.getElementById('msg').hidden`), true);
    await bridge.sendToolResult({ isError: true, content: [{ type: 'text', text: 'no.' }] });
    await until(() => inFrame(`[document.getElementById('msg').textContent, document.querySelectorAll('.card').length].join('|')`), (t) => t === 'The tool call failed: no.|0', 'the failure');
    // A call with a name that is not text is refused, and the calls after it are still shown.
    await call({ templates: [{ toString: 'pendulum' }] });
    await until(() => inFrame(`document.getElementById('msg').textContent`), (t) => t === 'The templates are names, such as "pendulum".', 'the refusal');
    await call({ templates: ['orbit'] });
    await until(() => inFrame(`[...document.querySelectorAll('.card h2')].map((h) => h.textContent).join('|')`), (t) => t === SPECS.orbit.title, 'the next call');
    assert.equal(await inFrame(`document.getElementById('msg').hidden`), true);
    assert.deepEqual(tab.problems, []);
  } finally {
    await tab.close();
  }
});
