// npm run test:host (with the other page-tests/host*.js files)
//
// Code and diagrams on any screen and network: when Python can't load, a code step says so in plain words and offers a
// way on; the keyboard can leave the code editor; code wider than its box shows there is more; the Larger text setting
// reaches the answers, code, fields, tables and cards; diagram labels stay readable on a phone.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, until, now, primary, label, press, opened, setWidth, shoot, client } from './harness.js';

useHost();

// The Python lesson, taught once (useHost teaches the other examples).
let python;
before(async () => {
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  python = { args: { research: saved.structuredContent.research, lesson: ex.lesson }, result: taught };
});

// Straight to a step by its chip in the step bar, which shows once past the opening card; on a phone, through the
// Steps list the bar of segments opens.
async function jump(frame, id) {
  if (await frame.locator('#bar').isHidden()) await primary(frame).click();
  const ids = await frame.evaluate(() => [...document.querySelectorAll('#steps > .step')].map((s) => s.id));
  if (await frame.locator('#chips').isVisible()) await frame.locator('.chip').nth(ids.indexOf(`step-${id}`)).click();
  else {
    await frame.locator('#segs').click();
    await frame.locator('#step-map button').nth(ids.indexOf(`step-${id}`)).click();
  }
  assert.equal(await now(frame).getAttribute('id'), `step-${id}`);
}
// Errors other than the requests a test blocks on purpose.
const unexpected = (seen) => seen.errors.filter((e) => !/net::ERR_FAILED/.test(e));

test("when Python can't load, a code step says so in one plain line, can try again, and its main button has Claude check the guess", { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ message: { text: {} }, updateModelContext: { text: {} } });
  try {
    // The CDN that Python comes from is blocked, as on some school and office networks.
    const cdn = [];
    await tab.route(/cdn\.jsdelivr\.net/, (route) => {
      cdn.push(route.request().url());
      return route.abort();
    });
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    await jump(frame, 'predict-list');
    const step = now(frame);
    const down = step.locator('.py-down');
    await down.waitFor({ timeout: 30000 });
    assert.equal(await down.locator('.band-h').textContent(), "Python didn't load.");
    assert.equal(await down.locator('.band-h + p').textContent(), 'Claude can check your answer in the chat.');
    assert.equal(await step.locator('.status').textContent(), '', 'no other line about it');
    // What the browser said is folded away.
    const more = down.locator('details');
    assert.equal(await more.evaluate((d) => d.open), false);
    assert.match(await more.textContent(), /Details.*pyodide/s);
    assert.ok(await more.locator('.msg-detail').isHidden(), 'the raw error is folded');

    // Nothing offers to run it. The main button checks the guess without running: it waits for a guess, as ever, and
    // says so.
    assert.deepEqual([await label(frame), await primary(frame).getAttribute('aria-disabled'), await step.locator('.why-off').textContent()], ['Check without running', 'true', 'Type a guess first']);
    await step.locator('.code-guess').fill('4 pear');
    assert.equal(await primary(frame).getAttribute('aria-disabled'), null, 'on, once there is a guess');

    // Claude checks the guess: the message has the code and the guess.
    await press(frame);
    await until(() => seen.messages, (m) => m.length === 1, 'the message to the chat');
    assert.match(seen.messages[0], /fruits = \['fig', 'kiwi', 'lime'\]\nfruits\.append\('pear'\)\nprint\(len\(fruits\), fruits\[-1\]\)/);
    assert.match(seen.messages[0], /This is my guess[^\n]*\n```\n4 pear\n```/);
    await until(() => down.locator('[role="status"]').textContent(), (t) => /Check the chat/.test(t), 'the sent note');
    assert.equal(await label(frame), 'Continue', 'sent, the step can go on');
    await tab.mouse.move(0, 0);
    await shoot(tab, frame, 'robust-python-failed');

    // Try again builds a new runner: it tries the workers again (a module worker, which this frame can't start, then a
    // classic one, which it can), and asks the CDN again.
    await frame.evaluate(() => {
      window.__workers = 0;
      const Real = window.Worker;
      window.Worker = class extends Real {
        constructor(...args) {
          window.__workers += 1;
          super(...args);
        }
      };
    });
    const asked = cdn.length;
    await down.getByRole('button', { name: 'Try again' }).click();
    await until(() => frame.evaluate(() => window.__workers), (n) => n === 2, 'a new runner trying both workers');
    await until(() => cdn.length, (n) => n > asked, 'Python asked for again');
    await down.waitFor({ state: 'visible' });
    assert.equal(await label(frame), 'Continue', 'Claude still has the guess');
    // The next code step has code to write: Claude checks that, too. The one sent is called neither right nor wrong.
    await jump(frame, 'squares');
    assert.equal(await frame.locator('.chip').nth(3).getAttribute('aria-label'), 'Step 3, Grow a list, then read its end, sent');
    await now(frame).locator('.py-down').waitFor({ timeout: 30000 });
    assert.equal(await now(frame).locator('.py-down .band-h + p').textContent(), 'Claude can check your answer in the chat.');
    assert.equal(await label(frame), 'Check without running');
    assert.equal(await now(frame).getByRole('button', { name: 'Run', exact: true }).count(), 0, 'and nothing to press that cannot run');
    assert.deepEqual(unexpected(seen), []);
  } finally {
    await tab.close();
  }
});

// The frame as wide as a phone (the host page keeps its own width).
const phone = (tab, width = 390) => tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), width);
// Python is left loading: these tests are about the code, not running it.
const pythonLoading = (tab) => tab.route(/cdn\.jsdelivr\.net/, () => {});

