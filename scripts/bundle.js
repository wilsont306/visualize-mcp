#!/usr/bin/env node
// Builds the one-click Claude Desktop bundle: `npm run bundle` writes visualize-mcp.mcpb in the repo root.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const stage = mkdtempSync(join(tmpdir(), 'visualize-mcpb-'));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: stage, stdio: 'inherit' });

for (const name of ['src', 'assets', 'package.json', 'package-lock.json', 'LICENSE', 'README.md']) {
  cpSync(join(root, name), join(stage, name), { recursive: true });
}
writeFileSync(
  join(stage, 'manifest.json'),
  JSON.stringify(
    {
      manifest_version: '0.4',
      name: pkg.name,
      display_name: 'Visualize: physics lessons',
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

run('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund']);
run('npx', ['-y', '@anthropic-ai/mcpb@2', 'pack', '.', join(root, `${pkg.name}.mcpb`)]);
