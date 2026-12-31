# Handoff

For whoever takes this work over. As of 31 December 2026.

**Visualize** (npm `visualize-mcp`, MIT) is an MCP server that gives lessons in an AI chat. [`README.md`](../README.md) says what it does, how to add it and what it keeps. [`FEATURES.md`](../FEATURES.md) goes through the lesson page, feature by feature. This file says what is live, how the parts hang together, how to test and release them, what was never tried and what is open.

## What is live

| What | Live | Where |
|---|---|---|
| npm package | 0.8.0, since 28 December 2026 | `visualize-mcp` |
| Claude Desktop bundle | 0.8.0, since 28 December 2026 | `visualize-mcp.mcpb` on the GitHub release v0.8.0 |
| Hosted server | 0.9.0, since 31 December 2026 | `https://learn-mcp.wilstang306.workers.dev/mcp`: the Worker `learn-mcp`, with its research in the KV namespace that `wrangler.toml` names. It has no accounts yet and gives no links to lessons: its three secrets are still to come ([`accounts.md`](accounts.md)) |
| Website | the home page with five subjects and their five example lessons, as it is since 28 December 2026. Its files are `site/` in `main` | `https://learn-mcp.pages.dev` (Pages project `learn-mcp`, the address to share) and `https://visualize-mcp.wilstang306.workers.dev` (Worker `visualize-mcp`), two copies of the same files |

`main` holds 0.9.0. Its website has one fix that is not live yet, the name in the VS Code button. What is new for a student is in [`releases/0.9.0.md`](releases/0.9.0.md), [`releases/0.8.0.md`](releases/0.8.0.md), [`releases/0.7.0.md`](releases/0.7.0.md) and [`releases/0.6.0.md`](releases/0.6.0.md). On npm 0.7.0 comes right after 0.5.0, as 0.6.0 was never published there.

## How the parts hang together

A lesson comes about like this:

1. The student asks. The server's instructions (`INSTRUCTIONS` in `src/learn.js`) tell the model to use the tools, and to tutor rather than lecture.
2. `research_plan` says what to look up. The model searches with its own web search and reads the student's own material in the chat. The server never searches the web for facts, and never gets the student's file.
3. `save_research` checks the brief (`src/research/brief.js`) and keeps it for 30 days under a random id.
4. `find_photos` shows the model photos from Wikimedia Commons (`src/media/commons.js`).
5. `teach` checks the lesson against the brief (`src/lesson/check.js`) and looks up its photos. It refuses a lesson that breaks a rule and lists every problem. Otherwise it answers with the lesson as data, and tells the model what to write better: hard sentences (`plain.js`), a lesson that takes too long (`time.js`), questions with no reason (`lessonNotes`), a second case that lets the old mistake pass (`again.js`).
6. The chat opens the lesson page, an MCP Apps resource, and hands it that data. The page is one HTML file that `src/page.js` puts together from `src/page/lesson.html`, `src/page/lesson.js` with every module it imports, three.js and the MCP Apps bundle. Those modules are in `src/page/`, `src/engines/`, `src/lesson/` and `src/scene/`, and one is `src/research/brief.js`: a change to the code of any of them changes the page and its address. The page runs the sorting, the 3D, the Python and the comparison of two clips by itself.
7. For a chat that shows no lesson there is a page for the browser. On the student's own computer the reply names a file. A hosted server with accounts keeps what the page needs of the lesson, under a random id of its own, and the reply names the link `<origin>/l/<id>`. What the model is told of it is `handOver` in `src/learn.js`.
8. What the student asks goes from the page to the chat as a message. Where they are and how they did goes into the model's context. `practice` sets more problems from the same brief, on the same page under an address of its own. `exam` sets a short mock exam from it: no help until it is handed in, then topic by topic what to go over.

A test's cards and results are in `src/page/examview.js`, for one from Claude and for the short one at a lesson's end. `kept.js` is what the browser keeps of a test, in `localStorage` under `learn-tests`: raise its `FORM` when an entry's shape changes. `foot.js` says which buttons the last card has.

