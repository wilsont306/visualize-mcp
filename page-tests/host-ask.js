// node --test page-tests/host-ask.js
//
// Ask opens a short list of questions to tap, at the end of the card's section, over its buttons: first the one for
// where the student is (a hint on a check, why after a miss), which the keyboard starts on, so Enter sends it; then the
// lesson's own for the step (a block's "ask"); then the page's for the kind of step and what the student has done there.
// A second press on Ask, which reads Close while the list is open, closes it. One tap sends one message, which says the
// lesson, the step and what the student did, so it stands on its own in the chat. The list fits the frame under the
// chat's height cap and on a phone, and never lies over the step or moves the question.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost as open, until, now, press, opened, shoot, at, toStep, onward, hostColours, checkAs } from './harness.js';

useHost();

// The stand-in host, failing fast when something the test waits for never shows.
async function openHost(...args) {
  const host = await open(...args);
  host.tab.setDefaultTimeout(10000);
  return host;
}

const BOTH = { message: { text: {} }, updateModelContext: { text: {} } };
const FULL = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };
const CHECK = 'Check the chat. Send it there if Claude asks.';
const FOOT = 'The answer comes in the chat. Ask anything else there.';
const NAME = 'Ask about this step';
const HINT = 'Can you give me a hint?';
const SAY = 'Can you say the question another way?';
// The one wish in the list, and what goes to the chat for it.
const FIVE = 'Explain it like I’m 5';
const FIVE_SENT = `${FIVE} with a new comparison, not one from the lesson.`;
const TEST = 'Can you test me on this?';
const TEST_SENT = `${TEST} Please make it a mock exam of 10 new questions at my level (use the exam tool with the same research, or the practice tool if you don’t have it).`;
const NEEDED = 'Which idea do I need here?';
const SIMILAR = 'Can you show me a similar example?';
const IDEA = 'Can you explain the idea behind this?';

// Claude's look: the style variables its design guidelines list, each as [light, dark], passed as Claude passes them.
const TOKENS = {
  '--color-background-primary': ['#FFFFFF', '#30302E'],
  '--color-background-secondary': ['#F5F4ED', '#262624'],
  '--color-background-tertiary': ['#FAF9F5', '#141413'],
  '--color-text-primary': ['#141413', '#FAF9F5'],
  '--color-text-secondary': ['#3D3D3A', '#C2C0B6'],
  '--color-text-tertiary': ['#73726C', '#9C9A92'],
  '--color-border-primary': ['rgba(31, 30, 29, 0.4)', 'rgba(222, 220, 209, 0.4)'],
  '--color-border-secondary': ['rgba(31, 30, 29, 0.3)', 'rgba(222, 220, 209, 0.3)'],
  '--color-border-tertiary': ['rgba(31, 30, 29, 0.15)', 'rgba(222, 220, 209, 0.15)'],
  '--color-ring-primary': ['rgba(20, 20, 19, 0.7)', 'rgba(250, 249, 245, 0.7)'],
};
const claude = (theme) => ({ theme, styles: { variables: Object.fromEntries(Object.entries(TOKENS).map(([k, [light, dark]]) => [k, `light-dark(${light}, ${dark})`])) } });
// The chat around the frame, which the page lets show through: painted, so a screenshot shows the lesson as it sits.
const CHAT = { dark: '#181818', light: '#FAF9F5' };
const inChat = (tab, theme) => tab.evaluate((bg) => (document.body.style.background = bg), CHAT[theme]);

