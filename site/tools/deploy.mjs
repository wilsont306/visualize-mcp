// Puts the website live as it lies here, at both its addresses: npm run deploy:site      (once before that: npx wrangler login; and to try all but the uploads: npm run deploy:site -- --dry-run)
// It packs it, checks the packed script and then the page on it, uploads that very script to the Worker and to Pages, and compares what is live with the files. The first thing that fails ends it.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { PACKED, SITE, wranglerFolder } from './serve.mjs';

const tool = (name) => join(SITE, 'tools', name), tells = (address) => `node site/tools/live.mjs ${address} tells`;
let state = 'Nothing has been uploaded.';

function stop(why) {
  console.error(`\nIt stopped here: ${why} ${state}`);
  process.exit(1);
}

// npm keeps an option for itself unless a -- stands before it, and says so only in a variable: npm run deploy:site --dry-run has to be a dry run as well.
const given = process.argv.slice(2), odd = given.filter((word) => word !== '--dry-run'), dry = given.length > 0 || Object.entries(process.env).some(([name, value]) => /^npm_config_dry/i.test(name) && value);
if (odd.length) stop(`it does not know ${odd.join(' ')}, only --dry-run.`);
let wrangler;
try {
  wrangler = join(wranglerFolder(), 'bin/wrangler.js');
} catch ({ message }) {
  stop(message);
}

// Each step is a program of its own. It starts without a shell, so that it is the same on every system.
function step(what, words, options) {
  console.log(`\n== ${what}`);
  const { status } = spawnSync(process.execPath, words, { stdio: 'inherit', ...options });
  if (status !== 0) stop(`${what}.`);
}

if (dry) step('Looking for wrangler', [wrangler, '--version']);
else step('Looking for a login at Cloudflare; where there is none, run npx wrangler login', [wrangler, 'whoami', '--json'], { stdio: ['inherit', 'ignore', 'inherit'] }); // it would show whose it is
step('Packing the website', [tool('pack.mjs')]);
step('Checking the packed script', [tool('packed.mjs')]);
step('Checking the page on it, which takes some minutes', [tool('check.mjs'), '--packed']);
step('Checking the script once more, as a file may have changed meanwhile', [tool('packed.mjs')]);
// How wrangler ends does not tell whether it has uploaded: it can fail after that, and it ends well when one says no to a question of its. What is live tells.
if (!dry) state = `Whether the Worker has it, ${tells('worker')}. It has not been sent to Pages.`;
step('Uploading it to the Worker', [wrangler, 'deploy', '--config', join(SITE, 'wrangler.jsonc'), ...(dry ? ['--dry-run'] : [])]);

// Pages finds its settings in the folder it is started in. With another branch than main it would only make a preview. There are no files to compare with those it has, just the script: so it skips that.
const pages = ['pages', 'deploy', '--branch', 'main', '--skip-caching'];
if (dry) {
  console.log(`\nNothing has been uploaded. For Pages wrangler has no dry run: there it would be wrangler ${pages.join(' ')}, in ${PACKED}`);
} else {
  step('Comparing the Worker with the files', [tool('live.mjs'), 'worker', '--wait']);
  state = `The Worker has it. Whether Pages has it too, ${tells('pages')}.`;
  step('Uploading it to Pages', [wrangler, ...pages], { cwd: PACKED });
  step('Comparing Pages with the files', [tool('live.mjs'), 'pages', '--wait']);
}
