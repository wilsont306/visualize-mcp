# Second wave: d-frame, d-answers, d-pages, d-work

These rules come after COMMON.md and win where they differ.

- The base of the look is built: `claude/rh-d-base` (tokens, three styles, the card, buttons, discs, the sticky foot, its own test file `page-tests/host-d-base.js`). Start your worktree from it, not from `claude/rh-int`:

      git fetch -q origin
      git worktree add -B claude/rh-<name> /home/user/work/wt/<name> origin/claude/rh-d-base

  Read its commits first (`git log -p origin/claude/rh-int..origin/claude/rh-d-base -- src/page docs/design`). Use its tokens and classes; do not make a second version of a thing it has.
- It may still get small fixes from its own review. Merge `origin/claude/rh-d-base` when it moves, and once more before your final suites.
- The other three parts are built at the same time on the same files (`src/page/lesson.html`, `src/page/lesson.js`). They get merged after. So keep your CSS together next to the rules it belongs with, move nothing you don't own, rename nothing the others use, and don't reformat.
- `docs/design/system.md`: add your rules in your part's section only.
- Heavy suites run one at a time on this machine. Start the full page suite with
  `bash /home/user/work/suite.sh npm run -s test:host > <log> 2>&1` in the background, with a long time limit (2 hours). It waits until no other one runs, so go on with your pictures meanwhile. Run single test files directly, one at a time.
- Something the design leaves open: pick what helps a beginner learn with the least effort, and say what you picked. Nobody is there to answer questions tonight.

## Fewer waits for the long suite

The page suite takes 14 to 19 minutes and only one runs at a time, so it is the queue that costs the most.

- **Builder:** while you work, run single test files for what you touched. Run the full page suite once, on your last commit, and save it to `/home/user/work/logs/<name>-<short commit>.txt`. If something fails, fix it, rerun that file alone, and say so in the report. Run the full suite again only if the fix changed `src/`.
- **Reviewer:** check that this log exists, that it is for the commit you review, and that it passes. Then run, yourself, the test files that cover what the part changed, the part's own test file, and the four quick suites. You don't need to run the full page suite again: the joined branch gets its own full run.
- One test is known to be racy on the base: "in a chat that slides the frame to its height, a number pressed while it still slides opens its step" (`host-fix-outline.js`). The builder of the base is fixing it.
- Finish in one go. Don't wait idle for the suite: take and look at your pictures, and write the report meanwhile.
