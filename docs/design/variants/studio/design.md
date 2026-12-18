# Lesson page option: Developer studio

Files here: `mockup.html` (static, self-contained, 207 KB with four inlined font faces; toggle 640/1000 and light/dark, or open with `?w=1000&t=dark`; it opens in dark, the main theme), `mockup-640.webp`, `mockup-1000.webp`, `mockup-640-dark.webp` and `mockup-1000-dark.webp`. The eight frames show the same lesson, text and states as calm focus (`../../mockup.html`), so the two can be compared frame by frame.

## How it differs from calm focus

Calm focus is a paper notebook. Studio is a small code editor. The rules for learning are the same; the feel and the structure are not.

| | Calm focus | Studio |
|---|---|---|
| Feel | Paper, warm, handwriting for headings | IDE, cool graphite, monospace for headings and code |
| Main theme | Light | Dark (light is equally finished) |
| Where feedback appears | Right under the attempt, inside the step | In a **console pane**, apart from the step. Run output, the diff, "Not yet", hints and the tutor's prompt all land there |
| Where you type | A field under the code | At the console's `>>>` prompt, where Python's output will appear |
| Steps | A rail of titles (wide only) | An **explorer** of files: `03-predict-then-run.py`, with done, review and here marks |
| Wide layout | Rail and one stage | Three panes: explorer, editor, console. The console docks beside the editor |
| Progress (narrow) | A bar of 12 segments | A track of 12 cells in the tab strip; a missed step is a diamond, not just a colour |
| Status | A spinner line inside the step | A **status bar**: Python warming up or ready, the step, how many to review, ⌘K |
| Recap | Three stat tiles and a list | A run summary: dotted-leader rows like a test report, then the rules to keep as passing checks |

The structural idea is the split between the **editor** (what you read and pick) and the **console** (where you type and where the machine answers). It is the split every IDE has, so it teaches the shape of real tools while the lesson stays small.

## Direction

For people learning to code who want it to feel like the real thing. It is keyboard-first and looks like the tools they are about to use. But it is day one, so the chrome stays thin and the lesson text is set in a plain, readable sans.

- **Files, not pages.** Each step is a file. The tab names the step; the extension says what kind it is (`.md` to read, `.py` to run, `.quiz` to answer, `.cards` to flip).
- **The console is the conversation.** You type your guess at `>>>`. Python answers below it. A wrong guess shows as a diff: `−` your line, `+` Python's.
- **One colour for "your move".** Violet marks the primary button, the `>>>` prompt, the open tab and the current file. Nothing else uses it. Syntax colours are low-chroma so they never compete.
- **Status is ambient.** Whether Python is ready, where you are and what is left to review live in the status bar, not in the step.

Principles, each tied to a learning goal (the same as calm focus):

| Principle | Why |
|---|---|
| One filled button per screen, always bottom-right, and Enter presses it | There is always one obvious next action |
| Run and Check are dashed and disabled until there is a guess | Prediction comes first and has to be done |
| One question per screen | Small chunks, less on screen |
| Every check answers in the console, in the same ruled shape | Feedback is immediate and always in the same place |
| "Need a hint?" shows before "Show solution". The solution unlocks after a hint or two tries | Hints before the answer |
| Wrong is amber "Not yet" with a reason, never red. No lives, points or timers | It should feel like debugging, not like a test |
| Misses come back as new questions in Review | Retrieval, not re-reading |
| The recap ends at the prompt: explain it in your own words, sent to the tutor | The last step is generative work |

## Layout

The page is a grid of panes: **top bar**, **explorer** (wide only), **editor**, **console**, **action bar** and **status bar**.

**Narrow (iframe below 880px, typically 600-800px in Claude)**
- One column, top to bottom: top bar (44px), editor, console, action bar, status line (28px).
- Editor padding is 20px. Text width is capped at `--measure: 62ch`.
- The console only appears when the step has something to type or run. A note step has no console in narrow.
- Measured heights at 640px: note 539, predict 563/597/524, quiz 601, practice 493, review 560, recap 792. That is close to calm focus (628, 529/603/544, 604, 437, 479, 762). The recap is over the 560px target, as it is in calm focus. Below 480px the track hides and the count stays.

