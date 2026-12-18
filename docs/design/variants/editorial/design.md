# Lesson page option: Quiet editorial

Files here: `mockup.html` (static, self-contained; toggle 640/800/1000 and light/dark, or open with `?w=1000&t=dark`), `mockup-640.webp`, `mockup-1000.webp` and `mockup-640-dark.webp`. The eight frames match calm focus (`../../mockup.html`) frame by frame: same lesson, same text, code, counts and states.

## How it differs from calm focus

Calm focus is a tidy notebook: a UI sans for reading, hand-drawn headings, cards and tinted panels. Quiet editorial is a page from a well-set textbook.

| | Calm focus | Quiet editorial |
|---|---|---|
| Reading face | system sans | Source Serif 4, 18px |
| Headings | Patrick Hand with a drawn underline | the same serif, semibold. No hand face anywhere |
| Hierarchy | cards, chips, tinted panels | hairline rules, tracked capitals, white space |
| Feedback | a filled, tinted panel | a 3px coloured rule and a label. No fill |
| Notes, sources, hint | inside the step, or folded away | **a margin column beside the line they belong to** |
| Left rail (wide) | "This lesson" with dots | a "Contents" list, like a book's |
| Progress | a bar of 12 segments | words ("Step 9 of 12 · 1 to review") over a hairline that fills |
| Primary button | burnt orange, rounded | oxblood, square, a tracked capital label |
| Margin notes | handwriting | italic |

The structural idea is the margin. From 760px wide, a 178px column on the right holds everything that is *about* the step rather than the step: sources, the italic note on what you did, the hint, "we'll bring this back", and a link to ask the tutor about this exact miss. Each note floats beside the line it belongs to, as in Tufte's books. Below 760px the same notes fold in under their paragraph as small numbered or italic notes. The main column only ever holds the lesson and your attempt.

## Direction

The lesson should read like a beautifully set short essay. Type does the work that boxes do in most apps. The calm comes from fewer shapes, not from softer colours.

The learning rules are the same as calm focus, and each has a typographic form here:

| Principle | How it looks here |
|---|---|
| One primary action per screen, and Enter presses it | One solid oxblood rectangle, bottom right of the text column, with a `↵` hint. No other control is filled |
| A guess comes before Run or Check | The primary is a dashed outline with grey text and stays focusable (`aria-disabled`). The reason is written beside it in italic: "Guess first", "Answer first" |
| Hint before solution | "Need a hint?" sits in the margin where the hint will appear. Taking it (or two tries) unlocks "Show solution" in the action bar |
| Wrong is "Not yet", in amber, with a reason | A 3px amber rule, the label NOT YET, your answer against Python's with the difference marked, then one sentence. No red, no shake, no score |
| Misses come back in Review | As fresh questions. What you said the first time is a margin note, out of the way of the new attempt |
| The recap ends in your own words | An italic prompt, a textarea, **Send to tutor**. The sources are listed in the margin, like a short bibliography |
| The tutor is always reachable | "Ask the tutor" in the running head on every step, plus a contextual link in the margin after a miss |

## Layout

The player is a stack of three parts: **running head**, **page** and **action bar**. The page has up to three columns.

**Narrow (below 760px; the usual 600-750px chat iframe)**
- One column. Page margin 32px. Text is capped at `--measure: 36rem` (576px, about 65 characters), and the action bar is capped to the same width, so the primary sits under the end of the text.
- Notes fold in under their paragraph: source notes as `¹ Title` in 14.5px, margin notes in italic, the hint set off by a blue rule.
- Frame heights at 640px: 619, 548, 614, 541, 608, 390, 548 and 789px (calm focus: 628, 529, 603, 544, 604, 437, 479, 762). Most steps fit about 560px plus the running head. The recap is the long one.

**Wide chat (760-879px)**
- The margin column opens: text column about 490px, then a 32px gutter, then 178px of notes. No Contents yet. The mockup's "800" button shows this.
- This uses the space a wide chat iframe already has, and it makes steps with notes shorter.

**Browser tab (880px and up)**
- Three columns: **Contents** (204px) | text (about 490px at 1000px) | margin (178px), with 32px gutters and 32px page margins. The action bar lines up with the text column.
- Contents lists every step with its number and state, so the whole lesson is always in view. Clicking a row goes to that step. It replaces today's "Show the whole lesson" link.
- When the page is taller than the window, the action bar becomes `position: sticky; bottom: 0` (as in calm focus).

