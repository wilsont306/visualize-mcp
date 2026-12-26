<img src="assets/icon.svg" width="64" height="64" alt="">

# visualize-mcp: learn anything

An MCP server that teaches anything: a skill like a balisong Y2K rollover, an algorithm like quicksort, or a concept. It always researches first. The model in your chat searches the web, and the server keeps that research and builds lessons only from it. The lesson page teaches several ways at once: photos from Wikimedia Commons, hand-drawn 2D diagrams, a 3D model that plays a move slowly, an algorithm the server's engine actually runs, quizzes, practice problems that can't copy the sources' exercises, and a side-by-side comparison of your own footage with a professional's, with hand or body tracking.

## Install

### Add by URL, nothing to install

A hosted copy runs at `https://learn-mcp.wilstang306.workers.dev/mcp`. In Claude (on the web or in Claude Desktop), open [Plugins](https://claude.ai/customize/connectors) → Add → Add custom connector and paste that address. Once added, it works in Claude on your phone too. In Claude Code:

```bash
claude mcp add --transport http learn https://learn-mcp.wilstang306.workers.dev/mcp
```

It has no sign-in and keeps only the research briefs the model saves, for 30 days (see [Host it](#host-it-add-by-url-nothing-to-install)). The project's website is at https://learn-mcp.pages.dev.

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

The same server also runs over HTTP, so people can add it to Claude as a custom connector by pasting a URL: [Plugins](https://claude.ai/customize/connectors) → Add → Add custom connector. That works in claude.ai on the web and in Claude Desktop, and once added on phones as well, with no Node and no config file.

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

Hosted, it keeps nothing about the people using it: only the research briefs the model saves, under random 96-bit ids. A brief holds public web sources and, for a lesson on the student's own notes, what those notes teach, in short, and their questions; also how many minutes the student has, when they said so. The model is told to leave out names and anything private; the server can't check that. It writes no lesson files; the lesson shows in the chat. There is no sign-in, so anyone with the URL can use it. Each request gets a fresh server instance and nothing is held between requests except the briefs and, in memory, what Wikimedia Commons said about photos, so it runs on one small machine. If research is lost (no data volume and a restart), `teach` says so and the model saves it again.

### On Cloudflare Workers

The repo is set up for Workers: `worker/index.js` serves the same routes, research is kept in Workers KV (which drops it after `LEARN_KEEP_DAYS`), and the lesson page is built ahead of time, since a Worker can't read files. There's no server to look after and nothing sleeps. You need a free Cloudflare account. On Windows, run each command on its own line.

1. Install the project's tools, Wrangler included: `npm install`
2. Sign in to Cloudflare: `npx wrangler login`
3. Make the KV namespace for research: `npx wrangler kv namespace create LEARN_KV`, then put the `id` it prints into `wrangler.toml` in place of `REPLACE_WITH_YOUR_KV_NAMESPACE_ID`.
4. Deploy: `npm run deploy:worker`. It prints the address, like `https://learn-mcp.<your-subdomain>.workers.dev`.
5. Add `https://learn-mcp.<your-subdomain>.workers.dev/mcp` to Claude as a custom connector.

`npm run dev:worker` runs it locally in Cloudflare's runtime first, with a local KV. The bundle is about 1 MB compressed, within the free plan's limit. The free plan gives each request about 10 ms of CPU: checking a lesson takes under 1 ms once warm, but the first request a fresh Worker serves can take close to 10 ms, so if you see "exceeded CPU" errors, the $5 Workers Paid plan lifts the limit.

## How it works

1. **`research_plan({ topic, kind, minutes?, material? })`** says what to look up before writing anything, and when to stop, by kind of topic: `skill` (done with the hands or body), `algorithm` or `concept`. A skill needs the steps as experts teach them and safety advice. An algorithm needs a standard description, pseudocode and complexities. A concept needs a clear definition and how its parts relate. Every kind needs 3+ sources from 2+ websites and the mistakes learners make. When the student gives notes, slides, a chapter or a worksheet (`material`), the lesson is on exactly that: its parts are sources too, and 2 web pages check it. The sources' own exercises, and for a skill a professional's video, are kept if they turn up on the way.
2. **`save_research(brief)`**: the model searches with its own web search (no API key), then saves a brief: sources with URLs, facts and misconceptions each citing source ids, safety advice for a skill, and what turned up on the way, such as the sources' own exercises and the moments to study in a pro's video. The server refuses a brief that doesn't hold together and lists every problem at once. Examples: a fact citing a source that isn't listed, a single website, or a skill with no safety advice. It returns a research id.
3. **`find_photos({ search })`** shows the model up to 6 photos from Wikimedia Commons, each with its exact name, what Commons says it shows, its licence and a small picture, so the lesson uses photos the model has seen.
4. **`teach({ research, lesson })`** builds the lesson from saved research. Hosts that support MCP Apps show it inline; run locally, it is also written as a standalone page. Without saved research it refuses. Every written block must cite the brief's sources, and the page lists them at the end: web pages with links, the student's own notes by their page.
5. **`practice({ research, problems, sources })`** sets more problems from the same research, on a page that marks them.
6. **`exam({ research, title, level, topics, questions })`** sets a short test from the same research, like a mock exam. The page asks one question at a time, with no help and no marks until the student hands it in. Then it shows topic by topic what they know and what to go over, and why each answer is right; **Teach me** asks for a short lesson on one topic. A question that breaks a rule is left out, and the rest is the test.

The **`learn`** prompt runs the whole flow for a topic.

A saved brief is kept for 30 days, so a student can come back to it another day. A server on your own computer keeps it in your data folder: `%LOCALAPPDATA%\learn-mcp` on Windows, `~/Library/Application Support/learn-mcp` on a Mac, and `$XDG_DATA_HOME/learn-mcp` on Linux (`~/.local/share/learn-mcp` when that isn't set). Set `LEARN_DATA_DIR` to use another folder. If the folder can't be written, a brief lasts as long as the server runs.

## The lesson page

| Block | What the student gets | Who decides what's true |
|---|---|---|
| `diagram` | A labelled drawing, drawn by hand from named shapes, with a line on what to notice | The model, from the research |
| `rig` | A 3D object of simple parts on hinges (a balisong's handles and blade), played through keyframes at 1×, ½× or ¼×; scrub it, step through keyframes, drag to turn it | The model's keyframes (an illustration) |
| `steps` | A how-to with one button to walk it; each step lights up its parts and plays the 3D move's moment beside it, with tips, common mistakes and why it works. **Try it** asks how many of N tries worked, against a target, and which step went wrong | The model, cited |
| `algorithm` | `bubble`, `insertion`, `selection`, `merge`, `quick` or `heap`, **run by the engine**. You watch the run first: bars animate each comparison and swap, with the pivot and the boundary named and the pseudocode line in play. **In order** and **Reversed** run the same numbers sorted and largest first, with the comparisons side by side. Practice on fresh arrays comes after and counts as a check | Computed |
| `footage` | The pro moments from the research, with links. The student loads the pro clip and films or loads their own. **Track and compare** follows hands (finger bends, tilt, spread) or body (elbows, shoulders, hips, knees) in both, lines the attempts up move for move with dynamic time warping, and reports timing per part of the move and the moments where joint angles differ most. Each comes with a "Show me" button, and both clips play in sync | Computed from the footage |
| `quiz` | Choice, predict, order and label questions, marked on the page, with why the right answer is right and why each wrong option is wrong | The model, cited |
| `practice` | Number (with tolerance and unit), text or choice problems, with hints and worked solutions. **Refused if a problem copies an exercise from the research** (more than half its wording, or the same numbers in similar wording) | The model, cited |
| `code` | Python **run in the page**. Predict what code prints, then run it to check; run and experiment; change it to do something new; or write it. Attempts are marked against what Python really prints (for change and write, against the block's solution), with a hint after the first miss and the worked solution after the second. A loop that never ends is stopped after 5 seconds | Computed |
| `note`, `cycle`, `compare`, `flashcards` | Text, a process in order, a side-by-side table, cards dealt until learnt | The model, cited |

**Goal first, then one step at a time.** The lesson opens on the goal, a photo of what it looks like done right, and every step by name with how long it takes. Each block is a step in its own card, with one button that Enter presses. The step bar, a Steps list and a "Next:" line under the card show where you are and what comes next; on a phone a thin bar with a segment per step stands in for the chips. Each step's mark shows what was done there: grey not tried, amber skipped or guessed, red wrong, green right first time.

**Feedback that teaches.** Every check says why the right answer is right, straight under the options. A first miss keeps the answer back for one more try; practice offers a hint, then the worked solution. Each check asks how sure you are (Not sure, Think so, Sure): a lucky guess comes back in the review, and a confident mistake is shown as a surprise. A wrong code prediction says why, from the lesson's notes on its lines.

**Misses come back.** After the last block, each question, problem, code exercise or algorithm practice that was missed, skipped or guessed comes back in a card of its own, as a new case where the lesson gives one. The recap names the goal and asks you to explain it in your own words, counts what was right first time and what is still to put right, and offers "Try again" for each.

**Fits the chat.** By default the page sits in the chat like the chat's own content: its colours and font, a frame as tall as the step, and a full screen button where Claude offers it. A step taller than the chat allows says so at its top. Ask sends a whole question to Claude in one press; where you are reaches Claude through the model context, not the message. Settings switch between one step at a time and the whole lesson, light or dark, sixteen styles in full screen, three text sizes and three fonts. [`FEATURES.md`](FEATURES.md) lists each feature with the page test that drives it and its screenshot.

**Python** runs with Pyodide, which the page fetches from `cdn.jsdelivr.net` the first time a student runs code (about 13 MB). It runs in a worker with a 5-second limit per run; where a host doesn't allow workers, it runs on the page and is stopped after 5 seconds at its next line, even a loop that catches the stop. If Python can't load, a code step says so in one line and can try again or ask Claude to check the guess.

**Footage tracking** uses Google's MediaPipe hand and pose landmarkers. The page fetches them from `cdn.jsdelivr.net` and `storage.googleapis.com` the first time a student presses Compare; the page's content security policy allows those two domains and the camera, nothing else. The clips never leave the device. Pro footage on YouTube can't be tracked inside the page, so the student loads a clip of the pro moment (a screen recording, say) next to their own.

Worked examples, research and lesson, are in [`docs/examples/`](docs/examples): a balisong Y2K rollover, quicksort, and Python first steps. The full format is in [`docs/lesson-format.md`](docs/lesson-format.md).

## Develop

```text
src/learn.js             the tools, the learn prompt and the lesson page resource
src/server.js            the stdio server (local apps); --http starts http.js instead
src/http.js              the hosted server over Streamable HTTP
src/web.js               the hosted routes as a fetch handler, shared by http.js and the Worker
src/store.js             where research is kept: locally in the user's data folder, hosted in memory and an optional folder
src/kv-store.js          where research is kept on Cloudflare: Workers KV
worker/index.js          the Cloudflare Worker; wrangler.toml configures it, scripts/build-worker.js prebuilds the page
src/research/brief.js    research plans, the brief's rules, and the copy check for practice
src/lesson/check.js      the lesson's rules: strict on the server, lenient on the page (readLesson)
src/lesson/schema.js     the tools' input schemas
src/media/commons.js     photos from Wikimedia Commons: what find_photos shows, and what teach looks up
src/engines/             algorithms.js (real runs, predictions, practice), rig.js (poses over time),
                         motion.js (joint angles, time warping, the comparison report)
src/page.js              builds the one-file page: three.js, the MCP Apps bundle, the font and every module inlined
src/page/                lesson.html, lesson.js (blocks and the step player), doodle.js (2D), rigview.js (3D), algoview.js,
                         codeview.js and python.js (Python in the page), footage.js, tracker.js, examview.js (a test), kept.js (what the browser keeps of one), foot.js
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
