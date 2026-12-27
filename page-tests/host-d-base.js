// npm run test:host (this file: node --test page-tests/host-d-base.js)
//
// The base of the page's look, measured against docs/design/system.md: on every kind of step the type sizes, weights,
// corners and lines are the system's and no others, every colour is one of Claude's variables, the parts of the card
// stand where the system puts them, and text and controls stand out on every ground Claude may put behind the page. The
// three styles change what a style may and nothing else, the Text and Font settings reach every size, the buttons share
// one set of states, the marks tell results apart without their colour, the reader's own colours lose nothing, and the
// stylesheet brings no value of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { buildLesson } from '../src/page.js';
import { useHost, results, browser, resource, openHost, until, now, primary, press, at, goTo, blockOf, setWidth, steady, claude, TOKENS, CHATS, paintChat, show, everyStep, lowContrast, nextLine, loadClip, trackHands, SHOTS, snap, saveSheet, checkAs } from './harness.js';

useHost(['quicksort', 'balisong-y2k', 'python-basics']);

const STYLES = ['claude', 'paper', 'bold'];

// ---- What is drawn --------------------------------------------------------------------------------------------------
// Filled from the figures' palette (palette.js), or a drawing's own ground.
const FIGURES = '.bars .bar, .sw, .rig-stage, .rig-stage > .caption, .rig-name, .clip-stage';
// What there is to press or to fill in. Its shape shows by its edge, or by its fill where it has no edge. (A row has
// neither.)
const CONTROLS = '.btn, .seg, .opt, .key, .order-list li, .stage-card, .code-wrap.edit, .disc, .slot, select, textarea:not(.code-edit), input[type="text"], input[type="number"]';
// A colour nothing else has for each of Claude's variables.
const DYES = Object.fromEntries(Object.keys(TOKENS).map((name, i) => [name, `rgb(${i + 1}, 2, 3)`]));