test('code wider than its box shows a fade at the right edge and a note to scroll, at any width; in a narrow frame code is 15px, as everywhere with a mouse, its line numbers level', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    await pythonLoading(tab);
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    await jump(frame, 'predict-list');
    const step = now(frame);
    const panel = step.locator('.lang-panel:not([hidden])');
    const cue = () =>
      panel.evaluate((p) => {
        const wrap = p.querySelector('.code-wrap');
        const after = getComputedStyle(wrap, '::after');
        return { fade: wrap.classList.contains('more') && after.content !== 'none' && /gradient/.test(after.backgroundImage), note: p.querySelector('.code-more')?.checkVisibility() ?? false };
      });
    // The Python fits the box here; the Java beside it doesn't.
    assert.deepEqual(await cue(), { fade: false, note: false });
    await step.getByRole('tab', { name: 'Java', exact: true }).click();
    // The page measures the code once the tab shows it.
    await until(cue, (c) => c.fade && c.note, 'the fade and the note, once the Java shows');
    assert.match(await panel.locator('.code-more').textContent(), /^Scroll the code sideways/);
    // At the end of the line, nothing is hidden: the fade goes, the note stays.
    await panel.locator('.code-alt').evaluate((pre) => pre.scrollTo({ left: pre.scrollWidth }));
    await until(cue, (c) => !c.fade && c.note, 'the fade to go at the end');

    // In a frame as narrow as a phone's: code at 15px, each line number level with its line.
    await phone(tab);
    await step.getByRole('tab', { name: 'Python', exact: true }).click();
    const rows = await panel.evaluate((p) => {
      const ta = p.querySelector('.code-edit');
      const cs = getComputedStyle(ta);
      const top = ta.getBoundingClientRect().top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
      const lh = parseFloat(cs.lineHeight);
      return { size: cs.fontSize, lh, off: [...p.querySelectorAll('.ln')].map((b, k) => [b.getBoundingClientRect().top - (top + k * lh), b.getBoundingClientRect().height - lh]) };
    });
    assert.equal(rows.size, '15px');
    for (const [dy, dh] of rows.off) assert.ok(Math.abs(dy) < 0.5 && Math.abs(dh) < 0.5, `line numbers level with the lines: ${JSON.stringify(rows)}`);
    // All three lines fit there, the longest of them (33 characters) too; the Java doesn't. The next step's lines fit; a
    // longer one typed in the editor brings the cue.
    assert.deepEqual(await cue(), { fade: false, note: false });
    await step.getByRole('tab', { name: 'Java', exact: true }).click();
    await until(cue, (c) => c.fade && c.note, 'the fade and the note, on the phone');
    await jump(frame, 'squares');
    const code = now(frame).locator('.code-edit');
    assert.deepEqual(await cue(), { fade: false, note: false });
    await code.fill('for n in range(1, 6):\n    print(n, n * n, "is the square of", n)');
    // Typing keeps the caret in view, at the end of the long line: the note shows, and the fade once back at the start.
    assert.deepEqual(await cue(), { fade: false, note: true });
    await code.evaluate((ta) => {
      ta.blur();
      ta.scrollLeft = 0;
    });
    await until(cue, (c) => c.fade && c.note, 'the fade with the line start in view');
    await shoot(tab, frame, 'robust');
    await code.fill('for n in range(1, 6):\n    print(n * n)');
    assert.deepEqual(await cue(), { fade: false, note: false });
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// What the student reads closely, and its size in px at the Normal text size: the system's four (docs/design/system.md).
// Larger is 1.25 times each.
const READ = {
  option: ['#step-check .opt', 17],
  'how sure': ['#step-check .sure .seg', 14],
  code: ['#step-predict-list .code-edit', 15],
  'code in another language': ['#step-predict-list .code-alt', 15],
  'line number': ['#step-predict-list .ln', 15],
  guess: ['#step-predict-list .code-guess', 15],
  answer: ['#step-practice .answer', 17],
  'table cell': ['#step-strlist .compare td', 17],
  'table heading': ['#step-strlist .compare thead th', 14],
  'card front': ['#step-cards .card-face .front', 22],
  'card back': ['#step-cards .card-face .back', 17],
  'cycle card': ['#step-loop .stage-card .name', 17],
  chip: ['.chip', 14],
  'language tab': ['#step-predict-list [role="tab"]', 14],
};
const sizes = (frame) =>
  frame.evaluate((read) => {
    const px = (el, prop) => parseFloat(getComputedStyle(el)[prop]);
    const out = {};
    for (const [name, [sel]] of Object.entries(read)) out[name] = px(document.querySelector(sel), 'fontSize');
    const ln = document.querySelector('#step-predict-list .ln');
    out.rows = [px(ln, 'height'), px(document.querySelector('#step-predict-list .code-edit'), 'lineHeight')];
    return out;
  }, READ);

test('the Larger text setting scales the options, how sure, code with its line numbers, fields, tables and cards, which are the system’s sizes at Normal', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    await pythonLoading(tab);
    await bridge.sendToolInput({ arguments: python.args });
    await bridge.sendToolResult(python.result);
    await opened(frame);
    await primary(frame).click();
    // Settings stands in the lesson's place, so it is shut again after each choice.
    const choose = async (words) => {
      await frame.locator('#settings-btn').click();
      await frame.locator('label.seg', { hasText: words }).click();
      await frame.locator('#settings-btn').click();
    };
    await choose('Whole lesson');
    await frame.locator('#step-check .opt').first().click(); // How sure shows with an answer
    const normal = await sizes(frame);
    for (const [name, [, px]] of Object.entries(READ)) assert.equal(normal[name], px, `${name} at Normal`);
    assert.deepEqual(normal.rows, [24, 24], 'a line number row is a code line high');
    await choose('Larger');
    const larger = await sizes(frame);
    for (const [name, [, px]] of Object.entries(READ)) assert.ok(Math.abs(larger[name] - px * 1.25) < 0.05, `${name} at Larger: ${larger[name]}px, not ${px * 1.25}px`);
    assert.ok(Math.abs(larger.rows[0] - 24 * 1.25) < 0.05 && Math.abs(larger.rows[1] - 24 * 1.25) < 0.05, `rows ${larger.rows}`);
    console.log(`Text sizes, Normal → Larger (px): ${Object.keys(normal).map((k) => `${k} ${normal[k]} → ${larger[k]}`).join('; ')}`);
    // On a phone the three how-sure segments still hold their words.
    await phone(tab);
    const spill = await frame.evaluate(() => [...document.querySelectorAll('#step-check .sure .seg')].map((s) => s.scrollWidth - s.clientWidth));
    assert.deepEqual(spill, [0, 0, 0], 'no label spills out of its segment');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// How far text runs past the right edge of its card, in px (0: it stays inside), leaving out tables, which scroll.
const spillPast = (cell) =>
  cell.evaluate((c) => {
    const edge = c.getBoundingClientRect().right;
    let worst = 0;
    const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim() || n.parentElement.closest('.table-scroll, .sr-only') || !n.parentElement.checkVisibility()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const box of r.getClientRects()) worst = Math.max(worst, box.right - edge);
    }
    return Math.round(worst);
  });
