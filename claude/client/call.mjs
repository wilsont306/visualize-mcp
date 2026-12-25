// node call.mjs <tool> <args.json | -> [tag] [--server head]   prints what Claude would read
import { connect } from 'node:net'; import { readFileSync } from 'node:fs';
const [name, file, tag = ''] = process.argv.slice(2); const srv = (process.argv.indexOf('--server') > 0) ? process.argv[process.argv.indexOf('--server') + 1] : 'head';
const method = name.startsWith('prompt:') ? 'prompts/get' : name.startsWith('res:') ? 'resources/read' : 'tools/call';
const args = file === '-' ? {} : file.trim().startsWith('{') ? JSON.parse(file) : JSON.parse(readFileSync(file, 'utf8'));
const s = connect(`/tmp/claude-0/s/187930985799/scratchpad/whole/claude/client/${srv}.sock`); let b = '';
s.on('data', (d) => (b += d)); s.on('end', () => { const { rec, result } = JSON.parse(b); console.log(JSON.stringify(rec)); if (method === 'tools/call') { for (const c of result.content ?? []) console.log(c.type === 'text' ? c.text : `[${c.type}]`); if (result.structuredContent) console.log('structuredContent keys:', Object.keys(result.structuredContent).join(', '), 'letters', JSON.stringify(result.structuredContent).length); if (result._meta) console.log('_meta keys:', Object.keys(result._meta).join(', '), 'letters', JSON.stringify(result._meta).length);} else console.log(JSON.stringify(result, null, 1).slice(0, 4000)); });
s.end(JSON.stringify({ method, name: name.replace(/^(prompt|res):/, ''), args, tag }));