**Before step 1.** A title page: the lesson title in 34px semibold, the goal as a lead paragraph, "12 steps · about 15 minutes · beginner" in tracked capitals, and **Start**. The "built by the AI from 3 sources" line becomes one italic margin note there, and the full source list moves to the Recap.

## Components

### Running head (about 64px)
- One row, like the head of a book page: the lesson name in tracked capitals (`--ink-2`), the count in words, and **Ask the tutor**.
- The count reads `Step 3 of 12`, `Step 9 of 12 · 1 to review`, `Review 1 of 2`, `Finished`. The step title is not repeated; the h2 says it.
- Under the row, a hairline the full width of the frame is the progress bar. It has 12 equal parts: done parts are a 2px `--ink-3` line, the current part a 3px `--accent` line, upcoming parts the 1px `--line` hairline. A missed step is a 2px `--notyet` line with a 5px amber dot above it, so the miss is a shape as well as a colour, and the count says it in words too. `role="progressbar"` with `aria-valuenow`.
- **Ask the tutor**: tracked capitals in a 1px `--line-strong` outline, 36px tall with a 44px hit area. It opens the existing tutor box as a sheet under the running head.

### Contents (880px and up)
- "CONTENTS" in tracked capitals over a hairline. Then one row per step: number (13px, `--ink-3`), title (14.5px serif), state.
- States: done shows a `✓`. Missed shows *redo* in amber italic. The current step is oxblood semibold with a 3px oxblood bar in the page margin, and `aria-current="step"`. Upcoming steps have no mark.
- Review and Recap appear under a second hairline with `§` as their number ("§ Review · 2 to redo").

### Page: the same anatomy for every block
1. **Eyebrow**: the kind of step in tracked capitals, a 22px rule, then an italic aside: "READ — about a minute", "PREDICT — then run", "CHECK YOURSELF — question 2 of 4". The kind is oxblood when you have to do something, grey when you only read.
2. **Heading**: the block title once, Source Serif 4 semibold 30px, tight tracking, balanced wrapping. No underline.
3. **Content**: see Block types.
4. **Feedback**: see below.
5. **Notes**: in the margin, or folded under their line.

### Notes (the margin)
- Source notes: an oxblood number, then the source title, 14.5px `--ink-2`. The marker in the text is a small oxblood superscript.
- Margin notes: italic, 14.5px, `--ink-2`. They say something about you or the step ("You counted the append. Nice.", "We'll bring this one back at the end, as a fresh question.").
- Hint: the label HINT in `--info`, then the hint, set off by a 3px `--info` rule.
- Tutor link: "Ask the tutor why →", underlined, 44px tall. It opens the tutor box pre-filled with the question and your answer, as today's per-question `ask` buttons do.
- Notes never stack on top of each other: each clears the one before it.

### Feedback
- One shape for every check: a 3px rule on the left (amber, green), 18px of space, a tracked-capital label (NOT YET, ✓ RIGHT), then at most two short lines. No fill and no border box. `role="status"`.
- For predictions, the label is followed by two rows, **You** and **Python**, in the mono face. The differing token is marked with a soft tint *and* a 2px underline. A right answer shows **Output** with the whole line marked in green.

### Action bar
- A hairline over it, the width of the text column. Controls are 44px tall.
- **← Back** on the left, in grey tracked capitals. Hidden on step 1, where the left side says "NEXT *A list and its indexes*" instead.
- Secondary actions (Skip, Edit and run, Show answer, Show solution, Start over) are tracked capitals with a hairline underline, just left of the primary.
- **Primary**: solid `--accent`, square (2px radius), at least 140px wide, tracked capitals in `--accent-ink`, with a `↵` key hint. Its label follows the state: `Run to check` → `Continue`, `Check` → `Try again` → `Continue`. Inactive, it is a dashed `--line-strong` outline with `--ink-3` text, and an italic reason sits beside it.