// Words in a table that were broken across two lines.
const brokenWords = (table) =>
  table.evaluate((t) => {
    const broken = [];
    const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        if (new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1) broken.push(m[0]);
      }
    }
    return broken;
  });

test('on a phone a long link or name wraps inside its card, and a compare table still scrolls with its words whole', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const lesson = structuredClone(base.lesson);
    const note = lesson.blocks.find((b) => b.type === 'note');
    // A note keeps to 360 characters (the page leaves out a longer one), so the link replaces most of the text.
    note.text = 'Pick a pivot and move the smaller items to its left. More: https://en.wikipedia.org/wiki/Quicksort#Lomuto_partition_scheme_and_its_worst_case_input';
    const quiz = lesson.blocks.find((b) => b.type === 'quiz');
    const q = quiz.questions.find((x) => x.options);
    const long = q.answer === 0 ? 1 : 0;
    q.options[long] = 'partition_around_the_last_item_as_the_pivot_every_time';
    // A table wider than a phone, with long words.
    const cmp = lesson.blocks.find((b) => b.type === 'compare');
    cmp.columns = ['Quicksort', 'Mergesort', 'Heapsort'];
    cmp.rows = [
      { aspect: 'Comparisons', cells: ['n log n on average', 'n log n always', 'n log n always'] },
      { aspect: 'Worst case', cells: ['unpredictable inputs', 'guaranteed', 'guaranteed'] },
    ];
    await phone(tab);
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson } });
    await opened(frame);
    await primary(frame).click();
    assert.equal(await now(frame).getAttribute('id'), `step-${note.id}`);
    assert.equal(await spillPast(now(frame).locator('.cell')), 0, 'the link stays in the card');
    await jump(frame, cmp.id);
    const scroller = now(frame).locator('.table-scroll');
    assert.ok(await scroller.evaluate((s) => s.scrollWidth > s.clientWidth), 'the table scrolls sideways');
    assert.deepEqual(await brokenWords(scroller), [], 'no word in the table is broken');
    await jump(frame, quiz.id);
    assert.match(await now(frame).locator('.opt').nth(long).textContent(), /partition_around/);
    assert.equal(await spillPast(now(frame).locator('.cell')), 0, 'the long option stays in the card');
    assert.equal(await frame.evaluate(() => getComputedStyle(document.querySelector('.cell')).overflowWrap), 'break-word');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The lines a part of the page is set in, as the student reads them.
const linesOf = (part) =>
  part.evaluate((e) => {
    const lines = [];
    let apart = ''; // a space, where one stands before the word
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      for (const m of n.textContent.matchAll(/(\s*)(\S+)|\s+$/g)) {
        apart ||= m[2] && !m[1] ? '' : ' ';
        if (!m[2]) continue;
        const r = document.createRange();
        r.setStart(n, m.index + m[1].length);
        r.setEnd(n, m.index + m[0].length);
        const { left, right, bottom } = r.getClientRects()[0];
        const line = lines.at(-1);
        // A word goes on from the last one where it stands to its right, at about its height (code is a little smaller).
        if (line && left >= line.right - 1 && Math.abs(bottom - line.bottom) < 8) Object.assign(line, { text: `${line.text}${apart}${m[2]}`, right });
        else lines.push({ text: m[2], bottom, right });
        apart = '';
      }
    }
    return lines.map((l) => l.text);
  });