// In the page: each size, weight, corner, line and colour in use on what shows there now, as [kind, value, the first
// part that has it]. Claude's variables take their dyes while this reads the page, so a colour there says which variable
// it came from; one that came from none is given as it is.
function inUse({ dyes, figures, controls }) {
  const root = document.documentElement;
  const worn = Object.keys(dyes).map((name) => [name, root.style.getPropertyValue(name)]);
  for (const [name, colour] of Object.entries(dyes)) root.style.setProperty(name, colour);
  const from = Object.fromEntries(Object.entries(dyes).map(([name, colour]) => [colour, name]));
  const probe = document.body.appendChild(document.createElement('i'));
  for (const name of ['--ds-go', '--ds-on-go', '--lit-text']) {
    probe.style.color = `var(${name})`;
    from[getComputedStyle(probe).color] = name;
  }
  probe.remove();

  const name = (e) => {
    const path = [];
    for (let n = e; n && n.id !== 'nb' && path.length < 3; n = n.parentElement) path.unshift(n.id ? `#${n.id}` : `${n.localName}${[...n.classList].map((c) => `.${c}`).join('')}`);
    return path.join(' > ');
  };
  const found = new Map();
  const add = (kind, value, e) => {
    const key = JSON.stringify([kind, value]);
    if (!found.has(key)) found.set(key, [kind, value, name(e)]);
  };
  const none = (colour) => /^rgba\(.*, 0\)$/.test(colour);
  const colour = (kind, value, e) => none(value) || add(kind, from[value] ?? value, e);
  // A button that is off has an ink and an edge of its own (the main one is grey instead), and so has the name of the part of
  // a drawing in play.
  const inkOf = (e) => (e.closest('button:is(:disabled, [aria-disabled="true"]):not(.btn-go)') ? 'off' : e.closest('.doodle .lit') ? 'lit' : 'ink');
  const plain = (e, style, props) => Object.entries(props).forEach(([prop, value]) => style[prop] === value || add('extra', `${prop} ${style[prop]}`, e));
  const page = getComputedStyle(document.body).fontFamily;
  const words = (e, style) => {
    const row = e.matches('code') && style.display === 'inline' ? 'inline' : parseFloat(style.lineHeight) || style.lineHeight;
    add('type', [parseFloat(style.fontSize), row, Number(style.fontWeight), style.fontFamily === page ? 'ui' : /monospace$/.test(style.fontFamily) ? 'code' : style.fontFamily], e);
    colour(inkOf(e), e.localName === 'text' ? style.fill : style.color, e);
    plain(e, style, { textTransform: 'none', letterSpacing: 'normal', textShadow: 'none' });
  };

  colour('fill', getComputedStyle(document.body).backgroundColor, document.body);
  for (const e of document.body.querySelectorAll('*')) {
    const shows = e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && [...e.getClientRects()].some((r) => r.width > 1 && r.height > 1);
    if (!shows || e.closest('.sr-only')) continue;
    const style = getComputedStyle(e);
    if (e.closest('svg')) {
      if (e.localName === 'svg') colour(inkOf(e), style.color, e);
      if (e.localName === 'text') words(e, style); // a drawing's label
      continue;
    }
    // Words of its own, what a box holds or asks for, and words its ::before or ::after adds.
    const box = e.matches('select, textarea, input[type="text"], input[type="number"]');
    if (box || [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.data.trim())) words(e, style);
    if (box && !e.value && e.placeholder) colour('ink', getComputedStyle(e, '::placeholder').color, e);
    for (const pseudo of ['::before', '::after']) {
      const made = getComputedStyle(e, pseudo);
      if (made.content === 'none' || made.content === 'normal') continue;
      if (/[^\s"']/.test(made.content)) words(e, made);
      colour('fill', made.backgroundColor, e);
    }
    if (e.matches('input[type="range"], progress')) continue; // the browser draws these itself, in the text's colour
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((side) => parseFloat(style[`border${side}Width`]) > 0 && !none(style[`border${side}Color`]));
    for (const side of sides) {
      add('line', parseFloat(style[`border${side}Width`]), e);
      colour(inkOf(e) === 'off' ? 'off edge' : 'edge', style[`border${side}Color`], e);
      plain(e, style, { [`border${side}Style`]: 'solid' });
    }
    if (style.outlineStyle !== 'none') {
      add('line', parseFloat(style.outlineWidth), e);
      colour('edge', style.outlineColor, e);
    }
    if (style.textDecorationThickness !== 'auto') add('line', parseFloat(style.textDecorationThickness), e);
    const filled = !none(style.backgroundColor);
    if (filled && !e.matches(figures)) colour('fill', style.backgroundColor, e);
    if (filled || sides.length || e.matches('img, video')) for (const corner of ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft']) add('corner', parseFloat(style[`border${corner}Radius`]), e);
    if (e.matches(controls)) plain(e, style, { opacity: '1' });
    if (e.matches(controls) && !e.matches('[aria-disabled="true"], :disabled')) colour('shape', sides.length ? style.borderTopColor : style.backgroundColor, e);
    plain(e, style, { boxShadow: 'none', filter: 'none', backdropFilter: 'none', backgroundImage: 'none' });
  }
  for (const [name, value] of worn) value ? root.style.setProperty(name, value) : root.style.removeProperty(name);
  return [...found.values()];
}
async function read({ tab, frame }) {
  await tab.mouse.move(0, 0); // off what a scene pressed, which is drawn as it is under the pointer
  return frame.evaluate(inUse, { dyes: DYES, figures: FIGURES, controls: CONTROLS });
}

// ---- What the system allows -----------------------------------------------------------------------------------------
// Section 2: which of Claude's variables, or of our two greens, a colour may come from.
const RESULTS = ['--color-text-success', '--color-text-danger', '--color-text-warning', '--color-text-info'];
const ROLES = {
  ink: ['--color-text-primary', '--color-text-secondary', '--color-text-inverse', '--ds-on-go', ...RESULTS],
  off: ['--color-text-disabled'],
  lit: ['--lit-text'],
  edge: ['--color-text-primary', '--color-text-secondary', '--color-text-tertiary', '--color-border-secondary', '--color-border-tertiary', '--color-ring-primary', ...RESULTS],
  'off edge': ['--color-border-tertiary'],
  fill: ['--color-background-primary', '--color-background-secondary', '--color-border-secondary', '--color-text-primary', '--color-text-secondary', '--color-text-tertiary', '--ds-go', ...RESULTS],
  shape: ['--color-text-primary', '--color-text-tertiary', '--ds-go', ...RESULTS],
};
const near = (a, b) => Math.abs(a - b) < 0.05;

// What of this the system does not allow, a line each. k is the Text setting and kf the font's own factor, which code
// leaves alone.
function offSystem(found, { style = 'claude', k = 1, kf = 1, touch = false } = {}) {
  const strong = style === 'bold' ? 700 : 600;
  const sizes = { head: [22 * k * kf, 28 * k * kf], body: [17 * k * kf, 26 * k * kf], cap: [14 * k * kf, 20 * k * kf], code: [15 * k, 24 * k], typed: [Math.max(16, 15 * k), 24 * k] };
  const is = (name, size, row) => near(size, sizes[name][0]) && (row === 'inline' || row === 'normal' || near(row, sizes[name][1]));
  const allowed = {
    type([size, row, weight, family]) {
      if (weight !== 400 && weight !== strong) return false;
      // The browser gives a list to pick from a line height of its own.
      if (family === 'ui') return is('head', size, row) ? weight === strong : (is('body', size, row) || is('cap', size, row)) && row !== 'inline';
      // Code in a line of text takes the size of small text and of headings, and leaves the line's height alone.
      return family === 'code' && (is('code', size, row) || (touch && is('typed', size, row)) || is('cap', size, row) || (row === 'inline' && is('head', size, row)));
    },
    corner: (px) => [0, 4, 8, 12, 999].includes(px),
    line: (px) => px === (style === 'bold' ? 2 : 1) || px === 3,
    extra: () => false,
  };
  return found.filter(([kind, value]) => !(allowed[kind] ? allowed[kind](value) : ROLES[kind].includes(value))).map(([kind, value, part]) => `${kind} ${[value].flat().join('/')}: ${part}`);
}

// ---- Where the parts of the card stand --------------------------------------------------------------------------------
// In the page: the distances the system gives in the open card, in pixels, and what each is. In a frame that scrolls, they
// are measured at the page's end, where the foot is in its own place at the card's end.
function placed() {
  const card = document.querySelector('.step[data-state="now"] .cell');
  const box = (e) => (e?.checkVisibility({ visibilityProperty: true }) ? e.getBoundingClientRect() : null);
  if (!box(card)) return null; // Contents and Settings open in its place
  const was = scrollY;
  scrollTo(0, document.documentElement.scrollHeight);
  const c = box(card);
  const px = (v) => Math.round(v * 10) / 10;
  const [title, room, body] = ['.card-title', '.room', '.body'].map((part) => card.querySelector(`:scope > ${part}, :scope > .cell-h > ${part}`));
  const acts = card.querySelector('.acts');
  const row = acts.closest('.step-list > li'); // on a phone in the chat they go with a how-to's step in play
  const [main, second] = [acts.querySelector('.btn-go[data-primary]'), acts.querySelector('.sec .btn')].map(box);
  const above = Math.max(...[...card.querySelectorAll(':scope > :not(.acts), :scope > :not(.acts) *')].map(box).filter((r) => r?.height > 1).map((r) => r.bottom));
  // Between them is the line that says the step needs more room, where it does.
  const under = [title, room, body].map(box).filter((r) => r?.height > 1);
  const parts = {
    'the heading from the corner': [px(box(title).left - c.left), px(box(title).top - c.top)],
    [card.matches('.opening') ? 'under the goal' : 'under the heading']: under.slice(1).map((r, i) => px(r.top - under[i].bottom)),
    ...(row
      ? { 'the buttons under the words of their step': [px(box(acts).left - box(row.querySelector('.btn-row > span:last-child')).left), px(box(acts).top - Math.max(...[...row.children].filter((e) => e !== acts).map(box).filter(Boolean).map((r) => r.bottom)))] }
      : { 'the rule over the foot from the card’s sides': [px(box(acts).left - c.left), px(c.right - box(acts).right)], 'over that rule': px(box(acts).top - above) }),
    ...(second && !row ? { 'the second action from the side': px(second.left - c.left) } : {}),
    ...(main ? (row ? { 'the main button from the side': px(c.right - main.right) } : { 'the main button from the corner': [px(c.right - main.right), px(c.bottom - main.bottom)] }) : {}),
  };
  scrollTo(0, was);
  return parts;
}
// Section 4: the card's edge and its padding, 24px or 16 under 600px; 12px under the heading, 16 under the opening page's
// goal; a rule that reaches 12px into the padding, 16px under what is over it.
function misplaced(parts, { width, style = 'claude' }) {
  const line = style === 'bold' ? 2 : 1;
  const edge = line + (width < 600 ? 16 : 24);
  const system = {
    'the heading from the corner': [edge, edge],
    'under the heading': [12, 12],
    'under the goal': [16, 12],
    'the rule over the foot from the card’s sides': [edge - 12, edge - 12],
    'over that rule': 16,
    'the buttons under the words of their step': [0, 12],
    'the main button from the side': edge,
    'the second action from the side': edge,
    'the main button from the corner': [edge, edge],
  };
  return Object.entries(parts ?? {}).filter(([what, px]) => [px].flat().some((v, i) => Math.abs(v - [system[what]].flat()[i]) > 0.5)).map(([what, px]) => `${what}: ${[px].flat().join(', ')}px, not ${[system[what]].flat().join(', ')}`);
}

// In the page: what there is to press that is smaller than this, across or down. Left out: a link in a line of text, and
// the numbers beside code, which are packed as the lines are (d-work gives them their own part).
function small(least) {
  const parts = 'button:not(.ln), summary, select, textarea, input[type="text"], input[type="number"], .seg, .opt, .order-list li';
  return [...document.querySelectorAll(parts)]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('[inert]'))
    .map((e) => [e, e.getBoundingClientRect()])
    .filter(([, r]) => r.width > 0 && (r.width < least - 0.5 || r.height < least - 0.5))
    .map(([e, r]) => `${e.id || e.className || e.localName} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
}

// In the page: the words broken over two lines in the label of a button or a segment, and in the list of steps. Other
// rows are left out: they hold the lesson's own words, and a name in code can be wider than the card.
function broken() {
  const cut = [];
  for (const e of document.querySelectorAll('button:not(.btn-row), .seg, summary')) {
    if (!e.checkVisibility({ visibilityProperty: true })) continue;
    const texts = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode;
      for (const { 0: word, index } of text.data.matchAll(/[^\s-]+-?/g)) {
        const range = document.createRange();
        range.setStart(text, index);
        range.setEnd(text, index + word.length);
        if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) cut.push(`"${word}" is broken in "${e.textContent.trim()}"`);
      }
    }
  }
  return cut;
}

// In the page: the words a box cuts off with nothing to say so. Where they end in "…", or scroll, the rest can be had.
function cutOff() {
  const cut = [];
  const texts = document.createTreeWalker(document.getElementById('nb'), NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    if (!text.data.trim() || !text.parentElement.checkVisibility({ visibilityProperty: true }) || text.parentElement.closest('.sr-only, svg')) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    const words = range.getBoundingClientRect();
    let [across, down] = [true, true];
    for (let e = text.parentElement; e.id !== 'nb'; e = e.parentElement) {
      const { overflowX, overflowY, textOverflow } = getComputedStyle(e);
      const box = e.getBoundingClientRect();
      if (/auto|scroll/.test(overflowX) || textOverflow === 'ellipsis') across = false;
      if (/auto|scroll/.test(overflowY)) down = false;
      if ((across && overflowX !== 'visible' && words.right > box.right + 1) || (down && overflowY !== 'visible' && words.bottom > box.bottom + 1)) cut.push(`"${text.data.trim()}" is cut off by ${e.className || e.id || e.localName}`);
    }
  }
  return cut;
}

// In the page: the signs, letters and numbers that are not in the middle of their disc or ring, or do not fit in it.
function offCentre() {
  const middle = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  return [...document.querySelectorAll('.disc, .answers .key')].flatMap((e) => {
    if (!e.checkVisibility({ visibilityProperty: true })) return [];
    const inside = document.createRange();
    inside.selectNodeContents(e);
    const [[x, y], [cx, cy]] = [inside, e].map((part) => middle(part.getBoundingClientRect()));
    const what = `"${e.textContent.trim()}" in ${e.className || e.localName}`;
    const wide = inside.getBoundingClientRect().width;
    return [
      ...(Math.abs(x - cx) > 1 || Math.abs(y - cy) > 1 ? [`${what} is ${(x - cx).toFixed(1)}, ${(y - cy).toFixed(1)}px off its middle`] : []),
      ...(wide > e.clientWidth ? [`${what} is ${wide.toFixed(1)}px wide, in ${e.clientWidth}px`] : []),
    ];
  });
}

// In the page: the lists whose words do not start on one edge after their numbers, and the numbers that reach into what is
// beside them: the words, or a mark. (The opening page's list may be in two columns: there it is one edge in each.)
function ragged() {
  const shows = (e) => e?.checkVisibility({ visibilityProperty: true });
  return [...document.querySelectorAll('.plan, .map-list, .chips, .step-list, .went-wrong')].flatMap((list) => {
    const words = [...list.querySelectorAll('.btn-row > span:not(.n, .disc), .step-extra, .t')].filter(shows);
    const column = (e) => (list.matches('.plan') ? e.closest('li') : list).getBoundingClientRect().left;
    const starts = [...new Set(words.map((e) => Math.round(e.getBoundingClientRect().left - column(e))))];
    const wide = [...list.querySelectorAll('.n')].filter(shows).filter((n) => {
      const [number, row] = [document.createRange(), n.parentElement];
      number.selectNodeContents(n);
      const beside = [...row.querySelectorAll('.t, .disc')].filter(shows).map((e) => e.getBoundingClientRect().left);
      return number.getBoundingClientRect().left < row.getBoundingClientRect().left || number.getBoundingClientRect().right > Math.min(...beside, row.getBoundingClientRect().right) + 0.5;
    });
    return [...(starts.length > 1 ? [`the lines of ${list.className} start at ${starts.join(', ')}px`] : []), ...wide.map((n) => `the number ${n.textContent} of ${list.className} has no room`)];
  });
}

// ---- Every kind of step ------------------------------------------------------------------------------------------------
// All of these, for what shows now: what breaks the system, a line each, and the sizes, colours and distances it was
// read from.
async function measured(host, { theme, width, style = 'claude' }) {
  const { frame } = host;
  const touch = width < 600;
  const found = await read(host);
  const parts = await frame.evaluate(placed);
  const { low } = await lowContrast(frame, '#nb', CHATS[theme]);
  const off = [...offSystem(found, { style, touch }), ...misplaced(parts, { width, style }), ...low, ...(await frame.evaluate(small, touch ? 44 : 36))];
  for (const look of [broken, cutOff, offCentre, ragged]) off.push(...(await frame.evaluate(look)));
  return { off, found, parts };
}

// The four widths the page is seen at: a phone; Claude's side panel as it opens, and full screen, which wear the three
// styles in turn; and a chat. columns: the scenes on the sheet that SHOTS saves of each.
const PLACES = [
  { name: 'phone', width: 390, columns: [['the opening card', 'a wrong answer'], ['a note, with the Next line', 'practice, after a miss'], ['a hint', 'a flashcard, turned'], ['a question in the run'], ['how-to steps with the 3D model']] },
  { name: 'panel', width: 620, full: true, columns: [['a wrong answer', 'the recap', 'code, with a line opened']] },
  { name: 'chat', width: 717, columns: [['the opening card', 'a note, with the Next line', 'a hint'], ['a right answer', 'the end of the run', 'a comparison table'], ['code, with a line opened', 'a label question, checked', 'the recap']] },
  { name: 'full', width: 1280, full: true, columns: [['the algorithm run', 'how-to steps with the 3D model']] },
];
// A setting, picked: its row's name in the page, and the value.
const pick = async (frame, name, value) => {
  await frame.locator(`input[name="${name}"][value="${value}"]`).evaluate((input) => input.click());
  await steady(frame);
};
const wear = (frame, style) => pick(frame, 'style', style);
// Where each part that shows has its place.
const places = (frame) => frame.evaluate(() => [...document.querySelectorAll('#nb *')].flatMap((e) => [...e.getClientRects()].map((r) => [r.left, r.top, r.width, r.height].map(Math.round).join(' '))).join('; '));

for (const { name: place, width, full = false, columns } of PLACES) {
  for (const theme of ['dark', 'light']) {
    test(`every kind of step in Claude's ${theme} look at ${width}px: the system's sizes, weights, corners, lines and colours alone, each part of the card in its place, and text and controls that stand out`, { timeout: 300000 }, async (t) => {
      const off = new Map(); // what is off, with the first scene it is seen in
      const shots = [];
      const scenes = [];
      const noMain = [];
      const types = new Set();
      const phone = width < 600;
      await everyStep({ theme, width, full }, async (scene, host) => {
        const { tab, frame } = host;
        scenes.push(scene);
        const claudes = await places(frame);
        for (const style of full ? STYLES : ['claude']) {
          if (style !== 'claude') await wear(frame, style);
          const where = `${scene}${full ? `, ${style}` : ''}`;
          const { off: lines, found, parts } = await measured(host, { theme, width, style });
          for (const [kind, value] of found) if (kind === 'type') types.add(`${Math.round(value[0])}`);
          if (parts && !Object.keys(parts).some((part) => part.startsWith('the main button')) && style === 'claude') noMain.push(scene);
          for (const line of lines) if (!off.has(line)) off.set(line, `${where}: ${line}`);
          if (style === 'paper' && (await places(frame)) !== claudes) off.set(`${scene} in paper`, `${scene}: Paper is laid out as Claude's look is`);
          if (SHOTS && columns.flat().includes(scene)) shots.push({ name: where, png: await snap(tab, frame) });
        }
        if (full) await wear(frame, 'claude');
      });
      for (const line of off.values()) t.diagnostic(line);
      assert.deepEqual([...off.values()], []);
      assert.ok(scenes.length >= 30, 'every scene was looked at');
      assert.deepEqual([...types].sort(), phone ? ['14', '15', '16', '17', '22'] : ['14', '15', '17', '22'], 'every size is in use');
      assert.deepEqual(noMain, [], 'the main button is there on every kind of step');
      if (SHOTS) {
        const shot = (name) => shots.find((s) => s.name === name);
        await saveSheet(`d-base-${place}-${theme}`, full ? STYLES.map((style) => columns.flat().map((scene) => shot(`${scene}, ${style}`))) : columns.map((column) => column.map(shot)), width);
      }
    });
  }
}

