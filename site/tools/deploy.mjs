// Puts the website live as it lies here, at both its addresses: npm run deploy:site      (once before that: npx wrangler login; and to try all but the uploads: node site/tools/deploy.mjs --dry-run)
// It packs it, checks the packed script and then the page on it, uploads that very script to the Worker and to Pages, and compares what is live with the files. The first thing that fails ends it.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { PACKED, SITE } from './serve.mjs';

const dry = process.argv.includes('--dry-run'), tool = (name) => join(SITE, 'tools', name), wrangler = join(createRequire(import.meta.url).resolve('wrangler/package.json'), '../bin/wrangler.js');
let state = 'Nothing has been uploaded.';

// Each step is a program of its own. It starts without a shell, so that it is the same on every system.
function step(what, words, options) {
  console.log(`\n== ${what}`);
  const { status } = spawnSync(process.execPath, words, { stdio: 'inherit', ...options });
  if (status === 0) return;
  console.error(`\nIt stopped here: ${what}. ${state}`);
  process.exit(1);
}

if (dry) step('Looking for wrangler', [wrangler, '--version']);
else step('Looking for a login at Cloudflare; where there is none, run npx wrangler login', [wrangler, 'whoami', '--json'], { stdio: ['inherit', 'ignore', 'inherit'] }); // it would show whose it is
step('Packing the website', [tool('pack.mjs')]);
step('Checking the packed script', [tool('packed.mjs')]);
step('Checking the page on it, which takes some minutes', [tool('check.mjs'), '--packed']);
step('Uploading it to the Worker', [wrangler, 'deploy', '--config', join(SITE, 'wrangler.jsonc'), ...(dry ? ['--dry-run'] : [])]);

// Pages finds its settings in the folder it is started in. With another branch than main it would only make a preview. There are no files to compare with those it has, just the script: so it skips that.
const pages = ['pages', 'deploy', '--branch', 'main', '--skip-caching'];
if (dry) {
  console.log(`\nNothing has been uploaded. For Pages wrangler has no dry run: there it would be wrangler ${pages.join(' ')}, in ${PACKED}`);
} else {
  state = 'It has been uploaded to the Worker, but not to Pages.';
  step('Comparing the Worker with the files', [tool('live.mjs'), 'worker', '--wait']);
  step('Uploading it to Pages', [wrangler, ...pages], { cwd: PACKED });
  state = 'It has been uploaded to both.';
  step('Comparing Pages with the files', [tool('live.mjs'), 'pages', '--wait']);
}
