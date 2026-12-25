import { stdio, hello } from './rpc.mjs';
const c = stdio('node', [process.argv[2]]); const r = await hello(c); const t = (await c.request('tools/list', {})).result.tools;
const page = (await c.request('resources/read', { uri: t.find((x) => x.name === 'teach')._meta.ui.resourceUri })).result.contents[0];
console.log('server says', r.result.serverInfo.version, '| page', page.uri, '| in the page', page.text.match(/const VERSION = '([^']+)'/)?.[1]); await c.close(); process.exit(0);
