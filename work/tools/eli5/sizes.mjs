// sizes.mjs <worktree>: how long the texts a model reads are.
import { pathToFileURL } from 'node:url';
const T = process.argv[2];
const { createLearn, INSTRUCTIONS } = await import(pathToFileURL(`${T}/src/learn.js`));
const { hostedStore } = await import(pathToFileURL(`${T}/src/store.js`));
const { createRequire } = await import('node:module');
const require = createRequire(`${T}/package.json`);
const { Client, InMemoryTransport } = await import(pathToFileURL(require.resolve('@modelcontextprotocol/client')));
const [a, b] = InMemoryTransport.createLinkedPair();
await (await createLearn(hostedStore(), { page: () => '<!doctype html><title>Lesson</title>' })()).connect(a);
const c = new Client({ name: 'x', version: '0' });
await c.connect(b);
const { tools } = await c.listTools();
for (const t of tools) console.log(t.name, JSON.stringify(t).length, 'description', t.description.length);
console.log('INSTRUCTIONS', INSTRUCTIONS.length, 'of 2048');
for (const kind of ['skill', 'algorithm', 'concept']) console.log('plan', kind, (await c.callTool({ name: 'research_plan', arguments: { topic: 'x', kind } })).content[0].text.length, 'of 2065');
await c.close();