const teach = async (bridge, name = 'quicksort') => {
  await bridge.sendToolInput({ arguments: results[name].args });
  await bridge.sendToolResult(results[name].result);
};
// The structured content of an example the harness does not teach, as teach would send it (no photos).
async function taught(name) {
  const ex = await load(name);
  const r = ex.research;
  return { content: [{ type: 'text', text: `Lesson: ${ex.lesson.topic}` }], structuredContent: { brief: { topic: r.topic, kind: r.kind, sources: r.sources, references: r.references ?? [], safety: r.safety ?? [] }, lesson: ex.lesson, media: {} } };
}
const withLesson = (lesson) => ({ ...results.quicksort.result, structuredContent: { ...results.quicksort.result.structuredContent, lesson } });
// The open card's list of questions, and its questions as the student reads them.
const list = (frame) => now(frame).locator('.ask-list');
const questions = (frame) => list(frame).locator('button > span:first-child').allTextContents();
// Presses Ask on the open card and gives the questions its list shows.
async function ask(frame) {
  await frame.locator('#ask-btn').click();
  await list(frame).waitFor();
  return questions(frame);
}
// What the note about the last question says, once it shows (null until then): the only sign on the page that the
// question went to the chat.
const note = async (frame) => ((await frame.locator('#tutor-note').isVisible()) ? frame.locator('#tutor-note').textContent() : null);
// Taps a question in the open list and gives the one message it sent.
async function tap(frame, seen, words) {
  const before = seen.messages.length;
  await list(frame).getByText(words, { exact: true }).click(); // the question as it reads; a formula in it is a box of its own
  await until(() => note(frame), (t) => t === CHECK, `the note after “${words}”`);
  assert.equal(seen.messages.length, before + 1, 'one tap, one message');
  assert.ok(await list(frame).isHidden(), 'the list closes');
  assert.equal(await now(frame).locator('.foot + #tutor').count(), 1, 'what happened to it shows where the list was, over the card’s buttons');
  return seen.messages.at(-1);
}
// How a message from a step starts.
const from = (k, n, block, topic) => `I’m on step ${k} of ${n}, “${block.title}”, in the lesson “${topic}”.`;
// A message that stands on its own in the chat: it starts with where the student is, ends on its question, has no
// JSON in it, and is well under the 8,000 characters Claude takes.
function assertStands(m, start) {
  assert.ok(m.startsWith(start), `${m}\n  should start: ${start}`);
  if (!m.endsWith(` ${FIVE_SENT}`) && !m.includes(` ${TEST_SENT}`)) assert.match(m, /\?( A hint first, please\.)?$/, `it ends on its question: ${m}`);
  assert.doesNotMatch(m, /JSON|\{"|"\w+":|undefined|\[object/, `no JSON: ${m}`);
  assert.ok(m.length < 4000, `well under 8,000 characters: ${m.length}`);
}

test('Ask opens a list that fits the step: the opening card, a reading step, the algorithm run, a quiz before and after a miss, the recap and a code step, with the lesson’s own questions where the block has them', { timeout: 120000 }, async () => {
  // In Claude's dark look, for the screenshot.
  const { tab, frame, bridge, seen } = await openHost(BOTH, { displayMode: 'inline', availableDisplayModes: ['inline'], ...claude('dark') });
  try {
    await inChat(tab, 'dark');
    const { topic, goal, blocks } = results.quicksort.result.structuredContent.lesson;
    const [idea, run, check] = blocks;
    const n = blocks.length;
    const q = check.questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    assert.ok(idea.ask.length === 2 && run.ask.length === 1 && check.ask.length === 2, 'the example gives questions on these steps');
    await teach(bridge);
    await opened(frame);

    // The opening card: about the goal. The list names itself, Ask says it is open and that a press closes it, and a line
    // says where anything else goes.
    const button = frame.locator('#ask-btn');
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.equal(await button.getAttribute('aria-label'), NAME);
    assert.equal((await button.innerText()).trim(), 'Ask');
    assert.deepEqual(await ask(frame), ['Can you explain this goal?', 'What should I know before I start?', 'Why is this worth learning?']);
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    assert.equal(await button.getAttribute('aria-controls'), await list(frame).getAttribute('id'));
    assert.deepEqual([(await button.innerText()).trim(), await button.getAttribute('aria-label')], ['Close', 'Close the questions'], 'open, Ask says what a press of it does');
    assert.equal(await now(frame).getByRole('group', { name: 'Questions to ask' }).count(), 1, 'the list has a name');
    assert.equal(await list(frame).locator('.small-note').textContent(), FOOT);
    assert.equal(await list(frame).locator('.eyebrow').textContent(), 'Ask');
    assert.equal(await list(frame).locator('input, textarea').count(), 0, 'no box to type in: Claude’s own takes anything else');
    assert.deepEqual(seen.messages, [], 'opening the list sends nothing');
    assert.equal(await tap(frame, seen, 'What should I know before I start?'), `I’m starting the lesson “${topic}”. Its goal is “${goal}” What should I know before I start?`);
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.deepEqual([(await button.innerText()).trim(), await button.getAttribute('aria-label')], ['Ask', NAME]);

    // A reading step: the lesson's own two come after the first.
    await press(frame);
    assert.equal(await at(frame), `step-${idea.id}`);
    assert.deepEqual(await ask(frame), [FIVE, ...idea.ask, 'Can you give me an example?']);
    assert.equal(await tap(frame, seen, idea.ask[0]), `${from(1, n, idea, topic)} ${idea.ask[0]}`);

    // The algorithm run: what to watch for before it starts, then the move on screen. Its own question has code in it.
    await frame.locator('.chip').nth(2).click();
    assert.equal(await at(frame), `step-${run.id}`);
    const own = run.ask[0].replace(/`/g, '');
    assert.deepEqual(await ask(frame), ['What should I watch for here?', own, FIVE, 'Where is this used?']);
    assert.equal(await list(frame).locator('code').textContent(), 'i', 'code in a question shows as code');
    await now(frame).getByRole('heading').first().click();
    assert.ok(await list(frame).isHidden(), 'a press elsewhere closes the list');
    assert.ok(await now(frame).locator('.algo-note').textContent().then((t) => t.startsWith('Press Next move')), 'and does nothing else');
    await ask(frame);
    await now(frame).getByRole('button', { name: 'Next move' }).click();
    assert.ok(await list(frame).isHidden(), 'the main button makes its move at that press, and the list closes');
    assert.deepEqual(await ask(frame), ['Why does it make this move?', own, FIVE, 'What should I watch for here?']);
    const move = await tap(frame, seen, 'Why does it make this move?');
    assertStands(move, from(2, n, run, topic));
    assert.match(move, new RegExp(`The quicksort run on ${run.input.join(', ')} is at move 1 of \\d+\\. It says “[^”]+” Why does it make this move\\?$`));
    await ask(frame);
    assert.ok((await tap(frame, seen, own)).endsWith(` ${run.ask[0]}`), 'its own question goes as the lesson wrote it');
    // Its practice has an answer to give: a hint first, and the lesson's own wait. Ask is far above it at the top of the
    // card, so the questions name the practice problem.
    await now(frame).getByRole('button', { name: 'Try one yourself' }).click();
    const named = ['Can you give me a hint for the practice problem?', 'Can you say the practice problem another way?', 'Which idea do I need for the practice problem?'];
    assert.deepEqual(await ask(frame), named);
    const problem = await now(frame).locator('.algo-practice .q').textContent();
    assert.equal(await tap(frame, seen, named[0]), `${from(2, n, run, topic)} The practice problem is “${problem}” I haven’t answered it yet. ${named[0]}`);

    // A quiz before an answer: a hint first, and nothing that could give the answer away.
    await frame.locator('.chip').nth(3).click();
    assert.equal(await at(frame), `step-${check.id}`);
    assert.deepEqual(await ask(frame), [HINT, SAY, NEEDED]);
    const asked = `${from(3, n, check, topic)} The question is “${q.q}”`;
    assert.equal(await tap(frame, seen, HINT), `${asked} I haven’t answered it yet. ${HINT}`);
    // After a miss, with a try left: why, with a hint first. The card has a hint of its own to press, so the list has none.
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
    assert.deepEqual(await ask(frame), ['Why is my answer wrong?', SIMILAR, NEEDED]);
    await settled(tab, frame, seen);
    await shoot(tab, frame, 'ask');
    const missed = await tap(frame, seen, 'Why is my answer wrong?');
    assert.equal(missed, `${asked} I answered “${q.options[wrong]}”, but it wasn’t right. Why is my answer wrong? A hint first, please.`);
    assertStands(missed, from(3, n, check, topic));
    // Once the answer is on the card, the lesson's own questions join, and the answer goes with the message.
    await press(frame);
    await now(frame).locator('.opt').nth(wrong).click();
    await press(frame);
    assert.deepEqual(await now(frame).locator('.band .band-h').allTextContents(), ['Not quite', 'The answer']);
    assert.deepEqual(await ask(frame), ['Why is my answer wrong?', ...check.ask, IDEA]);
    assert.equal(await tap(frame, seen, check.ask[0]), `${asked} I answered “${q.options[wrong]}”, but it wasn’t right. The answer was “${q.options[q.answer]}”. ${check.ask[0]}`);

    // The recap: a question to check the lesson, and what was missed. Not every step was opened, nor every check
    // answered: the student is at the recap, not done.
    await frame.locator('.chip').last().click();
    assert.equal(await at(frame), 'step-recap');
    assert.deepEqual(await ask(frame), ['Can you test me on this?', 'Can you go over what I got wrong?', 'What should I learn next?', 'Where is this used in real life?']);
    assert.equal(
      await tap(frame, seen, 'Can you go over what I got wrong?'),
      `I’m at the recap of the lesson “${topic}”. Here are my results. 0 of 1 question right first time. I still have to put right step 3, “${check.title}”. Can you go over what I got wrong?`,
    );
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }

  // A code step (Python is not loaded here: Ask does not need it): a hint first, and the lesson's own wait for the
  // answer.
  const code = await openHost(BOTH);
  try {
    await code.tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
    const result = await taught('python-basics');
    const { topic, blocks } = result.structuredContent.lesson;
    const predict = blocks.find((b) => b.id === 'predict-list');
    const modify = blocks.find((b) => b.id === 'squares');
    assert.ok(predict.ask.length && modify.ask.length, 'the example gives questions on these steps');
    await code.bridge.sendToolResult(result);
    await opened(code.frame);
    await press(code.frame);
    await code.frame.locator('.chip').nth(blocks.indexOf(predict) + 1).click();
    assert.deepEqual(await ask(code.frame), [HINT, 'Which line should I look at first?']);
    assert.equal(await tap(code.frame, code.seen, HINT), `${from(blocks.indexOf(predict) + 1, blocks.length, predict, topic)} The code exercise is “${predict.prompt}” Here is the code.\n\`\`\`python\n${predict.code}\n\`\`\`\nI haven’t run it yet. ${HINT}`);
    await code.frame.locator('.chip').nth(blocks.indexOf(modify) + 1).click();
    assert.deepEqual(await ask(code.frame), [HINT, 'What is wrong with my code?', 'Can you say the task another way?']);
    const mine = await tap(code.frame, code.seen, 'What is wrong with my code?');
    assertStands(mine, from(blocks.indexOf(modify) + 1, blocks.length, modify, topic));
    assert.ok(mine.endsWith(` The code exercise is “${modify.prompt}” Here is my code.\n\`\`\`python\n${modify.code}\n\`\`\`\nWhat is wrong with my code? A hint first, please.`), mine);
    // Nothing went wrong but the Python download this test blocks.
    assert.deepEqual(code.seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
  } finally {
    await code.tab.close();
  }
});

test('the list follows what the student has done: the how-to step in play and the count of tries, the stage picked, the card in play, a question in the review', { timeout: 120000 }, async () => {
  // How-to steps: the step in play, then the count once Try it fell short.
  const skill = await openHost(BOTH);
  try {
    const { topic, blocks } = results['balisong-y2k'].result.structuredContent.lesson;
    const how = blocks.find((b) => b.type === 'steps');
    const k = blocks.indexOf(how) + 1;
    const start = from(k, blocks.length, how, topic);
    await teach(skill.bridge, 'balisong-y2k');
    await opened(skill.frame);
    await press(skill.frame);
    await skill.frame.locator('.chip').nth(k).click();
    assert.equal(await at(skill.frame), `step-${how.id}`);
    assert.deepEqual(await ask(skill.frame), [FIVE, ...how.ask, 'What is the most common mistake here?']);
    assert.equal(await tap(skill.frame, skill.seen, FIVE), `${start} I’m at part 1 of ${how.items.length} there, “${how.items[0].text}” ${FIVE_SENT}`);
    await press(skill.frame);
    await ask(skill.frame);
    assert.equal(await tap(skill.frame, skill.seen, how.ask[0]), `${start} I’m at part 2 of ${how.items.length} there, “${how.items[1].text}” ${how.ask[0]}`);
    for (let i = 2; i < how.items.length; i++) await press(skill.frame);
    await press(skill.frame); // Try it
    assert.deepEqual(await ask(skill.frame), ['How do I know I did it right?', ...how.ask, 'What is the most common mistake here?']);
    assert.equal(await tap(skill.frame, skill.seen, 'How do I know I did it right?'), `${start} I’m about to do it ${how.tries.count} times. My target is ${how.tries.target}. How do I know I did it right?`);
    const short = how.tries.target - 2;
    await now(skill.frame).locator('.try-it input').fill(String(short));
    await press(skill.frame);
    assert.match(await now(skill.frame).locator('.band').textContent(), /Not yet at your target/);
    assert.deepEqual(await ask(skill.frame), ['How can I make more tries work?', ...how.ask, 'What is the most common mistake here?']);
    assert.equal(
      await tap(skill.frame, skill.seen, 'How can I make more tries work?'),
      `${start} I did it ${how.tries.count} times and ${short} worked. My target is ${how.tries.target}. How can I make more tries work?`,
    );
    // Back on the step where it went wrong: the count, and that step.
    await now(skill.frame).locator('.went-wrong button').nth(2).click();
    await ask(skill.frame);
    assert.equal(
      await tap(skill.frame, skill.seen, 'What is the most common mistake here?'),
      `${start} I did it ${how.tries.count} times and ${short} worked. My target is ${how.tries.target}. I’m at part 3 of ${how.items.length} there, “${how.items[2].text}” What is the most common mistake here?`,
    );
    assert.deepEqual(skill.seen.errors, []);
  } finally {
    await skill.tab.close();
  }

  // A cycle's stage once one is picked, and the flashcard in play: a hint before it is turned, its answer after.
  const py = await openHost(BOTH);
  try {
    await py.tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
    const result = await taught('python-basics');
    const { topic, blocks } = result.structuredContent.lesson;
    const loop = blocks.find((b) => b.type === 'cycle');
    const cards = blocks.find((b) => b.type === 'flashcards');
    const where = (b) => from(blocks.indexOf(b) + 1, blocks.length, b, topic);
    await py.bridge.sendToolResult(result);
    await opened(py.frame);
    await press(py.frame);
    await toStep(py.frame, blocks.indexOf(loop) + 1);
    assert.deepEqual(await ask(py.frame), [FIVE, ...loop.ask, 'Why does it happen in this order?', 'What happens if one stage is missing?']);
    assert.equal(await tap(py.frame, py.seen, 'Why does it happen in this order?'), `${where(loop)} Why does it happen in this order?`);
    await now(py.frame).locator('.stage-card').nth(1).click();
    await ask(py.frame);
    assert.equal(await tap(py.frame, py.seen, 'Why does it happen in this order?'), `${where(loop)} I’m looking at stage 2, “${loop.stages[1].name}”. Why does it happen in this order?`);

    await toStep(py.frame, blocks.indexOf(cards) + 1);
    const [card] = cards.cards;
    assert.deepEqual(await ask(py.frame), [HINT, 'How can I remember these?']);
    assert.equal(await tap(py.frame, py.seen, HINT), `${where(cards)} The card says “${card.front}” I haven’t turned it over yet. ${HINT}`);
    await press(py.frame); // Show the back
    assert.deepEqual(await ask(py.frame), ['Can you explain this answer?', 'How can I remember this one?', 'Can you quiz me another way?']);
    assert.equal(await tap(py.frame, py.seen, 'How can I remember this one?'), `${where(cards)} The card says “${card.front}” Its back says “${card.back}”. How can I remember this one?`);
    assert.deepEqual(py.seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
  } finally {
    await py.tab.close();
  }

  // A review card: the question as the review asks it, a hint first, and the step it came from. The lesson's own
  // questions stay with that step.
  const review = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const check = blocks.find((b) => b.type === 'quiz');
    const q = check.questions[0];
    const wrong = q.answer === 0 ? 1 : 0;
    await teach(review.bridge);
    await opened(review.frame);
    await press(review.frame);
    await review.frame.locator('.chip').nth(blocks.indexOf(check) + 1).click();
    // Missed twice, so the answer is shown and the question comes back in the review.
    await now(review.frame).locator('.opt').nth(wrong).click();
    await press(review.frame);
    await press(review.frame);
    await now(review.frame).locator('.opt').nth(wrong).click();
    await press(review.frame);
    assert.deepEqual(await now(review.frame).locator('.band .band-h').allTextContents(), ['Not quite', 'The answer']);
    await review.frame.locator('.chip').last().click();
    await review.frame.locator('.chip').nth(blocks.length + 1).click();
    assert.equal(await at(review.frame), `step-${check.id}-0-review`);
    assert.deepEqual(await ask(review.frame), [HINT, SAY, NEEDED]);
    assert.equal(
      await tap(review.frame, review.seen, HINT),
      `I’m reviewing step ${blocks.indexOf(check) + 1} of ${blocks.length}, “${check.title}”, in the lesson “${topic}”. I’m going over a question I missed. The question is “${q.again.q}” I haven’t answered it yet. ${HINT}`,
    );
    assert.deepEqual(review.seen.errors, []);
  } finally {
    await review.tab.close();
  }
});

test('every question of every list, on every step of the three examples, sends one message that stands on its own', { timeout: 240000 }, async () => {
  for (const name of ['quicksort', 'balisong-y2k', 'python-basics']) {
    const { tab, frame, bridge, seen } = await openHost(BOTH);
    try {
      await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
      const result = name === 'python-basics' ? await taught(name) : results[name].result;
      const { topic, blocks } = result.structuredContent.lesson;
      await bridge.sendToolResult(result);
      await opened(frame);
      // Every question in the open card's list, each from a fresh opening of it.
      const each = async (start, what) => {
        const shown = await ask(frame);
        assert.ok(shown.length >= 1 && shown.length <= 4, `${what}: ${shown.length} questions`);
        assert.equal(new Set(shown).size, shown.length, `${what}: each question once`);
        for (const [i, words] of shown.entries()) {
          if (i > 0) assert.deepEqual(await ask(frame), shown, `${what}: the same list each time it opens`);
          const m = await tap(frame, seen, words);
          assertStands(m, start);
          if (words === FIVE) assert.ok(m.endsWith(` ${FIVE_SENT}`), `${what}: ${m}`);
          else if (words === TEST) assert.ok(m.endsWith(` ${TEST_SENT}`), `${what}: ${m}`);
          else assert.match(m.replace(/`/g, ''), new RegExp(`${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( A hint first, please\\.)?$`), `${what}: it ends on “${words}”`);
        }
        return shown;
      };
      await each(`I’m starting the lesson “${topic}”.`, `${name}, the opening card`);
      await press(frame);
      for (const [k, b] of blocks.entries()) {
        await frame.locator('.chip').nth(k + 1).click();
        assert.equal(await at(frame), `step-${b.id}`);
        const shown = await each(from(k + 1, blocks.length, b, topic), `${name}, step ${k + 1} (${b.type})`);
        // The lesson's own are all there, unless the step has an answer still to give.
        const open = ['quiz', 'practice', 'code'].includes(b.type) && b.task !== 'run';
        assert.deepEqual(shown.filter((q) => (b.ask ?? []).map((x) => x.replace(/`/g, '')).includes(q)), open ? [] : (b.ask ?? []).map((x) => x.replace(/`/g, '')), `${name}, step ${k + 1}: the lesson’s own`);
      }
      await frame.locator('.chip').last().click();
      assert.equal(await at(frame), 'step-recap');
      await each(`I’m at the recap of the lesson “${topic}”.`, `${name}, the recap`);
      // Nothing went wrong but the Python download this test blocks.
      assert.deepEqual(seen.errors.filter((e) => !(name === 'python-basics' && /^Failed to load resource/.test(e))), []);
    } finally {
      await tab.close();
    }
  }
});

test('on a step with several problems, the lesson’s own questions wait until every one has its answer on the card', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    const practice = lesson.blocks.find((b) => b.type === 'practice');
    const [first, second] = practice.problems;
    assert.equal(practice.problems.length, 2);
    practice.ask = ['Is there a formula for the number of comparisons?'];
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    await press(frame);
    await frame.locator('.chip').nth(lesson.blocks.indexOf(practice) + 1).click();
    const start = from(lesson.blocks.indexOf(practice) + 1, lesson.blocks.length, practice, lesson.topic);

    // The first problem, answered right: its own "why" now, but the lesson's question could lean on the second.
    assert.deepEqual(await ask(frame), [HINT, SAY, NEEDED]);
    await now(frame).locator('.answer').fill(String(first.answer));
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Correct/.test(t), 'the first problem marked right');
    assert.deepEqual(await ask(frame), ['Why is that the right answer?', 'Can you ask me a harder one like this?', IDEA]);
    assert.equal(await tap(frame, seen, 'Why is that the right answer?'), `${start} Problem 1 of 2 is “${first.q}” I answered “${first.answer}” and it was right. Why is that the right answer?`);

    // The second, missed and then shown: with every answer out, the lesson's question joins.
    await press(frame);
    assert.deepEqual(await ask(frame), [HINT, SAY, NEEDED]);
    await now(frame).locator('.answer').fill('no idea');
    await press(frame);
    await until(() => now(frame).locator('.band').textContent(), (t) => /^Not quite/.test(t), 'the second problem missed');
    assert.deepEqual(await ask(frame), ['Why is my answer wrong?', SIMILAR, NEEDED], 'a try is left: nothing that leans on the answer');
    await frame.locator('#ask-btn').click(); // a second press closes the list
    await now(frame).getByRole('button', { name: 'Need a hint?' }).click();
    await now(frame).getByRole('button', { name: 'Show solution' }).click();
    assert.deepEqual(await ask(frame), ['Why is my answer wrong?', ...practice.ask, IDEA, 'Can you ask me another one like this?']);
    assert.equal(
      await tap(frame, seen, practice.ask[0]),
      `${start} Problem 2 of 2 is “${second.q}” I answered “no idea”, but it wasn’t right. The answer was “${second.accept[0]}”. ${practice.ask[0]}`,
    );
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a step that could not be shown: Ask offers to be walked through it', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    // The 3D scene fails to build: a fault in the block's own code, not a missing WebGL.
    await frame.evaluate(() => {
      THREE.Scene = function () {
        throw new Error('test: the scene could not be built');
      };
    });
    const { topic, blocks } = results['balisong-y2k'].result.structuredContent.lesson;
    const move = blocks.find((b) => b.type === 'rig');
    await teach(bridge, 'balisong-y2k');
    await opened(frame);
    await press(frame);
    await frame.locator('.chip').nth(blocks.indexOf(move) + 1).click();
    assert.match(await now(frame).locator('.left-out').textContent(), /couldn’t be shown on this page/);
    assert.deepEqual(await ask(frame), ['Can you walk me through this step?']);
    assert.equal(await tap(frame, seen, 'Can you walk me through this step?'), `${from(blocks.indexOf(move) + 1, blocks.length, move, topic)} It couldn’t be shown on my screen. Can you walk me through this step?`);
    assert.ok(seen.errors.length > 0 && seen.errors.every((e) => /test: the scene could not be built/.test(e)), seen.errors.join('\n'));
  } finally {
    await tab.close();
  }
});

test('Enter sends the first question; a second press on Ask closes the list; Esc closes it and gives the keyboard back to Ask; a held key sends nothing', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { topic, blocks } = results.quicksort.result.structuredContent.lesson;
    const [idea] = blocks;
    const first = `${from(1, blocks.length, idea, topic)} ${FIVE_SENT}`;
    await teach(bridge);
    await opened(frame);
    await press(frame);
    const button = frame.locator('#ask-btn');
    const focused = () => frame.evaluate(() => {
      const e = document.activeElement;
      return e.classList.contains('ask') ? 'Ask' : e.closest('.ask-list') ? `question ${[...e.closest('.ask-list').querySelectorAll('button')].indexOf(e) + 1}` : e.tagName;
    });

    // By keyboard: Enter on Ask opens the list on its first question; Enter again sends it.
    await button.focus();
    await tab.keyboard.press('Enter');
    await list(frame).waitFor();
    assert.equal(await focused(), 'question 1', 'the keyboard is on the first question');
    assert.equal(await now(frame).locator('.kbd:visible').count(), 0, 'no ↵ on a question, nor on the main button while the list is open');
    assert.deepEqual(seen.messages, []);
    await tab.keyboard.press('Enter');
    await until(() => seen.messages, (m) => m.length === 1, 'the first question');
    assert.equal(seen.messages[0], first);
    assert.ok(await list(frame).isHidden());
    assert.equal(await focused(), 'Ask', 'the keyboard goes back to Ask');
    await until(() => note(frame), (t) => t === CHECK, 'the note');

    // Ask pressed twice: the list opens, then closes, and nothing is sent.
    await button.click();
    assert.ok(await frame.locator('#tutor').isHidden(), 'what happened to the last question gives way to the list');
    await button.click();
    assert.ok(await list(frame).isHidden(), 'a second press closes the list');
    assert.equal(seen.messages.length, 1, 'and sends nothing');

    // Tab moves through the questions; Esc closes the list and Ask has the keyboard again. Nothing is sent.
    await button.click();
    await tab.keyboard.press('Tab');
    assert.equal(await focused(), 'question 2');
    await tab.keyboard.press('Escape');
    assert.ok(await list(frame).isHidden(), 'Esc closes it');
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.equal(await focused(), 'Ask');

    // A key held down on Ask opens the list, and sends nothing.
    await tab.keyboard.down('Enter');
    await tab.keyboard.down('Enter');
    await tab.keyboard.down('Enter');
    await tab.keyboard.up('Enter');
    assert.ok(await list(frame).isVisible(), 'the list is open');
    assert.equal(await focused(), 'question 1');
    assert.equal(seen.messages.length, 1, 'nothing sent by a held key');
    await tab.keyboard.press('Escape');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a tap outside closes the list and does nothing else; so does leaving the step; one list is open at a time', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await frame.locator('.chip').nth(quiz + 1).click();

    // A tap on an answer: the list is gone, and no answer is picked.
    await ask(frame);
    await now(frame).locator('.opt').nth(1).click();
    assert.ok(await list(frame).isHidden(), 'closed by a tap outside it');
    assert.equal(await now(frame).locator('.opt input').evaluateAll((all) => all.findIndex((r) => r.checked)), -1, 'and the tap picked no answer');
    // A tap on the card's own text closes it too.
    await ask(frame);
    await now(frame).locator('.q').click();
    assert.ok(await list(frame).isHidden());

    // Leaving the step by the keyboard (no tap), from the card (Alt+arrows act there, not in the list): the list goes
    // with its step, and is closed on coming back.
    await ask(frame);
    await now(frame).locator('h2').press('Alt+ArrowRight');
    assert.equal(await at(frame), `step-${blocks[quiz + 1].id}`);
    await now(frame).locator('h2').press('Alt+ArrowLeft');
    assert.equal(await at(frame), `step-${blocks[quiz].id}`);
    assert.ok(await list(frame).isHidden(), 'closed with its step');
    assert.equal(await frame.locator('#ask-btn').getAttribute('aria-expanded'), 'false');

    // The whole lesson on one page: Ask opens the list of the card they are on. A press on another card, outside the open
    // list, only closes it. One list is open at a time.
    await frame.locator('#settings-btn').click();
    await frame.locator('label.seg', { hasText: 'Whole lesson' }).click();
    await frame.locator('#settings-btn').click();
    const open = () => frame.locator('.ask-list:not([hidden])');
    const opensOn = async (k) => {
      await frame.locator('.chip').nth(k + 1).click();
      await frame.locator('#ask-btn').click();
      assert.equal(await open().count(), 1, 'one list at a time');
      assert.equal(await open().evaluate((l) => l.closest('.step').id), `step-${blocks[k].id}`);
    };
    const check = frame.locator(`#step-${blocks[quiz].id}`);
    await opensOn(0);
    await check.locator('.opt').nth(1).click();
    assert.equal(await open().count(), 0, 'the press outside the list closes it');
    assert.equal(await check.locator('.opt input:checked').count(), 0, 'and does nothing else');
    await opensOn(quiz);
    assert.deepEqual(seen.messages, [], 'none of this sends anything');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('with the list open, the buttons that go on through the lesson do what they say at the first press, and close it; one that skips a question only closes it', { timeout: 60000 }, async () => {
  for (const touch of [false, true]) {
    const { tab, frame, bridge, seen } = await openHost(BOTH, { displayMode: 'inline', availableDisplayModes: ['inline'], ...(touch ? { platform: 'mobile' } : {}) }, { width: touch ? 390 : 760, touch });
    try {
      const { blocks } = results['balisong-y2k'].result.structuredContent.lesson;
      const how = blocks.findIndex((b) => b.type === 'steps');
      const tap = (button) => (touch ? button.tap() : button.click());
      // Presses it with the list open, and says what then has the keyboard.
      const press1 = async (button) => {
        await ask(frame);
        await tap(button);
        assert.equal(await frame.locator('.ask-list:not([hidden])').count(), 0, 'the list closes');
        assert.equal(await frame.locator('#ask-btn').getAttribute('aria-expanded'), 'false');
        return frame.evaluate(() => document.activeElement.textContent.trim() || document.activeElement.id);
      };
      const main = () => now(frame).locator('[data-primary]');
      const part = () => now(frame).locator('.count').textContent();
      await teach(bridge, 'balisong-y2k');
      await opened(frame);
      await press(frame);
      assert.equal(await at(frame), `step-${blocks[0].id}`);
      await press1(main());
      assert.equal(await at(frame), `step-${blocks[1].id}`, 'Continue');
      while ((await at(frame)) !== `step-${blocks[how].id}`) await press1(frame.locator('#next'));
      await press1(main());
      assert.match(await part(), /^2 of/, 'Next, in a how-to');
      await press1(now(frame).getByRole('button', { name: 'Previous', exact: true }));
      assert.match(await part(), /^1 of/, 'Previous');
      assert.deepEqual(seen.messages, []);
      assert.deepEqual(seen.errors, []);

      // On a question: Skip and an option only close the list. Check, with an answer picked, checks it.
      await teach(bridge);
      await until(() => at(frame), (id) => id === 'step-goal', 'the other lesson');
      const quiz = results.quicksort.result.structuredContent.lesson.blocks.find((b) => b.type === 'quiz');
      await press(frame);
      while ((await at(frame)) !== `step-${quiz.id}`) await onward(frame);
      await press1(now(frame).getByRole('button', { name: 'Skip', exact: true }));
      assert.equal(await at(frame), `step-${quiz.id}`, 'not skipped');
      await press1(now(frame).locator('.opt').nth(0));
      assert.equal(await now(frame).locator('.opt input:checked').count(), 0, 'nothing picked');
      await tap(now(frame).locator('.opt').nth(quiz.questions[0].answer));
      await press1(main());
      assert.match(await now(frame).locator('.band').textContent(), /^Correct/);
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

// The page as shown: the bottom of its last visible part, plus the column's padding below it.
const content = (frame) =>
  frame.evaluate(() => {
    const nb = document.getElementById('nb');
    const bottom = Math.max(...[...nb.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom));
    return Math.ceil(bottom + scrollY + parseFloat(getComputedStyle(nb).paddingBottom));
  });
// Waits until the page has asked the host for the height of what it shows now, and the frame has followed, up to the
// chat's cap.
async function settled(tab, frame, seen, cap = Infinity) {
  await until(async () => ({ asked: seen.sizes.at(-1), shows: await content(frame) }), ({ asked, shows }) => Math.abs(asked - shows) <= 4, 'the page to ask for its height');
  await until(async () => (await tab.locator('#f').boundingBox()).height, (h) => h === Math.min(cap, seen.sizes.at(-1)), 'the frame to follow');
}

// Where the open list sits in the frame, with the head, the card's buttons and what the student is on: the question (or on
// a reading step its text) and what a check said of the answer. scrolled: how far the page has scrolled.
const placed = (frame) =>
  frame.evaluate(() => {
    const box = (e) => {
      const r = e.getBoundingClientRect();
      return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    };
    const open = document.querySelector('.step[data-state="now"]');
    const head = document.getElementById('head');
    return {
      view: { width: innerWidth, height: innerHeight },
      page: document.documentElement.scrollWidth,
      // The head is in the way only where it sticks to the top of the view; in the chat it scrolls away.
      under: getComputedStyle(head).position === 'sticky' ? box(head).bottom : 0,
      list: box(open.querySelector('.ask-list')),
      acts: box(open.querySelector('.acts')),
      buttons: [...open.querySelectorAll('.ask-list button')].map(box),
      q: box(open.querySelector('.q') ?? open.querySelector('.body > p')),
      said: box(open.querySelector('.band:not([hidden])') ?? open.querySelector('.body')),
      scrolled: scrollY,
      room: !document.getElementById('room').hidden,
    };
  });
// Each question has a row of its own, one under another, which reaches 12px into the card's margins on both sides.
function assertRows(p, what) {
  for (const [k, b] of p.buttons.entries()) {
    assert.deepEqual([b.left, b.right], [p.list.left - 12, p.list.right + 12], `${what}, one question to a row: ${JSON.stringify(p)}`);
    if (k) assert.equal(b.top, p.buttons[k - 1].bottom, `${what}, one row under another: ${JSON.stringify(p.buttons)}`);
  }
}
// The list is whole inside the frame, under the head, with the card's buttons after it. It stands at the end of the
// section, under what the check said, so nothing the student was on lies under it or has moved (before: where that was).
function assertFits(p, before, what) {
  const at = `${what}: ${JSON.stringify(p)}`;
  assert.ok(p.page <= p.view.width, `nothing wider than the frame, ${at}`);
  assert.ok(p.list.left >= 0 && p.list.right <= p.view.width, `inside the frame’s width, ${at}`);
  assert.ok(p.list.top >= p.under && p.list.bottom <= p.view.height, `inside the frame’s height, under the head, ${at}`);
  assert.ok(p.list.top >= p.said.bottom, `under what the card says, ${at}`);
  assert.ok(p.acts.top >= p.list.bottom && p.acts.bottom <= p.view.height, `over the card’s buttons, which are in view with it, ${at}`);
  for (const part of ['q', 'said']) assert.equal(p[part].top + p.scrolled, before[part].top + before.scrolled, `what the student was on stays where it was in the step (${part}), ${at}`);
}

test('the list fits inside the frame at 760px under a 600px cap, with the card’s buttons, the question where it was, and a step is not said to need more room for it', { timeout: 60000 }, async () => {
  for (const theme of ['dark', 'light']) {
    const { tab, frame, bridge, seen, setContext } = await openHost(BOTH, { ...FULL, ...claude(theme), containerDimensions: { maxHeight: 600 } });
    try {
      await inChat(tab, theme);
      const { blocks } = results.quicksort.result.structuredContent.lesson;
      const quiz = blocks.findIndex((b) => b.type === 'quiz');
      const q = blocks[quiz].questions[0];
      await teach(bridge);
      await opened(frame);
      await until(() => hostColours(frame), Boolean, 'Claude’s colours');
      await press(frame);

      // A reading step that fits under the cap with little to spare: the list opens in the frame, and the step is not
      // said to need more room because of it.
      const room = frame.locator('#room');
      const height = async () => (await tab.locator('#f').boundingBox()).height;
      const spare = 10; // less than the page's padding under the card, so the frame is at its cap
      const foot = await frame.evaluate(() => Math.ceil(document.querySelector('.step[data-state="now"]').getBoundingClientRect().bottom + scrollY));
      setContext({ containerDimensions: { maxHeight: foot + spare } });
      await until(height, (h) => h === foot + spare, 'the cap just under the step');
      assert.ok(await room.isHidden(), 'the step fits');
      const text = await placed(frame);
      assert.equal((await ask(frame)).length, 4);
      const reading = await placed(frame);
      assert.ok(reading.list.bottom - reading.list.top > spare, `the list is taller than the room that was left: ${JSON.stringify(reading)}`);
      assertFits(reading, text, `a reading step under a cap ${spare}px taller, ${theme}`);
      assert.ok(await room.isHidden(), 'no “needs more room” for the list');
      assert.equal(await height(), foot + spare, 'the frame stays at its cap');
      await frame.locator('body').press('Escape');
      setContext({ containerDimensions: { maxHeight: 600 } });
      await until(() => seen.sizes.at(-1), (asked) => asked <= 600, 'the page to ask for the step’s height again');
      if (theme === 'light') {
        await ask(frame);
        await settled(tab, frame, seen, 600);
        await shoot(tab, frame, 'ask-light');
        await frame.locator('body').press('Escape');
      }

      // The quiz after a miss is taller than the cap, and the page has scrolled to what the check said. Ask brings the
      // list into view under that, a question to a row, with the card's buttons.
      await frame.locator('.chip').nth(quiz + 1).click();
      await now(frame).locator('.opt').nth(q.answer === 0 ? 1 : 0).click();
      await press(frame);
      assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);
      await until(height, (h) => h === 600, 'the frame at the cap');
      const missed = await placed(frame);
      assert.deepEqual(await ask(frame), ['Why is my answer wrong?', SIMILAR, NEEDED]);
      const p = await placed(frame);
      assert.deepEqual(p.view, { width: 760, height: 600 });
      assertFits(p, missed, `760px under a 600px cap, ${theme}`);
      assertRows(p, `760px, ${theme}`);
      assert.equal(await height(), 600, 'the frame stays at the cap');
      if (theme === 'dark') await shoot(tab, frame, 'ask-cap');
      assert.deepEqual(seen.errors, []);
    } finally {
      await tab.close();
    }
  }
});

test('on a phone the list is one question to a row, each tall enough to tap, inside the frame with and without a cap; a long question wraps, down to 320px', { timeout: 60000 }, async () => {
  const phone = { ...FULL, ...claude('dark'), platform: 'mobile', deviceCapabilities: { touch: true, hover: false } };
  const { tab, frame, bridge, seen, setContext } = await openHost(BOTH, phone, { width: 390, touch: true });
  try {
    await inChat(tab, 'dark');
    // A window taller than the card: a screenshot of more than the window shows the page as a mouse would see it.
    await tab.setViewportSize({ width: 800, height: 1400 });
    const { blocks } = results.quicksort.result.structuredContent.lesson;
    const quiz = blocks.findIndex((b) => b.type === 'quiz');
    const q = blocks[quiz].questions[0];
    await teach(bridge);
    await opened(frame);
    await press(frame);
    await frame.locator('#segs').click();
    await frame.locator('#step-map button').nth(quiz + 1).click();
    await now(frame).locator('.opt').nth(q.answer === 0 ? 1 : 0).click();
    await checkAs(frame, 'Think so');
    assert.match(await now(frame).locator('.band').textContent(), /^Not quite/);

    const missed = await placed(frame);
    assert.deepEqual(await ask(frame), ['Why is my answer wrong?', SIMILAR, NEEDED]);
    await settled(tab, frame, seen);
    const p = await placed(frame);
    assert.equal(p.view.width, 390);
    assertFits(p, missed, '390px');
    for (const b of p.buttons) assert.ok(b.bottom - b.top >= 44, `a question is at least 44px tall to tap: ${JSON.stringify(p.buttons)}`);
    assertRows(p, '390px');
    await shoot(tab, frame, 'ask-phone');

    // Under a cap, as a phone's chat sets one: the list is whole in the frame.
    await frame.locator('body').press('Escape');
    setContext({ containerDimensions: { maxHeight: 600 } });
    await until(async () => (await tab.locator('#f').boundingBox()).height, (h) => h === 600, 'the frame at the cap');
    await until(() => frame.locator('#room').isVisible(), Boolean, 'the line that says the step needs more room');
    const cut = await placed(frame);
    await ask(frame);
    assertFits(await placed(frame), cut, '390px under a 600px cap');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }

  // A question as long as the lesson may write one, with a long name in it, at the largest text: it wraps inside its
  // button, and nothing is wider than the frame.
  const long = await openHost(BOTH, phone, { width: 390, touch: true });
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    lesson.blocks[0].ask = ['Why does `partition_around_the_last_item_of_the_list_each_time(items, low, high)` put the pivot in its place?', 'x'.repeat(120)];
    assert.ok(lesson.blocks[0].ask.every((q) => q.length <= 120));
    await long.bridge.sendToolResult(withLesson(lesson));
    await opened(long.frame);
    await press(long.frame);
    await long.frame.locator('#settings-btn').click();
    await long.frame.locator('label.seg', { hasText: 'Larger' }).click();
    await long.frame.locator('#settings-btn').click();
    assert.equal((await ask(long.frame)).length, 4);
    const wide = await long.frame.evaluate(() => ({
      page: document.documentElement.scrollWidth - innerWidth,
      buttons: [...document.querySelectorAll('.step[data-state="now"] .ask-list button')].map((b) => [b.scrollWidth - b.clientWidth, Math.round(b.getBoundingClientRect().right - b.closest('.ask-list').getBoundingClientRect().right)]),
    }));
    assert.ok(wide.page <= 0, `nothing wider than the frame: ${JSON.stringify(wide)}`);
    assert.deepEqual(wide.buttons, [[0, 12], [0, 12], [0, 12], [0, 12]], 'each question wraps inside its row, which ends 12px into the card’s margin');

    // As narrow as a frame gets (320px, a side panel pulled in): the questions' words keep to the card's column of text.
    await long.tab.evaluate(() => (document.getElementById('f').style.width = '320px'));
    await until(() => long.frame.evaluate(() => innerWidth), (w) => w === 320, 'the narrow frame');
    const narrow = await long.frame.evaluate(() => {
      const open = document.querySelector('.step[data-state="now"]');
      const column = open.querySelector('.body').getBoundingClientRect();
      return { page: document.documentElement.scrollWidth - innerWidth, out: [...open.querySelectorAll('.ask-list, .ask-list button > *, .ask-list p')].map((e) => Math.round(e.getBoundingClientRect().right - column.right)).filter((d) => d > 0) };
    });
    assert.deepEqual(narrow, { page: 0, out: [] }, 'at 320px the list’s words are no wider than the card’s text');
    assert.deepEqual(long.seen.errors, []);
  } finally {
    await long.tab.close();
  }
});

test('in a host that takes no messages, a tap shows the question to copy', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost({});
  try {
    const { topic, goal, blocks } = results.quicksort.result.structuredContent.lesson;
    await bridge.sendToolResult(results.quicksort.result);
    await opened(frame);
    const copy = () => frame.evaluate(() => (document.getElementById('copy').hidden || document.getElementById('tutor').hidden ? null : document.getElementById('copy-text').value));
    assert.equal((await ask(frame)).length, 3);
    assert.equal(await copy(), null, 'nothing to copy until a question is picked');
    await list(frame).getByRole('button', { name: 'Why is this worth learning?', exact: true }).click();
    await until(copy, Boolean, 'the question to copy');
    assert.equal(await copy(), `I’m starting the lesson “${topic}”. Its goal is “${goal}” Why is this worth learning?`);
    assert.equal(await note(frame), 'Copy this into the chat to send it.');
    assert.equal(await frame.evaluate(() => document.activeElement?.id), 'copy-text', 'ready to copy');
    assert.ok(await list(frame).isHidden());
    assert.equal(await now(frame).locator('.foot + #tutor').count(), 1, 'where the list was, over the card’s buttons');

    // Ask again: the list takes the box's place, and the next question picked is the one to copy.
    await ask(frame);
    assert.equal(await copy(), null, 'the box gives way to the list');
    await list(frame).locator('button').first().click();
    await until(copy, Boolean, 'the next question to copy');
    assert.match(await copy(), /Can you explain this goal\?$/);
    await press(frame);
    await ask(frame);
    await list(frame).locator('button').nth(1).click();
    await until(copy, Boolean, 'a step’s question to copy');
    assert.equal(await copy(), `${from(1, blocks.length, blocks[0], topic)} ${blocks[0].ask[0]}`);
    assert.deepEqual(seen.messages, []);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a block with an "ask" the page cannot read is shown without it; a good one beside it is kept', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    const lesson = structuredClone(results.quicksort.result.structuredContent.lesson);
    const [idea, run, check, vs] = lesson.blocks;
    idea.ask = 'Why does the pivot end up in its final place?'; // a question, not a list of them
    run.ask = ['Why?', 'How?', 'When?']; // too many
    check.ask = [`${'Why '.repeat(30)}?`]; // too long
    await bridge.sendToolResult(withLesson(lesson));
    await opened(frame);
    assert.equal(await now(frame).locator('.plan li').count(), lesson.blocks.length, 'every step is there');
    await press(frame);
    assert.equal(await now(frame).locator('h2 .words').textContent(), idea.title);
    assert.equal(await frame.locator('.left-out').count(), 0, 'nothing is left out of the lesson');
    assert.deepEqual(await ask(frame), [FIVE, 'Can you give me an example?', 'Why does this matter?']);
    await frame.locator('body').press('Escape');
    await frame.locator('.chip').nth(2).click();
    assert.deepEqual(await ask(frame), ['What should I watch for here?', FIVE, 'Where is this used?']);
    await frame.locator('body').press('Escape');
    await frame.locator('.chip').nth(4).click();
    assert.equal(await at(frame), `step-${vs.id}`);
    assert.deepEqual(await ask(frame), ['Can you explain the difference?', ...vs.ask, FIVE]);
    // The model hears what the page dropped.
    const told = await until(() => seen.context, (c) => c.some((t) => /"leftOut":\[/.test(t)), 'what was dropped, in the context');
    assert.match(told.at(-1), /blocks\[0\]\.ask: must be a list of 0 to 2/);
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});

test('a message is in a form Claude takes: long code is cut, runs of blank lines and of spaces are shortened, and it stays well under 8,000 characters', { timeout: 60000 }, async () => {
  const { tab, frame, bridge, seen } = await openHost(BOTH);
  try {
    await tab.route('https://cdn.jsdelivr.net/**', (route) => route.abort());
    const result = await taught('python-basics');
    const { topic, blocks } = result.structuredContent.lesson;
    const modify = blocks.find((b) => b.id === 'squares');
    await bridge.sendToolResult(result);
    await opened(frame);
    await press(frame);
    await toStep(frame, blocks.indexOf(modify) + 1);
    // 20,000 characters of code, with ten blank lines in a row, a run of 200 spaces and a zero-width space.
    const line = `total = total + 1${'\n'.repeat(10)}label = "${' '.repeat(200)}"\u200B\n`;
    const code = line.repeat(Math.ceil(20000 / line.length));
    await now(frame).locator('.code-edit').fill(code);
    await ask(frame);
    const m = await tap(frame, seen, HINT);
    assertStands(m, from(blocks.indexOf(modify) + 1, blocks.length, modify, topic));
    assert.ok(m.length < 4000, `${m.length} characters`);
    assert.match(m, /Here is my code\.\n```python\ntotal = total \+ 1\n/);
    assert.match(m, /…\n```\n\(This is only the start\. There is more\.\)\nCan you give me a hint\?$/, 'cut, and said so');
    assert.doesNotMatch(m, /\n{4}/, 'at most three line breaks in a row');
    assert.doesNotMatch(m, /[ \t]{65}/, 'at most 64 spaces in a row');
    assert.doesNotMatch(m, /[\u00AD\u200B\u2060\uFEFF]/, 'no invisible characters');
    assert.deepEqual(seen.errors.filter((e) => !/^Failed to load resource/.test(e)), []);
  } finally {
    await tab.close();
  }
});
