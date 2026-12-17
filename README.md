<img src="assets/icon.svg" width="64" height="64" alt="">

# visualize-mcp: learn anything

An MCP server that teaches anything: a skill like a balisong Y2K rollover, an algorithm like quicksort, or a concept. It always researches first. The model in your chat searches the web, and the server keeps that research and builds lessons only from it. The lesson page teaches several ways at once: hand-drawn 2D diagrams, a 3D model that plays a move slowly, an algorithm the server's engine actually runs, quizzes, practice problems that can't copy the sources' exercises, and a side-by-side comparison of your own footage with a professional's, with hand or body tracking.

## Install

### Claude Desktop, one click

Download `visualize-mcp.mcpb` from the [latest release](https://github.com/wilsont306/visualize-mcp/releases/latest) and double-click it, or drag it onto the Claude Desktop window. No config file to edit.

### With npx

Needs Node 20.6 or newer. `npx` fetches and runs it. The `--allow-git=all` flag is there because npm 12 refuses to install from GitHub without it.

This version lives on the `claude/ecstatic-sagan-puq4eh` branch for now, so the commands below name it after `#`. Without it you get `main`, which still has the old physics lessons, and `npx visualize-mcp` gets the npm package, which is 0.1.0, also the old one. Once the branch is merged, drop the `#…` part.

#### Claude Code

```bash
claude mcp add --scope user --transport stdio learn -- npx -y --allow-git=all github:wilsont306/visualize-mcp#claude/ecstatic-sagan-puq4eh
```

#### Claude Desktop

Add this to `claude_desktop_config.json` (Settings → Developer → Edit Config) and restart Claude Desktop:

```json
{
  "mcpServers": {
    "learn": {
      "command": "npx",
      "args": ["-y", "--allow-git=all", "github:wilsont306/visualize-mcp#claude/ecstatic-sagan-puq4eh"]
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

## How it works

1. **`research_plan({ topic, kind })`** says what to look up before writing anything, by kind of topic: `skill` (done with the hands or body), `algorithm` or `concept`. A skill needs professional footage with the moments to study, the steps as experts teach them, and safety advice. An algorithm needs a standard description, pseudocode and complexities. Every kind needs 3+ sources from 2+ websites, misconceptions, and the exercises the sources use.
2. **`save_research(brief)`**: the model searches with its own web search (no API key), then saves a brief: sources with URLs, facts and misconceptions each citing source ids, the sources' own exercises, and for a skill, pro footage references and safety advice. The server refuses a brief that doesn't hold together and lists every problem at once. Examples: a fact citing a source that isn't listed, a single website, or a skill with no footage or no safety advice. It returns a research id.
3. **`teach({ research, lesson })`** builds the lesson from saved research and writes a standalone page (hosts that support MCP Apps show it inline). Without saved research it refuses. Every written block must cite the brief's sources, and the page lists them with links at the end.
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
| `note`, `cycle`, `compare`, `flashcards` | Text, a process in order, a side-by-side table, cards dealt until learnt | The model, cited |

Everything the student does goes back to the model's context, and an "Ask the tutor" box sends questions to the chat with a snapshot of where the student is.

**Footage tracking** uses Google's MediaPipe hand and pose landmarkers. The page fetches them from `cdn.jsdelivr.net` and `storage.googleapis.com` the first time a student presses Compare; the page's content security policy allows those two domains and the camera, nothing else. The clips never leave the device. Pro footage on YouTube can't be tracked inside the page, so the student loads a clip of the pro moment (a screen recording, say) next to their own.

Worked examples, research and lesson, are in [`docs/examples/`](docs/examples): a balisong Y2K rollover and quicksort. The full format is in [`docs/lesson-format.md`](docs/lesson-format.md).

## Develop

```text
src/server.js            the tools, the learn prompt and the lesson page resource
src/research/brief.js    research plans, the brief's rules, and the copy check for practice
src/lesson/check.js      the lesson's rules (shared by the server and the page)
src/lesson/schema.js     the tools' input schemas
src/engines/             algorithms.js (real runs, predictions, practice), rig.js (poses over time),
                         motion.js (joint angles, time warping, the comparison report)
src/page.js              builds the one-file page: three.js, the MCP Apps bundle, the font and every module inlined
src/page/                lesson.html, lesson.js, doodle.js (2D), rigview.js (3D), algoview.js, footage.js, tracker.js
test/                    engines, the rules, and the server end to end
page-tests/host.js       the lesson inside a stand-in MCP Apps host, in Chromium
```

`npm test` runs the unit and server tests (about 10 seconds). `npm run test:host` shows real `teach` results in a
sandboxed iframe under the CSP the resource declares, with the ext-apps `AppBridge` as the host: the lesson opens,
quiz and practice answers reach the model's context, the tutor box and "More problems" post to the chat, source links
go through the host, and failed or cancelled calls show a message. It needs Playwright with its Chromium (it looks
locally, then in the global npm folder); it is not a dependency.

The lettering is Patrick Hand by Patrick Wagesreiter (Copyright (c) 2010-2012, SIL Open Font License 1.1), inlined from `@fontsource/patrick-hand`.
