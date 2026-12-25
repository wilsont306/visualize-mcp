# 3D pictures in lessons: rules for everybody

The owner wants 3D in the lessons. A lesson can hold a picture: a flat page as in a textbook, a question; **"Check in 3D"** turns the page into the same thing standing in 3D, a small switch "Textbook | 3D" goes back and forth, and a press on a part goes near. The website's first screen shows the same idea with a slider; that slider stays the website's alone.

## Read, in this order
1. `design.md`: the design (where a brief differs from it, the brief counts). `1c-button.md` wins over every sentence about a line, a grip or a slider.
2. `look/play.html` (one file, six pictures to play), `look/six-pictures.jpg`, and `look/home-page-cell.jpg`, `look/home-page-near.jpg`: the drawing on the website, made by hand, which a lesson's picture should come near to.
3. In the worktree: `docs/design/system.md` (the contract for the page), `docs/HANDOFF.md`, `FEATURES.md`, `docs/lesson-format.md`.
4. Your brief: `1-picture.md` with `1b-zoom.md` and `1c-button.md` for the page; `4-stock.md` for the ready-made pictures. `eli5.md` holds for every text of a picture that teaches (caption, about, then, say, because): as for a bright five-year-old, true, short. The question and its answers stay at the level of a course.
Everything is in /home/user/work. What a note names and is not there stayed on another machine: go on without it.

## The kit: /home/user/work/kit
Its `src` is a copy of `src` in claude/rh-scene-page (daeb9f7) with `src/scene/howto.js` and `thumb.js`, the author's side. Seen working on this copy on 25 December, on the third machine, with the pictures they made looked at: `see` (it was broken before and is mended), `sheet`, `near`, `mid`, `crop`, `thumbs`, `draw_scene`, `check`. Run to a good end: `same`, `eyes`, `dots`, `spots`, `spaces`, `walls`, `open`, `rows`, `large`, `howto`, `model`, `mended`, `slices`, `advice`, `messages`, `fuzz` (60 cases), `cold`, `stretch`. `grid` ends well too, but takes some minutes: in the background only. Times and counts in the other notes come from an older kit: measure again before you lean on one.

**Looking things up:** this machine's network refuses most websites (curl gets a 403). Use the WebSearch tool, and an agent of type `web-fetch` for a page; both come by ToolSearch if you don't see them. A page that you could not read is not a source: name only what you did read.

| | |
|---|---|
| `node tools/draw_scene.mjs [picture.json]` | without a file: how to write a picture. With one: what is wrong with it or how it was understood, and a small picture beside it |
| `node tools/see.mjs <picture.json> <out.png> [width] [stage\|last] [0: all 3D .. 1: all page] [light\|dark] [guess]` | a picture as the lesson shows it, without a browser, in a second or two |
| `node tools/sheet.mjs <out.png> <columns> <width> <stage\|last> <0..1\|guess> <light\|dark> <files>` | several on one sheet |
| `node tools/check.mjs <files>` | what the check says of each, and how long it takes |
| `node tools/same.mjs <worktree>/src/scene` | whether the code in the repo still draws, places and judges as the kit does |
| `grid`, `fuzz`, `messages`, `advice`, `mended`, `large`, `walls`, `rows`, `spaces`, `eyes`, `dots`, `model`, `open`, `howto` | the kit's own proofs; run those that a change can touch |

## What the parts promise each other

**The block.** `{ "type": "scene", "id", "title", "sources"?, "summary"?, "ask"?, "picture": { "v": 1, "id", "caption", "simplified"?, "guess", "parts", "stages"? } }`. The page always gets it whole. The model never writes `picture`: it gives a name, and the server puts the picture in.

**The functions other files may use:**

| From | |
|---|---|
| `src/scene/model.js` | `model(picture)` → `{ scene, count, at(stage, t) }`. `at` gives the parts at a moment; t from 0 to 1 is on the way to that stage |
| `src/scene/names.js` | `frame(m, width, measure, text)` gives the size at once; `placing(m, frame)` the names, in pieces; `layout` both; `letters(m)` a Map from id to letter |
| `src/scene/draw.js` | `drawing(parts, view, { look, lit, quick })` in 3D and `printing(parts, view, { look, lit })` the page: they pause, `whole(…)` runs one to its end |
| `src/scene/look.js` | `TONES`, `LOOKS`, `INK`, `NOW`, `WIDTHS`, `LAMP`, `CORNERS` |
| `src/scene/check.js` | `checkScene(picture, { wordsOnly })` → `{ problems, notes, m }`; with `wordsOnly` nothing is laid out and there is no `m`. `checking(…)` is the same in pieces. `understood(m)`, `LIMITS`. **The only place that says what is wrong with a picture**: server, page and tests all use it |
| `src/scene/thumb.js` | `thumb(m)`, `png(dots)` |
| `src/scene/howto.js` | `HOWTO`, `EXAMPLE` |
| `src/page/scene.js` | `scenePicture(picture, options)` → `{ node, model, size(width), draw(), enter(), show(stage), stage, key() }` |

**Code in `src/scene/` knows no page and no server**: no `document`, no `fs`, no `process`. It runs in the browser, in Node and in a Cloudflare Worker.

**Only `src/scene/look.js` holds a colour or a line width of a picture.** The page sets them as custom properties on the picture.


## Rules for the work
- **Own worktree and branch**, as your task names them: `cd /home/user/visualize-mcp && git fetch -q origin <branch> && git worktree add -B <branch> /home/user/wt/<key> origin/<start> && ln -s /home/user/visualize-mcp/node_modules /home/user/wt/<key>/node_modules`. If it is there, go on in it. No npm install. Don't touch another worktree.
- **Who owns what:** track "page" owns `src/page/`, `page-tests/`, `docs/design/system.md`; track "drawing" owns `src/scene/` and `test/scene.test.js`; the authors own only their picture file. A fault in another's part is told, not mended.
- On another machine the lesson page itself is being changed at the same time (the list of steps, a wider card, words, questions; it is joined into claude/rh-next). Keep your changes in the page close together, move and reformat nothing.
- Tokens only in the page's own rules. No `!important`, no timer that papers over a fault, no comment that excuses one, nothing dead left behind. Only `src/scene/look.js` holds a colour or a line width of a picture.
- Text in a picture is untrusted: it goes into the page as text, never as HTML, through the same cleaning as the other texts.
- `teach`'s entry may have 47,000 letters and has 46,996 (`node /home/user/work/entry.mjs <worktree>`): it ends no longer than it began.
- Tests for what is new, each seen to fail without it. No old test gets weaker.
- Four processors, no graphics card, shared by all tracks: page test files one at a time; the full page suite once, on the last commit, through `bash /home/user/work/suite.sh npm run -s test:host > /home/user/work/logs/<name>-<commit>.txt 2>&1` in the background; browser pictures through `bash /home/user/work/slot.sh <command>`, each under a minute. Look with `see.mjs` first: it needs no browser. Quick suites: `npm test`, `npm run -s test:python`, `npm run -s build:worker && npm run -s test:worker`, `node site/tools/check.mjs`.
- Commit with `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`, ending with the two trailer lines the last commits have; push each finished piece at once: the machine can go away. No pull request, no merge into `main`, `claude/real-host` or `claude/rh-next`, no deploy, no npm, no version bump. The repo is public: no personal details of the owner and none of their messages in files, commits or requests outside.
- Say plainly what you did not check, and what only a real chat can show.
