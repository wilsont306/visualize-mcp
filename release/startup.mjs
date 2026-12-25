// The start of a Worker as wrangler profiles it: how long from the first to the last sample that is not idle, by self time.
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const p = JSON.parse(readFileSync(f, 'utf8'));
  const name = new Map(p.nodes.map((n) => [n.id, n]));
  let busy = 0; const by = new Map();
  p.samples.forEach((s, i) => { const n = name.get(s); const d = p.timeDeltas[i] ?? 0; const fn = n.callFrame.functionName || '(anonymous)'; if (!['(idle)'].includes(fn)) busy += d; by.set(fn, (by.get(fn) ?? 0) + d); });
  console.log(f.split('/').slice(-2).join('/'), 'whole', ((p.endTime - p.startTime) / 1000).toFixed(1), 'ms; not idle', (busy / 1000).toFixed(1), 'ms; most:', [...by].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`).join(', '));
}
