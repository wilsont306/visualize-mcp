# The joined lesson page: notes

Branch `claude/rh-next`, worktree `/home/user/work/wt/next`.
Read with `docs/design/system.md`, which now says what the joined page does.

## 1. What is in

| Merge | Part | What it brought |
|---|---|---|
| (start) `e7db52b` | `claude/real-host` | the server's improvements |
| `edbaf87` | `claude/rh-d-base` 0d575a7 | the tokens, three styles, the card, buttons, marks |
| `6f9efad` | `claude/rh-d-frame` d4c4751 | the head, the steps down the side, Contents, Settings, the foot that stays in view |
| `cdeb14e` | `claude/rh-d-answers` 6cf6f06 | answers as ruled rows, How sure beside Check, comments that stay, Ask's list |
| `680fc02` | `claude/rh-d-pages` 64801a9 | the opening page, a lesson on its way, the recap, what became of a message |
| `7a11b6e` | `claude/rh-d-work` 2dca130 | runs, code, tables, drawings, cycles, photos, cards, how-to, 3D, footage |
| `dde317c` | `claude/rh-as-written` 8aa7959 | typed answers read as they are meant |

After them, found on the joined page and put right:

| Commit | What |
|---|---|
| `5ed5fe8` | a picked number looks as a typed one does; four tests say what the joined page does |
| `8c19296` | the outline's test knows the joined recap |
| `c845681` | every step says a result, and what became of a message, in the same way (points in section 4) |
| `ae17527` | the design's text says what the joined page does; Settings say "Whole set" on a practice set's page |
| `cadabc1` | the next question, a second try and a step gone over again open with their words (and picture) in view |
| `60ade39` | the list of steps in two columns is level; "Scroll the code sideways"; a practice set's page without a chat says "No practice set here" |
| `3deaa4b` | a comment of as-written's named a colour, which d-base's test allows nowhere in the page's code |
| `d84f1db` | a test read the page's place while the Home key's scroll was still under way (test only) |
| `7099bd4` | as-written's check of the "joins" drawing is back, on the new drawing code (test only) |

The last commit is `7099bd4`. `src/` is as in `3deaa4b`, which differs from `60ade39` in that comment only.

`claude/rh-d-work` is being repaired on its own branch. Its code is here as it was (2dca130), so the repair merges by
itself where it stays in `doodle.js`, `algoview.js` and their tests. The files this join changed in the same places:
`algoview.js` `check()` (the answer after a second miss is a comment of its own), `lesson.js` `inView`, `showInTurn`,
`bring()`.

