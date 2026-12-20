// node sheet.js <dir> <out.png> <frame> <look:Title...>: the looks side by side for one frame, each titled.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [dir, out, frame, ...looks] = process.argv.slice(2);
  const cells = looks.map((l) => { const [k, t] = l.split(':'); const img = fs.readFileSync(`${dir}/${k}-${frame}.png`).toString('base64');
    return `<figure><figcaption>${t}</figcaption><img src="data:image/png;base64,${img}"></figure>`; }).join('');
  const cols = Math.min(looks.length, 3);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: cols * 340 + 40, height: 400 }, deviceScaleFactor: 2 });
  await p.setContent(`<style>body{margin:0;padding:20px;background:#E9E7E1;font:600 15px system-ui;color:#222}
    main{display:grid;grid-template-columns:repeat(${cols},320px);gap:20px}figure{margin:0}figcaption{margin:0 0 8px}
    img{width:320px;display:block;border-radius:8px;box-shadow:0 1px 3px #0002,0 6px 20px #0001}</style><main>${cells}</main>`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: out, fullPage: true });
  await b.close();
})();
