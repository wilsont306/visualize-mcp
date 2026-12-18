# Lesson page option: Living notebook

Files here: `mockup.html` (static, self-contained; toggle 640/1000 and light/dark, or open with `?w=1000&t=dark`), `mockup-640.webp`, `mockup-1000.webp` and `mockup-640-dark.webp`. The eight frames match calm focus (`../../mockup.html`) frame by frame: same lesson, same text, code, counts and states.

## How it differs from calm focus

Calm focus is a player. It swaps one step for the next, with a header, a progress bar, a global action bar and (when wide) an outline rail.

The living notebook is **one page that grows**. Each step is a cell. When you finish a step, its cell folds to one line that keeps how it went ("you said `3 pear` · back in Review"), and the next cell opens below it. The page itself is the outline.

| | Calm focus | Living notebook |
|---|---|---|
| Structure | One step on screen; Back and Next | Finished steps stay above as one-line cells; one open cell |
| Progress | Segmented bar in the header | The trail of one-line cells, the step numbers in the margin, and the count ("3 of 12") in the cell header (narrow) or the head (wide) |
| Header | A fixed header with name, count, Ask and progress | None when narrow: the top of the page folds into the trail's first line, which carries the lesson name. A one-line head when wide |
| Actions | A global action bar under the stage | Inside the open cell, at its foot. No Back: earlier cells can be reopened in place |
| Ask | A pill in the header | A pill in every open cell's header, so the question carries that step |
| Wide layout | A 232px outline rail | A 232px margin of notes: sources as numbered scribbles, the tutor's notes, marks beside steps in Review |
| Feedback | An inset rounded panel | The cell's output: a full-width band at the cell's foot, as in a code notebook |
| Palette | Orange accent | Blue ink for your move and for what you type; violet pencil for the tutor |
| Paper | Flat paper, no texture | Flat paper for text; squared paper and a blue double rule only in the margin |

What stays the same: every shared rule (guess before Run or Check, one primary, hint before solution, "Not yet" in amber, Review, own words at the end, Ask everywhere, AA, keyboard, 44px targets, reduced motion).

## Direction

A paper exercise book crossed with a Jupyter or Observable notebook. You write in blue ink. The tutor writes in violet pencil in the margin. What you did stays on the page.

Why a growing page helps learning:

- **Your own record is in view.** Seeing what you guessed invites self-explanation. Reopening a cell is going back to your own work, not to a menu.
- **Less jumping in the chat.** When a step finishes, its cell shrinks to one line and the next cell opens below it. The open cell stays near the same place on screen, so the chat doesn't jump.
- **The page answers "where am I?"** Above is done, here is now, below is next. No separate outline is needed.

Principles, each tied to a learning goal:

| Principle | Why |
|---|---|
| Finished steps stay as one-line cells with your answer and the outcome | Progress you can see, and your earlier thinking stays available |
| One open cell. Its one filled button is inside it, bottom-right, and Enter presses it | There is always one obvious next action, right where you are working |
| Run and Check are disabled until there is a guess, and say why | Prediction comes first and has to be done |
| Feedback is the cell's output band, the same shape every time | Feedback is immediate and easy to find |
| "Need a hint?" comes before "Show solution", which unlocks after a hint or two tries | Hints before the answer |
| Wrong is "Not yet" in amber with a reason. No red anywhere | Calm, not a test |
| Misses come back as fresh questions in Review. Until a miss is redone, its line shows only your answer and "back in Review" | Retrieval, not copying from the trail |
| The recap ends with your own words, sent to the tutor | The last step is generative work |
| Colours have fixed roles: blue ink is you, violet is the tutor, green is right, amber is not yet | The same colour always means the same thing |

## Layout

Every frame is a grid of two columns: the **margin** (squared paper, ended by a blue double rule) and the **page**. Each row of the page has its own cell in the margin for its step number.

**Narrow (iframe below 880px, typically 600-800px in Claude)**, from top to bottom:

1. **Trail**, at most two lines:
   - **The fold**: the top of the page (title block) and every older step, folded into one line drawn as a small pile of sheets: "Python first steps ✓✓•✓✓✓✓ 1 back in Review".
   - **The last finished step**, as its one line.
