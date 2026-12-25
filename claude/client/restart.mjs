// A new server process with the same data folder, as after a restart of the student's computer: does practice find the research again?
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const REPO = '/tmp/claude-0/s/187930985799/scratchpad/wt/look-page';
const need = createRequire(REPO + '/package.json');
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const env = JSON.parse(process.argv[2]);
const c = new Client({ name: 'restart', version: '0' });
await c.connect(new StdioClientTransport({ command: process.execPath, args: [REPO + '/src/server.js'], env: { ...getDefaultEnvironment(), ...env } }));
const p = JSON.parse(readFileSync('/tmp/claude-0/s/187930985799/scratchpad/whole/claude/lessons/d-practice-1.json', 'utf8'));
const r = await c.callTool({ name: 'practice', arguments: p });
console.log('same id after a restart:', r.isError ? 'REFUSED' : 'accepted', '|', r.content[0].text.slice(0, 160).replace(/\n/g, ' / '));
const bad = await c.callTool({ name: 'practice', arguments: { ...p, research: 'r-000000000000000000000000' } });
console.log('an id nobody saved:', bad.isError ? 'REFUSED' : 'accepted', '|', bad.content[0].text.slice(0, 400));
await c.close();
