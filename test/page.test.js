// How the page is put together (src/page.js): its own modules go in without their comments.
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
  const lines = withoutComments("const a = 1; // goes\n  // goes\n/** goes\n * too */\n/* stays */ const b = `\n`;\n/* goes */\nconst c = '7 // 2';\n");
  assert.equal(lines, "const a = 1;\n/* stays */ const b = `\n`;\nconst c = '7 // 2';\n");
});

test('comments go from a source with Windows line ends too, and its code stays', () => {
  const source = "const a = 1; // goes\n  // goes\n/* goes */\nconst b = 2;\n";
  assert.equal(withoutComments(source.replaceAll('\n', '\r\n')).replaceAll('\r\n', '\n'), withoutComments(source));
});

test('the version is the same in every place that says it', async () => {
  const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');
  const { version } = JSON.parse(await read('package.json'));
  const lock = JSON.parse(await read('package-lock.json'));
  assert.deepEqual([lock.version, lock.packages[''].version], [version, version], 'package-lock.json');
  assert.equal((await read('src/learn.js')).match(/name: 'learn-mcp', version: '([^']+)'/)?.[1], version, 'src/learn.js');
  assert.equal((await read('src/page/lesson.js')).match(/^const VERSION = '([^']+)'/m)?.[1], version, 'src/page/lesson.js');
});