test('the Text and Font settings reach every size on every kind of step, and leave its spaces alone', { timeout: 300000 }, async () => {
  // A phone with the text at its largest, and the most a label has to take: Claude's side panel at its narrowest, on
  // touch, in the widest font.
  for (const { choose, k, kf, font, examples, width } of [
    { choose: ['Large', 'Wide'], k: 1.12, kf: 1, font: /^Verdana/, examples: ['python-basics'], width: 717 },
    { choose: ['Larger', 'Book'], k: 1.25, kf: 1.08, font: /^Charter/, width: 717 },
    { choose: ['Larger', 'Plain'], k: 1.25, kf: 1, font: /^(?!Verdana|Charter)/, examples: ['quicksort'], width: 390 },
    { choose: ['Larger', 'Wide'], k: 1.25, kf: 1, font: /^Verdana/, width: 320 },
  ]) {
    const off = new Map();
    await everyStep({ theme: 'dark', choose, examples, width }, async (scene, host) => {
      const { frame } = host;
      assert.match(await frame.evaluate(() => getComputedStyle(document.body).fontFamily), font);
      const found = offSystem(await read(host), { k, kf, touch: width < 600 });
      for (const line of [...found, ...misplaced(await frame.evaluate(placed), { width }), ...(await frame.evaluate(broken)), ...(await frame.evaluate(cutOff)), ...(await frame.evaluate(offCentre)), ...(await frame.evaluate(ragged))]) if (!off.has(line)) off.set(line, `${choose}, ${width}px, ${scene}: ${line}`);
    });
    assert.deepEqual([...off.values()], []);
  }
});

// ---- The colours, and the styles --------------------------------------------------------------------------------------
const CAPS = { updateModelContext: { text: {} }, message: { text: {} } };
const CHAT = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };
// A lesson in Claude's chat, or in full screen: { tab, frame, seen … }. Closed after use.
async function lessonIn({ theme = 'dark', width = 717, full = false, example = 'quicksort', lesson, touch = false }, use) {
  const host = await openHost(CAPS, { ...CHAT, ...claude(theme), ...(touch ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) }, { width, touch });
  host.tab.setDefaultTimeout(10000);
  try {
    await paintChat(host.tab, theme);
    await host.tab.route(/cdn\.jsdelivr\.net/, () => {}); // Python is left loading
    await show(host, { example, lesson });
    if (full) await expand(host, width);
    await use(host);
    assert.deepEqual(host.seen.errors, []);
  } finally {
    await host.tab.close();
  }
}
async function expand({ tab, frame }, width) {
  await tab.setViewportSize({ width, height: 900 });
  await frame.locator('#full-btn').click();
  await until(() => frame.evaluate(() => document.documentElement.dataset.display), (d) => d === 'fullscreen', 'full screen');
}
// These colours as the page draws them, [red, green, blue, alpha] each from 0 to 1, by name.
const inks = (frame, colours) =>
  frame.evaluate((colours) => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const probe = document.body.appendChild(document.createElement('i'));
    const drawn = Object.fromEntries(Object.entries(colours).map(([name, css]) => {
      probe.style.color = css;
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = getComputedStyle(probe).color;
      pen.fillRect(0, 0, 1, 1);
      return [name, [...pen.getImageData(0, 0, 1, 1).data].map((v) => v / 255)];
    }));
    probe.remove();
    return drawn;
  }, colours);
