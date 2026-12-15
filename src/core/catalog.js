// The lookups the server and the page share, built from the discovered templates. Each entry is
// { name, physics, scene }: the template folder's name, its physics.js module and its scene.js module.
// Node builds it from a directory listing (src/registry.js); the page builds it from the same modules, inlined.
import { formatNumber } from './format.js';

const NAME = /^[a-z][a-z0-9-]*$/;
const isText = (v) => typeof v === 'string' && v.length > 0;
const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Returns the first way a template breaks the contract every template keeps, or null.
export function contractProblem({ name, physics, scene }) {
  if (!NAME.test(name)) return 'its folder name must be lowercase letters, digits and dashes';
  const spec = physics?.spec;
  if (!isTable(spec)) return 'physics.js must export spec';
  for (const key of ['title', 'topic']) if (!isText(spec[key])) return `spec.${key} must be text`;
  if (!isTable(spec.params) || Object.keys(spec.params).length === 0) return 'spec.params must name at least one param';
  for (const [key, s] of Object.entries(spec.params)) {
    if (!isText(s.label) || typeof s.unit !== 'string') return `param ${key} needs a label and a unit ('' for none)`;
    if (![s.def, s.min, s.max, s.step].every(Number.isFinite) || s.step <= 0) return `param ${key} needs finite def, min, max and a positive step`;
    if (!(s.min <= s.def && s.def <= s.max)) return `param ${key}: default ${s.def} is outside ${s.min} to ${s.max}`;
  }
  for (const table of ['results', 'live']) {
    if (!isTable(spec[table]) || Object.keys(spec[table]).length === 0) return `spec.${table} must have at least one row`;
    for (const [key, row] of Object.entries(spec[table])) {
      if (!isText(row.label) || typeof row.unit !== 'string') return `spec.${table}.${key} needs a label and a unit`;
    }
  }
  for (const fn of ['refuse', 'summary', 'track']) if (typeof physics[fn] !== 'function') return `physics.js must export function ${fn}`;
  if (!Array.isArray(physics.graphs) || physics.graphs.length === 0) return 'physics.js must export at least one graph';
  for (const g of physics.graphs) {
    if (!isText(g.title) || !isText(g.x?.key) || !isText(g.x?.label) || !isText(g.y?.label)) return 'each graph needs a title, x.key, x.label and y.label';
    if (!Array.isArray(g.series) || g.series.length === 0) return `graph "${g.title}" needs at least one series`;
    if (!g.series.every((s) => isText(s.key) && isText(s.label) && isText(s.idea))) return `graph "${g.title}": each series needs a key, label and idea`;
  }
  const { energy } = physics;
  const storesOk = Array.isArray(energy?.stores) && energy.stores.length > 0 && energy.stores.every((s) => isText(s.key) && isText(s.label) && isText(s.idea));
  if (!isTable(energy) || typeof energy.unit !== 'string' || !storesOk) return 'physics.js must export energy: a unit and stores, each with a key, label and idea';
  const { assumptions, lesson } = physics;
  if (!Array.isArray(assumptions) || assumptions.length === 0 || !assumptions.every(isText)) return 'physics.js must export assumptions: what the model leaves out, as a list of text';
  if (!Array.isArray(lesson) || lesson.length < 2 || lesson.length > 3) return 'physics.js must export lesson: 2 or 3 prediction questions';
  const defaults = Object.fromEntries(Object.entries(spec.params).map(([key, s]) => [key, s.def]));
  const ids = new Set();
  for (const q of lesson) {
    if (!isText(q?.id) || ids.has(q.id)) return 'each lesson question needs its own id';
    ids.add(q.id);
    if (!isText(q.ask) || !isText(q.about)) return `lesson question ${q.id} needs ask and about text`;
    if (typeof q.change !== 'function' || typeof q.outcome !== 'function') return `lesson question ${q.id} needs functions change and outcome`;
    if (!isTable(q.options) || Object.keys(q.options).length < 2 || !Object.values(q.options).every(isText)) return `lesson question ${q.id} needs two or more options, each with text`;
    const changed = Object.keys(q.change(defaults) ?? {});
    if (changed.length === 0 || !changed.every((key) => Object.hasOwn(spec.params, key))) return `lesson question ${q.id} must change one or more of the template's params`;
  }
  if (typeof scene?.build !== 'function') return 'scene.js must export function build';
  if (typeof scene.describe !== 'function') return 'scene.js must export function describe';
  if (!isText(scene.formula) || !scene.formula.startsWith('<math')) return 'scene.js must export formula, a MathML string';
  const { sheet } = scene;
  const symbolsOk = Array.isArray(sheet?.symbols) && sheet.symbols.length > 0 && sheet.symbols.every((s) => Array.isArray(s) && isText(s[0]) && isText(s[1]) && typeof s[2] === 'string');
  const mistakesOk = Array.isArray(sheet?.mistakes) && sheet.mistakes.length > 0 && sheet.mistakes.every(isText);
  if (!symbolsOk || typeof sheet.example !== 'function' || !mistakesOk) return 'scene.js must export sheet: symbols as [symbol, meaning, unit], example(p, s) and mistakes';
  return null;
}

