// Builds the one-file lesson page. three.js and the MCP Apps browser bundle are inlined from node_modules. The page's
// own code (the lesson app, the engines it runs, the checks and the drawing) is inlined into one module script,
// each file as a function returning its exports, in dependency order. The handwriting font is inlined as base64. The
// page needs no network access, except the hand and body tracker for comparing footage, fetched when first used.
import { readFile } from 'node:fs/promises';
import { cssTokens } from './page/palette.js';

const SRC = new URL('./', import.meta.url);
const FONT = '@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2';
const HTML = 'page/lesson.html';
const APP = 'page/lesson.js';

// Splits an ES module into its body and the names in its trailing `export {...}`.
function splitModule(source) {
  const m = source.match(/export\s*\{([^}]*)\};?\s*$/);
  if (!m) throw new Error('bundle has no trailing export list');
  const exported = m[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => item.replace(/^(\S+)\s+as\s+(\S+)$/, '$2: $1'));
  return { body: source.slice(0, m.index), exported };
}

// three.module.js imports from and re-exports three.core.js. Both become functions, so their names stay separate.
function inlineThree(moduleSource, coreSource) {
  const core = splitModule(coreSource);
  const mod = splitModule(moduleSource);
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const imp = mod.body.match(/import\s*\{([^}]*)\}\s*from\s*['"]\.\/three\.core\.js['"];?/);
  if (!imp) throw new Error('three.module.js: expected an import from ./three.core.js');
  const reexp = mod.body.match(/export\s*\{([^}]*)\}\s*from\s*['"]\.\/three\.core\.js['"];?/);
  if (!reexp) throw new Error('three.module.js: expected a re-export from ./three.core.js');
  const bound = list(imp[1]).map((item) => item.replace(/\s+as\s+/, ': '));
  const reexported = list(reexp[1]).map((item) => item.replace(/^(\S+)\s+as\s+(\S+)$/, (_, from, to) => `${to}: __core.${from}`).replace(/^(\S+)$/, '$1: __core.$1'));
  const body = mod.body.replace(imp[0], () => `const { ${bound.join(', ')} } = __core;`).replace(reexp[0], () => '');
  const exportsOut = [...mod.exported, ...reexported];
  return `var THREE = (function (__core) {\n${body}\nreturn { ${exportsOut.join(', ')} };\n})((function () {\n${core.body}\nreturn { ${core.exported.join(', ')} };\n})());`;
}

function inlineExtApps(source) {
  const { body, exported } = splitModule(source);
  return `var ExtApps = (function () {\n${body}\nreturn { ${exported.join(', ')} };\n})();`;
}

// Inlined code must not break out of its <script> tag.
function safe(code) {
  if (code.includes('<!--')) throw new Error('inlined code contains "<!--"');
  return code.replace(/<\/script/gi, '<\\/script');
}

// Scene params as a script. "<" becomes <, so no string can close the tag.
export function bakeParams(scene) {
  const json = JSON.stringify(scene).replace(/</g, '\\u003c');
  return `<script>window.__PARAMS__ = ${json};</script>`;
}

// The path of a module under src/, which names it in the page: "page/doodle.js".
function keyOf(url) {
  if (!url.href.startsWith(SRC.href)) throw new Error(`${url.href} is outside src/`);
  return url.href.slice(SRC.href.length);
}

// A module without its comments: the lines that are only that, and what stands behind a line of code. They are for who reads the
// source: the page is a fifth of its own code lighter without them. test/page.test.js holds that no code and no text goes with them.
export const withoutComments = (source) => source.replace(/^[ \t]*(?:\/\/.*|\/\*(?:(?!\*\/)[^])*\*\/[ \t]*)\n/gm, '').replace(/(?<=[;{},([]) +\/\/ .*$/gm, '');

// One of our modules as a function that returns its exports. src/ uses only named imports from relative paths
// and `export function|const|let|class`, so that is all this accepts: anything else fails the build, not the page.
export function moduleFunction(key, source) {
  const imports = [];
  let body = source.replace(/^import\s*\{([^}]*)\}\s*from\s*'(\.{1,2}\/[^']+)';[ \t]*$/gm, (_, names, from) => {
    const dep = keyOf(new URL(from, new URL(key, SRC)));
    imports.push(dep);
    const bound = names
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
      .map((n) => n.replace(/\s+as\s+/, ': '));
    return `const { ${bound.join(', ')} } = __m[${JSON.stringify(dep)}];`;
  });
  if (/^\s*import\b/m.test(body)) throw new Error(`${key}: only named imports from relative paths can be inlined`);
  const names = [];
  body = body.replace(/^export\s+(async\s+function\*?|function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => {
    names.push(name);
    return `${kind} ${name}`;
  });
  if (/^\s*export\b/m.test(body)) throw new Error(`${key}: only "export function|const|let|class <name>" can be inlined`);
  return { imports, code: `__m[${JSON.stringify(key)}] = (() => {\n${body}\nreturn { ${names.join(', ')} };\n})();` };
}

// Every module the page needs, each after the modules it imports.
async function pageModules(roots) {
  const done = new Set();
  const visiting = new Set();
  const order = [];
  async function visit(key) {
    if (done.has(key)) return;
    if (visiting.has(key)) throw new Error(`import cycle through ${key}`);
    visiting.add(key);
    const m = moduleFunction(key, withoutComments(await readFile(new URL(key, SRC), 'utf8')));
    for (const dep of m.imports) await visit(dep);
    visiting.delete(key);
    done.add(key);
    order.push(m.code);
  }
  for (const key of roots) await visit(key);
  return order;
}

let parts;
async function loadParts() {
  if (!parts) {
    const threeUrl = import.meta.resolve('three');
    const extUrl = import.meta.resolve('@modelcontextprotocol/ext-apps/app-with-deps');
    const [threeMod, threeCore, ext, page, font, modules] = await Promise.all([
      readFile(new URL(threeUrl), 'utf8'),
      readFile(new URL('./three.core.js', threeUrl), 'utf8'),
      readFile(new URL(extUrl), 'utf8'),
      readFile(new URL(HTML, SRC), 'utf8'),
      readFile(new URL(import.meta.resolve(FONT))),
      pageModules([APP]),
    ]);
    const script = [
      '// Font: Patrick Hand, Copyright (c) 2010-2012 Patrick Wagesreiter, SIL Open Font License 1.1 (https://openfontlicense.org).',
      'const __m = Object.create(null);',
      ...modules,
      `__m[${JSON.stringify(APP)}].start({ font: ${JSON.stringify(font.toString('base64'))} });`,
    ].join('\n');
    parts = {
      three: inlineThree(threeMod, threeCore),
      ext: inlineExtApps(ext),
      page: page.replace('<!--TOKENS-->', () => cssTokens()),
      script,
    };
  }
  return parts;
}

// baked is { brief, lesson } to bake into a standalone copy; omit it for the MCP resource, which gets them from the
// tool result.
export async function buildLesson(baked = null) {
  const p = await loadParts();
  return p.page
    .replace('<!--PARAMS-->', () => (baked ? bakeParams(baked) : ''))
    .replace('<!--THREE-->', () => `<script>\n${safe(p.three)}\n</script>`)
    .replace('<!--EXT_APPS-->', () => `<script>\n${safe(p.ext)}\n</script>`)
    .replace('<!--MODULES-->', () => safe(p.script));
}
