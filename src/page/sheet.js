// The cheat sheet page. For each template asked for: its formula, every symbol with its unit, what the model leaves
// out, a worked example the physics module computes from the default params, and two common mistakes. It reads on
// screen and prints on A4 or Letter. ExtApps is the inlined MCP Apps bundle (a classic script before this one).
import { makeCatalog } from '../core/catalog.js';
import { typeset } from '../core/format.js';
import { PALETTE, srgb } from './palette.js';
import { createChrome } from './chrome.js';
import { createPaper } from './paper.js';
import { loadFont } from './font.js';

const $ = (id) => document.getElementById(id);
const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function el(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Text as nodes, with "m_A" set as m with a subscript A. Nothing in it is read as HTML.
function rich(text) {
  return typeset(text)
    .split(/_([A-Za-z0-9]+)/)
    .map((part, i) => (i % 2 ? el('sub', { textContent: part }) : document.createTextNode(part)));
}

// A symbol as rich text, but a derivative such as "d²x/dt²" stacked as in the formula, so it is no wider than a
// letter or two and does not push every meaning to the right.
function symbolNodes(text) {
  const parts = text.split('/');
  if (parts.length !== 2) return rich(text);
  const math = (tag, ...children) => {
    const node = document.createElementNS('http://www.w3.org/1998/Math/MathML', tag);
    node.append(...children);
    return node;
  };
  const fraction = math('math', math('mfrac', ...parts.map((part) => math('mtext', typeset(part)))));
  fraction.setAttribute('displaystyle', 'true');
  return [fraction];
}

export function start({ entries, font }) {
  const { TEMPLATES, SPECS, sheet } = makeCatalog(entries);
  createPaper($('paper'), Object.fromEntries(Object.keys(PALETTE).map((n) => [n, srgb(n)])));
  const chrome = createChrome();
  chrome.scan(document.body);

  function card(template) {
    const s = sheet(template);
    const id = `sheet-${template}`;
    const maths = el('div', { className: 'maths' });
    maths.setAttribute('role', 'group');
    maths.setAttribute('aria-label', `Formula for ${s.title}`);
    maths.innerHTML = s.formula; // MathML from the template's own module
    const formula = el('div', { className: 'formula' }, maths);
    formula.dataset.sketch = 'box';
    const [ask, ...working] = s.example;
    const article = el(
      'article',
      { className: 'card' },
      el('h2', { id }, s.title),
      formula,
      el('h3', {}, 'Symbols'),
      el('dl', { className: 'symbols' }, ...s.symbols.flatMap(([symbol, meaning, unit]) => [el('dt', {}, ...symbolNodes(symbol)), el('dd', {}, ...rich(meaning), ' ', el('span', { className: 'unit' }, `(${unit || 'no unit'})`))])),
      el('h3', {}, 'What the model leaves out'),
      el('ul', {}, ...s.assumptions.map((a) => el('li', {}, ...rich(a)))),
      el('h3', {}, 'Worked example'),
      el('div', { className: 'example' }, el('p', { className: 'ask' }, ...rich(ask)), ...working.map((line) => el('p', {}, ...rich(line)))),
      el('h3', {}, 'Common mistakes'),
      el('ul', {}, ...s.mistakes.map((m) => el('li', {}, ...rich(m)))),
    );
    article.setAttribute('aria-labelledby', id);
    return article;
  }

  // A message takes the place of the sheet: a refused or failed call shows no cards.
  const show = (text) => {
    if (text) {
      for (const old of $('sheets').querySelectorAll('[data-sketch]')) chrome.remove(old);
      $('sheets').replaceChildren();
      document.title = 'Cheat sheet';
    }
    $('msg').textContent = text;
    $('msg').hidden = !text;
    document.documentElement.dataset.ready = 'true';
  };

  // The page holds the arguments to the server's shape (only templates: 1 to all of them, each named once), so it
  // never shows a sheet the server refused.
  function open(input) {
    const extra = isTable(input) ? Object.keys(input).find((key) => key !== 'templates') : undefined;
    if (extra !== undefined) return show(`The cheat sheet takes only templates, not "${extra}".`);
    const list = isTable(input) ? input.templates : undefined;
    if (!Array.isArray(list) || list.length === 0 || list.length > TEMPLATES.length) return show(`The cheat sheet needs a list of 1 to ${TEMPLATES.length} templates.`);
    const bad = list.findIndex((t) => !TEMPLATES.includes(t));
    if (bad >= 0) return show(typeof list[bad] === 'string' ? `There is no template "${list[bad]}".` : 'The templates are names, such as "pendulum".');
    if (new Set(list).size !== list.length) return show('List each template once.');
    for (const old of $('sheets').querySelectorAll('[data-sketch]')) chrome.remove(old);
    $('sheets').replaceChildren(...list.map(card));
    chrome.scan($('sheets'));
    document.title = `Cheat sheet: ${list.map((t) => SPECS[t].title).join(', ')}`;
    show('');
  }

  // Everything waits for the font, in the order it came, as on the scene page. A step that throws says why, and the
  // steps after it still run.
  let queue = loadFont(font);
  const later = (fn) => {
    queue = queue.then(fn).catch((err) => show(`Could not show the cheat sheet: ${err.message}`));
  };

  if (window.__PARAMS__) {
    later(() => open(window.__PARAMS__));
  } else {
    const app = new ExtApps.App({ name: 'Mechanics cheat sheet', version: '0.1.0' });
    app.addEventListener('toolinput', (input) => later(() => open(input?.arguments)));
    app.addEventListener('toolresult', (result) => {
      if (!result?.isError) return;
      const why = (result.content ?? []).map((c) => c.text ?? '').join(' ').trim();
      later(() => show(`The tool call failed${why ? `: ${why}` : '.'}`));
    });
    app.connect().catch((err) => show(`No MCP Apps host answered (${err.message}). Open the file from the cheatsheet result instead.`));
  }
}