2. **Open cell**: the current step, at most 560px tall. Its header carries the count ("Predict · 3 of 12 · about 1 min").
3. Nothing below it. Where the actions row has room on the left (no secondary action there), it shows a short hint: "Next: A list and its indexes".

Details:
- The margin is a 44px gutter that holds only step numbers. Gap 12px, right padding 18px. Text width is capped at `--measure: 62ch`.
- At step 1 there is no trail yet. The page starts with the **title block** (title, goal, level, step count and time), then cell 1.
- Margin notes from the tutor sit inline in the cell. Sources become superscripts; the full list is in the recap.
- Frames in the mockup are 487-667px tall at 640 wide (median about 600px).

**Wide (880px or more, e.g. the lesson opened in a browser tab)**, from top to bottom:

1. **Head** (64px): the lesson's short name and "Step 9 of 12" (or the title block at step 1).
2. **Trail**: the fold opens. Every finished step stays on the page as its one line, which replaces calm focus's rail.
3. **Open cell**.
4. **Next**: an empty dashed cell, "Next: Practice · then Write it, Flashcards".

Details:
- The margin is 232px, gap 28px, right padding 48px. Cells are about 690px wide; text keeps the 62ch measure.
- The margin carries marks beside steps in Review ("redo now ↓", "next", "fixed in review").
- Notes float out of the cell into the margin, level with the line they belong to: sources as circled numbers, the tutor's notes in violet hand, "comes back in Review" in amber.
- On a step change, the page scrolls so the open cell is in view with the last finished line just above it.

### How the trail folds

- Finishing a step collapses its cell to one line and opens the next cell under it.
- **Narrow:** everything above the last finished line goes into the fold: the title block and all older steps. So the trail is never more than two lines, whatever the lesson length. The fold is a `<details>`: opening it shows the title block and the folded lines, and opening a line reopens that cell.
- **Wide:** no fold and a fixed head. A browser tab has room, and the full list is the outline.
- **Height budget in the chat:** trail 2 × 44 (plus 9 for the pile and 14 above it) + 14 gap + open cell ≤ 560 + 18 below. So a frame stays under about 700px. The quiz frame, the tallest step in the mockup, is 633px; the recap is 667px.
- **Reopening** an earlier cell shows it as you left it: your answer, the output and its notes. It has no filled button (its actions are quiet: "Try again", "Close"), so the open cell below keeps the only primary. Alt+↑ reopens the previous step, which replaces Back.

## Components

### Head (wide only)
- Lesson name in Patrick Hand 21px (ellipsis), the count on the right (14px, tabular numbers, `--ink-3`). During Review the count reads "Review 1 of 2". In the recap it reads "Done", with a quiet **Start over** button, because starting over is a page-level action.
- A 1px `--line` rule under it, in the page column only.
- When narrow there is no head. The lesson name is in the fold line, the count is in the cell header, and Start over sits in the recap's actions row.

### Margin and gutter
- Squared paper (11px squares in `--grid`), only here. A 3px double rule in `--rule` divides it from the page.
- Step numbers in Patrick Hand 19px (21px wide), `--ink-3`, centred in the gutter or right-aligned against the rule when wide. Folded ranges ("1–7") are 15px.
- The open cell's number is ringed in blue (the `ring` sketch), and the rule beside the open cell is inked solid blue (3px `--accent`). In Review the ring holds the original step number with a small ↺.

### The fold (narrow)
- A 44px line, like the others, with two sheets peeking above it (two CSS box-shadows).
- It shows a pile icon, the lesson name in Patrick Hand 19px, one mark per folded step (✓ or amber •), and a short status: "1 back in Review", "2 fixed in review". The gutter shows the range ("1–7").
- Screen readers hear "Python first steps, 7 earlier steps, folded."

### One-line cell (a finished step)
- A `<details>` whose `<summary>` is one 44px row: mark, title (15px/600), outcome (14px, `--ink-3`, right-aligned, ellipsis), chevron.
- Marks: ✓ in `--right` for done, • in `--notyet` for not yet. Screen readers hear "Done." or "Not yet." first.
- The rows join into one rounded list (10px radius) with hairlines between them.
- Outcome text by block type:

