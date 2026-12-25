// entry.mjs <worktree>: how many characters each tool's entry takes in a chat's list of tools.
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const T = process.argv[2];
const require = createRequire(`${T}/package.json`);
const { Client } = await import(pathToFileURL(require.resolve('@modelcontextprotocol/client')));
const { StdioClientTransport } = await import(pathToFileURL(require.resolve('@modelcontextprotocol/client/stdio')));
const c = new Client({ name: 'x', version: '0' });
await c.connect(new StdioClientTransport({ command: process.execPath, args: [`${T}/src/server.js`] }));
const { tools } = await c.listTools();
for (const t of tools) console.log(t.name, JSON.stringify(t).length);
console.log('the page:', tools.find((t) => t.name === 'teach')._meta.ui.resourceUri);
await c.close();
