// One chat's connection to the learn server, kept open: other scripts send it calls over a local socket.
// Every call is written to logs/calls.jsonl with the letters that went in and came back.
import { appendFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
const REPO = resolve(process.argv[2]);
const NAME = process.argv[3] ?? 'head';
const ROOT = '/tmp/claude-0/s/187930985799/scratchpad/whole/claude';
const need = createRequire(join(REPO, 'package.json'));
const { Client } = need('@modelcontextprotocol/client');
const { StdioClientTransport, getDefaultEnvironment } = need('@modelcontextprotocol/client/stdio');
const data = join(ROOT, 'data', NAME); mkdirSync(data, { recursive: true });
const network = Object.fromEntries(Object.entries(process.env).filter(([k]) => /proxy|NODE_EXTRA_CA_CERTS|SSL_CERT/i.test(k)));
const client = new Client({ name: 'claude-ai', version: '1.0.0' });
const transport = new StdioClientTransport({ command: process.execPath, args: [join(REPO, 'src/server.js')], env: { ...getDefaultEnvironment(), ...network, TMPDIR: data, LEARN_DATA_DIR: data }, stderr: 'pipe' });
await client.connect(transport);
transport.stderr?.on('data', (d) => appendFileSync(join(ROOT, 'logs', `${NAME}.stderr`), d));
const out = join(ROOT, 'logs', NAME); mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'instructions.txt'), client.getInstructions() ?? '');
const tools = await client.listTools(); writeFileSync(join(out, 'tools.json'), JSON.stringify(tools, null, 1));
let prompts = { prompts: [] }; try { prompts = await client.listPrompts(); } catch (e) { writeFileSync(join(out, 'prompts.err'), String(e)); }
writeFileSync(join(out, 'prompts.json'), JSON.stringify(prompts, null, 1));
let resources = { resources: [] }; try { resources = await client.listResources(); } catch (e) { writeFileSync(join(out, 'resources.err'), String(e)); }
writeFileSync(join(out, 'resources.json'), JSON.stringify(resources, null, 1));
writeFileSync(join(out, 'capabilities.json'), JSON.stringify(client.getServerCapabilities(), null, 1));
const SOCK = join(ROOT, `client/${NAME}.sock`); if (existsSync(SOCK)) rmSync(SOCK);
let n = 0;
createServer({ allowHalfOpen: true }, (s) => {
  let b = ''; s.on('data', (d) => (b += d)); s.on('end', async () => {
    const { method = 'tools/call', name, args, tag } = JSON.parse(b);
    const t = Date.now(); let r, err;
    try {
      r = method === 'tools/call' ? await client.callTool({ name, arguments: args }) : method === 'prompts/get' ? await client.getPrompt({ name, arguments: args }) : await client.readResource({ uri: name });
    } catch (e) { err = { isError: true, thrown: true, content: [{ type: 'text', text: `${e.name} ${e.code ?? ''}: ${e.message}` }] }; }
    r ??= err; n++;
    const text = (r.content ?? []).map((c) => c.text ?? '').join('\n');
    const wrote = JSON.stringify(args ?? {}).length;
    const rec = { n, at: new Date().toISOString(), ms: Date.now() - t, method, name, tag, wrote, read: text.length, structured: r.structuredContent ? JSON.stringify(r.structuredContent).length : 0, meta: r._meta ? JSON.stringify(r._meta).length : 0, isError: !!r.isError, thrown: !!r.thrown };
    appendFileSync(join(ROOT, 'logs', `${NAME}-calls.jsonl`), JSON.stringify(rec) + '\n');
    writeFileSync(join(out, `${String(n).padStart(3, '0')}-${name?.replace(/[^\w-]/g, '_')}${r.isError ? '-REFUSED' : ''}.json`), JSON.stringify({ args, result: r }, null, 1));
    s.end(JSON.stringify({ rec, result: r }));
  });
}).listen(SOCK);
process.on('SIGTERM', async () => { await client.close(); process.exit(0); });
console.log('ready', process.pid);
