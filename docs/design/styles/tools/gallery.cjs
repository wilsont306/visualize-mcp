// Every style on the real cube lesson at 640 px: a wrong answer, and the opening card. The four built-in styles come
// from the settings; the twelve new ones are docs/design/styles/<name>.css over the Clean style.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const file = '/tmp/claude-0/s/187930985799/scratchpad/clean/cube.html';
  const out = '/tmp/claude-0/s/187930985799/scratchpad/gallery/';
  const dir = '/home/user/visualize-mcp/docs/design/styles/';
  const html = fs.readFileSync(file, 'utf8');
  const builtIn = ['bold', 'soft', 'playful', 'clean'];
  const fresh = ['pop', 'glass', 'terminal', 'editorial', 'pastel', 'sport', 'comic', 'swiss', 'sage', 'retro', 'blueprint', 'chalkboard'];
  const b = await chromium.launch();
  const errs = [];
  for (const name of [...builtIn, ...fresh]) {
    const css = builtIn.includes(name) ? '' : fs.readFileSync(dir + name + '.css', 'utf8');
    const tmp = `${out}_${name}.html`;
    fs.writeFileSync(tmp, html.replace('</head>', `<style id="look">${css}</style></head>`));
    for (const state of ['wrong', 'goal']) {
      const p = await b.newPage({ viewport: { width: 640, height: state === 'goal' ? 900 : 760 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce' });
      p.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
      await p.route(/wikimedia\.org/, (r) => r.fulfill({ contentType: 'image/png', body: fs.readFileSync('/tmp/claude-0/s/187930985799/scratchpad/cube.img') }));
      await p.addInitScript((v) => localStorage.setItem('learn-settings', v), JSON.stringify({ style: builtIn.includes(name) ? name : 'clean' }));
      await p.goto('file://' + tmp);
      await p.waitForSelector('html[data-ready]');
      await p.waitForTimeout(250);
      const now = p.locator('.step[data-state="now"]');
      if (state === 'wrong') {
        await now.getByRole('button', { name: 'I can already: test me' }).click();
        await now.locator('.opt').first().click();
        await now.getByRole('button', { name: 'Think so' }).click();
        await p.waitForTimeout(150);
      }
      await p.screenshot({ path: `${out}${name}-${state}.png` });
      await p.close();
    }
    fs.unlinkSync(tmp);
  }
  console.log('errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close();
})();
