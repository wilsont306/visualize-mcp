import { test } from 'node:test';
import assert from 'node:assert/strict';
import fsp, { cp, copyFile, mkdir, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { TEMPLATES, TEMPLATES_DIR, catalog, checkParams, discover, get, liveRows, withDefaults } from '../src/registry.js';
import { contractProblem, makeCatalog } from '../src/core/catalog.js';
import { IDEAS } from '../src/page/palette.js';

const ROOT = new URL('../', import.meta.url);

// A made-up template, a puck gliding over ice, that names nothing outside its own folder.
const TOPIC = 'a puck gliding over frictionless ice at a steady speed (the test fixture).';
const FIXTURE_PHYSICS = `export const spec = {
  title: 'Gliding puck',
  topic: ${JSON.stringify(TOPIC)},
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
const FIXTURE_FILES = { 'physics.js': FIXTURE_PHYSICS, 'scene.js': FIXTURE_SCENE };

const load = (source) => import(`data:text/javascript,${encodeURIComponent(source)}`);
const fixturePhysics = await load(FIXTURE_PHYSICS);
const fixtureScene = await load(FIXTURE_SCENE);

// A fresh catalog entry for the fixture, with its own copy of the spec and graphs, so a test can break one part.
const entry = (name = 'fixture') => ({
  name,
  physics: { ...fixturePhysics, spec: structuredClone(fixturePhysics.spec), graphs: structuredClone(fixturePhysics.graphs) },
  scene: { ...fixtureScene },
});

// Writes { folder: { file: source } } and { file: text } into a new directory and returns its URL.
async function templatesDir(files) {
  const dir = await mkdtemp(join(tmpdir(), 'visualize-templates-'));
  for (const [name, content] of Object.entries(files)) {
    if (typeof content === 'string') {
      await writeFile(join(dir, name), content);
      continue;
    }
    await mkdir(join(dir, name));
    for (const [file, source] of Object.entries(content)) await writeFile(join(dir, name, file), source);
  }
  return pathToFileURL(`${dir}/`);
}

// ---- The templates in src/templates ----

test('every template folder is discovered, in name order', async () => {
  const folders = (await readdir(TEMPLATES_DIR, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  assert.deepEqual(TEMPLATES, folders.sort());
  assert.deepEqual(catalog.entries.map((e) => e.name), TEMPLATES);
});

test('every discovered template keeps the contract: a spec, results, defaults in range, a scene builder, graphs and a refusal', () => {
  for (const e of catalog.entries) {
    assert.equal(contractProblem(e), null, e.name);
    const { spec } = e.physics;
    assert.ok(Object.keys(spec.results).length > 0, `${e.name} has results`);
    for (const [name, s] of Object.entries(spec.params)) assert.ok(s.min <= s.def && s.def <= s.max, `${e.name} ${name} default ${s.def}`);
    assert.equal(typeof e.scene.build, 'function', `${e.name} scene.build`);
    assert.ok(e.physics.graphs.length > 0, `${e.name} graphs`);
    assert.equal(typeof e.physics.refuse, 'function', `${e.name} refuse`);
    assert.deepEqual(checkParams(e.name, {}), [], `${e.name}: the defaults are accepted`);
  }
});

test('every template says where its energy is: a unit, and stores with a key, label and idea', () => {
  for (const { name, physics } of catalog.entries) {
    assert.equal(typeof physics.energy?.unit, 'string', `${name} energy.unit`);
    assert.ok(physics.energy.stores.length > 0, `${name} has energy stores`);
    for (const s of physics.energy.stores) {
      for (const field of ['key', 'label', 'idea']) assert.ok(typeof s[field] === 'string' && s[field].length > 0, `${name} store ${s.key} ${field}`);
    }
  }
});

test('an energy graph’s total line is the sum of the energy bar’s stores all through the run', () => {
  for (const { name, physics } of catalog.entries) {
    const { energy, graphs } = physics;
    const totals = graphs.filter((g) => g.y.unit === energy.unit).flatMap((g) => g.series.filter((s) => s.idea === 'total'));
    const tr = physics.track(withDefaults(name));
    for (const { key } of totals) {
      for (let i = 0; i <= 40; i++) {
        const st = tr.at((tr.horizon * i) / 40);
        const sum = energy.stores.reduce((s, store) => s + st[store.key], 0);
        assert.ok(Math.abs(st[key] - sum) <= 1e-12 * Math.max(1, Math.abs(sum)), `${name}: ${key} ${st[key]} against the stores' ${sum} at step ${i}`);
      }
    }
  }
});

