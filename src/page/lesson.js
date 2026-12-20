// The lesson page: a lesson the model in the chat built from its research, on any topic, as a living notebook. The
// lesson is one page that grows: each step is a cell, and a finished step folds to one line that keeps how it went
// ("you said 3 pear · Python said 4 pear"). The one open cell holds its own actions, with one filled button that Enter
// presses. Diagrams are drawn by hand (doodle.js); a 3D rig plays a move (rigview.js); the algorithm engine runs for
// real (algoview.js); footage of the student is tracked and compared with a pro's (footage.js); Python runs in the
// page (codeview.js). Every written block shows the research sources it came from. What the student does is kept in
// the host's model context, and their questions go to the chat with a snapshot of where they are. ExtApps is the
// inlined MCP Apps bundle and THREE the inlined three.js (classic scripts before this).
import { readLesson } from '../lesson/check.js';
import { drawDiagram } from './doodle.js';
import { algorithmBlock } from './algoview.js';
import { rigBlock } from './rigview.js';
import { footageBlock } from './footage.js';
import { codeBlock } from './codeview.js';
import { createRunner } from './python.js';
import { createChrome } from './chrome.js';
import { loadFont } from './font.js';
import { rng, hashSeed } from './sketch/random.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
// Text with code in backticks, the way the model writes it: the code shown as code.
function rich(text) {
  const frag = document.createDocumentFragment();
  String(text)
    .split(/`([^`\n]+)`/)
    .forEach((part, i) => part && frag.append(i % 2 ? el('code', {}, part) : part));
  return frag;
}
const btn = (text, cls = 'outline', props = {}) => el('button', { type: 'button', className: `btn ${cls}`, ...props }, text);

// Small line icons, drawn on a 16-unit grid.
const ICONS = {
  check: '<path d="M3 8.5l3.2 3.2L13 4.5"/>',
  dot: '<circle class="fill" cx="8" cy="8" r="3.6"/>',
  chev: '<path d="M4 6l4 4 4-4"/>',
  ask: '<path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/>',
  redo: '<path d="M12.6 8.4A4.6 4.6 0 1 1 11.2 4.7"/><path d="M12.3 2.2v3h-3"/>',
  flag: '<path d="M4 14.5V2.5"/><path d="M4 3h8.5l-2 2.8 2 2.7H4"/>',
  hint: '<circle cx="8" cy="8" r="6.5"/><path d="M6.2 6.3a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.4"/><path d="M8 11.5v.1"/>',
  notyet: '<circle cx="8" cy="8" r="6.5"/><path class="fill" d="M8 1.5a6.5 6.5 0 0 1 0 13z"/>',
  right: '<circle cx="8" cy="8" r="6.5"/><path d="M5 8.3l2 2 4-4.3"/>',
  pile: '<path d="M3.5 5.5h9v8h-9z"/><path d="M5 3.8h6"/><path d="M6.5 2.2h3"/>',
  // The marks on an answer: correct, wrong, and right but not sure (explain it). A filled disc with the sign cut out.
  yes: '<circle class="fill" cx="8" cy="8" r="7.6"/><path class="knock" d="M4.6 8.3l2.3 2.3 4.6-4.9"/>',
  no: '<circle class="fill" cx="8" cy="8" r="7.6"/><path class="knock" d="M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2"/>',
  maybe: '<circle class="fill" cx="8" cy="8" r="7.6"/><path class="knock" d="M6.1 6.2a1.95 1.95 0 1 1 2.7 1.8c-.5.2-.8.6-.8 1.1v.5"/><path class="knock" d="M8 11.6v.1"/>',
  x: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
  expand: '<path d="M2.5 6V2.5H6"/><path d="M10 2.5h3.5V6"/><path d="M13.5 10v3.5H10"/><path d="M6 13.5H2.5V10"/>',
  shrink: '<path d="M6 2.5V6H2.5"/><path d="M13.5 6H10V2.5"/><path d="M10 13.5V10h3.5"/><path d="M2.5 10H6v3.5"/>',
  left: '<path d="M10 3.5L5.5 8l4.5 4.5"/>',
  onward: '<path d="M6 3.5L10.5 8 6 12.5"/>', // not "right", the tick in a circle that marks a right answer
  sliders: '<path d="M2.5 4.5h11"/><path d="M2.5 11.5h11"/><circle cx="5.5" cy="4.5" r="1.8" class="fill"/><circle cx="10.5" cy="11.5" r="1.8" class="fill"/>',
  ring: '<circle cx="8" cy="8" r="3.6"/>',
};
const NS = 'http://www.w3.org/2000/svg';
function icon(name, cls = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', `ic ${cls}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICONS[name];
  return svg;
}

// The items in an order other than the one given (unless there is only one way), the same on every load.
export function shuffle(items, seed) {
  const rand = rng(hashSeed(seed));
  const idx = items.map((_, i) => i);
  for (let tries = 0; tries < 10; tries++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (idx.some((v, i) => v !== i)) break;
  }
  return idx;
}

// How each kind of step is named: the eyebrow over a cell says what to do.
const VERB = { note: 'Read', diagram: 'Look', steps: 'Follow along', cycle: 'Follow along', compare: 'Compare', flashcards: 'Recall', quiz: 'Pick one', practice: 'Work it out', algorithm: 'Watch it run', rig: 'Watch', footage: 'Compare yourself' };
const CODE_VERB = { predict: 'Predict', run: 'Run it', modify: 'Change it', make: 'Write it' };
const DEFAULT_TITLE = { diagram: '', steps: 'How to do it', cycle: 'In order', compare: 'Side by side', flashcards: 'Flashcards', quiz: 'Check yourself', practice: 'Practice', algorithm: 'Watch it run', rig: 'See the move', footage: 'You and the pro', note: '', code: 'Try it' };
// What a finished step's line says when there was nothing to mark.
const SEEN = { note: 'read', diagram: 'seen', steps: 'seen', cycle: 'seen', compare: 'read', algorithm: 'watched', rig: 'watched', footage: 'seen' };
const ACTS = new Set(['quiz', 'practice', 'code', 'flashcards']); // steps where you do something: the eyebrow is in blue ink
const NEXT = Symbol('next'); // a primary that moves to the next step
const LETTERS = 'ABCDEFGH';

