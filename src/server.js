#!/usr/bin/env node
// The Visualize server over stdio, for an app on the student's own computer (Claude Desktop, Claude Code). Research is
// kept for 30 days in LEARN_DATA_DIR, or else in the user's own data folder (userDataDir in store.js), so they can come
// back to it. Each lesson is also written to a private temporary directory as a standalone page.
// With --http (or `npm run start:http`) it serves the hosted HTTP version instead: see http.js.

if (process.argv.includes('--http')) {
  await import('./http.js');
} else {
  const { createLearn, failure, MAX_CALL, TOO_LARGE } = await import('./learn.js');
  const { localStore, userDataDir } = await import('./store.js');
  const { StdioServerTransport } = await import('@modelcontextprotocol/server/stdio');
  const { buildLesson } = await import('./page.js');
  const { readModels, readPictures } = await import('./pictures.js');
  const store = localStore({ dir: process.env.LEARN_DATA_DIR || userDataDir() });
  const buildServer = createLearn(store, { page: () => buildLesson(), bake: buildLesson, pictures: await readPictures(), models: await readModels() });
  const server = await buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // A call larger than the hosted server takes is told so here too. (The transport has a limit of its own, 10 MB, past which
  // it ends the connection without a word.)
  const take = transport.onmessage;
  transport.onmessage = (message) => {
    const large = message.method === 'tools/call' && Buffer.byteLength(JSON.stringify(message)) > MAX_CALL;
    if (large) transport.send({ jsonrpc: '2.0', id: message.id, result: failure(TOO_LARGE) }).catch(() => {});
    else take(message);
  };
}
