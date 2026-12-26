# Handoff

Where the project stands as of 20 December 2026, so the next person or session can carry on without the history.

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
| `src/lesson/check.js`, `src/lesson/schema.js` | The lesson rules (strict on the server, lenient on the page: `readLesson`) and the input schemas |
| `src/engines/` | Algorithm tracer, 3D rig poses, and motion comparison (dynamic time warping) |
| `src/page.js`, `src/page/` | The one-file lesson page: `lesson.html` and `lesson.js` (the notebook page: cells, the trail of finished lines, the blocks), `codeview.js` and `python.js` (Pyodide in a module worker, 5 s limit), `doodle.js` (diagrams, label layout), `rigview.js`, `algoview.js`, `footage.js` and `tracker.js` |
| `docs/lesson-format.md` | The research and lesson format |
| `FEATURES.md` | Each feature of the lesson page, the test that drives it and its screenshot |
| `docs/handoff-t3-code.md` | The handoff for an agent on the owner's computer (T3 Code): first jobs, checks, gotchas, open items |
| `docs/releases/` | Release notes, for `gh release create --notes-file` |
| `docs/examples/` | Worked examples: balisong Y2K, quicksort, Python first steps (with code exercises) |
| `site/` | The website, live at https://learn-mcp.pages.dev: `index.html`, `style.css` and `main.js`, the drawn pictures of the first screen in `hero/`, the bands under it in `sides/` (a page of a book or a test, and beside it the same thing to move), five real lessons in `lessons/`, and in `tools/` its checks and what makes some of its files |
| `docs/design/` | Five UI redesign options and a comparison (`README.md`): calm focus here, the other four in `variants/`, with tools to check and screenshot them (see Open decisions) |
| `docs/business/plan.md` | Positioning, business model, pricing, launch plan and risks |

## How to run and test

```bash
npm install
npm test                 # unit tests: engines, rules, server over stdio and HTTP, labels (about 10 s)
npm run test:host        # page-tests/host*.js: the lesson in a stand-in MCP Apps host (Playwright + Chromium)
SHOTS=docs/screenshots npm run test:host   # the same, saving each feature's screenshots at 2x (see FEATURES.md)
npm run test:python      # the code exercises run with real Python (downloads Pyodide once)
npm run test:worker      # 3: the Worker in Cloudflare's runtime (wrangler dev)
node site/tools/check.mjs   # the website: the first screen in every window, the bands under it, the lessons, every way to install, layout from 320 to 2560
node site/tools/hero.mjs    # its pictures: the textbook page, the 3D beside it, the way to a part and back, the steps of each story (or only some: cell sort sn2 area motor)
```

The website has no build step, but some of its files are made from others by `site/tools/`. After a change to a picture (`site/hero/scenes/`, `site/hero/plans/`) or to its page in the textbook (`site/hero/book/<name>.js`), run `book.mjs <name>`: it prints that page again, which lies at the left of the line and is all one sees until the 3D is there, or where there is none. That makes two drawings beside it, for a computer and a phone, and puts its letters and its caption into `index.html`. Then `share.mjs` if it was the cell, for the picture that goes along with a shared link, and `vendor.mjs`, for three.js cut down to the names that are used. `lessons.mjs` takes in new lessons, and runs `vendor.mjs` itself. After a change to what a band draws (`site/sides/`), run `sides.mjs`: it puts each drawing into `index.html` as it stands before anyone touches it, so that it is there at once and without scripts. Run again without a change, they change nothing.

In `site/sides/`, `sides.js` starts the others: `way.js` (the protein one pulls out of a cell), `wire.js` (the test about a wire between two poles, and the wire that comes back further down with the answer one gave) and `slices.js` (the area under a curve, and the pieces of its formula); `draw.js` has what they share. What can be pressed there is plain words in `index.html`, and becomes a button only once the scripts run. The words in the bands come from the lessons (`site/lessons/*-words.js`), but for the two passages, which are quoted from OpenStax, Biology 2e (4.4) and Calculus Volume 1 (5.2): these stay under CC BY-NC-SA 4.0, not the MIT licence of the rest, and are quoted letter by letter, with […] where something is left out.

Playwright is not a dependency: the page tests find it locally or in the global npm folder. [`FEATURES.md`](../FEATURES.md) lists each feature of the page with the test that drives it and its screenshot. `page-tests/harness.js` is the stand-in host: it sizes the frame as Claude does (as tall as the page asks, up to `containerDimensions.maxHeight`), so tests can check what is in view under the chat's cap.