test('every live value, graph series and x value, and energy store is a finite number at the start and end of the track', () => {
  for (const { name, physics } of catalog.entries) {
    const tr = physics.track(withDefaults(name));
    assert.ok(Number.isFinite(tr.horizon) && tr.horizon > 0, `${name} horizon ${tr.horizon}`);
    const keys = [
      ...Object.keys(physics.spec.live),
      ...physics.graphs.flatMap((g) => [g.x.key, ...g.series.map((s) => s.key)]),
      ...physics.energy.stores.map((s) => s.key),
    ];
    for (const t of [0, tr.horizon]) {
      const st = tr.at(t);
      for (const key of keys) assert.ok(Number.isFinite(st[key]), `${name}: ${key} is ${st[key]} at t = ${t}`);
    }
  }
});

test('every graph series and energy store names an idea the palette has colours for', () => {
  for (const { name, physics } of catalog.entries) {
    for (const s of [...physics.graphs.flatMap((g) => g.series), ...physics.energy.stores]) {
      assert.ok(Object.hasOwn(IDEAS, s.idea), `${name}: ${s.key} has the idea "${s.idea}"`);
    }
  }
});

test('the live readout has one row per live value, in order, each with its unit', () => {
  for (const { name, physics } of catalog.entries) {
    const rows = liveRows(name, physics.track(withDefaults(name)).at(0));
    const live = Object.values(physics.spec.live);
    assert.deepEqual(rows.map(([label]) => label), live.map((row) => row.label), name);
    rows.forEach(([label, text], i) => assert.ok(text.endsWith(live[i].unit), `${name} ${label}: ${text}`));
  }
});

test('get gives a template its modules, and nothing for an unknown or inherited name', () => {
  for (const name of TEMPLATES) assert.equal(catalog.get(name), catalog.entries.find((e) => e.name === name));
  for (const name of ['nope', 'constructor', '__proto__', 'toString']) assert.equal(catalog.get(name), undefined, name);
});

// ---- The contract and the catalog ----

