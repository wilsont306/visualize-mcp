#!/usr/bin/env node
// The learn MCP server over stdio, for an app on the student's own computer (Claude Desktop, Claude Code). Research is
// kept in a private temporary directory, and each lesson is also written there as a standalone page.
// With --http (or `npm run start:http`) it serves the hosted HTTP version instead: see http.js.
import { createLearn } from './learn.js';
import { localStore } from './store.js';

if (process.argv.includes('--http')) {
  await import('./http.js');
} else {
  const { StdioServerTransport } = await import('@modelcontextprotocol/server/stdio');
  const buildServer = createLearn(localStore());
  await buildServer().connect(new StdioServerTransport());
}