**Come back tomorrow**, on that card, is in `comeback.js` (the hour, the words, the link and the file) and `backview.js` (the list, and what became of each way). The words name the research by its id. In a new chat `research_plan` takes it as `research` and gives back what was found, for `practice`.

**The 3D models** come in two kinds.

- A lesson can have a model of its own. Claude writes it with the lesson, out of twenty shapes such as a hand, a gear, a coil and an atom. `src/lesson/rig.js` has its rules, and `src/engines/rig.js` works out where each part stands. `src/page/rigview.js` shows it, `src/page/rig/` has the parts, the light and the squared paper, and `src/page/rignames.js` finds a place for the names.
- A ready-made picture has its words, its question and its textbook page in `src/pictures/<id>.json`. Each of the twenty-two also has a finer model for its 3D side, which `src/page/solid/` shows. It is built in `models/<id>.js` with three.js. `node models/bake.js <id>` writes it to `src/pictures/models/<id>.json`, and then its id goes into `MODELS` in `src/page/solid/unpack.js`. The folder `models/` itself is not published. [`models/README.md`](../models/README.md) says how to make one.

The page asks the server for the finer model when a lesson needs it, and a lesson written as a file carries it. Where it doesn't come, or can't be drawn, the page works plain 3D out of the textbook page (`src/scene/`, `src/page/scene.js`).

The same tools run in three places:

| Entry | For | Research is kept in | Lessons are kept in |
|---|---|---|---|
| `src/server.js` | the student's own computer, over stdio | their data folder (`src/store.js`) | a private temporary folder, as pages |
| `src/http.js` | any host that runs Node | memory, and `LEARN_DATA_DIR` | nothing |
| `worker/index.js` | Cloudflare | Workers KV (`src/kv-store.js`) | their student's account, where the server has accounts |

The last two share the routes in `src/web.js`. A Worker can't read files, so `scripts/build-worker.js` builds the page before each deploy, takes the ready-made pictures in and puts their finer models beside the code, in `worker/assets` (`src/pictures.js` reads them everywhere else). On the student's own computer `teach` also writes the lesson as an HTML file, for a chat that can't show the page.

**Accounts** are on Cloudflare only, in `worker/`. A lesson belongs to one student, and its address alone opens nothing. [`accounts.md`](accounts.md) has the owner's steps at Neon, Google and Cloudflare, and what to do about each line of the log.

| File | What it does |
|---|---|
| `worker/app.js` | puts the parts together. There are accounts only while `DATABASE_URL`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are all set. Otherwise lessons come in the chat as in 0.8.0: no links, nothing kept of a lesson, and the addresses below answer 404. `/privacy` names the settings that are missing then. The words Claude gets with a lesson are newer than those of 0.8.0 there too. A running Worker takes a changed setting |
| `worker/accounts.js` | the addresses: `/l/<id>`, `/lessons`, `/signin/google` and its `/back`, `/signout`, `/account/delete`, `/privacy` |
| `worker/pending.js` | a new lesson, which waits in Workers KV for one day |
| `worker/database.js` | what is asked of Neon, over HTTP. `db/001.sql` has the tables and the server's own role |
| `worker/google.js` | Google's sign-in, by hand: the scope `openid` alone, with PKCE, a state and a nonce |
| `worker/link.js` | the lesson on a page of its own |
| `worker/pages.js` | the other pages, as plain HTML with no script. Their look is the lesson page's, from the values in [`design/system.md`](design/system.md), and `test/accounts.test.js` holds the two to the same ones |
| `worker/trouble.js` | what the log may say of an error |

These hold for them:

