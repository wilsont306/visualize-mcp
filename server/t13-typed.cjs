// What the lesson page says of right answers typed the way much of the world types numbers. One tab per answer.
const { readFileSync, writeFileSync } = require('node:fs');
let pw; try { pw = require('playwright'); } catch { pw = require(require('node:child_process').execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim() + '/playwright'); }
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
(async () => {
  const { buildLesson } = await import(`${W}/new/src/page.js`);
  const brief = { topic: 'Numbers', kind: 'concept', sources: [{ id: 1, title: 'Page 1', url: 'https://www.site1.org/x', type: 'article', note: 'Says it.' }], references: [], safety: [] };
  const tries = [
    ['What is one eighth as a decimal?', 0.125, undefined, '0,125'],
    ['What is one eighth as a decimal?', 0.125, undefined, '0.125'],
    ['How many metres are 12.5 kilometres?', 12500, 'm', '12 500'],
    ['How many metres are 12.5 kilometres?', 12500, 'm', '12500'],
    ['How many legs has a starfish?', 5, undefined, '٥'],
    ['How many legs has a starfish?', 5, undefined, '५'],
    ['How many legs has a starfish?', 5, undefined, '５'],
    ['How many legs has a starfish?', 5, undefined, '5'],
  ];
  const browser = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  let shot = 0;
  for (const [q, answer, unit, typed] of tries) {
    const lesson = { topic: 'Numbers', goal: 'Say a number.', blocks: [{ type: 'practice', id: 'p', title: 'Say a number', sources: [1], problems: [{ kind: 'number', q, answer, ...(unit ? { unit } : {}), solution: ['Work it out.'] }] }] };
    const file = `${W}/pics/typed.html`;
    writeFileSync(file, await buildLesson({ brief, lesson, media: {} }));
    const tab = await browser.newPage({ viewport: { width: 760, height: 700 }, reducedMotion: 'reduce' });
    const errors = []; tab.on('pageerror', (e) => errors.push(String(e)));
    await tab.goto(`file://${file}`);
    await tab.getByRole('button', { name: /^Start/ }).first().click();
    const box = tab.locator('input.answer').first();
    await box.waitFor({ timeout: 8000 });
    await box.fill(typed);
    await tab.getByRole('button', { name: /^Check/ }).first().click();
    await tab.waitForFunction(() => /Correct|Not quite|Not right|wrong/i.test(document.body.innerText), null, { timeout: 5000 }).catch(() => {});
    const text = await tab.evaluate(() => document.body.innerText);
    const verdict = text.match(/Correct[^\n]*|Not quite[^\n]*/)?.[0] ?? '(nothing)';
    console.log(`${JSON.stringify(typed).padEnd(10)} for ${String(answer).padEnd(6)} -> ${verdict}${errors.length ? ' ERRORS ' + errors : ''}`);
    if (/Not quite/.test(verdict) && shot < 4) await tab.screenshot({ path: `${W}/pics/typed-${++shot}.png` });
    await tab.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
