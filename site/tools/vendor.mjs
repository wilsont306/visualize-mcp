// Makes site/vendor/three.js: three.js in one file, with only the names the first screen and the lessons use.
//   node site/tools/vendor.mjs [another folder with node_modules/three]      (add --all while drawing: every name)
import { execSync } from 'node:child_process';
import { cp, readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { SITE } from './serve.mjs';

const [folder = join(SITE, '..')] = process.argv.slice(2).filter((word) => word !== '--all'), from = resolve(folder), all = process.argv.includes('--all');
const { version } = JSON.parse(await readFile(join(from, 'node_modules/three/package.json'), 'utf8'));
const files = await Promise.all((await readdir(join(SITE, 'hero'), { recursive: true })).filter((name) => name.endsWith('.js')).map((name) => readFile(join(SITE, 'hero', name), 'utf8')));
const lesson = (await readFile(join(SITE, 'lessons/lesson.js'), 'utf8')).match(/import\s*{([^}]*)}\s*from\s*"\.\.\/vendor\/three\.js"/)[1].split(',').map((name) => name.trim().split(' ')[0]);
const names = [...new Set([...lesson, ...files.flatMap((text) => [...text.matchAll(/\bT\.([A-Z]\w+)/g)].map((found) => found[1]))])].sort();
await build({
  stdin: { contents: all ? "export * from 'three';" : `export { ${names.join(', ')} } from 'three';`, resolveDir: from },
  bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', outfile: join(SITE, 'vendor/three.js'),
  banner: { js: `/* three.js ${version}, MIT licence, see three-LICENSE.txt. Made by site/tools/vendor.mjs. */` },
});
await cp(join(from, 'node_modules/three/LICENSE'), join(SITE, 'vendor/three-LICENSE.txt'));
const { size } = await stat(join(SITE, 'vendor/three.js'));
console.log(`three.js ${version}: ${all ? 'every name' : `${names.length} names`}, ${Math.round(size / 1024)} KB, ${Math.round(execSync(`gzip -9c ${join(SITE, 'vendor/three.js')}`, { maxBuffer: 1e8 }).length / 1024)} KB sent`);
