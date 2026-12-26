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

test('several things of theirs go by their own names, each page once, together or with no web page beside them', { timeout: 120000 }, async () => {
  const { args, result } = results['photosynthesis-notes'];
  const { brief } = result.structuredContent;
  const [note] = result.structuredContent.lesson.blocks;
  // 8 to 11 are headings of two pages that others are from too; 12 is written in capitals, 13 is called what it is about.
  const theirs = [[1, 'notes', 'page 1'], [2, 'slides', 'slides 4 to 6'], [3, 'slides', 'Slide 9'], [4, 'chapter', 'Chapter 4, page 80'], [5, 'worksheet', 'question 2'], [8, 'notes', 'page 1'], [9, 'notes', 'page 2'], [10, 'notes', 'page 2'], [11, 'slides', 'slide 9'], [12, 'notes', 'NOTES p. 4'], [13, 'notes', 'Strong and weak', 'Strong and weak']]
    .map(([id, type, part, title = `Part ${id}`]) => ({ id, title, type, part, note: 'What it says.' }));
  const web = brief.sources.slice(5);
  assert.deepEqual(web.map((s) => s.id), [6, 7]);
  const SAID = [
    [[2, 3], 'Your slides 4 to 6 and slide 9'],
    [[1, 2, 3, 7], 'Your notes, page 1 · Your slides 4 to 6 and slide 9 · Source 7'],
    [[4, 1], 'Your chapter 4, page 80 · Your notes, page 1'],
    [[6, 5, 7], 'Your worksheet, question 2 · Sources 6, 7'],
    // Two headings of one page, of two pages, and a slide that two sources are from.
    [[1, 8, 7], 'Your notes, page 1 · Source 7'],
    [[1, 8, 9, 10, 6, 7], 'Your notes, page 1 and page 2 · Sources 6, 7'],
    [[3, 11], 'Your slide 9'],
    [[12], 'Your notes p. 4'],
    // An id given twice.
    [[13, 13, 6, 6], 'Your notes, Strong and weak · Source 6'],
  ];
  const lesson = { ...result.structuredContent.lesson, blocks: SAID.map(([sources], i) => ({ ...note, id: `n${i}`, sources })) };
  results.several = { args: { ...args, lesson }, result: { ...result, structuredContent: { ...result.structuredContent, brief: { ...brief, sources: [...theirs, ...web] }, lesson } } };
  await lessonIn([717, 'light'], 'several', async ({ tab, frame, seen }) => {
    await press(frame);
    for (const [i, [ids, said]] of SAID.entries()) {
      await goTo(frame, `n${i}`);
      assert.equal((await line(frame))[0][0], said, `sources ${ids.join(', ')}`);
    }
    // The recap has a row for each source, so two of one page are told apart by what they are about.
    await goTo(frame, 'recap');
    await now(frame).locator('.srcs summary').click();
    await fitted(tab, frame, seen);
    const rows = await now(frame).locator('#sources li').evaluateAll((all) => all.map((li) => [li.value, li.innerText.split('\n')[0]]));
    assert.deepEqual(rows.filter(([id]) => [1, 8, 12, 13].includes(id)), [[1, 'Your notes, page 1 · Part 1'], [8, 'Your notes, page 1 · Part 8'], [12, 'Your notes p. 4 · Part 12'], [13, 'Your notes, Strong and weak']]);
  });
});

test('the list of sources says once, in the student’s words, of which web pages only a search extract was read', { timeout: 120000 }, async () => {
  const { args, result } = results['photosynthesis-notes'];
  const { brief, lesson } = result.structuredContent;
  const SAYS = (what) => `Written by the AI from these sources.${what && ` Of ${what} it read only the parts that a search shows.`} Ask if something looks wrong.`;
  const own = brief.sources.filter((s) => !s.url);
  const web = (id, extract) => ({ id, title: `Page ${id}`, url: `https://example.org/${id}`, type: 'article', note: 'What it says.', ...(extract === undefined ? {} : { extract }) });
  const pages = (extracts, last = 0) => [...own, ...Array.from({ length: last || Math.max(...extracts) }, (_, k) => web(k + 5, extracts.includes(k + 5) || undefined))];
  for (const [name, sources, what] of [
    ['as the example has them', brief.sources, 'the web pages'],
    ['none', pages([], 3), ''],
    ['one, and one that says it is none', [...own, web(5, false), web(6, true)], 'source 6'],
    ['some', pages([5, 6, 7, 9, 10], 8), 'sources 5 to 7, 9 and 10'],
    // What a ready-made picture was checked against joins the list with no word on how it was read.
    ['all that the lesson was made from', [...pages([5, 6, 7, 8], 4), { ...web(9), note: 'The 3D picture was checked against it.' }], 'sources 5 to 8'],
  ]) {
    const [note] = lesson.blocks;
    results.extracts = { args, result: { ...result, structuredContent: { ...result.structuredContent, brief: { ...brief, sources }, lesson: { ...lesson, blocks: [note, { ...note, id: 'second' }] } } } };
    await lessonIn([390, 'light'], 'extracts', async ({ frame }) => {
      await press(frame);
      await goTo(frame, 'recap');
      const list = now(frame).locator('.srcs');
      await list.locator('summary').click();
      assert.equal(await list.locator('.small-note').textContent(), SAYS(what), name);
      assert.equal((await list.innerText()).match(/only the parts/g)?.length ?? 0, what ? 1 : 0, name);
      assert.doesNotMatch(await list.innerText(), /extract/, name);
    });
  }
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