test('a formula is on one line where it fits one, and else breaks at “=” first and never in a bracket; no line starts with “|” or ends with a sign', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const BAYES = 'P(sick | positive) = P(sick) × P(positive | sick) ÷ P(positive)';
    const texts = [
      `The same division, with chances in place of people.\n\n${BAYES}\n\nBooks call P(sick) the prior. Of 116 with a positive test, 18 are sick: 18 ÷ 116 = 0.155, about 16%. So P(sick | positive) is far below P(positive | sick).`,
      'Set the two sides equal (`Qd = Qs`), as they are at the crossing: `90 - 10P = 10 + 10P`. Add `10P` to both sides: `90 = 10 + 20P`. Then take 10 from both sides, and only the price is left: `80 = 20P`. So a muffin costs four dollars there: `P = 4`.',
      'Water forms as hydrogen burns: in short, the reaction is 2 H₂ + O₂ → 2 H₂O, with the same atoms on both sides. After both walks you are 5 km − 3 km = 2 km from the house. The sides are equal at `90 - 10P = 10 + 10P + 0 * P - 0 * P + 0 * P`.',
    ];
    // What fits on a line at every width.
    const WHOLE = [['18 ÷ 116 = 0.155,', 'P(sick | positive)'], ['(Qd = Qs),', '90 - 10P = 10 + 10P.', '90 = 10 + 20P.', '80 = 20P.', 'P = 4.'], ['2 H₂ + O₂ → 2 H₂O,', '5 km − 3 km = 2 km', '0 * P.']];
    const blocks = texts.map((text, i) => ({ type: 'note', id: `n${i}`, title: `Formulas ${i + 1}`, text, sources: [1] }));
    const quiz = { type: 'quiz', id: 'pick', title: 'Which is it?', sources: [1], questions: [{ kind: 'choice', q: 'Which of them is it?', options: [`${BAYES} by the rule`, 'P(sick)'], answer: 0, why: [null, 'That is the prior.'] }] };
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson: { ...base.lesson, topic: 'Solve `90 - 10P = 10 + 10P`, one side at a time, and see what a price does', blocks: [...blocks, quiz], keyPoints: [BAYES, 'A formula is a rule.'] } } });
    await opened(frame);
    const body = () => now(frame).locator('.body');
    for (const width of [760, 390, 375, 360, 345, 330, 320]) {
      await setWidth(tab, frame, width);
      for (const [i, text] of texts.entries()) {
        await jump(frame, `n${i}`);
        assert.equal((await body().textContent()).replace(/\s+/g, ' '), text.replaceAll('`', '').replace(/\s+/g, ' ').replace('people. P(', 'people.P(').replace('(positive) Books', '(positive)Books'), 'the words are as they were');
        const lines = await linesOf(body());
        const said = `${width}px: ${JSON.stringify(lines)}`;
        for (const line of lines) {
          assert.doesNotMatch(line, /^[|.,:)]|[(=+×÷-]$/, said);
          assert.equal(line.split('(').length, line.split(')').length, `a bracket is whole: ${said}`);
        }
        for (const whole of WHOLE[i]) assert.ok(lines.some((line) => line.includes(whole)), `“${whole}” is on one line at ${said}`);
        if (i) continue;
        const long = lines.slice(lines.findIndex((l) => l.startsWith('P(sick | positive)')), lines.findIndex((l) => l.startsWith('Books')));
        assert.equal(long.join(' '), BAYES);
        assert.ok(width === 760 ? long.length === 1 : long.length > 1 && long[1].startsWith('= '), said);
      }
      assert.equal(await spillPast(now(frame).locator('.cell')), 0, `inside the card at ${width}px`);
    }
    // The lesson's name is cut at the end of its one line, in the middle of the formula: a box there would be left out whole.
    const { cut, inline } = await frame.locator('#title').evaluate((title) => ({
      cut: title.offsetHeight < 30 && title.scrollWidth > title.clientWidth,
      inline: [...title.querySelectorAll('.formula, .formula *')].every((part) => getComputedStyle(part).display === 'inline'),
    }));
    assert.deepEqual([cut, inline], [true, true]);
    // An answer ruled out has its line through all of it.
    await jump(frame, 'pick');
    const struck = await now(frame).locator('.opt').first().evaluate((row) => {
      row.classList.add('out');
      const cut = [...row.querySelectorAll('.formula, .formula span')].map((part) => getComputedStyle(part).textDecorationLine);
      row.classList.remove('out');
      return cut;
    });
    assert.ok(struck.length > 5 && struck.every((line) => line === 'line-through'), `${struck}`);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    // In a list, at the last width: the point stands beside the first of its lines. A browser puts it on the line the item
    // lends to what stands beside it, so a word beside it there shows where that is.
    await jump(frame, 'recap');
    await now(frame).getByText('Key points', { exact: true }).click();
    const point = now(frame).locator('.key-points li').first();
    assert.ok((await linesOf(point)).length > 1);
    const [first, beside] = await point.evaluate((li) => {
      const bottom = (node) => {
        const r = document.createRange();
        r.selectNodeContents(node);
        return Math.round(r.getClientRects()[0].bottom);
      };
      const word = document.createElement('li');
      word.textContent = 'x';
      li.style.flex = `0 0 ${li.clientWidth}px`;
      Object.assign(li.parentElement.style, { display: 'flex', alignItems: 'baseline' });
      li.after(word);
      return [bottom(document.createTreeWalker(li, NodeFilter.SHOW_TEXT).nextNode()), bottom(word)];
    });
    assert.equal(beside, first);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a formula stands in its line in every text of a step: a question, its answers, what is said of them, a note, a step to follow; a question with a program has room round that', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const says = (what) => `${what}: H₀: μ = 5 against Hₐ: μ ≠ 5 at the level α = 0.01, and P(sick | positive) = 0.5.`;
    const [options, why] = [[says('One'), says('Another'), says('A third')], [null, says('No'), says('Nor this')]];
    const blocks = [
      { type: 'note', id: 'read', title: 'Read', text: `${says('First')}\n\n${says('Then')}`, sources: [1] },
      { type: 'steps', id: 'do', title: 'Do', items: [{ text: says('Do it'), tip: says('Do'), mistake: says('Not so'), why: says('So') }, { text: says('Go on') }], sources: [1] },
      { type: 'quiz', id: 'pick', title: 'Pick', sources: [1], questions: [
        { kind: 'choice', q: says('Which is it'), options, answer: 0, why, hint: says('Look'), because: says('It is') },
        { kind: 'choice', q: `${says('What is x')}\n\`\`\`\nx = 1\nx += 1\n\`\`\`\n${says('And then')}`, options, answer: 0, why },
      ] },
      { type: 'practice', id: 'work', title: 'Work', sources: [1], problems: [{ kind: 'number', q: says('How many'), answer: 5, hint: says('Look'), solution: [says('First'), says('Then')], wrong: [{ answer: 4, why: says('No') }] }] },
    ];
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson: { ...base.lesson, blocks } } });
    await opened(frame);
    // The words on the open card that stand part of a line under or over the word before them.
    const adrift = () =>
      now(frame).locator('.cell').evaluate((cell) => {
        const found = [];
        const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        let last = null;
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.parentElement.closest('p, li, .opt, .btn-row') || !n.parentElement.checkVisibility()) continue;
          for (const m of n.data.matchAll(/\S+/g)) {
            const r = document.createRange();
            r.setStart(n, m.index);
            r.setEnd(n, m.index + m[0].length);
            const { left, bottom } = r.getClientRects()[0];
            const off = last && left > last.left ? Math.abs(bottom - last.bottom) : 0;
            if (off >= 8 && off < 17) found.push(m[0]);
            last = { left, bottom };
          }
        }
        return found;
      });
    const button = (name) => now(frame).getByRole('button', { name, exact: true });
    for (const width of [760, 390]) {
      await setWidth(tab, frame, width);
      const inLine = async (what) => assert.deepEqual(await adrift(), [], `${what} at ${width}px`);
      for (const id of ['read', 'do', 'pick']) {
        await jump(frame, id);
        await inLine(id);
      }
    }
    for (const what of ['a second box in the line', 'a third']) await now(frame).locator('.q').evaluate((q, x) => q.append(' ', Object.assign(document.createElement('i'), { textContent: x, style: 'display: inline-block' })), what);
    assert.deepEqual(await adrift(), [], 'whatever kind of box it is');
    await now(frame).locator('.opt').nth(1).click();
    await press(frame);
    await button('Need a hint?').click();
    await button('Show answer').click();
    await now(frame).getByText('Notes on the wrong answers').click();
    assert.deepEqual(await adrift(), [], 'the reason, the hint, the answer and the notes');
    await press(frame);
    const gaps = await now(frame).locator('.q').evaluate((q) => [...q.children].slice(1).map((part, k) => part.getBoundingClientRect().top - q.children[k].getBoundingClientRect().bottom));
    assert.deepEqual([await adrift(), gaps], [[], [12, 12]], 'round a program');
    await jump(frame, 'work');
    await now(frame).locator('.answer').fill('4');
    await press(frame);
    await button('Need a hint?').click();
    await button('Show solution').click();
    assert.deepEqual(await adrift(), [], 'a problem, its reason, hint and solution');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a number and its unit are on one line at every width, in every text of a step; its words are as the lesson has them, and a word that a number counts goes on the next line', { timeout: 120000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const says = (what) => `${what} an axon rests at −70 mV and gets to −40 mV by 3 pushes or 12 pushes, a bag of 503 g is 10 % off at 20 °C, and a rate is 4.0 µM/s: 2.5 × 4.0 = 10 µM/s or more.`;
    const UNITS = ['mV', 'g', '%', '°C', 'µM/s'];
    const [options, why] = [[says('Here'), says('There')], [null, says('No, as')]];
    const blocks = [
      { type: 'note', id: 'read', title: says('Read how').slice(0, 76), text: says('At first'), sources: [1] },
      { type: 'compare', id: 'both', title: 'Both', columns: ['Now', 'Then'], rows: [{ aspect: 'Rest', cells: [says('Now'), says('Then')] }], sources: [1] },
      { type: 'quiz', id: 'pick', title: 'Pick', sources: [1], questions: [{ kind: 'choice', q: says('Look:'), options, answer: 0, why, hint: says('A hint:'), because: says('Because') }] },
    ];
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson: { ...base.lesson, blocks } } });
    await opened(frame);
    await jump(frame, 'pick');
    await now(frame).locator('.opt').nth(1).click();
    await press(frame);
    await now(frame).getByRole('button', { name: 'Need a hint?', exact: true }).click();
    let apart = 0; // how often a line ends between a number and what it only counts
    for (let width = 390; width >= 320; width -= 10) {
      await setWidth(tab, frame, width);
      for (const id of ['read', 'both', 'pick']) {
        await jump(frame, id);
        const lines = [];
        for (const part of await now(frame).locator(':is(h2 .words, .body p, td, .opt, .comment p):visible').all()) lines.push(...(await linesOf(part)));
        const starts = lines.filter((line, k) => k && UNITS.includes(line.split(' ')[0].replace(/[.,:]$/, '')) && /\d$/.test(lines[k - 1]));
        assert.deepEqual(starts, [], `${id} at ${width}px: ${JSON.stringify(lines)}`);
        apart += lines.filter((line, k) => k && line.startsWith('pushes') && /\d$/.test(lines[k - 1])).length;
        assert.equal(await spillPast(now(frame).locator('.cell')), 0, `${id}, inside the card at ${width}px`);
      }
    }
    assert.ok(apart > 0);
    await jump(frame, 'read');
    // What is copied is the page's own selection.
    const copied = await now(frame).locator('.body p').evaluate((p) => {
      getSelection().selectAllChildren(p);
      return getSelection().toString();
    });
    assert.equal(copied, says('At first'));
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a short piece of code in a sentence is on one line, with the full stop after it; a longer one goes on to the next line', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const [SHORT, LONG] = [['n == 0', 'no more dolls', 'if n > 0:', 'a/b', 'x if x else None'], 'print("no more dolls are left")'];
    const text = `In \`doll(0)\`, ${SHORT.map((code) => `it reads \`${code}\`, or \`${code}\`.`).join(' Now ')} The last line is \`${LONG}\`, and one step out it is \`${LONG}\` again.`;
    const touched = 'عند `n - 2`، ثم `k / 2`؟ כאשר ב-`n == 0`. 打印`a / b`。回到（`n - 3`）再来「`x / y`」，`c / d`（对）。जब `n - 4`। On the `n - 5`th call, „`n - 6`“.';
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson: { ...base.lesson, blocks: [{ type: 'note', id: 'codes', title: 'Code in a sentence', text, sources: [1] }, { type: 'note', id: 'touched', title: 'What touches it', text: touched, sources: [1] }] } } });
    await opened(frame);
    await jump(frame, 'codes');
    let broken = 0;
    for (const width of [760, 430, 412, 390, 375, 360, 345, 330, 320]) {
      await setWidth(tab, frame, width);
      const lines = await linesOf(now(frame).locator('.body'));
      const said = `${width}px: ${JSON.stringify(lines)}`;
      const count = (words) => lines.filter((line) => line.includes(words)).length;
      for (const code of SHORT) assert.ok(count(`${code},`) >= 1 && count(`${code}.`) >= 1, `“${code}” is whole at ${said}`);
      if (width >= 390 && count(LONG) < 2) broken += 1; // it would fit a line of its own there
      assert.equal(await spillPast(now(frame).locator('.cell')), 0, `inside the card at ${width}px`);
    }
    assert.ok(broken > 0, 'the long one fills the line and goes on');
    // What stands right against it is in its box, in other scripts too.
    await jump(frame, 'touched');
    assert.deepEqual(await now(frame).locator('.body .formula').allTextContents(), ['n - 2،', 'k / 2؟', 'ב-n == 0.', 'a / b。', '（n - 3）', '「x / y」，', 'c / d', 'n - 4।', 'n - 5th', '„n - 6“.']);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a bracket stays whole in the name of a step where that goes on to a second line, on the opening card, in Contents and in the recap; and the colon after a wrong answer stands at its end', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const title = 'So which one is P(sick | positive) and not its other way round?';
    const wrong = 'P(positive | sick) = P(sick) × P(sick | positive) ÷ P(positive)';
    const quiz = { type: 'quiz', id: 'pick', title, sources: [1], questions: [{ kind: 'choice', q: 'Which of them is it?', options: ['The first one', wrong, 'P(sick)'], answer: 0, why: [null, 'It is turned round.', 'That is the prior.'] }] };
    const blocks = [quiz, { type: 'note', id: 'later', title, text: 'Read it.', sources: [1] }];
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson: { ...base.lesson, blocks } } });
    await opened(frame);
    // Each of these names takes more than one line at some width, and none is cut.
    const names = async (all, where, narrowest = 320) => {
      let most = 0;
      for (const width of [390, 375, 360, 345, 330, 320].filter((w) => w >= narrowest)) {
        await setWidth(tab, frame, width);
        for (const name of await all.all()) {
          const lines = await linesOf(name);
          assert.ok(lines.some((line) => line.includes('P(sick | positive)')), `${where} at ${width}px: ${JSON.stringify(lines)}`);
          most = Math.max(most, lines.length);
        }
      }
      assert.ok(most > 1, where);
    };
    await names(now(frame).locator('.plan .t'), 'the opening card');
    await jump(frame, 'pick');
    for (const k of [1, 2]) {
      await now(frame).locator('.opt').nth(k).click();
      await press(frame);
      if (k === 1) await press(frame); // Try again
    }
    await now(frame).getByText('Notes on the wrong answers').click();
    const reason = await linesOf(now(frame).locator('.comment li').first());
    assert.ok(reason.length > 2 && !reason.some((line) => line.startsWith(':')), JSON.stringify(reason));
    await frame.locator('#segs').click();
    await frame.locator('#map-list [data-step="recap"]').click();
    await names(now(frame).locator('.look-again .t'), 'the recap', 360); // under that the bracket is longer than the line beside the mark
    await frame.locator('#segs').click();
    await names(frame.locator('#map-list :is([data-step="pick"], [data-step="later"]) .t'), 'Contents');
    // Where a name has one line, as from 600px on, it is cut at its end.
    await setWidth(tab, frame, 620);
    await frame.locator('#map-btn').click();
    const cut = await frame.locator('#chips :is([data-step="pick"], [data-step="later"]) .t').evaluateAll((all) => all.map((t) => [t.scrollWidth > t.clientWidth, t.offsetHeight < 30]));
    assert.deepEqual(cut, blocks.map(() => [true, true]));
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone a table’s columns are as wide as what they hold: “Up” and “Down” take no room from the names; and a table that is too wide says that it goes on, and scrolls to its end', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const base = results.quicksort.result.structuredContent;
    const shifts = {
      type: 'compare', id: 'shifts', title: 'All four shifts', sources: [1], columns: ['Price', 'Quantity', 'At the old price'],
      rows: [
        { aspect: 'Supply shifts left (a crop fails)', cells: ['Up', 'Down', 'Too little for sale: a shortage'] },
        { aspect: 'Supply shifts right (a big harvest)', cells: ['Down', 'Up', 'Too much for sale: a surplus'] },
        { aspect: 'Demand shifts right (it comes into fashion)', cells: ['Up', 'Up', 'Too little for sale: a shortage'] },
      ],
    };
    const sorts = { type: 'compare', id: 'sorts', title: 'Four sorts', sources: [1], columns: ['Quicksort', 'Merge sort', 'Heapsort', 'Insertion sort'], rows: [{ aspect: 'On a list that is in order', cells: ['far more comparisons', 'about the same number', 'about the same number', 'one for each number'] }] };
    const chances = {
      type: 'compare', id: 'chances', title: 'Two chances', sources: [1], columns: ['P(positive | sick)', 'P(sick | positive)'],
      rows: [
        { aspect: 'Read it aloud', cells: ['The chance of a positive, given that you are sick', 'The chance that you are sick, given a positive'] },
        { aspect: 'Answer', cells: ['18 ÷ 20 = 90%', '18 ÷ 116 = about 16%'] },
      ],
    };
    const sums = { type: 'compare', id: 'sums', title: 'In chances', sources: [1], columns: ['Sick', 'Healthy', 'All'], rows: [{ aspect: 'Positive', cells: ['P(sick) × P(positive | sick) = 0.018', 'P(healthy) × P(positive | healthy) = 0.098', 'P(positive) = 0.018 + 0.098 = 0.116'] }] };
    await bridge.sendToolResult({ ...results.quicksort.result, structuredContent: { ...base, lesson: { ...base.lesson, blocks: [shifts, sorts, chances, sums] } } });
    await opened(frame);
    await press(frame);
    const table = () =>
      now(frame).locator('.table-scroll').evaluate((box) => {
        const note = box.previousElementSibling;
        const widths = [...box.querySelectorAll('tbody tr:first-child > *')].map((cell) => Math.round(cell.getBoundingClientRect().width));
        return { fits: box.scrollWidth <= box.clientWidth, widths, says: note?.getClientRects().length ? note.textContent : '' };
      });
    for (const width of [390, 360]) {
      await setWidth(tab, frame, width);
      const { fits, widths, says } = await table();
      assert.deepEqual([fits, says], [true, ''], `all four columns fit at ${width}px: ${widths}`);
      const [names, price, quantity, old] = widths;
      assert.ok(price < 80 && quantity < 85 && names > quantity + 15 && names >= old - 5, `the names have the room at ${width}px: ${widths}`);
      assert.deepEqual(await brokenWords(now(frame).locator('.table-scroll')), []);
    }
    await jump(frame, sorts.id);
    await setWidth(tab, frame, 390);
    const wide = await table();
    assert.deepEqual([wide.fits, wide.says], [false, 'Scroll the table sideways to see the rest.']);
    assert.ok(wide.widths.every((w) => w >= 110), `room for a few words in each: ${wide.widths}`);
    // It scrolls to its last column, and stays where it is as the room for it changes. How much is left to scroll there, and
    // whether its edge still fades.
    const scrolled = (to) =>
      now(frame).locator('.table-scroll').evaluate(async (box, left) => {
        if (left !== null) box.scrollLeft = left;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
        return { at: box.scrollLeft, left: Math.round(box.scrollWidth - box.clientWidth - box.scrollLeft), fades: box.classList.contains('more') };
      }, to);
    const start = await scrolled(0);
    assert.ok(start.left > 100 && start.fades, JSON.stringify(start));
    const end = await scrolled(9999);
    assert.deepEqual([end.left, end.fades], [0, false], 'its last column is reached');
    await setWidth(tab, frame, 380);
    assert.equal((await scrolled(null)).at, end.at, 'a narrower frame leaves it there');
    await setWidth(tab, frame, 760);
    assert.deepEqual([(await table()).fits, (await table()).says], [true, ''], 'in the chat it fits, and says nothing');
    // A bracket stays whole where the table fits so, and where it scrolls anyway; else it breaks, and the table fits.
    const cells = async () => (await Promise.all((await now(frame).locator('.table-scroll :is(th, td)').all()).map(linesOf))).flat();
    const heads = ['P(positive | sick)', 'P(sick | positive)'];
    await jump(frame, chances.id);
    for (const [width, whole] of [[760, true], [390, true], [340, false]]) {
      await setWidth(tab, frame, width);
      assert.ok((await table()).fits, `${width}px`);
      const lines = await cells();
      assert.deepEqual(heads.map((head) => lines.includes(head)), [whole, whole], `${width}px: ${JSON.stringify(lines)}`);
    }
    await jump(frame, sums.id);
    await setWidth(tab, frame, 390);
    assert.equal((await table()).fits, false);
    for (const line of await cells()) assert.equal(line.split('(').length, line.split(')').length, line);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The open step's diagram as the student sees it: how wide it and its column are, each label's text and the size it