| Block | Outcome line |
|---|---|
| note | read |
| diagram | seen |
| steps, cycle | stepped through |
| code, predict | right: you said `…` · miss: you said `3 pear` · back in Review · after Review: you said `3 pear` · Python said `4 pear` |
| code, modify / make | output matched, or printed `16` · matched |
| quiz | right: 4 of 4 · miss: you picked `[5, 6, 7]` · back in Review · after Review: 3 of 4 · you picked `[5, 6, 7]`, it was `[5, 6]` |
| practice | 5 of 6 first time |
| flashcards | 8 of 8 learnt |
| review | 2 of 2 right this time |

- **The Review rule, in every frame:** from the moment of the miss until it is redone in Review, a line shows only your answer and "back in Review". The right answer appears in the line only after the redo. The right answer is still shown at the moment of the miss, in the output band, as feedback.

### Open cell
1. **Cell header** (36px):
   - On the left, the kind: an action word ("Read", "Predict", "Review", "Recap"), or the block's default title for blocks the author didn't name ("Check yourself", "Practice"). It is 12.5px/600 capitals, blue for steps where you try something.
   - Then a short detail: the count when narrow ("3 of 12"), the time ("about 1 min") or the place in the block ("question 2 of 4" with dots).
   - **Ask** on the right.
2. **Heading**: only for blocks with an authored title. It is the title once, Patrick Hand 28px (30px wide), with a two-stroke blue pencil underline. Quizzes and practice have no h2: their default title is in the header, as in calm focus.
3. **Content**: see Block types.
4. **Output band**: the cell's output. It runs the full width of the cell at its foot, with a tinted fill and a 1px tinted top border. An icon and a bold heading, then at most two short lines. Variants: `right` (green), `notyet` (amber), `hint` (violet). `role="status"`.
5. **Actions row**: inside the cell, after the output. A dashed divider when there is no output above it.

The cell is `--surface` on the paper, 1px `--line` border, 12px radius and a soft shadow, so it reads as the one card lifted off the page.

### Actions
- **Primary**: filled `--accent`, white text, at least 140px, 44px high, 16px/600, with a `↵` hint, and slightly uneven corners (8-11px) so it looks cut by hand. Labels follow the state: `Run to check` → `Continue`, `Check` → `Try again` → `Continue`, and `Send to tutor` in the recap.
- **Disabled primary**: `aria-disabled="true"`, still focusable; `--sunk` fill, dashed `--line-strong` border, `--ink-3` text. The reason sits next to it as text ("Type a guess first") and is linked with `aria-describedby`.
- **Secondary**: on the left, quiet text (Skip, Show answer, Show solution, Start over) or outline (Edit and run).
- **Next hint** (narrow): when the left side is free, 14px `--ink-3` text, "Next: **A list and its indexes**". It is not a control and adds no height.
- There is no Back button. Earlier steps are on the page.

### Next row (wide)
An empty cell with a dashed `--line` border, 14px `--ink-3`: "Next: **Two names, one list** · then 8 more". It is not a control. The gutter shows the next step's number. When narrow it is replaced by the next hint above.

### Margin notes
| Kind | Look | Content |
|---|---|---|
| Source | Circled number and a short title, hand 18px, `--ink-2` | The block's `sources`, matching the superscripts in the text |
| Tutor | Violet hand 18-19px, sometimes with an arrow toward the cell | Authored asides (quiz `why`, steps `tip`, `mistake`, `why`), praise after a right answer, and links up to an earlier step ("↑ Step 5, Does the copy change? has the same idea") |
| Later | Amber hand, ↺ | "This one comes back in Review." |
| Asked | Violet hand, small grey line under it | What you asked the tutor from this cell, and "answered in the chat" |

Narrow: tutor and later notes show inline (inside the output band when they belong to it). Sources show only as superscripts. Asked notes are hidden; the chat has them.

### Ask
- An outline pill in every open cell's header: 34px high with a 44px hit area, violet text and a speech-bubble icon, `aria-label="Ask the tutor about this step"`.
- It opens the tutor box under the cell header, pre-filled with the step ("About Predict, then run: …"). After sending, an asked note is pinned in the margin.

