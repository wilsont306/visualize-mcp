// How the page is put together (src/page.js): its own modules go in without the lines that are only a comment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { buildLesson, withoutComments } from '../src/page.js';

test('the page is lighter without comments, and its code is the same without them', async () => {
  // The esbuild that wrangler brings along: it reads the code as a browser does, and writes both ways alike.
  const { transform } = createRequire(import.meta.resolve('wrangler'))('esbuild');
  const code = async (source) => (await transform(source, { minifyWhitespace: true, legalComments: 'none' })).code;
  const page = await buildLesson();
  const modules = [...page.matchAll(/^__m\["([^"]+)"\] = \(\(\) => \{$/gm)].map(([, key]) => key);
  assert.ok(modules.includes('page/lesson.js') && modules.length > 20, `${modules.length} modules`);
  for (const key of modules) {
    const source = await readFile(new URL(`../src/${key}`, import.meta.url), 'utf8');
    assert.equal(await code(withoutComments(source)), await code(source), `${key}: a line of code or text looks like a comment`);
  }
  const lines = withoutComments("const a = 1; // stays\n  // goes\n/** goes\n * too */\n/* stays */ const b = `\n`;\n/* goes */\nconst c = 2;\n");
  assert.equal(lines, 'const a = 1; // stays\n/* stays */ const b = `\n`;\nconst c = 2;\n');
});
