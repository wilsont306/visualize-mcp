// The project's own example lessons through save_research and teach: what does the server tell Claude about them?
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const D = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page/docs/examples/';
const call = (tool, args) => { writeFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/claude/lessons/x-args.json', JSON.stringify(args)); return execFileSync('node', ['client/call.mjs', tool, 'lessons/x-args.json', 'example'], { encoding: 'utf8' }); };
for (const name of process.argv.slice(2)) {
  const ex = JSON.parse(readFileSync(D + name + '.json', 'utf8'));
  const saved = call('save_research', ex.research); const id = saved.match(/r-[0-9a-f]{24}/)[0];
  const shown = ex.lesson.blocks.filter((b) => b.step !== false); const q = shown.reduce((n, b) => n + (b.questions?.length ?? b.problems?.length ?? 0), 0);
  console.log(`######## ${name}: ${q} questions or problems, ${shown.filter((b) => !b.questions && !b.problems).length} steps that teach (${shown.map((b) => b.type).join(', ')})`);
  console.log('SAVE_RESEARCH SAYS:', saved.split('\n').filter((l) => /Keep it to|minutes/.test(l)).slice(1).join(' '));
  const taught = call('teach', { research: id, lesson: ex.lesson });
  console.log('TEACH SAYS:', taught.split('\n').filter((l) => /It takes about|longest|Hard to follow|^- blocks|^- lesson|No photos|send it again/.test(l)).join('\n'));
}
