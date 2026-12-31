<img src="assets/icon.svg" width="64" height="64" alt="">

# Visualize

**Learn anything in a few minutes.** Visualize is an MCP server that gives you lessons in your chat. Ask Claude "Teach me how tides work", or give it your own notes, slides, a chapter or a worksheet and ask for a lesson on that. Claude searches the web first. From what it finds it writes a page you work through, with short steps, drawings, 3D models, sorting runs, Python you can change, and questions that tell you why.

<img src="docs/screenshots/algorithm.webp" width="620" alt="A step of a lesson on quicksort, with bars being sorted, a line that says what is compared, and a button for the next move">

## What you get

- **A lesson on one goal.** It opens on the goal, its steps by name and about how long they take. Press **Start**, or **Test me first** to go from question to question. You can open any step and skip any question.
- **Your own notes.** The lesson keeps to their order and their words, and web pages check them. A step says where it comes from ("Your notes, page 3"), and the lesson says what the notes get wrong.
- **Answers that say why.** You say how sure you are, then see why the right answer is right and what was wrong with yours. What you miss comes back at the end, as a new case where the lesson has one.
- **A recap.** You explain the goal in your own words, and Claude checks it in the chat.
- **Ask.** It opens a short list of questions that fit the step you are on. The one you tap goes to Claude in the chat.
- **Beside the chat.** A lesson asks to open next to the chat, so you can ask while you read. Where the app can't do that, it sits in the chat.
- **A link or a file.** Where the app shows no lesson at all, you can still get it. On your own computer Visualize writes each lesson as a file. A hosted server with accounts gives each lesson a link. You sign in with Google, and the lesson is kept for you alone.
- **Sources.** Every written step names what it was made from, with a link to each web page.

A lesson is made of notes with photos from Wikimedia Commons, labelled drawings, how-to steps, runs of six sorting algorithms, Python, tables, cycles, flash cards, quizzes and practice problems. It can have a 3D model that plays a move, built of real parts such as hands, gears, coils and atoms. And there are twenty-two ready-made 3D pictures, such as a heart, a battery and a volcano cut open. For a skill you can also film your try and compare it with a professional's clip. The page tracks hands or body in both.

The sorting, the Python and the comparison of two clips are computed. Everything else Claude writes from its research. The server refuses a written step that names no source, and a problem that copies an exercise from one. It can't tell whether a source says what the lesson says, so look at the sources for anything that matters.

[`FEATURES.md`](FEATURES.md) shows each feature with its picture.

<img src="docs/screenshots/notes-question-717-light.webp" width="620" alt="A question in a lesson on someone's own notes, answered. The reason says which line of the notes needs changing, and names the part of the notes and the source on the web">

## Add it

Turn on web search in the chat, add Visualize one of these ways, and say *Teach me how tides work.*

### Claude, by address