const over = ([r, g, b, a], [R, G, B]) => [[r, R], [g, G], [b, B]].map(([top, under]) => top * a + under * (1 - a));
const luminance = (rgb) => rgb.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('each colour keeps its floor on every ground the page can stand on, in the three styles, light and dark', { timeout: 120000 }, async () => {
  const role = (names) => Object.fromEntries(names.map((name) => [name, `var(--ds-${name})`]));
  const TEXTS = ['text', 'text-2', 'right', 'wrong', 'unsure', 'help'];
  const SHAPES = ['control', 'go', 'ring'];
  for (const theme of ['dark', 'light']) {
    await lessonIn({ theme, width: 1280, full: true }, async ({ frame }) => {
      for (const style of STYLES) {
        await wear(frame, style);
        const ink = await inks(frame, { ...role([...TEXTS, ...SHAPES, 'off', 'fill', 'surface', 'hair', 'on-mark', 'on-go']), 'go, pressed': 'color-mix(in srgb, var(--ds-go) 90%, var(--ds-text))', ...Object.fromEntries(CHATS[theme].map((c) => [`the chat's ${c}`, c])) });
        const low = [];
        const needs = (least, what, colour, ground) => contrast(over(colour, ground), ground) >= least || low.push(`${what} ${contrast(over(colour, ground), ground).toFixed(2)}`);
        // The chat's own grounds, and the page's two.
        for (const name of [...CHATS[theme].map((c) => `the chat's ${c}`), 'fill', 'surface']) {
          for (const text of TEXTS) needs(4.5, `${text} on ${name}`, ink[text], ink[name]);
          for (const shape of SHAPES) needs(3, `${shape} on ${name}`, ink[shape], ink[name]);
          // The words of a button that is off can be read still, and stand well back from those of one that works.
          needs(3, `off on ${name}`, ink.off, ink[name]);
          const [works, off] = ['text-2', 'off'].map((words) => contrast(over(ink[words], ink[name]), ink[name]));
          if (works < 1.5 * off) low.push(`off on ${name}: ${off.toFixed(2)}, beside ${works.toFixed(2)}`);
        }
        // A line of Paper's squares, which only the text outside the card can cross: the lesson's title, the Next line.
        for (const text of ['text', 'text-2']) needs(4.5, `${text} on the squares`, ink[text], over(ink.hair, ink.fill));
        // On the marks, a chosen ring and a chosen segment; on the main button.
        for (const fill of ['text', 'right', 'wrong', 'unsure', 'help', 'control']) needs(4.5, `on-mark on ${fill}`, ink['on-mark'], ink[fill]);
        for (const fill of ['go', 'go, pressed']) needs(4.5, `on-go on ${fill}`, ink['on-go'], ink[fill]);
        assert.deepEqual(low, [], `${style}, ${theme}`);
      }
    });
  }
});

test('the styles are a row of three beside the chat and in full screen, where a lesson starts in Claude’s look; the chat always has it, and so does a style that is gone', { timeout: 120000 }, async () => {
  // What a style paints: the page behind the card, the card and its edge, and how strong strong type is.
  const painted = (frame) =>
    frame.evaluate(() => {
      const [page, card, words] = [document.body, document.querySelector('.step[data-state="now"] .cell'), document.querySelector('.step[data-state="now"] h2')].map((e) => getComputedStyle(e));
      const squares = page.backgroundImage.includes('linear-gradient') ? page.backgroundSize : '';
      return { style: document.documentElement.dataset.style, page: `${page.backgroundColor} ${squares}`.trim(), card: card.backgroundColor, edge: `${card.borderTopWidth} ${card.borderTopColor}`, strong: words.fontWeight };
    });
  const NONE = 'rgba(0, 0, 0, 0)';
  const CLAUDE = { style: 'claude', page: NONE, card: NONE, edge: '1px rgba(222, 220, 209, 0.3)', strong: '600' };
  const PAPER = { style: 'paper', page: 'rgb(38, 38, 36) 24px 24px, 24px 24px, auto', card: 'rgb(48, 48, 46)', edge: CLAUDE.edge, strong: '600' };
  const BOLD = { style: 'bold', page: NONE, card: 'rgb(48, 48, 46)', edge: '2px rgb(250, 249, 245)', strong: '700' };
  await lessonIn({ width: 1280 }, async (host) => {
    const { frame, setContext } = host;
    await press(frame);
    await frame.locator('#settings-btn').click();
    const row = frame.getByRole('group', { name: 'Style' });
    assert.deepEqual([await painted(frame), await row.isVisible()], [CLAUDE, false], 'in the chat');
    await expand(host, 1280);
    assert.deepEqual(await painted(frame), CLAUDE, 'in full screen, to start with');
    assert.deepEqual(await row.getByRole('radio').evaluateAll((all) => all.map((r) => [r.closest('label').textContent, r.checked])), [['Claude', true], ['Paper', false], ['Bold', false]]);
    assert.equal(await row.locator('.small-note').textContent(), "In the chat, lessons keep Claude's look.");
    for (const [name, look] of [['Paper', PAPER], ['Bold', BOLD]]) {
      await row.getByRole('radio', { name }).check();
      assert.deepEqual(await painted(frame), look, name);
    }
    // The other settings work in it: the mode takes the style's colours with it, and the text its sizes.
    await frame.getByRole('radio', { name: 'Light' }).check();
    assert.deepEqual(await painted(frame), { ...BOLD, page: 'rgb(255, 255, 255)', card: 'rgb(255, 255, 255)', edge: '2px rgb(20, 20, 19)' }, 'Bold, light, in a dark chat');
    await frame.getByRole('radio', { name: 'Match the chat' }).check();
    setContext({ displayMode: 'inline' });
    await until(() => painted(frame), (now) => now.style === 'claude', 'the chat');
    assert.deepEqual([await painted(frame), await row.isVisible()], [CLAUDE, false], 'back in the chat');
  });

  // On its own page, which can keep the settings.
  const { brief, lesson } = results.quicksort.result.structuredContent;
  const page = await buildLesson({ brief, lesson });
  for (const [saved, style] of [['playful', 'claude'], ['bold', 'bold']]) {
    const tab = await browser.newPage();
    try {
      await tab.route('https://alone.test/', (route) => route.fulfill({ contentType: 'text/html', body: page }));
      await tab.addInitScript((style) => localStorage.setItem('learn-settings', JSON.stringify({ style, text: 'large' })), saved);
      await tab.goto('https://alone.test/');
      await tab.locator('#cell-goal').waitFor();
      assert.deepEqual(await tab.evaluate(() => ({ ...document.documentElement.dataset })).then(({ style, text }) => ({ style, text })), { style, text: 'large' }, `${saved} was saved`);
      assert.equal(await tab.locator('input[name="style"]:checked').inputValue(), style);
    } finally {
      await tab.close();
    }
  }
});

// ---- The buttons --------------------------------------------------------------------------------------------------------
// A control or a mark as it is drawn now, its colours by the system's names for them: its ground, its words, its left edge,
// the ring round it, and its box.
const drawn = (part) =>
  part.evaluate((e) => {
    const names = {};
    const probe = document.body.appendChild(document.createElement('i'));
    const learn = (name, css) => {
      probe.style.color = css;
      names[getComputedStyle(probe).color] = name;
    };
    for (const name of ['text', 'text-2', 'control', 'off', 'hair', 'fill', 'ring', 'go', 'on-go', 'right', 'wrong', 'unsure', 'on-mark']) learn(name, `var(--ds-${name})`);
    learn('go, mixed', 'color-mix(in srgb, var(--ds-go) 90%, var(--ds-text))');
    learn('none', 'transparent');
    probe.remove();
    const style = getComputedStyle(e);
    const { left, top, width, height } = e.getBoundingClientRect();
    const name = (colour) => names[colour] ?? colour;
    const line = (side) => (style[`${side}Style`] === 'none' ? 'none' : `${style[`${side}Width`]} ${name(style[`${side}Color`])}`);
    return { ground: name(style.backgroundColor), words: name(style.color), edge: line('borderLeft'), ring: line('outline') + (style.outlineStyle === 'none' ? '' : `, ${style.outlineOffset}`), opacity: style.opacity, box: [left, top, width, height] };
  });
// Section 4: each kind at rest.
const KINDS = {
  main: { ground: 'go', words: 'on-go', edge: '1px none' },
  secondary: { ground: 'none', words: 'text', edge: '1px control' },
  compact: { ground: 'none', words: 'text-2', edge: '1px control' },
  tool: { ground: 'none', words: 'text-2', edge: 'none' },
  row: { ground: 'none', words: 'text', edge: 'none' },
  segment: { ground: 'none', words: 'text-2', edge: '1px control' },
};
const LIT = { ground: 'fill', words: 'text' }; // under the pointer, pressed, and while what it opened is open