Gotchas found along the way:
- Pyodide 314 only runs in **module** workers.
- Playwright can intercept a worker's requests but not reliably answer them, and a page opened as `file://` can't load Pyodide into a worker. So `page-tests/python.js` serves the page and Pyodide from a local server, and sets `globalThis.__PYTHON_BASE__`, a test-only hook.
- Inside a `bash -c` command, `pkill -f "wrangler dev"` matches its own shell.
- The page's address carries a hash of the page: `ui://learn/lesson-<the first 12 hex digits of its SHA-256>.html`. Hosts may keep a copy of a page under its address, and Claude drew 0.4.0 lessons with a 0.3.0 page it had kept, which refused them. A changed page now gets a new address, so hosts fetch it; earlier addresses still answer with the current page, for old chats. The page also reads lessons leniently (`readLesson`), so an older page shows what it can of a newer lesson.

## Release state

| What | State |
|---|---|
| `main` | **0.5.0**: the learning pass (pull request #20, see "The learning pass (0.5.0)" below), on top of 0.4.1's page address that changes with the page |
| npm | **0.5.0**, published by the owner on 20 December 2026 from `main` at `49726ba` (0.4.1 was never published). 0.4.0 was published by the owner on 20 December 2026 from a clone at `~/proj/visualize-mcp` on their Mac, logged in to npm as `banana306`, the package's only maintainer. 0.3.2 was never published |
| GitHub release | **v0.5.0**, made by the owner on 20 December 2026: tag on `main`, notes from `docs/releases/0.5.0.md`, and the bundle attached as `visualize-mcp.mcpb` (5,404,298 bytes, from `npm run bundle`). v0.4.0 was made by the owner, with the bundle attached as `visualize-mcp.1.mcpb` (the same 5,355,535-byte file `npm run bundle` built). There is no v0.3.2 release. Cloud sessions are not allowed to create releases, so the owner makes them |
| Hosted (Cloudflare) | **Live, 0.5.0** (deployed from `main` on 20 December 2026), at `https://learn-mcp.wilstang306.workers.dev/mcp` (Worker `learn-mcp`, KV namespace `9d95af8c11fb40438f06806a0981ab4f`, set in `wrangler.toml`). To redeploy: `npm run deploy:worker` |
| Website | **Live** at `https://learn-mcp.pages.dev` (Pages project `learn-mcp`, the link to share) and at its first address, `https://visualize-mcp.wilstang306.workers.dev` (Worker `visualize-mcp`). These are two copies: `npm run deploy:site` updates only the Worker, so publish the Pages copy as well. Redeploy the Worker with `npm run deploy:site` from a machine logged in with `npx wrangler login`. Deploys from a cloud session go up as a Worker with the files inside its script, because the session's proxy cannot pass Cloudflare's asset upload; the next `npm run deploy:site` replaces that with the normal static-files Worker |

Both Workers were deployed with an API token from the "Edit Cloudflare Workers" template plus Cloudflare Pages edit. `wrangler` 4.176 turns `wrangler pages ...` commands into Worker deploys, so use `npm run deploy:site` for the website, not `wrangler pages`. On Windows PowerShell 5, run each command separately (`&&` doesn't work there).

## Not verified yet

- **Inline lessons in a real host.** Only tested in a stand-in host built on the official `AppBridge`. Check claude.ai (custom connector), Claude Desktop, VS Code and ChatGPT.
- **Python inside a real host's CSP.** Python needs WebAssembly (`wasm-unsafe-eval`) and, ideally, blob module workers. If a host blocks WebAssembly, a code step says Python can't load, offers Try again, and can ask Claude to check the guess. If it blocks workers, code runs on the page and is stopped after 5 s at its next line (`sys.monitoring`), which can't stop a loop inside one C call such as `sum(itertools.count())`.
- **Real hand and body tracking.** Only tested on synthetic clips, because no real footage was available.
- **Balisong example:** the pro clip timestamps are placeholders (0–20 s, 0–30 s), and the rig keyframes are an illustrative guess.
- **Claude Code** shows no inline page; it prints a `File:` path to open in a browser. With the new server instructions it should use the tools without being asked, but that hasn't been tried.
- **The lesson page in real hosts.** The owner tried the notebook version in claude.ai (dark), which led to the clean and plain version. That version, its photos and the goal card were tested only in the stand-in host and in Chromium.
- **Photo lookups in production.** The lookup was checked once against the real Commons API (a real file with author and licence, a missing file refused). Searches and most lookups from the cloud session were rate-limited (HTTP 429): Commons limits anonymous requests per address. From the Worker and from people's own computers this should be rare, but it hasn't been watched.

## The learning pass (0.5.0)

The owner saw a lesson that "literally has no structure" and asked for six hours on making it help people learn. What was done:

1. **Audit.** Six lenses (a learner, structure, learning science, fit in the host, access, errors) looked at 163 screenshots of the 0.4.1 page; 68 findings, 67 confirmed by a second agent that tried to refute each.
2. **Nine builds**, each a builder and a separate reviewer in its own worktree, looped until the review passed: guidance (lessons that teach: a goal, every step named, a guess before the explanation, a reason with every answer, `again` cases for the review), map (step names, a Next line, a Steps list, a phone bar), progress (marks that show what was done, misses back in the review, a real recap), feedback (why the right answer is right, under the options), fit (the frame as tall as the step, full screen when a step is too tall), algorithm (watch first, practice after, which counts), skill (one button through how-to steps, the 3D move beside them, Try it counts), tutor (one-press Ask with no JSON, a retry for a lesson that can't show), robust (code overflow, keyboard, Python failing plainly and stopping endless loops, text that scales, labels on a phone).
3. **Learner walkthrough.** Three agents walked the three examples as learners, inline under a 600 px cap and on a phone; 24 findings, all confirmed. Three more builds fixed them: walk-page (Try again from the recap, answers in view under the cap, the worked solution where promised, a plain tally), walk-content (In order and Reversed runs with the comparisons, `because` on order and label questions, `text` on diagrams, Try it in the balisong example), walk-skill (the 3D model in view on a phone, parts lit and named, the footage note on a phone).

The briefs, findings and screenshots of each round were working files in the session; the result is in the code, the tests and FEATURES.md.

## Lesson page design

The owner first chose the **living notebook** from five options (`docs/design/README.md` compares them). After trying it in claude.ai, they found it too decorated and too wordy for someone who wants to learn something now. So the page was changed to **clean and plain**, with photos and the goal first:

- **Clean and plain.** One column and plain type throughout (diagrams keep their hand-drawn labels), with a neutral palette in light and dark. The notebook's squared margin, step-number rings, heading underlines and margin notes are gone.
- **Goal first.** The first card shows the goal sentence, its photo, any safety notes and the numbered list of steps, then Start. The old meta line under the title is gone; "written by the AI from these sources" moved to the sources list in the recap.
- **Photos from Wikimedia Commons** on the goal, on notes and on each how-to step (`src/media/commons.js`). `teach` looks each one up: a missing file refuses the lesson, and the page gets a sized image with author and licence for the credit line. If Commons can't be reached, named photos show unchecked and searched ones are left out. The page may load images from commons, upload and thumb.wikimedia.org.
- **Less filler.** Notes are at most 360 characters, steps 200 and the goal 160. The model is told to write like a coach (short, direct, a verb first, no filler), and the page's own labels are shorter.
- **Move freely** (after the owner's second test: being held on a question was the most annoying thing). A step bar under the title has a chip for the goal, every step, the review cards and Done: tap any to go there, or use ‹ › (Alt+← →). Every question can be skipped. Review covers only questions answered wrong or skipped on purpose, not ones jumped past. Settings switch between one step at a time and the whole lesson, and between Light, Dark and Match the chat; they are kept between lessons where the frame allows storage.
- **Bold and clear, on a yellow pad** (after the owner picked the bold look from six light designs, and research on what people like to study with: `docs/design/light/`). The default style is Bold: black text, thick outlines with a hard shadow, black buttons, 18 px text. The page is yellow squared paper with warm off-white cards, since warm backgrounds read best (Rello & Bigham 2017). Settings add Style (Bold, Clean), Paper (Yellow, Cream, White, Blue; light mode only), Text (Normal, Large, Larger) and Font (Plain, Wide, Book). Each is a `data-` attribute on `<html>` (`style`, `paper`, `text`, `font`) that only changes colour tokens and a few outline rules, so the layout is the same in all of them. Text size scales the type tokens through `--k`; Book is 8% larger through `--kf`, since a serif reads smaller.
- **Fit inside Claude, and the "Now" ideas** (from `docs/ideas/README.md`, after five research agents and a check of Claude's docs):
  - Paper "None" is the default: the page paints no background (`data-paper="chat"`), takes the host's colours and font through `applyHostStyleVariables` and `applyHostFonts` while the mode follows the chat (`data-host-colors="on"`), and paints a plain page of its own if the student picks a mode the chat is not in (`data-paint="solid"`). The resource asks for no border, and allows `assets.claude.ai` for the font.
  - One step shows at a time: Claude caps an inline view's height and clips the rest, so the page no longer grows; the step bar is the way around. A fullscreen button in the bar appears where the host offers fullscreen (the app declares `availableDisplayModes`).
  - The opening card is the goal, its photo, the steps and minutes, **Show me step 1**, and **I can already: test me** (to the first quiz, practice or code block). The step bar and settings appear once started.
  - The first check of a question is **Guess / Think so / Sure** (Enter is Think so; a setting turns it off). A right guess comes back in the review; a wrong answer the student was sure of is a "Surprise" card with the option's `why`. The recap counts "right when sure", and the model context lists `sureButWrong` and `luckyGuesses`.
  - Code blocks: line numbers to tap (`notes` on lines; a predict block's open after the guess), plain-words cards for common Python errors with the line marked, and `also`: the same program in up to 3 other languages in tabs, with `match` and `differs`.
- **Visual answers** (the owner: "wrong x, correct check mark, unsure question mark, because you have to explain your answer"): every answer is marked ✓ correct (green), ✗ wrong (red) or ? correct but not sure (amber), on the banner and in the picked option's circle. The confidence buttons are **Not sure / Think so / Sure**; **?** asks the student to explain why it is right (Explain, or Skip), then shows their reason beside the question's optional `because`, tells the model (`explained`), and brings the question back in the review.
- **After researching 20 learning products** (`docs/design/competitors.md`):
  - **Two layers of style.** Inline in the chat the page wears Claude's own look (`data-style="native"`: host colours and font, radius 8 to 12 px, thin borders, no shadows), as the chat platforms' guidelines ask. The chosen style shows in fullscreen and when the page is open on its own: sixteen in a list in settings (Playful, the default, Soft, Clean, Sage, Glass, Bold, Swiss, Editorial, Pop, Pastel, Comic, Retro, Terminal, Sport, Blueprint, Chalkboard; the twelve from `docs/design/styles/` are scoped into the page, and the ones with their own colours set the mode). Tests and screenshots set `__DISPLAY__` to pick inline or fullscreen.
  - **"Not quite"** beside the red ✗, as Duolingo, Khan Academy and freeCodeCamp word it.
  - **The step bar shows results**: green done, red not quite, amber not sure or skipped, grey not started.
  - **A hint before the answer** on quiz questions: the question's `hint`, or with four or more options one more wrong option ruled out, with why.
  - **One extra button at a time** beside the main one (Claude's guidelines: at most two actions inline): Skip before trying; after a miss, a hint, then Show answer or the worked solution. Code steps keep Run beside them.
  - **A dark code area** in every style and mode (`--code-*` tokens), as most coding products use.
  - **The recap** counts ✓ correct, ✗ not quite and ? not sure, and offers "Review the N I missed" when reviews are still waiting.
- **Diagram labels point into their part.** Every label's leader line ends in the middle of its shape (or halfway along a line), so on a grid of parts it is clear which one is meant.
- **Kept from the notebook:** one step at a time, finished steps folding to a line that keeps how it went (the older ones fold under the title in a chat), one primary button that Enter presses, Check or Run off until there is a guess, "Not yet" in amber with one more try, hints before solutions, Skip, misses back one per card, then the recap.

Not done yet: a dark stage for the 3D rig, photos in the example lessons (Commons rate-limited the cloud session that built this, so no file names could be verified), `again` on code blocks (a missed prediction comes back as "why did it print that?" instead), and checking the page in real hosts (see Not verified yet).

## Open decisions (for the owner)

1. **Name.** The business plan says "learn" is too generic to search for or protect. Pick a distinctive name and domain, without "Claude" in it.
2. **Business model.** The plan recommends open source plus sponsors first, then a hosted tier with sign-in, then a paid tier (about $5/month) with spaced review across sessions, a lesson library and progress. None of those paid features exist.

## Suggested next steps, in order

1. Done: the design options (#7) and the notebook page (#8) are merged.
2. Done: 0.5.0 is on `main`, the hosted server, npm and the v0.5.0 GitHub release.
3. Test in real hosts and write a "works in" table. Fix CSP issues if Python or tracking is blocked.
4. Add `mcpName` and `server.json`, and list the server in the MCP Registry.
5. Ideas borrowed from similar tools (see the research below):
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

- Develop on a `claude/...` branch, then open a pull request into `main`. The learning pass was built on `claude/learn-better`, from `claude/lb-<build>` branches merged into it.
- Commit messages end with the session's co-author and session lines.
- No personal details of the owner in code, commits or requests to outside services.
- The owner works on Windows with PowerShell (which doesn't support `&&` in version 5) and on a Mac (zsh, clone at `~/proj/visualize-mcp`); 0.5.0 was published from the Windows clone.
