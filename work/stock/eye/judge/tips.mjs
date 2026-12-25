// node tips.mjs : under every name's dot, which part is drawn there, and what lies under the whole dot (radius 2.7 px), at every width and step
import { readFileSync } from 'node:fs';
import { draw, print } from '/home/user/work/kit/src/scene/draw.js';
import { LOOKS } from '/home/user/work/kit/src/scene/look.js';
import { model } from '/home/user/work/kit/src/scene/model.js';
import { layout } from '/home/user/work/kit/src/scene/names.js';
import { scaled } from '/home/user/work/kit/src/scene/view.js';
import { mended } from '/home/user/work/kit/src/scene/author.js';
import { measure } from '/home/user/work/kit/tools/see.mjs';
const F = '/home/user/work/stock/eye/picture.json', { scene } = mended(JSON.parse(readFileSync(F)), { stock: true });
const K = 4;
for (const W of (process.argv[2] ?? '300,345,390,620,717').split(',').map(Number)) {
  const m = model(scene), l = layout(m, W, measure), v = scaled(l.v, K);
  console.log(`== ${W} px wide: ${l.W ?? W}x${l.H} ${l.small ? 'letters' : 'names'} faults ${JSON.stringify(l.faults)} hidden ${JSON.stringify(l.hidden)}`);
  for (let n = 0; n <= m.count; n++) {
    const pieces = m.at(n), s = draw(pieces, v, { look: LOOKS.light, lit: n > 0 }), q = print(pieces, v, { look: LOOKS.light, lit: n > 0 });
    for (const name of l.names) {
      const tip = name.tips[n]; if (!tip) { console.log(`  step ${n} ${name.id}: no tip`); continue; }
      const row = [];
      for (const [side, buf, at] of [['3d', s, tip.solid ?? tip.page], ['page', q, tip.page ?? tip.solid]]) {
        if (!at) { row.push(`${side}: none`); continue; }
        const who = buf.who; if (!who) { row.push(`${side}: ? `); continue; }
        const count = {}; let all = 0; const R = 2.7 * K;
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { if (x * x + y * y > R * R) continue; const a = Math.round(at[0] * K + x), b = Math.round(at[1] * K + y), k = who[b * v.W + a]; const id = k ? pieces[k - 1].id : '-'; count[id] = (count[id] ?? 0) + 1; all++; }
        const c = who[Math.round(at[1] * K) * v.W + Math.round(at[0] * K)], mid = c ? pieces[c - 1].id : '-';
        row.push(`${side} (${at.map((z) => z.toFixed(1))}) centre ${mid}; ${Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a, b]) => `${a} ${Math.round((100 * b) / all)}%`).join(' ')}`);
      }
      console.log(`  step ${n} ${name.letter} ${name.id}: ${row.join(' | ')}`);
    }
  }
}