test('the buttons are of five kinds with one set of states, and no state moves or resizes one', { timeout: 60000 }, async () => {
  await lessonIn({}, async ({ tab, frame }) => {
    await steady(frame);
    // Its look at rest, under the pointer, with the keyboard on it (or on its input, for a segment), and pressed there.
    const states = async (kind, control, input = control) => {
      const seen = {};
      await tab.mouse.move(0, 0);
      seen.rest = await drawn(control);
      await control.hover();
      seen.hover = await drawn(control);
      await tab.mouse.move(0, 0);
      await input.press('F8'); // a key the page has no use for: the keyboard is in use
      seen.focus = await drawn(control);
      await control.hover();
      await tab.mouse.down();
      seen.pressed = await drawn(control);
      await tab.mouse.move(0, 0); // let go off the button, which presses nothing
      await tab.mouse.up();
      const rest = { ...KINDS[kind], ring: 'none', opacity: '1', box: seen.rest.box };
      const lit = { ...rest, ...(kind === 'main' ? { ground: 'go, mixed' } : LIT) };
      const ring = `3px ring, ${kind === 'row' ? -3 : 2}px`;
      assert.deepEqual(seen, { rest, hover: lit, focus: { ...rest, ring }, pressed: { ...lit, ring } }, kind);
    };
    // Switched off, either way the page does it: its words or its icon in the ink that only an off button has, and its
    // edge a hairline, whatever is over it.
    const off = async (kind, control) => {
      await tab.mouse.move(0, 0);
      const { box } = await drawn(control);
      const look = { ground: 'none', words: 'off', edge: KINDS[kind].edge.replace('control', 'hair'), ring: 'none', opacity: '1', box };
      for (const way of ['disabled', 'aria-disabled']) {
        await control.evaluate((e, way) => e.setAttribute(way, 'true'), way);
        for (const point of [() => tab.mouse.move(0, 0), () => control.hover({ force: true })]) {
          await point();
          assert.deepEqual(await drawn(control), look, `${kind}, ${way}`);
        }
        await control.evaluate((e, way) => e.removeAttribute(way), way);
      }
    };
    const open = async (opener) => {
      await opener.click();
      await tab.mouse.move(0, 0);
      const { ground, words } = await drawn(opener);
      assert.deepEqual([await opener.getAttribute('aria-expanded'), { ground, words }], ['true', LIT], 'a toggle keeps the fill while what it opened is open');
    };
    const card = now(frame);
    await states('main', primary(frame));
    for (const [kind, control] of [['secondary', card.getByRole('button', { name: 'Test me first' })], ['tool', frame.locator('#full-btn')], ['compact', frame.locator('#ask-btn')]]) {
      await off(kind, control);
      await states(kind, control);
    }
    await open(frame.locator('#ask-btn'));
    await off('row', card.locator('.ask-list .btn-row').nth(1));
    await states('row', card.locator('.ask-list .btn-row').nth(1));
    await press(frame);
    await open(frame.locator('#settings-btn'));
    const segment = (value) => frame.locator(`.seg:has(input[value="${value}"])`);
    await states('segment', segment('large'), segment('large').locator('input'));
    for (const point of [() => tab.mouse.move(0, 0), () => segment('normal').hover()]) {
      await point();
      const { ground, words, edge } = await drawn(segment('normal'));
      assert.deepEqual({ ground, words, edge }, { ground: 'text', words: 'on-mark', edge: '1px text' }, 'the chosen segment, whatever is over it');
    }
    // As the student meets it: before the run's first move there is nothing to go back to, and Try one yourself under it works.
    await goTo(frame, 'run');
    const looks = async (name) => {
      const { ground, words, edge } = await drawn(card.getByRole('button', { name, exact: true }));
      return { ground, words, edge };
    };
    assert.deepEqual([await looks('Back'), await looks('Try one yourself')], [{ ground: 'none', words: 'off', edge: '1px hair' }, KINDS.compact]);
  });
});

test('a main button that waits for the student says for what beside it, and a press goes there; one at work keeps its words and its place', { timeout: 60000 }, async () => {
  const signs = (main) => main.evaluate((e) => [...e.querySelectorAll('svg')].filter((s) => s.checkVisibility()).map((s) => (s.closest('.kbd') ? '↵' : s.getAttribute('class'))));
  // The main button is off: grey under the pointer or not, no ↵, with what is missing right beside it, and a press goes
  // there and does nothing else.
  const waits = async ({ tab, frame }, words, missing) => {
    await steady(frame);
    const [card, main] = [now(frame), primary(frame)];
    assert.equal(await main.getAttribute('aria-disabled'), 'true');
    for (const point of [() => tab.mouse.move(0, 0), () => main.hover()]) {
      await point();
      const { ground, words: ink, edge, opacity } = await drawn(main);
      assert.deepEqual({ ground, ink, edge, opacity }, { ground: 'fill', ink: 'text-2', edge: '1px hair', opacity: '1' }, words);
    }
    const why = card.locator('.why-off');
    assert.deepEqual([await signs(main), await why.textContent()], [[], words]);
    const [left, right] = [await why.boundingBox(), await main.boundingBox()];
    assert.ok(Math.abs(right.x - left.x - left.width - 8) < 1 && Math.abs(left.y + left.height / 2 - right.y - right.height / 2) < 1, `${words}: right beside it`);
    const before = await card.locator('.band').textContent();
    await main.click({ force: true });
    assert.ok(await missing.evaluate((e) => e === document.activeElement), `${words}: a press goes there`);
    assert.equal(await card.locator('.band').textContent(), before, 'and marks nothing');
  };
  const corner = async (main) => {
    const { box: [left, , width, height] } = await drawn(main);
    return [left + width, height];
  };
  await lessonIn({}, async (host) => {
    const { frame } = host;
    const [card, main] = [now(frame), primary(frame)];
    await press(frame);
    assert.deepEqual(await signs(main), ['↵']);
    const ready = await corner(main);
    await goTo(frame, 'check');
    await waits(host, 'Make a prediction first', card.locator('.opt input').first());
    assert.deepEqual(await corner(main), ready, 'at the same right edge, as tall');
    await goTo(frame, 'practice');
    await waits(host, 'Type an answer first', card.locator('.answer'));
  });
  await lessonIn({ example: 'balisong-y2k' }, async (host) => {
    const { frame } = host;
    const card = now(frame);
    await press(frame);
    await goTo(frame, 'check');
    await card.locator('.opt').nth(blockOf('balisong-y2k', 'quiz').questions[0].answer).click();
    await checkAs(frame, 'Not sure');
    await waits(host, 'Write why first', card.locator('.explain'));
    await card.getByRole('button', { name: 'Skip' }).click();
    await press(frame); // Next question: the order
    const move = card.locator('.order-list .moves > :enabled').first();
    await waits(host, 'Change the order first', move);
    await move.click();
    await checkAs(frame, 'Think so');
    const hint = card.getByRole('button', { name: 'Need a hint?' }); // before the answer, when more is out of place
    if (await hint.count()) await hint.click();
    await card.getByRole('button', { name: 'Show answer' }).click();
    await press(frame); // Next question: the labels
    await card.locator('.label-picks select').first().selectOption({ index: 1 });
    await waits(host, 'Choose a name for every number first', card.locator('.label-picks select').nth(1));
  });
  await lessonIn({ example: 'python-basics' }, async ({ tab, frame }) => {
    const main = primary(frame);
    await press(frame);
    await goTo(frame, 'predict-list');
    await now(frame).locator('.code-guess').fill('4 pear');
    await main.focus(); // in the box ↵ makes a line, so the button shows it once the box is left
    await tab.mouse.move(0, 0);
    await steady(frame);
    const ready = await drawn(main);
    await main.press('Enter'); // Python is still on its way
    await until(() => main.getAttribute('aria-busy'), (busy) => busy === 'true', 'the button to be at work');
    await main.blur();
    assert.deepEqual([await drawn(main), await main.locator('.go-label').textContent(), await signs(main)], [ready, 'Run to check', ['ic busy']]);
    const ring = main.locator('.busy');
    const turns = () => ring.evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).animationDuration, e.getBoundingClientRect().width]);
    assert.deepEqual(await turns(), ['turn', '0s', 16], 'with reduced motion the ring is still');
    await tab.emulateMedia({ reducedMotion: 'no-preference' });
    assert.deepEqual((await turns()).slice(0, 2), ['turn', '0.9s']);
  });
});

