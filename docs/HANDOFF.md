# Handoff

Where the project stands as of 18 December 2026, so the next person or session can carry on without the history.

## What it is

**learn** (npm `visualize-mcp`, MIT) is an MCP server that teaches anything inside an AI chat. The chat model researches the topic with its own web search, and the server saves that research only if it holds together: 3+ sources from 2+ sites, with cited facts and misconceptions. The model then builds an interactive lesson from it, which shows inline in the chat (MCP Apps) and, run locally, is also saved as a standalone HTML file. The server writes no content of its own; it checks what the model writes and refuses lessons that don't cite the research or that copy its exercises. Two kinds of block do compute things: sorting algorithms, which the engine runs, and Python code exercises, which run in the browser. Footage comparison is computed too, with MediaPipe on the device.

Tools: `research_plan`, `save_research`, `teach`, `practice`, and the prompt `learn`. The server also sends MCP `instructions`: use these tools when someone wants to learn, and tutor rather than lecture (ask before telling, hint before answering).

## Where things are

| Path | What |
|---|---|
| `src/learn.js` | The tools, prompt, instructions and UI resource, as a factory over a store (`createLearn(store, { page, bake })`) |
| `src/server.js` | Stdio entry, for Claude Desktop and Claude Code; `--http` starts `http.js` |
| `src/http.js`, `src/web.js` | Hosted server: a Node HTTP adapter, and a fetch handler shared with the Worker |
| `worker/index.js`, `wrangler.toml`, `scripts/build-worker.js` | Cloudflare Workers deployment, with research in KV |
| `src/store.js`, `src/kv-store.js` | Research storage: local temp dir, hosted memory or dir, Workers KV |
| `src/research/brief.js` | Research plans, the brief's rules, and the copy check |
| `src/lesson/check.js`, `src/lesson/schema.js` | The lesson rules (shared by server and page) and the input schemas |
| `src/engines/` | Algorithm tracer, 3D rig poses, and motion comparison (dynamic time warping) |
| `src/page.js`, `src/page/` | The one-file lesson page: `lesson.html` and `lesson.js` (the notebook page: cells, the trail of finished lines, the blocks), `codeview.js` and `python.js` (Pyodide in a module worker, 5 s limit), `doodle.js` (diagrams, label layout), `rigview.js`, `algoview.js`, `footage.js` and `tracker.js` |
| `docs/lesson-format.md` | The research and lesson format |
| `docs/examples/` | Worked examples: balisong Y2K, quicksort, Python first steps (with code exercises) |
| `site/` | Static install website (not deployed) |
| `docs/design/` | Five UI redesign options and a comparison (`README.md`): calm focus here, the other four in `variants/`, with tools to check and screenshot them (see Open decisions) |
| `docs/business/plan.md` | Positioning, business model, pricing, launch plan and risks |

## How to run and test

```bash
npm install
npm test                 # 73 tests: engines, rules, server over stdio and HTTP, labels (about 10 s)
npm run test:host        # 4: the lesson in a stand-in MCP Apps host (Playwright + Chromium)
npm run test:python      # 6: the code exercises run with real Python (downloads Pyodide once)
npm run test:worker      # 3: the Worker in Cloudflare's runtime (wrangler dev)
node site/tools/check.mjs   # the website: copy buttons, tabs, layout at 3 widths
```

Playwright is not a dependency: the page tests find it locally or in the global npm folder. Everything above passed on `main` at the merge of pull request #6.

Gotchas found along the way:
- Pyodide 314 only runs in **module** workers.
- Playwright can intercept a worker's requests but not reliably answer them, and a page opened as `file://` can't load Pyodide into a worker. So `page-tests/python.js` serves the page and Pyodide from a local server, and sets `globalThis.__PYTHON_BASE__`, a test-only hook.
- Inside a `bash -c` command, `pkill -f "wrangler dev"` matches its own shell.

## Release state

| What | State |
|---|---|
| `main` | Everything above (pull requests #1 to #6 merged) |
| npm | **0.2.0**, published before hosting, step mode, Python, the label fix and the server instructions. `npx visualize-mcp` gives that older version |
| GitHub release | Only **v0.1.0** (the old physics version). The README's one-click `.mcpb` link gives the old version |
| Hosted (Cloudflare) | **Not deployed.** `wrangler.toml` still has `REPLACE_WITH_YOUR_KV_NAMESPACE_ID`. The owner's first try on Windows failed on a broken npx cache; wrangler is now a pinned dev dependency, so run `npm install`, then `npx wrangler login`, then `npx wrangler kv namespace create LEARN_KV`, then put the id in `wrangler.toml`, then `npm run deploy:worker`. Whether this worked hasn't been confirmed |
| Website | Built in `site/`, not deployed. When a hosted URL exists, set `HOSTED_MCP_URL` in `site/main.js` |

**To ship what's on `main`:** bump `package.json` to 0.3.0, run `npm publish` (the owner does this, with their npm login), then run `npm run bundle` and create a GitHub release `v0.3.0` with `visualize-mcp.mcpb` attached. On Windows PowerShell 5, run each command separately (`&&` doesn't work there).