## Block types
- **Note**: a 19px lead sentence, then at most 2 short paragraphs. Key rules show as a short numbered list with hand-written blue numerals and dashed rules between items. Authoring limit: 70 words, as in calm focus. Line: "read".
- **Diagram**: unchanged and hand-drawn, full cell width, at most 320px tall when narrow. Line: "seen".
- **Steps / cycle**: one stage expanded at a time; arrow keys move between stages. Line: "stepped through".
- **Compare**: a real table in the UI face, with a sticky first column and horizontal scroll inside the cell.
- **Flashcards**: one card at a time. Space flips it. "Knew it" and "Not yet" replace Continue after the flip; "Not yet" cards go to Review. Line: "8 of 8 learnt".
- **Quiz**: one question per open cell, "Check yourself · question 2 of 4" with dots in the header. Options are full-width rows at least 48px high, with hand-written letter keys A-D in circles. The first wrong pick is marked "your pick" with an amber dot, its `why` shows in the output band, and the primary becomes **Try again**. A second miss shows the answer and queues the question for Review.
- **Practice**: like the quiz, with an input (200px for numbers). "Need a hint?" sits next to Check from the start. The hint shows in a violet output band and its button goes away. Show solution unlocks after a hint or two tries and opens one line at a time.
- **Code**: line-numbered code on `--sunk` (15/1.7 mono).
  - *predict*: "Your prediction" field, typed in blue ink. Run is disabled until it has text. The output band shows **You / Python** on two rows, with the differing tokens marked by a tint and an underline.
  - *modify / make*: an editable area, "Need a hint?", and a solution that unlocks after the hint or one failed run. Python errors lead with the last line in plain words; the traceback is folded.
- **Algorithm, rig, footage**: unchanged inside the cell, at most 360px tall when narrow, with controls directly under the canvas.

## States
| State | Look |
|---|---|
| Python loading | Pyodide starts loading when the lesson opens. On a code step: a 14px spinner and "Getting Python ready… you can type your guess meanwhile". |
| Right | Green output band, ✓ icon, "Your prediction matched" and the output. A violet tutor note names what you got right (margin when wide, inside the band when narrow). |
| Not yet | Amber output band with a half-filled circle icon, "Not yet", You and Python, the reason, and "This one comes back in Review" as an amber note. No shaking and no red. |
| Hint | Violet output band. The hint button is gone. |
| Solution | The same band, numbered lines revealed one at a time. The step's line says "seen the solution", not ✓. |
| Finished | The cell collapses to its one-line summary; the next cell opens below. |
| Folded | When narrow, the title block and older lines sit under one line with the lesson name, their marks and "1 back in Review". |
| Reopened | The earlier cell opens in place, read-only, with quiet actions and no primary. |
| Review | One cell per miss, appended after the last step, asked fresh (new values where the author gave `variants`, shuffled options otherwise). The gutter shows the original step number with ↺. "From step 3: you predicted `3 pear` there." The missed lines above still say "back in Review". |
| Recap | "You worked through it", a one-line tally in hand numerals (12 steps done · 9 right first time · 2 fixed in review), three takeaways with ✓, the own-words prompt (hand 22px) and its textarea. **Send to tutor** is the primary. Sources: in the margin beside your explanation when wide ("check your words against them"), folded in the actions row when narrow. The missed lines now show the right answer too. |

## Typography