// ---- The marks, and the lines around the card -----------------------------------------------------------------------------
test('a mark is a disc with a sign of its own for each result, in three sizes, and a word beside it says it too', { timeout: 60000 }, async () => {
  // The mark at the head of what a check said: how it is drawn, its sign, and the words beside it; then the same mark in
  // the rail's size and the track's.
  const marked = async (frame) => {
    const mark = now(frame).locator('.band-h .disc');
    const { ground, words, box: [, , width, height] } = await drawn(mark);
    const rest = await mark.evaluate((e) => {
      const measure = (disc) => {
        const [sign, style] = [disc.querySelector('svg'), getComputedStyle(disc)];
        return { disc: disc.getBoundingClientRect().width, sign: sign.getBoundingClientRect().width, stroke: getComputedStyle(sign).strokeWidth, corner: style.borderRadius };
      };
      const sizes = ['', 'rail', 'track'].map((size) => {
        const copy = e.parentElement.appendChild(e.cloneNode(true));
        if (size) copy.classList.add(size);
        const measured = measure(copy);
        copy.remove();
        return measured;
      });
      return { sizes, sign: e.querySelector('svg').innerHTML, read: e.getAttribute('aria-hidden') !== 'true', said: e.parentElement.textContent };
    });
    assert.deepEqual([width, height], [24, 24]);
    assert.deepEqual(rest.sizes, [[24, 15], [20, 12.5], [16, 10]].map(([disc, sign]) => ({ disc, sign, stroke: '2.25px', corner: '999px' })));
    return { ground, words, read: rest.read, said: rest.said, sign: rest.sign };
  };
  const seen = [];
  await lessonIn({}, async ({ frame }) => {
    const card = now(frame);
    const q = blockOf('quicksort', 'quiz').questions[0];
    await press(frame);
    await goTo(frame, 'check');
    await card.locator('.opt').nth(q.answer === 0 ? 1 : 0).click();
    await checkAs(frame, 'Think so');
    seen.push(await marked(frame));
    await press(frame); // Try again
    await card.locator('.opt').nth(q.answer).click();
    await press(frame);
    seen.push(await marked(frame));
    // Done, with nothing to mark: the same ✓ in a ring, told from a right answer's without its colour.
    const done = card.locator('.band-h .disc');
    await done.evaluate((e) => (e.className = 'disc done'));
    const { ground, words, edge, box } = await drawn(done);
    assert.deepEqual({ ground, words, edge, size: box.slice(2) }, { ground: 'none', words: 'text-2', edge: '1px control', size: [24, 24] });
  });
  await lessonIn({ example: 'balisong-y2k' }, async ({ frame }) => {
    await press(frame);
    await goTo(frame, 'check');
    await now(frame).locator('.opt').nth(blockOf('balisong-y2k', 'quiz').questions[0].answer).click();
    await checkAs(frame, 'Not sure');
    seen.push(await marked(frame));
  });
  assert.deepEqual(seen.map(({ sign, ...mark }) => mark), [['wrong', 'Not quite'], ['right', 'Correct'], ['unsure', 'Correct, but you weren’t sure']].map(([ground, said]) => ({ ground, words: 'on-mark', read: false, said })));
  assert.equal(new Set(seen.map((mark) => mark.sign)).size, 3, 'three signs, so the results are told apart without their colour');
});

test('the question in play is its number in the row of marks, whole in its disc at every size of text, and with two digits', { timeout: 60000 }, async () => {
  const quiz = blockOf('python-basics', 'quiz');
  const questions = Array.from({ length: 12 }, (_, i) => quiz.questions[i % quiz.questions.length]);
  const { blocks } = results['python-basics'].result.structuredContent.lesson;
  // In every size and font: the disc, how much room is left in it on each side of its number, and how tall it is.
  const inPlay = async (frame) => {
    const sizes = [];
    for (const [text, font] of [['normal', 'plain'], ['larger', 'plain'], ['larger', 'wide'], ['larger', 'book']]) {
      await pick(frame, 'text', text);
      await pick(frame, 'font', font);
      const { words, ...disc } = await now(frame).locator('.marks .disc.now').evaluate((e) => {
        const number = document.createRange();
        number.selectNodeContents(e);
        const [n, d] = [number, e].map((part) => part.getBoundingClientRect());
        return { words: e.textContent, width: d.width, height: Math.round(d.height * 10) / 10, room: Math.min(n.left - d.left, d.right - n.right) };
      });
      sizes.push(disc);
      assert.ok(disc.room >= 2, `${words} has ${disc.room}px beside it in ${text}, ${font}`);
    }
    return sizes;
  };
  await lessonIn({ example: 'python-basics', lesson: { blocks: blocks.map((b) => (b.id === quiz.id ? { ...b, questions } : b)) } }, async ({ frame }) => {
    const marks = () => now(frame).locator('.eyebrow .marks > *').evaluateAll((all) => all.map((m) => m.textContent || (m.matches('.disc') ? 'mark' : 'ring')));
    await pick(frame, 'sure', 'off');
    await press(frame);
    await goTo(frame, quiz.id);
    assert.deepEqual(await marks(), ['1', ...Array(11).fill('ring')]);
    const one = await inPlay(frame);
    assert.deepEqual(one.map(({ height }) => height), [16, 20, 20, 21.6]);
    for (const { width, height } of one) assert.ok(Math.abs(width - height) < 0.1, `a round disc, not ${width} by ${height}`);
    for (const q of questions.slice(0, -1)) {
      await now(frame).locator('.opt').nth(q.answer).click();
      await press(frame); // Check
      await press(frame); // Next question
    }
    assert.deepEqual(await marks(), [...Array(11).fill('mark'), '12']);
    assert.deepEqual((await inPlay(frame)).map(({ height }) => height), [16, 20, 20, 21.6]);
  });
});

test('a number of two digits fits its ring, or its column, at every size of text: the lines of a list start on one edge', { timeout: 120000 }, async () => {
  // A lesson of 12 steps, with a how-to of 12 and a question with 10 parts to name.
  const { blocks } = results['balisong-y2k'].result.structuredContent.lesson;
  const [how, quiz, note] = ['steps', 'quiz', 'note'].map((type) => blockOf('balisong-y2k', type));
  const tens = Array.from({ length: 10 }, (_, i) => `b${i}`);
  const long = [
    { ...how, items: Array.from({ length: 12 }, (_, i) => ({ ...how.items[i % how.items.length], rig: undefined, t: undefined })) },
    { ...quiz, questions: [{ kind: 'label', q: 'Name the parts.', diagram: 'boxes', targets: tens }] },
  ];
  const boxes = { type: 'diagram', id: 'boxes', title: 'Ten boxes', view: [120, 30], shapes: tens.map((id, i) => ({ id, kind: 'rect', at: [10 + 10 * i, 10], size: [10, 10] })), labels: tens.map((id) => ({ on: id, text: `box ${id}` })) };
  const lesson = { blocks: [...blocks.map((b) => long.find((l) => l.id === b.id) ?? b), boxes, ...Array.from({ length: 11 - blocks.length }, (_, i) => ({ ...note, id: `note-${i}` }))] };
  const last = lesson.blocks.at(-1).id;
  for (const [text, font] of [['normal', 'plain'], ['larger', 'wide'], ['larger', 'book']]) {
    for (const [width, full] of [[390, false], [717, false], [1280, true]]) {
      const phone = width < 600;
      await lessonIn({ example: 'balisong-y2k', lesson, width, full, touch: phone }, async ({ frame }) => {
        const card = now(frame);
        // What of the page's numbers and lists is off, with this many of them in sight.
        const holds = async (what, parts, many) => {
          await steady(frame);
          const shown = await parts.filter({ visible: true }).count();
          assert.ok(many.min ? shown >= many.min : shown === many, `${what}, ${width}px: ${shown}`);
          assert.deepEqual([...(await frame.evaluate(offCentre)), ...(await frame.evaluate(ragged))], [], `${what}, ${text}, ${font}, ${width}px`);
        };
        await pick(frame, 'text', text);
        await pick(frame, 'font', font);
        await holds('the opening card', card.locator('.plan .btn-row'), 12);
        // Its numbers stand on the card's text edge; from 600px in two columns, 24px apart.
        const numbers = await card.evaluate((e) => {
          const [text, ...ns] = [e.querySelector('.body'), ...e.querySelectorAll('.plan .n')].map((part) => part.getBoundingClientRect());
          return { width: text.width, lefts: [...new Set(ns.map((n) => Math.round(n.left - text.left)))] };
        });
        assert.deepEqual(numbers.lefts, phone ? [0] : [0, Math.round((numbers.width + 24) / 2)], `${width}px: ${JSON.stringify(numbers)}`);
        await press(frame);
        const opener = frame.locator(phone ? '#segs' : '#map-btn');
        await opener.click();
        // (Beside the card no more of them than there is room for.)
        await holds('the steps by name', frame.locator(phone ? '#map-list .map-row' : '#chips .chip'), phone ? 14 : { min: 6 });
        await opener.click();
        await goTo(frame, how.id);
        await card.locator('.step-list .btn-row').nth(11).click();
        await holds('a how-to', card.locator('.step-list .btn-row'), 12);
        await press(frame); // Try it
        await card.locator('.try-it input').fill('3');
        await press(frame);
        await holds('where it went wrong', card.locator('.went-wrong .btn-row'), 12);
        await goTo(frame, quiz.id);
        await holds('a label question', card.locator('.label-picks .key'), 10);
        await goTo(frame, last);
        const tens = frame.locator('.chip').filter({ has: frame.locator('.n', { hasText: /^1[012]$/ }) });
        if (!phone) await holds('the end of the rail', tens, 3);
      });
    }
  }
});

