#!/usr/bin/env node
// The learn MCP server over stdio, for an app on the student's own computer (Claude Desktop, Claude Code). Research is
// kept in a private temporary directory, and each lesson is also written there as a standalone page.
// With --http (or `npm run start:http`) it serves the hosted HTTP version instead: see http.js.

if (process.argv.includes('--http')) {
  await import('./http.js');
} else {
  const { createLearn } = await import('./learn.js');
  const { localStore } = await import('./store.js');
  const { StdioServerTransport } = await import('@modelcontextprotocol/server/stdio');
  const { buildLesson } = await import('./page.js');
  const buildServer = createLearn(localStore(), { page: () => buildLesson(), bake: buildLesson });
  const server = await buildServer();
  await server.connect(new StdioServerTransport());
}
