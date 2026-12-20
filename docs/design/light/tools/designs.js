// node designs.js <lesson.html> <outdir> <look...>: each look's CSS (docs/design/light/<look>.css, or none for "paper")
// is added after the page's own styles; three frames at 640 px: the goal, a step with a photo, a missed question.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [file, outdir, ...looks] = process.argv.slice(2);
  const html = fs.readFileSync(file, 'utf8');
  const b = await chromium.launch();
  for (const look of looks) {
    const css = look === 'paper' ? '' : fs.readFileSync(`/home/user/visualize-mcp/docs/design/light/${look}.css`, 'utf8');
    const tmp = `${outdir}/_${look}.html`;
    fs.writeFileSync(tmp, html.replace('</head>', `<style id="look">${css}</style></head>`));
    const p = await b.newPage({ viewport: { width: 640, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/wikimedia|ERR_/.test(m.text()) && errs.push(m.text()));
    await p.route(/wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/png', body: fs.readFileSync(process.env.PHOTO) }));
    await p.goto('file://' + tmp);
    await p.waitForSelector('html[data-ready]');
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${outdir}/${look}-1-goal.png` });
    const press = async () => { await p.locator('.step[data-state="now"] [data-primary]').click(); await p.waitForTimeout(250); };
    const show = async () => { await p.evaluate(() => { const s = document.querySelector('.step[data-state="now"]'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 74); }); await p.waitForTimeout(300); };
    await press(); await show();
    await p.screenshot({ path: `${outdir}/${look}-2-photo.png` });
    for (let i = 0; i < 6 && !(await p.locator('.step[data-state="now"] .opt').count()); i++) await press();
    await p.locator('.step[data-state="now"] .opt').first().click();
    await press(); await p.waitForTimeout(300);
    await p.evaluate(() => { const s = document.querySelector('.step[data-state="now"]'); const r = s.getBoundingClientRect(); window.scrollTo(0, r.top + scrollY - 74); });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${outdir}/${look}-3-quiz.png` });
    console.log(look, 'errors:', errs.length ? errs.join(' | ') : 'none');
    await p.close();
    fs.unlinkSync(tmp);
  }
  await b.close();
})();