`claude/rh-scene-page` (3D pictures in lessons) is not in. It meets this branch in `lesson.js` (a block's builder, the
`BLOCKS` list), `lesson.html` (the figure's rules) and `src/lesson/schema.js`.

## 2. Choices that were not plain

**With d-answers**
- One Ask button, in the head (the frame's). What it opens is d-answers': the list at the end of the card, over its
  buttons; the button says Close meanwhile. No Ask on each card, and no three buttons for How sure.
- Under 360px Ask is an icon alone, open or closed.
- One rule takes the keyboard from Ask to its list and back; one rule covers a held key.
- What comes into view keeps clear of the head and the foot by the frame's rule for everything in a card.

**With d-pages**
- The opening page, the card in a lesson's place and the recap are d-pages'. Head, rail, Contents and Settings are the
  frame's. Start over is in Settings only.
- Ask's stand-in on the waiting card is gone, since Ask is in the head. The head's tools keep their room, unseen and out
  of reach, until there is a lesson, so nothing moves when it comes.
- One line says how large a lesson is (`sizeOf`): on the opening page and in Contents, with the level in both.
- `teach`'s entry says what the page opens on in fewer words. It is 46,995 characters; the limit is 47,000. **The next
  thing added to the schema has to make room first.** `tools/entry.mjs <worktree>` measures it.

**With d-work**
- `inView`: drawings are fitted first (d-work), and a frame the chat has yet to fit is told so (frame).
- A how-to's step in play (`bring`): the count's result first, then the model that goes with the step, then Try it with
  its field, then the step under a model that sticks, else the step with what was pressed.
- Code Claude was asked to check is "Sent" (or "Not checked", where the message did not go) in the lists and the recap,
  which counts it as "not checked here", neither missed nor skipped.
- A photo has d-pages' size and d-work's shape, on the opening page and on a step.
- The hand font is no longer in the page. Its package is a page test's only (devDependencies).

**With as-written**
- The answers' code is as-written's, whole. The page's own rule for which options are code is gone; `looksLikeCode`
  comes from `answers.js`.
- **Options that are only numbers are in the text's type**, not code type. As-written had them in code type and left the
  choice to this join; the redesign says how answers look, and a number the student types is in the text's type too.
  `n - 1`, `[1, 2]` and `len(x)` stay code.
- `doodle.js` and `test/labels.test.js` are d-work's, whole: the drawing code was written anew there. As-written's
  drawing "joins" was tried on it at every tenth width from 260 to 760, with names and with numbers: from 280 up each
  name is clear and by its own box and no line runs through another. `test/drawings.json` holds that drawing.
  `briefs/redesign/joins-on-d-work-c893aab.patch` is not needed.

**On the joined page**
- A question holds its Sources back until it is settled. Code and a run show theirs from the start (d-work's way): they
  say where the rules come from, not what the code prints.
- A hint stays after a right answer, under it; the answer is on its row and in "The answer". Both are system.md's.

## 3. What each part had to give up

- d-base: nothing.
- d-frame: the fold "See the 5 steps" on the opening card it still had (the opening page is d-pages'), and its own way for
  Tab between Ask and the list (d-answers' covers it).
- d-answers: the Ask button it kept on each card until the head had one, and its mark on the old strip of steps.
- d-pages: the stand-in for Ask on the waiting card; the outline taking room from the opening card (it no longer does).
- d-work: the answer of a run's practice inside "Not quite" (section 4).
- as-written: its placing of names in a narrow drawing (d-work's own does it), and code type for bare numbers.

## 4. Found where two parts meet, and put right

- The run's practice gave its answer inside "Not quite"; a question has a comment of its own, "The answer", with Why. Now
  both do.
- A missed question said "It comes back at the end."; a missed guess, exercise and run's practice did not, and they come
  back too. Now every one says it, once; not in the review.
- "More problems like these" did not say what became of its message where it was pressed. "Send to Claude" had no way back
  to the chat in full screen on a phone. Now both do.
- Some buttons said "the tutor", others "Claude". Now all say Claude.
- Settings on a practice set's page said "Whole lesson". Now "Whole set".
- "Next question" stands under the last one's comment, so on a phone the next question's words could stay above the
  screen, with half the screen empty under them. A second try the same. Now the next question opens as a step does, and a
  second try has the words back in view.
- In the chat at 717px, a step picked under "Where did it go wrong?" opened with its 3D model half above the screen. Now
  the model (or drawing) comes with it.
- A step's photo stood 4px under its tip. Now 8.

## 5. Tests changed, and why

No check was dropped or made weaker. Where two parts had changed one test, it checks what both wanted.

**The words or the place of a thing changed on purpose**
- `harness.js`: `checkAs` (How sure is a choice beside Check now), `rowOf`, `went`, `recapOf`, scenes for Contents and
  Settings.
- `host-ask`, `host-d-answers`, `host-fix-ask`: Ask is `#ask-btn` in the head.
- `host-d-base`, `host-d-frame`, `host-d-pages`, `host-d-work`, `host-fix-input`, `host-map`, `host-outline`,
  `host-progress`, `host-side`, `host-walk-page`: "Start", "Test me first", `#full-btn`; Contents and Settings stand in
  the card's place, so a test shuts them before it presses something in a card.
- `host-algorithm`, `host-map`, `host-walk-page`, `python.js`, `host-d-work`: a miss is "Not quite", its answer a comment
  of its own; the last words of a first miss.
- `host-d-answers`, `host-fix-ask`, `host-fix-frame`, `host-fix-input`, `host-skill`, `host-tutor`: "Ask Claude to check
  it" (was "the tutor").
- `host.js`: "More problems like these" says what became of the message under its button.
- `test/as-written.test.js`: bare numbers are not code type (section 2).

**The joined page differs from the part's own**
- `host-d-frame` panel-4, chat-5, keys-5: the opening page has no fold; the longest names are tried there too.
- `host-d-pages`: the opening page is fitted again as the frame's width changes (the outline takes no width from it).
- `host-d-base` LENGTHS: only the lengths no token has (`.sr-only`, the pseudocode's).
- `host-fix-outline`, `host-outline`: a phone's whole lesson has a taller opening card (frame 1000 high in the test); the
  recap is tall enough for the whole outline at 12 steps.
- `host-robust`: an answer sent to Claude is "sent" in the list of steps; a wide code box says "Scroll the code sideways"
  (was "Swipe", which is wrong with a mouse).
- `host-d-pages`: in two columns the first names are level too, not the numbers only.
- `test/labels.test.js`: d-work's, for the new drawing code. Of as-written's five, the one on the "joins" drawing is taken
  over, with the stricter checks, at its six widths; four were about how the old code placed names in shapes.

**Its timing was wrong**
- `host-fix-outline` "steps that were not on the screen are not marked done": it read the page's place 100 ms after the
  Home key. Chromium takes about 150 ms to the top, so on a busy machine it was once 44px short. It waits for the top now;
  the check is the same. It had passed in all 26 earlier runs of the parts.

**New**: `host-fix-frame` (five for the next question, one for the step gone over again), `host-d-work` ("a missed code
step says that it comes back at the end, once"), `host-d-pages` ("on a phone the recap says what became of an
explanation in the room of the line that was there"; the practice page's test looks into Settings too).

By name: `tools/names.py` lists every test name of each part that the joined branch has not. Each was renamed by the part
that owns the thing, or is in the lists above.

By number, nothing is missing:
- page tests: 349 on real-host, + 20 d-base, + 51 d-frame, + 17 d-answers, + 28 d-pages, + 36 d-work, + 8 new here = 509.
- unit tests: 332 on real-host, + 22 as-written, + 10 d-work, - 4 of as-written's (above) = 360.

## 6. Size and speed

The page as a chat loads it, every script in it:

| | raw | gzip | brotli |
|---|---|---|---|
| before, `e7db52b` | 3,334,203 | 763,308 | 593,796 |
| now, `7099bd4` | 3,333,580 | 756,323 | 585,087 |
| | -623 | -6,985 | -8,709 |

- 2,681,313 bytes of it are three.js and the MCP Apps code, the same as before. Our own scripts went from 525,005 to 548,036,
  the style from 118,928 to 94,984.
- Grew, in `src/page/` (bytes): `answers.js` +19,544 (typed answers read as they are meant), `lesson.js` +11,985,
  `doodle.js` +10,205 (names placed clear of lines), `algoview.js` +6,028, `codeview.js` +5,572, `rigview.js` +2,175,
  `footage.js` +1,724, `typed.js` +1,319 (new), `asks.js` +314.
- Shrank: `lesson.html` -23,228 (three styles in place of sixteen), `chrome.js` -5,036 and `font.js` -368 (both gone, with
  the hand font), `palette.js` -1,763, `src/page.js` -427.

Speed, in Chromium at a quarter speed, the longest single block in ms, the middle of three rounds. Other work ran on the
machine, so these are rough:

| | before | now |
|---|---|---|
| a lesson arrives | 68 to 105 | 74 to 161 |
| the step with the run, 717px | 202 to 269 | 254 to 353 |
| the step with the run, 390px | 124 to 258 | 199 to 249 |
| the 3D lesson's longest step, 717px | 600 | 255 |
| the 3D lesson's longest step, 390px | 645 | 611 |

## 7. Checks on the last commit

On `7099bd4`, each through the package's own command. Logs in `/home/user/work/logs/`.

| Check | Result | Log |
|---|---|---|
| `npm test` | 360 of 360 | `next-unit-7099bd4.txt` |
| `npm run -s test:python` (real Python in the browser) | 24 of 24 | `next-python-7099bd4.txt` |
| `npm run -s build:worker && npm run -s test:worker` | 4 of 4 | `next-worker-7099bd4.txt` |
| `node site/tools/check.mjs` | passes: desktop, mobile, narrow and dark | `next-site-7099bd4.txt` |
| `npm run -s test:host`, through `suite.sh` | 508 of 509, one skipped by design, in 24 minutes | `next-7099bd4.txt` |

The run before it, on `3deaa4b` (same `src/`): 507 of 509, one skipped by design, one failed: the test of the Home key
(section 5), put right in `d84f1db`; its file then passed alone, 40 of 40 (`next-3deaa4b.txt`). The skipped one makes
d-work's picture sheets and runs when `SHOTS` names a folder.

What each part's brief calls done, on the joined page:

| Part | Its points | Checked by |
|---|---|---|
| d-base | sizes, weights, radii and lines of the system on every step; contrast in three styles; the main button 25px (17) from the corner; no `!important`, no literal colour | `host-d-base.js`, 20 tests |
| d-frame | head, rail and corner within 1px; nothing over the card, nothing scrolls in a box, with 5, 12 and 20 steps; main button in view in the panel and full screen; the walk's eleven points; marks told apart in greys and forced colours | `host-d-frame.js`, 42 tests |
| d-answers | a missed question ends by 560px; comments stay, "Not quite" once; pick and Enter; every state in a sheet, dark, light and in greys | `host-d-answers.js`, 17 tests; `parts/d-answers-*.png` |
| d-pages | goal, photo, step names and both buttons in view at 717 and 620 by 700; the recap leads with the explaining; each state beside a normal step | `host-d-pages.js`, 29 tests; `parts/d-pages-*.png` |
| d-work | the run fits 620 by 900 with Next move the loudest; 33 characters of code whole at 390; 44px on touch; sheets beside a question step | `host-d-work.js`, 36 tests; `parts/d-work-*.png` |
| as-written | part A: typed answers (51 cases, six lessons' options), the "joins" drawing at six widths | `test/as-written.test.js`, `test/labels.test.js` |
| as-written | part B (its point 3) | not built, see section 9 |

By hand, on the joined page:
- The server takes all 11 lessons real-host took (`tools/takes.mjs`); the page's earlier addresses still answer (`test/server.test.js`).
- Markup in every text field of a lesson makes no element and runs no script.
- No rule, class or token of the style is unused or doubled; no comment names a thing the code has not (`tools/css.mjs`,
  `tools/comments.py`).
- Forced colours (dark at 717, light at 390), right-to-left words, Paper and Bold, Larger text with Wide and Book,
  "Test me first" to the review, the whole lesson on one page, a practice set, printing, a second load.
- A goal of 160 letters: Start is in view at 620 by 700 (panel and chat), at 717 by 700 and at 390, with a wide and a tall
  photo, in the sorting and the skill lesson with its safety notes.

Not checked: real Claude (end of section 9), Safari and Firefox, a real phone, a screen reader's own voice (names and
announcements are checked in tests), Windows' own scrollbars and contrast themes (forced in Chromium only).

## 8. Pictures

One sheet per lesson, place and look, each a walk from the opening page to after the recap: wrong on purpose, a hint, "Not
sure", Ask, Contents, Settings, the review, the recap sent. All opened. No walk got stuck, scrolled sideways or logged an
error of the page (the failed loads in the logs are photos this machine can't fetch, which the page leaves out).

| | chat, 717 | phone, 390 | panel, 620 | full screen, 1280 |
|---|---|---|---|---|
| Quicksort (algorithm) | `quicksort-chat-dark.png` | `quicksort-phone-light.png` | `quicksort-panel-light.png` | `quicksort-full-dark.png` |
| Balisong (skill with 3D) | `balisong-y2k-chat-light.png` | `balisong-y2k-phone-dark.png` | `balisong-y2k-panel-dark.png` | `balisong-y2k-full-light.png` |
| Python | `python-basics-chat-dark.png` | `python-basics-phone-light.png` | `python-basics-panel-dark.png` | `python-basics-full-light.png` |
| Bowline (how-to with photos) | `bowline-chat-light.png` | `bowline-phone-dark.png` | `bowline-panel-light.png` | `bowline-full-dark.png` |

- Four more lessons: `salt-chat-light.png`, `cell-phone-dark.png`, `sort-panel-dark.png`, `area-full-light.png`.
- Full screen in Claude's phone app, with its header and message box drawn in grey: `balisong-y2k-app-light.png`,
  `python-basics-app-dark.png`.
- A practice set: `practice-chat-dark.png`, `practice-phone-light.png`.
- The parts' own sheets, taken again from the joined page `7099bd4` by their tests: `parts/d-answers-*.png` (6),
  `parts/d-pages-*.png` (14), `parts/d-work-*.png` (8).
- The single pictures are in `play/` and `now/`, one folder a walk, with a `log.txt` of where the heading and the main
  button were on the screen at each step.
- Taken on `60ade39` or later, but for quicksort, balisong and bowline in full screen, balisong in the chat and bowline on
  the phone: those on `cadabc1`. What changed after it (more than six steps in two columns, the words over wide code) is in
  none of the three.

Judged: the four places read as one page. One main button a card, one head, no doubled gaps, each step opens at its
heading. What did not hold was put right (section 4), and what is left is in section 9.

## 9. Left, for the next steps

**d-work's repair (merge it as it comes)**
- As it stood in its worktree on 24 December, 17:54 UTC, not committed yet, it changed `doodle.js` only, and it applied
  here without a conflict.
- Drawings with many labels: `fitLabels` and `settle` have no limit.
- `backToRun()`, Start again, New array: Next move can be below the window in the chat; so can it as a run opens in a
  short chat window.
- `host-walk-content.js:134` lost a check of the main button.
- `doodle.js:510`: `cost` is not used.
- The drawing "joins" with a longer name on Luna: its line runs through Kiki at 270 and 380 to 390 wide (360 high), and
  Ben's through Rex up to 300. Where Luna's box is filled or open in the middle, "Luna, owner_id 1" stands right by "ben"
  or "cho" at 360 to 430.

**As-written, part B: not built**
- The server and `docs/lesson-format.md` already promise a lesson's own `keyPoints` in the recap, the reason of a `wrong`
  answer, `code` in a table's heads, and blue and green tones. The page shows none of them yet: the recap makes its own
  key points. Brief: `/home/user/work/briefs/improve/as-written.md`, part B; the note for the
  join: `/home/user/work/briefs/improve/join/as-written-part-a.md`.

**Docs with the page's old words** (left for the step that writes README and HANDOFF)
- `FEATURES.md` 35, 37, 49 to 54, 116 ("swipe"), and two test names that no longer exist ("the recap names the goal", "Try these again
  gives a fresh try"); `README.md` 118, 122; `docs/HANDOFF.md` 98, 99, 109; `docs/handoff-t3-code.md` 134;
  `docs/ideas/README.md` 41; `docs/design/styles/tools/gallery.cjs` 28.
- To add there: a typed answer is right however it was typed.
- `docs/screenshots/as-written-joins-*.png` (six) came with the merge, show the old look, and nothing refers to them.

**Small, seen and left**
- On a phone a how-to step with a photo is taller than the screen, so each step asks one scroll to Next. system.md allows
  it ("with the two buttons where both fit"). If it bothers people: the photo beside or under the buttons.
- On the rail a two-digit number stands 2px from its mark, a one-digit number 6px.
- A how-to's main button says "Next" (the next move), and the line under the card "Next 3 Find what went wrong" (the next
  step). system.md has both. "Next move" on the button, as the run has it, would tell them apart.
- After a second miss in "Name the parts" the right names stand on the rows ("Answer: ...") and again in "The answer".
  system.md asks for both. The line in the comment could go: the rows say it where the student looks.
- A lesson in a right-to-left language: names, goal and titles take their own direction; its paragraphs keep the left edge,
  as before the redesign.
- Printing: steps not opened yet print as a heading without its content, as before the redesign.
- A lesson that is loaded again starts at its opening page (only Settings are kept), as before the redesign.
- `host-fix-ask.js` "content-3" and "content-4" fail now and then on a busy machine: loading Python stops the page for 3
  to 7 seconds here. Old, on the base too; it has no owner.

**Only real Claude can say**

Nothing here was seen in real Claude. Everything was checked in Chromium, with a stand-in for the chat.
- Moving: after each press in the chat (Continue, Next question, Check, Ask, Contents, Settings) the new part comes onto
  the screen, and the chat does not jump. It goes by the page asking the chat to scroll.
- Height: how tall Claude lets the lesson be, and so whether Start and each main button are in view, and which steps say
  "This step needs more room."
- A lesson being written: topic, goal and step names fill in one by one (Claude has to pass on the half-written call),
  and the finished lesson comes without a jump.
- The side panel: Claude's message box stays clear of the last line and the main button; the run fits; the ground behind
  the foot that stays in view is Claude's own.
- The phone app, full screen: the head stays under Claude's header and the foot over the message box; a field that is
  tapped stays in sight with the keyboard up; tapping code does not zoom; the lists of names open well.
- Messages: a question from Ask, "Send to Claude", "Practise more", "Ask Claude to check it" and "Ask Claude to make it
  again" reach the chat; "Copy" and "Back to the chat" work.
- Python loads under Claude's rules for what a page may load; where it can't, one line says so and "Check without
  running" reaches the chat.
- Footage: the camera on a phone, a clip that plays, YouTube links that open at the right second.
- Claude's own font (line breaks, names in drawings), its real light and dark grounds, a Windows contrast theme, and
  scrollbars that take room.

## 10. Tools

In `/home/user/work/next/`: `size.mjs <worktree>`; `rt.sh <worktree> <file> ...` (page test files
one at a time, by the worktree's full path); `tools/plays.sh <worktree> <out> <lesson:place:theme> ...` (walks a lesson
from start to end, wrong on purpose, a picture after each press; places chat, phone, panel, full; also the lessons in
`lessons/` and `improve/make/`); `tools/sheet.py OUT COLUMNS WIDTH picture ...`; `tools/finals.sh` (all sheets of section 8 again);
`tools/parts.sh` (the parts' own sheets again, into `parts/`); `tools/do-setwalk.mjs` (a practice set from start to end,
through `tools/look.mjs`); `lost.sh FROM TO FILE` (a part's added lines that a file has not now); `tools/takes.mjs <worktree>` (does the
server take every lesson); `tools/names.py` (tests lost by name); `tools/css.mjs` (rules, classes and tokens nothing
uses); `tools/entry.mjs <worktree>` (`teach`'s size); `tools/cpu.mjs`, `cpu2.mjs` (long tasks at a quarter speed).
