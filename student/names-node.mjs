// Where the names of the photosynthesis drawing go, without a browser: node names-node.mjs <doodle.js> <width> [height]
import { readFileSync } from 'node:fs';
const [file, width = '431', height = '360'] = process.argv.slice(2);
const { fitLabels } = await import(file);
const lesson = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/docs/examples/photosynthesis-notes.json', 'utf8')).lesson;
const block = lesson.blocks.find((b) => b.type === 'diagram');
const W = { chloroplast: 72, light: 28, 'ATP, NADPH': 82, 'CO₂': 26, water: 37, stroma: 45, thylakoids: 66, 'Calvin cycle': 78, oxygen: 47, sugar: 37, 'ADP, NADP⁺': 80 };
const widthOf = (t) => W[t] ?? t.length * 7.4;
const L = fitLabels(block, { width: +width, height: +height, type: { line: 20, base: 15, width: widthOf } });
console.log(`width ${width}: scale ${L.S.toFixed(3)} share ${L.share.toFixed(2)} drawing ${Math.round(L.W)}x${Math.round(L.H)}`);
const at = (on) => L.labels.find((l) => l.on === on || l.text === on);
for (const t of ['stroma', 'ADP, NADP⁺', 'ATP, NADPH', 'thylakoids', 'Calvin cycle']) { const l = L.labels.find((x) => x.text === t); console.log('  ', t.padEnd(12), l.side.padEnd(6), 'box', l.box.map((v) => Math.round(v)).join(' '), 'line', l.leader ? l.leader.map((p) => p.map((v) => Math.round(v)).join(',')).join(' -> ') : '-'); }
void at;