- **A call from Claude never touches the database.** `teach`, `practice` and `exam` put the lesson into KV and nothing else. A database that sleeps can't slow a lesson or stop it. When KV takes no lesson, `teach` tries no second time. The lesson comes in the chat without a link, and the log says why.
- **The database says whose a lesson is, never KV.** KV takes up to a minute to agree with itself, so two accounts may find the same lesson there. The first to write its id into `taken` has it. That row stays for at least two days from then, also when the lesson is deleted. The copy in KV is over after one, so it goes to nobody else. It is cleared when someone signs in, as are sessions that are over, and `/privacy` says so.
- **Nobody who never signed in wakes the database.** A session's cookie is a random number and a seal on it, an HMAC with `GOOGLE_CLIENT_SECRET`. Without a cookie, or with one whose seal is wrong, there is no look into the database or into KV. This matters because the free plan has 100 CU-hours a month: one look every five minutes would use them up in about 17 days. Someone who has signed in can still do that, and can use up the 5 GB of traffic by opening lessons without end. Nothing limits that yet. HEAD takes no lesson and leaves its text in the database.
- **A lesson is taken in one request and shown in the next.** The first opening writes it into the account and answers 303 to the same address. Each half then stays nearer to the 10 ms of processor time that Cloudflare's free plan gives a request. The 303 has `cross-origin-opener-policy: same-origin`, so a page that opened the window loses it and can't put lesson after lesson into the account. Don't put that header on the lesson's own page. The HTML standard makes an error of a page that has both that header and a sandbox. Chromium shows it all the same, and no other browser was tried.
- **Lessons of one account are taken one after the other**, by an advisory lock, so that 200 is the most also when many are opened at once. The tests' database has one connection and can't show it. It was tried on Postgres 16.
- **A lesson's page can't reach the account.** Lesson text and the code in it come from anyone's model. The page's policy begins with `sandbox` and leaves out `allow-same-origin`, so its code has no cookie, may read no answer of the server, and what it sends comes without the session. It can open one of our pages in a new tab, as any link can, and can't look into that tab. `page-tests/host-link.js` tries it, also with nothing left of the policy but the sandbox. Never add `allow-same-origin` or `allow-forms` there, and never send `access-control-allow-origin` from an address of `worker/accounts.js`.
- **Every change is a POST whose `Origin` is this server.** Before a lesson or an account is deleted, a GET at the same address asks.
- **The way from a lesson to My lessons** is a plain link. `worker/link.js` gives its address to the page as `home`, beside the lesson. A page without it, in a chat or from a file, has no such link. It opens in a new tab, as the page can keep nothing there: what the student answered is gone when the page closes or loads again.
- **`/privacy` has to stay true.** It says what each table holds. `test/accounts.test.js` fails when a table gets a new column, so that its text is looked at.
- **The log gets fixed words only.** Neon's driver writes the whole address of the database into some of its errors, with the password. So nothing that Neon's driver or Google says is logged. `worker/trouble.js` has the words that are. `wrangler.toml` turns no request logs on, as such logs would hold the links.
- **The lesson stands in the page as data**, in one script, with every `<` written as `\u003c` (`src/bake.js`). The policy lets that script run by a number made for each answer, and the page's own scripts and styles by their hashes, which `scripts/build-worker.js` works out. What the page may load stands there too. A step that needs another address needs it there, and `page-tests/host-link.js` fails when the policy turns something down.
- A kept lesson follows the page's code. One made by an older version opens in the newer page.

A lesson weighs 6 to 39 KB, and 4 to 17 KB as Postgres stores it. Its photos are links to Wikimedia Commons, and its ready-made 3D models are the server's own files, so neither is in it. An account holds 200 lessons of at most 1 MB each. With lessons of 17 KB the free 1 GB at Neon holds about 50,000 of them.

Four rules hold this together:

- **The server is strict, the page is not.** `checkLesson` refuses what breaks a rule. `readLesson` leaves out what the page can't show and shows the rest, so an older page opens a newer lesson. A new field has to be optional.
- **The page's address changes with the page.** It is `ui://learn/lesson-<hash>.html`, since a chat may keep a page under its address. Earlier addresses answer with the current page. Never write an address into the code.
- **A limit stands in one place.** `LIMITS` in `src/lesson/check.js` and `BRIEF_LIMITS` in `src/research/brief.js` give the numbers to the checks, the input schemas and the tools' texts. `docs/lesson-format.md` is the full format.
- **The page asks for little.** `ACCESS` in `src/learn.js` lists the addresses it may load from, and the camera. The practice page may load only Claude's font.

## The lesson page's design

The page is built to [`design/system.md`](design/system.md): every size, colour, part and state is there. In short:

