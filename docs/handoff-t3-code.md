# Handoff for T3 Code

Where the project stands on 20 December 2026, for an agent running in T3 Code on the owner's own computer (Windows with
PowerShell, or a Mac). Earlier work ran in Claude Code cloud sessions. Those sessions could not publish to npm or create
GitHub releases. An agent on the owner's computer can, with the owner's logins.

PowerShell 5 doesn't support `&&`: run each command on its own line there.

## Start here

1. Open the owner's clone of `wilsont306/visualize-mcp`, then run `git checkout main` and `git pull`. `main` should be
   at `49726ba` or later, version 0.5.0 (pull request #20).
2. Read, in order:
   - `docs/HANDOFF.md`: what the project is, where things are, and the conventions;
   - `FEATURES.md`: each feature of the lesson page, the test that drives it and its screenshot;
   - `docs/lesson-format.md`: the research and lesson format.
3. Run `npm install`. The page tests also need Playwright with Chromium. It is not a dependency, and the tests look for
   it in the project, then in the global npm folder:

   ```bash
   npm install -g playwright
   ```

   ```bash
   npx playwright install chromium
   ```

## Where things stand

| What | State |
|---|---|
| `main` | 0.5.0: the learning pass (pull request #20), described in `docs/HANDOFF.md` under "The learning pass (0.5.0)" |
| Hosted server | **Live, 0.5.0**, at `https://learn-mcp.wilstang306.workers.dev/mcp` (Worker `learn-mcp`), deployed from `main` on 20 December 2026 |
| npm | **0.5.0**, published by the owner on 20 December 2026 from `main` at `49726ba` (0.4.1 was never published; 0.5.0 includes it) |
| GitHub release | **v0.5.0**, made by the owner on 20 December 2026, with the bundle `visualize-mcp.mcpb` attached |
| Website | Live at `https://visualize-mcp.wilstang306.workers.dev`, unchanged in 0.5.0 |

## First jobs

0.5.0 is out everywhere: `main`, the hosted server, npm and the GitHub release. What is left:

1. **Try the page in real hosts.** Everything so far was tested only in a stand-in host (`page-tests/harness.js`):
   - in claude.ai, add the hosted URL as a custom connector;
   - in Claude Desktop, install the bundle, or use `npx -y visualize-mcp`.

   Ask for a lesson, walk it on a computer and on a phone, and write down what works where (a "works in" table in
   `docs/HANDOFF.md`). See "Not verified yet" there.
2. **Write down what you find** in `docs/HANDOFF.md`, and fix what gets in a learner's way, the same way as before (see
   "How the work was done").

## Releasing a later version

Ask the owner first: publishing and releasing are public and hard to undo.

1. Bump the version in `package.json`, `package-lock.json`, `src/learn.js` and `src/page/lesson.js`. Add notes as
   `docs/releases/<version>.md`, merge, and deploy the hosted server (`npm run deploy:worker`).
2. Publish to npm from `main`:
   - check `npm whoami` prints `banana306`, the package's only maintainer;
   - run `npm publish`;
   - confirm with `npm view visualize-mcp version`.
3. Build the bundle with `npm run bundle`, which writes `visualize-mcp.mcpb`. Then make the release, for example:

   ```bash
   gh release create v0.6.0 visualize-mcp.mcpb --target main --title "0.6.0" --notes-file docs/releases/0.6.0.md
   ```

## Checks

Run all five before calling a change done:

```bash
npm test
```

```bash
npm run test:host
```

```bash
npm run test:python
```

```bash
npm run build:worker
```

```bash
npm run test:worker
```

```bash
node site/tools/check.mjs
```

On `main` they give:
- `npm test`: 159 tests;
- `npm run test:host`: 97;
- `npm run test:python`: 15;
- the Worker: 3;
- the site check: 0 errors.

The page tests take a few minutes. The first Python run fetches Pyodide with `npm pack` into `node_modules/.cache`.

- **Screenshots:** `SHOTS=docs/screenshots npm run test:host` saves every feature's screenshots at 2x. In PowerShell, set
  the variable first: `$env:SHOTS = "docs/screenshots"`, then `npm run test:host`.
- **Deploy:** `npm run deploy:worker` for the hosted server and `npm run deploy:site` for the website. Both need
  `npx wrangler login` once.

## How the work was done

- **Plan, build, review.** Give each piece of work a short brief: goal, what to read, and a check that shows it is done.
  A builder works in its own git worktree, and a separate reviewer reads the brief and the diff and returns PASS or a
  list of failures. Loop until PASS, then merge into an integration branch, run every suite, and open a pull request
  into `main`. T3 Code can run each in a worktree of its own.
- **For a bug, write the failing test first** and see it fail, then fix it. Don't weaken a test to make it pass.
- **Fix timing at the cause, not with `setTimeout`.**
- **Each page feature has a driver** in `FEATURES.md`. After a change to the page, run the feature's driver and look at
  its screenshot.
- **Writing:** short, plain words in the page, the docs and commit messages.

## Things that are easy to get wrong

- **The page's address carries a hash of the page:** `ui://learn/lesson-<12 hex>.html`. Hosts keep pages by address,
  so a changed page needs a new one. Earlier addresses still answer with the current page. Don't hard-code an address.
- **The server checks lessons strictly (`checkLesson`); the page reads them leniently (`readLesson`).** New lesson
  fields must be optional. Don't add a new way for the server to refuse a lesson: a refusal costs a whole resend.
- **The stand-in host sizes the frame as Claude does:** as tall as the page asks, up to
  `containerDimensions.maxHeight`. A test that measures positions should first wait for the frame to fit the page.
- **`inView(show)` in `src/page/lesson.js` scrolls again once the chat has grown the frame.** Without it, a scroll made
  before the frame grows comes undone. Use it for any scroll after content grows.
- **Python runs in a module worker with a 5-second limit.** Where workers can't start, it runs on the page and is
  stopped through `sys.monitoring`. If Python breaks under the code, the run is marked `crashed`: nothing is graded,
  and the next run starts Python afresh.
- **"I can already: test me" goes from check to check:** questions, problems, code, and algorithm practice. A run opens
  on its practice through `c.onTest`. Tests that want the quiz use `toQuestions()` in `page-tests/harness.js`.

## Open items

These were found in the last reviews and are not done.

**Page**
- Inside Claude's 600px height limit, arriving at an algorithm run puts its note and Next move below the fold.
- On a phone, after "Next question", the new question's first line can sit under the sticky step bar.
- A question retried from the recap shows the same `again` case the first review card showed, since a lesson has at
  most one per question.
- In the Glass style, the compare table's row headers are see-through when a wide table scrolls sideways on a phone.
- The `ResizeObserver` in `stepsBlock` is never disconnected.

**Python**
- A genuine Pyodide fatal error mid-run hangs the worker until the 5-second limit, and is then marked as a miss.
- On the page path, a loop inside one C call, such as `sum(itertools.count())`, can't be stopped.
- After a crash, the status says "Running…" while Python reloads.

**Content and features**
- `again` on code blocks (a missed prediction comes back as "why did it print that?" instead).
- A dark stage for the 3D model.
- Real times for the balisong pro clips.
- Photos in the example lessons.

**From `docs/HANDOFF.md`**
- List the server in the MCP Registry (`mcpName`, `server.json`).
- The owner's open decisions: the name and the business model.

**Clean-up:** the remote branches `claude/learn-better` and `claude/lb-*` are merged and can be deleted.

## Conventions

- Work on a branch and open a pull request into `main`; don't push to `main`.
- Don't put the owner's personal details in code, commits or requests to outside services.
- The owner publishes to npm and makes GitHub releases, or approves an agent doing it on their machine.