### Block types
- **Note**: a 20px lead, at most two short paragraphs. Key rules are a ruled, numbered list: a hairline above, hairlines between, oxblood numerals. Source notes in the margin. Same 70-word authoring limit and optional `note.points` as calm focus.
- **Diagram**: full text-column width. Labels switch from the hand face to Source Serif italic. The ink lines stay drawn, but the paper grain behind them goes.
- **Steps / cycle**: the step list is a ruled, numbered list like the note's. A step's `tip`, `mistake` and `why` become margin notes beside it (today they are an indented `.step-extra` paragraph).
- **Compare**: a book table: a 1.5px ink rule above the header, hairlines between rows, no vertical lines, no fills. Horizontal scroll inside the text column.
- **Flashcards**: one card at a time between two rules, the front in 22px serif. Space turns it. "Knew it" and "Not yet" replace Next; "Not yet" cards go to Review.
- **Quiz**: one question per screen; the question in 20px. Options are full-width ruled rows at least 52px tall, with a letter key in a small square, option text in mono when it is code. First wrong pick: the row keeps a 3px amber rule and the words *your pick*; the `why` for that option shows; the primary becomes **Try again**. A margin note says "One more try, then the answer shows". Second miss: the answer shows and the step goes to Review.
- **Practice**: like the quiz, with an answer line (a 200px field for numbers). "Need a hint?" is a margin link beside the field; the hint replaces it in place. The solution unlocks after the hint or two tries and opens one numbered line at a time.
- **Code**: a listing between rules, no box: a caption row ("PYTHON", "3 LINES"), a rule, line numbers hanging in the gutter, a lighter rule below. 16/1.7 Source Code Pro with light syntax colour (keywords oxblood, strings green, numbers plum, functions blue).
  - *predict*: a "Your prediction" field. Python's loading status is a margin note. Run waits for a guess.
  - *modify / make*: the editor, "Need a hint?" in the margin, the solution after a hint or a failed run. Python errors show the last line in plain words first, the traceback folded.
- **Algorithm, rig, footage**: unchanged inside; their captions and controls take the label and button styles above.

### States
| State | Look |
|---|---|
| Python loading | Starts when the lesson opens. On a code step, a margin note: a small ring and "*Getting Python ready. You can type your guess meanwhile.*" The primary waits only if a guess exists and Python is not ready. |
| Right | A green rule, "✓ RIGHT", the output marked in green, one line. An italic margin note can name the success. |
| Not yet | An amber rule, "NOT YET", You / Python with the difference marked, one reason. A margin note: it will come back, and "Ask the tutor why". |
| Hint | A blue rule and "HINT", in the margin beside the field. The "Need a hint?" link it replaces is gone. |
| Solution | Numbered lines, revealed one at a time, under a hairline. The step counts as seen, not right. |
| Review | Each miss as a fresh question. "Earlier you predicted `3 pear`" is an italic margin note. Contents shows "§ Review · 2 to redo". |
| Recap | One sentence for what you did ("All **12** steps done: **9** right the first time, and **2** more put right in review."), "KEEP THESE" as a ruled list, the italic own-words prompt and a textarea, **Send to tutor**. Sources in the margin (below 760px: one compact run of three entries at the end). |

## Typography

| Token | Value | Use |
|---|---|---|
| `--font-text` | Source Serif 4 400, 600, 400 italic (inlined, Latin), then `"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif` | everything you read, the labels and buttons |
| `--font-mono` | Source Code Pro 400 (inlined, Latin), then `ui-monospace, "SF Mono", Menlo, Consolas, monospace` | code, predictions, code-like options |
| sizes | label 12.5/600 capitals +0.12em · note 14.5/1.5 · small 15 · body 18/1.6 · lead 20/1.5 · question 20 · h2 30/1.15 · code 16/1.7 | |

