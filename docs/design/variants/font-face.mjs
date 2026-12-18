// Prints an @font-face rule with a Fontsource font inlined as base64 (Latin subset, woff2),
// so a mockup works offline and looks the same on every machine.
// Usage: node docs/design/variants/font-face.mjs <fontsource-name> <weight> [normal|italic] ["Family Name"]
// Example: node docs/design/variants/font-face.mjs source-serif-4 400 normal "Source Serif 4" >> faces.css
// The package is installed into a temp folder the first time (from the npm registry).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [name, weight = '400', style = 'normal', family] = process.argv.slice(2);
if (!name) { console.error('usage: font-face.mjs <fontsource-name> <weight> [normal|italic] ["Family Name"]'); process.exit(2); }
const prefix = join(tmpdir(), 'design-fonts', name);
const pkg = join(prefix, 'node_modules', '@fontsource', name);
if (!existsSync(pkg)) {
  mkdirSync(prefix, { recursive: true });
  execFileSync('npm', ['install', '--no-save', '--no-audit', '--no-fund', '--prefix', prefix, `@fontsource/${name}`], { stdio: 'ignore' });
}
const file = join(pkg, 'files', `${name}-latin-${weight}-${style}.woff2`);
if (!existsSync(file)) { console.error(`not found: ${file}`); process.exit(1); }
const fam = family ?? JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).description?.match(/^(.+?) font/i)?.[1] ?? name;
const data = readFileSync(file).toString('base64');
console.log(`@font-face { font-family: "${fam}"; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url(data:font/woff2;base64,${data}) format("woff2"); }`);
console.error(`${fam} ${weight} ${style}: ${Math.round(data.length / 1024)} KB inlined`);
