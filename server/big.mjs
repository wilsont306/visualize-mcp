// The fullest research and lesson each version takes, in plain ASCII or in letters of three bytes, with or without photos.
// (After fullest() in test/limits.test.js.) words: whether the texts are made of short words, as real ones are.
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
const upto = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const { EVERYDAY } = await import(`${W}/new/src/lesson/everyday.js`);
const COURSE = 'commutator armature torque voltage solenoid flux rotor stator electron ion enzyme chlorophyll photon isotope covalent catalyst'.split(' ');
const SMALL = 'the of and is are it you to that a in on with for'.split(' ');
const ALL = [...EVERYDAY];
let rnd = 12345;
const random = () => { rnd = (rnd + 0x6d2b79f5) | 0; let t = Math.imul(rnd ^ (rnd >>> 15), 1 | rnd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (list) => list[Math.floor(random() * list.length)];
const ZH = '线圈在磁场里转动时每过半圈电流就换一次方向所以推力总是朝着同一边电动机才能一直转下去而不会停在中间或者往回摆动';
export async function big(which, { photos = false, script = 'en', blocks = null } = {}) {
  const { LIMITS: L, BLOCK_TYPES, PROBLEM_KINDS, QUESTION_KINDS, SHAPE_KINDS } = await import(`${W}/${which}/src/lesson/check.js`);
  const { BRIEF_LIMITS: B } = await import(`${W}/${which}/src/research/brief.js`);
  const now = which === 'new';
  let seq = 0;
  // A text of at most max characters, that differs each time.
  const say = (max, end = '') => {
    seq++;
    const tail = ` ${end}${seq}.`;
    let s = '';
    if (script === 'zh') while (s.length < max) s += ZH; else for (let i = 1; s.length < max; i++) s += `${i % 2 ? pick(SMALL) : i % 14 === 4 ? pick(COURSE) : pick(ALL)}${i % 13 === 12 ? '.' : ''} `;
    s = s.slice(0, max - tail.length).trimEnd() + tail;
    return s[0].toUpperCase() + s.slice(1);
  };
  const line = (end = '') => say(L.line, end);
  const nm = (end) => String(end).padStart(32, 'x');
  const image = () => ({ [photos === 'search' ? 'search' : 'file']: photos === 'search' ? say(L.short) : `Photo ${++seq}.jpg`, alt: say(L.alt), caption: say(L.alt) });
  const withPhoto = (o) => (photos ? { ...o, image: image() } : o);
  const pointing = () => ({ diagram: nm('drawing'), highlight: upto(L.highlight, (i) => nm(`s${i}`)) });
  const points = () => upto(L.points, (i) => [i, i]);
  const shape = {
    circle: () => ({ at: [9, 9], r: 2 }), ellipse: () => ({ at: [9, 9], r: [2, 1] }), rect: () => ({ at: [0, 0], size: [9, 9], corner: 1 }),
    path: () => ({ points: points(), curve: true, closed: true }), arrow: () => ({ points: points(), curve: true }), region: () => ({ points: points() }),
  };
  const choice = () => ({ options: upto(L.options, () => line()), answer: 2, why: upto(L.options, (i) => (i !== 2 ? line() : null)) });
  const shows = (round) => {
    if (!now) return {};
    if (round % 2 === 0 || !photos) return { ...pointing(), hide: pointing().highlight };
    const { caption: _c, ...shot } = image();
    return { image: shot };
  };
  const asked = () => ({ q: line(), because: line(), hint: line() });
  const twice = (make) => (round) => ({ ...make(round), again: make(round) });
  const once = (make) => (round) => make(round);
  const question = now ? {
    choice: twice((r) => ({ ...asked(), ...choice(), reveal: pointing(), ...shows(r) })),
    predict: twice((r) => ({ ...asked(), ...choice(), reveal: pointing(), ...shows(r) })),
    order: twice((r) => ({ ...asked(), items: upto(L.order, () => say(L.short)), ...shows(r) })),
    label: twice(() => ({ ...asked(), diagram: nm('drawing'), targets: upto(L.targets, (i) => nm(`s${i}`)) })),
  } : {
    choice: twice(() => ({ ...asked(), ...choice() })),
    predict: (r) => ({ ...twice(() => ({ ...asked(), ...choice() }))(r), reveal: pointing() }),
    order: () => ({ q: line(), because: line(), items: upto(L.order, () => say(L.short)) }),
    label: () => ({ q: line(), because: line(), diagram: nm('drawing'), targets: upto(L.targets, (i) => nm(`s${i}`)) }),
  };
  const set = () => ({ q: line(), hint: line(), solution: upto(L.solution, () => line()) });
  const wrong = (answer) => (now ? { wrong: upto(L.wrong, (i) => ({ answer: answer(i), why: line() })) } : {});
  const problem = {
    number: twice((r) => ({ ...set(), answer: 8, tolerance: 1, unit: say(L.short), ...wrong((i) => 10 * (i + 1)), ...shows(r) })),
    text: twice((r) => ({ ...set(), accept: upto(L.accept, () => say(L.short)), ...wrong(() => say(L.short, 'no')), ...shows(r) })),
    choice: (now ? twice : once)((r) => ({ ...set(), ...choice(), ...shows(r) })),
  };
  const every = (all, make) => (i) => ({ kind: all[i % all.length], ...make[all[i % all.length]](Math.floor(i / all.length)) });
  const lastLines = (n) => (i) => ({ line: L.codeLines - n + 1 + i, text: say(L.step) });
  const program = (start) => `${start}${'\n# a line of code'.repeat(L.codeLines - 1)}`.padEnd(L.code, '#');
  const make = {
    note: () => withPhoto({ text: say(L.note) }),
    diagram: () => ({ view: [L.view, L.view], shapes: upto(L.shapes, (i) => ({ ...every(SHAPE_KINDS, shape)(i), id: nm(`s${i}`), style: 'thin' })), labels: upto(L.shapes, (i) => ({ on: nm(`s${i}`), text: say(L.short), side: 'left' })), text: line(), ...(now ? { step: true } : {}) }),
    steps: () => ({ diagram: nm('drawing'), items: upto(L.steps, () => withPhoto({ text: say(L.step), highlight: pointing().highlight, tip: line(), mistake: line(), why: line(), rig: nm('model'), t: L.seconds })), tries: { count: L.tries, target: L.tries, what: say(L.step) } }),
    cycle: () => ({ loop: true, stages: upto(L.stages, () => ({ name: say(L.short), text: line(), ...pointing() })) }),
    compare: () => ({ columns: upto(L.columns, () => say(L.title)), rows: upto(L.rows, () => ({ aspect: say(L.title), cells: upto(L.columns, () => line()) })) }),
    flashcards: () => ({ cards: upto(L.cards, () => ({ front: line(), back: line(), ...pointing() })) }),
    quiz: () => ({ questions: upto(L.questions, every(QUESTION_KINDS, question)) }),
    practice: () => ({ problems: upto(L.problems, every(PROBLEM_KINDS, problem)) }),
    algorithm: () => ({ algorithm: 'quick', input: upto(L.array[1], () => 99) }),
    rig: () => ({
      parts: upto(L.parts, (i) => ({ id: nm(`p${i}`), shape: 'box', size: [1, 1, 1], at: [0, 0, 0], offset: [0, 0, 0], tone: 'ink', ...(i ? { parent: nm('p0'), axis: 'x' } : {}) })),
      keyframes: upto(L.keyframes, (i) => ({ t: (L.seconds * i) / (L.keyframes - 1), caption: line(), joints: { [nm('p1')]: 360 }, turn: [0, 0, 0], move: [0, 0, 0] })),
    }),
    footage: () => ({ track: 'hands', references: upto(10, () => 'pro'), checkpoints: upto(L.checkpoints, () => ({ name: say(L.short), what: line() })) }),
    code: () => ({ language: 'python', task: 'modify', prompt: line(), code: program('a = 1'), solution: program('a = 2'), hint: line(), notes: upto(L.notes, lastLines(L.notes)), also: upto(L.also, (i) => ({ language: `Java ${i}`, code: program('a'), match: upto(L.codeLines, (k) => ({ python: k + 1, line: k + 1 })), differs: upto(L.notes, lastLines(L.notes)) })) }),
  };
  const ids = { diagram: nm('drawing'), rig: nm('model') };
  const types = blocks ?? BLOCK_TYPES;
  const lesson = {
    topic: say(L.title), goal: say(L.goal), ...(photos ? { image: image() } : {}), level: 'beginner', pace: 'steps', ...(now ? { keyPoints: upto(L.keyPoints, () => say(L.keyPoint)) } : {}),
    blocks: types.map((type, i) => ({ type, id: types.indexOf(type) === i ? ids[type] ?? nm(type) : nm(`${type}${i}`), title: say(L.title), ...(now ? { summary: say(L.summary), ask: upto(L.asks, () => say(L.ask)) } : {}), ...(['algorithm', 'rig', 'footage'].includes(type) || (type === 'diagram' && !now) ? {} : { sources: [1, 2] }), ...make[type]() })),
  };
  const cited = (n) => upto(n, (i) => ({ text: say(B.text), sources: [1 + (i % 20), 2 + (i % 19)] }));
  const research = (own = false) => ({
    topic: say(B.short), kind: 'skill', summary: say(B.text),
    sources: upto(B.sources[1], (i) => (own && now && i < 12 ? { id: i + 1, title: say(B.short), type: 'notes', part: `page ${i + 1}`, note: say(B.text) } : { id: i + 1, title: say(B.short), url: `https://www.site${i}.example.org/a/long/enough/path/${'x'.repeat(80)}`, type: i % 2 ? 'video' : 'article', note: say(B.text) })),
    facts: cited(B.facts[1]), misconceptions: cited(B.misconceptions[1]), steps: cited((B.steps ?? [0, 30])[1]),
    ...(own && now ? { corrections: upto(B.corrections[1], () => ({ text: say(B.text), sources: [1, 15] })) } : {}),
    examples: upto(B.examples[1], (i) => ({ text: say(B.text, 'example'), source: 1 + (i % 20) })),
    references: upto(B.references[1], (i) => ({ id: i ? `pro${i}` : 'pro', source: own && now ? 14 + 2 * (i % 3) : 2, start: 0, end: 10, what: say(B.text) })),
    safety: cited(B.safety[1]), prerequisites: upto((B.prerequisites ?? [0, 10])[1], () => say(B.short)),
  });
  return { lesson, research };
}