**Wide, 880px and up (the lesson opened in a browser tab)**
- A 256px **explorer** on the left. The top bar's left cell over it shows the lesson name and the count.
- From 880 to 959px the console sits under the editor in the middle column.
- From 960px the console docks to the right (304px). At 1000px the editor is 440px wide, about 50 characters of body text.
- The top bar gains a command box ("Go to step or command ⌘K") between the tab and Ask.
- Opened as a file, the app fills the window (`height: 100dvh`) and each pane scrolls on its own, like an editor. In the chat iframe it grows to fit its content, so nothing scrolls inside it.

**Before step 1.** The start card opens as a `README.md` tab: the goal, the level, "12 steps · about 15 min", and the note on how the AI built it from 3 sources. Its primary is **Start**. It is not a numbered step; the lesson name above the explorer opens it again.

## Components

### Top bar (44px)
- **Tab**: the current step's file name in JetBrains Mono 14px. The number and extension are `--ink-3`, the name is `--ink`. A 2px accent line on top. It sits on the editor colour, so it reads as the open file.
- **Track** (narrow): 12 cells, 8px. Done is a filled `--ink-3` square, upcoming an outlined square, current an accent pill 18px wide, and a missed step an amber **diamond**. The shape carries the meaning, not only the colour. It is a `role="progressbar"`.
- **Count**: `3/12`, `review 1/2` or `done`, mono 12px.
- **Ask**: an outline button with a speech icon, 32px visible and a 44px hit area. It opens the tutor prompt in the console, from any step.
- **Command box** (wide): a quiet search field, `--sunk`, with the ⌘K key. It is a hint. Every command in it also has a button or a key.

### Explorer (wide)
- One row per step, 28px (44px under `pointer: coarse`). File names in mono 12px.
- Marks on the right, each an icon with an `aria-label`: ✓ done (`--ink-3`), ↻ review (amber, and the name turns `--ink`), ● here (accent). Upcoming files are `--ink-3`.
- The current row has `--accent-soft` behind it and a 2px accent bar, with `aria-current="step"`.
- Under the steps, "After the lesson": `review.py` (with a "2 to redo" badge while it is open) and `recap.md`.
- A one-line legend at the bottom: done, review, here.
- Clicking a row jumps to it. Arrow keys move in the list.

### Editor (the step)
1. **Eyebrow**: a tag (mono 11px, caps) for the kind of step, then a short meta line: "about 1 min", "3 lines · guess first", "question 2 of 4". Tags for steps where you have to act use accent on `--accent-soft`.
2. **Heading**: the block title once, JetBrains Mono 700, 22px.
3. **Content**: see Block types.