## Not verified yet

- **Inline lessons in a real host.** Only tested in a stand-in host built on the official `AppBridge`. Check claude.ai (custom connector), Claude Desktop, VS Code and ChatGPT.
- **Python inside a real host's CSP.** Python needs WebAssembly (`wasm-unsafe-eval`) and, for the 5 s limit, blob module workers. If a host blocks WebAssembly, code blocks won't run there. If it blocks workers, code runs on the page with no time limit.
- **Real hand and body tracking.** Only tested on synthetic clips, because no real footage was available.
- **Balisong example:** the pro clip timestamps are placeholders (0–20 s, 0–30 s), and the rig keyframes are an illustrative guess.
- **Claude Code** shows no inline page; it prints a `File:` path to open in a browser. With the new server instructions it should use the tools without being asked, but that hasn't been tried.
- **The notebook page in real hosts.** The fold, the host's light or dark theme (read from the MCP Apps host context) and the iframe growing as cells open were tested only in the stand-in host and in Chromium. The margin notes use a float trick that was not tried in Safari or Firefox.

## Lesson page design

The owner chose the **living notebook** from five options (all in `docs/design/`; `docs/design/README.md` compares them, and `docs/design/variants/notebook/design.md` is the chosen one's notes). It is built into `src/page/` on the branch `claude/notebook-page`:

- **A page that grows.** Each block is a step in its own cell. A finished step folds to one line that keeps how it went, and it can be opened again. In a chat (narrow), the older lines fold under the title. In a browser tab (880 px and up), every line stays and sources sit in the margin.
- **One action at a time.** The open cell has one filled button, and Enter presses it. Check and Run stay off until there is a guess.
- **Questions.** Quizzes and practice ask one question at a time. "Not yet" is in amber with one more try, then the answer. Practice has a hint before the worked solution, and Skip.
- **Review and recap.** Misses come back one per cell, then the recap asks for an explanation in the student's own words.
- **Python and theme.** Python starts loading when a lesson with code opens. The page follows the host's light or dark theme.

Not done yet: line numbers in code, review variants of code exercises (the schema has none), and a dark stage for the 3D rig.

## Open decisions (for the owner)

1. **Name.** The business plan says "learn" is too generic to search for or protect. Pick a distinctive name and domain, without "Claude" in it.
2. **Business model.** The plan recommends open source plus sponsors first, then a hosted tier with sign-in, then a paid tier (about $5/month) with spaced review across sessions, a lesson library and progress. None of those paid features exist.

## Suggested next steps, in order

1. Merge the design options (pull request #7) and the notebook page (branch `claude/notebook-page`).
2. Ship 0.3.0: npm publish, then the `.mcpb` release.
3. Deploy the Worker. Then set the URL in the website and README, and deploy `site/` (GitHub Pages or Cloudflare Pages).
4. Test in real hosts and write a "works in" table. Fix CSP issues if Python or tracking is blocked.
5. Add `mcpName` and `server.json`, and list the server in the MCP Registry.
6. Ideas borrowed from similar tools (see the research below):
   - spaced repetition across sessions, as in Memora;
   - hints chosen from the student's actual wrong answer;
   - per-body-part scores and "jump to my weakest moment" for footage.

## Research behind the design

- **Learning science:**
  - Practice testing and spacing are the high-value techniques (Dunlosky et al. 2013).
  - Desirable difficulties: keep the effort of thinking, remove other friction (Bjork & Bjork).
  - AI without guardrails hurt exam scores, and a guardrailed tutor didn't (Bastani et al., PNAS 2025).
  - A step-by-step AI tutor beat active learning in a class (Kestin et al., Scientific Reports 2025).
  - Worked examples should fade as learners improve (Renkl, Kalyuga).
  - PRIMM for programming: predict, run, investigate, modify, make (Sentance et al.).
- **Similar tools:** nothing found does the whole combination.
  - **Memora:** an MCP App with flashcards and FSRS spaced repetition, the closest.
  - **ChatGPT Study Mode, Gemini Guided Learning and Claude learning modes:** quizzes and Socratic chat.
  - **Oboe:** AI courses, about $15–40/month.
  - **Move Mirror AI, ChoreoSync, FormUp:** video comparison for dance and sport.
  - **2ndtry:** a hackathon project with in-browser Python predict-and-fix.

## Working conventions

- Develop on `claude/ecstatic-sagan-puq4eh`, then open a pull request into `main`. After a merge, restart the branch from `main`.
- Commit messages end with the session's co-author and session lines.
- No personal details of the owner in code, commits or requests to outside services.
- The owner is on Windows with PowerShell 5, which doesn't support `&&`.