export function start({ font }) {
  const chrome = createChrome();
  chrome.scan(document.body);

  let host = null;
  let input = null; // what open() was given, to start over from
  let media = {}; // the lesson's photos, looked up on Wikimedia Commons by the server: { key: photo }
  let lesson = null;
  let brief = null;
  let leftOut = []; // what the page left out of the lesson, to note where it was (see readLesson)
  let notShown = []; // why: the problems the page found, for the model
  let unshown = null; // when no lesson is shown, what the page found, for the model
  let seed = '';
  const diagrams = new Map(); // id -> the diagram block
  let focus = null; // where the student is, for the model: the block in play and what they last did
  const scores = new Map(); // quiz id -> Map(question index -> first answer right?)
  // Every question, problem and code exercise the student met, by "block:index": whether they got it right the first
  // time, what they gave and what was right. For the lines, the review and the recap.
  const outcomes = new Map();
  // sure: how sure the student said they were ('sure', 'think' or 'guess'), when the question asked.
  const noteOutcome = (b, i, kind, right, { said = null, truth = null, sure = null } = {}) => {
    const key = `${b.id}:${i}`;
    if (!outcomes.has(key)) outcomes.set(key, { block: b.id, i, kind, right, said, truth, sure });
  };
  const reviewed = new Map(); // "block:index" -> right in the review
  // Questions and problems skipped on purpose ("block:index"). With those answered wrong, they come back in the review;
  // ones never opened (the student jumped past them) do not.
  const skippedKeys = new Set();
  // A lucky guess comes back too: right, but not yet known.
  const toReview = (key) => {
    const o = outcomes.get(key);
    return (o ? !o.right || o.sure === 'guess' : skippedKeys.has(key)) && !reviewed.has(key);
  };
  let runPython = null;
  let pythonReady = null; // a promise, once a lesson with code opens: Python loads while the student reads

  let paced = true; // step by step (the default); false shows every cell at once
  let steps = []; // { kind: 'block' | 'review' | 'recap', id, title, row, line, cell, c, outcome }
  let at = -1;
  let reviewAdded = false;
  let started = false; // the step bar and settings appear once the student leaves the opening card

  const say = (text) => {
    $('announce').textContent = '';
    requestAnimationFrame(() => ($('announce').textContent = text));
  };

  // ---- Theme: the host's, else the system's ----------------------------------------------------------------------
  // Settings: one step at a time or the whole lesson; the chat's own mode, light or dark; and the style, the paper (none,
  // so the chat shows through, or a page colour in light mode), the text size, the font, and whether questions ask how
  // sure you are. The first choice of each is the default. Kept where the frame may store them (Claude gives each
  // conversation a fresh frame, so mostly for this lesson).
  const CHOICES = {
    view: ['steps', 'whole'],
    look: ['auto', 'paper', 'dark'],
    // The style shown in fullscreen (inline, the page wears Claude's own look). Playful first: the default.
    style: ['playful', 'soft', 'clean', 'sage', 'glass', 'bold', 'swiss', 'editorial', 'pop', 'pastel', 'comic', 'retro', 'terminal', 'sport', 'blueprint', 'chalkboard'],
    paper: ['chat', 'yellow', 'cream', 'white', 'blue'],
    text: ['normal', 'large', 'larger'],
    font: ['plain', 'wide', 'book'],
    sure: ['on', 'off'],
  };
  const settings = { ...Object.fromEntries(Object.entries(CHOICES).map(([k, v]) => [k, v[0]])), view: null };
  try {
    const kept = JSON.parse(localStorage.getItem('learn-settings') ?? '{}');
    for (const [k, v] of Object.entries(CHOICES)) if (v.includes(kept[k])) settings[k] = kept[k];
  } catch {
    // a sandboxed frame may have no storage: the settings last for this lesson
  }
  const keepSettings = () => {
    try {
      localStorage.setItem('learn-settings', JSON.stringify(settings));
    } catch {
      // as above
    }
  };
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  let hostTheme = null;
  let hostColors = false; // the host gave its colour variables
  // Styles that bring their own light or dark colours, whatever the mode.
  const SCHEME = { terminal: 'dark', sport: 'dark', blueprint: 'dark', chalkboard: 'dark', pop: 'light', glass: 'light', editorial: 'light', pastel: 'light', comic: 'light', swiss: 'light', sage: 'light', retro: 'light' };
  // Inline in the chat, the page wears Claude's own look ("native"), as the chat platforms' guidelines ask; the chosen
  // style shows in fullscreen, and when the page is open on its own. __DISPLAY__: tests and screenshots set the mode.
  let display = globalThis.__DISPLAY__ ?? 'inline';
  const shownStyle = () => ((host || globalThis.__DISPLAY__) && display === 'inline' ? 'native' : settings.style);
  const syncTheme = () => {
    const style = shownStyle();
    const chat = hostTheme ?? (darkQuery.matches ? 'dark' : 'light');
    const look = SCHEME[style] ?? (settings.look === 'auto' ? chat : settings.look === 'dark' ? 'dark' : 'light');
    const root = document.documentElement;
    root.dataset.theme = look;
    root.dataset.style = style;
    for (const k of ['paper', 'text', 'font']) root.dataset[k] = settings[k];
    $('style-pick').value = settings.style;
    // The chat's colours only while the page follows the chat; a mode the chat is not in gets a page of its own.
    const followsChat = settings.paper === 'chat' && look === chat;
    root.dataset.hostColors = hostColors && settings.look === 'auto' && settings.paper === 'chat' && !SCHEME[style] ? 'on' : 'off';
    root.dataset.paint = followsChat ? 'none' : 'solid';
    for (const k of ['look', 'paper', 'text', 'font', 'sure']) {
      for (const r of document.querySelectorAll(`input[name="${k}"]`)) r.checked = r.value === settings[k];
    }
  };
  darkQuery.addEventListener('change', syncTheme);
  syncTheme();
  // The host's theme, colours, font and display mode. Called with the full context on connect and on each change.
  let fontsTaken = false;
  const takeHostTheme = (ctx) => {
    if (ctx?.theme === 'dark' || ctx?.theme === 'light') hostTheme = ctx.theme;
    const vars = ctx?.styles?.variables;
    if (vars && Object.keys(vars).length && globalThis.ExtApps?.applyHostStyleVariables) {
      ExtApps.applyHostStyleVariables(vars);
      hostColors = true;
    }
    if (!fontsTaken && ctx?.styles?.css?.fonts && globalThis.ExtApps?.applyHostFonts) {
      ExtApps.applyHostFonts(ctx.styles.css.fonts);
      fontsTaken = true;
    }
    takeDisplay(ctx);
    syncTheme();
  };
  // Fullscreen, where the host offers it: a button in the step bar, pressed by the student (Claude refuses a request
  // that does not come from a click).
  const takeDisplay = (ctx) => {
    if (ctx?.displayMode && !globalThis.__DISPLAY__) display = ctx.displayMode;
    const can = Array.isArray(ctx?.availableDisplayModes) ? ctx.availableDisplayModes.includes('fullscreen') : null;
    if (can !== null) $('full-btn').hidden = !can;
    document.documentElement.dataset.display = display;
    $('full-btn').replaceChildren(icon(display === 'fullscreen' ? 'shrink' : 'expand'));
    $('full-btn').setAttribute('aria-label', display === 'fullscreen' ? 'Back to the chat' : 'Fullscreen');
    $('full-btn').title = display === 'fullscreen' ? 'Back to the chat' : 'Fullscreen';
  };
  const toggleFull = async () => {
    if (!host) return;
    try {
      const r = await host.requestDisplayMode({ mode: display === 'fullscreen' ? 'inline' : 'fullscreen' });
      takeDisplay({ displayMode: r?.mode ?? display });
      syncTheme(); // the style follows: Claude's look inline, the chosen style in fullscreen
    } catch {
      say('Fullscreen is not available here.');
    }
  };

  const draw = (diagramId, opts = {}) => {
    const { svg, highlight } = drawDiagram(diagrams.get(diagramId), { seed, ...opts });
    svg.classList.add('fresh');
    return { svg, highlight };
  };

  // A photo from Wikimedia Commons, with its credit (author, licence, a link to the file). It hides itself if it does not
  // load, so a missing photo costs nothing.
  function photo(m) {
    if (!m?.src) return null;
    const img = el('img', { src: m.src, alt: m.alt ?? '', loading: 'lazy', decoding: 'async' });
    if (m.width && m.height) Object.assign(img, { width: m.width, height: m.height });
    const fig = el('figure', { className: 'photo' }, img);
    img.addEventListener('error', () => (fig.hidden = true));
    const credit = el('span', { className: 'credit' }, 'Photo: ', [m.author, m.license].filter(Boolean).join(', '), m.author || m.license ? ', ' : '', linkOut(m.page, 'Wikimedia Commons'));
    fig.append(el('figcaption', {}, m.caption ? el('span', {}, rich(m.caption)) : null, credit));
    return fig;
  }

  // ---- A step's cell ---------------------------------------------------------------------------------------------
  // The parts every cell has: a header (what to do, where you are, Ask), the block's body, the output band where every
  // check answers in the same shape, and the actions row with one primary. c is what a block works its cell with.

  function makeCell(step) {
    const kind = el('span', { className: `kind${step.acts ? ' try' : ''}`, id: `${step.id}-kind`, tabIndex: -1 });
    const where = el('span', { className: 'sub narrow-only' });
    const extra = el('span', { className: 'sub' });
    const dots = el('span', { className: 'subprog', ariaHidden: 'true' });
    kind.append(step.verb, ' ', where, ' ', extra, dots);
    const ask = el('button', { type: 'button', className: 'ask', ariaLabel: 'Ask the tutor about this step' }, icon('ask'), 'Ask');
    const body = el('div', { className: 'body' });
    const band = el('div', { className: 'band', role: 'status', hidden: true });
    const sec = el('span', { className: 'sec' });
    const why = el('span', { className: 'why-off' });
    const label = el('span', { className: 'go-label' }, 'Continue');
    const go = el('button', { type: 'button', className: 'btn btn-go' }, label, el('span', { className: 'kbd', ariaHidden: 'true' }, '↵'));
    go.dataset.primary = '';
    // How sure: the first check of a question, as three buttons (Enter presses Think so).
    const SURE = [['guess', 'Not sure'], ['think', 'Think so'], ['sure', 'Sure']];
    const sureBtns = SURE.map(([value, text]) => {
      const b = el('button', { type: 'button', className: 'btn-sure' }, text, value === 'think' ? el('span', { className: 'kbd', ariaHidden: 'true' }, '↵') : null);
      b.dataset.sure = value;
      return b;
    });
    const sureBox = el('span', { className: 'sure', role: 'group', ariaLabel: 'Check: how sure are you?', hidden: true }, el('span', { className: 'sure-q' }, 'How sure?'), ...sureBtns);
    let onSure = null;
    const acts = el('div', { className: 'acts' }, sec, why, sureBox, go);
    step.cell.append(el('div', { className: 'cell-h' }, kind, ask), body, band, acts);

    let onGo = NEXT;
    let off = '';
    let offField = null;
    const c = {
      step,
      body,
      band,
      // The primary: its label, what it does (NEXT moves on), and why it is off, if it is.
      primary(text, fn = NEXT, offText = '') {
        if (onSure) {
          onSure = null;
          sureBox.hidden = true;
          go.hidden = false;
          go.dataset.primary = '';
          delete sureBtns[1].dataset.primary;
        }
        label.textContent = text;
        onGo = fn;
        acts.classList.toggle('is-next', fn === NEXT);
        c.gate(offText);
      },
      // The first check, as Guess / Think so / Sure; fn gets which.
      confident(fn, offText = '') {
        onSure = fn;
        sureBox.hidden = false;
        go.hidden = true;
        delete go.dataset.primary;
        sureBtns[1].dataset.primary = '';
        acts.classList.remove('is-next');
        c.gate(offText);
      },
      // Why the primary is off, if it is, and the field that puts it right: a press while it is off goes there (to the
      // body's first field when none is named).
      gate(offText, field = null) {
        off = offText || '';
        offField = field;
        for (const b of [go, ...sureBtns]) {
          if (off) b.setAttribute('aria-disabled', 'true');
          else b.removeAttribute('aria-disabled');
        }
        why.textContent = off;
      },
      busy(on) {
        if (on) go.setAttribute('aria-busy', 'true');
        else go.removeAttribute('aria-busy');
      },
      press: () => (onSure ? sureBtns[1] : go).click(),
      secondary(...buttons) {
        sec.replaceChildren(...buttons.filter(Boolean));
      },
      // The output band: right, notyet, hint or plain; a heading, then at most a few short lines.
      tell(kindOf, head, ...rest) {
        band.className = `band ${kindOf}`;
        band.hidden = false;
        const ic = { right: 'yes', wrong: 'no', unsure: 'maybe', notyet: 'notyet', hint: 'hint' }[kindOf];
        band.replaceChildren(el('p', { className: 'band-h' }, ic ? icon(ic) : null, head), ...rest.filter((r) => r !== null && r !== undefined && r !== '').map((r) => (typeof r === 'string' ? el('p', {}, rich(r)) : r)));
        chrome.scan(band);
        say(band.textContent);
      },
      clear() {
        band.hidden = true;
        band.replaceChildren();
      },
      where(text) {
        where.textContent = text ? `· ${text}` : '';
      },
      extra(text) {
        extra.textContent = text ? `· ${text}` : '';
      },
      dots(states) {
        dots.replaceChildren(...states.map((s) => el('i', { className: s })));
        dots.hidden = states.length < 2;
      },
      // What this step's line says once it is done: { text, state: 'ok' | 'miss' }.
      outcome: null,
      setOutcome(text, state = 'ok') {
        c.outcome = () => ({ text, state });
        drawLine(step);
      },
      askText: null, // the question Ask starts with, when the block knows better than the step's title
      next: () => advance(step),
    };
    // A press while the primary is off says why and goes to the field that puts it right.
    const whyOff = () => {
      say(off);
      (offField ?? body.querySelector('input:not([readonly]):not([type="radio"]), textarea:not([readonly]), select'))?.focus();
    };
    go.addEventListener('click', () => {
      if (go.hasAttribute('aria-busy')) return;
      if (off) return whyOff();
      if (onGo === NEXT) advance(step);
      else onGo?.();
    });
    for (const b of sureBtns) b.addEventListener('click', () => (off ? whyOff() : onSure?.(b.dataset.sure)));
    ask.addEventListener('click', () => askTutor(c.askText?.() ?? `About "${step.title}": `, step));
    return c;
  }

  // The line a finished step folds to.
  function drawLine(step) {
    const { text, state } = !step.built ? { text: 'not started', state: 'todo' } : step.c?.outcome?.() ?? { text: '', state: 'ok' };
    step.line.replaceChildren(
      el('span', { className: `mk ${state}` }, icon(state === 'miss' ? 'x' : state === 'unsure' ? 'dot' : state === 'todo' ? 'ring' : 'check'), el('span', { className: 'sr-only' }, state === 'miss' ? 'Not quite. ' : state === 'unsure' ? 'Not sure. ' : state === 'todo' ? 'Not started. ' : 'Done. ')),
      el('span', { className: 't' }, step.title),
      el('span', { className: 'o' }, rich(text)),
      icon('chev', 'chev'),
    );
    step.state = state;
  }

  // label: the step's number, or mark: an icon for a step without one (a review, the recap).
  function makeStep({ kind, id, title, verb, label = '', mark: markIcon = null, acts = false }) {
    const step = { kind, id, title, verb, acts, built: false };
    step.row = el('article', { className: 'row step', id: `step-${id}` });
    step.row.dataset.state = 'future';
    const mark = () => (markIcon ? icon(markIcon) : label);
    const cur = el('span', { className: 'cur' }, mark());
    cur.dataset.sketch = 'ring';
    step.row.append(el('div', { className: 'mg' }, el('span', { className: 'num' }, mark()), cur));
    step.line = el('button', { type: 'button', className: 'trail-line', ariaExpanded: 'false' });
    step.cell = el('div', { className: 'cell', id: `cell-${id}` });
    step.line.setAttribute('aria-controls', step.cell.id);
    step.row.append(el('div', { className: 'col' }, step.line, step.cell));
    step.row.setAttribute('aria-labelledby', `${id}-title`);
    step.line.addEventListener('click', () => {
      build(step); // a step jumped past opens for the first time here
      const open = !step.row.classList.contains('open');
      step.row.classList.toggle('open', open);
      step.line.setAttribute('aria-expanded', String(open));
      if (open) window.dispatchEvent(new Event('resize'));
    });
    step.c = makeCell(step);
    return step;
  }

  // ---- Blocks ------------------------------------------------------------------------------------------------------
  // Each takes the block and its cell, fills the body and, if it needs more than Continue, works the primary.

  function noteBlock(b, c) {
    const p = photo(media[b.id]);
    if (p) c.body.append(p);
    String(b.text)
      .split(/\n{2,}/)
      .forEach((para, k) => c.body.append(el('p', { className: k === 0 ? 'lead' : '' }, rich(para))));
  }

  function diagramBlock(b, c) {
    c.body.append(el('figure', { className: 'figure' }, draw(b.id).svg));
  }

  // How to do it, one step at a time: the cell's primary walks the steps (Next, then Continue on the last) and Previous
  // goes back, so every step's photo, tip, common mistake and why are on the way through. Tapping a step goes straight
  // to it. When the steps name moments of a rig, the 3D model takes the flat diagram's place (the diagram has a card of
  // its own) and each step plays its moment there, from the step before; otherwise the step in play lights its parts on
  // the diagram. With tries, the walk ends with Try it.
  function stepsBlock(b, c) {
    const n = b.items.length;
    const rigId = b.items.find((s) => s.rig !== undefined)?.rig;
    const model = rigId === undefined ? null : rigHere(lesson.blocks.find((x) => x.type === 'rig' && x.id === rigId));
    const fig = !model && b.diagram ? draw(b.diagram) : null;
    const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let shown = 0;
    const seen = new Set();
    const items = b.items.map((s, i) => {
      const extra = el(
        'div',
        { className: 'step-extra', hidden: true },
        s.tip && el('p', { className: 'aside-tip' }, 'Tip: ', rich(s.tip)),
        s.mistake && el('p', { className: 'aside-mistake' }, 'Common mistake: ', rich(s.mistake)),
        s.why && el('p', { className: 'aside-why' }, 'Why: ', rich(s.why)),
        photo(media[`${b.id}:${i}`]),
      );
      const open = el('button', { type: 'button' }, el('span', {}, rich(s.text)));
      open.addEventListener('click', () => show(i));
      return { li: el('li', {}, open, extra.childElementCount ? extra : null), open, extra };
    });
    const prev = btn('Previous', 'quiet');
    const count = el('span', { className: 'count' });
    prev.addEventListener('click', () => {
      show(shown - 1);
      if (!prev.isConnected) c.step.cell.querySelector('[data-primary]')?.focus(); // back on the first step, Previous goes
    });
    function show(i, { quiet = false } = {}) {
      shown = i;
      seen.add(i);
      trial?.close();
      mark(i);
      fig?.highlight(b.items[i].highlight ?? []);
      fig?.svg.classList.toggle('dim', Boolean(b.items[i].highlight?.length));
      const s = b.items[i];
      if (model && s.rig === rigId && typeof s.t === 'number') {
        const before = b.items.slice(0, i).findLast((x) => x.rig === rigId && typeof x.t === 'number');
        model.go(before?.t ?? s.t, s.t, { animate: !quiet && !still() });
      }
      count.textContent = `${i + 1} of ${n}`;
      c.secondary(i > 0 ? prev : null, count);
      if (i < n - 1) c.primary('Next', () => show(i + 1));
      else if (trial) c.primary('Try it', trial.open);
      else c.primary('Continue');
      c.setOutcome(...outcome());
      if (!quiet) {
        say(`${i + 1} of ${n}: ${b.items[i].text}`);
        tell({ block: b.id, type: 'steps', step: i + 1, of: n, text: b.items[i].text });
      }
    }
    // The step in play opens; k = -1 closes them all.
    function mark(k) {
      items.forEach((it, j) => {
        if (j === k) it.open.setAttribute('aria-current', 'step');
        else it.open.removeAttribute('aria-current');
        it.extra.hidden = j !== k;
      });
    }
    const seenText = () => (seen.size === n ? `all ${n} seen` : `${seen.size} of ${n} seen`);
    const outcome = () => trial?.outcome() ?? [seenText()];

    // Try it, after the last step: the student does the whole thing a number of times and says how many worked, against
    // a target. Below it, they pick the step where it went wrong and go over it again; then they can count again.
    function tryIt() {
      const { count: times, target, what } = b.tries;
      const rounds = []; // how many worked, each time they counted
      let skipped = false;
      c.step.tries = { count: times, target, rounds }; // for the recap and the tutor
      const id = `${b.id}-tries`;
      const field = el('input', { type: 'text', className: 'answer', id, inputMode: 'numeric', autocomplete: 'off' });
      field.setAttribute('aria-describedby', `${id}-how`);
      const box = el(
        'section',
        { className: 'try-it', hidden: true, ariaLabel: 'Try it' },
        el('h3', {}, 'Try it'),
        el('div', { id: `${id}-how` }, el('p', {}, `Do it ${times} times, start to finish${what ? '.' : ', and count the ones that worked.'}`), what ? el('p', {}, 'It worked if: ', rich(what)) : null, el('p', {}, `Your target: ${target} of ${times}.`)),
        el('label', { className: 'field-label', htmlFor: id }, 'How many worked?'),
        el('div', { className: 'answer-row' }, field, el('span', { className: 'unit' }, `of ${times}`)),
      );
      const gate = () => {
        const v = field.value.trim();
        c.gate(!v ? 'Type how many first' : /^\d+$/.test(v) && Number(v) <= times ? '' : `Type a number from 0 to ${times}`, field);
      };
      field.addEventListener('input', () => !field.readOnly && gate());
      const again = btn('Count again', 'quiet');
      const skip = btn('Skip', 'quiet');
      function open() {
        mark(-1);
        box.hidden = false;
        field.readOnly = false;
        field.value = '';
        c.clear();
        c.secondary(skip);
        c.primary('Check', check);
        gate();
        // The whole move once more, start to finish, before doing it.
        model?.go(0, model.duration, { animate: !still() });
        field.focus();
      }
      function check() {
        const worked = Number(field.value.trim());
        rounds.push(worked);
        field.readOnly = true;
        if (worked >= target) c.tell('right', `${worked} of ${times} worked`, `That meets your target of ${target}.`);
        else {
          // Where it went wrong: a button per step, which opens that step again. The buttons go with the band, so the
          // keyboard goes on from the step picked, in the list.
          const where = el('div', { className: 'went-wrong' }, ...b.items.map((s, i) => {
            const pick = btn(String(i + 1), 'outline', { title: s.text });
            pick.setAttribute('aria-label', `${i + 1}: ${s.text}`);
            pick.addEventListener('click', () => {
              tell({ block: b.id, type: 'tries', worked, of: times, target, wentWrong: i + 1, text: s.text });
              show(i);
              items[i].open.focus();
            });
            return pick;
          }));
          c.tell('notyet', `${worked} of ${times} worked`, `Not yet at your target of ${target}. Where did it go wrong?`, where);
        }
        c.secondary(again);
        c.primary('Continue');
        c.setOutcome(...outcome());
        tell({ block: b.id, type: 'tries', worked, of: times, target, counts: [...rounds] });
      }
      again.addEventListener('click', open);
      skip.addEventListener('click', () => {
        skipped = !rounds.length;
        close();
        c.secondary();
        c.primary('Continue');
        c.setOutcome(...outcome());
        tell({ block: b.id, type: 'tries', skipped: true });
        // Skip goes with Try it: the keyboard goes back to the last step, and on to the next card when the lesson moves on.
        items[n - 1].open.focus();
        c.next();
      });
      function close() {
        if (box.hidden) return;
        box.hidden = true;
        c.clear();
      }
      const counted = () => (rounds.length ? [`${rounds.join(' → ')} of ${times} worked · target ${target}`, rounds.at(-1) >= target ? 'ok' : 'unsure'] : skipped ? [`${seenText()} · Try it skipped`, 'unsure'] : null);
      return { node: box, open, close, outcome: counted };
    }
    const trial = b.tries ? tryIt() : null;

    const list = el('ol', { className: 'step-list' }, ...items.map((it) => it.li));
    const figure = model ? el('figure', { className: 'steps-figure steps-rig' }, ...model.nodes) : fig && el('figure', { className: 'steps-figure' }, fig.svg);
    c.body.append(el('div', { className: 'steps-body' }, figure, el('div', {}, list, trial?.node)));
    show(0, { quiet: true });
  }
  // What Try it found: for the recap, each steps block's last count against its target; for the tutor, every count.
  const tried = () => steps.filter((s) => s.tries?.rounds.length);
  const triesTally = () => tried().map(({ tries: { rounds, count, target } }) => el('span', { className: `got ${rounds.at(-1) >= target ? 'yes' : 'maybe'}` }, icon(rounds.at(-1) >= target ? 'yes' : 'notyet'), el('b', {}, `${rounds.at(-1)}/${count}`), `worked, target ${target}`));
  const triesSaid = () => (tried().length ? { tries: tried().map((s) => `"${s.block.id}": ${s.tries.rounds.join(', then ')} of ${s.tries.count} worked (target ${s.tries.target})`) } : {});
  // A steps card's rig, drawn small; null where it can't be drawn, and then the card keeps its flat diagram. The steps
  // are the lesson: a 3D model that fails here costs only the model.
  function rigHere(rb) {
    if (!rb) return null;
    try {
      const r = rigBlock(rb, ctx(), { compact: true });
      return r.drawn ? r : null;
    } catch (err) {
      console.error(err);
      return null;
    }
  }

  function cycleBlock(b, c) {
    const withDiagram = b.stages.find((s) => s.diagram)?.diagram;
    const fig = withDiagram ? draw(withDiagram) : null;
    const cards = [];
    const list = el('ol', { className: 'stages' });
    b.stages.forEach((s, i) => {
      const card = el('button', { type: 'button', className: 'stage-card' }, el('span', { className: 'name' }, `${i + 1}. ${s.name}`), el('span', { className: 'text' }, rich(s.text)));
      card.setAttribute('aria-pressed', 'false');
      card.addEventListener('click', () => {
        cards.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
        if (fig && s.diagram === withDiagram) {
          fig.highlight(s.highlight ?? []);
          fig.svg.classList.toggle('dim', Boolean(s.highlight?.length));
        }
        tell({ block: b.id, type: 'cycle', stage: i + 1, name: s.name });
      });
      cards.push(card);
      list.append(el('li', {}, card, i < b.stages.length - 1 ? el('span', { className: 'arrow', ariaHidden: 'true' }, '→') : null));
    });
    c.body.append(list);
    if (b.loop) c.body.append(el('p', { className: 'loop-note' }, `↻ After ${b.stages.at(-1).name}, it starts again at ${b.stages[0].name}.`));
    if (fig) c.body.append(el('figure', { className: 'cycle-figure' }, fig.svg));
  }

  function compareBlock(b, c) {
    const table = el(
      'table',
      { className: 'compare' },
      el('thead', {}, el('tr', {}, el('td'), ...b.columns.map((col) => el('th', { scope: 'col' }, col)))),
      el('tbody', {}, ...b.rows.map((r) => el('tr', {}, el('th', { scope: 'row' }, r.aspect), ...r.cells.map((x) => el('td', {}, rich(x)))))),
    );
    c.body.append(el('div', { className: 'table-scroll' }, table));
  }

  function flashcardsBlock(b, c) {
    let queue = b.cards.map((_, i) => i);
    let learnt = 0;
    let flipped = false;
    const side = el('p', { className: 'side' });
    const front = el('p', { className: 'front' });
    const back = el('p', { className: 'back', hidden: true });
    const figSlot = el('div');
    const face = el('div', { className: 'card-face', ariaLive: 'polite' }, side, front, back, figSlot);
    const count = el('p', { className: 'small-note' });
    c.body.append(face, count);
    const again = btn('Not yet');
    const skip = btn('Skip the cards', 'quiet');
    const restart = btn('Start over', 'quiet');
    function show() {
      const done = queue.length === 0;
      figSlot.replaceChildren();
      count.textContent = done ? '' : `${queue.length} to go · ${learnt} learnt`;
      c.setOutcome(done ? `all ${b.cards.length} learnt` : learnt ? `${learnt} of ${b.cards.length} learnt` : 'skipped', done ? 'ok' : 'miss');
      if (done) {
        side.textContent = '';
        front.textContent = `All ${b.cards.length} learnt.`;
        back.hidden = true;
        c.secondary(restart);
        c.primary('Continue');
        return;
      }
      const card = b.cards[queue[0]];
      side.textContent = flipped ? 'Back' : 'Front';
      front.replaceChildren(rich(card.front));
      back.replaceChildren(rich(card.back));
      back.hidden = !flipped;
      if (flipped && card.diagram) figSlot.append(draw(card.diagram, { lit: card.highlight ?? [] }).svg);
      if (flipped) {
        c.secondary(again);
        c.primary('Knew it', () => answer(true));
      } else {
        c.secondary(skip);
        c.primary('Show the back', () => {
          flipped = true;
          show();
        });
      }
    }
    const answer = (knew) => {
      const card = queue.shift();
      if (knew) learnt++;
      else queue.push(card);
      flipped = false;
      tell({ block: b.id, type: 'flashcards', card: b.cards[card].front, knewIt: knew, left: queue.length, learnt });
      show();
    };
    again.addEventListener('click', () => answer(false));
    skip.addEventListener('click', () => c.next());
    restart.addEventListener('click', () => {
      queue = b.cards.map((_, i) => i);
      learnt = 0;
      flipped = false;
      show();
    });
    show();
  }

  // ---- Questions -------------------------------------------------------------------------------------------------
  // One question at a time. A view knows how to ask and mark its kind; ask() runs the same steps for every kind: a
  // guess before Check, "Not yet" with the reason, one more try, then the answer. Practice has a hint before the
  // worked solution, which opens after the hint or two tries.

  const optionLabel = (text, k, name, mono) => {
    const radio = el('input', { type: 'radio', name, value: String(k) });
    const tag = el('span', { className: 'tag' });
    const key = el('span', { className: 'key', ariaHidden: 'true' }, LETTERS[k]);
    const row = el('label', { className: `opt${mono ? ' mono' : ''}` }, radio, key, el('span', {}, rich(text)), tag);
    return { row, radio, tag, key, letter: LETTERS[k] };
  };
  const looksLikeCode = (texts) => texts.every((t) => /^`[^`]+`$/.test(t.trim()) || /^[\w[\]{}().,:'" +\-*/=<>!%]+$/.test(t.trim())) && texts.some((t) => /[[\](){}'"=]|\d/.test(t));

  // A choice between options: a quiz choice or predict question, or a practice problem answered by a choice.
  // order: the order the options are shown in (indexes into q.options).
  function optionView(q, name, order = q.options.map((_, i) => i)) {
    const mono = looksLikeCode(q.options);
    let lastWrong = -1;
    const shown = order.map((k, pos) => ({ k, ...optionLabel(q.options[k], pos, name, mono) }));
    const group = el('div', { className: 'opts', role: 'radiogroup', ariaLabel: 'Answers' }, ...shown.map((o) => o.row));
    const v = {
      q: q.q,
      node: el('div', {}, el('p', { className: 'q' }, q.kind === 'predict' ? el('span', { className: 'kind-of' }, 'Predict') : null, rich(q.q)), group),
      needs: q.kind === 'predict' ? 'Make a prediction first' : 'Pick an answer first',
      ready: () => shown.some((o) => o.radio.checked),
      picked: () => shown.find((o) => o.radio.checked)?.k ?? -1,
      grade() {
        const k = v.picked();
        return { right: k === q.answer, said: q.options[k], truth: q.options[q.answer], why: k === q.answer ? '' : q.why?.[k] ?? '', because: q.because ?? null };
      },
      // ✓ correct, ✗ wrong, ? correct but not sure: in the key, so the mark sits where the eye already is.
      mark(r) {
        const k = v.picked();
        const o = shown.find((x) => x.k === k);
        const unsure = r.right && r.sure === 'guess';
        o.row.classList.add(unsure ? 'unsure' : r.right ? 'good' : 'pick');
        o.key.textContent = unsure ? '?' : r.right ? '✓' : '✗';
        o.tag.replaceChildren(unsure ? 'not sure' : r.right ? 'correct' : 'not quite');
        if (!r.right) lastWrong = k;
      },
      reveal() {
        const o = shown.find((x) => x.k === q.answer);
        o.row.classList.add('good');
        o.key.textContent = '✓';
        o.tag.replaceChildren('the answer');
      },
      reset() {
        for (const o of shown) {
          o.row.classList.remove('pick', 'good', 'unsure');
          o.key.textContent = o.letter;
          o.tag.replaceChildren();
          o.radio.checked = false;
        }
      },
      lock() {
        for (const o of shown) {
          o.radio.disabled = true;
          o.row.classList.add('locked');
        }
      },
      focus: () => (shown.find((o) => o.radio.checked && !o.radio.disabled) ?? shown.find((o) => !o.radio.disabled)).radio.focus(),
      // A hint after a miss: the question's own, or else one more wrong option ruled out, with why (only with four or
      // more options, so the hint never leaves just the answer).
      canHint: () => Boolean(q.hint) || q.options.length >= 4,
      hint() {
        if (q.hint) return q.hint;
        const out = shown.find((o) => o.k !== q.answer && o.k !== lastWrong && !o.row.classList.contains('out'));
        if (!out) return null;
        out.row.classList.add('out');
        out.radio.checked = false;
        out.radio.disabled = true;
        out.tag.replaceChildren('ruled out');
        return `It isn't ${out.letter} either: ${q.why?.[out.k] ?? q.options[out.k]}`;
      },
      // After the last check: why each wrong answer is wrong, and the diagram the question reveals.
      extras() {
        const others = q.options.map((o, k) => [o, q.why?.[k]]).filter(([, y]) => y);
        const out = [];
        if (others.length) out.push(el('details', {}, el('summary', {}, 'Why each wrong answer is wrong'), el('ul', {}, ...others.map(([o, y]) => el('li', {}, rich(o), ': ', rich(y))))));
        if (q.reveal) {
          const fig = draw(q.reveal.diagram, { lit: q.reveal.highlight ?? [] });
          fig.svg.classList.toggle('dim', Boolean(q.reveal.highlight?.length));
          out.push(fig.svg);
        }
        return out;
      },
      onChange: null,
    };
    group.addEventListener('change', () => v.onChange?.());
    return v;
  }

  function orderView(q, name, start) {
    const order = start.slice();
    const list = el('ol', { className: 'order-list' });
    let locked = false;
    let marks = null; // per place: 'good' | 'pick'
    const v = {
      node: el('div', {}, el('p', { className: 'q' }, el('span', { className: 'kind-of' }, 'Put in order'), rich(q.q)), list),
      needs: '',
      ready: () => true,
      grade: () => {
        const right = order.every((item, k) => item === k);
        return { right, said: order.map((k) => q.items[k]).join(' → '), truth: q.items.join(' → '), why: right ? '' : 'Some are in the wrong place: they are marked.' };
      },
      mark: () => {
        marks = order.map((item, k) => (item === k ? 'good' : 'pick'));
        render();
      },
      // The learner's order stays, with the misplaced ones marked; the band gives the right order.
      reveal: () => {},
      reset: () => {
        marks = null;
        render();
      },
      lock: () => {
        locked = true;
        render();
      },
      focus: () => list.querySelector('button:not(:disabled)')?.focus(),
      extras: () => [],
      onChange: null,
    };
    function render(focusIdx = -1, dir = '') {
      list.replaceChildren(
        ...order.map((item, k) => {
          const up = el('button', { type: 'button', ariaLabel: `Move "${q.items[item]}" up`, disabled: locked || k === 0 }, '↑');
          const down = el('button', { type: 'button', ariaLabel: `Move "${q.items[item]}" down`, disabled: locked || k === order.length - 1 }, '↓');
          up.addEventListener('click', () => move(k, -1));
          down.addEventListener('click', () => move(k, 1));
          return el('li', { className: marks?.[k] ?? '' }, el('span', { className: 'item' }, `${k + 1}. `, rich(q.items[item])), up, down);
        }),
      );
      if (focusIdx >= 0) {
        const btns = list.children[focusIdx]?.querySelectorAll('button');
        const target = dir === 'up' ? btns?.[0] : btns?.[1];
        (target && !target.disabled ? target : btns?.[dir === 'up' ? 1 : 0])?.focus();
      }
    }
    function move(k, by) {
      [order[k], order[k + by]] = [order[k + by], order[k]];
      marks = null;
      render(k + by, by < 0 ? 'up' : 'down');
      say(`${q.items[order[k + by]]} moved to place ${k + by + 1}.`);
    }
    render();
    return v;
  }

  function labelView(q, name, offerSeed) {
    const d = diagrams.get(q.diagram);
    const fig = draw(q.diagram, { numbered: q.targets });
    const texts = q.targets.map((t) => d.labels.find((l) => l.on === t).text);
    const offered = shuffle(texts, offerSeed).map((k) => texts[k]);
    const picks = q.targets.map((t, k) => {
      const select = el('select', {}, el('option', { value: '' }, 'Choose…'), ...offered.map((text) => el('option', { value: text }, text)));
      const slot = el('span');
      return { select, slot, row: el('label', {}, el('span', { className: 'n', ariaHidden: 'true' }, String(k + 1)), el('span', { className: 'sr-only' }, `Part ${k + 1}`), select, slot) };
    });
    const v = {
      node: el('div', {}, el('p', { className: 'q' }, el('span', { className: 'kind-of' }, 'Label the diagram'), rich(q.q)), fig.svg, el('div', { className: 'label-picks' }, ...picks.map((p) => p.row))),
      needs: 'Choose a name for every number first',
      ready: () => picks.every((p) => p.select.value),
      grade: () => {
        const each = picks.map((p, k) => p.select.value === texts[k]);
        const right = each.every(Boolean);
        return { right, said: picks.map((p, k) => `${k + 1} = ${p.select.value}`).join(', '), truth: texts.map((t, k) => `${k + 1} = ${t}`).join(', '), why: right ? '' : `${each.filter(Boolean).length} of ${each.length} right: the wrong ones are marked.` };
      },
      mark: () =>
        picks.forEach((p, k) => {
          const ok = p.select.value === texts[k];
          p.slot.replaceChildren(el('span', { className: ok ? 'good' : 'pick' }, icon(ok ? 'check' : 'x'), el('span', { className: 'sr-only' }, ok ? 'correct' : 'not quite')));
        }),
      reveal: () =>
        picks.forEach((p, k) => {
          if (p.select.value !== texts[k]) p.slot.append(` ${texts[k]}`);
        }),
      reset: () =>
        picks.forEach((p) => {
          p.select.value = '';
          p.slot.replaceChildren();
        }),
      lock: () => picks.forEach((p) => (p.select.disabled = true)),
      focus: () => picks[0].select.focus(),
      extras: () => [],
      onChange: null,
    };
    for (const p of picks) p.select.addEventListener('change', () => v.onChange?.());
    return v;
  }

  const normal = (t) => String(t).toLowerCase().replace(/[\s]+/g, ' ').replace(/^[\s.,;:!?'"]+|[\s.,;:!?'"]+$/g, '');
  // A practice problem answered by a number or words (a choice uses optionView).
  function typedView(q) {
    const field = el('input', { type: 'text', className: 'answer', autocomplete: 'off', inputMode: q.kind === 'number' ? 'decimal' : 'text', id: `answer-${Math.random().toString(36).slice(2, 8)}` });
    const answer = q.kind === 'number' ? `${q.answer}${q.unit ? ` ${q.unit}` : ''}${q.tolerance ? ` (± ${q.tolerance})` : ''}` : q.accept[0];
    const v = {
      node: el('div', {}, el('p', { className: 'q' }, rich(q.q)), el('label', { className: 'field-label', htmlFor: field.id }, 'Your answer'), el('div', { className: 'answer-row' }, field, q.unit && q.kind === 'number' ? el('span', { className: 'unit' }, q.unit) : null)),
      needs: 'Type an answer first',
      ready: () => Boolean(field.value.trim()),
      grade() {
        const typed = field.value.trim();
        let right;
        if (q.kind === 'number') {
          const x = Number(typed.replace(/,/g, '').match(/-?\d*\.?\d+(?:e-?\d+)?/i)?.[0]);
          right = Number.isFinite(x) && Math.abs(x - q.answer) <= (q.tolerance ?? 0) + 1e-9 * Math.max(1, Math.abs(q.answer));
        } else right = q.accept.some((a) => normal(a) === normal(typed));
        return { right, said: typed, truth: answer, why: '' };
      },
      mark: () => {},
      reveal: () => {},
      reset: () => field.select(),
      lock: () => (field.readOnly = true),
      focus: () => field.focus(),
      extras: () => [],
      onChange: null,
    };
    field.addEventListener('input', () => v.onChange?.());
    return v;
  }

  // Runs one question in a cell. hooks: first(result) on the first check, done(state) when it is over ('right',
  // 'miss' after a second miss or the answer shown, 'shown' for a worked solution); hint and solution for practice;
  // later: say a miss comes back in Review.
  function ask(c, v, { first, done, hint = null, solution = null, practice = false, later = false, onHint = () => {} }) {
    let tries = 0;
    let hinted = false;
    let over = false;
    let last = null;
    const hintBtn = hint || v.canHint?.() ? btn('Need a hint?', 'quiet') : null;
    const solBtn = solution ? btn('Show solution', 'quiet') : null;
    const showBtn = btn('Show answer', 'quiet');
    // Any question can be skipped: it comes back in the review.
    const skipBtn = btn('Skip', 'quiet');
    const laterNote = () => (later ? el('p', { className: 'later' }, icon('redo'), " You'll get this one again at the end.") : null);
    const gate = () => c.gate(v.ready() ? '' : v.needs);
    v.onChange = () => !over && gate();
    // How sure, on the first check of a question (not practice, which has its own hints): a lucky guess comes back
    // later, and a confident mistake is named as a surprise, the kind of error feedback corrects best.
    const asksSure = !practice && settings.sure === 'on';
    let sure = null;
    // Beside the main button, one more at a time: Skip before trying; after a miss, a hint first, then the answer (or
    // the worked solution, for practice).
    const secondaries = () => {
      if (over) return c.secondary();
      if (!tries) return c.secondary(skipBtn);
      if (hintBtn && !hinted) return c.secondary(hintBtn);
      if (practice) return c.secondary(solBtn && (hinted || tries >= 2) ? solBtn : null);
      return c.secondary(showBtn);
    };
    const askAgain = () => {
      if (asksSure && tries === 0) {
        c.confident((level) => {
          sure = level;
          check();
        });
      } else c.primary('Check', check);
      gate();
      secondaries();
    };
    function finish(state) {
      over = true;
      v.lock();
      secondaries();
      done(state, last);
    }
    function check() {
      const r = v.grade();
      last = r;
      tries += 1;
      r.sure = tries === 1 ? sure : null;
      if (tries === 1) first(r);
      v.mark(r);
      if (r.right) {
        if (r.sure === 'guess') return explain(r);
        c.tell('right', 'Correct', r.why, ...v.extras(true));
        return finish('right');
      }
      if (r.sure === 'sure') {
        c.tell('wrong', 'Not quite, and you were sure', r.why || 'Plenty of people are sure of this one. Look again.', 'Being sure makes this a good one to fix now: it will stick.', laterNote());
        c.primary('Try again', () => {
          v.reset();
          c.clear();
          askAgain();
          v.focus();
        });
        return secondaries();
      }
      if (!practice && tries >= 2) {
        v.reveal();
        c.tell('wrong', 'Not quite', r.why, `The answer is: ${r.truth}.`, ...v.extras(false));
        return finish('miss');
      }
      c.tell('wrong', 'Not quite', r.why, practice && tries >= 2 ? 'The worked solution is there when you want it.' : null, tries === 1 ? laterNote() : null);
      if (practice) {
        c.primary('Check', check);
        gate();
        v.focus();
      } else {
        c.primary('Try again', () => {
          v.reset();
          c.clear();
          askAgain();
          v.focus();
        });
      }
      secondaries();
    }
    hintBtn?.addEventListener('click', () => {
      hinted = true;
      const text = hint ?? v.hint?.();
      if (text) c.tell('hint', 'Hint', text);
      secondaries();
      onHint();
    });
    solBtn?.addEventListener('click', () => {
      c.tell('hint', 'Worked solution', el('ol', {}, ...solution.map((line) => el('li', {}, rich(line)))), last ? `The answer is ${last.truth}.` : null);
      if (!tries) first({ right: false, said: null, truth: null });
      finish('shown');
    });
    skipBtn?.addEventListener('click', () => {
      c.clear();
      finish('skipped');
    });
    showBtn.addEventListener('click', () => {
      v.reveal();
      c.tell('right', 'The answer', `${last?.truth ?? ''}`, ...v.extras(false));
      finish('miss');
    });
    // Correct but not sure: a question mark, and the student says why it is right before moving on (explaining it is
    // what turns a lucky pick into knowing). Then their reason sits beside the lesson's, and the tutor can check it.
    function explain(r) {
      v.lock();
      const id = `why-${Math.random().toString(36).slice(2, 8)}`;
      const box = el('textarea', { className: 'explain', id, rows: 2, placeholder: 'It is right because…' });
      const skipWhy = btn('Skip', 'quiet');
      c.tell('unsure', 'Correct, but you weren’t sure', el('label', { htmlFor: id, className: 'field-label' }, 'Explain why it is right, in a few words:'), box);
      const off = () => (box.value.trim() ? '' : 'Write why first');
      box.addEventListener('input', () => c.gate(off()));
      c.primary('Explain', () => {
        const words = box.value.trim();
        tell({ ...focus, explained: words });
        const ask = btn('Ask the tutor to check it', 'quiet');
        ask.addEventListener('click', () => askTutor(`Is my reason right? The question: "${v.q ?? ''}". The answer: ${r.truth}. My reason: ${words}`, c.step));
        c.tell('unsure', 'Your reason', el('blockquote', { className: 'said' }, words), r.because ? el('p', {}, el('b', {}, 'Why it is right: '), rich(r.because)) : null, ...v.extras(true), later ? el('p', { className: 'later' }, icon('redo'), ' It comes back at the end, to be sure of it.') : null);
        finish('right');
        c.secondary(ask);
      }, off());
      skipWhy.addEventListener('click', () => {
        c.tell('unsure', 'Correct, but you weren’t sure', r.why, ...v.extras(true), later ? el('p', { className: 'later' }, icon('redo'), ' It comes back at the end, to be sure of it.') : null);
        finish('right');
      });
      c.secondary(skipWhy);
      box.focus();
    }
    askAgain();
  }

  // The view for a quiz question or a practice problem. again: a copy for the review, with the options in a new order.
  function viewFor(b, q, i, { again = false } = {}) {
    const name = `${b.id}-${i}${again ? '-again' : ''}`;
    const offerSeed = `${seed}:${b.id}:${i}${again ? ':again' : ''}`;
    if (q.kind === 'order') return orderView(q, name, shuffle(q.items, offerSeed));
    if (q.kind === 'label') return labelView(q, name, offerSeed);
    if (q.kind === 'number' || q.kind === 'text') return typedView(q);
    return optionView(q, name, again ? shuffle(q.options, offerSeed) : q.options.map((_, k) => k));
  }

  // Questions and practice problems, one at a time, with a dot for each.
  function questionsBlock(b, c, kind) {
    const list = kind === 'quiz' ? b.questions : b.problems;
    const results = new Map();
    if (kind === 'quiz') scores.set(b.id, results);
    const states = list.map(() => '');
    const holder = el('div');
    c.body.append(holder);
    let k = 0;
    const tally = () => `${[...results.values()].filter(Boolean).length} of ${list.length} right first time`;
    const pending = () => list.filter((_, i) => toReview(`${b.id}:${i}`)).length;
    c.outcome = () => {
      const skipped = list.length - results.size;
      const fixed = list.filter((_, i) => !outcomes.get(`${b.id}:${i}`)?.right && reviewed.get(`${b.id}:${i}`)).length;
      const waiting = pending();
      // Red if one was not quite right and is still to come back; amber for guesses and skips still to come back.
      const wrong = list.some((_, i) => toReview(`${b.id}:${i}`) && outcomes.get(`${b.id}:${i}`) && !outcomes.get(`${b.id}:${i}`).right);
      return { text: `${tally()}${skipped ? ` · ${skipped} skipped` : ''}${waiting ? ` · ${waiting} back in Review` : fixed ? ` · ${fixed} fixed in review` : ''}`, state: !waiting ? 'ok' : wrong ? 'miss' : 'unsure' };
    };
    const more = kind === 'practice' ? btn('More problems like these', 'quiet') : null;
    const note = el('p', { className: 'small-note' });
    more?.addEventListener('click', () => post([{ type: 'text', text: `Please give me more practice on ${brief.topic}: new problems, different from these (use the practice tool). My score so far: ${tally()}.` }], note));
    function show(j) {
      k = j;
      const q = list[j];
      const v = viewFor(b, q, j);
      holder.replaceChildren(v.node);
      chrome.scan(holder);
      c.clear();
      c.extra(list.length > 1 ? `${kind === 'quiz' ? 'question' : 'problem'} ${j + 1} of ${list.length}` : '');
      c.dots(states.map((s, i) => (i === j && !s ? 'n' : s)));
      c.askText = () => `About the ${kind === 'quiz' ? 'question' : 'practice problem'} "${q.q}"${v.ready() && v.grade ? `: I answered "${v.grade().said}"` : ''}. Can you help me see why? A hint first, please.`;
      ask(c, v, {
        practice: kind === 'practice',
        hint: kind === 'practice' ? q.hint ?? null : null,
        solution: kind === 'practice' ? q.solution : null,
        later: true,
        onHint: () => tell({ block: b.id, type: kind, problem: j + 1, hint: true }),
        first: (r) => {
          results.set(j, r.right);
          noteOutcome(b, j, kind, r.right, r);
          tell({ block: b.id, type: kind, [kind === 'quiz' ? 'question' : 'problem']: j + 1, kind: q.kind, q: q.q, right: r.right, answered: r.said, answer: r.truth, ...(r.sure ? { sure: r.sure } : {}), score: tally() });
        },
        done: (state) => {
          states[j] = state === 'right' && results.get(j) ? (outcomes.get(`${b.id}:${j}`)?.sure === 'guess' ? 'u' : 'r') : 'm';
          c.dots(states);
          const last = j === list.length - 1;
          // A skip shows nothing to read, so it moves straight on; the question comes back in the review.
          if (state === 'skipped') {
            skippedKeys.add(`${b.id}:${j}`);
            return last ? c.next() : show(j + 1);
          }
          c.secondary(last ? more : null);
          c.primary(last ? 'Continue' : kind === 'quiz' ? 'Next question' : 'Next problem', last ? NEXT : () => show(j + 1));
          drawLine(c.step);
        },
      });
      if (j > 0) v.focus();
    }
    c.body.append(note);
    show(0);
  }

  const ctx = () => ({ say, tell, chrome, brief, post, openLink: host?.openLink ? (url) => host.openLink({ url }).catch(() => window.open(url, '_blank', 'noopener')) : null });
  const algorithmView = (b, c) => c.body.append(...algorithmBlock(b, ctx()));
  const rigView = (b, c) => c.body.append(...rigBlock(b, ctx()).nodes);
  const footageView = (b, c) => c.body.append(...footageBlock(b, ctx()));
  const codeView = (b, c) =>
    codeBlock(b, {
      ...ctx(),
      c,
      rich,
      icon,
      ready: pythonReady,
      next: NEXT,
      // __PYTHON_BASE__: tests serve Pyodide from a local copy; a lesson never sets it.
      run: (code) => python()(code),
      record: (right, detail) => noteOutcome(b, 0, 'code', right, detail),
      askTutor: (text) => askTutor(text, c.step),
    });
  const python = () => (runPython ??= createRunner(globalThis.__PYTHON_BASE__ ? { base: globalThis.__PYTHON_BASE__ } : {}));

  const BLOCKS = {
    diagram: diagramBlock,
    steps: stepsBlock,
    cycle: cycleBlock,
    compare: compareBlock,
    flashcards: flashcardsBlock,
    quiz: (b, c) => questionsBlock(b, c, 'quiz'),
    practice: (b, c) => questionsBlock(b, c, 'practice'),
    algorithm: algorithmView,
    rig: rigView,
    footage: footageView,
    note: noteBlock,
    code: codeView,
  };

  // A source as a link, opened through the host where it can.
  function linkOut(url, text) {
    const a = el('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text);
    a.addEventListener('click', (e) => {
      if (!host?.openLink) return;
      e.preventDefault();
      host.openLink({ url }).catch(() => window.open(url, '_blank', 'noopener'));
    });
    return a;
  }
  const sourceLink = (s, text = s.title) => linkOut(s.url, text);
  const sourceOf = (id) => brief.sources.find((s) => s.id === id);
  // Sources: in the margin beside the block when wide, a short line at its foot when narrow.
  const cites = (ids) => el('p', { className: 'cites' }, ids.length > 1 ? 'Sources ' : 'Source ', ...ids.flatMap((id, k) => [k ? ', ' : '', sourceOf(id) ? sourceLink(sourceOf(id), `[${id}]`) : `[${id}]`]));

  // What a block's line is called: its title, else its kind's, else the start of its text.
  function titleOf(b) {
    if (b.title) return b.title;
    if (DEFAULT_TITLE[b.type]) return DEFAULT_TITLE[b.type];
    const text = String(b.text ?? b.alt ?? b.type).replace(/`/g, '');
    const first = text.split(/(?<=[.!?])\s|:\s/)[0].replace(/[.:;,]$/, '');
    return first.length > 48 ? `${first.slice(0, 46).trimEnd()}…` : first;
  }

  function blockStep(b, k) {
    const verb = b.type === 'code' ? CODE_VERB[b.task] : !b.title && (b.type === 'quiz' || b.type === 'practice') ? DEFAULT_TITLE[b.type] : VERB[b.type];
    const step = makeStep({ kind: 'block', id: b.id, title: titleOf(b), verb, label: String(k + 1), acts: ACTS.has(b.type) });
    step.block = b;
    step.build = () => {
      const c = step.c;
      const note = leftOutNote(k);
      if (note) c.body.append(note);
      // An h2 only for a title the lesson gave, or a kind whose default title names it; quiz and practice say what
      // they are in the eyebrow.
      const heading = b.title ?? (b.type === 'quiz' || b.type === 'practice' || b.type === 'code' ? null : DEFAULT_TITLE[b.type] || null);
      if (heading) {
        c.body.append(el('h2', { id: `${b.id}-title`, tabIndex: -1 }, rich(heading)));
      } else c.step.row.setAttribute('aria-labelledby', `${b.id}-kind`);
      if (SEEN[b.type]) c.setOutcome(SEEN[b.type]);
      c.primary('Continue');
      BLOCKS[b.type](b, c);
      if (b.sources) c.body.append(cites(b.sources));
    };
    return step;
  }

  // Where the page left part of the lesson out: the blocks just before step k (lesson.blocks.length: after the last),
  // and the questions or problems left out of step k.
  function leftOutNote(k) {
    const here = leftOut.filter((x) => x.at === k);
    const blocks = here.filter((x) => x.part === 'block');
    const items = here.filter((x) => x.part !== 'block');
    const lines = [];
    if (blocks.length === 1) lines.push(blocks[0].title ? ['“', rich(blocks[0].title), '” couldn’t be shown on this page. Ask the tutor about it.'] : ['A part of the lesson couldn’t be shown on this page. Ask the tutor about it.']);
    if (blocks.length > 1) lines.push([`${blocks.length} parts of the lesson couldn’t be shown on this page. Ask the tutor about them.`]);
    if (items.length) lines.push([`${items.length} ${items[0].part}${items.length > 1 ? 's' : ''} here couldn’t be shown on this page.`]);
    return lines.length ? el('div', { className: 'left-out' }, ...lines.map((parts) => el('p', {}, ...parts))) : null;
  }

  // The first card is the result: the goal, its photo, how long it takes and how to stay safe, with one button to the
  // first step. The list of steps folds away (the step bar shows them once started), and someone who already knows it
  // can go straight to the questions.
  const MINUTES = { note: 0.5, diagram: 0.5, steps: 2, cycle: 1, compare: 1, flashcards: 2, algorithm: 2, rig: 1, footage: 4, code: 2 };
  const TESTS = new Set(['quiz', 'practice', 'code']);
  const minutesOf = (b) => (b.type === 'quiz' ? b.questions.length * 0.5 : b.type === 'practice' ? b.problems.length : MINUTES[b.type] ?? 1);
  function introStep() {
    const step = makeStep({ kind: 'intro', id: 'goal', title: 'Goal', verb: 'Goal', mark: 'flag', acts: false });
    step.build = () => {
      const c = step.c;
      const goal = lesson.goal ?? lesson.topic; // a goal the page could not read was left out
      c.step.row.setAttribute('aria-labelledby', 'goal-title');
      c.body.append(el('p', { className: 'goal-text', id: 'goal-title', tabIndex: -1 }, rich(goal)));
      const p = photo(media.lesson);
      if (p) c.body.append(p);
      const mins = Math.max(2, Math.round(lesson.blocks.reduce((t, b) => t + minutesOf(b), 0)));
      c.body.append(el('p', { className: 'plan-h' }, `${lesson.blocks.length} steps · about ${mins} min${lesson.level ? ` · ${lesson.level}` : ''}`));
      if (brief.safety.length) c.body.append(el('section', { className: 'safety', id: 'safety', ariaLabel: 'Practise safely' }, el('h2', {}, 'Practise safely'), el('ul', {}, ...brief.safety.map((x) => el('li', {}, x.text)))));
      c.body.append(el('details', { className: 'plan-more' }, el('summary', {}, `See the ${lesson.blocks.length} steps`), el('ol', { className: 'plan', ariaLabel: 'The steps' }, ...lesson.blocks.map((b) => el('li', {}, el('span', {}, rich(titleOf(b))))))));
      c.setOutcome(goal);
      const firstTest = steps.findIndex((s) => s.block && TESTS.has(s.block.type));
      const test = firstTest > 0 ? btn('I can already: test me', 'quiet') : null;
      test?.addEventListener('click', () => go(firstTest));
      c.secondary(test);
      c.primary('Show me step 1');
    };
    return step;
  }

  // ---- The page grows ----------------------------------------------------------------------------------------------
  // advance() folds the open step to its line and opens the next. After the last block, the questions and problems
  // missed or skipped come back one per cell (retrieval after a gap is what makes them stick), then the recap.

  const blockSteps = () => steps.filter((s) => s.kind === 'block');
  const missedItems = () => {
    const items = [];
    for (const b of lesson.blocks) {
      const list = b.type === 'quiz' ? b.questions : b.type === 'practice' ? b.problems : [];
      list.forEach((q, i) => {
        const key = `${b.id}:${i}`;
        if (toReview(key)) items.push({ b, q, i, kind: b.type, o: outcomes.get(key) });
      });
    }
    return items;
  };


  function reviewStep(item, n, of) {
    const { b, q, i, kind, o } = item;
    const step = makeStep({ kind: 'review', id: `${b.id}-${i}-review`, title: `${titleOf(b)} · ${kind === 'quiz' ? 'question' : 'problem'} ${i + 1}`, verb: 'Review', mark: 'redo', acts: true });
    step.key = `${b.id}:${i}`;
    step.build = () => {
      const c = step.c;
      c.extra(`${n} of ${of}`);
      c.step.row.setAttribute('aria-labelledby', `${step.id}-kind`);
      c.body.append(el('p', { className: 'was' }, icon('redo'), ...(o?.right && o.sure === 'guess' ? ['You guessed this one right before. Now show you know it:'] : o?.said ? ['You answered ', el('code', {}, o.said), ' before. Try it again:'] : ['You skipped this. Try it now:'])));
      const v = viewFor(b, q, i, { again: true });
      c.body.append(v.node);
      c.setOutcome('not tried', 'miss');
      c.askText = () => `About the ${kind === 'quiz' ? 'question' : 'practice problem'} "${q.q}", in the review: can you help me see it? A hint first, please.`;
      ask(c, v, {
        practice: kind === 'practice',
        hint: kind === 'practice' ? q.hint ?? null : null,
        solution: kind === 'practice' ? q.solution : null,
        first: (r) => {
          reviewed.set(`${b.id}:${i}`, r.right);
          tell({ type: 'review', block: b.id, item: i + 1, kind, right: r.right });
        },
        done: (state) => {
          const right = reviewed.get(`${b.id}:${i}`);
          c.setOutcome(right ? 'right this time' : state === 'shown' ? 'solution seen' : state === 'skipped' ? 'skipped' : 'not yet', right ? 'ok' : 'miss');
          c.primary('Continue');
          if (state === 'skipped') c.next();
          const original = steps.find((s) => s.block === b);
          if (original) drawLine(original);
        },
      });
    };
    return step;
  }

  function recapStep() {
    const step = makeStep({ kind: 'recap', id: 'recap', title: 'Recap', verb: 'Recap', mark: 'flag', acts: true });
    step.build = () => {
      const c = step.c;
      const tally = el('p', { className: 'tally' });
      // The ones still to review, when the student came here before them (the step bar goes anywhere).
      const reviewGo = el('button', { type: 'button', className: 'btn review-go', hidden: true });
      reviewGo.addEventListener('click', () => {
        const next = steps.findIndex((s) => s.kind === 'review' && !reviewed.has(s.key));
        if (next >= 0) go(next);
      });
      const again = btn('Start over', 'quiet');
      again.addEventListener('click', () => open(input));
      const gap = leftOutNote(lesson.blocks.length);
      if (gap) c.body.append(gap);
      c.body.append(el('h2', { id: 'recap-title', tabIndex: -1 }, 'Done'), tally, el('div', { className: 'recap-acts' }, reviewGo, again));
      // Counted afresh each time the recap opens: steps can be done in any order, and come back to.
      step.refresh = () => {
        const met = [...outcomes.values()];
        const fixed = [...reviewed.values()].filter(Boolean).length;
        const visited = steps.filter((s) => s.kind === 'block' && s.built).length;
        const correct = met.filter((o) => o.right && o.sure !== 'guess').length;
        const unsure = met.filter((o) => o.right && o.sure === 'guess').length;
        const notQuite = met.filter((o) => !o.right).length;
        const left = steps.filter((s) => s.kind === 'review' && !reviewed.has(s.key)).length;
        reviewGo.hidden = !left;
        reviewGo.textContent = `Review the ${left} I missed`;
        tally.replaceChildren(
          ...[
            el('span', {}, el('b', {}, `${visited}/${blockSteps().length}`), 'steps'),
            met.length ? el('span', { className: 'got yes' }, icon('yes'), el('b', {}, String(correct)), 'correct') : null,
            met.length ? el('span', { className: 'got no' }, icon('no'), el('b', {}, String(notQuite)), 'not quite') : null,
            unsure ? el('span', { className: 'got maybe' }, icon('maybe'), el('b', {}, String(unsure)), 'not sure') : null,
            reviewed.size ? el('span', {}, el('b', {}, String(fixed)), 'fixed in review') : null,
            ...(() => {
              const sureOnes = met.filter((o) => o.sure === 'sure');
              return sureOnes.length ? [el('span', {}, el('b', {}, `${sureOnes.filter((o) => o.right).length}/${sureOnes.length}`), 'right when sure')] : [];
            })(),
            ...triesTally(),
          ].filter(Boolean),
        );
        c.setOutcome(results() || 'done');
      };
      const words = el('textarea', { id: 'explain-text', rows: 4 });
      c.body.append(
        el('p', { className: 'prompt' }, 'Explain it back in two or three sentences.'),
        el('label', { className: 'field-label', htmlFor: 'explain-text' }, 'Your explanation'),
        words,
        el('p', { className: 'small-note' }, 'The tutor replies in the chat.'),
      );
      const note = el('p', { className: 'small-note', ariaLive: 'polite' });
      c.body.append(
        note,
        el(
          'details',
          { className: 'srcs' },
          el('summary', {}, `Sources (${brief.sources.length})`),
          el('p', { className: 'small-note' }, 'Written by the AI from these sources. Ask if something looks wrong.'),
          el(
            'ol',
            { id: 'sources' },
            ...brief.sources.map((s) => el('li', { id: `source-${s.id}`, value: s.id }, sourceLink(s), el('span', { className: 'host' }, ` · ${s.type} · ${new URL(s.url).hostname.replace(/^www\./, '')}`), s.note ? el('br') : null, s.note ? el('span', { className: 'note' }, s.note) : null)),
          ),
        ),
      );
      const results = () => {
        const met = [...outcomes.values()];
        const fixed = [...reviewed.values()].filter(Boolean).length;
        const count = (kind) => met.filter((o) => o.kind === kind);
        return ['quiz', 'practice', 'code']
          .map((kind) => [kind, count(kind)])
          .filter(([, list]) => list.length)
          .map(([kind, list]) => `${{ quiz: 'questions', practice: 'practice problems', code: 'code exercises' }[kind]}: ${list.filter((o) => o.right).length} of ${list.length} right first time`)
          .concat(reviewed.size ? [`in the review: ${fixed} of ${reviewed.size} right`] : [])
          .join('; ');
      };
      const more = btn('More practice', 'quiet');
      more.addEventListener('click', () => post([{ type: 'text', text: `Please give me more practice on ${lesson.topic} (use the practice tool), aimed at what I got wrong. My results: ${results() || 'none yet'}.` }], note));
      c.secondary(more);
      const gate = () => c.gate(words.value.trim() ? '' : 'Write a few sentences first');
      words.addEventListener('input', gate);
      c.primary('Send to tutor', () =>
        post(
          [
            { type: 'text', text: `Here is my explanation of ${lesson.topic}, in my own words:\n\n${words.value.trim()}\n\nPlease check it against the sources: say what I got right and what is missing or wrong, then ask me one question that makes me think. Don't rewrite it for me.` },
            { type: 'text', text: `Where I am in the lesson (JSON): ${JSON.stringify(snapshot())}` },
          ],
          note,
        ),
      );
      gate();
      step.refresh();
    };
    return step;
  }

  function advance(step) {
    if (!paced || steps.indexOf(step) !== at) return;
    onward();
  }
  // On to the next step. Past the last block, a review card goes in for each question and problem missed or skipped.
  function onward() {
    if (steps[at] === blockSteps().at(-1)) addReviews();
    if (at + 1 < steps.length) go(at + 1);
  }
  function addReviews() {
    if (reviewAdded) return;
    reviewAdded = true;
    const recap = steps.find((s) => s.kind === 'recap');
    const items = missedItems();
    for (const [n, item] of items.entries()) {
      const step = reviewStep(item, n + 1, items.length);
      steps.splice(steps.indexOf(recap), 0, step);
      $('steps').insertBefore(step.row, recap.row);
    }
  }

  function addStep(step) {
    steps.push(step);
    $('steps').append(step.row);
  }

  function build(step) {
    if (step.built) return;
    step.built = true;
    try {
      step.build();
    } catch (err) {
      cannotShow(step, err);
    }
    chrome.scan(step.row);
    drawLine(step);
  }
  // A step that throws while it is drawn keeps its heading and says it couldn't be shown; Continue still moves on, and
  // the model hears what was left out and why, so the tutor can teach it in the chat.
  function cannotShow(step, err) {
    console.error(err);
    const c = step.c;
    const kept = [c.body.querySelector(':scope > .left-out'), c.body.querySelector(':scope > h2')]; // blocks left out before it; its heading
    c.body.replaceChildren(...kept.filter(Boolean), el('div', { className: 'left-out' }, el('p', {}, 'This part couldn’t be shown on this page. Ask the tutor about it.')));
    c.clear();
    c.secondary();
    c.primary('Continue');
    c.askText = () => `About "${step.title}": it couldn’t be shown on my screen. Can you walk me through it?`;
    c.setOutcome('couldn’t be shown', 'unsure');
    notShown.push(`${step.block ? `block "${step.block.id}" (${step.block.type})` : `the ${step.kind} card`}: couldn’t be shown on this page: ${err?.message ?? err}`);
    tellHost();
  }

  // Marks every step done, open or waiting; lays out the trail (the fold, the joined lines) and the head.
  function go(k, { quiet = false } = {}) {
    // Reaching the recap, however, puts the review cards in first (the recap then counts them).
    if (steps[k]?.kind === 'recap' && !reviewAdded) {
      addReviews();
      k = steps.findIndex((s) => s.kind === 'recap');
    }
    at = k;
    if (k > 0) started = true;
    const step = steps[k];
    build(step);
    step.refresh?.();
    steps.forEach((s, j) => {
      s.row.dataset.state = j < k ? 'done' : j === k ? 'now' : 'future';
      if (j < k) drawLine(s);
      else {
        s.row.classList.remove('open');
        s.line.setAttribute('aria-expanded', 'false');
      }
    });
    layout();
    // The tutor box stays with the step it was opened from only while that step is open.
    const box = $('tutor');
    if (box.closest('.step') && box.closest('.step') !== step.row) {
      box.open = false;
      box.hidden = true;
      $('nb').append(box);
    }
    window.dispatchEvent(new Event('resize')); // a rig or canvas shown just now measures itself
    if (!quiet) {
      const r = step.row.getBoundingClientRect();
      if (r.top < 0 || r.top > innerHeight - 120) step.row.scrollIntoView({ block: 'start' });
      (step.cell.querySelector('h2') ?? $(`${step.id}-kind`))?.focus({ preventScroll: true });
      say($('count').textContent + (step.title ? `, ${step.title}` : ''));
      tell({ type: 'step', step: stepName(), block: step.block?.id ?? null });
    }
  }

  function stepName() {
    const step = steps[at];
    if (!step) return null;
    const n = blockSteps().length;
    if (step.kind === 'intro') return 'goal';
    if (step.kind === 'block') return `${blockSteps().indexOf(step) + 1} of ${n}`;
    if (step.kind === 'review') {
      const reviews = steps.filter((s) => s.kind === 'review');
      return `review ${reviews.indexOf(step) + 1} of ${reviews.length}`;
    }
    return 'recap';
  }

  function layout() {
    const done = steps.filter((s) => s.row.dataset.state === 'done');
    done.forEach((s, i) => {
      s.row.classList.toggle('top', i === 0);
      s.row.classList.toggle('bot', i === done.length - 1);
      s.row.classList.toggle('folded', i < done.length - 1);
    });
    const nb = $('nb');
    nb.classList.toggle('has-fold', false); // one step shows at a time: nothing to fold
    if (!done.length) nb.classList.remove('unfolded');
    const folded = done.slice(0, -1);
    const foldedBlocks = folded.filter((s) => s.kind === 'block').length;
    // Missed so far (not the ones still ahead), and not yet redone in the review.
    const waiting = [...outcomes.entries()].filter(([key, o]) => !o.right && o.kind !== 'code' && !reviewed.has(key)).length;
    $('fold-num').textContent = foldedBlocks ? (foldedBlocks === 1 ? '1' : `1–${foldedBlocks}`) : '';
    $('fold-line').replaceChildren(
      el('span', { className: 'mk' }, icon('pile')),
      el('span', { className: 't' }, el('span', { className: 'lesson-in' }, lesson.topic), el('span', { className: 'sr-only' }, folded.length ? `, ${folded.length} earlier ${folded.length === 1 ? 'step' : 'steps'}, folded.` : ', the lesson’s title, folded.')),
      el('span', { className: 'o' }, el('span', { className: 'marks', ariaHidden: 'true' }, ...folded.map((s) => el('i', { className: s.state ?? 'ok' }, icon(s.state === 'miss' ? 'dot' : s.state === 'todo' ? 'ring' : 'check')))), waiting && reviewAdded === false ? `${waiting} back in Review` : ''),
      icon('chev', 'chev'),
    );
    // Where you are: in the head when wide, in the cell's header when narrow.
    const step = steps[at];
    const name = stepName();
    $('count').textContent = step.kind === 'block' ? `Step ${name}${waiting ? ` · ${waiting} to review` : ''}` : step.kind === 'review' ? name.replace(/^r/, 'R') : step.kind === 'intro' ? 'Goal' : 'Done';
    step.c.where(step.kind === 'block' ? name : '');
    // What comes next (wide): the next step's name, and how many more.
    const after = steps.slice(at + 1);
    const nextBlock = after[0];
    $('next').hidden = !paced || (!nextBlock && step.kind === 'recap');
    if (!$('next').hidden) {
      const rest = nextBlock ? after.length - 1 : 0;
      const title = nextBlock?.title ?? (reviewAdded ? 'Recap' : missedItems().length ? 'Review' : 'Recap');
      $('next-num').textContent = nextBlock?.kind === 'block' ? String(blockSteps().indexOf(nextBlock) + 1) : '';
      $('next-text').replaceChildren('Next: ', el('b', {}, title), rest > 0 ? ` · then ${rest} more` : '');
      if (step === blockSteps().at(-1) && !reviewAdded) $('next-text').replaceChildren('Next: ', el('b', {}, missedItems().length ? 'Review what you missed' : 'Recap'));
    }
    layoutBar();
  }

  // ---- The step bar: every step, to go anywhere -------------------------------------------------------------------
  const CHIP = { intro: 'flag', review: 'redo' };
  function layoutBar() {
    $('bar').hidden = !lesson || (paced && !started);
    if (!lesson) return;
    let current = null;
    $('chips').replaceChildren(
      ...steps.map((s, j) => {
        const state = !s.built ? 'todo' : j === at ? '' : !paced || s.row.dataset.state === 'done' ? s.state ?? 'ok' : 'todo';
        const n = s.kind === 'block' ? String(blockSteps().indexOf(s) + 1) : null;
        const chip = el('button', { type: 'button', className: `chip ${state}`, title: s.title }, n ?? (s.kind === 'recap' ? 'Done' : icon(CHIP[s.kind])));
        const said = { ok: 'done', miss: 'not quite', unsure: 'not sure', todo: 'not started' }[state];
        chip.setAttribute('aria-label', `${n ? `Step ${n}` : s.kind === 'intro' ? 'Goal' : s.kind === 'review' ? 'Review' : 'Recap'}: ${s.title}${said ? `, ${said}` : ''}`);
        if (j === at) {
          chip.setAttribute('aria-current', 'step');
          current = chip;
        }
        chip.addEventListener('click', () => jump(j));
        return el('li', {}, chip);
      }),
    );
    $('prev').disabled = at <= 0;
    $('onward').disabled = at >= steps.length - 1;
    // Keep the chip in play in view, scrolling only the bar (not the page around it).
    if (current) {
      const box = $('chips');
      const left = current.offsetLeft - box.offsetLeft;
      if (left < box.scrollLeft || left + current.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = left - box.clientWidth / 2 + current.offsetWidth / 2;
    }
  }
  // Goes to a step: opens it (step by step), or scrolls to it (the whole lesson).
  function jump(k) {
    if (k < 0 || k >= steps.length) return;
    if (paced) {
      if (k === at + 1) return onward();
      return go(k);
    }
    at = k;
    steps[k].row.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    layoutBar();
    tell({ type: 'step', step: stepName(), block: steps[k].block?.id ?? null });
  }
  $('prev').append(icon('left'));
  $('onward').append(icon('onward'));
  $('settings-btn').append(icon('sliders'));
  $('full-btn').append(icon('expand'));
  $('full-btn').addEventListener('click', toggleFull);
  $('prev').addEventListener('click', () => jump(at - 1));
  $('onward').addEventListener('click', () => jump(at + 1));
  $('settings-btn').addEventListener('click', () => {
    const open = $('settings').hidden;
    $('settings').hidden = !open;
    $('settings-btn').setAttribute('aria-expanded', String(open));
  });
  for (const r of document.querySelectorAll('input[name="view"]')) {
    r.addEventListener('change', () => {
      settings.view = r.value;
      keepSettings();
      setView(r.value === 'steps');
    });
  }
  $('style-pick').addEventListener('change', () => {
    settings.style = $('style-pick').value;
    keepSettings();
    syncTheme();
  });
  for (const r of document.querySelectorAll('input[name="look"], input[name="paper"], input[name="text"], input[name="font"], input[name="sure"]')) {
    r.addEventListener('change', () => {
      settings[r.name] = r.value;
      keepSettings();
      syncTheme();
    });
  }

  // One step at a time, or every card open at once (nothing to press to move on, nothing folded).
  function setView(stepByStep) {
    paced = stepByStep;
    $('nb').classList.toggle('whole', !paced);
    for (const r of document.querySelectorAll('input[name="view"]')) r.checked = r.value === (paced ? 'steps' : 'whole');
    if (!lesson) return;
    if (paced) return go(Math.max(0, at), { quiet: true });
    for (const s of steps) {
      build(s);
      s.refresh?.();
      s.row.dataset.state = 'now';
      s.row.classList.remove('open', 'folded', 'top', 'bot');
      s.c.where(s.kind === 'block' ? `${blockSteps().indexOf(s) + 1} of ${blockSteps().length}` : '');
    }
    $('nb').classList.remove('has-fold', 'unfolded');
    $('next').hidden = true;
    $('tutor').hidden = false;
    layoutBar();
    window.dispatchEvent(new Event('resize'));
  }

  $('fold-line').addEventListener('click', () => {
    const open = !$('nb').classList.contains('unfolded');
    $('nb').classList.toggle('unfolded', open);
    $('fold-line').setAttribute('aria-expanded', String(open));
  });

  // Enter presses the open cell's primary (Ctrl or Cmd+Enter in a text box); A to H pick an option.
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !lesson) return;
    const t = e.target;
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) {
      e.preventDefault();
      jump(at + (e.key === 'ArrowLeft' ? -1 : 1));
      return;
    }
    const cell = t.closest?.('.cell') ?? steps[at]?.cell;
    if (!cell || cell.closest('.step')?.dataset.state === 'done') return;
    if (e.key === 'Enter') {
      if (e.altKey || e.shiftKey) return;
      if (t.tagName === 'TEXTAREA' && !(e.ctrlKey || e.metaKey)) return;
      if (/^(BUTTON|A|SUMMARY|SELECT)$/.test(t.tagName)) return;
      if (t.closest?.('.tutor')) return;
      const go = cell.querySelector('[data-primary]');
      if (!go || go.offsetParent === null) return;
      e.preventDefault();
      go.click();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.type === 'radio' && e.key.length === 1)) {
      const k = LETTERS.indexOf(e.key.toUpperCase());
      if (k < 0) return;
      const radios = [...cell.querySelectorAll('.opt input[type="radio"]:not(:disabled)')];
      if (!radios[k]) return;
      e.preventDefault();
      radios[k].checked = true;
      radios[k].focus();
      radios[k].dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  // ---- Showing a lesson --------------------------------------------------------------------------------------------

  function clear() {
    for (const old of $('steps').querySelectorAll('[data-sketch]')) chrome.remove(old);
    $('nb').append($('tutor'));
    $('steps').replaceChildren();
    media = {};
    lesson = null;
    brief = null;
    leftOut = [];
    notShown = [];
    unshown = null;
    focus = null;
    scores.clear();
    outcomes.clear();
    reviewed.clear();
    skippedKeys.clear();
    diagrams.clear();
    steps = [];
    at = -1;
    reviewAdded = false;
    started = false;
    $('nb').classList.remove('has-fold', 'unfolded', 'whole');
    $('next').hidden = true;
    $('count').textContent = '';
    $('bar').hidden = $('settings').hidden = true;
    $('settings-btn').setAttribute('aria-expanded', 'false');
  }

  // What shows in place of a lesson: a short heading and what to do. What went wrong, as the checks or the error put
  // it, is folded under Details; when the page found it (not the tool, which told the model already), the model
  // hears it too.
  const SCREENS = {
    missing: ['No lesson to show', 'The lesson didn’t reach this page. Ask Claude to make the lesson again.'],
    unreadable: ['This lesson can’t be shown', 'Ask Claude to make the lesson again. If you see this again, start a new chat.'],
    failed: ['The lesson isn’t ready', 'Claude was told what went wrong and usually tries again. If it doesn’t, ask it to.'],
    cancelled: ['The lesson was stopped', 'Ask Claude to make it again when you’re ready.'],
    nohost: ['No lesson here', 'This page shows lessons in a chat. To open one on its own, use the lesson file named in Claude’s reply.'],
  };
  const showMessage = (screen, details = '', { tellModel = true } = {}) => {
    clear();
    const [heading, text] = SCREENS[screen];
    $('title').textContent = $('head-title').textContent = heading;
    $('msg').textContent = text;
    $('msg').hidden = false;
    $('msg-detail').textContent = details;
    $('msg-more').open = false;
    $('msg-more').hidden = !details;
    $('tutor').hidden = true;
    document.title = 'Lesson';
    document.documentElement.dataset.ready = 'true';
    if (tellModel && details) unshown = `The student sees "${heading}". What the page found:\n${details}`;
    tellHost();
  };

  const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  function open(given) {
    if (!isTable(given) || !isTable(given.brief) || !Array.isArray(given.brief.sources)) return showMessage('missing', 'The result did not have both a lesson and the research it was built from (brief, with its sources).');
    // Leniently, as a page older than the lesson may be: what it cannot show is left out, with a note where it was.
    const read = readLesson(given.lesson, { brief: given.brief });
    if (!read.lesson) return showMessage('unreadable', read.problems.join('\n'));
    clear();
    input = given;
    ({ lesson, leftOut, problems: notShown } = read);
    brief = given.brief;
    seed = lesson.topic;
    for (const b of lesson.blocks) if (b.type === 'diagram') diagrams.set(b.id, b);
    $('title').textContent = $('head-title').textContent = lesson.topic;
    document.title = lesson.topic;
    media = isTable(given.media) ? given.media : {};
    // Python loads while the student reads, so it is ready by the first code step.
    pythonReady = lesson.blocks.some((b) => b.type === 'code') ? python()('').then(() => true) : null;
    pythonReady?.catch(() => {});
    addStep(introStep());
    lesson.blocks.forEach((b, k) => addStep(blockStep(b, k)));
    addStep(recapStep());
    at = 0;
    setView((settings.view ?? (lesson.pace === 'page' ? 'whole' : 'steps')) === 'steps');
    $('msg').hidden = $('msg-more').hidden = true;
    document.documentElement.dataset.ready = 'true';
    tellHost();
  }

  // ---- Talking to the chat -----------------------------------------------------------------------------------------

  // Opens the tutor box inside the step's cell, ready to write in.
  function askTutor(text, step = steps[at]) {
    const box = $('tutor');
    if (step?.cell && box.parentElement !== step.cell) step.cell.append(box);
    box.hidden = false;
    box.open = true;
    $('tutor-text').value = text;
    $('tutor-text').focus();
    $('tutor-text').setSelectionRange(text.length, text.length);
  }

  function snapshot() {
    return {
      lesson: lesson.topic,
      blocks: lesson.blocks.map((b) => `${b.type} "${b.id}"`),
      now: focus,
      quizzes: Object.fromEntries([...scores].map(([id, r]) => [id, { answered: r.size, rightFirstTime: [...r.values()].filter(Boolean).length }])),
      step: !paced ? 'whole lesson on one page' : stepName(),
      missed: [...outcomes.values()].filter((o) => !o.right).map((o) => `${o.kind} in "${o.block}" #${o.i + 1}`),
      sureButWrong: [...outcomes.values()].filter((o) => !o.right && o.sure === 'sure').map((o) => `"${o.block}" #${o.i + 1}: answered ${JSON.stringify(o.said)}, right is ${JSON.stringify(o.truth)}`),
      luckyGuesses: [...outcomes.values()].filter((o) => o.right && o.sure === 'guess').map((o) => `"${o.block}" #${o.i + 1}`),
      ...triesSaid(),
      // What the page could not show, and why: the tutor can teach it in the chat.
      ...(notShown.length ? { leftOut: notShown } : {}),
    };
  }

  const takesText = (cap) => Boolean(cap) && (Object.keys(cap).length === 0 || Boolean(cap.text));

  let lastTold = null;
  function tellHost() {
    if (!takesText(host?.getHostCapabilities()?.updateModelContext)) return;
    const text = lesson ? `Where the student is in the lesson (JSON): ${JSON.stringify(snapshot())}` : `No lesson is shown.${unshown ? ` ${unshown}` : ''}`;
    if (text === lastTold) return;
    lastTold = text;
    host.updateModelContext({ content: [{ type: 'text', text }] }).catch(() => {
      if (lastTold === text) lastTold = null;
    });
  }
  function tell(now) {
    focus = now;
    tellHost();
  }

  const noteOn = (node, text) => {
    node.textContent = text;
    say(text);
  };
  // Posts to the chat, or, with no host that takes messages, shows the text to copy in by hand.
  let sending = false;
  async function post(content, note) {
    const offerCopy = (why) => {
      $('copy-text').value = content.map((c) => c.text).join('\n\n');
      $('copy').hidden = false;
      const box = $('tutor');
      if (note?.closest('.cell') && box.parentElement !== note.closest('.cell')) note.closest('.cell').append(box);
      box.hidden = false;
      box.open = true;
      noteOn(note, `${why} Copy the text in the tutor box into the chat instead.`);
      $('copy-text').focus();
      $('copy-text').select();
      $('copy-text').scrollTop = 0;
    };
    if (!takesText(host?.getHostCapabilities()?.message)) return offerCopy('This page cannot post to the chat here.');
    if (sending) return false;
    sending = true;
    noteOn(note, 'Sending…');
    try {
      const result = await host.sendMessage({ role: 'user', content });
      if (result?.isError) throw new Error('the chat turned it down');
      $('copy').hidden = true;
      noteOn(note, 'Sent to the chat. The tutor answers there.');
      return true;
    } catch (err) {
      offerCopy(`It could not be sent (${err.message}).`);
      return false;
    } finally {
      sending = false;
    }
  }

  $('send').addEventListener('click', async () => {
    if (!lesson || sending) return;
    const words = $('tutor-text').value.trim();
    if (!words) {
      noteOn($('tutor-note'), 'Write your question first.');
      $('tutor-text').focus();
      return;
    }
    $('send').setAttribute('aria-disabled', 'true');
    const sent = await post(
      [
        { type: 'text', text: words },
        { type: 'text', text: `Where I am in the lesson (JSON): ${JSON.stringify(snapshot())}` },
      ],
      $('tutor-note'),
    );
    $('send').removeAttribute('aria-disabled');
    if (sent && $('tutor-text').value.trim() === words) $('tutor-text').value = '';
  });

  // ---- Where the lesson comes from ---------------------------------------------------------------------------------

  let queue = loadFont(font);
  const later = (fn) => {
    queue = queue.then(fn).catch((err) => showMessage('unreadable', `Could not show the lesson: ${err.message}`));
  };

  if (window.__PARAMS__) {
    later(() => open(window.__PARAMS__));
  } else {
    const app = new ExtApps.App({ name: 'Lesson', version: '0.4.1' }, { availableDisplayModes: ['inline', 'fullscreen'] });
    host = app;
    // The lesson comes with the tool's result, which carries the research sources the arguments only name.
    app.addEventListener('toolinput', () => later(() => {
      if (!lesson) $('msg').textContent = 'Checking the lesson against the research…';
    }));
    app.addEventListener('toolresult', (result) => {
      if (!result?.isError && result?.structuredContent) return later(() => open(result.structuredContent));
      const why = (result?.content ?? []).map((c) => c.text ?? '').join(' ').trim();
      later(() => showMessage('failed', why, { tellModel: false }));
    });
    app.addEventListener('toolcancelled', (p) => later(() => showMessage('cancelled', p?.reason ? `Cancelled: ${p.reason}` : '', { tellModel: false })));
    app.addEventListener('hostcontextchanged', () => takeHostTheme(app.getHostContext()));
    app.onteardown = () => {
      clear();
      return {};
    };
    app.connect().then(
      () => {
        takeHostTheme(app.getHostContext());
        tellHost();
      },
      (err) => showMessage('nohost', `No MCP Apps host answered: ${err.message}`, { tellModel: false }),
    );
  }
}
