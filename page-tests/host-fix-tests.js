// npm run test:host (this file: node --test page-tests/host-fix-tests.js)
//
// The page tests themselves. FEATURES.md says to check one feature by running its driver alone, with
// --test-name-pattern. A pattern that names no test in the file ends the run by itself, with nothing failed: the
// stand-in host's server and browser are started for the file all the same, and are closed again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Runs one page-test file as FEATURES.md says, for a test name. Gives its exit code and what it printed, or ended: false
// if it was still running after ms, when it is stopped (with the server and browser it started).
function runAlone(file, pattern, ms) {
  return new Promise((resolve) => {
    const env = { ...process.env };
    delete env.SHOTS;
    delete env.NODE_TEST_CONTEXT; // a run of its own, not a part of this one
    const run = spawn(process.execPath, ['--test', '--test-reporter=tap', `--test-name-pattern=${pattern}`, file], { cwd: ROOT, env, detached: true });
    let out = '';
    run.stdout.on('data', (d) => (out += d));
    run.stderr.on('data', (d) => (out += d));
    const late = setTimeout(() => {
      try {
        process.kill(-run.pid, 'SIGKILL');
      } catch {
        // nothing of it is left to stop
      }
      resolve({ ended: false, out });
    }, ms);
    run.on('exit', (code) => {
      clearTimeout(late);
      resolve({ ended: true, code, out });
    });
  });
}

test('a page-test file run for a test name it does not have ends by itself, with nothing failed', { timeout: 120000 }, async () => {
  const { ended, code, out } = await runAlone('page-tests/host-tutor.js', 'a name no test has', 60000);
  assert.ok(ended, `the run ended by itself:\n${out}`);
  assert.doesNotMatch(out, /^not ok/m, out);
  assert.equal(code, 0, out);
  assert.match(out, /^# fail 0$/m, out);
});
