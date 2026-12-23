// Tests can be run by name (node --test --test-name-pattern), and most files then have none of that name. Node runs such a
// file's after() all the same, while its before() still has to end: the file is called failed, or what before() starts is
// left running and the run never ends. So a file here starts what its tests need before the first of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

test('a file with something to close passes, and ends, when no test in it has the name asked for', async () => {
  const names = (await readdir(new URL('./', import.meta.url))).filter((name) => name.endsWith('.test.js'));
  const closing = [];
  for (const file of names.map((name) => new URL(name, import.meta.url))) if (/^after\(/m.test(await readFile(file, 'utf8'))) closing.push(fileURLToPath(file));
  assert.ok(closing.length > 0);
  // Without this one, which a file of a run has, node --test runs its files.
  const { NODE_TEST_CONTEXT: _ours, ...env } = process.env;
  const args = ['--test', '--test-name-pattern=^no test has this name$', '--test-timeout=30000', '--test-reporter=tap', ...closing];
  const failed = await promisify(execFile)(process.execPath, args, { env }).then(() => null, (err) => err.stdout);
  assert.equal(failed, null);
});
