// The page talks the way one person talks to a friend: short sentences, with no dash, colon or semicolon in them. Here every
// text the page can show, say aloud or send in the student's name is read out of its source. A new one with such a sign fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { ALGORITHMS } from '../src/engines/algorithms.js';

const ROOT = new URL('../', import.meta.url);
const FILES = [];
// Read by nobody on the page: what a picture's file is held against, and what whoever writes one is told.
const FOR_MAKERS = ['src/scene/author.js', 'src/scene/check.js', 'src/scene/words.js'];
for (const folder of ['src/page/', 'src/page/rig/', 'src/page/solid/', 'src/page/sketch/', 'src/engines/', 'src/scene/']) for (const name of (await readdir(new URL(folder, ROOT))).sort()) if (name.endsWith('.js') && !FOR_MAKERS.includes(folder + name)) FILES.push(folder + name);

// The places where a sign stays, each with its reason. Say it in other words before you add one.
const STAYS = [
  ['src/page/lesson.js', '"{…}": {…} of {…} worked (target {…})', 'for Claude alone, in the data on where the student is'],
  ['src/page/lesson.js', '"{…}" #{…}: answered {…}, right is {…}', 'for Claude alone, in the same data'],
  ['src/page/lesson.js', "{…} (Python didn't load: {…})", 'for Claude alone, in the same data'],
  ['src/page/lesson.js', '{…}: {…}{…}', 'for Claude alone, in the same data: how the review of one went'],
  ['src/page/lesson.js', 'Where the student is in the {…} (JSON): {…}', 'for Claude alone: what stands before that data'],
  ['src/page/lesson.js', '{…}: couldn’t be shown on this page: {…}', 'for Claude alone: a part the page had to leave out, and the fault'],
  ['src/page/lesson.js', 'The student sees "{…}". What the page found:\\n{…}', 'for Claude alone: why there is no lesson on the page'],
  ['src/page/examview.js', '{…}: {…}', 'for Claude alone: how each topic of a test went'],
  ['src/page/rig/parts.js', 'No such shape: {…}', 'a fault in the program, for the browser’s console'],
  ['src/page/rig/electric.js', '–', 'the minus on a battery'],
  ['src/page/rig/studio.js', 'atom:', 'the name a colour is kept under'],
  ['src/page/python.js', 'Traceback (most recent call last):', 'Python’s own words, which the page looks for'],
  ['src/page/python.js', '[python] no worker here, so no Python: {…}', 'for the browser’s console'],
];
// Whole texts that are code, by what stands in them.
const CODE = [
  ['src/page/palette.js', 'oklch(', 'a colour of the style sheet'],
  ['src/page/python.js', 'os.fsync', 'Python that empties what is still to print'],
  ['src/page/python.js', 'self.onmessage', 'the program of the worker that runs Python'],
];
// And the programs that the graphics card runs.
const SHADER = /\b(?:uniform|varying|attribute) (?:float|vec\d)\b|\bgl_[A-Z]\w+|\bdiffuseColor\b|#include <\w+>/;