| Token | Value | Use |
|---|---|---|
| `--font-ui` | `"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (Inter 400 and 600 are inlined in the mockup) | everything you read or type |
| `--font-hand` | Patrick Hand (inlined, as now) | lesson name, title, headings, step numbers, margin notes, option letters, rule numerals, recap numbers |
| `--font-mono` | `ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, monospace` | code, predictions, code-like options |
| sizes | xs 13 · sm 14 · trail 15 · body 17/1.55 · goal 17 (18 wide) · question 18 · lead 19/1.5 · h2 28 (30 wide) · h1 33 (40 wide) · code 15/1.7 · notes 18-19 (hand) | |

Body text is never set in the hand face. Hand text is always short (a number, a title or a note of a line or two).

## Colour tokens

Measured WCAG contrast (light / dark). `check.mjs` reports the lowest checked text pair as 5.16:1 (light) and 5.81:1 (dark).

| Token | Light | Dark | Contrast |
|---|---|---|---|
| `--bg` (paper) | `#F3EFE5` | `#16181E` | |
| `--surface` (cells, inputs) | `#FFFEFA` | `#20232B` | |
| `--sunk` (code, disabled) | `#EDE8DC` | `#111318` | |
| `--ink` (blue-black) | `#1B2132` | `#ECE7DC` | 15.9 / 12.7 on surface, 14.0 / 14.4 on bg |
| `--ink-2` | `#444B5C` | `#C3BDB1` | 8.6 / 8.4 on surface, 7.1 / 9.9 on sunk |
| `--ink-3` | `#5E6473` | `#A29D91` | 5.9 / 5.8 on surface, 5.2 / 6.6 on bg, 4.8 / 6.9 on sunk |
| `--line` | `#DDD6C6` | `#333743` | decorative hairlines only |
| `--line-strong` | `#8B8574` | `#747B8B` | 3.6 / 3.7 on surface, 3.2 / 4.2 on bg: borders of inputs, Ask, the option letter circles and the disabled primary |
| `--accent` (blue ink) | `#2A48A8` | `#93ACFF` | 8.0 / 7.2 on surface; `--accent-ink` on it 8.1 / 8.2 |
| `--accent-ink` | `#FFFFFF` | `#121624` | |
| `--accent-soft` | `#E4EAFA` | `#252F4D` | hover tint |
| `--right` / `--right-soft` | `#1C6A45` / `#E1F0E5` | `#7ED3A1` / `#1C3227` | 5.6 / 7.6 |
| `--notyet` / `--notyet-soft` | `#875200` / `#FAEED6` | `#F0B95C` / `#372D1B` | 5.6 / 7.6; on bg 5.6 / 10.0 |
| `--info` / `--info-soft` (violet pencil) | `#6A3F9E` / `#F0E9F8` | `#C8AAF4` / `#2B2440` | 6.3 / 7.4; on surface 7.4 / 7.9; on notyet-soft 6.5 / 6.8 |
| `--focus` | `#2A48A8` | `#93ACFF` | 7.1 / 8.1 on bg, 8.0 / 7.2 on surface |
| `--grid` (squared margin) | `#E7E1D2` | `#1E2027` | decorative; notes over it stay above 5:1 (violet 5.7 / 8.1, amber 5.0 / 9.1) |
| `--rule` (margin rule) | `#B5C0E4` | `#3B4670` | decorative |
| code | kw `#7A3E9D`, str `#1C6A45`, num `#9A4A12`, fn `#2A48A8` | `#D3A8F0`, `#8FD6AE`, `#F2AE7E`, `#93ACFF` | 5.1-6.6 / 8.5-11.0 on sunk |

Rules for using these colours:
- **Blue ink is you**: the primary button, the open cell's ring and rule, the try-it kinds, and the text you type.
- **Violet is the tutor**: Ask, hints and the tutor's notes.
- Green is right, amber is not yet. There is no red anywhere: today's red-pink `cross` and `.wrong` go.
- The idea colours (kinetic, potential and so on) stay inside diagrams.
- **Dark mode** follows the host first (MCP Apps passes `theme` in the host context; set `data-theme` on `<html>`), then `prefers-color-scheme`. The squared margin turns into a faint dark grid; diagrams use the dark tokens too.

## Spacing and shape
- 4px scale: 4, 8, 12, 16, 20, 24, 28, 32.
- Margin 44px (narrow) or 232px (wide). Page gap 12 or 28. Cell padding 20 or 28.
- Vertical rhythm when narrow: 14px above the trail, 14px between the trail and the open cell, 16px above the output band and the actions row, 18px below the cell.
- Radius: 8 for inputs and code, 10 for the trail, options and the next cell, 12 for the open cell, 999 for Ask. The primary has uneven 8-11px corners.
- Controls 44px high. Trail rows 44px. Option rows at least 48px. Ask is 34px with a 44px hit area.
- Line language: solid lines for what is done, dashed for what is not written yet (the next cell, the divider above the actions, the disabled primary).
- Squared paper only in the margin, never behind body text. No paper grain anywhere.

## Motion
- **Finishing a step**: the open cell collapses to its line (height, 180ms, `cubic-bezier(.2,.7,.2,1)`) while the next cell fades in and rises 6px. When narrow, the line before it slides under the fold at the same time. Use View Transitions where supported.
- The output band rises 4px over 180ms.
- The ring round the open step number draws itself in (the existing ink-in, 300ms).
- Nothing loops except the Python spinner.
- Under `prefers-reduced-motion: reduce`, every change is an instant swap, the spinner becomes a static "…", and the ring is drawn at once.

