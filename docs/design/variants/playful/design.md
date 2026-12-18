# Lesson page option: Playful path

Files here: `mockup.html` (static, self-contained; toggle 640/1000 and light/dark, or open with `?w=1000&t=dark`), `mockup-640.webp`, `mockup-1000.webp` and `mockup-640-dark.webp`. The mockup shows the same eight frames, lesson and states as calm focus (`../../mockup.html`), so the two can be compared frame by frame.

## How it differs from calm focus

Both options keep the same learning rules. They differ in feel and in three structural ideas.

| | Calm focus | Playful path |
|---|---|---|
| Feel | A quiet paper notebook. Plain UI face, Patrick Hand for headings. | Friendly and bright. Nunito everywhere, rounded shapes, chunky buttons with a pressed edge. |
| Progress | A segmented bar in the header. A text outline rail in wide layouts. | **A path of stepping stones** ending in a flag. Across the top in narrow layouts; a winding trail with step names down the left in wide layouts. It is one list that moves, not two widgets. |
| Feedback | A flat tinted panel. | **A speech bubble from a small pebble.** The pebble's face matches the moment (curious, pleased, thinking). The bubble has the same shape for every check. |
| Locked primary | Greyed out, with a tooltip. | Greyed out, with the reason written beside it ("Type a guess first"). |
| Review | The bar shows amber segments. | **The path walks back**: the missed stone becomes the big one again, in amber, until you get it. |
| Recap | Three stat tiles. | Three stickers for what you actually did, and the explain-it task in its own violet panel. |
| Ground | Paper colour everywhere. | The path sits on a lilac ground; each step is a white sheet laid on it. |

## Direction

This option is for learners who are younger, new, or unsure of themselves. A plain, serious page can feel like a test to them. A friendly page lowers that fear, so they try more and guess more. Guessing is the point of the product.

The risk is the other way: cute can feel like a toy, and rewards can turn into points chasing. So the playfulness lives in shape, colour and a few small moments. It never lives in scores, streaks, lives or timers.

Principles, each tied to a learning goal:

| Principle | Why |
|---|---|
| Progress is a path you walk, with a flag at the end | The lesson feels finite and doable. You can see how far you have come. |
| Missed stones stay on the path in amber with a dot, and the path walks back to them in Review | Misses are part of the route, not failures. They come back as retrieval. |
| Feedback comes from one small character, in the same bubble every time | A kind voice makes "Not yet" easier to hear. The same shape makes it fast to read. |
| "Not yet" first says what was right, then what differs | Learners keep the part they got right and fix one thing. |
| The right answer is named in words ("You counted the item that `append` added") | Specific praise tells you what to repeat. Generic praise does not. |
| A locked button says why it is locked | No guessing about what the page wants. |
| Stickers only for things that happened, never for speed or streaks | Gentle celebration without points or pressure. |
| The recap ends with explaining it in your own words | The last step is generative work. |

## Layout

The player is one grid with four parts: **header**, **path**, **sheet** (the step) and **action bar** (the bottom of the sheet). Only the grid areas change between narrow and wide.