- A lesson is a document one works through: numbered steps, one task a step, one main button at its end.
- It wears Claude's look. The only colour of our own is the green main button.
- A 3px rule in the margin says "this one": the step you are on, the answer you chose, the result. A result always has its sign (✓, ✗ or ?) and its word, never the colour alone.
- Nothing moves unless the student moved it. The names of the steps come out over the card, from numbers that stay where they are.
- Few values, all of them tokens (`--ds-*`), and two widths where the layout changes, 600 and 1050px. The three styles, Claude, Paper and Bold, change tokens and nothing else.

A new value goes into that file first. `page-tests/host-d-base.js` checks the stylesheet against these rules.

## Run and test

Use Node 22, as all of this was run on: 20.6, which is enough for the server, is too old for some of it.

```bash
npm install
npm test                    # the rules, the engines, the tools, the servers over stdio and HTTP
npm run test:host           # the lesson page in a stand-in chat
npm run test:python         # the code steps with real Python, fetched once from npm
npm run test:worker         # the Worker in Cloudflare's runtime, without accounts and with them
node site/tools/check.mjs   # the website, as its visitors use it
node site/tools/hero.mjs    # the 3D pictures of its first screen; hero.mjs sn2 checks only that one
```

The page tests and the last two need Playwright and its Chromium. The page tests find Playwright in the project or in the global npm folder, the last two only in the global one.

On 4 processors that also did other work, `npm test` took ten minutes, `check.mjs` 4 and `hero.mjs` 18. All of `test:host` is 43 files. While it was 39 it took an hour and a half, two at a time, and the longest, `host-d-work.js`, 20 minutes. So run the file you need: `node --test page-tests/host-map.js`. `FEATURES.md` names the test for each feature.

`page-tests/harness.js` is the stand-in chat. It is built on `AppBridge`, the official one, holds the page to the addresses it asks for, and sizes the frame as Claude does: as tall as the page asks, up to a cap. A test that measures positions first waits for `steady(frame)`: until then the frame may not yet fit the page.

To see a lesson yourself, run `node src/server.js` in Claude Desktop, or open the file that `teach` names in its reply.

## Release

Publishing can't be undone. The package has one maintainer on npm, and the Cloudflare account and the GitHub releases have one owner: each of these steps is theirs, or done with their consent.

1. **The version.** It stands in five places: `package.json`, `package-lock.json` (twice), `version` in `src/learn.js`, `VERSION` in `src/page/lesson.js`. `npm test` compares them. Write `docs/releases/<version>.md`. Run every test above, then merge into `main`.
2. **npm.** On `main`: `npm pack --dry-run` lists what goes out. Then `npm publish`, and `npm view visualize-mcp version` to see it there.
3. **The bundle and the GitHub release.** The README and the website link to `visualize-mcp.mcpb` on the latest release, so the file keeps that name.

   ```bash
   npm run bundle
   gh release create v0.8.0 visualize-mcp.mcpb --target main --title "0.8.0" --notes-file docs/releases/0.8.0.md
   ```

4. **The hosted server.** `npx wrangler login` once, then `npm run deploy:worker`. `/health` answers `ok`. Ask for a lesson in Claude, and look at the processor time with `npx wrangler tail --format json` (`cpuTime`): the free plan gives a request 10 ms, and a lesson can take more.
5. **The website.** `npm run deploy:site` packs `site/` into one script, checks that script and the page on it, uploads it to the Worker and to Pages, and compares both addresses with the files. It stops at the first thing that fails. `node site/tools/deploy.mjs --dry-run` does all but the uploads. `node site/tools/live.mjs` says at any time whether what is live is what lies here.

Then change the table at the top of this file.

The tests of the accounts need neither Neon nor Google. `page-tests/stand-ins.js` stands in for both, and for KV. Its database is PGlite, a Postgres inside Node, with the tables of `db/001.sql` and the server's own role. PGlite has one connection, so what two students do at the same moment was tried by hand on Postgres 16.

If 0.8.0 goes wrong on the hosted server, mend it rather than go back. In a lesson made by then, 0.7.0 leaves out each 3D model that Claude built with the new parts, and says that it couldn’t be shown. The rest of the lesson still works.

### The website's files