## Accessibility
- **Structure**: the trail is an `<ol aria-label="Earlier steps">` of `<details>`. A summary reads, for example, "Not yet. Predict, then run, you said 3 pear, back in Review". The fold reads "Python first steps, 7 earlier steps, folded." The open cell is an `<article aria-labelledby>` pointing at its `h2`, or at the title in its header when the block has no authored title.
- **Keyboard**:
  - `Enter` presses the open cell's primary, except in a textarea or code editor, where `Ctrl/⌘+Enter` does.
  - `Alt+↑` reopens the previous step (this replaces Back). `Esc` closes a reopened cell.
  - `A`-`D` pick options and `H` shows the hint.
  - Tab order: the trail, then the open cell's content, Ask, secondary actions, primary.
- **Focus**: a 3px `--focus` outline with 2px offset (shown on the Review input). On a step change, focus moves to the new cell's `h2`, or to its header title (`tabindex="-1"`), and the live region says "Step 4 of 12, Two names, one list". The lesson name is also the document title, so it isn't lost when the narrow page has no head.
- **Screen readers**: options are a `radiogroup`; output bands are `role="status"`; code has `aria-label="Python code, 3 lines"`; the You/Python diff is also given as text. Margin notes sit in the DOM right after what they annotate, so they are read in context; floating them into the margin does not change the reading order.
- **Colour is never the only signal**: ✓ and • differ in shape, picks say "your pick", wrong says "Not yet", misses say "back in Review", and the disabled primary is dashed and has its reason in text.
- **Contrast**: see the table. Under `forced-colors`, cells, lines, bands and options keep borders, and the open-cell rule uses `Highlight`.
- **Touch**: every target is at least 44×44.

## Build notes

This fits the current page. The blocks are reused; the stepper around them changes.

1. **Tokens and fonts** (`src/page/lesson.html`, `src/page/palette.js`, `src/page.js`, `src/page/font.js`)
   - `<!--TOKENS-->` is filled by `cssTokens()` from `palette.js` (via `page.js`). Keep it for the diagram colours (`--paper`, `--graphite`, the idea colours). Add the UI tokens above as a static `:root` and `[data-theme="dark"]` block in `lesson.html`. Palette's `ink` becomes `#1B2132` (almost the same blue-black), and `--paper` takes `--bg`'s value, so diagrams keep their look.
   - `body` changes from `var(--font-hand)` to `var(--font-ui)`. Headings, step numbers and notes keep `--font-hand`.
   - Start with `system-ui` (no bytes). Inlining Inter is optional: two weights are about 47 KB of woff2 (about 63 KB as base64). `page.js` would read `@fontsource/inter` the way it reads Patrick Hand, and `loadFont` in `font.js` would add the faces.
   - Remove the `#paper` canvas and `createPaper` (`paper.js`) from behind the page. The squared margin is a CSS gradient on the page wrapper.
2. **Page structure** (`lesson.html`)
   - The header (`.title`, `#goal`, `#meta`) becomes the title block. It is the first thing in the fold once step 1 is done.
   - `.stepper` (`#step-count`, `#step-dots`) becomes the wide-only head line. When narrow, the count goes into each cell's header.
   - `#stepnav` (`#step-back`, `#step-next`, `#step-mode`) goes. Each block's section gets its own actions row.
   - Each `section.block` in `#blocks` becomes a row: a margin cell with the step number, and the cell. A finished section shows a `<details class="line">` summary instead of its body.
   - `#sources` moves into the recap cell. `details#tutor` stays, but opens from each cell's Ask.
