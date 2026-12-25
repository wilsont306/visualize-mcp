// Compares what is live with the files here, at both addresses of the website: node site/tools/live.mjs
// Or at one of them, or at any other address: node site/tools/live.mjs pages      With --wait it looks again for up to two minutes, as what has just gone live is not everywhere at once.
import { setTimeout as pause } from 'node:timers/promises';
import { differences, published } from './files.mjs';

const LIVE = { worker: 'https://visualize-mcp.wilstang306.workers.dev', pages: 'https://learn-mcp.pages.dev' };

const words = process.argv.slice(2), until = Date.now() + (words.includes('--wait') ? 120000 : 0), asked = words.filter((word) => word !== '--wait'), files = await published();
for (const name of asked.length ? asked : Object.keys(LIVE)) {
  const address = LIVE[name] ?? name;
  if (!URL.canParse(address)) throw new Error(`What is ${name}? It has to be ${Object.keys(LIVE).join(' or ')}, or an address that starts with https://`);
  let found = await differences(address, files);
  while (found.length && Date.now() < until) {
    await pause(5000);
    found = await differences(address, files);
  }
  if (found.length) process.exitCode = 1;
  console.log(found.length ? `${address} is not like the ${files.length} files here:\n  ${found.slice(0, 12).join('\n  ')}${found.length > 12 ? `\n  and ${found.length - 12} more` : ''}` : `${address} is like the ${files.length} files here.`);
}