`site/` has no build step, but some of its files are made from others. After a change to a picture (`site/hero/scenes/`, `site/hero/plans/`) or its textbook page (`site/hero/book/<name>.js`), run `node site/tools/book.mjs <name>`: it prints that page again, as two drawings and the letters in `index.html`. Then `share.mjs` if it was the cell (the picture that goes with a shared link), and `vendor.mjs` (three.js with only the names in use). `margins.mjs` draws what stands at the sides of the first screen (`site/hero/margins/`), three files for each subject; run it after a change to it, or to `hero/letters.js`. Run again without a change, they change nothing.

Under the first screen, `site/sides/` holds three bands: a page of a book or a test, and beside it the same thing to move. `sides.js` starts the others: `way.js` (the protein one pulls out of a cell), `wire.js` (the test about a wire between two poles, and the wire that comes back further down with the answer one gave) and `slices.js` (the area under a curve, and the pieces of its formula). After a change to what one of them draws, run `node site/tools/sides.mjs`: it puts each drawing into `index.html` as it stands before anyone touches it, so that it is there at once and without scripts. The words came from the lessons of 0.5.0 and stay as they are when a lesson is written anew, but for two passages quoted letter by letter from OpenStax, Biology 2e (4.4) and Calculus Volume 1 (5.2). These stay under CC BY-NC-SA 4.0, not the MIT licence of the rest: no commercial use, so they have to go if Visualize is ever sold.

`node site/tools/lessons.mjs <folder>` takes in new lessons and runs `vendor.mjs` itself. The folder holds `cell/lesson.html`, `sort/lesson.html`, `sn2/lesson.html`, `area/lesson.html` and `motor/lesson.html`: the files that `teach` writes on one's own computer, all five made with one version. It writes `site/lessons/`: what the lessons share once, the words of each beside it, their photos with `photos.txt`, a picture of each opening, and the facts the home page says about them. It counts the sources of each lesson from 1, since the ones a lesson does not use leave gaps. A second folder can hold photos from Wikimedia Commons that are here already, by their names there; one that is on the site is not fetched again. A lesson made while Commons did not answer comes without a photo's author, licence and size: for a photo the site has already they stay as they were, for another the tool stops and names the page to read them on. A photo that no lesson uses any more is removed, but for Newton's, which the home page shows too. The tool looks for a few words and parts of the lesson page, so a change to the page can stop it; it then says what it did not find.

There is nobody to ask on the website, so its lessons are "on show": `lessons.mjs` sets `data-ask="off"` on their `<html>`, and the page leaves out Ask, every button that opens Claude and every word of it (`MAY_ASK` in `src/page/lesson.js`; the code, 3D and clip steps get it as `mayAsk`). A new part of the page that needs a chat has to go by it too. `page-tests/host-small.js` walks three lessons on show and reads every card, and `check.mjs` reads the five on the site.

On the home page a lesson runs in a frame that is always as tall as the lesson, so there is one scroll bar. `around.js` tells the page so (`data-frame="tall"`), and it is laid out as inline in a chat: nothing sticks by itself, nothing goes by the frame's height. `show.js` gives the frame its height and brings what comes up clear of the site's bar: a step down to its button, a question, what is said to an answer, "How sure?", the next part of a picture. A card that ends below the window has its foot moved up to the window's end (`holdFoot` in `src/page/lesson.js`), so the button is always there; `show.js` passes each scroll of the page on to the lesson for that. As a run starts to play its bars go to the top of the window, so that the question that opens under it has room. What a lesson does by itself (a run that ends, Python that comes or does not) moves nothing, and nothing at all does once the reader has gone on down the page.

The box is as high as a lesson's opening, 673 px, and never lower; `around.css` stretches a shorter card to fill it. That height stands in `style.css` (`.lesson`), `show.js` (`TALL`), `around.css` (`min-height`) and `lessons.mjs` (`STILLS`), so change them together and take the pictures again. On the picture, "Test me first" is a link of its own, `.tests` in `style.css`: `lessons.mjs` stops if the button in the picture is not where the link lies. The addresses of a lesson's page end in `#go` for its first step and `#test` for its first question (`around.js`). On a phone, and on a page of its own, the lesson has the whole window and its foot sticks; `around.css` puts the site's bar over it, dark over a dark lesson, and in a window under 700 px high the steps after the first open with that bar scrolled away. The lessons start light, in Claude's look: it is a plain white sheet, where Paper would lay a second squared ground of another width and colour on the squares of the home page. Settings has the others.

