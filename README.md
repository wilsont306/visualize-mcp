<img src="assets/icon.svg" width="64" height="64" alt="">

# visualize-mcp: learn anything

An MCP server that teaches anything: a skill like a balisong Y2K rollover, an algorithm like quicksort, or a concept. It always researches first. The model in your chat searches the web, and the server keeps that research and builds lessons only from it. The lesson page teaches several ways at once: photos from Wikimedia Commons, hand-drawn 2D diagrams, a 3D model that plays a move slowly, an algorithm the server's engine actually runs, quizzes, practice problems that can't copy the sources' exercises, and a side-by-side comparison of your own footage with a professional's, with hand or body tracking.

## Install

### Add by URL, nothing to install

A hosted copy runs at `https://learn-mcp.wilstang306.workers.dev/mcp`. In Claude (on the web, on a phone or in Claude Desktop), open Settings → Connectors → Add custom connector and paste that address. In Claude Code:

```bash
claude mcp add --transport http learn https://learn-mcp.wilstang306.workers.dev/mcp
```

It has no sign-in and keeps only the research briefs the model saves, for 30 days (see [Host it](#host-it-add-by-url-nothing-to-install)). The project's website is at https://visualize-mcp.wilstang306.workers.dev.

### Claude Desktop, one click

Download `visualize-mcp.mcpb` from the [latest release](https://github.com/wilsont306/visualize-mcp/releases/latest) and double-click it, or drag it onto the Claude Desktop window. No config file to edit.

### With npx

Needs Node 20.6 or newer. `npx` fetches the package from npm and runs it.

#### Claude Code

```bash
claude mcp add --scope user --transport stdio learn -- npx -y visualize-mcp
```

#### Claude Desktop

Add this to `claude_desktop_config.json` (Settings → Developer → Edit Config) and restart Claude Desktop:

```json
{
  "mcpServers": {
    "learn": {
      "command": "npx",
      "args": ["-y", "visualize-mcp"]
    }
  }
}
```

### From a clone

```bash
npm install
npm test
node src/server.js
```

## Host it (add by URL, nothing to install)

The same server also runs over HTTP, so people can add it to Claude as a custom connector by pasting a URL: Settings → Connectors → Add custom connector. That works in claude.ai on the web and on phones as well as in Claude Desktop, with no Node and no config file.

```bash
npm run start:http      # serves http://127.0.0.1:3000/mcp
```

Or with Docker, on any host that runs containers (Render, Fly.io, Railway, Google Cloud Run, a VPS):

```bash
docker build -t learn-mcp .
docker run -p 3000:3000 -v learn-data:/data learn-mcp
```

Put it behind HTTPS (most hosts do this for you) and give people `https://<your host>/mcp`. The home page at `/` says how to add it, and `/health` answers `ok` for health checks.

| Setting | Default | |
|---|---|---|
| `PORT` | 3000 | |
| `HOST` | 127.0.0.1 (0.0.0.0 in the image) | |
| `LEARN_DATA_DIR` | memory only (`/data` in the image) | keeps saved research across restarts; mount a volume there |
| `LEARN_KEEP_DAYS` | 30 | how long saved research is kept |
| `LEARN_MAX_BRIEFS` | 5000 | the most kept in memory; the oldest go first |

Hosted, it keeps nothing about the people using it: only the research briefs the model saves, which hold public web sources, under random 96-bit ids. It writes no lesson files; the lesson shows in the chat. There is no sign-in, so anyone with the URL can use it. Each request gets a fresh server instance and nothing is held between requests except the briefs, so it runs on one small machine. If research is lost (no data volume and a restart), `teach` says so and the model saves it again.

### On Cloudflare Workers

The repo is set up for Workers: `worker/index.js` serves the same routes, research is kept in Workers KV (which drops it after `LEARN_KEEP_DAYS`), and the lesson page is built ahead of time, since a Worker can't read files. There's no server to look after and nothing sleeps. You need a free Cloudflare account. On Windows, run each command on its own line.

1. Install the project's tools, Wrangler included: `npm install`
2. Sign in to Cloudflare: `npx wrangler login`
3. Make the KV namespace for research: `npx wrangler kv namespace create LEARN_KV`, then put the `id` it prints into `wrangler.toml` in place of `REPLACE_WITH_YOUR_KV_NAMESPACE_ID`.
4. Deploy: `npm run deploy:worker`. It prints the address, like `https://learn-mcp.<your-subdomain>.workers.dev`.
5. Add `https://learn-mcp.<your-subdomain>.workers.dev/mcp` to Claude as a custom connector.

`npm run dev:worker` runs it locally in Cloudflare's runtime first, with a local KV. The bundle is about 0.9 MB compressed, within the free plan's limit. The free plan gives each request about 10 ms of CPU: checking a lesson takes under 1 ms once warm, but the first request a fresh Worker serves can take close to 10 ms, so if you see "exceeded CPU" errors, the $5 Workers Paid plan lifts the limit.

## How it works

1. **`research_plan({ topic, kind })`** says what to look up before writing anything, by kind of topic: `skill` (done with the hands or body), `algorithm` or `concept`. A skill needs professional footage with the moments to study, the steps as experts teach them, and safety advice. An algorithm needs a standard description, pseudocode and complexities. Every kind needs 3+ sources from 2+ websites, misconceptions, and the exercises the sources use.
2. **`save_research(brief)`**: the model searches with its own web search (no API key), then saves a brief: sources with URLs, facts and misconceptions each citing source ids, the sources' own exercises, and for a skill, pro footage references and safety advice. The server refuses a brief that doesn't hold together and lists every problem at once. Examples: a fact citing a source that isn't listed, a single website, or a skill with no footage or no safety advice. It returns a research id.
3. **`teach({ research, lesson })`** builds the lesson from saved research. Hosts that support MCP Apps show it inline; run locally, it is also written as a standalone page. Without saved research it refuses. Every written block must cite the brief's sources, and the page lists them with links at the end.
4. **`practice({ research, problems, sources })`** sets more problems from the same research, on a page that marks them.

The **`learn`** prompt runs the whole flow for a topic.

## The lesson page

| Block | What the student gets | Who decides what's true |
|---|---|---|
| `diagram` | A labelled drawing, drawn by hand from named shapes | The model, from the research |
| `rig` | A 3D object of simple parts on hinges (a balisong's handles and blade), played through keyframes at 1×, ½× or ¼×; scrub it, step through keyframes, drag to turn it | The model's keyframes (an illustration) |
| `steps` | A how-to; each step lights up diagram parts and jumps the rig to its moment, with tips, common mistakes and why it works | The model, cited |
| `algorithm` | `bubble`, `insertion`, `selection`, `merge`, `quick` or `heap`, **run by the engine**. Bars animate each comparison and swap, with the pseudocode line in play and counts. "Predict each comparison" asks before each step, and practice on fresh arrays never runs out | Computed |
| `footage` | The pro moments from the research, with links. The student loads the pro clip and films or loads their own. **Track and compare** follows hands (finger bends, tilt, spread) or body (elbows, shoulders, hips, knees) in both, lines the attempts up move for move with dynamic time warping, and reports timing per part of the move and the moments where joint angles differ most. Each comes with a "Show me" button, and both clips play in sync | Computed from the footage |
| `quiz` | Choice, predict, order and label questions, marked on the page, with the reason each wrong option is wrong | The model, cited |
| `practice` | Number (with tolerance and unit), text or choice problems, with hints and worked solutions. **Refused if a problem copies an exercise from the research** (more than half its wording, or the same numbers in similar wording) | The model, cited |
| `code` | Python **run in the page**. Predict what code prints, then run it to check; run and experiment; change it to do something new; or write it. Attempts are marked against what Python really prints (for change and write, against the block's solution), with a hint after the first miss and the worked solution after the second. A loop that never ends is stopped after 5 seconds | Computed |
| `note`, `cycle`, `compare`, `flashcards` | Text, a process in order, a side-by-side table, cards dealt until learnt | The model, cited |

**Goal first, then one step at a time.** The lesson opens on the goal, a photo of what it looks like done right, and the list of steps, then a Start button. Each block opens as a step in its own card, with one button that Enter presses, and Check or Run stays off until there is a guess. Photos come from Wikimedia Commons: the server checks each file and credits its author and licence. A finished step folds to one line that keeps how it went ("you said 3 pear · Python said 4 pear"), and in a chat the older lines fold under the title so the page stays short. A wrong answer is "Not yet" in amber, never red, with one more try before the answer; practice offers a hint before the worked solution. After the last block, each question or problem the student missed or skipped comes back in a card of its own, then a recap asks the student to explain it back, which goes to the tutor to check. Nothing traps you: a step bar at the top jumps to any step, every question can be skipped, and the settings switch between one step at a time and the whole lesson; the chat's own look, light or dark; a bold or a clean style; no paper (the chat shows through) or yellow, cream, white or blue paper; three text sizes; and a plain, wide or book font. By default the page sits in the chat like the chat's own content: no background of its own, the chat's colours and font, one step at a time so it is never cut off, and a fullscreen button where Claude offers it. Each check asks how sure you are (Guess, Think so, Sure): a lucky guess comes back in the review, and a confident mistake is shown as a surprise. Code steps have line numbers to tap for notes, plain-words explanations of errors, and the same program in other languages to compare.

Everything the student does goes back to the model's context, and an "Ask the tutor" box sends questions to the chat with a snapshot of where the student is.

**Python** runs with Pyodide, which the page fetches from `cdn.jsdelivr.net` the first time a student runs code (about 13 MB). It runs in a worker with a 5-second limit per run; where a host doesn't allow workers, it runs on the page without that limit.

**Footage tracking** uses Google's MediaPipe hand and pose landmarkers. The page fetches them from `cdn.jsdelivr.net` and `storage.googleapis.com` the first time a student presses Compare; the page's content security policy allows those two domains and the camera, nothing else. The clips never leave the device. Pro footage on YouTube can't be tracked inside the page, so the student loads a clip of the pro moment (a screen recording, say) next to their own.

Worked examples, research and lesson, are in [`docs/examples/`](docs/examples): a balisong Y2K rollover, quicksort, and Python first steps. The full format is in [`docs/lesson-format.md`](docs/lesson-format.md).

## Develop

```text
src/learn.js             the tools, the learn prompt and the lesson page resource
src/server.js            the stdio server (local apps); --http starts http.js instead
src/http.js              the hosted server over Streamable HTTP
src/web.js               the hosted routes as a fetch handler, shared by http.js and the Worker
src/store.js             where research is kept: locally in a private temp folder, hosted in memory and an optional folder
src/kv-store.js          where research is kept on Cloudflare: Workers KV
worker/index.js          the Cloudflare Worker; wrangler.toml configures it, scripts/build-worker.js prebuilds the page
src/research/brief.js    research plans, the brief's rules, and the copy check for practice
src/lesson/check.js      the lesson's rules: strict on the server, lenient on the page (readLesson)
src/lesson/schema.js     the tools' input schemas
src/engines/             algorithms.js (real runs, predictions, practice), rig.js (poses over time),
                         motion.js (joint angles, time warping, the comparison report)
src/page.js              builds the one-file page: three.js, the MCP Apps bundle, the font and every module inlined
src/page/                lesson.html, lesson.js (blocks and the step player), doodle.js (2D), rigview.js (3D), algoview.js,
                         codeview.js and python.js (Python in the page), footage.js, tracker.js
test/                    engines, the rules, and the server end to end over stdio and HTTP
page-tests/host*.js      the lesson inside a stand-in MCP Apps host, in Chromium (harness.js is the host;
                         host.js covers the main paths, host-<feature>.js one feature each)
page-tests/worker.js     the Worker in Cloudflare's runtime (wrangler dev), over HTTP: npm run test:worker
page-tests/python.js     the Python example's code exercises run with real Python in Chromium: npm run test:python
```

`npm test` runs the unit and server tests (about 10 seconds). `npm run test:host` shows real `teach` results in a
sandboxed iframe under the CSP the resource declares, with the ext-apps `AppBridge` as the host: the lesson opens,
quiz and practice answers reach the model's context, the tutor box and "More problems" post to the chat, source links
go through the host, failed or cancelled calls show a plain message, and a lesson written for a newer page still
opens, with what the page cannot show left out. It needs Playwright with its Chromium (it looks locally, then in the
global npm folder); it is not a dependency.

The lettering is Patrick Hand by Patrick Wagesreiter (Copyright (c) 2010-2012, SIL Open Font License 1.1), inlined from `@fontsource/patrick-hand`.