3. **The stepper** (`src/page/lesson.js`)
   - `go(k)` today hides every section but `k`. Change it so sections before `k` are collapsed to their line, `k` is open, and later ones stay hidden. Because `open()` already builds every section up front and only hides them, reopening is just un-collapsing, and answers and outputs are kept for free.
   - Add `summary(b)` per block type (the outcome table above). It reads `outcomes` and `reviewed`, which already tell whether a miss has been redone. Extend `noteOutcome(b, i, kind, right)` to keep what the learner gave (the `picked` and `typed` values already passed to `record` and `tell`, and the guess and output from `codeview.js`).
   - Fold: when `matchMedia('(max-width: 879px)')` matches, put the title block and all but the last finished line into one `<details class="fold">`, and hide the head. Recompute when the query changes.
   - The `h2` is made only when `b.title` is set. For a block without a title, `DEFAULT_TITLE[b.type]` goes into the cell header instead.
   - The old Next becomes each cell's primary (`data-primary`). In quizzes, practice and code, the block's own buttons (`check` and `retry` in `optionQuestion`, `check` and the hint in `practiceItem`, `check` and `runBtn` in `codeview.js`) move into the cell's actions row. Labels follow the state, and they get `aria-disabled` until there is input. One `keydown` handler on `document` presses `.now [data-primary]` on Enter.
   - Split quizzes and practice into one question per cell, as calm focus does.
   - "Not quite" becomes "Not yet". `.wrong` (`--force-text`) and the `cross` mark become `--notyet` and an amber dot.
   - Review: `buildReview(section)` makes one cell per miss, appended after the last step, instead of one section with every item.
   - Recap: `buildRecap(section)` keeps its explain box and `post()`. Add the tally and takeaways, and move the source list in. "Go through it again" becomes Start over. "More practice" can stay as a quiet secondary.
   - Sources: `cites(ids)` ("Sources: [1], [3]") becomes superscripts plus an `<aside class="sn src">` per source, after the paragraph. CSS floats them into the margin when wide.
   - `paced`, `showPace()` and `lesson.pace`: `steps` is the growing page; `page` opens every cell from the start with no gating. The "Show the whole lesson" toggle goes; the fold does that job.
   - Ask calls the existing `askTutor(text)` with the step's title and state. After `post()` succeeds, it pins an asked note.
4. **Marks** (`src/page/chrome.js`): keep `ring` (the open step's number), `underline` (h1 and h2, now in `--accent`) and `tick` (trail marks). Drop `box` from buttons, because a filled shape is a clearer affordance. Drop `cross`. The fold's pile of sheets is two CSS box-shadows.
5. **Code** (`src/page/codeview.js`): gate Run on the guess, show the You/Python diff in the output band, and call `record(right, { guess, out })`.
6. **Schema** (`src/lesson/check.js`): nothing is required. Optional: `see: "<blockId>"` on quiz questions and practice problems, for the "↑ Step 5 has the same idea" link. `note.points` and `variants` as calm focus suggests.

## Trade-offs

- **Height in the chat.** At 640px the frames are 487-667px (median about 600px). Measured the same way, calm focus's are 437-762px (median about 575px). Notebook is 7-73px taller in seven frames, because the two trail lines and their spacing cost about 120px, and 95px shorter in the recap. The fold keeps it from growing with lesson length.
- **No fixed header when narrow.** The lesson name lives in the fold line and the count in the cell header. That saves 44px, but the name sits in a line that also holds marks, and someone who expects a title bar may miss it.
- **Busier.** There are more parts on screen: margin, rule, numbers, trail, marks. Calm focus is quieter and keeps attention on one task. Learners who are easily distracted may do better with calm focus.
- **More hand-drawn text.** Notes in Patrick Hand read slower and may be harder for some dyslexic readers. They are short and never the only copy of anything essential (sources are also in the recap, and the Review warning is also in the line's text and its amber mark).
- **Earlier answers are on the page.** That is good for reflection, but it could give answers away. Lines keep the right answer out until the miss is redone. Other leaks (a reopened worked solution) are still possible.
- **No Back button.** People used to Back must learn to reopen the line above. Alt+↑ and the chevrons help, but it is a new habit.
- **Long in a tab.** With the fold open, a finished 12-step lesson plus the recap is about 1,260px tall. The page has to scroll the open cell into view on every step.
- **Margin notes can drift.** Floated notes sit level with their paragraph, but when several pile up they push down below it. It is fine with one to three notes per cell, so cap them.
- **More to build.** The stepper is rewritten and every block type needs a summary line. Calm focus changes less code.
- **Who it suits**: self-paced learners who like a record of their own work, longer lessons where visible progress helps, and lessons opened in a tab, where the margin earns its space. Calm focus suits short chat sessions and people who want the least interface.