The five on the website were written anew for 0.6.0: four or five steps each, and by the page's own count about 8 minutes for the cell and the area, about 10 for the others. On show the recap does not ask for an explanation, so that time is not counted (`explained` in `src/lesson/time.js`); in a chat all five say 10, and there the motor and the sorting lesson are a few seconds short of 12. The cell and the area are 10 to 16 seconds short of 10 on the site.

`check.mjs` holds no words of a certain lesson: it reads from the lesson which step asks, runs a program or tells a picture part by part. What the home page itself says of the wire stands in the check (`WIRE`). It was taken from the motor lesson of 0.5.0. The motor lesson asks the second of its two questions too, with one option more, and the check compares the answers wherever a lesson offers all the options of the home page; where it asks neither, the check says that nothing was compared.

## Never tried

- **Claude itself, with this version**: on the web, in Claude Desktop, on a phone. So nobody has seen yet whether a lesson opens beside the chat, whether Claude sees the photos that `find_photos` hands it, how Python and the camera do there, or how long Claude keeps an older list of tools or an older page.
- **Come back tomorrow in the real apps**: that Google Calendar opens filled in, that Claude hands over the calendar file, and what Claude makes of the message that asks for a reminder.
- **Safari and Firefox.** Every test runs in Chromium.
- **A real phone.** Phones were a narrow window with touch.
- **A real graphics card.** The 3D was drawn by software.
- **A screen reader.** The tests read the names and the order of the parts, not what is said aloud.
- **Python, the hand and body tracker and photos from their real addresses** in the page. Python was the real one, from a local copy. The tracker was a stand-in that makes up a hand in each frame, so no test compares two clips with the real one. The photos were stand-ins too.
- **Accounts on Cloudflare itself, with Neon and Google.** They were tried in Cloudflare's runtime on a computer, against stand-ins. Google's papers name `openid` together with `profile` or `email`, and we ask for `openid` alone.
- **The processor time of the accounts on Cloudflare itself.** On a computer, with the 4 ms that any request took there: a lesson at its link 8 to 9 ms and one with a 3D model 12 ms, to take a new one 8 to 9 ms, `teach` 11 to 18 ms, a whole sign-in 10 ms in two requests, `/lessons` 5 to 7 ms, any other page 4 to 7 ms. `cpuTime` in `npx wrangler tail --format json` will tell the real numbers.
- **A call that takes more than 100 ms of processor time on Cloudflare.** On the hosted server calls take 10 to 30 ms as a rule. The most that Cloudflare counted for any hour of 26 and 27 December 2026 was 99 ms, and it ended no call for taking too long.
- **The Docker image** of this version was not built, and the bundle was not opened in Claude Desktop.

## Open

**The branches**

- 0.6.0, 0.7.0 and 0.8.0 each came into `main` as one commit, because the history of the branches they were built on holds about 170 MB of test pictures. The branches that hold them can be deleted once nothing on them is needed.

**The page**

- A lesson takes a ready-made 3D picture by its name, one of twenty-two in `src/pictures`. Their words are English, and a lesson in another language has none. The model can't send a picture of its own: `src/scene/author.js` and `open.js` wait for that.
- Where a page can't show the finer 3D models, the plain 3D of the heart and the lungs takes long to draw, so on a slow device their steps can jump. On a phone up to about 370px wide a line in the ear or the lungs can touch another part's dot, on the textbook page and in the plain 3D.
- In a chat that caps the lesson at 600px, a run's **Next move** is below the edge when the step opens. **Expand** stands at the top.
- In the balisong example, the times in the professional's clips are guesses and the 3D move is an illustration. The four examples have no photos.
- Nothing about a student's progress is kept from one lesson to the next. Only a test keeps its answers when the page loads again. What a student missed goes along only in the words of a reminder they set themselves.

**The accounts**

