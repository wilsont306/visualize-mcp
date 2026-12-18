# Lesson page redesign: the calm step player

Files here: `mockup.html` (static, self-contained; toggle 640/1000 and light/dark, or open with `?w=1000&t=dark`), `mockup-640.webp`, `mockup-1000.webp`, `mockup-640-dark.webp`, and `current-640.webp` (today's page at step 3, for comparison).

## Direction

Keep the effort of thinking (guess, retrieve, try). Remove every other kind of effort. Looking at `current-640.webp`, the effort that adds nothing:

- The step title appears three times ("Predict, then run" in the counter, the h2 and the kind label).
- Three paragraphs of meta text sit above the first step.
- **Run it to check** and **Next** look the same and are the same size, so it's unclear which comes next. Next works before you have guessed.
- All body text is in the handwriting face, which makes long reading slow.
- Sources and the tutor take up more of the screen than the step does.

The new direction is a **calm notebook**. Paper colour, the hand-drawn face for headings, diagrams and a few margin notes. Everything you read or type is in a plain UI face, and code is in monospace. Each screen has one job and one filled button.

Principles, each tied to a learning goal:

| Principle | Why |
|---|---|
| One filled button per screen, always bottom-right, and Enter presses it | There is always one obvious next action |
| A guess is needed before Run or Check is enabled | Prediction comes first and has to be done |
| One question per screen (quizzes and practice are split up) | Small chunks, less on screen |
| Feedback appears right under the attempt, in the same panel shape every time | Feedback is immediate and easy to read |
| "Need a hint?" shows before "Show solution". The solution unlocks after a hint or two tries | You get hints before the answer |
| Wrong is shown in amber with "Not yet", never in red | It should feel calm, not like a test |
| Misses come back as new questions in Review | Retrieval, not re-reading |
| The recap ends with you explaining it in your own words | The last step is generative work |

## Layout

The player is a vertical stack of three parts: **header**, **stage** and **action bar**.

**Narrow (iframe below 880px, typically 600-800px in Claude)**
- One column. Stage padding is 24px top and 20px sides, and text width is capped at `--measure: 62ch`.
- Target height for a step: **560px or less**, so the whole step and its button fit in one view of the chat. If a block runs longer than that, split it when authoring (see Notes).
- The iframe grows to fit its content, so the action bar sits directly under the stage. It is not sticky.

**Wide (880px or more, e.g. the lesson opened in a browser tab)**
- A 232px **outline rail** on the left lists every step with its state (done ✓, missed • in amber, current filled in accent). Clicking a row jumps to that step. This is the "show the whole lesson" view, and it replaces the old link.
- The stage has 32px/40px padding and keeps the same 62ch measure. In code steps, the code and its feedback sit side by side (`.split.two`).
- When the document is taller than the viewport, the action bar becomes `position: sticky; bottom: 0`.

**Before step 1.** The title, goal and level are shown on one start card ("12 steps · about 15 min · Start"). The "built by the AI from 3 sources" note moves into an ⓘ popover in the header, and the full source list moves to the Recap.

## Components

### Header (about 72px)
- Row 1 (32px): the lesson's short name (Patrick Hand, 20px, ellipsis), the count (`3 of 12`, 14px, tabular numbers, `--ink-3`), and an **Ask** pill (32px high, outline). Ask opens the tutor box as a bottom sheet, so it is reachable from any step instead of only at the end of the page.
- Row 2: the progress bar. There is one segment per step (flex 1, 6px high, 3px gap, radius 3). Colours: `done` is `--ink-3`, `miss` is `--notyet`, `now` is `--accent`, upcoming is `--line`. It uses `role="progressbar"` with `aria-valuenow`.
- During Review the count reads `Review 1 of 2`.

### Stage, the same anatomy for every block
1. **Eyebrow**: a chip (13px/600) giving the kind of action ("Read", "Predict", "Practice", "Check yourself", "Review"), plus a time hint. Chips for actions where you have to try something use `--accent-soft`.
2. **Heading**: the block title once, in Patrick Hand 28px, with a hand-drawn accent underline. Don't repeat it anywhere else.
3. **Content**: see below.
4. **Feedback panel**: `.fb` with padding 16px, radius 10px and a 1px tinted border. It contains an icon and a bold heading, then at most two short lines. Variants: `right`, `notyet` and `hint`. It uses `role="status"` so screen readers announce it.

### Action bar
- Height 44px controls, and a 1px top rule.
- **← Back** is quiet text on the left. It is hidden on step 1.
- Secondary actions (Skip, Show answer, Show solution, Edit and run) are quiet or outline buttons placed just left of the primary.
- **Primary**: filled `--accent`, at least 132px wide, 16px/600 text, with a `↵` key hint. Its label follows the state: `Run to check` → `Continue`, `Check` → `Try again` → `Continue`. While waiting for input it has `aria-disabled="true"` and stays focusable, and a short tooltip says what is missing ("Type a guess first").
- Below the 360px breakpoint, secondary actions collapse into a "More" menu.

### Block types
- **Note**: a 19px lead sentence, then at most 2 short paragraphs. Key rules show as numbered cards (`.rules`, hand-drawn numerals in accent). The note ends with "Up next: …". Authoring limit: 70 words. Longer notes are split at a sentence boundary into two steps. *Schema suggestion:* an optional `points: string[]` field to render as the cards.
- **Diagram**: unchanged and hand-drawn, full stage width, at most 320px tall in narrow layouts. Labels stay in the hand face. If the diagram comes with steps, the list sits below it in narrow layouts and beside it in wide ones.
- **Steps / cycle**: one stage is expanded at a time, and arrow keys move between stages. Cycle cards share one row in wide layouts and stack in narrow ones.
- **Compare**: a real table with 15px UI-face text, a sticky first column, and horizontal scroll inside a rounded container.
- **Flashcards**: one card at a time (240px tall). Space flips the card. After the back is shown, the buttons "Knew it" and "Not yet" replace Next, and "Not yet" cards go to Review.
- **Quiz**: one question per screen with a dot sub-progress ("Question 2 of 4"). Options are full-width rows at least 52px high, with letter keys A-D. Option text uses the mono face when it is code. Behaviour:
  - First wrong pick: that option is marked "your pick", the `why` for that option is shown, and the primary becomes **Try again**.
  - Second miss: the answer is shown and the step is queued for Review.
  - Order questions: drag plus ↑/↓ buttons.
  - Label questions: number pins on the diagram plus selects.
- **Practice**: like the quiz, but with an input (200px for numbers, using `inputmode`). Next to Check there is always a "Need a hint?" button. The solution unlocks after a hint or 2 tries and opens one line at a time ("Next line").
- **Code**: code shown with line numbers on `--sunk` in 15/1.65 monospace, with light syntax colouring.
  - *predict*: there is a "Your prediction" field, and Run is disabled until it has text. Feedback shows **You / Python** on two rows with the differing tokens marked.
  - *run*: shows the output panel.
  - *modify / make*: an editable area, plus "Need a hint?" and a solution that unlocks after the hint or one failed run. Python errors are shown with the last line in plain words first ("NameError: `totl` isn't defined. Check the spelling on line 4"), and the traceback is folded.
- **Algorithm**: bars and pseudocode side by side in wide layouts and stacked in narrow ones. Playback controls (◀ ▶ scrubber) form one row. "What happens next?" prompts use the quiz option style.
- **Rig / footage**: the canvas is at most 360px tall, with the scrubber directly under it. The camera reset is a ghost button over the canvas. Footage upload is a single drop zone with clear text: "Your clip (stays on your device)".

### States
| State | Look |
|---|---|
| Python loading | Pyodide starts loading when the lesson opens, not on the first Run. On the step, a 14px spinner shows "Getting Python ready… you can type your guess meanwhile". The primary stays disabled only if a guess exists and Python isn't ready yet. |
| Right | `--right-soft` panel with a ✓ and "Your prediction matched" or "Right". A margin note in hand 20px accent can name the specific success. |
| Wrong | `--notyet-soft` panel with "Not quite", the reason, and "We'll bring this back at the end". No shaking and no red. |
| Hint | `--info-soft` panel. The hint button disappears after it is used. |
| Solution | The same panel, numbered lines revealed one at a time. The step counts as "seen", not "right". |
| Review | Each miss comes back as a fresh question: the same question with options shuffled, or the code task with new values where the author provided `variants`. "Earlier you predicted `3 pear`" is shown small above it. Answering right removes it from the list. |
| Recap | Three stat tiles (steps, right first time, fixed in review), 3 takeaways with ✓, then the **explain it in your own words** prompt (hand 22px) with a textarea. **Send to tutor** is the primary, and Start over is quiet. Sources are folded in a `<details>`. |

## Typography

| Token | Value | Use |
|---|---|---|
| `--font-ui` | `system-ui, -apple-system, "Segoe UI", Inter, Roboto, sans-serif` | everything you read or type |
| `--font-hand` | Patrick Hand (inlined, as now) | lesson name, h2, diagram labels, margin notes, stat numbers |
| `--font-mono` | `ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace` | code, predictions, code-like options |
| sizes | xs 13 · sm 14 · body 17/1.55 · lead 19/1.5 · h2 28/1.15 (hand) · code 15/1.65 | |

Body text is never set in the hand face.

## Colour tokens

| Token | Light | Dark | Contrast |
|---|---|---|---|
| `--bg` | `#F6F3EA` | `#1B1D22` | |
| `--surface` | `#FFFDF8` | `#23262D` | |
| `--sunk` (code) | `#EFEBE1` | `#16181C` | |
| `--ink` | `#1F2430` | `#ECE8DF` | 14:1 / 13.8:1 |
| `--ink-2` | `#4A4F5C` | `#BDB8AD` | 7.4:1 / 7.7:1 |
| `--ink-3` | `#666A73` | `#A7A296` | 4.9:1 / 6.6:1 |
| `--line` / `--line-strong` | `#DED7C7` / `#938975` | `#353943` / `#707686` | strong: 3.4:1 / 3.3:1 on `--surface`, for input borders |
| `--accent` (primary) | `#B04A14`, white text | `#F0904F`, `#1B1D22` text | 5.5:1 / 7.1:1 |
| `--right` / soft | `#1A6E4C` / `#E3F2E9` | `#74D3A4` / `#1E3329` | 4.6:1+ |
| `--notyet` / soft | `#8A5200` / `#FBF0DC` | `#F2BB63` / `#3A3020` | 5.7:1 / 8.7:1 |
| `--info` / soft | `#2F5D9E` / `#E5EDF8` | `#8DB6F2` / `#1F2A3A` | 6:1 / 7.3:1 |

Rules for using these colours:
- Accent is reserved for "your move": the primary button, the current step, and the try-it chips.
- The existing idea colours (kinetic, potential and so on) stay inside diagrams only.
- Drop the paper-grain canvas behind text. Keep it only behind diagrams, if at all.
- **Dark mode**: follow the host first. MCP Apps passes `theme` in the host context, which should set `data-theme` on `<html>`. Fall back to `prefers-color-scheme`. Diagram ink and paper use the dark tokens too.

## Spacing and shape

- 4px scale: 4, 8, 12, 16, 20, 24, 32, 40.
- Radius: 6 for controls, 10 for cards and panels, 999 for chips.
- Controls are 44px high. Option rows are at least 52px.
- 16px between the parts of a block, 24px from the header to the content.
- Hand-drawn sketch boxes are no longer used on buttons, because a filled shape is a clearer affordance. They remain on diagrams and h2 underlines.

## Motion

- Step change: the new block fades and rises (opacity 0→1, translateY 6px→0, 160ms, `cubic-bezier(.2,.7,.2,1)`), using View Transitions where supported. The feedback panel rises 4px over 160ms. Diagram ink-in stays.
- Progress segments animate their colour over 200ms.
- Nothing loops except the loading spinner.
- Under `prefers-reduced-motion: reduce`, every transition becomes an instant swap, the spinner becomes a static "…", and the diagram draws fully at once.

## Accessibility

- **Keyboard**:
  - `Enter` presses the primary unless the focus is in a textarea or code editor, where `Ctrl/⌘+Enter` does it.
  - `Alt+←` goes Back.
  - `A`-`D` pick options and `H` shows the hint. Shortcuts are listed under a `?` button in the header.
  - Tab order: content, then secondary actions, then primary.
- **Focus**: a 3px `--focus` outline with 2px offset on everything (shown on the Review input in the mockup). On a step change, focus moves to the h2 (`tabindex="-1"`), and the live region announces "Step 4 of 12, Two names, one list".
- **Screen readers**:
  - Option groups are `radiogroup`s.
  - Feedback uses `role="status"`.
  - The progress bar has `aria-valuenow`, and the rail uses `aria-current="step"`.
  - Code blocks have `aria-label="Python code, 3 lines"`.
  - The You/Python diff is announced as text ("You wrote 3 pear; Python printed 4 pear").
- Colour is never the only signal: icons and "your pick" or "Not yet" text go with every colour, and missed rail dots also show "•".
- **Contrast**: every text token passes AA on its background (table above). Under `forced-colors`, panels keep their borders.
- **Touch**: targets are at least 44×44.

## Build notes

- This can be done in place in `lesson.html`, `lesson.js` and `chrome.js`:
  1. Replace the token block.
  2. Split quiz and practice into sub-steps inside the existing stepper.
  3. Move Sources into the recap and Ask into the header.
  4. Gate Run and Check on input.
  5. Start preloading Pyodide when the lesson starts.
- Schema additions are optional: `note.points`, and `variants` on code and quiz questions for Review.