// One way to break each part of the contract, and the reason contractProblem gives.
const BREAKS = [
  ['an upper-case name', (e) => { e.name = 'Fixture'; }, /folder name must be lowercase/],
  ['a name with a space', (e) => { e.name = 'fix ture'; }, /folder name must be lowercase/],
  ['a name starting with a digit', (e) => { e.name = '9lives'; }, /folder name must be lowercase/],
  ['no spec', (e) => { delete e.physics.spec; }, /^physics\.js must export spec$/],
  ['no title', (e) => { e.physics.spec.title = ''; }, /^spec\.title must be text$/],
  ['no topic', (e) => { delete e.physics.spec.topic; }, /^spec\.topic must be text$/],
  ['no params', (e) => { e.physics.spec.params = {}; }, /^spec\.params must name at least one param$/],
  ['a param with no label', (e) => { delete e.physics.spec.params.glide.label; }, /^param glide needs a label and a unit/],
  ['a param with no unit', (e) => { delete e.physics.spec.params.puckMass.unit; }, /^param puckMass needs a label and a unit/],
  ['a zero step', (e) => { e.physics.spec.params.glide.step = 0; }, /^param glide needs finite def, min, max and a positive step$/],
  ['a step that is not a number', (e) => { e.physics.spec.params.glide.step = 'fine'; }, /^param glide needs finite def, min, max and a positive step$/],
  ['an endless range', (e) => { e.physics.spec.params.glide.max = Infinity; }, /^param glide needs finite def, min, max and a positive step$/],
  ['a default above the range', (e) => { e.physics.spec.params.glide.def = 20; }, /^param glide: default 20 is outside 0\.5 to 10$/],
  ['a default below the range', (e) => { e.physics.spec.params.glide.def = 0; }, /^param glide: default 0 is outside 0\.5 to 10$/],
  ['no results', (e) => { e.physics.spec.results = {}; }, /^spec\.results must have at least one row$/],
  ['no live table', (e) => { delete e.physics.spec.live; }, /^spec\.live must have at least one row$/],
  ['a result with no unit', (e) => { delete e.physics.spec.results.kinetic.unit; }, /^spec\.results\.kinetic needs a label and a unit$/],
  ['a live row with no label', (e) => { e.physics.spec.live.x.label = ''; }, /^spec\.live\.x needs a label and a unit$/],
  ['no refuse', (e) => { delete e.physics.refuse; }, /^physics\.js must export function refuse$/],
  ['no summary', (e) => { delete e.physics.summary; }, /^physics\.js must export function summary$/],
  ['a track that is not a function', (e) => { e.physics.track = { horizon: 3 }; }, /^physics\.js must export function track$/],
  ['no graphs', (e) => { delete e.physics.graphs; }, /^physics\.js must export at least one graph$/],
  ['an empty graph list', (e) => { e.physics.graphs = []; }, /^physics\.js must export at least one graph$/],
  ['a graph with no title', (e) => { delete e.physics.graphs[0].title; }, /^each graph needs a title, x\.key, x\.label and y\.label$/],
  ['a graph with no x key', (e) => { delete e.physics.graphs[0].x.key; }, /^each graph needs a title, x\.key, x\.label and y\.label$/],
  ['a graph with no x label', (e) => { delete e.physics.graphs[0].x.label; }, /^each graph needs a title, x\.key, x\.label and y\.label$/],
  ['a graph with no y axis', (e) => { delete e.physics.graphs[0].y; }, /^each graph needs a title, x\.key, x\.label and y\.label$/],
  ['a graph with no series', (e) => { e.physics.graphs[0].series = []; }, /^graph "Position" needs at least one series$/],
  ['a series with no idea', (e) => { delete e.physics.graphs[0].series[0].idea; }, /^graph "Position": each series needs a key, label and idea$/],
  ['a series with no key', (e) => { e.physics.graphs[0].series[0].key = ''; }, /^graph "Position": each series needs a key, label and idea$/],
  ['no energy', (e) => { delete e.physics.energy; }, /^physics\.js must export energy: a unit and stores, each with a key, label and idea$/],
  ['an energy store with no idea', (e) => { e.physics.energy = { unit: 'J', stores: [{ key: 'kinetic', label: 'moving' }] }; }, /^physics\.js must export energy/],
  ['no energy stores', (e) => { e.physics.energy = { unit: 'J', stores: [] }; }, /^physics\.js must export energy/],
  ['energy with no unit', (e) => { e.physics.energy = { stores: [{ key: 'kinetic', label: 'moving', idea: 'kinetic' }] }; }, /^physics\.js must export energy/],
  ['no scene module', (e) => { delete e.scene; }, /^scene\.js must export function build$/],
  ['no build', (e) => { delete e.scene.build; }, /^scene\.js must export function build$/],
  ['no describe', (e) => { delete e.scene.describe; }, /^scene\.js must export function describe$/],
  ['no formula', (e) => { delete e.scene.formula; }, /^scene\.js must export formula, a MathML string$/],
  ['a formula that is not MathML', (e) => { e.scene.formula = 'x = v·t'; }, /^scene\.js must export formula, a MathML string$/],
  ['no assumptions', (e) => { delete e.physics.assumptions; }, /^physics\.js must export assumptions: what the model leaves out, as a list of text$/],
  ['an empty assumption', (e) => { e.physics.assumptions = ['']; }, /^physics\.js must export assumptions/],
  ['no lesson', (e) => { delete e.physics.lesson; }, /^physics\.js must export lesson: 2 or 3 prediction questions$/],
  ['a lesson of one question', (e) => { e.physics.lesson = e.physics.lesson.slice(0, 1); }, /^physics\.js must export lesson: 2 or 3 prediction questions$/],
  ['a lesson of four questions', (e) => { e.physics.lesson = [...e.physics.lesson, ...e.physics.lesson]; }, /^physics\.js must export lesson: 2 or 3 prediction questions$/],
  ['two lesson questions with one id', (e) => { e.physics.lesson = [e.physics.lesson[0], { ...e.physics.lesson[1], id: 'faster' }]; }, /^each lesson question needs its own id$/],
  ['a lesson question with no about', (e) => { e.physics.lesson = [e.physics.lesson[0], { ...e.physics.lesson[1], about: '' }]; }, /^lesson question heavier needs ask and about text$/],
  ['a lesson question with no outcome', (e) => { e.physics.lesson = [e.physics.lesson[0], { ...e.physics.lesson[1], outcome: undefined }]; }, /^lesson question heavier needs functions change and outcome$/],
  ['a lesson question with one option', (e) => { e.physics.lesson = [{ ...e.physics.lesson[0], options: { up: 'goes up' } }, e.physics.lesson[1]]; }, /^lesson question faster needs two or more options, each with text$/],
  ['a lesson question changing a param it lacks', (e) => { e.physics.lesson = [{ ...e.physics.lesson[0], change: () => ({ speed: 1 }) }, e.physics.lesson[1]]; }, /^lesson question faster must change one or more of the template's params$/],
  ['a lesson question changing nothing', (e) => { e.physics.lesson = [{ ...e.physics.lesson[0], change: () => ({}) }, e.physics.lesson[1]]; }, /^lesson question faster must change one or more/],
  ['no cheat sheet', (e) => { delete e.scene.sheet; }, /^scene\.js must export sheet: symbols as \[symbol, meaning, unit\], example\(p, s\) and mistakes$/],
  ['a symbol with no meaning', (e) => { e.scene.sheet = { ...e.scene.sheet, symbols: [['x', '', 'm']] }; }, /^scene\.js must export sheet/],
  ['a sheet with no example', (e) => { e.scene.sheet = { ...e.scene.sheet, example: undefined }; }, /^scene\.js must export sheet/],
  ['a sheet with no mistakes', (e) => { e.scene.sheet = { ...e.scene.sheet, mistakes: [] }; }, /^scene\.js must export sheet/],
];

test('the fixture keeps the contract, and each way of breaking it is named', () => {
  assert.equal(contractProblem(entry()), null);
  for (const [what, breakIt, reason] of BREAKS) {
    const e = entry();
    breakIt(e);
    assert.match(String(contractProblem(e)), reason, what);
  }
});

test('makeCatalog refuses a template that breaks the contract, naming the template and the reason', () => {
  const broken = entry('untitled');
  broken.physics.spec.title = '';
  assert.throws(() => makeCatalog([entry(), broken]), { message: 'template "untitled": spec.title must be text' });
});

test('makeCatalog refuses two templates with one name', () => {
  assert.throws(() => makeCatalog([entry(), entry()]), { message: 'template "fixture" is defined twice' });
});

test('a param two templates share needs one spec: equal specs are accepted, a different one is refused', () => {
  // Equal but separate objects, as when two folders each write out the same param.
  assert.deepEqual(makeCatalog([entry('puck-a'), entry('puck-b')]).TEMPLATES, ['puck-a', 'puck-b']);
  const wider = entry('puck-c');
  wider.physics.spec.params.glide.max = 20;
  assert.throws(() => makeCatalog([entry('puck-a'), entry('puck-b'), wider]), {
    message: 'param glide differs between templates "puck-a" and "puck-c"; a shared name needs one spec',
  });
});

test('a lesson change lands on its slider step to full precision', () => {
  // Twice 71300 is 142600, on the steps of 100; rounded to 3 significant figures it would be 143000.
  const e = entry();
  Object.assign(e.physics.spec.params.glide, { def: 71300, min: 1000, max: 400000, step: 100 });
  const faster = makeCatalog([e]).lesson('fixture').find((q) => q.id === 'faster');
  assert.deepEqual(faster.changes, [{ key: 'glide', from: 71300, to: 142600 }]);
});

test('result and live rows: a number with its unit, an angle with a bare degree sign, yes or no, text as it is, and none', () => {
  const demo = entry('demo');
  demo.physics.spec.results = {
    distance: { label: 'Distance', unit: 'm' },
    turn: { label: 'Turn', unit: '°' },
    ratio: { label: 'Ratio', unit: '' },
    moving: { label: 'Moving', unit: '' },
    kind: { label: 'Kind', unit: '' },
    stop: { label: 'Stops at', unit: 's' },
    meet: { label: 'Meets at', unit: 's', none: 'never' },
  };
  demo.physics.spec.live = { v: { label: 'Speed', unit: 'm/s' }, heading: { label: 'Heading', unit: '°' } };
  const { resultRows, liveRows: live } = makeCatalog([demo]);
  const values = { distance: 1234.5678, turn: -12.345, ratio: 0.6, moving: true, kind: 'steady', stop: null, meet: null };
  assert.deepEqual(resultRows('demo', values), [
    ['Distance', '1235 m'],
    ['Turn', '-12.35°'],
    ['Ratio', '0.6'],
    ['Moving', 'yes'],
    ['Kind', 'steady'],
    ['Stops at', 'none'],
    ['Meets at', 'never'],
  ]);
  assert.deepEqual(resultRows('demo', { ...values, moving: false })[3], ['Moving', 'no']);
  assert.deepEqual(live('demo', { t: 1, v: -2.5, heading: 30 }), [['Speed', '-2.5 m/s'], ['Heading', '30°']]);
});

// ---- Discovery ----

test('discovery lists template folders in name order and skips files beside them', async (t) => {
  const dir = await templatesDir({ 'puck-a': FIXTURE_FILES, 'puck-b': FIXTURE_FILES, 'README.md': 'Not a template.' });
  // The listing comes back in reverse name order, so the order shown is discover's on any filesystem (APFS sorts its own).
  const list = fsp.readdir;
  t.mock.method(fsp, 'readdir', async (...args) => (await list(...args)).toSorted((a, b) => b.name.localeCompare(a.name)));
  syncBuiltinESMExports();
  try {
    assert.deepEqual((await discover(dir)).TEMPLATES, ['puck-a', 'puck-b']);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
    await rm(fileURLToPath(dir), { recursive: true, force: true });
  }
});

test('discovery fails naming the folder of a template it cannot load, or one that breaks the contract', async () => {
  const missing = await templatesDir({ broken: { 'physics.js': FIXTURE_PHYSICS } });
  const untitled = await templatesDir({ untitled: { 'physics.js': FIXTURE_PHYSICS.replace("title: 'Gliding puck'", "title: ''"), 'scene.js': FIXTURE_SCENE } });
  try {
    await assert.rejects(discover(missing), /^Error: template "broken": .*scene\.js/);
    await assert.rejects(discover(untitled), { message: 'template "untitled": spec.title must be text' });
  } finally {
    for (const dir of [missing, untitled]) await rm(fileURLToPath(dir), { recursive: true, force: true });
  }
});

// A new template is one folder: discovery, the tool and the page take it up with no edit to a shared file.
test('a fixture template added as one folder is discovered, offered by the tool, computed and inlined in the page', async () => {
  const root = await mkdtemp(join(tmpdir(), 'visualize-fixture-'));
  try {
    await cp(fileURLToPath(new URL('src/', ROOT)), join(root, 'src'), { recursive: true });
    await copyFile(fileURLToPath(new URL('package.json', ROOT)), join(root, 'package.json'));
    await symlink(fileURLToPath(new URL('node_modules', ROOT)), join(root, 'node_modules'), 'dir');
    await mkdir(join(root, 'src', 'templates', 'fixture'));
    for (const [file, source] of Object.entries(FIXTURE_FILES)) await writeFile(join(root, 'src', 'templates', 'fixture', file), source);

    const copy = await import(pathToFileURL(join(root, 'src', 'registry.js')).href);
    assert.deepEqual((await copy.discover()).TEMPLATES, [...TEMPLATES, 'fixture'].sort());

    // The copy's server, over stdio as a host runs it. Its scene files go in the copy, which is removed below.
    const client = new Client({ name: 'visualize-fixture-test', version: '0.0.0' });
    const env = { ...getDefaultEnvironment(), TMPDIR: root };
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(root, 'src', 'server.js')], env }));
    try {
      const { tools } = await client.listTools();
      const tool = tools.find((t) => t.name === 'visualize');
      assert.ok(tool.inputSchema.properties.template.enum.includes('fixture'), 'the template enum offers fixture');
      assert.ok(tool.description.includes(`- fixture: ${TOPIC}`), 'the description gives its topic');

      // 4 m/s for 3 s is 12 m; ½·0.2·4² = 1.6 J.
      const r = await client.callTool({ name: 'visualize', arguments: { template: 'fixture', params: { glide: 4 } } });
      const text = r.content.map((c) => c.text).join('\n');
      assert.notEqual(r.isError, true, text);
      assert.match(text, /^Scene: Gliding puck$/m);
      assert.match(text, /^File: .+fixture-.+\.html$/m);
      assert.match(text, /^Params: glide = 4 m\/s, puckMass = 0\.2 kg$/m);
      assert.match(text, /^ {2}Distance in 3 s: 12 m$/m);
      assert.match(text, /^ {2}Kinetic energy: 1\.6 J$/m);
      assert.match(text, /^Equation: x = v·t$/m);

      // The page inlines each module under its path from src/.
      const html = (await client.readResource({ uri: 'ui://visualize/scene.html' })).contents[0].text;
      assert.ok(html.includes('__m["templates/fixture/scene.js"]'), 'the page inlines the fixture scene');
      assert.ok(html.includes('__m["templates/fixture/physics.js"]'), 'the page inlines the fixture physics');
    } finally {
      await client.close();
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('the assumptions the physics leans on say what the code does', () => {
  // atwood spins the pulley as I = ½·M·R², a solid disc; rolling's k is one of the four shapes'; seesaw uses
  // g = 9.81 m/s²; wave trusts slopes up to k·A = 0.1, about 5.7°.
  for (const [template, text] of [['atwood', 'The pulley is a solid disc'], ['rolling', 'k (2/5, 1/2, 2/3 or 1)'], ['seesaw', 'Gravity is 9.81 m/s².'], ['wave', 'more than about 6°']]) {
    assert.ok(get(template).physics.assumptions.some((a) => a.includes(text)), `${template}: ${text}`);
  }
});
