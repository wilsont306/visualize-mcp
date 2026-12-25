import { readFileSync } from 'node:fs';
const l = JSON.parse(readFileSync(`/tmp/claude-0/s/187930985799/scratchpad/whole/student/shots/${process.argv[2]}/log.json`, 'utf8'));
for (const x of l.log) console.log(x.id, x.label, process.argv[3] === 'w' ? `\n${x.text}\n` : '');
console.log('errors', JSON.stringify(l.seen.errors).slice(0, 500), 'failed', JSON.stringify(l.seen.failed ?? []).slice(0, 300));