// shows at in px, whether every part and label is inside the drawing and the card, and labels that overlap. Waits a
// frame first: a diagram fits its column when it is first laid out, before it is painted.
const diagram = (frame) =>
  frame.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const svg = document.querySelector('.step[data-state="now"] svg.doodle');
    const box = svg.getBoundingClientRect();
    const card = svg.closest('.cell').getBoundingClientRect();
    const labels = [...svg.querySelectorAll('.label')].map((g) => {
      const t = g.querySelector('text');
      return { on: g.dataset.label, text: [...t.children].map((line) => line.textContent).join(' '), px: t.getScreenCTM().a * parseFloat(getComputedStyle(t).fontSize), rect: t.getBoundingClientRect() };
    });
    const within = (r, o) => r.left >= o.left - 0.5 && r.right <= o.right + 0.5 && r.top >= o.top - 0.5 && r.bottom <= o.bottom + 0.5;
    const parts = [...svg.querySelectorAll('.shape, .label')].map((g) => g.getBoundingClientRect());
    const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return {
      width: Math.round(box.width),
      column: svg.parentElement.clientWidth,
      labels: labels.map(({ on, text, px }) => ({ on, text, px: Math.round(px * 10) / 10 })),
      inView: parts.every((r) => within(r, box)) && box.left >= card.left && box.right <= card.right,
      overlaps: labels.flatMap((a, i) => labels.slice(i + 1).filter((b) => meet(a.rect, b.rect)).map((b) => `${a.on}/${b.on}`)),
    };
  });

