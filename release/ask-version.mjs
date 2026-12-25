import { stdio, hello } from './rpc.mjs';
const c = stdio(process.argv[2], process.argv.slice(3), { env: process.env, cwd: process.env.AT ?? process.cwd() });
const t = performance.now(); const r = await hello(c); console.log(`${process.argv.slice(2).join(' ')}: ${JSON.stringify(r.result?.serverInfo ?? r.error)} in ${(performance.now() - t).toFixed(0)} ms`); await c.close(); process.exit(0);
