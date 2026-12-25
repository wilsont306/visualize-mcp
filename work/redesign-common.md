# Rules for every build of the redesign

Repo: /home/user/visualize-mcp (npm package visualize-mcp, the "learn" MCP server). It renders interactive lesson pages
(an MCP App) inside Claude chats: in the chat, in Claude's side panel, in full screen and on a phone. The owner wants a
page that helps someone learn something now: clear structure, little friction, feedback that teaches.

The owner picked a design. **docs/design/system.md in the repo is the contract.** Build what it says. Where it is silent
or wrong, decide from its principles, build that, add the rule to system.md in its style, and say so in your report.

## Your worktree

Work only in your own worktree, on your own branch, started from `origin/claude/rh-int` (the joined fixes, on top of `claude/real-host`):

    cd /home/user/visualize-mcp
    git fetch -q origin
    git worktree add -B claude/rh-<name> /home/user/work/wt/<name> origin/claude/rh-int
    ln -s /home/user/visualize-mcp/node_modules /home/user/work/wt/<name>/node_modules

If it exists already (a fix round), cd into it and keep going. Don't run npm install. Don't touch
/home/user/visualize-mcp itself or another build's worktree. Other builds may run beside yours; stay inside your brief's
"Owns" list, and keep a change outside it small and named in your report.

## Read first

- docs/design/system.md, all of it. Then docs/HANDOFF.md, FEATURES.md and docs/lesson-format.md.
- The design as drawn, direction A: /home/user/work/design2/dir-A/shots/ (nine scenes; sheet.png
  has them all; /home/user/work/sofar/mock/shots/ has the same scenes with the filled marks), and its CSS and script (system.css, mock.test.js) as a starting point, not as code to paste. Where
  system.md differs from A's drawings, system.md wins: mark discs, the sticky foot, the Next line in the foot, Ask reading
  "Close", three styles, a 696px card. For the discs and the sticky foot see direction B: design2/dir-B/shots/.
- What was wrong with the page before: design2/ground/audit.md, inventory.md and principles.md, and design2/from-walk.md
  (11 confirmed look problems the system has to make impossible).
- Claude as a host: /home/user/work/real/summary.txt (its VERDICTS section corrects some claims)
  and Claude's docs under real/sdk/web/. Nobody here can run real Claude: say in your report what only it can confirm.

## How to build

- This changes how the page looks and is laid out. It does not take anything away: every feature in FEATURES.md still
  works, and every behaviour the last round fixed stays fixed (keys, focus, messages, landing scroll, no giveaways).
- Values come from the tokens. No literal sizes, colours, radii or gaps in component rules, no `!important`, no rule for
  one part that copies another part's. Delete the CSS and code your part replaces; leave nothing dead.
- Copy patterns from the clean parts of the code. Fix timing at the cause, not with setTimeout or requestAnimationFrame.
  No comments that excuse a workaround.
- Tests: many page tests pin the old look or old markup. Keep ids and roles where the part still exists. Where the design
  changes something on purpose, change the assertion to check the new behaviour just as strictly. Don't delete a check of
  behaviour, and don't weaken one. List every changed test with the reason.
- Put your part's own checks in `page-tests/host-<name>.js` (import from ./harness.js, call useHost() once): the
  measured rules from system.md for your part (sizes, edges to 1px, contrast on every ground Claude may put behind the
  page, 44px targets on touch, the marks telling results apart without colour), at 390, 620, 717 and 1280px, in Claude's
  dark and light looks.
- Look at what you build: open every screenshot with Read and judge it next to the drawing, as a student would.
- Words the student sees, docs and commit messages: short and plain. No filler, no strong words unless needed.
- Don't bump the version. Don't edit README.md, docs/HANDOFF.md, FEATURES.md, package.json or package-lock.json.

## Done means

1. Every "Done when" in your brief passes, run by you.
2. All suites pass in your worktree: `npm test`; `npm run -s test:host`; `npm run -s test:python`;
   `npm run -s build:worker && npm run -s test:worker`; `node site/tools/check.mjs`. The machine has 4 CPUs and is shared.
   While you work run only the files that cover what you touched; run the full suites at the end. Rerun a page-test file
   that timed out alone once before counting it, and say so.
3. Screenshots of your part's end state, saved by your own test file with `SHOTS=docs/screenshots`, named
   docs/screenshots/<name>*.png. Don't retake other features' screenshots: that happens once, at the end.
4. Small commits with clear messages:
   `git -c user.name=Claude -c user.email=noreply@anthropic.com commit -m "<message>"`, each ending with a blank line and

       Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
       Claude-Session: https://claude.ai/code/session_01Q5p1tycK2wYConqsMan3o8

   Then `git push -u origin claude/rh-<name>` (retry network errors up to 4 times). Don't open a pull request.

## Your report

Branch, worktree, commits, what changed (short), each Done-when check with its result, screenshot paths, the driver (the
test in your file that reaches your part's end state), the existing tests you changed and why, what you added to
system.md, anything not done with the reason, and what only a run in real Claude can confirm.

## Added on 23 December

- `claude/rh-int` may still get small fixes from its own review. Before your final suites, `git fetch` and merge `origin/claude/rh-int` if it moved.
- Other agents build server changes at the same time (`claude/rh-limits`, `rh-sooner`, `rh-photos`, `rh-questions`: `src/learn.js`, `src/lesson/`, `src/research/`, `src/media/`). Leave those files alone unless your brief needs a line there.
- The full `test:host` takes 13 to 15 minutes. Run it once, at the end, alone, in the background with a log, and go on with the pictures while it runs.
