// node --test page-tests/host-map.js
//
// The lesson shows its structure: a "Next" line on the open card, a heading that names each step, the steps as a
// list to jump from (on the opening card, in the outline beside the cards, and behind the bar's segments on a phone),
// and a test path that goes from check to check. page-tests/host-outline.js has the outline at each width.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, client, load, openHost as open, until, now, label, press, opened, shoot, at, toQuestions, back, setWidth, nextLine } from './harness.js';

useHost();

// The stand-in host, failing fast when something the test waits for never shows.
async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

// The frame's width, as a chat column or a phone would give it.
const width = (tab, px) => tab.evaluate((w) => (document.getElementById('f').style.width = `${w}px`), px);
const withLesson = (lesson) => ({ ...results.quicksort.result, structuredContent: { ...results.quicksort.result.structuredContent, lesson } });
// A list's rows as the student reads them: the mark, the number and how its ring is coloured, the name, the line that
// says what the step is for, and how it went. A part the row does not show is null. called: the row's name for a screen
// reader.
const rows = (frame, list) =>
  frame.locator(`${list} button`).evaluateAll((all) => {
    const shows = (e) => Boolean(e) && e.getClientRects().length > 0;
    const text = (e) => (shows(e) ? e.innerText : null);
    return all.map((b) => ({
      mark: shows(b.querySelector('.mk')) ? b.querySelector('.mk').className.replace(/^mk\s*/, '') : null,
      n: text(b.querySelector('.n')) ?? '',
      ring: b.querySelector('.n')?.className.replace(/^n\s*/, '') ?? '',
      name: b.querySelector('.t').textContent,
      summary: text(b.querySelector('.s')),
      said: text(b.querySelector('.o')),
      called: b.getAttribute('aria-label'),
      here: b.getAttribute('aria-current') === 'step',
    }));
  });
// The opening card's list: each step's number, name and mark (null for none), whether it shows, what its name says to a
// screen reader, and its tooltip: what the step is for, then how it went.
const plan = (frame) =>
  now(frame).locator('.plan button').evaluateAll((all) =>
    all.map((b) => ({ n: b.querySelector('.n').textContent, name: b.querySelector('.t').textContent, mark: b.querySelector('.disc')?.className.replace(/^disc\s*/, '') ?? null, shows: b.getClientRects().length > 0, called: b.getAttribute('aria-label'), full: b.title.split('\n') })),
  );
// Each chip's state, as its class says ('' for the step you are on).
const chips = (frame) => frame.locator('.chip').evaluateAll((all) => all.map((c) => c.className.replace(/^chip\s*/, '')));
// The open card's heading: the line over it (null where there is none), the step's number and its name.
const heading = (frame) =>
  now(frame).locator('.card-title').evaluate((title) => {
    const over = title.querySelector('.eyebrow');
    return { over: over.getClientRects().length ? over.textContent.replace(/\s+/g, ' ').trim() : null, n: title.querySelector('h2 .n')?.textContent ?? null, name: title.querySelector('h2 .words').textContent };
  });
// Answers the open problem right.
async function solve(frame, problem) {
  await now(frame).locator('.answer').fill(problem.kind === 'number' ? String(problem.answer) : problem.accept[0]);
  await press(frame);
  await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the problem marked right');
}
// Answers the open question wrong twice: not quite, then the answer shown.
async function missTwice(frame, q) {
  const wrong = q.answer === 0 ? 1 : 0;
  await now(frame).locator('.opt').nth(wrong).click();
  await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
  assert.equal(await label(frame), 'Try again');
  await press(frame);
  await now(frame).locator('.opt').nth(wrong).click();
  await press(frame);
  assert.match(await now(frame).locator('.band').textContent(), /The answer is/);
}

