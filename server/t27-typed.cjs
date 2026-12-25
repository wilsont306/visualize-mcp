// Right answers as a keyboard gives them, on the real page: what does it say?
const { writeFileSync, rmSync } = require('node:fs');
let pw; try { pw = require('playwright'); } catch { pw = require(require('node:child_process').execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim() + '/playwright'); }
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
(async () => {
  const { buildLesson } = await import(`${W}/new/src/page.js`);
  const { server } = await import(`${W}/lib.mjs`);
  const s = await server('new');
  const research = (await s.call('save_research', { topic: 'Air', kind: 'concept', summary: 'What is in air.', sources: [1, 2, 3].map((i) => ({ id: i, title: `Page ${i}`, url: `https://www.site${i}.org/x`, type: 'article', note: 'Says it.' })), facts: [1, 2, 3].map((i) => ({ text: `Fact ${i} about air.`, sources: [i] })), misconceptions: [{ text: 'Air is mostly oxygen.', sources: [1] }] })).data.research;
  const browser = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const file = `${W}/pics/t27.html`;
  const cases = [
    ['Which gas do plants take in? Write its formula.', { kind: 'text', accept: ['CO₂', 'carbon dioxide'] }, ['CO2', 'CO₂', 'carbon dioxide']],
    ['What is x times x?', { kind: 'text', accept: ['x²'] }, ['x^2', 'x2']],
    ['A trailer holds twelve and a half tonnes. How many kilograms is that?', { kind: 'number', answer: 12500, unit: 'kg' }, ['12.500', '12 500 kg', '12,500']],
  ];
  for (const [q, rest, typed] of cases) {
    const r = await s.call('teach', { research, lesson: { topic: 'Air', goal: 'Say what is in air.', blocks: [{ type: 'practice', id: 'p', title: 'Type it', sources: [1], problems: [{ q, ...rest, solution: ['Look it up.'] }] }] } });
    if (r.refused) { console.log('REFUSED', r.text); continue; }
    writeFileSync(file, await buildLesson(r.data));
    for (const t of typed) {
      const tab = await browser.newPage({ viewport: { width: 760, height: 700 }, reducedMotion: 'reduce' });
      await tab.goto(`file://${file}`);
      await tab.getByRole('button', { name: /^Start/ }).first().click({ timeout: 10000 });
      await tab.locator('input.answer').first().fill(t, { timeout: 8000 });
      await tab.getByRole('button', { name: /^Check/ }).first().click();
      await tab.waitForFunction(() => /Correct|Not quite/i.test(document.body.innerText), null, { timeout: 5000 }).catch(() => {});
      console.log(`${JSON.stringify(t)} for ${JSON.stringify(rest.accept ?? rest.answer)} ->`, (await tab.evaluate(() => document.body.innerText)).match(/Correct|Not quite/)?.[0]);
      if (t === 'CO2') await tab.screenshot({ path: `${W}/pics/co2.png` });
      await tab.close();
    }
  }
  await browser.close();
  rmSync(file, { force: true });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
