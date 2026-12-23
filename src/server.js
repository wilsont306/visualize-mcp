#!/usr/bin/env node
// The learn MCP server over stdio, for an app on the student's own computer (Claude Desktop, Claude Code). Research is
// kept for 30 days in LEARN_DATA_DIR, or else in the user's own data folder (userDataDir in store.js), so they can come
// back to it. Each lesson is also written to a private temporary directory as a standalone page.
// With --http (or `npm run start:http`) it serves the hosted HTTP version instead: see http.js.

if (process.argv.includes('--http')) {
  await import('./http.js');
} else {
  const { createLearn } = await import('./learn.js');
  const { localStore, userDataDir } = await import('./store.js');
  const { StdioServerTransport } = await import('@modelcontextprotocol/server/stdio');
  const { buildLesson } = await import('./page.js');
  const store = localStore({ dir: process.env.LEARN_DATA_DIR || userDataDir() });
  const buildServer = createLearn(store, { page: () => buildLesson(), bake: buildLesson });
  const server = await buildServer();
  await server.connect(new StdioServerTransport());
}