// Every text of a program, with its line: what stands in quotes, and templates with {…} for each part that is filled in.
// Comments and regular expressions are passed over.
function textsOf(source) {
  const all = [];
  let [at, line, before] = [0, 1, ''];
  const startsPattern = () => before === '' || /[(,=:[!&|?{};+\-*%<>~^]$/.test(before) || /^(?:return|typeof|case|in|of|delete|void|throw|new|else|do|await|yield)$/.test(before);
  const past = (end) => {
    line += source.slice(at, end).split('\n').length - 1;
    at = end;
  };
  function quoted(mark) {
    const from = line;
    let text = '';
    for (at += 1; source[at] !== mark; ) {
      if (source[at] === '\\') {
        text += source.slice(at, at + 2);
        past(at + 2);
      } else if (mark === '`' && source.startsWith('${', at)) {
        at += 2;
        before = '{';
        program(true);
        text += '{…}';
      } else {
        text += source[at];
        past(at + 1);
      }
    }
    at += 1;
    before = 'text';
    all.push({ line: from, text });
  }
  function pattern() {
    let inClass = false;
    for (at += 1; inClass || source[at] !== '/'; at += 1) {
      if (source[at] === '\\') at += 1;
      else if (source[at] === '[') inClass = true;
      else if (source[at] === ']') inClass = false;
    }
    at += 1;
    before = 'pattern';
  }
  function program(inside) {
    while (at < source.length) {
      const sign = source[at];
      if (/\s/.test(sign)) past(at + 1);
      else if (source.startsWith('//', at)) past(source.indexOf('\n', at));
      else if (source.startsWith('/*', at)) past(source.indexOf('*/', at) + 2);
      else if (sign === "'" || sign === '"' || sign === '`') quoted(sign);
      else if (sign === '/' && startsPattern()) pattern();
      else if (sign === '}' && inside) {
        at += 1;
        return;
      } else if (sign === '{') {
        at += 1;
        before = '{';
        program(true);
        before = '}';
      } else {
        const [word] = source.slice(at, at + 80).match(/^[\w$]+/) ?? [sign];
        before = before === '.' ? `.${word}` : word; // a name after a dot is no keyword
        at += word.length;
      }
    }
  }
  program(false);
  return all;
}

// What a text says: without the code in it (`x = 3:`), its addresses, and the parts of a pattern or a style rule it may be.
const told = (text) =>
  text
    .replace(/\\?`[^`]*`/g, 'code')
    .replace(/https?:\/\/\S+/g, 'address')
    .replace(/&\w+;/g, 'sign')
    .replace(/\(\?(?::|<?[=!])/g, '(')
    .replace(/\([a-z-]+: [^()]*\)/g, '(rule)');
// A sign in a sentence, or as what joins two parts of one ("; "). Not in a clock time, a formula, an id or a range (1914–1918).
const SIGNS = [
  ['a long dash', /[—―⸺]|(?:^|\s)(?:–|-|--)(?:\s|$)(?!\{)/u],
  ['a colon', /(?:^|[\p{L}\p{N}"'“”‘’()[\]{}%…!?.])\s?:(?=\s|\\n|$)/u],
  ['a semicolon', /(?:^|[\p{L}\p{N}"'“”‘’()[\]{}%…!?.])\s?;(?=\s|\\n|$)/u],
];
// One of them by itself is a key or a letter to look for, not words.
const signIn = (text) => (/^[-:;]$/.test(text) ? undefined : SIGNS.find(([, sign]) => sign.test(told(text)))?.[0]);

const texts = [];
for (const file of FILES) for (const x of textsOf(await readFile(new URL(file, ROOT), 'utf8'))) texts.push({ file, ...x });
const pseudocode = new Set(Object.values(ALGORITHMS).flatMap((info) => info.pseudo));

test('the check sees a dash, a colon and a semicolon where a sentence has one, and passes what is none', () => {
  for (const text of ['Tip: ', 'It ran: {…}', 'A step — the last', 'One – two', 'One - two', 'So far; more', '; ', ': ', 'Here is my code:\\n{…}', 'Why:', 'Your target: {…} of {…}.']) assert.ok(signIn(text), text);
  for (const text of ['At 4:15 PM', 'In 1914–1918', 'A well-known word', 'x = −3', 'It needs a `:` at the end.', 'https://claude.ai/new?q=', ':scope > .acts', '(min-width: 600px)', '{…}:{…}:again', '\\n- {…}', 'A ratio of 2:1']) assert.equal(signIn(text), undefined, text);
});

test('the texts are found: in quotes and in templates, one inside another, and none in a comment or a pattern', () => {
  const source = "const a = 'One: two'; // no: 'this'\nconst b = x ? `Go to ${c(`step ${n}: ${t}`)}` : /[;'\"`/]: /.test(y);\nconst d = m / 2, e = \"It's\\n\";";
  assert.deepEqual(textsOf(source), [{ line: 1, text: 'One: two' }, { line: 2, text: 'step {…}: {…}' }, { line: 2, text: 'Go to {…}' }, { line: 3, text: "It's\\n" }]);
  assert.ok(texts.length > 3000, `${texts.length} texts in the page`);
  for (const some of ['Check the chat. Send it there if Claude asks.', 'Not quite', 'Come back tomorrow']) assert.ok(texts.some((x) => x.text === some), some);
});

test('no text of the page has a dash, a colon or a semicolon in it, but where one has to stay', () => {
  const used = new Set();
  const stays = ({ file, text }) => {
    const why = STAYS.find((x) => x[0] === file && x[1] === text) ?? CODE.find((x) => x[0] === file && text.includes(x[1]));
    if (why) used.add(why);
    return Boolean(why) || pseudocode.has(text) || SHADER.test(text);
  };
  const found = texts.map((x) => ({ ...x, sign: signIn(x.text) })).filter((x) => x.sign && !stays(x));
  assert.deepEqual(found.map((x) => `${x.file}:${x.line} has ${x.sign}. ${x.text}`), []);
  assert.deepEqual([...STAYS, ...CODE].filter((x) => !used.has(x)), [], 'a place on the list that is gone: take it off');
});

test('nor has what stands in the page itself, its names for a screen reader, its hints and its empty boxes', async () => {
  const page = (await readFile(new URL('src/page/lesson.html', ROOT), 'utf8')).replace(/<!--[^]*?-->/g, '').replace(/<(style|script)\b[^]*?<\/\1>/g, '');
  const shown = page.replace(/<[^>]*>/g, '\n').split('\n').map((text) => text.trim()).filter(Boolean);
  const named = [...page.matchAll(/\b(?:title|alt|placeholder|aria-(?:label|description|roledescription))="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(shown.length > 20 && named.length > 5, `${shown.length} texts and ${named.length} names`);
  assert.deepEqual([...shown, ...named].filter(signIn), []);
});

test('nor does one of them praise, preach or use a phrase that no friend would', () => {
  const STOCK = /\b(?:let['’]s|delve|crucial|key takeaways?|in essence|simply put|in conclusion|here['’]s the thing|think of it as|not just|dive into|unlock|seamless(?:ly)?|well done|great job|awesome)\b|\p{L}!(?=\s|$)/iu;
  assert.deepEqual(texts.filter((x) => STOCK.test(told(x.text)) && !CODE.some(([file, piece]) => x.file === file && x.text.includes(piece))).map((x) => `${x.file}:${x.line} ${x.text}`), []);
});