- Four faces in total. Source Serif 4 and Source Code Pro are one family (Adobe's Source), so the serif and the mono sit well together.
- The Fontsource Latin subset has no true small caps (`smcp`) and no old-style figures. Labels are therefore real capitals at 12.5px with 0.12em tracking, which is how browsers fake small caps anyway, but heavier and more even. Figures are lining and tabular in counts.
- Capitals are used only for labels of one to three words. Anything longer is sentence case.
- Italic is the voice of the margin and of asides ("then run", "your pick", "Guess first").

## Colour tokens

Contrast is measured against `--bg` unless the row says otherwise. All tokens are solid colours.

| Token | Light | Dark | Contrast (light / dark) |
|---|---|---|---|
| `--bg` | `#FAF7F1` warm white paper | `#1B1A18` | |
| `--surface` (fields) | `#FFFEFA` | `#23211E` | |
| `--sunk` (hover, read-only) | `#F1ECE2` | `#141311` | |
| `--ink` | `#1C1A17` | `#EEE9DF` | 16.2 / 14.4; on `--sunk` 14.7 / 15.3 |
| `--ink-2` | `#48443D` | `#C8C1B4` | 9.1 / 9.7; on `--sunk` 8.2 / 10.4 |
| `--ink-3` | `#6A655C` | `#A39C8F` | 5.4 / 6.4; on `--surface` 5.7 / 5.9; on `--sunk` 4.9 / 6.8 |
| `--line` (dividers only) | `#E3DDD1` | `#37342F` | 1.3 / 1.4, decorative |
| `--line-strong` (field borders, inactive primary) | `#8C8578` | `#7C7569` | on `--surface` 3.6 / 3.5; on `--bg` 3.4 / 3.8 |
| `--accent` (oxblood) | `#7A2232` | `#D99A8F` | 9.3 / 7.4; on `--surface` 9.9 / 6.9 |
| `--accent-ink` (on the primary) | `#FFFFFF` | `#1B1A18` | on `--accent` 10.0 / 7.4 |
| `--accent-soft` | `#F4E5E5` | `#3A2624` | text selection only |
| `--right` / `--right-soft` | `#24613D` / `#E6F0E7` | `#8FCCA3` / `#1D2B21` | on soft 6.3 / 8.0; on bg 6.9 / 9.4 |
| `--notyet` / `--notyet-soft` | `#875100` / `#FAEED6` | `#E8B866` / `#33291A` | on soft 5.7 / 7.8; on bg 6.1 / 9.5 |
| `--info` / `--info-soft` | `#2A4F80` / `#E6ECF5` | `#9EBBE5` / `#1E2632` | on soft 7.0 / 7.8; on bg 7.8 / 8.9 |
| `--focus` | `#2A4F80` | `#9EBBE5` | 7.8 / 8.9; on `--surface` 8.2 / 8.2 |
| code: keyword, string, number, function | `#7A2232`, `#2D6440`, `#74376F`, `#2A4F80` | `#D99A8F`, `#9ACFA9`, `#D6A7D2`, `#9EBBE5` | all 6.5 or more / 7.4 or more |

The shared check (`check.mjs`) passes in all four views; the lowest text pair is 5.41:1 in light and 5.9:1 in dark. Calm focus's `--line-strong` was about 1.9:1 on its surface; this one is 3.6:1.

Rules for using these colours:
- Oxblood is the rubric: the primary, the current step, the try-it eyebrows, note numbers and reference marks. Nothing else.
- Amber, green and blue only ever appear as a rule, a label, a mark or a dot, never as a panel fill. The soft tokens tint only the marked token in a diff.
- In dark mode the oxblood lightens to a dusty terracotta (`#D99A8F`) with dark text on the button, because a deep red cannot pass on a dark page.
- The diagrams' idea colours (kinetic, potential and so on) stay inside diagrams.
- Dark mode follows the host's `theme` first, then `prefers-color-scheme`, as in calm focus.

## Spacing and shape

- Page margin 32px. Text measure 576px. Gutter 32px. Contents 204px. Margin column 178px.
- Vertical rhythm from the 18/1.6 body: 14px after a paragraph, 16px after a heading, 18px around feedback and listings.
- Radius: 2px on fields and buttons, nothing else is rounded. The frame itself has no inner cards.
- Controls are 44px tall; option rows at least 52px; Contents rows 32px.
- Rules: `--line` 1px between things; `--line-strong` 1px over a code listing and around fields; 3px coloured rules for feedback, hints and your pick; a 3px oxblood bar for the current step.

## Motion

- Step change: a 150ms crossfade, no movement. A page turn, not a slide.
- Feedback: its rule and text are revealed top to bottom over 220ms (`clip-path`), like ink running down the rule. Nothing bounces.
- Progress: the hairline part changes colour over 200ms.
- Nothing loops except the small loading ring.
- Under `prefers-reduced-motion: reduce`, everything is an instant swap and the ring stands still.

## Accessibility

- **Keyboard**: as calm focus. `Enter` presses the primary (in a textarea or the code editor, `Ctrl/⌘+Enter`). `Alt+←` goes Back. `A`-`D` pick options, `H` takes the hint. Tab order: content, margin notes, secondary actions, primary.
- **Focus**: a 2px `--focus` outline 3px outside every control (shown on the Review field). Focus moves to the h2 on a step change, and the live region says "Step 4 of 12, Two names, one list".
- **Screen readers**: notes are `role="note"` and come right after the text they belong to in the DOM, so the reading order is the narrow order at every width. Feedback and the hint are `role="status"`. Options are a `radiogroup`. The progress bar has `aria-valuenow`; Contents uses `aria-current="step"` and says "missed, comes back in Review" in hidden text. Code listings are figures labelled "Python code, 3 lines". The decorative `§` and `↵` are hidden.
- **Colour is never the only signal**: every state has words (NOT YET, ✓ RIGHT, HINT, *your pick*, *redo*, "1 to review") and a shape (rules, the dot over a missed step, underlined diff marks).
- **Contrast**: every text token passes AA on the backgrounds it sits on (table above). Field borders and the inactive primary's dashed outline are 3.4:1 or more.
- **Touch**: buttons and options are at least 44px (Ask the tutor has a 44px hit area round a 36px outline). Contents rows are 32px, which meets WCAG 2.2's 24px minimum but not the 44px goal; see Trade-offs.
- **Forced colours**: the feedback rules are borders, so they survive. The primary gets a 2px `ButtonText` border. The progress parts opt out of forced colours so they stay visible.

## Build notes

This fits the existing page. The changes, by file:

1. **`src/page/lesson.html`**: replace the notebook styles.
   - The `:root` block gets the token set above, light and dark, plus `--font-text` and `--font-mono`. `palette.js`'s `cssTokens()` (injected at `<!--TOKENS-->`) stays only for the diagram idea colours.
   - `body` changes from `var(--font-hand)` to `var(--font-text)`. Remove `#paper`. The `.code-out::before` "Output" label drops the hand face.
   - Swap the media queries the mockup writes as container queries: `@media (min-width: 760px)` for the margin (the page already uses 760px for `.algo`) and `(min-width: 880px)` for Contents.
   - Margin CSS, as in the mockup: `.side` is a block below 760px; from 760px the block gets `padding-right: calc(var(--side-w) + var(--gut))` and `.side` floats right with an equal negative right margin and `clear: right`.
2. **Fonts: `src/page.js`, `src/page/font.js`, `package.json`**. `page.js` reads one woff2 (`FONT`, Patrick Hand). It would read four, from new `@fontsource/source-serif-4` and `@fontsource/source-code-pro` dependencies, and pass them to `start()` as a list. `loadFont` loops `new FontFace(family, bytes, { weight, style })`. Inlined, that is about 95 KB of base64 against Patrick Hand's 32 KB. Add their OFL notice next to the existing one in `page.js`.
3. **`src/page/doodle.js`**: diagram labels use the serif italic. Update `textWidth()`, which measures with `"Patrick Hand"` and falls back to a 0.42 width factor, and the `.doodle text` rule in `lesson.html`.
4. **`src/page/chrome.js` and `src/page/paper.js`**: no longer used. Remove `data-sketch` from the `button()` helpers in `lesson.js` and `codeview.js`, the `ring` on choices and the `tick`/`cross` `mark()` in `lesson.js` (the words replace them), and drop `createChrome`, `createPaper` and their imports. The page's module list gets smaller.
5. **Running head, `lesson.html` and `go()` in `lesson.js`**. `nav#stepper` becomes the running head. `#step-count` loses its "· title" suffix and gains "· N to review" from `outcomes`. `#step-dots` becomes the 12-part hairline with `done`, `miss` and `now` classes. The `details#tutor` box at the bottom of the page is opened from an Ask button in the head.
6. **Contents, `setUpSteps()` and `go()`**. Build `nav.rail` from `steps` (titles already there). `go()` sets `aria-current` and marks done or *redo* from `outcomes`. It replaces `#step-mode` ("Show the whole lesson") and `showPace()`'s whole-lesson mode.
7. **Notes, `lesson.js` and `codeview.js`**.
   - `cites(ids)` returns `.side` notes (number and source title from `brief.sources`) instead of the `p.cites` "Sources: [1]" line, appended to the block's first paragraph. The schema cites per block, so a note sits beside the first paragraph. Per-sentence markers, as in frame 1, need the model to write `[1]` in the text for `rich()` to turn into a marker; that is optional.
   - `stepsBlock()`: `tip`, `mistake`, `why` become `.side.mn` notes.
   - `practiceItem()` and `codeBlock()`: `hintText` becomes `.side.hint` after the field; the "Show a hint" button becomes the margin link. Today `codeview.js` shows the hint only after a miss; this option offers it from the start, like practice.
   - The `ask` buttons in `optionQuestion()`, `practiceItem()` and `codeBlock()` become the `.tutor-link` inside the feedback's note. `askTutor()` already pre-fills the box.
8. **Feedback**: `.verdict` content becomes `.fb.notyet` or `.fb.right` with a `.fb-h` label. For predictions, `codeBlock()` builds the You / Python rows; it needs a small token diff next to `samePrediction()` in `python.js`.
9. **One primary**: `#stepnav` becomes the action bar. Each block gives the stepper its current action (`{ label, ready, act }`): predict is "Run to check" until run, then "Continue". `#step-next` shows it, with `aria-disabled` and the italic reason until `ready()`. The block-level Check and Run buttons move into it, and their secondaries into the bar.
10. **Python preloading**: `runPython` is made lazily in `codeView`. Create it in `setUpSteps()` when the lesson has a code block, and show the loading margin note.
11. **Review and recap, `buildReview()` and `buildRecap()`**.
    - Review today re-asks quiz and practice items only. Add code predictions (with optional `variants` for fresh values, as calm focus suggests).
    - Keep what was said the first time: `codeView`'s `record` drops the `detail` that `codeview.js` passes. Store it in `noteOutcome()` for the "Earlier you predicted" note.
    - The recap's `lines` list becomes one sentence from the same counts. "Keep these" needs a source (`note.points` or a `takeaways` field); without one it is left out.
    - `#sources` moves into the recap as `.side.srcs`.
12. **Before step 1**: the `header` (`.title` with its sketch underline, `#goal`, `#meta`) becomes the title page described in Layout.

Schema additions stay optional, and they are the same as calm focus: `note.points` and `variants`.

## Trade-offs

**What it is worse at**
- **Warmth.** The hand-drawn notebook was the product's personality. Without it the page can feel like homework, and some learners will find it serious or academic. Calm focus keeps more charm.
- **Noticing feedback.** A rule and a label are quieter than a filled panel. Someone skimming could miss a "Not yet". The diff marks and the label help, but calm focus's panel is louder.
- **Spotting secondary actions.** Underlined capitals ("SHOW ANSWER") read less like buttons than outlined ones. Long capital labels are also slower to read, so they must stay short.
- **The margin is out of the way, on purpose.** In wide layouts notes are 200-300px from where the eyes are. A hint or a "we'll bring this back" can go unread. Between 760 and 879px the text column narrows to about 490px to make room.
- **Serif on screen.** Source Serif 4 is drawn for screens, but at 14.5px on low-density Windows displays it is less crisp than a system sans.
- **Weight.** About 63 KB more inlined font than today.
- **Contents rows are 32px**, under the 44px touch goal. At 44px the 13-row list would be about 570px tall. It only appears from 880px wide, which is mostly a mouse.

**Who it suits**
Adults and self-directed learners, reading-heavy topics (concepts, history, explanations of code), and people who open the lesson in a browser tab and want to see the whole lesson. Less suited to children, or to people who expect a game.

**Risks**
- Floated notes can crowd. If a step has several notes close together, each clears the last and drifts down from its line. Authoring limit: at most two notes per step.
- Diagrams keep their hand-drawn lines on a serif page. That mix may need its own pass (straighter lines) later.
- The dark-mode accent is a dusty terracotta. On some screens it may read as pink.
- The labels are capitals standing in for small caps, because the Fontsource subset has no `smcp`. True small caps would need a different font file, at a size cost.