test('the open card says what comes next, at every width with no outline beside it: the next step, then the review or the recap; not while a question is open or missed', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    // The opening card lists the steps itself.
    assert.equal(await nextLine(frame), null, 'no Next line on the opening card');
    await press(frame);
    assert.equal(await nextLine(frame), `Next 2 ${blocks[1].title}`);
    await shoot(tab, frame, 'map-next');
    await press(frame);
    assert.equal(await at(frame), `step-${blocks[1].id}`);
    for (const px of [390, 560, 720, 1000]) {
      await setWidth(tab, frame, px);
      assert.equal(await nextLine(frame), `Next 3 ${blocks[2].title}`, `the Next line at ${px}px`);
    }
    await setWidth(tab, frame, 1050);
    assert.equal(await nextLine(frame), null, 'none from 1050px, where the outline is open beside the card');
    await frame.locator('#map-btn').click();
    assert.equal(await nextLine(frame), `Next 3 ${blocks[2].title}`, 'back with the outline folded');
    await frame.locator('#map-btn').click();
    await setWidth(tab, frame, 760);

    // The last block names the recap, once its problems are answered: a later step's name can give an answer away.
    const { problems } = blocks.at(-1);
    await frame.locator('.chip').nth(blocks.length).click();
    assert.equal(await at(frame), `step-${blocks.at(-1).id}`);
    for (const p of problems) {
      assert.equal(await nextLine(frame), null, 'a problem is open');
      await solve(frame, p);
      if (p !== problems.at(-1)) await press(frame);
    }
    assert.equal(await nextLine(frame), 'Next Recap');

    // A question that is missed keeps it back too, until it is right or its answer shows. Then the last block names the
    // review instead.
    await frame.locator('.chip').nth(3).click();
    const [q] = blocks[2].questions;
    await now(frame).locator('.opt').nth(q.answer === 0 ? 1 : 0).click();
    assert.equal(await nextLine(frame), null, 'an answer picked');
    await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Not quite/.test(t), 'a miss');
    assert.equal(await nextLine(frame), null, 'the question missed');
    await press(frame);
    await now(frame).locator('.opt').nth(q.answer).click();
    await press(frame);
    assert.equal(await nextLine(frame), `Next 4 ${blocks[3].title}`);
    await frame.locator('.chip').nth(blocks.length).click();
    assert.equal(await nextLine(frame), 'Next Review what you missed');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a skip on the last block puts the review next, as a miss does', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    assert.ok(blocks.at(-1).problems.length > 1, 'a practice with more than one problem');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame);
    // Straight to the last block: nothing missed or skipped on the way.
    await frame.locator('.chip').nth(blocks.length).click();
    assert.equal(await at(frame), `step-${blocks.at(-1).id}`);
    const { problems } = blocks.at(-1);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.match(await now(frame).locator('.body .eyebrow').first().textContent(), /^Problem 2 of/, 'on to the next problem, in the same card');
    for (const p of problems.slice(1)) {
      await solve(frame, p);
      if (p !== problems.at(-1)) await press(frame);
    }
    assert.equal(await nextLine(frame), 'Next Review what you missed');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the steps as a list: buttons on the opening card, and an outline that shows every step with its mark and how it went', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);

    // The opening card's list, there from the start: a button for each step, with what it is for in its tooltip, and
    // nothing yet on how it went; one opens that step.
    assert.deepEqual(await plan(frame), blocks.map((b, k) => ({ n: String(k + 1), name: b.title, mark: null, shows: true, called: `Step ${k + 1}: ${b.title}`, full: [b.summary] })));
    await now(frame).locator('.plan button').nth(quiz - 1).click();
    assert.equal(await at(frame), `step-${blocks[quiz - 1].id}`);
    assert.ok(await frame.locator('#bar').isVisible(), 'full screen and settings, once started');
    assert.ok(await frame.locator('#ol-box').isVisible(), 'and the outline of steps');

    // Some results: the quiz missed, a practice problem right.
    await press(frame);
    await missTwice(frame, blocks[quiz].questions[0]);
    while ((await at(frame)) !== 'step-practice') await press(frame); // on past the comparison, to the practice
    await now(frame).locator('.answer').fill('15');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'practice marked right');

    // The outline's button opens it beside the card, in a chat wide enough for the outline and a 520px card: every
    // step, its number coloured as the strip had it, and its mark.
    await tab.setViewportSize({ width: 1280, height: 1000 });
    await setWidth(tab, frame, 930);
    const toggle = frame.locator('#map-btn');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    const numbers = (await chips(frame)).map((c) => c || 'now');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    assert.ok(await frame.locator('#step-map').isVisible(), 'the rows show');
    assert.ok(await now(frame).isVisible(), 'beside the card, which stays');
    assert.equal(await frame.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', 'focus on the step you are on');
    const list = await rows(frame, '#step-map');
    const names = await frame.evaluate((ids) => ids.map((id) => document.querySelector(`#step-${id} h2 .words`).textContent), blocks.map((b) => b.id));
    assert.deepEqual(list.map((r) => r.name), ['Goal', ...names, 'Recap'], 'the goal, each step and the recap');
    assert.deepEqual(list.map((r) => r.ring), numbers, 'each number coloured as the strip had it');
    assert.deepEqual(list.map((r) => r.mark), numbers.map((state) => (state === 'ok' || state === 'miss' || state === 'unsure' ? state : null)), 'and a mark on each step that has one');
    assert.deepEqual(list.map((r) => r.here), list.map((_, j) => j === blocks.length), 'the step you are on');
    // Under its name, a row says how its step went where there is a result to tell: here, the quiz that was missed.
    const missed = '0 of 1 right first time · 1 back in Review';
    assert.equal(list[quiz + 1].mark, 'miss');
    assert.equal(list[quiz + 1].said, missed);
    // A step with nothing marked in it leaves it to its mark: the words are in the row's name, for a screen reader.
    assert.equal(list[quiz].said, null, 'the run, walked past');
    assert.equal(list[quiz].called, `${quiz}. ${names[quiz - 1]}, not run yet`);
    assert.equal(list[1].said, null, 'a step not opened yet');
    assert.equal(list[1].called, `1. ${names[0]}, not started`);
    assert.equal(list.at(-2).said, 'you are here');
    assert.equal(list.at(-1).said, 'next, after the review', 'where Continue goes');
    await shoot(tab, frame, 'map');

    // A row opens its step, and the outline stays; the same button folds it again.
    await frame.locator('#step-map button').nth(2).click();
    assert.equal(await at(frame), `step-${blocks[1].id}`);
    assert.ok(await frame.locator('#step-map').isVisible(), 'still open beside the card');
    await toggle.click();
    assert.ok(await frame.locator('#step-map').isHidden(), 'the same button folds it');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await frame.evaluate(() => document.activeElement.id), 'map-btn', 'focus stays on the button');

    // Back on the opening card, its list shows the marks too, where the numbers have one: red for the quiz missed, grey
    // for the step read, none for what was not tried. The tooltips say how each step went.
    await frame.locator('.chip').first().click();
    const again = await plan(frame);
    assert.deepEqual(again.map((r) => r.mark), [null, null, 'wrong', 'done', null]);
    assert.deepEqual((await chips(frame)).slice(1, -1), ['todo', 'todo', 'miss', 'ok', 'todo'], 'the marks the numbers have');
    assert.deepEqual(again.map((r) => r.called), blocks.map((b, k) => `Step ${k + 1}: ${b.title}${['', '', ', not quite', ', done', ''][k]}`));
    assert.deepEqual(again.map((r) => r.full), ['not started', 'not run yet', missed, 'read', '1 of 2 tried · 1 right first time'].map((went, k) => [blocks[k].summary, went]), 'what each is for, and how each went');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('every step has one heading, its number and a name for what it is about, with no line over it to say so again', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    for (const b of lesson.blocks) delete b.title;
    lesson.blocks.find((b) => b.type === 'note').text = 'Pick a pivot (here, the last item), move everything smaller than it to its left, and put the pivot just after them.';
    lesson.blocks.find((b) => b.type === 'compare').title = 'Compare';
    // More untitled notes. A long first sentence is named by its first part, up to a bracket, a dash, a semicolon or a
    // comma that joins two clauses, else by its first words and "…". A hyphen is a minus there, not a dash, and code,
    // brackets and "e.g." are kept whole.
    const named = [
      ['Set i to -1 before the loop, then walk j from lo to hi, swapping as you go.', 'Set i to -1 before the loop'],
      ['Use x - 1 as the new index each time you go round the loop.', 'Use x - 1 as the new index each time you go…'],
      ['Python counts from 0 and negative indexes like -1 count back from the end.', 'Python counts from 0 and negative indexes like…'],
      ['Use hi - lo + 1 as the length of the part you are sorting now.', 'Use hi - lo + 1 as the length of the part you…'],
      ['Call `range(0, 10)` to get the numbers from 0 up to 9, one at a time.', 'Call range(0, 10) to get the numbers from 0 up…'],
      ['Sorting [3, 1, 2] gives [1, 2, 3] and leaves the first list as it was.', 'Sorting [3, 1, 2] gives [1, 2, 3] and leaves…'],
      ['Pick a small item, e.g. the first, as the pivot and move the rest around it.', 'Pick a small item, e.g. the first, as the…'],
      ['In Python, a list keeps its items in the order you put them in.', 'In Python, a list keeps its items in the order…'],
      ['A Python list, also called an array, keeps its items in the order you put them in.', 'A Python list'],
      ['Remember: a list keeps its items in the order you put them in.', 'Remember: a list keeps its items in the order…'],
      ['Pick a pivot—any item will do—and move the smaller items to its left.', 'Pick a pivot'],
      ['The pivot is — after one pass — in its final place in the list.', 'The pivot is — after one pass — in its final…'],
    ];
    lesson.blocks.push(...named.map(([text], i) => ({ type: 'note', id: `named-${i}`, text, sources: [1] })));
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    await press(frame);
    const shown = [];
    for (const k of lesson.blocks.keys()) {
      if (k) await frame.locator('.chip').nth(k + 1).click();
      assert.equal(await now(frame).locator('h2').count(), 1);
      shown.push(await heading(frame));
    }
    const names = ['Pick a pivot', 'Watch it run', 'Quiz', 'Compare', 'Practice', ...named.map(([, name]) => name)];
    assert.deepEqual(shown, names.map((name, k) => ({ over: null, n: String(k + 1), name })));
    // The Steps list names them the same way.
    await frame.locator('#map-btn').click();
    const listed = (await rows(frame, '#step-map')).map((r) => r.name);
    assert.deepEqual(listed.slice(6, -1), named.map(([, name]) => name));
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a review card says which of them it is, over the number and name of the step its question came from', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const practice = blocks.findIndex((b) => b.type === 'practice');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await toQuestions(frame);
    const skip = () => now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    for (const _ of [...blocks[quiz].questions, ...blocks[practice].problems]) await skip();
    assert.equal(await at(frame), `step-${blocks[quiz].id}-0-review`);
    assert.deepEqual(await heading(frame), { over: 'Review 1 of 3 · Predict', n: String(quiz + 1), name: blocks[quiz].title });
    await skip();
    assert.equal(await at(frame), `step-${blocks[practice].id}-0-review`);
    assert.deepEqual(await heading(frame), { over: 'Review 2 of 3', n: String(practice + 1), name: blocks[practice].title });
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone the step bar is a thin bar with a segment for every step, and a tap on it opens the list', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
  try {
    const { args, result } = results.quicksort;
    const blocks = result.structuredContent.lesson.blocks;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await width(tab, 390);
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    // Read and watch, miss the quiz, then on to the comparison.
    while ((await at(frame)) !== `step-${blocks[quiz].id}`) await press(frame);
    await missTwice(frame, blocks[quiz].questions[0]);
    await press(frame);
    assert.equal(await at(frame), `step-${blocks[quiz + 1].id}`);

    const bar = await frame.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const segs = document.getElementById('segs');
      const track = [...segs.querySelectorAll('.seg-step')];
      const nav = document.getElementById('bar');
      return {
        chips: document.getElementById('chips').offsetParent !== null,
        steps: document.getElementById('map-btn').offsetParent !== null,
        segs: segs.offsetParent !== null,
        name: segs.getAttribute('aria-label'),
        states: track.map((s) => s.className.replace(/^seg-step\s*/, '').replace(/\s*end$/, '')),
        inside: track.every((s) => box(s).width > 0 && box(s).left >= box(segs).left && box(s).right <= box(segs).right),
        fits: box(nav).right <= document.documentElement.clientWidth && nav.scrollWidth <= nav.clientWidth,
      };
    });
    assert.deepEqual(
      { chips: bar.chips, steps: bar.steps, segs: bar.segs, name: bar.name, inside: bar.inside, fits: bar.fits },
      { chips: false, steps: false, segs: true, name: 'Steps', inside: true, fits: true },
      'segments in place of the chips, every one in view',
    );
    // The run was walked past without its practice: not tried.
    assert.deepEqual(bar.states, ['ok', 'ok', 'todo', 'miss', 'now', 'todo', 'todo'], 'one segment per step, coloured by how it went');
    await shoot(tab, frame, 'map-phone');

    // A tap opens the list; a row opens its step.
    await frame.locator('#segs').click();
    assert.equal(await frame.locator('#segs').getAttribute('aria-expanded'), 'true');
    assert.equal((await rows(frame, '#step-map')).length, blocks.length + 2);
    await shoot(tab, frame, 'map-phone-list');
    await frame.locator('#step-map button').nth(quiz + 1).click();
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    assert.ok(await frame.locator('#step-map').isHidden());
    assert.equal(await frame.locator('#segs').getAttribute('aria-expanded'), 'false');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('on a phone the bar holds every step, however many: 20 steps from 360 down to 300px, beside the fullscreen button', { timeout: 60000 }, async () => {
  // python-basics without its code blocks (they would fetch Python from the internet), with two of its problems asked
  // twice, its 10 questions and problems skipped: 8 steps, 10 review cards, the goal and the recap.
  const ex = await load('python-basics');
  const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
  const blocks0 = ex.lesson.blocks.filter((b) => b.type !== 'code');
  const lesson = { ...ex.lesson, blocks: blocks0.map((b) => (b.type === 'practice' ? { ...b, problems: [...b.problems, ...b.problems.slice(0, 2)] } : b)) };
  const args = { research: saved.structuredContent.research, lesson };
  const taught = await client.callTool({ name: 'teach', arguments: args });
  assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
  try {
    const blocks = lesson.blocks;
    const checks = blocks.filter((b) => b.type === 'quiz' || b.type === 'practice');
    const items = checks.reduce((n, b) => n + (b.questions ?? b.problems).length, 0);
    assert.equal(blocks.length + 2 + items, 20);
    await width(tab, 360);
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(taught);
    await opened(frame);
    await press(frame);
    // Every question and problem skipped, and the cards after them: each question and problem comes back on a review
    // card, before the recap.
    const openRow = async (row) => {
      await frame.locator('#segs').click();
      await row(frame.locator('#step-map button')).click();
    };
    for (const b of checks) {
      if ((await at(frame)) !== `step-${b.id}`) await openRow((all) => all.nth(blocks.indexOf(b) + 1));
      for (const _ of b.questions ?? b.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    }
    assert.equal(await at(frame), `step-${blocks.at(-1).id}`, 'on to the last step');
    await now(frame).getByRole('button', { name: 'Skip the cards' }).click();
    assert.equal(await at(frame), `step-${checks[0].id}-0-review`);

    // Every segment inside the bar and clear of the › button, and the open one easy to see: on a review card, where it
    // sits among the others, then on the recap, the dot at the end.
    const bar = () =>
      frame.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        const segs = box(document.getElementById('segs'));
        const onward = box(document.getElementById('onward'));
        const track = [...document.querySelectorAll('#seg-track .seg-step')];
        const open = box(track.find((s) => s.classList.contains('now')));
        return {
          steps: track.length,
          full: document.getElementById('full-btn').offsetParent !== null,
          out: track.map(box).filter((s) => !(s.width > 0 && s.left >= segs.left && s.right <= segs.right && s.right <= onward.left)).length,
          open: open.width >= 4,
        };
      });
    const fits = { steps: 20, full: true, out: 0, open: true };
    for (const px of [360, 320, 300]) {
      await width(tab, px);
      assert.deepEqual(await bar(), fits, `the bar at ${px}px, on a review card`);
    }
    await width(tab, 320);
    await shoot(tab, frame, 'map-phone-20');
    await openRow((all) => all.last());
    assert.equal(await at(frame), 'step-recap');
    assert.deepEqual(await bar(), fits, 'the bar at 320px, on the recap');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// How an element's colour stands out from what is behind it, as WCAG counts contrast: the background colours from the
// page down to the element, laid one over the other (background images are left out).
const contrast = (frame, selector) =>
  frame.evaluate((sel) => {
    const parse = (s) => {
      if (!/^(rgba?\(|color\(srgb )/.test(s)) throw new Error(`a colour this test cannot read: ${s}`);
      const n = s.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
      return s.startsWith('color') ? [n[0], n[1], n[2], n[3] ?? 1] : [n[0] / 255, n[1] / 255, n[2] / 255, n[3] ?? 1];
    };
    const over = ([r, g, b, a], under) => [r, g, b].map((v, i) => v * a + under[i] * (1 - a));
    const lum = (c) => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
    const e = document.querySelector(sel);
    if (!e) throw new Error(`nothing shows ${sel}`);
    const chain = [];
    for (let n = e; n; n = n.parentElement) chain.unshift(n);
    const bg = chain.reduce((under, n) => over(parse(getComputedStyle(n).backgroundColor), under), [1, 1, 1]);
    const [hi, lo] = [lum(over(parse(getComputedStyle(e).color), bg)), lum(bg)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }, selector);

test('the Next line, the outline and a phone’s list of steps read clearly in every style, light and dark', { timeout: 180000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { displayMode: 'fullscreen', availableDisplayModes: ['inline', 'fullscreen'] });
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    // Step 1 read, the run walked past, a miss on step 3, and on to step 4: every mark but the amber one.
    for (const _ of [1, 2, 3]) await press(frame);
    await now(frame).locator('.opt').nth(1).click();
    await now(frame).getByRole('button', { name: 'Think so', exact: true }).click();
    await frame.locator('.chip').nth(4).click();
    // Text needs 4.5:1, a mark 3:1. At 760px the Next line shows with the strip of numbers; at 620px the outline opens
    // over the card, with the summaries; at 390px the bar's segments open the list.
    const strip = [
      ['the Next line', '#next', 4.5],
      ['the next step’s number and name in it', '#next b', 4.5],
      ['the button that opens the outline', '#map-btn', 3],
      ['the number of the step you are on', '#chips [aria-current="step"]', 4.5],
      ['the number of a step done', '#chips .chip.ok', 4.5],
      ['the number of a step missed', '#chips .chip.miss', 4.5],
      ['the number of a step not tried', '#chips .chip.todo', 4.5],
    ];
    const open = [
      ['the outline’s heading', '.ol-title', 4.5],
      ['the button that folds it', '#map-btn', 3],
      ['the number of the step you are on', '#step-map [aria-current="step"] .n', 4.5],
      ['its name', '#step-map [aria-current="step"] .t', 4.5],
      ['its summary', '#step-map [aria-current="step"] .s', 4.5],
      ['its "you are here"', '#step-map [aria-current="step"] .o', 4.5],
      ['the number of an earlier step', '#step-map li:nth-child(2) .n', 4.5],
      ['its name', '#step-map li:nth-child(2) .t', 4.5],
      ['its summary', '#step-map li:nth-child(2) .s', 4.5],
      ['its mark', '#step-map li:nth-child(2) .mk', 3],
      ['the number of a step missed', '#step-map .n.miss', 4.5],
      ['its mark', '#step-map .mk.miss', 3],
      ['how it went, under its line', '#step-map .went .o', 4.5],
      ['the "next" of the step Continue goes to', '#step-map .upnext .o', 4.5],
    ];
    const phone = [
      ['the open segments button', '#segs', 3],
      ['the number of the step you are on', '#step-map [aria-current="step"] .n', 4.5],
      ['its arrow', '#step-map [aria-current="step"] .mk', 3],
      ['its summary', '#step-map [aria-current="step"] .s', 4.5],
      ['its "you are here"', '#step-map [aria-current="step"] .o', 4.5],
      ['the number of an earlier step', '#step-map li:nth-child(2) .n', 4.5],
      ['its summary', '#step-map li:nth-child(2) .s', 4.5],
      ['how that step went', '#step-map li:nth-child(2) .o', 4.5],
    ];
    const styles = await frame.locator('input[name="style"]').evaluateAll((all) => all.map((o) => o.value));
    const low = [];
    for (const style of styles) {
      for (const look of ['paper', 'dark']) {
        await frame.evaluate(([s, l]) => {
          for (const pick of [`input[name="style"][value="${s}"]`, `input[name="look"][value="${l}"]`]) {
            const radio = document.querySelector(pick);
            radio.checked = true;
            radio.dispatchEvent(new Event('change'));
          }
        }, [style, look]);
        const measure = async (parts) => {
          for (const [what, selector, min] of parts) {
            assert.ok(await frame.locator(selector).first().isVisible(), `${style}, ${look}: ${what} shows`);
            const c = await contrast(frame, selector);
            if (c < min) low.push(`${style}, ${look}: ${what}, ${c.toFixed(2)}:1`);
          }
        };
        for (const [px, toggle, shut, parts] of [[760, '#map-btn', strip, null], [620, '#map-btn', null, open], [390, '#segs', null, phone]]) {
          await setWidth(tab, frame, px);
          assert.match(await nextLine(frame), /^Next 5 /, `the Next line shows at ${px}px`);
          if (shut) await measure(shut);
          if (!parts) continue;
          await frame.locator(toggle).click();
          await measure(parts);
          await frame.locator(toggle).click();
        }
      }
    }
    assert.deepEqual(styles, ['claude', 'paper', 'bold']);
    assert.deepEqual(low, []);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('test me: it opens on the first check, Continue goes on to the next check (a run opens on its practice), then the review and the recap', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    // An idea, a check, a run (its practice is a check), an idea, and a last check: the test path skips the ideas.
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    const by = (type) => lesson.blocks.find((b) => b.type === type);
    lesson.blocks = [by('note'), by('quiz'), by('algorithm'), by('compare'), by('practice')];
    lesson.blocks.forEach((b, k) => (b.title = `Step ${k + 1} title`));
    const [idea, check, run, compare, practice] = lesson.blocks;
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    await now(frame).getByRole('button', { name: 'Test me first' }).click();
    assert.equal(await at(frame), `step-${check.id}`);
    await now(frame).locator('.opt').nth(check.questions[0].answer).click();
    await now(frame).getByRole('button', { name: 'Sure', exact: true }).click();
    assert.equal(await nextLine(frame), `Next 3 ${run.title}`);
    await press(frame);
    // The run opens on its practice, with the run above it: the question in view, the answer box ready.
    assert.equal(await at(frame), `step-${run.id}`, 'on to the run, a check');
    await practiceInView(tab, frame);
    assert.equal(await label(frame), 'Check');
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${practice.id}`, 'Continue skips the teaching');

    // The outline's numbers still go to the step beside this one; Continue there goes on to the next check.
    await back(frame);
    assert.equal(await at(frame), `step-${compare.id}`);
    await back(frame);
    assert.equal(await at(frame), `step-${run.id}`);
    // Its practice is still open, Check waiting for an answer. Missed twice, its answer shows, and Continue and the Next
    // line go on to the next check.
    assert.equal(await nextLine(frame), null);
    // An array of the size it asks for, with one number all through: not the answer.
    const array = (await now(frame).locator('.algo-practice .q').textContent()).match(/\[([\d, ]+)\]/)[1].split(', ');
    const miss = async (number) => {
      await now(frame).locator('.algo-practice .answer').fill(array.fill(number).join(', '));
      await press(frame);
    };
    await miss(0);
    assert.equal(await label(frame), 'Try again');
    assert.equal(await nextLine(frame), null);
    await press(frame);
    await miss(1);
    assert.match(await now(frame).locator('.band').textContent(), /The answer is/);
    assert.equal(await nextLine(frame), `Next 5 ${practice.title}`, 'the Next line follows the test path');
    await press(frame);
    assert.equal(await at(frame), `step-${practice.id}`);

    // After the last check, the misses come back (the run's practice first, as in the lesson), then the recap.
    for (const _ of practice.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${run.id}-0-review`);
    await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), `step-${practice.id}-0-review`);
    for (const _ of practice.problems) await now(frame).getByRole('button', { name: 'Skip', exact: true }).click();
    assert.equal(await at(frame), 'step-recap');

    // Start is the whole path again, every step in order.
    await frame.locator('.chip').first().click();
    await press(frame);
    assert.equal(await at(frame), `step-${idea.id}`);
    await press(frame);
    assert.equal(await at(frame), `step-${check.id}`);
    assert.equal(await label(frame), 'Continue', 'answered before');
    await press(frame);
    assert.equal(await at(frame), `step-${run.id}`);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

// The open run's practice: open, its question wholly in the tab's view, and the keyboard in its answer box.
async function practiceInView(tab, frame) {
  const q = now(frame).locator('.algo-practice .q');
  await until(() => q.isVisible(), Boolean, 'the practice open');
  await until(
    async () => {
      const r = await q.boundingBox();
      return r && r.y >= 0 && r.y + r.height <= tab.viewportSize().height;
    },
    Boolean,
    'the practice question in view',
  );
  assert.ok(await frame.evaluate(() => document.activeElement?.matches('.algo-practice input')), 'the keyboard in the answer box');
}

test('test me opens a run on its practice even when the run was opened before, in a chat that caps the frame', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } }, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], containerDimensions: { maxHeight: 600 } });
  try {
    await tab.setViewportSize({ width: 800, height: 600 });
    const { args, result } = results.quicksort;
    const run = result.structuredContent.lesson.blocks.find((b) => b.type === 'algorithm');
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    // The normal path first: the run opens on the run, its practice closed.
    while ((await at(frame)) !== `step-${run.id}`) await press(frame);
    assert.ok(await now(frame).locator('.algo-practice').isHidden(), 'the run first, on the normal path');
    // Back to the goal, then test me: the run is the first check, and now it opens on its practice.
    await frame.locator('.chip').first().click();
    await now(frame).getByRole('button', { name: 'Test me first' }).click();
    assert.equal(await at(frame), `step-${run.id}`);
    await practiceInView(tab, frame);
    assert.equal(await label(frame), 'Check');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('the numbers for the goal and the recap are named for what they open', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame);
    // Each shows a flag (the strip has no room for a word), and has the name its row and its card have.
    const recap = frame.locator('.chip').last();
    assert.equal((await recap.textContent()).trim(), '');
    assert.equal(await recap.locator('svg').count(), 1);
    assert.equal(await recap.getAttribute('aria-label'), 'Recap, not started');
    assert.equal(await recap.getAttribute('title'), 'Recap');
    assert.equal(await frame.getByRole('button', { name: /^Recap/ }).count(), 1, 'found by its name');
    assert.equal(await frame.locator('.chip').first().getAttribute('aria-label'), 'Goal, done');
    await recap.click();
    assert.deepEqual(await heading(frame), { over: null, n: null, name: 'Recap' });
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