Nothing to install. In Claude on the web or in Claude Desktop, open [Plugins](https://claude.ai/customize/connectors) → Add → Add custom connector and paste this.

```text
https://learn-mcp.wilstang306.workers.dev/mcp
```

Once added, it is there in Claude on your phone too. There is no sign-in. The Free plan allows one custom connector. On a Team or Enterprise plan an owner adds it for everyone, and then you press **Connect** on it.

### Claude Desktop, one file

Download `visualize-mcp.mcpb` from the [latest release](https://github.com/wilsont306/visualize-mcp/releases/latest) and double-click it, or drag it onto the Claude Desktop window.

### Claude Code

Needs Node 20.6 or newer. On Mac or Linux, run this.

```bash
claude mcp add --scope user --transport stdio visualize -- npx -y visualize-mcp
```

On Windows, in PowerShell, `--` needs quotes. Without them the command stops at `unknown option '-y'`.

```powershell
claude mcp add --scope user --transport stdio visualize "--" npx -y visualize-mcp
```

A terminal can't show the page, so the server also writes each lesson as an HTML file and names it in its reply. Open that in a browser. The hosted server writes no files. With accounts it gives a link in place of one, and without them a terminal needs this one.

### Any other app, with npx

Also Node 20.6 or newer. The command is `npx -y visualize-mcp`. In Claude Desktop it goes into the file `claude_desktop_config.json`. Open Settings → Desktop app → **Manage** beside Extensions, and look under Local MCP servers. In the older settings that is Settings → Developer → Edit Config. Then restart the app.

```json
{
  "mcpServers": {
    "visualize": {
      "command": "npx",
      "args": ["-y", "visualize-mcp"]
    }
  }
}
```

[The website](https://learn-mcp.pages.dev) has the line for Codex, Gemini CLI, Cursor and VS Code.

## What is kept, and where

The server keeps the research behind a lesson for 30 days, so you can ask for more practice another day. That is the sources, the facts, the common mistakes, and how many minutes you have if you said so. Of your own notes it keeps what they teach, in short, and their questions. The file itself stays in the chat. Claude is told to leave out names and anything private. The server can't check that.

| Where the server runs | Where the research is |
|---|---|
| Windows | `%LOCALAPPDATA%\learn-mcp` |
| Mac | `~/Library/Application Support/learn-mcp` |
| Linux | `$XDG_DATA_HOME/learn-mcp`, or `~/.local/share/learn-mcp` |
| The hosted server | on Cloudflare, under an id nobody can guess |

`LEARN_DATA_DIR` sets another folder. Where no folder can be written, the research lasts as long as the server runs. On your own computer each lesson is also written as a page into a private temporary folder, and deleted after 30 days.

### Your lessons in an account

This is for a hosted server whose owner has set up accounts. In the chat you never need one.

Each lesson, each set of practice problems and each test then comes with a link. It waits at that link for one day. The first person who opens it and signs in has it. From then on it is in their account, and no other student can open it. **My lessons**, over the lesson, leads to all of them.

- **What is kept.** A number from Google that stands for you and the day you first signed in, your lessons and the day you opened each one, and one line for each browser you are signed in with. A lesson holds its questions, their answers and its sources. One made from your own notes holds what they teach.
- **What is not kept.** Your name, your email address and your password. Google doesn't pass them on. What you answer in a lesson isn't kept either.
- **Where.** A new lesson waits at Cloudflare. Accounts and their lessons are in a database at Neon. Whoever runs the server can read what is in it.
- **How long.** A lesson stays until you delete it. One that nobody opens is gone after one day. A browser stays signed in for 90 days.
- **How to delete.** In **My lessons**, at `/lessons` on the server, you can delete one lesson, or your account with everything in it. It asks once before it does. Neon can look back for some hours, so it holds what you deleted for that long. The research behind a lesson isn't in your account. You can't delete it, and it goes by itself after 30 days.

`/privacy` on the server says the same.

### What the page sends and loads

Your answers go from the page to the chat, not to the server. A lesson opened from a file or at its link sends them nowhere, unless you press a button that opens Claude with your words in it. Those of your last five tests also stay in the browser, so that a test is still there when the page loads again. At a link they don't. **Come back tomorrow** puts the lesson's subject, up to three of its questions and the id of its research into your own calendar, or into a message to Claude, and only when you press it. The clips you compare stay on your device, and the page uses the camera only when you press **Film my try**. At a link a browser gives it no camera, so there you load a clip. In a chat it may load from four places and no others: `cdn.jsdelivr.net` (Python for a lesson with code, about 13.5 MB before compression, and the hand and body tracker), `storage.googleapis.com` (the tracker's models), Wikimedia Commons (photos) and `assets.claude.ai` (Claude's font). At a link it may load from the first three.

## Host it

The same server runs over HTTP, so people can add it by its address.

```bash
npm run start:http      # http://127.0.0.1:3000/mcp
```

With Docker it is this.

```bash
docker build -t learn-mcp .
docker run -p 3000:3000 -v learn-data:/data learn-mcp
```

Put it behind HTTPS and give people `https://<your host>/mcp`. `/` says how to add it, and `/health` answers `ok`.

| Setting | Default | |
|---|---|---|
| `PORT` | 3000 | |
| `HOST` | 127.0.0.1 (0.0.0.0 in the image) | |
| `LEARN_DATA_DIR` | memory only (`/data` in the image) | keeps research when the server starts again. Mount a volume there |
| `LEARN_KEEP_DAYS` | 30 | how long research is kept |
| `LEARN_MAX_BRIEFS` | 5000 | the most kept in memory. The oldest go first |

Anyone with the address can use it. It keeps the research and nothing about who asked, and writes no lesson files. If research is lost in a restart, `teach` says so and asks for it again.

### Host it on Cloudflare

`worker/index.js` serves the same routes as a Cloudflare Worker, with the research in Workers KV. You need a Cloudflare account. On Windows, run each command on its own line.

1. `npm install`
2. `npx wrangler login`
3. `npx wrangler kv namespace create LEARN_KV`, then put the `id` it prints into `wrangler.toml`, in place of the one there. That one is this project's own.
4. `npm run deploy:worker`. It prints the address. Add `/mcp` to it and paste that into Claude.

It then gives lessons in the chat, and no links. For links and accounts it needs a Postgres database at [Neon](https://neon.com), a web client for Google's sign-in, and three secrets. [docs/accounts.md](docs/accounts.md) goes through it step by step, also for someone who has never done it.

| Secret | |
|---|---|
| `DATABASE_URL` | the address of the database, with the role `visualize_app` and its password in it |
| `GOOGLE_CLIENT_ID` | from Google's web client |
| `GOOGLE_CLIENT_SECRET` | from the same place |

While one of them is missing there are no accounts. The server then gives no links and keeps no lessons, and `/privacy` names the ones that are missing.

`npm run dev:worker` runs it on your computer first. A lesson can take more processor time than the 10 ms a request gets on the free plan. `npx wrangler tail --format json` shows each request's time as `cpuTime`, and `exceededCpu` where Cloudflare ended one. The paid plan allows more.

The free plan also allows 1,000 writes to Workers KV a day. The research behind a lesson takes one. With accounts each lesson, each set of practice problems and each test takes one more. Once they are used up no new research can be kept until the next day, and no lesson gets a link.

## How it works

1. **`research_plan`** says what to look up for the topic, and when to stop.
2. The model searches with its own web search. No API key is needed.
3. **`save_research`** takes what it found. That is 3 or more sources from 2 or more websites, facts and common mistakes that each name their sources, and safety advice for a skill. It refuses research that doesn't hold together and lists every problem at once. The parts of your own notes are sources too. When at least half of the facts come from them, 2 web pages are enough.
4. **`find_photos`** shows the model photos from Wikimedia Commons, so it has seen the ones it uses.
5. **`teach`** checks the lesson and shows it. The result also says which sentences are hard to follow and whether the lesson takes too long, so the model can write it again.
6. **`practice`** sets more problems from the same research.
7. **`exam`** sets a short test from the same research. The page asks one question at a time, with no help and no marks until the student hands it in. Then it shows topic by topic what they know and what to go over, and why each answer is right. A question that breaks a rule is left out, and the rest is the test.

The prompt `learn` runs all of it for a topic. [`docs/lesson-format.md`](docs/lesson-format.md) describes the research and the lesson, and [`docs/examples/`](docs/examples) has four worked examples and a test. The lessons are on a balisong rollover, quicksort, first steps in Python, and photosynthesis from a student's own notes. The test is on the same notes.

## Work on it

The server runs on Node 20.6 or newer. Use 22 for the rest, as we do.

```bash
npm install
npm test                 # the rules, the tools and the servers
npm run test:host        # the lesson page in a stand-in chat
npm run test:python      # the code steps with real Python
npm run test:worker      # the Worker in Cloudflare's runtime
npm run bundle           # visualize-mcp.mcpb, for Claude Desktop
node src/server.js       # the server over stdio
```

The page tests need Playwright with its Chromium, in the project or installed globally. For that run `npm install -g playwright`, then `npx playwright install chromium`.

```text
src/learn.js               the six tools with their texts, and the learn prompt
src/server.js              the server on your own computer, over stdio
src/http.js, web.js        the hosted server, whose web.js worker/index.js runs on Cloudflare
src/store.js, kv-store.js  where research is kept
src/bake.js                how a page that stands on its own carries its lesson
worker/                    the server on Cloudflare, with accounts and a lesson at its link
db/                        the tables of the accounts
src/research/, lesson/     the rules for research and for a lesson, and what teach says back
src/engines/               the sorting runs, the 3D poses, the comparison of two clips
src/media/commons.js       photos from Wikimedia Commons
src/page.js, src/page/     the lesson page, put into one file
src/page/rig/              the parts, the light and the paper of a lesson's 3D model
src/scene/, src/pictures/  a textbook page that turns into 3D, and the ready-made ones
src/page/solid/, models/   the finer 3D models of the ready-made ones, how the page shows them and how they are made
test/, page-tests/         npm test, and the tests of the page
site/                      the website
```

[`docs/HANDOFF.md`](docs/HANDOFF.md) says how the parts hang together, how a release is made and what is open. [`docs/design/system.md`](docs/design/system.md) is what the page is built to.
