#!/usr/bin/env node
// Builds the one-click Claude Desktop bundle: `npm run bundle` writes visualize-mcp.mcpb in the repo root.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const stage = mkdtempSync(join(tmpdir(), 'visualize-mcpb-'));
// Runs npm. Under `npm run`, npm's own script is in npm_execpath, so Node runs it directly: on Windows npm is a .cmd
// file, which execFileSync cannot start without a shell. Run any other way, it falls back to that shell on Windows.
const npmCli = process.env.npm_execpath;
const npm = (args) =>
  npmCli && /npm-cli\.js$/.test(npmCli)
    ? execFileSync(process.execPath, [npmCli, ...args], { cwd: stage, stdio: 'inherit' })
    : execFileSync('npm', args.map((a) => (process.platform === 'win32' && /\s/.test(a) ? `"${a}"` : a)), { cwd: stage, stdio: 'inherit', shell: process.platform === 'win32' });

for (const name of ['src', 'assets', 'package.json', 'package-lock.json', 'LICENSE', 'README.md']) {
  cpSync(join(root, name), join(stage, name), { recursive: true });
}
writeFileSync(
  join(stage, 'manifest.json'),
  JSON.stringify(
    {
      manifest_version: '0.4',
      name: pkg.name,
      display_name: 'Visualize: learn anything',
      version: pkg.version,
      description: pkg.description,
      author: { name: 'wilsont306' },
      license: pkg.license,
      repository: { type: 'git', url: 'https://github.com/wilsont306/visualize-mcp' },
      icon: 'assets/icon.png',
      server: {
        type: 'node',
        entry_point: 'src/server.js',
        mcp_config: { command: 'node', args: ['${__dirname}/src/server.js'] },
      },
      compatibility: { platforms: ['darwin', 'win32', 'linux'], runtimes: { node: pkg.engines.node } },
    },
    null,
    2,
  ),
);
// The page inlines only three's built module; its examples and sources are 16 MB the server never reads.
writeFileSync(join(stage, '.mcpbignore'), ['*.test.js', 'node_modules/three/examples', 'node_modules/three/src', ''].join('\n'));

npm(['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund']);
npm(['exec', '--yes', '--', '@anthropic-ai/mcpb@2', 'pack', '.', join(root, `${pkg.name}.mcpb`)]);