export function makeCatalog(entries) {
  const byName = new Map();
  const shared = new Map(); // param name -> [template, spec], so a shared name has one spec everywhere
  for (const entry of entries) {
    const problem = contractProblem(entry);
    if (problem) throw new Error(`template "${entry.name}": ${problem}`);
    if (byName.has(entry.name)) throw new Error(`template "${entry.name}" is defined twice`);
    byName.set(entry.name, entry);
    for (const [key, s] of Object.entries(entry.physics.spec.params)) {
      const seen = shared.get(key);
      if (seen && JSON.stringify(seen[1]) !== JSON.stringify(s)) {
        throw new Error(`param ${key} differs between templates "${seen[0]}" and "${entry.name}"; a shared name needs one spec`);
      }
      shared.set(key, seen ?? [entry.name, s]);
    }
  }

  const TEMPLATES = [...byName.keys()];
  const SPECS = Object.fromEntries(entries.map((e) => [e.name, e.physics.spec]));

  function withDefaults(template, params = {}) {
    const out = {};
    for (const [name, spec] of Object.entries(SPECS[template].params)) {
      out[name] = params[name] ?? spec.def;
    }
    return out;
  }

  // Returns a list of problems (empty when the params are usable). Used by the server and the page.
  // name(key) is how messages call a param: its code name for the model, its slider label on the page.
  function checkParams(template, params = {}, name = (key) => key) {
    if (!Object.hasOwn(SPECS, template)) return [`unknown template "${template}"`];
    const spec = SPECS[template];
    const problems = [];
    for (const key of Object.keys(params)) {
      if (!Object.hasOwn(spec.params, key)) problems.push(`"${key}" does not apply to ${template}`);
    }
    for (const [key, s] of Object.entries(spec.params)) {
      // Only a missing param takes its default: a null is refused, as the server's schema refuses it.
      const v = params[key] === undefined ? s.def : params[key];
      if (!Number.isFinite(v) || v < s.min || v > s.max) {
        problems.push(`${name(key)} must be between ${s.min} and ${s.max}`);
      }
    }
    if (problems.length === 0) {
      const message = byName.get(template).physics.refuse(withDefaults(template, params), name);
      if (message) problems.push(message);
    }
    return problems;
  }

  // [label, text with unit] for each row of a table (spec.results or spec.live), read from values. scales gives a
  // row's scale by key, for formatNumber's rounding-noise cut-off.
  function rows(table, values, scales = {}) {
    return Object.entries(table).map(([key, { label, unit, none = 'none' }]) => {
      const v = values[key];
      if (v === null) return [label, none];
      if (typeof v === 'boolean') return [label, v ? 'yes' : 'no'];
      if (typeof v === 'string') return [label, v];
      if (unit === '°') return [label, `${formatNumber(v, scales[key])}°`]; // an angle takes its degree sign without a space
      return [label, `${formatNumber(v, scales[key])} ${unit}`.trim()];
    });
  }

  // The template's lesson questions that have a clear answer at these params, in the template's order. Each comes
  // with the changes it makes ({ key, from, to }), the params before and after, the answer (a key of its options) and
  // the explanation, both computed by the physics module. Each value asked goes to its slider's nearest step, unless
  // that lands more than 1% of the change away from it: then the value asked is played itself. A question whose
  // change leaves a slider's range or is refused, changes nothing or has no clear answer is left out.
  function lesson(template, params = {}) {
    const before = withDefaults(template, params);
    const spec = SPECS[template].params;
    return byName.get(template).physics.lesson.flatMap((q) => {
      // To 12 figures, so three quarters of 9.9 m plays as 7.425 m, not 7.425000000000001 m.
      const asked = Object.entries(q.change(before)).map(([key, v]) => [key, Number(v.toPrecision(12))]).filter(([key, v]) => v !== before[key]);
      if (asked.length === 0 || asked.some(([key, v]) => !(v >= spec[key].min && v <= spec[key].max))) return [];
      // From 0.045 kg/m³ "half as dense" would land on the step at 0.02, four ninths, so it plays 0.0225.
      const changes = asked.map(([key, v]) => {
        const step = onStep(spec[key], v);
        return { key, from: before[key], to: Math.abs(step - v) <= 0.01 * Math.abs(v - before[key]) ? step : v };
      });
      const after = { ...before, ...Object.fromEntries(changes.map((c) => [c.key, c.to])) };
      if (checkParams(template, after).length > 0) return [];
      const out = q.outcome(before, after);
      if (!out) return [];
      return [{ id: q.id, ask: q.ask, about: q.about, options: Object.entries(q.options), changes, before, after, answer: out.answer, explain: out.explain }];
    });
  }

  // A template's cheat sheet, for the printed page and the tool's text: its formula, symbols, assumptions and
  // mistakes, and a worked example the physics module computes from the default params.
  function sheet(template) {
    const { physics, scene } = byName.get(template);
    const p = withDefaults(template);
    const s = physics.summary(p);
    const { symbols, mistakes } = scene.sheet;
    return { title: SPECS[template].title, formula: scene.formula, equation: s.equation, symbols, assumptions: physics.assumptions, example: scene.sheet.example(p, s), mistakes };
  }

  // Each live row's scale over a run: the largest size any row in its unit reaches (a percentage's is 100), so a
  // value that should be 0, such as an angular speed at a turning point, prints as 0 rather than as its noise.
  function liveScales(template, track, samples = 120) {
    const live = SPECS[template].live;
    const largest = {};
    for (let i = 0; i <= samples; i++) {
      const st = track.at((track.horizon * i) / samples);
      for (const [key, { unit }] of Object.entries(live)) {
        if (Number.isFinite(st[key])) largest[unit] = Math.max(largest[unit] ?? 0, Math.abs(st[key]));
      }
    }
    return Object.fromEntries(Object.entries(live).map(([key, { unit }]) => [key, unit === '%' ? 100 : (largest[unit] ?? 0)]));
  }

  return {
    entries: [...byName.values()],
    TEMPLATES,
    SPECS,
    get: (template) => byName.get(template),
    withDefaults,
    checkParams,
    // The page's Result card and the tool's text result.
    resultRows: (template, summary) => rows(SPECS[template].results, summary),
    // The page's live readout, from one state of the template's track, with scales from liveScales.
    liveRows: (template, state, scales) => rows(SPECS[template].live, state, scales),
    liveScales,
    lesson,
    sheet,
  };
}

// A value moved to the nearest step of its slider (s: the param's spec), as the slider would hold it.
const onStep = (s, v) => Number((s.min + Math.round((v - s.min) / s.step) * s.step).toPrecision(12));
