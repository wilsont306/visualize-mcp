// FEATURES.md names a page test and a picture for each feature. Node reports a pass for a name that no test has,
// so whoever runs an old name is told that all is well. These tests keep the names and the pictures true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const at = (path) => new URL(`../${path}`, import.meta.url);
const TEXT = await readFile(at('FEATURES.md'), 'utf8');
// Its paragraphs, headings, list items and pictures, each as one line
const PARTS = TEXT.split(/\n(?=\s*(?:[-#<]|\n))/).map((part) => part.replace(/\s+/g, ' '));
const there = (path) => access(at(path)).then(() => true, () => false);

// The names in a test file, as they are written there: what a name fills in while it runs stays `${…}`.
async function namesIn(file) {
  const code = await readFile(at(file), 'utf8');
  return [...code.matchAll(/(?<![.\w])test\((['"`])((?:\\.|(?!\1)[^\\])+)\1/g)].map(([, , name]) => name.replace(/\\(.)/g, '$1'));
}

test('every test FEATURES.md names is in the file it names', async () => {
  const wrong = [];
  let count = 0;
  // A file in backticks, and after it, in quotation marks, the tests of that file
  const named = PARTS.flatMap((part) => [...part.matchAll(/`((?:page-tests|test)\/[^`]+\.js)`([^`]*)/g)].map(([, file, after]) => [file, after]));
  // A command that runs one test: its name, then its file
  const run = [...TEXT.matchAll(/--test-name-pattern=("[^"]+") (\S+\.js)/g)].map(([, name, file]) => [file, name]);
  assert.ok(run.length, 'the command that runs one test is read');
  for (const [file, after] of [...named, ...run]) {
    if (!(await there(file))) { wrong.push(`${file} is not there`); continue; }
    const names = await namesIn(file);
    for (const [, name] of after.matchAll(/"([^"]+)"/g)) {
      count += 1;
      // Read as `--test-name-pattern` reads it, since FEATURES.md says to run a test that way
      if (!names.some((one) => new RegExp(name).test(one))) wrong.push(`${file} has no test "${name}"`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(count > 10, `${count} tests are named`);
});

test('every picture FEATURES.md names is in docs/screenshots', async () => {
  const pictures = [...new Set([...TEXT.matchAll(/[\w-]+\.(?:png|webp)\b/g)].map(([name]) => name))], wrong = [];
  for (const name of pictures) if (!(await there(`docs/screenshots/${name}`))) wrong.push(name);
  assert.deepEqual(wrong, []);
  assert.ok(pictures.length > 10, `${pictures.length} pictures are named`);
});