**Narrow (iframe below 880px, typically 600-800px in Claude)**
- Rows: header (58px), path (52px), sheet. The path is a horizontal trail of 12 stones and a flag.
- The sheet is white with a 24px top radius and a 2px top rule. It reads as a card laid on the lilac ground.
- Stage padding is 20px. Text width is capped at `--measure: 62ch`.
- Measured at 640px: steps are 479-645px tall in total, with stages of 297-463px. The recap is the one long screen (803px; stage 621px, the same as calm focus's recap stage). If an authored block runs past 560px, split it.
- The action bar sits directly under the stage. It is not sticky, because the iframe grows to fit.

**Wide (880px or more, e.g. the lesson opened in a browser tab)**
- Columns: path (276px) and sheet. The header spans both. The sheet gets a 24px top-left radius.
- The path becomes a vertical trail: 34px rows, stones zig-zag 14px left and right, step names beside them. This is the "whole lesson" view, and it replaces the old "Show the whole lesson" link.
- The stage has 32px padding. Content goes side by side where it helps: code beside your guess, code beside the feedback bubble, quiz options beside the bubble, the three rules as three cards, and in the recap the rules beside the explain-it panel.
- In split layouts the pebble sits above its bubble, and the tail points up, so the bubble keeps the full column width.
- At 1000px most frames are 566px tall. The trail sets the height, and the action bar sits at the bottom of the sheet.
- When the page is taller than the viewport, the action bar becomes `position: sticky; bottom: 0`.

**Before step 1.** As in calm focus: one start card with title, goal, level and "12 steps · about 15 min · Start". The path is shown on it, all stones empty, so the learner sees the whole route first.

## Components

### Header (58px)
- A small pebble mark (26×24, eyes only), the lesson's short name (Nunito 800, 17px; 19px wide, ellipsis), the count (`Step 3 of 12`, 14px/700, tabular numbers, `--ink-3`) and an **Ask** pill.
- Ask is a secondary chunky button: 44px high, fully rounded, a speech-bubble icon in accent. It opens the tutor as a bottom sheet from any step.
- The count reads `Review 1 of 2` in Review and `Finished` on the recap.

### The path
- One `<nav aria-label="Lesson path">` holding an `<ol>`: twelve steps and a flag (`Review and recap`). Each `<li>` has a stone and the step name. In narrow layouts the names are visually hidden but still read by screen readers.
- **Stones** are 22px with a 2px border and a slightly uneven radius, three variants in turn, so they look like pebbles rather than dots.

| State | Look | Not by colour alone |
|---|---|---|
| ahead | `--surface` fill, `--line-strong` border, the step number in `--ink-3` | number |
| done | `--accent-soft` fill, `--accent` border | ✓ |
| missed | `--notyet-soft` fill, `--notyet` border | • and, wide, a "redo" tag |
| current | 32px, solid `--accent`, number in `--accent-ink`, a 3px pressed edge and a 5px `--halo` ring | size and ring |
| current in Review | 32px, `--notyet-soft` fill, 3px `--notyet` rim, `--notyet-halo` ring | size, number, "now" tag |
| flag | rounded square with a flag icon; solid accent and bigger when it is the recap | icon |

- **The line between stones** is drawn in one SVG behind the list. The part you have walked is a solid 3px `--accent` line. The part ahead is a dotted `--line-strong` line (round caps, `0 7` dashes). It uses `vector-effect: non-scaling-stroke`, so it stays 3px at any width.
- Narrow geometry: 13 equal grid cells, each at least 44px tall. Stones alternate 4px up and down, so the line waves. The SVG uses `viewBox="0 0 130 44"` with `preserveAspectRatio="none"`; stone centres are at x = 5 + 10i.
- Wide geometry: 34px rows; stone centres alternate between x = 20 and x = 34. The current row's name sits on a pill (`--accent-soft`, or `--notyet-soft` in Review).
- Walked stones and the current one are buttons: clicking one jumps back to it. Stones ahead are not buttons, since the path is walked in order. Skip on the step moves on.

### Stage: the same anatomy for every block
1. **Eyebrow**: a chip (28px high, 13px/800, an icon) naming the action: Read (`--info-soft`), Predict, Check yourself, Practice, Review (`--accent-soft`: "your move"), Recap (`--right-soft`). Then a time hint or sub-progress in 13px `--ink-3`.
2. **Heading**: the block title once, Nunito 800 28px, tight tracking, balanced wrapping. No underline.
3. **Content**: see Block types.
4. **Feedback bubble**: see below.

Sub-progress inside a block (quiz questions, practice problems) uses **mini stones** in the eyebrow row: 12px; answered is solid accent; current is 16px with a halo; ahead is hollow. "Question 2 of 4" follows as text.

### Feedback: the pebble and its bubble
- A 50×45 pebble (lilac `--pebble`, dark outline) and a bubble with a tail pointing at it. The whole thing has `role="status"`.
- Bubble: 2px border, 18px radius, 12px/16px padding. Heading 17px/800 with an icon, then at most two short lines.
- Variants:
  - **Not yet**: `--notyet-soft` fill, a half-filled circle icon ("partway"), pebble face *curious*.
  - **Right**: `--right-soft` fill, a ✓, pebble face *pleased* (closed eyes, small smile, cheeks), and three small sparkles drawn once at the corner.
  - **Hint**: `--info-soft` fill, a bulb icon, pebble face *idea* (three short rays above it).
- A You / Python diff sits in a white inset inside the bubble. The differing tokens are marked amber; the matching tokens are marked green.
- The pebble only appears with feedback. It never comments on reading, never cheers on its own, and never appears twice on a screen.

### Action bar
- 2px top rule, 10px/16px padding, controls 44px high.
- **Back** is quiet text with a chevron, on the left. It is hidden on step 1; there, the bar says "Up next: a list and its indexes" instead.
- Secondary actions (Skip, Show answer, Show solution, Edit and run, Start over) are quiet text or white chunky buttons just left of the primary.
- **Primary**: filled `--accent`, 14px radius, at least 140px wide, 16px/800, a `↵` key hint, and a 4px `--accent-edge` bottom edge. Pressed, it moves down 3px and the edge shrinks to 1px.
- **Locked primary**: `--sunk` fill, `--ink-3` text, a flat `--line` edge, `aria-disabled="true"`, still focusable. A lock icon and the reason ("Type a guess first", "Type an answer first") sit beside it and are linked with `aria-describedby`.
- Below 480px the reason moves above the bar; below 360px the secondary actions fold into a "More" menu.

### Block types
- **Note**: a 19px lead, then at most two short paragraphs. Key rules show as cards (`.rules`): white, 2px `--line` border, a 3px `--edge` bottom, each with a numbered stone in a pop colour (violet, sky, mint) with dark ink. Three columns in wide layouts. Authoring limit: 70 words. *Schema suggestion:* `note.points: string[]`, as in calm focus.
- **Diagram**: unchanged hand-drawn lines from `doodle.js`, full stage width, at most 320px tall in narrow layouts. Labels move to Nunito 700 so the page has one voice.
- **Steps / cycle**: one stage open at a time, arrow keys move between them. The step list uses the mini-stone style for its numbers.
- **Compare**: a real table, 15px, a sticky first column, rounded scroll container.
- **Flashcards**: one card at a time (240px tall, 20px radius, a 4px edge). Space flips it. After the back is shown, "Knew it" and "Not yet" replace Next; "Not yet" cards go to Review.
- **Quiz**: one question per screen. Options are chunky cards (at least 52px high, 16px radius, 3px edge) with a letter key. Code options use the mono face.
  - First wrong pick: the card turns amber with "• your pick", the reason for that pick comes in the bubble, and the primary becomes **Try again**.
  - Second miss: the answer is shown and the step goes on the review list.
  - Order questions: drag plus ↑/↓ buttons. Label questions: number pins on the diagram plus selects.
- **Practice**: like the quiz, with an input (200px for numbers, `inputmode`). "Need a hint?" is beside Check from the start. The solution unlocks after a hint or two tries and opens one line at a time.
- **Code**: code on `--sunk` with a small "Python" tab, line numbers, 15/1.65 monospace, light syntax colours.
  - *predict*: a "Your guess" field; Run is locked until it has text. Feedback is the bubble with the You / Python diff.
  - *run*: the output panel.
  - *modify / make*: an editable area, "Need a hint?", and a solution that unlocks after the hint or one failed run. Errors show the last line in plain words first; the traceback is folded.
- **Algorithm**: bars and pseudocode side by side in wide layouts, stacked in narrow ones. "What happens next?" prompts use the option cards.
- **Rig / footage**: canvas at most 360px tall, scrubber under it, rounded 16px. Footage upload is one drop zone: "Your clip (stays on your device)".

### States
| State | Look |
|---|---|
| Python loading | Pyodide loads from step 1. On a code step, a small ring spinner says "Getting Python ready… you can type your guess meanwhile". The primary stays locked only if a guess exists and Python is not ready. |
| Right | Green bubble, pleased pebble, a heading that quotes the output ("Spot on: it prints `4 pear`") and one bold line naming what you did right. |
| Not yet | Amber bubble, curious pebble. The heading names the part that was right ("Not yet: `pear` was right, the count wasn't"), then the diff, the reason, and "We'll bring this one back at the end". No red, no shaking. |
| Hint | Blue bubble, pebble with an idea. The hint button disappears once used. |
| Solution | The same bubble shape in blue, lines revealed one at a time. The step counts as "seen", not "right". |
| Review | The path walks back: the missed stone is current, in amber. A fresh question (shuffled options, or `variants` where authored). "Earlier you predicted `3 pear` here" is shown small with a ↺. Getting it right turns the stone ✓ and moves to the next amber stone, then the flag. |
| Recap | The flag is current. Three stickers on a lilac strip: "12 steps walked", "9 right first time", "2 fixed in review". Then "Keep these" with ✓ stones, then the explain-it panel (`--accent-soft`, 20px radius) with the prompt in 19px/800, a textarea and "The tutor in your chat will read it and reply." **Send to tutor** is the primary; Start over is quiet. Sources are folded in a `<details>`. |

**Sticker rules.** A sticker appears only for something that happened in this lesson: steps walked, right first time, fixed in review, wrote code that ran (a make block passed), or explained it (after sending). No sticker shows a zero. Nothing carries over between lessons, and nothing is compared with anyone else.

## Typography

| Token | Value | Use |
|---|---|---|
| `--font-ui` | `"Nunito", ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | everything you read or type, headings, diagram labels |
| `--font-mono` | `ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace` | code, guesses, code-like options |
| weights | 400 body · 700 labels, meta · 800 headings, buttons, chips | three inlined faces, Latin subset, about 64 KB of base64 together |
| sizes | xs 13 · sm 14 · body 17/1.55 · lead 19/1.5 · bubble heading 17/1.35 · h2 28/1.15 · code 15/1.65 | |

Nunito's round terminals carry the friendliness, so the layout does not need a second display face. Inline `code` never wraps inside a chip.

## Colour tokens

| Token | Light | Dark | Contrast (light / dark) |
|---|---|---|---|
| `--bg` | `#F5F2FD` lilac | `#15122A` | |
| `--surface` (sheet, cards) | `#FFFFFF` | `#201C3A` | |
| `--sunk` (code, locked) | `#EEEAF8` | `#0F0D20` | |
| `--ink` | `#1E1A33` | `#F4F1FF` | 16.8 / 14.6 on surface; 14.2 / 17.2 on sunk |
| `--ink-2` | `#47425D` | `#CBC5E8` | 9.5 / 9.8 on surface |
| `--ink-3` | `#5F5A75` | `#A9A2CB` | 6.6 / 6.8 on surface; 5.9 / 7.6 on bg |
| `--line` | `#E1DBF0` | `#352F5C` | decorative card borders only |
| `--line-strong` | `#8C84A8` | `#7C73AC` | 3.5 / 3.8 on surface; 3.2 / 4.3 on bg (inputs, empty stones) |
| `--accent` | `#5F36D9` | `#A98CFF` | 7.0 / 6.1 as text on surface |
| `--accent-ink` | `#FFFFFF` | `#15122A` | 7.0 / 6.8 on accent |
| `--accent-soft` | `#ECE6FF` | `#30285E` | accent on it 5.7 / 5.0 |
| `--right` / `--right-soft` | `#0D7049` / `#DDF5E9` | `#62DDA8` / `#143A2F` | 5.3 / 7.4 |
| `--notyet` / `--notyet-soft` | `#8A4D00` / `#FFF0D1` | `#FFC45E` / `#46310B` | 5.9 / 7.8 |
| `--info` / `--info-soft` | `#1D5FBF` / `#E3EEFF` | `#80C0FF` / `#162D4E` | 5.2 / 7.2 |
| `--focus` | `#0A66D8` | `#7FD4FF` | 4.9 / 11.1 on bg; 5.4 / 9.9 on surface |

Extra tokens: `--accent-edge` (`#3F1FA6` / `#6A4FD6`, the primary's pressed edge), `--edge` (`#D9D2EC` / `#0B0918`, card bottoms), `--halo` and `--notyet-halo` (rings round the current stone), `--pop-violet #B9A3FF`, `--pop-sky #8CCBFF`, `--pop-mint #7DE3B5` (stickers and rule stones, the same in both themes, always with `--pop-ink #1E1A33` text at 7.8:1 or more), `--pebble`, `--pebble-line`, `--sticker-rim`, and `--code-kw/str/num/fn` (5.2:1 or more on `--sunk` in light, 9.9:1 or more in dark).

Rules for using these colours:
- Violet means "you": your move (primary, try chips, current stone) and your walked path. Amber means only "not yet". Green means only "right" or "done well". Blue means hints and reading.
- No red anywhere. The pop colours carry no meaning; they are only for stickers and numbered stones.
- Dark mode keeps the same pop colours, so stickers, stones and the pebble stay bright on the deep indigo ground. It follows the host's `theme` first, then `prefers-color-scheme`.
- The diagram idea colours (kinetic, potential and so on) stay inside diagrams.

## Spacing and shape

- 4px scale: 4, 8, 12, 16, 20, 24, 32, 40.
- Radius: 6 for inline code, 10 for keys, 14 for buttons and inputs, 16 for cards and options, 18 for bubbles, 20 for panels, 24 for the sheet, 999 for chips and Ask. Stones use uneven radii (`52% 48% 50% 50% / 56% 52% 48% 44%` and two variants).
- Chunky depth comes from a solid bottom edge, not a blur: 4px on the primary, 3px on secondary buttons, cards and options. No drop shadows inside the sheet, except under stickers.
- Controls are 44px high; option cards at least 52px; trail cells at least 44px tall. Inputs are 48px, with a 3px inset top shadow so they read as a slot.
- 12px from eyebrow to heading, 16px between parts of a block, 20px stage padding (32px wide).

## Motion

- Step change: the new block fades in and slides 12px from the right (180ms, `cubic-bezier(.2,.7,.2,1)`). At the same time the walked line grows to the next stone (300ms, a stroke-dashoffset tween) and the new current stone pops from 85% to 100% with a slight overshoot (`cubic-bezier(.3,1.4,.5,1)`, 220ms).
- Feedback: the bubble pops from 96% (180ms, same overshoot) and the pebble hops once by 4px (260ms). The three sparkles on a right answer fade in once.
- Recap: the stickers land one by one, each settling from 90% to its tilt (200ms, 80ms apart).
- Pressing a chunky button moves it down 3px with no transition.
- Nothing loops except the loading spinner.
- Under `prefers-reduced-motion: reduce`, every transition is an instant swap. The line and stones simply change, the pebble does not hop, the stickers appear in place, and the spinner becomes a static "…".

## Accessibility

- **Keyboard**: `Enter` presses the primary, except in a textarea or code editor, where `Ctrl/⌘+Enter` does. `Alt+←` goes Back. `A`-`D` pick options and `H` shows the hint. Shortcuts are listed under a `?` in the header. Tab order: path (walked stones), content, secondary actions, primary.
- **Focus**: a 3px `--focus` outline with 2px offset on everything (the mockup shows it on the Review guess). On a step change focus moves to the h2 (`tabindex="-1"`), and the live region says "Step 4 of 12, Two names, one list".
- **Screen readers**:
  - The path is a `nav` with an `ol`. Every stone has its step name and state as text ("Predict, then run, missed: comes back in review"). The current one has `aria-current="step"`.
  - The stones, pebble, sparkles and sticker icons are `aria-hidden`.
  - Option groups are `radiogroup`s. The bubble is `role="status"` and is read as plain text ("Not yet: pear was right, the count wasn't. You wrote 3 pear; Python printed 4 pear…").
  - A locked primary has `aria-disabled="true"` and `aria-describedby` pointing at its reason.
  - Stickers are a list labelled "What you did".
- **Not by colour alone**: ✓, •, numbers and stone size on the path; "your pick", "Not yet", "Spot on" and "Hint" in words with distinct icons; "redo" and "now" tags in the wide path.
- **Contrast**: every text token passes AA in both themes (table above; lowest 5.2:1). `--line-strong` passes 3:1 on surface and bg. Under `forced-colors`, stones, bubbles, options, buttons and stickers keep visible borders.
- **Touch**: every control is at least 44×44. Wide path rows are 34px for a mouse; under `(pointer: coarse)` they grow to 44px.
- **Tone**: wording stays adult and plain. The pebble never speaks in baby talk, never uses exclamation marks for wrong answers, and never says "Oops".

## Build notes

This can be built in place, in the same files calm focus touches, plus two small new modules. The shared work (gating, one primary, review per screen, Ask and Sources moves) is the same as calm focus.

1. **Tokens** (`src/page/palette.js`, `src/page.js`, `lesson.html`). `cssTokens()` writes one light set into `<!--TOKENS-->` today (`src/page.js` does the replace). Add the UI tokens above as a light set and a `[data-theme="dark"]` set; keep `PALETTE` for diagrams. In `lesson.js`, set `data-theme` on `<html>` from `host.getHostContext()?.theme` (MCP Apps gives `"light"` or `"dark"`), falling back to `prefers-color-scheme`. Stop drawing the paper grain (`createPaper` on `#paper`) behind text.
2. **Font** (`package.json`, `src/page.js`, `src/page/font.js`). `FONT` points at one Patrick Hand file, and `start({ font })` passes one base64 string to `loadFont`. Add `@fontsource/nunito` as a dependency, make `FONT` a list of its Latin 400, 700 and 800 files, pass them as a list, and have `loadFont` add each face with its weight. Add Nunito's SIL OFL 1.1 notice where the Patrick Hand one is. Patrick Hand can go once diagram labels (`.doodle text`, set in `--font-hand`) use Nunito.
3. **Player shell** (`lesson.html`). Replace `.stepper` (`#step-count`, `#step-dots`) and `.stepnav` with the grid: `header.top`, `nav.path`, and a `.sheet` holding `#blocks` and an `.actions` bar. Swap the container queries in the mockup for `@media (min-width: 880px)`.
4. **The path** (new `src/page/path.js`, about 80 lines). `setUpSteps()` in `lesson.js` already knows every step and its title. Build the `ol` from it with a flag item, and draw the two SVG curves from the step count alone: the geometry is fixed (equal cells narrow, 34px or 44px rows wide), so nothing needs measuring. `go(k)` already toggles `done` and `aria-current` on `#step-dots`; extend it to set `miss` from `outcomes`, move `now`, and redraw the walked curve. In Review, `go()` marks the stone being redone as `now miss`.
5. **One primary per screen** (`lesson.js`, `codeview.js`). Today each block has its own `.actions` row (Check, Try again, Run it to check) and the stepper has `#step-next`. Each block should report its current primary (label, locked reason, action) to the stepper, for example with a `primarychange` event, so the bar shows exactly one. Locking uses `aria-disabled` and the `.locked` note, not `disabled`.
6. **Buttons and sketches** (`lesson.js`, `codeview.js`, `algoview.js`, `footage.js`, `chrome.js`). The `button()` helpers set `data-sketch="box"`, choices use `ring`, quiz marks use `tick` and `cross`, and the title uses `underline`, all drawn by `chrome.js`. The chunky CSS and the stone icons replace every one of them. Diagrams do not use `chrome.js` (`doodle.js` draws its own lines), so `chrome.js` and the `chrome.scan` calls can go.
7. **Feedback** (new `src/page/pebble.js`, about 40 lines; `lesson.js`, `codeview.js`). A `pebble(mood)` function returns the SVG for `curious`, `pleased`, `idea` and `calm`. A `say(kind, icon, heading, ...body)` helper builds the bubble. Replace the `.verdict` paragraphs in `optionQuestion`, `practiceItem` and `codeBlock` with it. The "what was right" heading needs a small diff of the guess against the output, token by token (`samePrediction` in `python.js` is the place to start).
8. **Quiz and practice** (`lesson.js`). Split `quizBlock` and `practiceBlock` into one question per screen, render `.choice` labels as `.opt` cards, and add the mini stones. `buildReview()` should also show one item per screen.
9. **Recap** (`lesson.js`, `buildRecap`). The counts already exist (`count(kind)` and `reviewed`). Render them as stickers, skipping zeros. Move `#sources` into a `<details>` at the end of the recap. Rename "Check my explanation" to "Send to tutor" and make it the primary.
10. **Ask** (`lesson.html`, `lesson.js`). Move `#tutor` out of the page foot into a bottom sheet opened by the header's Ask button. `askTutor()` already fills and focuses it.
11. **Python preload** (`lesson.js`). Create the runner (`runPython ??= createRunner(...)`) when the lesson opens, not on the first Run.

Schema additions are optional, as in calm focus: `note.points`, and `variants` on code and quiz questions for Review.

## Trade-offs

**What it is worse at**
- **Height.** The path row adds about 40px to every narrow step compared with calm focus's progress bar. In a chat, that is a little more scrolling per step.
- **Long or branching lessons.** The trail fits about 15 stones at 600px. Beyond that it needs a windowed mode (stones around the current one, with "+8" at each end). A path also implies a fixed order, which suits these lessons but not free exploration.
- **Long reading.** Colour, chunky cards and a character pull the eye. Calm focus is better for dense notes and long explanations. Nunito is pleasant at 17px, but less crisp than a system face for long paragraphs.
- **Accent discipline.** Violet marks both "your move" and "your walked path", so it is less exclusive than calm focus's accent. The primary stays the only filled violet button, which keeps it findable.
- **Weight.** About 64 KB of inlined font (three Nunito faces, base64) instead of 31 KB for Patrick Hand, plus two small modules.

**Who it suits**
- Younger learners, nervous beginners, and anyone who expects to be judged by a plain quiz page.
- Short lessons (8-15 steps) in a chat, where the path and flag make the end visible.
- It suits professionals less, and dense theory lessons less.

**Risks**
- **Feeling patronised.** Adults may find the pebble or the stickers childish. Mitigations already in the design: the pebble appears only with feedback, the wording stays plain, and the stickers state facts. A simple `tone: "plain"` lesson option could swap stickers for stat tiles and hide the pebble face, keeping the rest.
- **Gamification creep.** Stickers are one step from badges and badges are one step from streaks. The sticker rules above (only what happened, no zeros, nothing carried over, nothing compared) should be treated as fixed.
- **Mascot fatigue.** One face on every check can get old over a long lesson. Keep the moods few and the motion to one hop.
- **Dark mode brightness.** The pastel stickers and stones are bright on deep indigo. That is the point, but some people working at night may find them loud.