test('on a phone diagram labels show at the size of the page’s small text, 14px, with every part in view; in the label quiz the numbers stay the question', { timeout: 60000 }, async () => {
  for (const [lesson, ids] of [['python', ['indexes', 'alias']], ['balisong-y2k', ['parts', 'check']]]) {
    const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
    try {
      await pythonLoading(tab);
      await phone(tab);
      const { result } = lesson === 'python' ? python : results[lesson];
      await bridge.sendToolResult(result);
      await opened(frame);
      for (const id of ids) {
        await jump(frame, id);
        const block = result.structuredContent.lesson.blocks.find((b) => b.id === id);
        const q = block.type === 'quiz' ? block.questions.find((x) => x.kind === 'label') : null;
        // The label question is the quiz's last: skip to it.
        if (q) while (!(await now(frame).locator('.label-picks').count())) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
        const drawn = await diagram(frame);
        const where = `${lesson} ${id}: ${JSON.stringify(drawn.labels)}`;
        assert.ok(drawn.labels.length > 0, where);
        for (const l of drawn.labels) assert.equal(l.px, 14, `${where}: "${l.text}" shows at ${l.px}px`);
        assert.ok(drawn.inView, `${where}: a part is out of view`);
        assert.deepEqual(drawn.overlaps, [], where);
        if (q) {
          // The parts asked about show their numbers, not their names.
          const shown = Object.fromEntries(drawn.labels.map((l) => [l.on, l.text]));
          assert.deepEqual(q.targets.map((t) => shown[t]), q.targets.map((_, k) => String(k + 1)), where);
          const names = result.structuredContent.lesson.blocks.find((b) => b.id === q.diagram).labels.filter((l) => q.targets.includes(l.on)).map((l) => l.text);
          const text = await now(frame).locator('svg.doodle').evaluate((svg) => [svg.getAttribute('aria-label'), ...[...svg.querySelectorAll('tspan')].map((line) => line.textContent)].join(' '));
          assert.deepEqual(names.filter((n) => text.includes(n)), [], `${where}: a name asked for is shown, or said`);
        }
        if (id === 'parts') await shoot(tab, frame, 'robust-diagram-phone');
      }
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('a diagram fits again when the frame changes width, and keeps what it lights up', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    // Without the 3D model in the steps card, the card shows its diagram and lights each step's parts.
    const base = results['balisong-y2k'].result.structuredContent;
    const lesson = structuredClone(base.lesson);
    for (const s of lesson.blocks.find((b) => b.id === 'how').items) {
      delete s.rig;
      delete s.t;
    }
    await bridge.sendToolResult({ ...results['balisong-y2k'].result, structuredContent: { ...base, lesson } });
    await opened(frame);
    await jump(frame, 'how');
    const lit = () => frame.evaluate(() => [...document.querySelectorAll('.step[data-state="now"] svg.doodle .lit')].map((g) => g.dataset.shape ?? g.dataset.label));
    await now(frame).locator('.step-list button').nth(1).click();
    // Beside the steps in a wide frame, over them on a phone, and back: the drawing is as wide as its column, or as its
    // height lets it be, its labels keep their size, and what the step lit stays lit.
    const fits = async (why) => {
      const drawn = await until(() => diagram(frame), (d) => d.width <= d.column && d.inView, why);
      for (const l of drawn.labels) assert.equal(l.px, 14, `${why}: "${l.text}" at ${l.px}px`);
      assert.deepEqual(drawn.overlaps, [], why);
      return { lit: await lit(), text: drawn.labels.map((l) => `${l.on}: ${l.text}`).sort(), width: drawn.width };
    };
    const wide = await fits('in the wide frame');
    assert.ok(wide.lit.length > 0, 'the step lights its parts');
    await phone(tab);
    await until(() => diagram(frame), (d) => d.width !== wide.width, 'the drawing for the phone');
    const narrow = await fits('on a phone');
    assert.deepEqual([narrow.lit, narrow.text], [wide.lit, wide.text], 'the same labels, and the same parts lit, after the redraw');
    await phone(tab, 760);
    await until(() => diagram(frame), (d) => d.width === wide.width, 'the drawing for the wide frame');
    assert.deepEqual(await fits('in the wide frame again'), wide);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
