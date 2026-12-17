// The rules a lesson for the teach tool must meet. The model in the chat writes the lesson; nothing here writes or
// fixes content, it only lists what is wrong, so the model can resend the whole lesson at once. The server checks
// every lesson with this before it draws one, and the page checks again, so a page never shows a lesson the server
// would refuse. See docs/teach-lesson-format.md for the format.

export const LIMITS = {
  blocks: 12,
  title: 120, // a topic, a block's title, a column's name
  line: 400, // a step, a card's side, a quiz question, an option, an explanation
  short: 80, // a label, a stage's name, a list item
  note: 600,
  view: 200, // a diagram's width and height, in its own units
  shapes: 40,
  points: 40, // points in one path, arrow or region
  steps: 15,
  stages: 10,
  columns: 4,
  rows: 12,
  cards: 30,
  questions: 15,
  options: 5,
  order: 8,
  targets: 10,
  highlight: 10,
};

export const BLOCK_TYPES = ['diagram', 'steps', 'cycle', 'compare', 'flashcards', 'quiz', 'simulation', 'note'];
export const SHAPE_KINDS = ['circle', 'ellipse', 'rect', 'path', 'arrow', 'region'];
export const SHAPE_STYLES = ['thin', 'dashed', 'filled', 'shaded'];
export const SIDES = ['left', 'right', 'above', 'below'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const QUESTION_KINDS = ['choice', 'predict', 'order', 'label'];
export const ID = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;

const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isPoint = (v) => Array.isArray(v) && v.length === 2 && v.every(isNum);

// The box a shape covers, in the diagram's units: [x0, y0, x1, y1]. Shapes are checked before this is asked.
export function shapeBox(s) {
  if (s.kind === 'circle') return [s.at[0] - s.r, s.at[1] - s.r, s.at[0] + s.r, s.at[1] + s.r];
  if (s.kind === 'ellipse') return [s.at[0] - s.r[0], s.at[1] - s.r[1], s.at[0] + s.r[0], s.at[1] + s.r[1]];
  if (s.kind === 'rect') return [s.at[0], s.at[1], s.at[0] + s.size[0], s.at[1] + s.size[1]];
  const xs = s.points.map((p) => p[0]);
  const ys = s.points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// Returns the problems with a lesson, each naming where it is, such as 'blocks[1].items[2].highlight: ...'. An empty
// list means the lesson can be shown. checkSimulation(template, params) returns the problems with a simulation block,
// or is left out (the page has no physics to check it with; the server does).
export function checkLesson(lesson, { checkSimulation } = {}) {
  const problems = [];
  const bad = (where, what) => problems.push(`${where}: ${what}`);

  // Each returns true when the value is fine, and says what is wrong otherwise.
  const text = (where, v, max, { optional = false } = {}) => {
    if (v === undefined && optional) return true;
    if (typeof v !== 'string' || !v.trim()) return bad(where, 'must be some text'), false;
    if (v.length > max) return bad(where, `must be at most ${max} characters, not ${v.length}`), false;
    return true;
  };
  const list = (where, v, min, max) => {
    if (!Array.isArray(v)) return bad(where, `must be a list of ${min} to ${max}`), false;
    if (v.length < min || v.length > max) return bad(where, `must have ${min} to ${max} entries, not ${v.length}`), false;
    return true;
  };
  const table = (where, v, keys) => {
    if (!isTable(v)) return bad(where, 'must be an object'), false;
    const extra = Object.keys(v).filter((k) => !keys.includes(k));
    if (extra.length) bad(where, `has fields it does not take: ${extra.join(', ')} (it takes ${keys.join(', ')})`);
    return true;
  };
  const oneOf = (where, v, options, { optional = false } = {}) => {
    if (v === undefined && optional) return true;
    if (!options.includes(v)) return bad(where, `must be one of ${options.join(', ')}`), false;
    return true;
  };

  if (!table('lesson', lesson, ['topic', 'level', 'goal', 'blocks'])) return problems;
  text('topic', lesson.topic, LIMITS.title);
  text('goal', lesson.goal, LIMITS.line);
  oneOf('level', lesson.level, LEVELS, { optional: true });
  if (!list('blocks', lesson.blocks, 1, LIMITS.blocks)) return problems;

  // First pass: block ids and each diagram's shapes and labels, so a block can point at a diagram after it.
  const ids = new Set();
  const diagrams = new Map(); // id -> { shapes: Set, labelled: Set }
  lesson.blocks.forEach((b, i) => {
    if (!isTable(b)) return;
    if (typeof b.id === 'string' && ID.test(b.id)) {
      if (ids.has(b.id)) bad(`blocks[${i}].id`, `"${b.id}" is used by another block`);
      ids.add(b.id);
    }
    if (b.type === 'diagram') {
      const shapes = new Set(Array.isArray(b.shapes) ? b.shapes.filter(isTable).map((s) => s.id) : []);
      const labelled = new Set(Array.isArray(b.labels) ? b.labels.filter(isTable).map((l) => l.on) : []);
      if (typeof b.id === 'string') diagrams.set(b.id, { shapes, labelled });
    }
  });

  // A diagram id and shape ids on it, as a step, stage, card or reveal names them.
  const pointAt = (where, diagram, highlight) => {
    const d = diagrams.get(diagram);
    if (!d) return bad(`${where}.diagram`, `"${diagram}" is not a diagram in this lesson${diagrams.size ? ` (diagrams: ${[...diagrams.keys()].join(', ')})` : ''}`), null;
    if (highlight === undefined) return d;
    if (!list(`${where}.highlight`, highlight, 1, LIMITS.highlight)) return d;
    highlight.forEach((h, k) => {
      if (!d.shapes.has(h)) bad(`${where}.highlight[${k}]`, `"${h}" is not a shape on diagram "${diagram}"`);
    });
    return d;
  };
  const maybePointAt = (where, v) => {
    if (v.diagram === undefined) {
      if (v.highlight !== undefined) bad(`${where}.highlight`, 'needs a diagram to highlight shapes on');
      return;
    }
    pointAt(where, v.diagram, v.highlight);
  };

  const shape = (where, s, [w, h], seen) => {
    if (!isTable(s)) return bad(where, 'must be an object');
    const fields = { circle: ['at', 'r'], ellipse: ['at', 'r'], rect: ['at', 'size', 'corner'], path: ['points', 'curve', 'closed'], arrow: ['points', 'curve'], region: ['points'] };
    if (!oneOf(`${where}.kind`, s.kind, SHAPE_KINDS)) return;
    table(where, s, ['id', 'kind', 'style', ...fields[s.kind]]);
    if (typeof s.id !== 'string' || !ID.test(s.id)) bad(`${where}.id`, 'must be a name of letters, digits, - and _, starting with a letter, at most 32 long');
    else if (seen.has(s.id)) bad(`${where}.id`, `"${s.id}" is used by another shape on this diagram`);
    else seen.add(s.id);
    oneOf(`${where}.style`, s.style, SHAPE_STYLES, { optional: true });
    let ok = true;
    if (s.kind === 'circle' || s.kind === 'ellipse' || s.kind === 'rect') {
      if (!isPoint(s.at)) ok = bad(`${where}.at`, 'must be [x, y]');
    }
    if (s.kind === 'circle' && !(isNum(s.r) && s.r > 0)) ok = bad(`${where}.r`, 'must be a number above 0');
    if (s.kind === 'ellipse' && !(isPoint(s.r) && s.r[0] > 0 && s.r[1] > 0)) ok = bad(`${where}.r`, 'must be [rx, ry], both above 0');
    if (s.kind === 'rect') {
      if (!(isPoint(s.size) && s.size[0] > 0 && s.size[1] > 0)) ok = bad(`${where}.size`, 'must be [width, height], both above 0');
      if (s.corner !== undefined && !(isNum(s.corner) && s.corner >= 0)) bad(`${where}.corner`, 'must be a number, 0 or more');
    }
    if (s.kind === 'path' || s.kind === 'arrow' || s.kind === 'region') {
      const min = s.kind === 'region' ? 3 : 2;
      if (!list(`${where}.points`, s.points, min, LIMITS.points)) ok = false;
      else if (!s.points.every(isPoint)) ok = bad(`${where}.points`, 'must each be [x, y]');
      for (const flag of ['curve', 'closed']) if (s[flag] !== undefined && typeof s[flag] !== 'boolean') bad(`${where}.${flag}`, 'must be true or false');
    }
    if (!ok) return;
    const [x0, y0, x1, y1] = shapeBox(s);
    if (x0 < 0 || y0 < 0 || x1 > w || y1 > h) bad(where, `goes outside the diagram's view, 0 to ${w} across and 0 to ${h} down`);
  };

  const options = (where, q) => {
    if (!list(`${where}.options`, q.options, 2, LIMITS.options)) return;
    q.options.forEach((o, k) => text(`${where}.options[${k}]`, o, LIMITS.line));
    if (new Set(q.options).size !== q.options.length) bad(`${where}.options`, 'must all be different');
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) return bad(`${where}.answer`, `must be the index of the right option, 0 to ${q.options.length - 1}`);
    if (!Array.isArray(q.why) || q.why.length !== q.options.length) return bad(`${where}.why`, `must have one entry per option (${q.options.length}): why each wrong option is wrong, and null for the right one`);
    q.why.forEach((y, k) => {
      if (k === q.answer) {
        if (y !== null) bad(`${where}.why[${k}]`, 'must be null: it is the right option');
      } else text(`${where}.why[${k}]`, y, LIMITS.line);
    });
  };

  const question = (where, q) => {
    if (!isTable(q)) return bad(where, 'must be an object');
    if (!oneOf(`${where}.kind`, q.kind, QUESTION_KINDS)) return;
    const fields = { choice: ['options', 'answer', 'why'], predict: ['options', 'answer', 'why', 'reveal'], order: ['items'], label: ['diagram', 'targets'] };
    table(where, q, ['kind', 'q', ...fields[q.kind]]);
    text(`${where}.q`, q.q, LIMITS.line);
    if (q.kind === 'choice' || q.kind === 'predict') options(where, q);
    if (q.kind === 'predict' && q.reveal !== undefined && table(`${where}.reveal`, q.reveal, ['diagram', 'highlight'])) pointAt(`${where}.reveal`, q.reveal.diagram, q.reveal.highlight);
    if (q.kind === 'order' && list(`${where}.items`, q.items, 3, LIMITS.order)) {
      q.items.forEach((it, k) => text(`${where}.items[${k}]`, it, LIMITS.short));
      if (new Set(q.items).size !== q.items.length) bad(`${where}.items`, 'must all be different');
    }
    if (q.kind === 'label') {
      const d = pointAt(where, q.diagram);
      if (list(`${where}.targets`, q.targets, 1, LIMITS.targets)) {
        if (new Set(q.targets).size !== q.targets.length) bad(`${where}.targets`, 'must all be different');
        q.targets.forEach((t, k) => {
          if (d && !d.shapes.has(t)) bad(`${where}.targets[${k}]`, `"${t}" is not a shape on diagram "${q.diagram}"`);
          else if (d && !d.labelled.has(t)) bad(`${where}.targets[${k}]`, `"${t}" has no label on diagram "${q.diagram}" to name it with`);
        });
      }
    }
  };

  const FIELDS = {
    diagram: ['title', 'view', 'shapes', 'labels'],
    steps: ['title', 'diagram', 'items'],
    cycle: ['title', 'loop', 'stages'],
    compare: ['title', 'columns', 'rows'],
    flashcards: ['title', 'cards'],
    quiz: ['title', 'questions'],
    simulation: ['title', 'template', 'params'],
    note: ['title', 'text'],
  };

  lesson.blocks.forEach((b, i) => {
    const at = `blocks[${i}]`;
    if (!isTable(b)) return bad(at, 'must be an object');
    if (!oneOf(`${at}.type`, b.type, BLOCK_TYPES)) return;
    table(at, b, ['type', 'id', ...FIELDS[b.type]]);
    if (typeof b.id !== 'string' || !ID.test(b.id)) bad(`${at}.id`, 'must be a name of letters, digits, - and _, starting with a letter, at most 32 long');
    text(`${at}.title`, b.title, LIMITS.title, { optional: true });

    if (b.type === 'diagram') {
      const view = isPoint(b.view) && b.view.every((v) => v > 0 && v <= LIMITS.view) ? b.view : null;
      if (!view) bad(`${at}.view`, `must be [width, height], each above 0 and at most ${LIMITS.view}`);
      const seen = new Set();
      if (list(`${at}.shapes`, b.shapes, 1, LIMITS.shapes)) b.shapes.forEach((s, k) => shape(`${at}.shapes[${k}]`, s, view ?? [Infinity, Infinity], seen));
      if (b.labels !== undefined && list(`${at}.labels`, b.labels, 0, LIMITS.shapes)) {
        const named = new Set();
        b.labels.forEach((l, k) => {
          const where = `${at}.labels[${k}]`;
          if (!table(where, l, ['on', 'text', 'side'])) return;
          if (!seen.has(l.on)) bad(`${where}.on`, `"${l.on}" is not a shape on this diagram`);
          else if (named.has(l.on)) bad(`${where}.on`, `"${l.on}" already has a label`);
          named.add(l.on);
          text(`${where}.text`, l.text, LIMITS.short);
          oneOf(`${where}.side`, l.side, SIDES, { optional: true });
        });
      }
    }

    if (b.type === 'steps') {
      if (b.diagram !== undefined) pointAt(at, b.diagram);
      if (list(`${at}.items`, b.items, 2, LIMITS.steps)) {
        b.items.forEach((s, k) => {
          const where = `${at}.items[${k}]`;
          if (!table(where, s, ['text', 'highlight', 'tip', 'mistake', 'why'])) return;
          text(`${where}.text`, s.text, LIMITS.line);
          for (const f of ['tip', 'mistake', 'why']) text(`${where}.${f}`, s[f], LIMITS.line, { optional: true });
          if (s.highlight !== undefined) {
            if (b.diagram === undefined) bad(`${where}.highlight`, 'needs the block to name a diagram');
            else pointAt(where, b.diagram, s.highlight);
          }
        });
      }
    }

    if (b.type === 'cycle') {
      if (typeof b.loop !== 'boolean') bad(`${at}.loop`, 'must be true (the last stage leads back to the first) or false');
      if (list(`${at}.stages`, b.stages, 2, LIMITS.stages)) {
        b.stages.forEach((s, k) => {
          const where = `${at}.stages[${k}]`;
          if (!table(where, s, ['name', 'text', 'diagram', 'highlight'])) return;
          text(`${where}.name`, s.name, LIMITS.short);
          text(`${where}.text`, s.text, LIMITS.line);
          maybePointAt(where, s);
        });
      }
    }

    if (b.type === 'compare') {
      const cols = list(`${at}.columns`, b.columns, 2, LIMITS.columns) ? b.columns : null;
      cols?.forEach((c, k) => text(`${at}.columns[${k}]`, c, LIMITS.title));
      if (list(`${at}.rows`, b.rows, 1, LIMITS.rows)) {
        b.rows.forEach((r, k) => {
          const where = `${at}.rows[${k}]`;
          if (!table(where, r, ['aspect', 'cells'])) return;
          text(`${where}.aspect`, r.aspect, LIMITS.title);
          if (cols && (!Array.isArray(r.cells) || r.cells.length !== cols.length)) return bad(`${where}.cells`, `must have one entry per column (${cols.length})`);
          r.cells?.forEach?.((c, n) => text(`${where}.cells[${n}]`, c, LIMITS.line));
        });
      }
    }

    if (b.type === 'flashcards' && list(`${at}.cards`, b.cards, 1, LIMITS.cards)) {
      b.cards.forEach((c, k) => {
        const where = `${at}.cards[${k}]`;
        if (!table(where, c, ['front', 'back', 'diagram', 'highlight'])) return;
        text(`${where}.front`, c.front, LIMITS.line);
        text(`${where}.back`, c.back, LIMITS.line);
        maybePointAt(where, c);
      });
    }

    if (b.type === 'quiz' && list(`${at}.questions`, b.questions, 1, LIMITS.questions)) {
      b.questions.forEach((q, k) => question(`${at}.questions[${k}]`, q));
    }

    if (b.type === 'simulation') {
      if (typeof b.template !== 'string') bad(`${at}.template`, 'must name a visualize template, such as "pendulum"');
      else if (b.params !== undefined && !(isTable(b.params) && Object.values(b.params).every(isNum))) bad(`${at}.params`, 'must map param names to numbers');
      else if (checkSimulation) for (const p of checkSimulation(b.template, b.params ?? {})) bad(at, p);
    }

    if (b.type === 'note') text(`${at}.text`, b.text, LIMITS.note);
  });

  return problems;
}