### Console
- A 32px header: "CONSOLE" with an underline like an active panel tab, and a meta line on the right ("ran 03-predict-then-run.py", "waiting for your guess", "hint 1 of 1").
- **Comments** are mono 13px `--ink-3` with a `#` drawn by CSS (so screen readers don't read it): "# what will it print?".
- **Prompt**: a 44px field on `--surface` with a 1.5px `--line-strong` border. A violet `>>>` sits before the text, and the caret is violet too. Its label is the comment above it. Enter runs.
- **Diff**: one row per line, mono 15px. `−` rows on `--notyet-soft` say "you"; `+` rows on `--right-soft` say "python". The differing token gets a tinted box with an underline. A match is a single `=` row: "you = python". The group's label reads the result as a sentence.
- **Message** (every check uses this shape): a 3px left rule, an icon and one word in the state colour ("Not yet", "Your prediction matched", "Hint"), then one or two lines of reason in Inter 15px. `role="status"`.
- In wide, an idle console lists the keys: ↵ continue, Alt ← back, A-D pick, H hint, ⌘K go to, ? all keys.

### Action bar
- 44px controls on `--bg`, with a 1px top rule.
- **← Back** is quiet text on the left. It is hidden on step 1.
- Secondary actions (Skip, Show answer, Show solution, Start over) are quiet text. "Edit and run" is an outline button.
- **Primary**: filled `--accent`, at least 140px wide, Inter 600 15px, with a key hint (`↵`, or `⌘↵` when the focus is in a text area). Labels follow the state: `Run to check` → `Continue`, `Check` → `Try again` → `Continue`, `Send to tutor`.
- While it waits for input it is **dashed**: no fill, a dashed `--line-strong` border, `--ink-3` text and `aria-disabled="true"`. It stays focusable, and its title and the console say what is missing.

### Status bar (28px)
- Mono 12px `--ink-2` on `--bg`, items split by thin rules.
- Left: Python state (a ring for warming up or loading, a green dot for ready), the step, and in wide "N to review" in amber with the review icon.
- Right: ⌘K commands, and ? keys (wide). It is read-only, so nothing here needs a touch target.

### Block types
- **Note**: a 17px lead, then short paragraphs. Key rules show in a **numbered gutter** (`.rules`): a `--sunk` box with mono numbers in a 40px gutter, like lines of a file. It ends with "Up next" and the next file's name. *Schema suggestion:* an optional `points: string[]`, as in calm focus.
- **Diagram**: the doodle drawing stays, on the editor colour, with labels in JetBrains Mono 13px instead of the hand face. The strokes use `--ink`, so it works in dark.
- **Steps / cycle**: the list sits in the editor; the step in play is the row with the accent bar, like the explorer.
- **Compare**: a real table, Inter 15px, header row in mono caps, horizontal scroll inside the box.
- **Flashcards** (`.cards`): one card at a time on `--sunk`. Space flips. After the back shows, "Knew it" and "Not yet" replace the primary; Not yet cards go to Review.
- **Quiz** (`.quiz`): one question per screen, with a four-segment sub-track in the eyebrow. Options are a **keyboard list**: full-width rows at least 52px, each with a keycap (A, B, C) and the option in mono when it is code. First wrong pick: that row turns amber with "your pick", the console gives the `why` for that pick, and the primary becomes **Try again**. A second miss shows the answer and queues the step for Review.
- **Practice** (`.quiz`): like the quiz, but you answer at the `>>>` prompt (240px wide for numbers, `inputmode="numeric"`). "Need a hint?" sits next to Check from the start (H). The hint arrives in the console. The solution unlocks after the hint or two tries and opens one line at a time.
- **Code** (`.py`, or the block's `language`): code on `--sunk` with a numbered gutter, 14.5/1.8 mono, low-chroma syntax.
  - *predict*: the guess goes at the console's `>>>` prompt. Run is dashed until there is text. The result is the diff.
  - *run*: the output prints in the console.
  - *modify / make*: the code is editable in place. Errors show in the console, the plain-words last line first, the traceback folded.
- **Algorithm, rig, footage**: unchanged drawing; their controls go in the action bar and their readouts in the console.

### States
| State | Look |
|---|---|
| Python loading | Pyodide starts loading when the lesson opens. The status bar says "Python warming up", then "Getting Python ready · type your guess meanwhile". The console header says "waiting for your guess". |
| Waiting for a guess | Primary dashed and `aria-disabled`; a comment under the prompt: "Run unlocks once there is a guess." |
| Right | A single `=` row on `--right-soft`, then a green message, "Your prediction matched", and one line naming what went right. |
| Not yet | The `−`/`+` diff, then an amber message, "Not yet · a useful miss", with the reason. "↻ back in review at the end" under it. The explorer and track mark the step. No red, no shaking. |
| Hint | A message with the `--info` rule and a bulb icon, above the prompt. The hint button goes away once used. |
| Solution | The same message shape, lines revealed one at a time. The step counts as seen, not right. |
| Review | `review.py` is the open tab. Each miss comes back as a fresh question with new values (`variants`), with "Earlier you predicted `3 pear` here" above it. |
| Recap | `recap.md`. A **run summary** box: "nothing left to redo" in green, three dotted-leader rows (steps done 12, right first time 9, fixed in review 2), "Keep these" as three green ✓ lines, and the sources folded at the bottom of the same box. The console ends it: the explain-it prompt, a text area, and **Send to tutor** (⌘↵). |

## Typography

| Token | Value | Use |
|---|---|---|
| `--font-sans` | Inter 400 and 600 (inlined), then `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif` | everything you read: lesson text, questions, messages, buttons |
| `--font-mono` | JetBrains Mono 400 and 700 (inlined), then `ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace` | headings, code, file names, the prompt, diffs, tags, status bar |
| sizes | chrome 12 · small 14 · body 16/1.6 · lead 17/1.6 · h2 22/1.3 mono 700 · code 14.5/1.8 · tags 11 mono 700 caps +0.08em | |

Four faces in total, Latin subset, about 120 KB inlined. Long text is never set in mono. Mono is for things you would see in a terminal.

## Colour tokens

Measured with the WCAG formula on the solid token values.

| Token | Dark (main) | Light | Contrast (dark / light) |
|---|---|---|---|
| `--bg` (chrome: top bar, explorer, status) | `#0F1116` | `#EFF1F4` | |
| `--surface` (editor, inputs) | `#161920` | `#FFFFFF` | |
| `--sunk` (console, code, wells) | `#0B0D11` | `#F5F6F8` | |
| `--ink` | `#E4E7EE` | `#15171C` | 14.2:1+ / 15.8:1+ on all three |
| `--ink-2` | `#B3B9C6` | `#434957` | 8.9:1+ / 8.0:1+ on all three |
| `--ink-3` | `#8C93A1` | `#5B6270` | 5.7:1+ / 5.4:1+ on all three; 5.0 / 5.2 on `--accent-soft` |
| `--line` | `#252933` | `#DCDFE5` | decorative rules only |
| `--line-strong` (input borders) | `#666E7D` | `#7B8290` | 3.4 / 3.9 on `--surface`; 3.4+ on `--bg` and `--sunk` |
| `--accent` (your move) | `#A98BFF` | `#6538D6` | 6.6:1+ / 6.0:1+ on every surface |
| `--accent-ink` on `--accent` | `#14101F` | `#FFFFFF` | 7.0 / 6.8 |
| `--accent-soft` | `#272041` | `#EEE9FD` | accent text on it 5.7 / 5.7 |
| `--right` / `--right-soft` | `#74D69A` / `#13281D` | `#17723F` / `#E3F3E9` | 8.8 / 5.2 |
| `--notyet` / `--notyet-soft` | `#F2B862` / `#2C2313` | `#875000` / `#FBF0DA` | 8.7 / 5.8 |
| `--info` / `--info-soft` | `#6CC6E8` / `#11242D` | `#08628A` / `#E1F0F7` | 8.3 / 5.8 |
| `--focus` | `#6CC6E8` | `#08628A` | 9.1:1+ / 5.9:1+ on every surface |
| syntax on `--sunk` (fn, str, num, op) | `#A9C7DA` `#CFC09A` `#DDB0A6` `#B3B9C6` | `#2D5870` `#6B5821` `#94434F` `#434957` | 9.9-11.0 / 6.1-8.3 |

`--line-strong` passes 3:1 on `--surface` in both themes (calm focus's did not). `check.mjs` reports the lowest text contrast as 5.7:1 (dark) and 5.2:1 (light).

Rules for using these colours:
- Accent is only for "your move": the primary button, the `>>>` prompt and caret, the open tab, the current file and track cell, and the tags of steps where you act.
- Amber means "not yet" and review. Green means right and ready. Cyan means hint and focus. Each comes with an icon or a word.
- Syntax colours stay low in chroma. Keywords are plain ink. Nothing in code is violet.
- The idea colours of diagrams (kinetic, potential and so on) stay inside diagrams. They need lighter versions for dark.
- **Theme**: follow the host first, then `prefers-color-scheme`. Dark is the design's main theme and the default for the standalone file.

## Spacing and shape

- 4px scale: 4, 8, 12, 16, 20, 24, 28, 32.
- Radius: 4 for tags, keycaps and inline code; 6 for controls, code boxes, the console's messages and option rows; 10 for the frame. Shapes are squarer than calm focus, like editor UI.
- Fixed bars: top 44, console header 32, action bar 64 (44px controls), status 28.
- Controls are 44px high. Option rows are at least 52px. Small chrome buttons (Ask, the command box) are 32px to see and 44px to hit.
- Panes are separated by 1px `--line` rules, not shadows. Depth comes from the three surfaces: chrome, editor, console.

## Motion

- Step change: the editor content and the console swap with a 140ms fade (`cubic-bezier(.2,.7,.2,1)`), no slide. Like switching tabs, it should feel instant.
- New console messages and diffs rise 3px over 140ms, like lines arriving in a terminal.
- The status-bar ring spins while Python loads. Nothing else loops. No blinking caret is drawn by the page.
- Under `prefers-reduced-motion: reduce`, every transition is an instant swap and the ring is still.

## Accessibility

- **Keyboard first**:
  - `Enter` presses the primary, except in a text area or code editor, where `Ctrl/⌘+Enter` does (the code editor already runs on `Ctrl/⌘+Enter`).
  - `Alt+←` goes back. `A`-`D` pick options. `H` shows the hint. `Ctrl K` / `⌘K` opens the command palette. `?` lists all keys.
  - The palette is optional: everything in it is also a button or a key.
  - Tab order: tab strip and Ask, the step, the console prompt, secondary actions, primary. The explorer is one tab stop with arrow keys inside.
- **Focus**: a 3px `--focus` outline with 2px offset on everything (shown on the review prompt). On a step change, focus moves to the h2 (`tabindex="-1"`) and the live region says "Step 4 of 12, Two names, one list".
- **Screen readers**:
  - The panes are landmarks: `nav` "Steps", `main` for the editor, a region "Console", the status bar.
  - The diff is announced as a sentence ("You wrote 3 pear. Python printed 4 pear."). The `−`/`+` signs and `>>>` are hidden from them.
  - Explorer marks have labels ("done", "missed, comes back in review", "you are here"). The track has `aria-valuenow`.
  - Options are a `radiogroup`. Messages use `role="status"`. Code blocks have `aria-label="Python code, 3 lines"`.
- **Colour is never the only signal**: missed steps are diamonds in the track and ↻ icons in the explorer; every message starts with an icon and a word; the picked option says "your pick"; disabled is dashed, not only grey.
- **Contrast**: every text token passes AA on every surface it sits on (table above). Under `forced-colors`, the track cells, prompt, options, messages and diff rows keep a border.
- **Touch**: controls 44px, option rows 52px, explorer rows 44px under a coarse pointer.

## Build notes

This fits the existing page. The work is mostly in `src/page/lesson.html`, `src/page/lesson.js` and `src/page/codeview.js`, with small changes in `src/page.js`, `src/page/font.js` and `src/page/python.js`.

1. **Tokens** (`lesson.html`, `palette.js`). `lesson.html` fills `:root` from `palette.js` `cssTokens()` (`--paper`, `--ink`, `--graphite`…). Add the studio block after `<!--TOKENS-->`, light in `:root` and dark in `[data-theme="dark"]`. `--ink` then overrides the palette's ink. Alias the diagram tokens: `--paper: var(--surface)`, `--paper-light: var(--sunk)`, `--graphite` and `--graphite-text: var(--ink-3)`, `--rule: var(--line)`. Give `PALETTE`'s idea colours a lighter dark set.
2. **Theme** (`lesson.js`). After `app.connect()`, call `ExtApps.applyDocumentTheme(app.getHostContext()?.theme)` and set `app.onhostcontextchanged` to do the same. The inlined MCP Apps bundle exports `applyDocumentTheme`, and it sets `data-theme` on `<html>`. For the standalone file (`window.__PARAMS__`), use `prefers-color-scheme`, defaulting to dark.
3. **Fonts** (`page.js`, `font.js`, `package.json`). `page.js` inlines one face (`FONT`, Patrick Hand) and `start({ font })` hands it to `loadFont`. Inline four instead, from `@fontsource/jetbrains-mono` (400, 700) and `@fontsource/inter` (400, 600), and make `loadFont` add each `FontFace`. Patrick Hand goes. `.doodle text` switches to `--font-mono`. Add both fontsource packages as dependencies and their OFL notice to the script header.
4. **Paper and sketches out** (`lesson.js`, `lesson.html`). Drop `<canvas id="paper">` and the `createPaper` call in `start()`. The `button()` helpers in `lesson.js`, `codeview.js`, `algoview.js`, `rigview.js` and `footage.js` stop setting `data-sketch="box"`. The quiz's `mark()` ticks and crosses and the option `ring`s become inline SVG icons. After that, `chrome.js` has no users on the lesson page.
5. **The pane grid** (`lesson.html`). Replace `.page` with the grid: `header.top` (tab, track from `#step-dots`, count from `#step-count`, the command box, Ask), `nav.explorer`, `main.editor` holding `#blocks`, a new `#console`, the action bar (today's `#stepnav`, with `#step-next` as the one primary and a slot for secondaries) and `footer.status`. The title, goal and meta move to the `README.md` start card. `#sources` moves into the recap. `#tutor` becomes the console's ask prompt. Use container or media queries at 880 and 960px.
6. **Blocks return two parts** (`lesson.js`, `codeview.js`). Today a block returns one list of nodes, and `codeBlock` returns `[prompt, ed, guessLabel, guess, actions, status, out, verdict, hintText, solution]`. Let blocks return `{ main, console }`: here `main` is `[prompt, ed]`, and `console` is the guess prompt, the output or diff, the verdict, the hint and the solution. `go(k)` in `lesson.js` moves the current step's console nodes into `#console` with `replaceChildren`. They are the same nodes, so their state survives.
7. **One primary** (`lesson.js`). Add `ctx.primary({ label, ready, run })`. While a block is in play, `#step-next` shows its label ("Run to check", "Check", "Try again") and calls its `run`; then it goes back to Continue. When `ready()` is false it gets `aria-disabled="true"` and the dashed style. One `keydown` listener on the document maps Enter, `Alt+←`, `A`-`D`, `H`, `Ctrl/⌘+K` and `?`. This also splits quizzes and practice into one question per screen, as in calm focus.
8. **Gate on input** (`codeview.js`, `lesson.js`). The predict guess (`.code-guess`, today a 2-row textarea) becomes the `>>>` prompt: one line that grows when you press Shift+Enter. Run is `ready` only when it has text. Do the same for the practice `.answer` and the quiz's picked option, instead of today's "Type what you think it prints first" message after the click.
9. **The diff** (`codeview.js`, `python.js`). After `samePrediction(typed, res.out)`, render `−`/`+` rows and mark the whitespace-separated tokens that differ, after the same tidying as `tidyOut`. Give the group a sentence label.
10. **Quiz and practice** (`lesson.js`). In `optionQuestion`, a first wrong pick shows only `why[picked]`; today it shows the answer at once. The answer comes on the second miss. In `practiceItem`, "Show a hint" is visible from the start, and the solution unlocks after the hint or two tries (today it opens after any check).
11. **Explorer and track** (`lesson.js`). Build both in `setUpSteps()` from `steps`. A file name is `NN-` plus the slug of the title, plus an extension by block type: note, diagram, steps, cycle and compare are `.md`; code uses its `language` (`.py`); quiz and practice are `.quiz`; flashcards `.cards`; algorithm `.algo`; rig `.rig`; footage `.clip`. Marks come from `outcomes`. Clicking a row calls `go(k)`.
12. **Python status** (`python.js`, `lesson.js`). `createRunner` loads Pyodide on the first run, and `lesson.js` creates it lazily (`runPython ??= createRunner(...)`). Add `warm()`, which starts the worker with the `{ load: true }` message it already handles, and an `onState` callback (loading, ready, failed). Call `warm()` from `open()` when the lesson has a code block, and show the state in the status bar.
13. **Review and recap** (`lesson.js`, `src/lesson/check.js`). `buildReview` re-asks only quiz and practice items; add code predictions with an optional `variants` field on code blocks. `noteOutcome` must keep the first guess for "Earlier you predicted…". In `buildRecap`, the result lines become the dotted-leader rows; "Check my explanation" becomes the primary "Send to tutor"; "Go through it again" becomes the quiet "Start over"; "More practice" moves to the palette. "Keep these" needs content: an optional `lesson.keep` (up to 3 lines), or else the first note's `points`.
14. **Standalone file**. When `window.__PARAMS__` is set (a lesson opened from disk), give `.app` `height: 100dvh` and let each pane scroll. In the iframe, leave it to grow.

Schema additions are optional: `note.points`, `lesson.keep`, and `variants` on code and quiz questions.

## Trade-offs

- **It is worse for non-code topics.** The page teaches anything: physics, tennis serves, history. A file explorer and a `>>>` prompt suit Python and feel odd for a lesson on a golf swing. Ship it as the skin for lessons with code blocks, and keep calm focus (or a neutral skin) for the rest. That means two skins to maintain.
- **More chrome.** The top bar, console header and status bar take about 100px. In narrow, heights end up close to calm focus because the console replaces calm focus's inline panels. But a note step has less room for text, and a first-time learner sees more labels.
- **Split attention.** In wide, feedback is in the right pane, not under your attempt. That matches real tools, but it is a step further from the point of attention. In narrow the console sits right under the step, so the gap is small. It needs testing with beginners.
- **The REPL metaphor is loose.** In a real REPL you type code at `>>>`, not a guess of the output. Here `>>>` means "type here, Python answers here". It is labelled ("what will it print?"), but a stickler will notice.
- **Dark first.** Dark suits long sessions and matches most editors. Some learners read long text better in light. Both themes are finished, and the host's theme wins.
- **It looks like work.** Some beginners find IDEs intimidating; the studio could feel like homework. The plain Inter text, the warm "Not yet" and the lack of scores soften it, but calm focus is gentler.
- **Bigger page.** Four inlined faces are about 120 KB, against one hand face today.
- **Who it suits**: adults and teens learning to program who already know what an editor is, or want to; people who like keyboards; lessons opened in a browser tab, where the three panes have room.
- **Risks**: the IDE look may set an expectation of a full editor (autocomplete, files you can create) that the page does not meet. The explorer file names come from titles; long titles need a good slug and an ellipsis.
