// npm run test:host (this file: node --test page-tests/host-notes.js)
//
// A lesson on the student's own notes says at each step which part of them it is from, in words and with no link, beside
// the web pages that check it; so does its recap, and a practice set from the same research. On a phone and in the chat,
// light and dark.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, client, results, openHost, now, press, checkAs, goTo, fitted, claude, CHATS, paintChat, lowContrast, show, blockOf, shoot } from './harness.js';

useHost(['photosynthesis-notes']);

const CAPS = { updateModelContext: { text: {} }, message: { text: {} }, openLinks: {} };
const PLACES = [390, 717].flatMap((width) => ['dark', 'light'].map((theme) => [width, theme, `${width === 390 ? 'on a phone' : 'in the chat'}, ${theme}`]));

// Opens a lesson in one of them, closed after use.
async function lessonIn([width, theme], example, use) {
  const phone = width < 600;
  const host = await openHost(CAPS, { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'], ...claude(theme), ...(phone ? { platform: 'mobile', deviceCapabilities: { touch: true, hover: false } } : {}) }, { width, touch: phone });
  host.tab.setDefaultTimeout(20000);
  try {
    await paintChat(host.tab, theme);
    await show(host, { example });
    await use(host);
    assert.deepEqual(host.seen.errors, []);
  } finally {
    await host.tab.close();
  }
}

// A step's line on where it is from: its words, and which of them are links, each with its tooltip.
const line = (frame) => now(frame).locator('.cites').evaluateAll((all) => all.filter((e) => e.checkVisibility()).map((e) => [e.textContent, ...[...e.querySelectorAll('a')].map((a) => [a.textContent, a.title, a.href])]));
const wide = (frame) => frame.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const place of PLACES) test(`${place[2]}: each step says which part of their notes it is from, and only a web page is a link; the recap lists them the same way`, { timeout: 120000 }, async () => {
  const { sources } = results['photosynthesis-notes'].result.structuredContent.brief;
  const link = (id) => [String(id), sources.find((s) => s.id === id).title, sources.find((s) => s.id === id).url];
  await lessonIn(place, 'photosynthesis-notes', async ({ tab, frame, seen }) => {
    const card = now(frame);
    const reads = async (id, ...said) => {
      await goTo(frame, id);
      assert.deepEqual(await line(frame), [said], id);
    };
    await press(frame);
    await reads('big', 'Your notes, Big picture · Source 5', link(5));
    // A question says it once it is settled.
    await goTo(frame, 'mark');
    assert.deepEqual(await line(frame), []);
    await card.locator('.opt').nth(blockOf('photosynthesis-notes', 'quiz').questions[0].answer).click();
    await checkAs(frame, 'Sure');
    await card.getByText('Correct', { exact: true }).waitFor();
    assert.deepEqual(await line(frame), [['Your notes, Light reactions · Source 7', link(7)]]);
    await shoot(tab, frame, `notes-question-${place[0]}-${place[1]}`);
    await reads('rooms', 'Your notes, Light reactions and Calvin cycle · Source 5', link(5));
    await reads('loop', 'Your notes, Light reactions and Calvin cycle · Sources 5, 6', link(5), link(6));
    await reads('table', 'Your notes, Light reactions, Calvin cycle and Exam · Source 5', link(5));
    assert.deepEqual(await lowContrast(frame, '.cites', CHATS[place[1]]), { low: [], texts: 2 });
    await goTo(frame, 'recap');
    await card.locator('.srcs summary').click();
    await fitted(tab, frame, seen);
    const list = await card.locator('#sources li').evaluateAll((all) => all.map((li) => [li.value, li.innerText.replace(/\s*\n\s*/g, ' | '), ...[...li.querySelectorAll('a')].map((a) => a.href)]));
    assert.deepEqual(list, sources.map((s) => (s.url
      ? [s.id, `${s.title} · ${s.type} · ${new URL(s.url).hostname} | ${s.note}`, s.url]
      : [s.id, `Your notes, ${s.part} · ${s.title} | ${s.note}`])));
    assert.equal(list.filter(([, , href]) => !href).length, 4);
    assert.deepEqual((await lowContrast(frame, '#sources', CHATS[place[1]])).low, []);
    assert.equal(await wide(frame), 0, 'nothing sticks out');
    await shoot(tab, frame, `notes-recap-${place[0]}-${place[1]}`);
  });
});

test('several things of theirs go by their own names, together or with no web page beside them', { timeout: 120000 }, async () => {
  const { args, result } = results['photosynthesis-notes'];
  const { brief } = result.structuredContent;
  const [note] = result.structuredContent.lesson.blocks;
  const theirs = [['notes', 'page 1'], ['slides', 'slides 4 to 6'], ['slides', 'slide 9'], ['chapter', 'Chapter 4, page 80'], ['worksheet', 'question 2']].map(([type, part], i) => ({ id: i + 1, title: `Part ${i + 1}`, type, part, note: 'What it says.' }));
  const lesson = { ...result.structuredContent.lesson, blocks: [[2, 3], [1, 2, 3, 7], [4, 1], [6, 5, 7]].map((sources, i) => ({ ...note, id: `n${i}`, sources })) };
  results.several = { args: { ...args, lesson }, result: { ...result, structuredContent: { ...result.structuredContent, brief: { ...brief, sources: [...theirs, ...brief.sources.slice(5)] }, lesson } } };
  await lessonIn([717, 'light'], 'several', async ({ frame }) => {
    await press(frame);
    for (const [id, said] of [
      ['n0', 'Your slides 4 to 6 and slide 9'],
      ['n1', 'Your notes, page 1 · Your slides 4 to 6 and slide 9 · Source 7'],
      ['n2', 'Your chapter 4, page 80 · Your notes, page 1'],
      ['n3', 'Your worksheet, question 2 · Sources 6, 7'],
    ]) {
      await goTo(frame, id);
      assert.equal((await line(frame))[0][0], said);
    }
  });
});

test('practice from the same research says it too', { timeout: 60000 }, async () => {
  const args = {
    research: results['photosynthesis-notes'].args.research,
    problems: [{ kind: 'text', q: 'Which small sugar leaves the Calvin cycle?', accept: ['G3P'], solution: ['It is G3P, with 3 carbons.'] }],
    sources: [3, 6],
  };
  const result = await client.callTool({ name: 'practice', arguments: args });
  assert.notEqual(result.isError, true, result.content?.[0]?.text);
  results.practice = { args, result };
  await lessonIn([390, 'dark'], 'practice', async ({ frame }) => {
    await press(frame);
    assert.deepEqual(await line(frame), []);
    await now(frame).locator('.answer').fill('g3p');
    await press(frame);
    await now(frame).getByText('Correct', { exact: true }).waitFor();
    assert.equal((await line(frame))[0][0], 'Your notes, Calvin cycle · Source 6');
  });
});