test('the Next line stands in the foot or under the card, on its text edge, and not while a question is open; the sources stand under the text', { timeout: 120000 }, async () => {
  // In the page: where the Next line and the Sources line are, in pixels from the open card's edges.
  const lines = (frame) =>
    frame.evaluate(() => {
      const box = (e) => (e?.getClientRects().length ? e.getBoundingClientRect() : null);
      const card = document.querySelector('.step[data-state="now"] .cell');
      const [c, next, words, main, body, sources] = [card, document.getElementById('next'), document.querySelector('#next b'), card.querySelector('[data-primary]'), card.querySelector('.body'), card.querySelector('.cites')].map(box);
      const middle = (r) => (r.top + r.bottom) / 2;
      const place = next && (card.contains(document.getElementById('next')) ? { from: 'the main button', by: middle(words) - middle(main) } : { from: 'the card', by: words.top - c.bottom });
      return { next: place && { ...place, by: Math.round(place.by * 10) / 10, left: Math.round((next.left - c.left) * 10) / 10 }, sources: sources && { under: Math.round((sources.top - body.bottom) * 10) / 10, left: Math.round((sources.left - c.left) * 10) / 10 } };
    });
  const { brief } = results.quicksort.result.structuredContent;
  const names = results.quicksort.result.structuredContent.lesson.blocks.map((b, i) => `Next ${i + 1} ${b.title}`);
  const inFoot = (left = 25) => ({ from: 'the main button', by: 0, left });
  const underCard = (left = 25) => ({ from: 'the card', by: 12, left });

  await lessonIn({}, async ({ tab, frame }) => {
    await press(frame);
    assert.deepEqual([await nextLine(frame), await lines(frame)], [names[1], { next: inFoot(), sources: { under: 16, left: 25 } }], 'a note: in the foot');
    // The sources: a caption, its numbers links to them, with their titles as tooltips.
    const cites = now(frame).locator('.cites');
    const { sources } = blockOf('quicksort', 'note');
    assert.equal(await cites.textContent(), `Sources ${sources.join(', ')}`);
    const links = await cites.locator('a').evaluateAll((all) => all.map((a) => [a.textContent, a.title, a.href, getComputedStyle(a).textDecorationLine]));
    assert.deepEqual(links, sources.map((id) => brief.sources.find((s) => s.id === id)).map((s) => [String(s.id), s.title, s.url, 'underline']));
    await goTo(frame, 'run');
    assert.deepEqual([await nextLine(frame), (await lines(frame)).next], [names[2].replace('Next', 'Skip to'), underCard()], 'a run, with more to do in it: under the card');
    await goTo(frame, 'check');
    assert.equal(await nextLine(frame), null, 'an open question');
    const q = blockOf('quicksort', 'quiz').questions[0];
    const card = now(frame);
    await card.locator('.opt').nth(q.answer === 0 ? 1 : 0).click();
    await checkAs(frame, 'Think so');
    assert.equal(await nextLine(frame), null, 'a missed one');
    await press(frame); // Try again
    await card.locator('.opt').nth(q.answer).click();
    await press(frame);
    assert.deepEqual([await nextLine(frame), (await lines(frame)).next], [names[3], inFoot()], 'an answered one');
    // It keeps the keyboard as it goes from one place to the other, but does not take it from the chat's own message box.
    const focused = () => frame.evaluate(() => document.activeElement.id);
    await frame.locator('#next').focus();
    await setWidth(tab, frame, 590);
    assert.deepEqual([(await lines(frame)).next, await focused()], [underCard(17), 'next'], 'narrower than 600px: under the card');
    await tab.evaluate(() => document.body.prepend(Object.assign(document.createElement('textarea'), { id: 'message' })));
    await tab.locator('#message').click();
    await tab.keyboard.type('What is ');
    // It is a link to that step, and as narrow as the room beside the main button.
    await setWidth(tab, frame, 620);
    assert.deepEqual((await lines(frame)).next, inFoot());
    await tab.keyboard.type('a pivot?');
    assert.equal(await tab.locator('#message').inputValue(), 'What is a pivot?');
    await frame.locator('#next').click();
    assert.equal(await at(frame), `step-${results.quicksort.result.structuredContent.lesson.blocks[3].id}`);
  });
  await lessonIn({ width: 390, touch: true }, async ({ frame }) => {
    await press(frame);
    assert.deepEqual([await nextLine(frame), await lines(frame)], [names[1], { next: underCard(17), sources: { under: 16, left: 17 } }], 'on a phone: under the card');
  });
  await lessonIn({ width: 1280, full: true }, async ({ frame }) => {
    await press(frame);
    assert.deepEqual([await nextLine(frame), (await lines(frame)).next], [names[1], inFoot()], 'in the widest frame, in the foot too');
  });
});

test('a clip’s parts stand 8px apart under whose it is, and those of a comparison of two 12px, in the system’s sizes and colours', { timeout: 120000 }, async () => {
  // In the page: what shows in a part, and the space between one and the next, in pixels.
  const stack = (e) => {
    const shown = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE || n.checkVisibility());
    const boxes = shown.filter((n) => n.nodeType === Node.ELEMENT_NODE).map((n) => n.getBoundingClientRect());
    return { parts: shown.map((n) => n.localName ?? `the words “${n.data}”`), gaps: boxes.slice(1).map((r, i) => Math.round((r.top - boxes[i].bottom) * 10) / 10) };
  };
  for (const { theme, width } of [{ theme: 'dark', width: 717 }, { theme: 'light', width: 390 }]) {
    await lessonIn({ example: 'balisong-y2k', theme, width, touch: width < 600 }, async (host) => {
      const { tab, frame } = host;
      const card = now(frame);
      await trackHands(tab);
      await press(frame);
      await goTo(frame, 'you-vs-pro');
      await loadClip(host);
      assert.deepEqual(await card.locator('.clip').evaluate(stack), { parts: ['figcaption', 'div', 'p', 'div'], gaps: [4, 8, 8] }, `whose clip, the clip, its length and the part to use, ${width}px`);
      await card.locator('.pro-compare > summary').click();
      await loadClip(host, 'Load the pro clip');
      await card.getByRole('button', { name: 'Track and compare' }).click();
      await until(() => card.locator('.report').innerText(), (words) => words.includes('On average'), 'the comparison to end', 40000);
      assert.deepEqual(await card.locator('.report').evaluate(stack), { parts: ['p', 'p', 'div', 'ul', 'div'], gaps: [12, 12, 12, 12] }, `the match, what it means, the table, the moments and Ask, ${width}px`);
      assert.deepEqual((await measured(host, { theme, width })).off, []);
    });
  }
});

