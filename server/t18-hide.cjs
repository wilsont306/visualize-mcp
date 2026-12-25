// 1. A typed question about lettered lamps, as the server first refuses it and as it wants it. 2. The opening of a lesson
// with no question, whose reply names a button "straight to the questions". 3. A fraction typed for a decimal.
const { writeFileSync, rmSync } = require('node:fs');
let pw; try { pw = require('playwright'); } catch { pw = require(require('node:child_process').execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim() + '/playwright'); }
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
(async () => {
  const { buildLesson } = await import(`${W}/new/src/page.js`);
  const { server } = await import(`${W}/lib.mjs`);
  const s = await server('new');
  const research = (await s.call('save_research', { topic: 'Lamps', kind: 'concept', summary: 'Lamps in a circuit.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about circuits.`, sources: [i] })), misconceptions: [{ text: 'Current is used up.', sources: [1] }] })).data.research;
  const drawing = { type: 'diagram', id: 'circuit', title: 'The circuit', view: [120, 70], shapes: [{ id: 'wire', kind: 'path', points: [[10, 60], [10, 20], [110, 20], [110, 60], [70, 60]] }, { id: 'a', kind: 'circle', at: [35, 20], r: 8, style: 'filled' }, { id: 'b', kind: 'circle', at: [62, 20], r: 8, style: 'filled' }, { id: 'c', kind: 'circle', at: [90, 20], r: 8, style: 'filled' }, { id: 'cell', kind: 'rect', at: [40, 54], size: [20, 12] }], labels: [{ on: 'a', text: 'A' }, { on: 'b', text: 'B' }, { on: 'c', text: 'C' }, { on: 'cell', text: 'battery' }] };
  const lesson = (hide) => ({ topic: 'Lamps', goal: 'Say which lamp still shines.', blocks: [{ type: 'practice', id: 'p', title: 'Which lamp', sources: [1], problems: [{ kind: 'text', q: 'Lamp B is taken out, and the current now only goes through one lamp. Which lamp still shines? Type its letter.', accept: ['A', 'lamp A'], solution: ['Follow the wire from the battery.'], diagram: 'circuit', ...(hide ? { hide } : {}) }] }, { ...drawing, step: false }] });
  const first = await s.call('teach', { research, lesson: lesson() });
  console.log('as written:', first.text);
  const then = await s.call('teach', { research, lesson: lesson(['a']) });
  console.log('\nwith what it asks for:', then.refused ? then.text : 'taken');
  const note = await s.call('teach', { research, lesson: { topic: 'Why ice floats', goal: 'Explain why ice floats.', blocks: [{ type: 'note', id: 'n', title: 'Ice is lighter', text: 'Ice takes more room than the water it came from, so it floats.', sources: [1] }] } });
  console.log('\nreply to a lesson with no question:', note.text.split('\n').find((l) => /^The page opens/.test(l)));
  const half = await s.call('teach', { research, lesson: { topic: 'Chance', goal: 'Say how likely a head is.', blocks: [{ type: 'practice', id: 'p', title: 'A coin', sources: [1], problems: [{ kind: 'number', q: 'What is the chance of a head when you toss a fair coin?', answer: 0.5, solution: ['One of two sides.'] }] }] } });
  const browser = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const file = `${W}/pics/t18.html`;
  const open = async (data) => { writeFileSync(file, await buildLesson(data)); const tab = await browser.newPage({ viewport: { width: 760, height: 760 }, reducedMotion: 'reduce' }); await tab.goto(`file://${file}`); await tab.getByRole('button', { name: /^Start/ }).first().waitFor({ timeout: 10000 }); return tab; };
  let tab = await open(then.data);
  await tab.getByRole('button', { name: /^Start/ }).first().click();
  await tab.locator('input.answer').first().waitFor({ timeout: 8000 });
  await tab.waitForTimeout(400);
  await tab.screenshot({ path: `${W}/pics/hidden-letter.png` });
  await tab.close();
  tab = await open(note.data);
  console.log('buttons on its opening:', JSON.stringify((await tab.getByRole('button').allInnerTexts()).filter(Boolean)));
  await tab.close();
  for (const typed of ['1/2', '0.5', '50%']) {
    tab = await open(half.data);
    await tab.getByRole('button', { name: /^Start/ }).first().click();
    await tab.locator('input.answer').first().fill(typed);
    await tab.getByRole('button', { name: /^Check/ }).first().click();
    await tab.waitForFunction(() => /Correct|Not quite/i.test(document.body.innerText), null, { timeout: 5000 }).catch(() => {});
    console.log(`${typed} for 0.5 ->`, (await tab.evaluate(() => document.body.innerText)).match(/Correct|Not quite/)?.[0]);
    await tab.close();
  }
  await browser.close();
  rmSync(file, { force: true });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
