// Starts an installed server over stdio, lists its tools, saves the research of an example, teaches it, reads the page.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { stdio, hello, tool } from './rpc.mjs';
const [, , label, example, out, command, ...args] = process.argv;
rmSync(out, { recursive: true, force: true }); mkdirSync(`${out}/tmp`, { recursive: true });
const ex = JSON.parse(readFileSync(example, 'utf8'));
const t0 = performance.now();
const c = stdio(command, args, { cwd: out, env: { PATH: process.env.PATH, HOME: `${out}/home`, TMPDIR: `${out}/tmp`, ...(process.env.npm_config_cache ? { npm_config_cache: process.env.npm_config_cache } : {}), HTTPS_PROXY: process.env.HTTPS_PROXY, NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS } });
const init = await hello(c);
console.log(label, 'ready after', Math.round(performance.now() - t0), 'ms;', JSON.stringify(init.result?.serverInfo ?? init.error), 'protocol', init.result?.protocolVersion, 'capabilities', JSON.stringify(init.result?.capabilities));
if (init.error) { await c.close(); process.exit(1); }
const tools = (await c.request('tools/list', {})).result.tools;
console.log('tools:', tools.map((t) => `${t.name}${t._meta?.ui ? ` -> ${t._meta.ui.resourceUri}` : ''}`).join(', '), `(${JSON.stringify(tools).length} characters)`);
const saved = await tool(c, 'save_research', ex.research);
console.log('save_research:', saved.isError ? 'REFUSED' : 'ok', saved.structuredContent?.research, saved.isError ? saved.text : '');
const taught = await tool(c, 'teach', { research: saved.structuredContent?.research, lesson: ex.lesson });
console.log('teach:', taught.isError || taught.error ? 'REFUSED' : 'ok', '\n' + (taught.text ?? JSON.stringify(taught.error)));
const uri = tools.find((t) => t.name === 'teach')._meta.ui.resourceUri;
const page = (await c.request('resources/read', { uri })).result.contents[0];
writeFileSync(`${out}/page.html`, page.text);
writeFileSync(`${out}/result.json`, JSON.stringify(taught));
writeFileSync(`${out}/tools.json`, JSON.stringify(tools, null, 1));
writeFileSync(`${out}/init.json`, JSON.stringify(init, null, 1));
console.log('page:', uri, page.mimeType, page.text.length, 'characters', JSON.stringify(page._meta));
const file = taught.text?.match(/File: (.*)/)?.[1];
console.log('file:', file);
console.log('stderr:', JSON.stringify(c.stderr().slice(0, 600)));
const end = await c.close();
console.log('ended', JSON.stringify({ code: end.code, sig: end.sig }));
