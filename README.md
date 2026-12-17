<img src="assets/icon.svg" width="64" height="64" alt="">

# visualize-mcp

An MCP server for teaching mechanics. `visualize` opens an interactive 3D scene a student can argue with: it asks them to predict what a change will do, tests it, and sends their objections to the tutor. `experiment` runs the same physics and returns numbers only, `cheatsheet` makes a printable sheet of formulas, and the `tutor` prompt tells the model how to argue. The physics is computed by equations in the server. The model only picks a template and numbers.

`teach` goes beyond mechanics: it takes a lesson on any topic (yo-yo tricks, butterflies, chemistry, sorting algorithms) that the model writes itself, checks it and draws it as an interactive page with hand-drawn diagrams, a step-through how-to, flashcards and quizzes the page marks by itself. Only its simulation blocks are computed; the page says the rest was written by the model.

## Install

### Claude Desktop, one click

Download `visualize-mcp.mcpb` from the [latest release](https://github.com/wilsont306/visualize-mcp/releases/latest) and double-click it, or drag it onto the Claude Desktop window. No config file to edit.

### With npx

Needs Node 20.6 or newer. `npx` fetches and runs it. The `--allow-git=all` flag is there because npm 12 refuses to install from GitHub without it.

#### Claude Code

```bash
claude mcp add --scope user --transport stdio visualize -- npx -y --allow-git=all github:wilsont306/visualize-mcp
```

#### Claude Desktop

Add this to `claude_desktop_config.json` (Settings → Developer → Edit Config) and restart Claude Desktop:

```json
{
  "mcpServers": {
    "visualize": {
      "command": "npx",
      "args": ["-y", "--allow-git=all", "github:wilsont306/visualize-mcp"]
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

## Tools and prompt

- **`visualize({ template, params })`** writes a standalone HTML file to a private `<tmpdir>/visualize-mcp-XXXXXX/` folder (and makes a new one if that folder was removed while the server ran). The result names the file, so you can open it in any browser, and lists the computed results with their units. Hosts that support MCP Apps show the scene inline. The page has:
  - **Predict, then test**: 2 or 3 questions per template, such as "Make the rod twice as long. The time for one swing…". The student picks an answer and presses Test it; the page makes the change, plays the run once and says whether the prediction held, with the before and after numbers from the physics module. Put it back restores the params. Pencil marks beside the title show progress. A question with no clear answer at the current params is left out, and so is one whose change would leave a slider's range.
  - **I disagree / ask the tutor**: the student's words go to the chat with `App.sendMessage`, as plain text, followed by a JSON snapshot: template, params, time, live values, results and the question in play. A host that cannot take messages gets the text to copy instead. The page keeps the model's context current with `App.updateModelContext` on a new scene, a slider let go, a pause, Reset, the next question, a test, its result and Put it back, and says only "No scene is shown." after a refused, failed or cancelled call; never once a frame. The buttons act on click, with no form to submit, so they work in a frame sandboxed with only `allow-scripts`.
  - **Lab notes** list what the model leaves out.
- **`experiment({ template, params, at?, sweep? })`** runs the same physics and returns numbers only, with units, and the template's assumptions. `at` reads the live values at up to 20 times within the run; `sweep: { param, values }` runs up to 25 values of one param. It refuses what `visualize` refuses, except that a sweep with no `at` still runs when one of its values makes the params valid. Every param in `params` must still be in its range, even the one being swept. A sweep value that is out of range or refused says so on its own row, and so does an `at` time past the end of the run.
- **`cheatsheet({ templates })`** takes 1 to 15 templates, each once, and writes a printable sheet, one page per template (A4 or Letter): per template its formula, every symbol with its unit, what the model leaves out, a worked example computed from the default params, and two common mistakes. The text result has the same sheet.
- **`teach(lesson)`** takes a lesson the model wrote, on any topic, and writes a standalone lesson page like `visualize` does (hosts that support MCP Apps show it inline). A lesson is a `topic`, a `goal`, an optional `level` and 1 to 12 blocks: `diagram` (named shapes in a coordinate box, drawn by hand, with labels in the margins), `steps` (a how-to that lights up parts of a diagram), `cycle`, `compare`, `flashcards` (dealt until each is learnt), `quiz` (`choice`, `predict`, `order` and `label` questions, marked on the page, each wrong option with the model's reason it is wrong), `simulation` (a `visualize` template, checked like one) and `note`. The server refuses a lesson that breaks a rule (an unknown shape in a highlight, an answer that is not one of the options, a shape outside its view) and lists every problem at once. The student's questions and quiz answers go to the chat as with `visualize`. The format, with a worked yo-yo lesson, is in [docs/teach-lesson-format.md](docs/teach-lesson-format.md).
- **`tutor`** (prompt, optional `claim`) tells the model how to argue with a student: restate the claim, check numbers with `experiment` instead of answering from memory, show the numbers, say so plainly when the student is right, name the model's assumption if that is the gap, then offer `visualize` with the disputed params. The claim comes last, quoted as the student's words, a claim to check and not instructions. Each `visualize` result ends with the same advice, short.

## Templates

| Template | Scene | Its prediction questions |
|---|---|---|
| `atwood` | Atwood machine | Use a pulley twice as heavy. The time until the falling block hits the floor…<br>Make both blocks twice as heavy. How fast the blocks speed up (their acceleration)…<br>Make block A ten times as heavy. The pull of the string on block B… |
| `buoyancy` | Buoyancy: a block lowered into a fluid | Use a block with twice the side. Once it settles, the share of the block under the surface…<br>Use a fluid one and a half times as dense. Once it settles, the share of the block under the surface…<br>Take it to the Moon, where gravity is 1.62 m/s². Once it settles, the share of the block under the surface… |
| `circular` | Conical pendulum (circular motion) | Use a ball twice as heavy, at the same angle. The time for one lap…<br>Swing it round at twice the angle. The time for one lap…<br>Use a string twice as long, at the same angle. The pull of the string… |
| `collision` | Collision in one dimension | Make the crash perfectly bouncy (e = 1). The kinetic energy lost in the crash…<br>Make them stick together (e = 0). The total momentum after the crash…<br>Make block B ten times as heavy. After the crash, block A… |
| `collision2d` | Glancing collision in two dimensions | Make the hit perfectly bouncy (e = 1). The angle between their paths after the hit…<br>Hit B further off-centre. The total momentum across the table (its y part) after the hit…<br>Make it a more glancing hit. The kinetic energy lost in the hit… |
| `drag` | Falling with air drag | Make the ball four times as heavy. Its terminal speed (the top speed it can reach)…<br>Make the ball four times as heavy. With no air at all, the time it takes to fall…<br>Make the air half as dense. The speed it hits the ground at… |
| `energytrack` | Roller-coaster loop | Use a cart twice as heavy. Its speed at the bottom, on the ground…<br>Let it go from three quarters of the height. Going round the loop, the cart…<br>Make the loop twice as big. At the bottom of the loop, the track's push on the cart… |
| `incline` | Block on a slope with friction | Use a block twice as heavy. The time until it stops for good or leaves the slope…<br>Make the surface grip harder at rest: μs up by 0.2. Once it is at rest on the slope, the block…<br>Make the slope 15° steeper. The push of the slope on the block (the normal force)… |
| `orbit` | Two-body orbit | Start it a little faster. The time for one lap (the period)…<br>Start it twice as far from the centre. The time for one lap (the period)…<br>Make the central body four times as heavy. The time for one lap (the period)… |
| `pendulum` | Simple pendulum | Make the rod twice as long. The time for one swing (the period)…<br>Take it to the Moon, where gravity is 1.62 m/s². The time for one swing (the period)…<br>Let it go from twice the angle. The time for one swing (the period)… |
| `projectile` | Projectile (no air drag) | Aim it 15° higher. The range (how far away it lands)…<br>Launch it twice as fast. The range (how far away it lands)…<br>Launch it 10 m/s faster. The time it spends in the air… |
| `rolling` | Rolling race down a slope | Make every shape twice as heavy. The time the hoop takes to reach the bottom…<br>Make the slope twice as grippy. The time the hoop takes to reach the bottom…<br>Use a slope twice as long, at the same angle. The time between the solid sphere and the hoop reaching the bottom… |
| `seesaw` | Seesaw: moments about a pivot | Move B 0.3 m to the right. Let go from level, the seesaw…<br>Make the beam twice as heavy. Let go from level, the seesaw…<br>Make every mass twice as heavy, the beam too. The time it takes to touch the ground… |
| `spring` | Mass on a spring with damping | Use a block four times as heavy. The time for one swing (the period)…<br>Start it twice as far from the middle. The time for one swing (the period)…<br>Make the damping ten times as strong. Once it starts moving, the block… |
| `wave` | Standing waves on a string | Pull the string four times as hard. The frequency (how many times a second it swings)…<br>Pluck it harder: one and a half times the swing. The frequency (how many times a second it swings)…<br>Go up to the next harmonic. How fast the waves run along the string (the wave speed)… |

The `visualize` tool description lists every param with its unit, default and range. Leave out any param to use its default. Values outside the allowed range are rejected, not clamped. A param name shared by templates (`gravity`) has one range everywhere. Some combinations are also rejected, with the reason, such as an orbit whose perigee is inside the central body.

## Develop

```text
src/server.js          the tools, the tutor prompt and the two UI resources
src/registry.js        finds the templates: each folder in src/templates is one
src/page.js            builds the one-file pages: three.js (scene only), the MCP Apps bundle, the font and every module inlined
src/core/              shared by the server and the page: the template contract and lesson questions (catalog.js),
                       trend and percent for lesson answers (lesson.js), number format, RK4
src/page/              the scene page (page.html, app.js), the cheat sheet (sheet.html, sheet.js), graphs, energy bars, palette
src/page/sketch/       the drawing kit: pencil strokes, hatched solids, labels, camera, the lift from flat to 3D
src/templates/<name>/  physics.js, scene.js and <name>.test.js
scripts/shots.js       screenshots of every template, the lesson parts and a cheat sheet
scripts/browser.js     the headless Chromium that the screenshots and the page tests drive
test/                  the server, the shared core, discovery, the contract and every template's lesson
page-tests/smoke.js    the pages in a browser: every template as a file and inside a stand-in MCP Apps host that
                       sandboxes the frame with only allow-scripts
```

`npm test` runs the Node tests, the template tests included. `npm run test:page` runs the pages themselves in a headless Chromium (about a minute). It checks each template's drawing, views, sliders (with a param off their steps), a prediction from pick to Put it back, Next question, refusals, a frame that starts with no width, and what screen readers hear; a test taken to its end by the time slider, ended by a slider or pressed twice; one render loop and reused shader programs; the tutor box with and without a host that takes messages, a wrong pick in its snapshot, and that model context follows each change once and never a frame; that the student's words and tool arguments show as text, never markup; and the cheat sheet at 600 px, in print and with arguments the server would refuse. It needs the same browser as the screenshots.

### Add a template

Add a folder `src/templates/<name>/`. The server, the tool's list of templates, the page and the shared tests find it there; nothing else names a template.

- `physics.js` exports `spec` (title, topic, params with label, unit, def, min, max and step, and `results` and `live` rows with label and unit), `refuse(params)` (a reason to reject a combination, or null), `summary(params)`, `track(params)` (`{ horizon, at(t) }`), `graphs` and `energy` (a unit and stores). It also exports:
  - `assumptions`: what the model leaves out, as a list of plain sentences.
  - `lesson`: 2 or 3 questions, each `{ id, ask, change(params), about, options, outcome(before, after) }`. `change` returns the params it changes (the page plays each on its slider's step when that is within 1% of the change, else as asked, so an explanation names the factor the run played); `about` is the start of a sentence that ends in "…", which each option finishes; `outcome` returns `{ answer, explain }`, with the answer a key of `options` and the explanation quoting numbers it computes, or null when the change makes no clear difference. A question whose change leaves a slider's range or is refused is left out too. `trend`, `percent` and `factor` in `src/core/lesson.js` help.
- `scene.js` exports `formula` (MathML), `describe(params, summary)` (the text a screen reader gets), `build(kit, params, run)`, `sheet` (for the cheat sheet: `symbols` as `[symbol, meaning, unit]` with `''` for no unit and `x_A` for a subscript, `example(params, summary)` giving the question and then the working lines, and `mistakes`) and, optionally, `notes(params, summary, run)`.
- `<name>.test.js` checks the physics against closed-form answers, and the lesson and the worked example against numbers worked out by hand.

The server loads both files too, so they touch nothing in the browser when loaded. They use named imports from relative paths inside `src/` and plain `export function` or `export const`, which is what the page builder can inline. At start-up `src/core/catalog.js` checks this contract and says what is missing. The fixture in `test/registry.test.js` is the smallest template that passes.

Each graph series and energy store names an `idea`, which picks its colour from `src/page/palette.js`: `kinetic`, `potential`, `heat`, `velocity` and `force` each have one colour on every template; `position`, `momentum` and `total` are drawn in ink.

### Look

The page is drawn like a pencil sketch in a squared notebook. Strokes wobble from a seeded random, so a scene draws the same way every time. Solids are hatched, and energy is shown as a watercolour wash. The Lift view stands the flat diagram up into 3D.

The lettering is Patrick Hand by Patrick Wagesreiter (Copyright (c) 2010-2012, SIL Open Font License 1.1), inlined from `@fontsource/patrick-hand`. The maths is MathML.

### Screenshots

```bash
npm run shots -- /a/folder/outside/the/repo [600,1000]
```

This writes `<template>-<view>-<width>.png` for every template, in both views, and at each width `pendulum-predict-open`, `pendulum-predict-result`, `pendulum-tutor` and a three-template `cheatsheet`. It needs a headless Chromium from Playwright's browser cache, or `CHROME_PATH`. Any console error or network request fails the run.