- They are off until the owner has done the steps in [`accounts.md`](accounts.md). Nobody has walked those yet, so a button may have another name.
- There is no limit on how often someone with an account may ask. One person can keep the database awake, or use up its traffic for the month. Someone who never signed in can't reach it. The cookie of a deleted account still can, as the seal holds no date, but it opens nothing. An account may hold 200 lessons of 1 MB.
- When the database is down, signing out takes the cookie from the browser, but the session's row stays until its 90 days are over. Someone with a copy of the cookie could still use it.
- Google shows the server's address in place of the name Visualize until it has checked the app. The owner's steps leave that check out.
- Google has rules for how a button that says "Sign in with Google" looks, with its G on it. Ours is the page's green one. Google may ask for the other if it ever checks the app.
- At a link the page can't use the browser's storage. So the settings, and the answers of a test, are gone when the page loads again.

**Around it**

- The server is not in the MCP Registry: `package.json` has no `mcpName`, and there is no `server.json`.
- GitHub holds more than a hundred `claude/...` branches, most of them merged into `claude/release-next`. `git branch -r --no-merged origin/claude/release-next` lists the rest. They hold working notes, unfinished tries and what comes after 0.8.0. As 0.8.0 is out, the merged ones can be deleted.
- The icon in `assets/`, which the desktop bundle and the README show, is still the E of the first version. The website's is an open book.
- It is for the owner to decide how the project pays for itself. [`business/plan.md`](business/plan.md) has the choices, [`ideas/README.md`](ideas/README.md) what could be built next.

## Good to know

- **Python.** The page starts it in a module worker, else in a classic one. Where neither starts, the student's guess is checked in the chat. In a frame with an origin of its own, as in a sandbox, only the classic one starts. Playwright sees a worker's requests but can't answer them reliably, so `page-tests/python.js` serves Python from a local server and sets `globalThis.__PYTHON_BASE__`, which only tests use.
- **Scrolling.** The chat may still be growing the frame when the page scrolls, which undoes the scroll. `inView` in `src/page/lesson.js` scrolls again after that: use it for whatever comes into view after the content grew.
- **A refusal costs a whole lesson sent again.** Prefer a remark in `teach`'s reply to a new reason to refuse.
- **What Claude Code reads.** Where a reply has data beside its text, Claude Code 2.1 gives the model the data and not the text. So what has to reach Claude about the lesson's link stands in both, and first in the data (`toClaude`). The other remarks of `teach`, and the next step that `save_research` names, stand in the text only.
- **Wikimedia Commons** limits requests by address and answers 429 when there are too many. A call waits that out once, if it fits into its 45 seconds. Otherwise a photo named by its file is shown with a link to its credit, and one that was searched for is left out.
- **Windows.** PowerShell 5 has no `&&`, and needs quotes round `--`. `npm root -g` finds no Playwright for the page tests there, so set `NODE_PATH` to the folder that holds it, or install it in the project.

## How the work is done

- On a `claude/...` branch, with a pull request into `main`. Commit messages say in plain words what changed.
- For a bug, first a test that fails. Never weaken a test to make it pass, and don't mend timing with `setTimeout`.
- A feature of the page gets its test, its picture and its place in `FEATURES.md`; `test/features.test.js` checks that they are there.
- Nothing private goes into code, commits or requests to other services.

## Why the page teaches as it does

- Being asked, with time in between, helps most ([Dunlosky et al. 2013](https://pubmed.ncbi.nlm.nih.gov/26173288/)): a guess before each explanation, and what was missed comes back at the end.
- A tutor that hands out answers can make people learn less, and one that gives hints largely avoids that ([Bastani et al. 2025](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education/)): a hint first, and the answer after a try.
- A mistake one was sure of is the likeliest to be put right, and after a week also the likeliest to come back ([Butler et al. 2011](https://pubmed.ncbi.nlm.nih.gov/21989771/)): so each check asks how sure one is, and asks again what was missed.
- For code: predict, run, change, then make ([PRIMM, Sentance et al. 2019](https://doi.org/10.1080/08993408.2019.1608781)).

[`design/competitors.md`](design/competitors.md) has what other learning products do.
