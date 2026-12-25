// npm run test:host (this file: node --test page-tests/host-small.js)
//
// A photo's credit, and Ask and the other messages in a lesson opened as a page of its own, where there is no chat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openHost, useHost, now, mediaFor, results, opened, picture } from './harness.js';

useHost(['quicksort']);

test('a photo’s credit names its author and licence, or says that they are on Wikimedia Commons, which it links to', { timeout: 60000 }, async () => {
  const cases = [
    [{}, 'Photo: Mat Fascione, CC BY-SA 2.0, Wikimedia Commons'],
    [{ author: null, license: null, unchecked: true }, 'Photo: author and licence on Wikimedia Commons'],
    [{ author: null }, 'Photo: CC BY-SA 2.0, author on Wikimedia Commons'],
    [{ license: null }, 'Photo: Mat Fascione, licence on Wikimedia Commons'],
  ];
  for (const [changes, says] of cases) {
    const host = await openHost({ openLinks: {} });
    try {
      await host.tab.route(/upload\.wikimedia\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: picture(960, 533) }));
      const { args, result } = results.quicksort;
      const { lesson: photo } = mediaFor('landscape');
      await host.bridge.sendToolInput({ arguments: args });
      await host.bridge.sendToolResult({ ...result, structuredContent: { ...result.structuredContent, media: { lesson: { ...photo, ...changes } } } });
      await opened(host.frame);
      const credit = now(host.frame).locator('.credit');
      assert.equal(await credit.textContent(), says);
      assert.equal(await credit.locator('a').getAttribute('href'), photo.page);
    } finally {
      await host.tab.close();
    }
  }
});