// ---- The reader's own colours --------------------------------------------------------------------------------------------
// In the page: what is lost where the reader's own colours (a Windows contrast theme) take the page's. Their highlight
// fills the main button and what is chosen, and no other; a button that is off is in their grey, edge and words, and any
// other has an edge; of the rows of a list the one in play has the rule; a mark is in their colours wherever it stands;
// and a figure keeps its colours: each one in its key is there once, and a bar has the one the key gives it. seen: which
// of these were there to see.
function lost() {
  const probe = document.body.appendChild(document.createElement('i'));
  probe.style.forcedColorAdjust = 'none';
  const theirs = (name) => {
    probe.style.color = name;
    return getComputedStyle(probe).color;
  };
  const [ground, grey, highlight, onHighlight] = ['Canvas', 'GrayText', 'Highlight', 'HighlightText'].map(theirs);
  const ours = ['right', 'wrong', 'unsure'].map((result) => theirs(`var(--ds-${result})`));
  probe.remove();
  const off = [];
  const seen = new Set();
  const check = (what, right, e) => {
    seen.add(what);
    if (!right) off.push(`${what}: ${e.className || e.localName} “${e.textContent.trim().slice(0, 40)}”`);
  };
  const all = (parts) => [...document.querySelectorAll(parts)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [e, getComputedStyle(e)]);
  for (const [e, style] of all('.btn')) {
    const edge = parseFloat(style.borderTopWidth) > 0 ? style.borderTopColor : ground;
    if (e.matches(':disabled, [aria-disabled="true"]')) check('a button that is off', edge === grey && style.color === grey, e);
    else if (e.matches('.btn-go')) check('the main button', style.backgroundColor === highlight && style.color === onHighlight, e);
    else check('any other button', ![ground, grey].includes(edge) && style.backgroundColor !== highlight && style.color !== grey, e);
  }
  for (const [e, style] of all('.seg:is([aria-selected="true"], :has(input:checked)), .opt:has(input:checked) .key:not(:has(.disc)), .chip[aria-current="step"], .ln.on')) check('what is chosen', style.backgroundColor === highlight && style.color === onHighlight, e);
  for (const [e, style] of all('.pseudo li, .step-list .btn-row, .map-row')) {
    const rule = e.matches('.map-row') ? getComputedStyle(e, '::before') : style; // in Contents it is drawn over the row
    const ruled = rule.content !== 'none' && parseFloat(rule.borderLeftWidth) > 0 && rule.borderLeftColor !== ground;
    check('the rule of the row in play', ruled === e.matches('.on, [aria-current="step"]'), e);
  }
  for (const [e, style] of all('.disc:not(.now)')) check('a mark', !ours.includes(style.backgroundColor), e.parentElement.parentElement);
  const key = all('.sw');
  for (const [e, style] of key) check('a colour in a key', key.filter(([, other]) => other.backgroundColor === style.backgroundColor).length === 1, e.parentElement);
  for (const [e, style] of all('.bars .bar')) {
    const role = ['out', 'done', 'pivot', 'move', 'compare'].find((name) => e.classList.contains(name));
    if (role) check('a bar of a colour in the key', style.backgroundColor === key.find(([swatch]) => swatch.classList.contains(role))[1].backgroundColor, e);
  }
  return { off, seen: [...seen] };
}
test('in the reader’s own colours the main button and what is chosen are filled, a button that is off is grey, one row of a list has the rule, a mark is in theirs, and a figure keeps its colours and reads, on every kind of step', { timeout: 300000 }, async () => {
  const GROUND = { dark: '#000000', light: '#FFFFFF' };
  // The harder way round: Claude in one mode, the reader's colours in the other.
  for (const [theme, reader, width] of [['light', 'dark', 717], ['dark', 'light', 390]]) {
    const off = new Map();
    const seen = new Set();
    await everyStep({ theme, width }, async (scene, { tab, frame }) => {
      await tab.emulateMedia({ forcedColors: 'active', colorScheme: reader });
      const look = async (when) => {
        const now = await frame.evaluate(lost);
        now.seen.forEach((what) => seen.add(what));
        for (const line of now.off) if (!off.has(line)) off.set(line, `${scene}${when}: ${line}`);
      };
      await tab.mouse.move(0, 0);
      await look('');
      for (const line of (await lowContrast(frame, '#nb', [GROUND[reader]])).low) if (!off.has(line)) off.set(line, `${scene}: ${line}`);
      if (scene !== 'a note, with the Next line') return;
      // Under the pointer, and pressed; and the ring, where the keyboard is on it.
      const main = primary(frame);
      await main.hover();
      await look(', under the pointer');
      await tab.mouse.down();
      await look(', pressed');
      await tab.mouse.move(0, 0);
      await tab.mouse.up();
      await main.press('F8');
      const ring = await main.evaluate((e) => [getComputedStyle(e).outlineStyle, getComputedStyle(e).outlineWidth, getComputedStyle(e).outlineColor === getComputedStyle(e).backgroundColor]);
      assert.deepEqual(ring, ['solid', '3px', true], 'the ring is in their highlight too');
    });
    assert.deepEqual([...off.values()], [], `Claude ${theme}, the reader's ground ${reader}, ${width}px`);
    assert.deepEqual([...seen].sort(), ['a bar of a colour in the key', 'a button that is off', 'a colour in a key', 'a mark', 'any other button', 'the main button', 'the rule of the row in play', 'what is chosen']);
  }
});

// ---- The stylesheet ----------------------------------------------------------------------------------------------------
// Its rules in order, each with the at-rules it is in, its selector and its declarations.
function rulesOf(css, within = []) {
  const rules = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === ';') start = i + 1; // a statement: the order of the layers
    if (css[i] !== '{') continue;
    const head = css.slice(start, i).trim().replace(/\s+/g, ' ');
    let end = i + 1;
    for (let depth = 1; depth > 0; end++) depth += { '{': 1, '}': -1 }[css[end]] ?? 0;
    const inner = css.slice(i + 1, end - 1);
    if (head.startsWith('@')) rules.push(...rulesOf(inner, [...within, head]));
    else rules.push({ within, selector: head, lines: inner.split(';').map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean).map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]) });
    start = end;
    i = end - 1;
  }
  return rules;
}
// Lengths a rule still has of its own, by the build that replaces the part, or by why they are no size of a part.
const LENGTHS = {
  'words for a screen reader alone, in a box of one pixel': ['.sr-only'],
  'the round badge of a letter on a 3D picture, which grows with its letter': ['.solid-name b'],
  'd-work: the indents of the pseudocode, and the column of line numbers on a phone, in the code’s own characters': ['.pseudo code', '.ln'],
};

test('the stylesheet takes every value from its tokens, a style sets tokens and nothing else, and no colour is in the page’s code', { timeout: 60000 }, async () => {
  const css = resource.match(/<style>([^]*?)<\/style>/)[1].replace(/\/\*[^]*?\*\//g, '');
  const rules = rulesOf(css);
  assert.match(css.trim(), /^@layer tokens, parts, over;/);
  assert.deepEqual([...new Set(rules.map((rule) => rule.within[0]))], ['@layer tokens', '@layer parts', '@layer over']);
  assert.deepEqual([...new Set(rules.flatMap((rule) => rule.within.slice(1)).filter((at) => /width|height/.test(at)))].sort(), ['@media (min-width: 1050px)', '@media (min-width: 600px)', '@media not all and (min-width: 360px)', '@media not all and (min-width: 600px)'], 'the two widths, and the narrowest frames');

  // The styles set what section 6 lets them.
  const MAY_SET = ['--ds-behind', '--ds-card', '--ds-control', '--ds-edge', '--ds-ground', '--ds-line', '--ds-strong'];
  const styles = rules.filter((rule) => rule.selector.includes('data-style'));
  assert.deepEqual(styles.map((rule) => [rule.within.join(), rule.selector]), ['paper', 'bold'].map((style) => ['@layer tokens', `:root[data-style="${style}"]`]));
  assert.deepEqual(styles.flatMap((rule) => rule.lines.map(([name]) => name)).filter((name) => !MAY_SET.includes(name)), []);

  // The two shadows: under what lies over the lesson, the names of the steps, and of the foot on text that goes on under it.
  const SHADOWS = ['.nb[data-outline="over"] .ol-box::before { box-shadow: var(--ds-lift) }', '.acts.stuck.more::before { box-shadow: var(--ds-shade) }'];
  // Everywhere: no !important. Outside the tokens: no token set, and no value of the rule's own.
  const TYPE = {
    font: /^(inherit|var\(--ds-(strong|regular)\) var\(--ds-(head|body|cap)\) var\(--font-ui\)|(var\(--ds-strong\) )?var\(--ds-(code|typed)\) var\(--font-mono\))$/,
    'font-family': /^$/,
    'font-size': /^inherit$/,
    'font-weight': /^(inherit|var\(--ds-strong\))$/,
    'line-height': /^(1|inherit|var\(--ds-code-row\))$/,
    'letter-spacing': /^$/,
    'text-transform': /^$/,
  };
  const COLOUR = /#[\da-f]{3,8}\b|\b(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\(/i;
  const LENGTH = /(?<![\w.#-])-?(\d*\.)?\d+(px|r?em|ch|ex|pt|pc|cm|mm|in|q|r?lh|vmin|vmax|[sld]?v[wh]|m?s)\b/gi;
  const own = new Set(); // rules with a length of their own
  const words = new Set(); // every bare word a value uses, to ask the browser which are colours
  const off = [];
  for (const { within, selector, lines } of rules) {
    for (const [prop, value] of lines) {
      const line = `${selector} { ${prop}: ${value} }`;
      if (value.includes('!important')) off.push(line);
      if (within[0] === '@layer tokens') continue;
      if (prop.startsWith('--ds-') || COLOUR.test(value) || /filter/.test(prop) || (/shadow/.test(prop) && !SHADOWS.includes(line))) off.push(line);
      if (TYPE[prop] && !TYPE[prop].test(value)) off.push(line);
      if ((value.match(LENGTH) ?? []).some((length) => !/^(0px|100v[wh])$/.test(length))) own.add(selector);
      if (!within.includes('@media (forced-colors: active)')) for (const word of value.replace(/var\(--[\w-]+|"[^"]*"|'[^']*'/g, ' ').match(/(?<![\w-])[a-z]+(?![\w(-])/gi) ?? []) words.add(word);
    }
  }
  assert.deepEqual(off, []);
  assert.deepEqual([...own].sort(), Object.values(LENGTHS).flat().sort(), 'the rules with a length of their own are the ones listed');
  await lessonIn({}, async ({ frame }) => {
    const colours = await frame.evaluate((words) => words.filter((word) => CSS.supports('color', word)), [...words]);
    assert.deepEqual(colours.map((word) => word.toLowerCase()).filter((word) => !['currentcolor', 'transparent', 'inherit'].includes(word)), [], 'no colour by its name');
  });

  // The page's code draws in the tokens and the figures' palette, too.
  const folder = new URL('../src/page/', import.meta.url);
  for (const file of (await readdir(folder, { recursive: true })).filter((name) => /\.js$/.test(name) && name !== 'palette.js')) {
    assert.deepEqual((await readFile(new URL(file, folder), 'utf8')).match(/(['"`]#[\da-f]{3,8}\b|\b0x[\da-f]{6}\b|\b(rgb|hsl)a?\().*/gi), null, `${file} has a colour of its own`);
  }
  assert.equal(resource.match(/<\/style>[^]*?<script/)[0].match(/\sstyle=/), null, 'and no part of the page has a style of its own');
});
