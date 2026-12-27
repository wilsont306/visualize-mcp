// node --test page-tests/host-guidance.js (npm run test:host runs it with the others)
//
// The lessons Claude is asked to write: a goal, every step named, a reason with every answer, a guess before the
// explanation. The worked examples do what the guidance asks, so teach has no notes on them, and the opening card shows
// the goal and every step by its name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useHost, results, load, openHost, now, opened, shoot, client } from './harness.js';

useHost();

test('the worked examples follow the guidance: teach has no notes on them, and the opening card names the goal and every step', { timeout: 60000 }, async () => {
  for (const name of ['quicksort', 'python-basics', 'balisong-y2k']) {
    const ex = await load(name);
    const saved = await client.callTool({ name: 'save_research', arguments: ex.research });
    const taught = await client.callTool({ name: 'teach', arguments: { research: saved.structuredContent.research, lesson: ex.lesson } });
    assert.notEqual(taught.isError, true, taught.content?.[0]?.text);
    const text = taught.content.map((c) => c.text).join('\n');
    assert.doesNotMatch(text, /No "because"|No "title"/, `${name}: teach has nothing to point out`);
    const lesson = taught.structuredContent.lesson;
    assert.ok(lesson.goal, `${name} has a goal`);
    assert.ok(lesson.blocks.every((b) => b.title), `${name}: every step has a title`);
    // A guess comes before the explanation it tests: the quicksort quiz asks before the comparison explains.
    if (name === 'quicksort') {
      const order = lesson.blocks.map((b) => b.type);
      assert.ok(order.indexOf('quiz') < order.indexOf('compare'), order.join(', '));
    }
  }

  const { tab, frame, bridge, seen } = await openHost({ updateModelContext: { text: {} } });
  try {
    const { args, result } = results.quicksort;
    const lesson = result.structuredContent.lesson;
    await bridge.sendToolInput({ arguments: args });
    await bridge.sendToolResult(result);
    await opened(frame);
    assert.equal(await now(frame).locator('#goal-title').textContent(), lesson.goal);
    const names = now(frame).locator('.plan button .t');
    assert.deepEqual(await names.allTextContents(), lesson.blocks.map((b) => b.title), 'each step by its own name');
    assert.ok(await names.last().isVisible(), 'in view from the start');
    await shoot(tab, frame, 'guidance');
    assert.deepEqual(seen.errors, []);
  } finally {
    await tab.close();
  }
});
