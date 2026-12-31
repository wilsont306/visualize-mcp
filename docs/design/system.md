# The lesson page's design system

This was picked on 22 December 2026 from three directions drawn on the real page: **A, the doc**, with the filled
✓ ✗ ? marks and the sticky foot of B, the player, and three styles in place of sixteen. The page is built to this file.
A part that needs a value that is not here either changes, or the value is added here first.

A lesson reads like a short, well-made document you work through. The steps' numbers run down the side, each step is a
numbered section with one task, and feedback sits under your answer like a comment on a document. One mark does most of
the work: a 3px rule in the left margin says "this one" (the step you are on, the answer you chose, the result you got),
and its colour says which.

Every value below is a token from section 2. Where a number appears in a component, it is a token's value, written out so
the component can be checked.

1. Principles
2. Tokens
3. Layout by width
4. Components
5. Fewer values than today
6. Styles for full screen
7. What changed from 0.5.0's choices
8. Decisions

---

## 1. Principles

1. **A lesson is a document you work through.** Its steps down the side, numbered sections, one task per section,
   one main button at the section's end. The student can see the whole at a glance and go anywhere in one tap.
2. **Claude's look, the same everywhere.** Claude's colours and font in the chat, the side panel and full screen; no fill
   of our own, 1px edges, one soft shadow (under the names of the steps, while they are out). Our own colour is the green
   main button and nothing else.
3. **One rule says "this one".** A 3px bar in the margin, 12px left of the text, marks the current step, the chosen
   answer and each result. Its colour says which (text colour: here or chosen; green, red, amber: the result; blue: a
   hint). A result never relies on colour: it always has its mark, a filled disc with ✓, ✗ or ?, and its word.
4. **Nothing moves unless the student moved it.** The head, the rail and the card keep their places from the opening
   page to the recap. The names of the steps come out over the card, from numbers that stay where they are; Settings, and
   a phone's Contents, open in the card's place. Nothing scrolls inside a box.
   In the side panel and full screen the foot stays in view, so the next action is always in reach.
5. **Few values, one of each.** Three type sizes and a code size, two weights, six spaces, three radii and round, two line
   weights, two text colours per look, one for a button that is off, and the result colours. A part that needs a new value
   gets a token or is changed.

---

## 2. Tokens

Type follows the Text setting (`--k`: 1, 1.12, 1.25) and the font's own factor
(`--kf`: 1, or 1.08 for Book); code follows Text only. Spaces, radii, lines and control heights do not scale.

### Type

| Token | Size / line height | Weights | Used for |
|---|---|---|---|
| `--ds-head` | 22 / 28 px | 600 | the section's heading, the goal on the opening page, "Contents", "Settings", "Recap" |
| `--ds-body` | 17 / 26 px | 400, 600 | text, questions, answers, comments, buttons, rows in Contents, Ask's questions, table cells |
| `--ds-cap` | 14 / 20 px | 400, 600 | the running head, eyebrows, captions, credits, sources, notes, the rail's numbers and the names that come out of it, the names in a 3D picture, segment labels, the Next line |
| `--ds-code` | 15 / 24 px mono | 400, 600 | code, pseudocode, typed code answers, the diff, line numbers, variable names in figures |

- A type token is a size with its line height, for the `font` shorthand:
  `font: var(--ds-strong) var(--ds-cap) var(--font-ui)`. `--ds-head-row`, `--ds-body-row`, `--ds-cap-row` and
  `--ds-code-row` are the line heights alone, for a part that sits level with a line.
- `--ds-typed` is `--ds-code` in a box the student types in: 16px or more on touch, since an iPhone zooms in on a box with
  smaller text.
- Inline code is `--ds-code` in body text and takes the text's own size in headings and captions. It never changes the
  height of its line. Up to 16 letters of it ("n == 0") stay on one line where they fit one, with what touches them:
  a quote, a comma of any script, "th". Longer code goes on to the next line as words do.
- A formula or an equation in the text ("P(sick) × P(positive | sick) ÷ P(positive)"), in code or in words, stays on one
  line where it fits one: the line breaks before it. A longer one breaks before its "=", then before "+" and "−", then
  before "×" and "÷", and in a bracket last. No line ends with a sign, and none starts with "|". It takes in the number that
  counts its first or last thing ("2 H₂ + O₂", "= 70 mL"), and what touches it: a full stop stands at the end of its last line.
  It stands in its line as a word does: the 12px between the parts of a question are for its blocks (its words, a program).
- A number and the sign of its unit are on one line, in the text and in the names of a drawing: "−40 mV", "10 %", "4.0 µM/s",
  "5 m s⁻¹". What a number only counts, and a unit by its long name, go on the next line as any word does: "3 apples".
- The lesson's text reads in its own direction, a paragraph at a time: in a right-to-left script it starts at the right of
  its column (a heading, beside its number) and its full stop is at its left. Code in it, and an answer in code, reads from
  the left. The numbers, the marks and the margin rule stay at the left.
- Two weights: `--ds-regular` 400 and `--ds-strong` 600. Buttons and headings are 600; everything else 400 unless it is the
  current row or a result's word.
- Font: `--font-ui` is Claude's `--font-sans` (Anthropic Sans), else the system UI font. Only the Font setting and a
  style may change it. Mono: `ui-monospace` and the system monospace fonts.
- No uppercase and no letter spacing anywhere. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`.
- Line length: prose is held to `--ds-measure` 34em (578px at 17px, about 69 characters). Rows, rules and figures run the
  card's full text width.
- No box cuts words off. They wrap, or a line that has to stay one line ends in "…" and has its whole text in its name and
  its tooltip.

### Space

One 4px scale: `--ds-s1` 4, `--ds-s2` 8, `--ds-s3` 12, `--ds-s4` 16, `--ds-s5` 24, `--ds-s6` 32 px.

| Where | Value |
|---|---|
| eyebrow to what it labels; comment lines; icon to word in small parts | 4 |
| between buttons; icon to word in buttons; label to segment; the hint and "later" lines | 8 |
| heading to text; paragraph to paragraph; the margin rule's offset; rows' side padding; the reach of rows into the margins | 12 |
| head to columns; text to answers; answers to comment; comment to Ask's list; above and below the foot's rule; rail gap; card padding under 600px | 16 |
| card padding at 600px+; opening page's columns; figure above the bars | 24 |
| page padding and column gap at 1050px+ | 32 |

Three spaces go by the width, so each has a name: `--ds-page` (the page's padding), `--ds-pad` (the card's) and `--ds-gap`
(from the side column to the card).

One derived value: in the run's figure the caption sits 56px (32 + 24) under the bars, clearing the index and pointer
rows. It is the only spacing outside the scale.

### Shape

| Token | Value | Used for |
|---|---|---|
| `--ds-r-sm` | 4px | inline code, bars in the run, swatches, the number of a part to name |
| `--ds-r-md` | 8px | buttons, segments, fields, code blocks, photos, hover fills, rail rows |
| `--ds-r-lg` | 12px | the card, and the ground of the steps' names |
| `--ds-r-round` | 999px | answer rings, the rings of stages to press, mark discs |
| `--ds-line` | 1px | every edge: card, rows, rings, fields, buttons, segments, the foot's rule |
| `--ds-rule` | 3px | every "this one": the margin rule, the current step, the current pseudocode line, the diff's underline, the focus ring |
| `--ds-ring-gap` | 2px | from a control to its focus ring |

### Sizes

| Token | Value | Used for |
|---|---|---|
| `--ds-tap` | 36px with a mouse, 44px on touch | tools, plan rows, segments, folds, compact secondary buttons; the least width of any button or segment |
| `--ds-tap-main` | 44px; in the foot 48px on touch | the main button, secondary buttons, answer rows, Ask's questions, fields, Line notes buttons |
| `--ds-icon` / `--ds-icon-tool` | 16 / 20px | icons beside words / tool icons |
| `--ds-mark` / `--ds-mark-rail` / `--ds-mark-track` | 24 / 20 / 16px | mark discs in the card and Contents, and answer rings / discs in the rail / discs in the phone's track |
| `--ds-num` | 24px at Normal text, grows with the text | the column of a number before a line, and the ring of a number. Two digits fit, so the lines after 9 and 10 start on one edge. The number stands at the column's start, on the text edge |
| `--ds-rail` | 48px | the rail's width |
| `--ds-outline` | 352px | the rail with its names out over the lesson (one line of a 36-character name at 14px/600) |
| `--ds-card-max` | 880px | the card at its widest (prose stays held to `--ds-measure`; the room is for a run, code and tables, and at 1050px+ for a picture beside its words) |
| `--ds-photo` | 248px; 296 at 1050px+ | the opening page's figure column at 600px+ |
| `--ds-bars` | 160px; 220 at 1050px+ | the bars of a run |
| `--ds-picture` | 360px; 280 in the chat | the tallest the shapes of a drawing, a step's photo or a clip may be |
| `--ds-look` | 200px | the same for a picture over a question's words (under 1050px) |
| `--ds-stage` | 430px; 220 in the chat, 280 in the frame on the home page | the tallest the 3D model may be. In a window under 830px tall, and on a phone in the chat, it takes what the rest of its card leaves of the height the view has, and never less than 180, or 130 on a phone in the chat |
| `--ds-scene` | 340px | the tallest a picture in 3D may be. In a low window it takes what its question and all its answers leave, and never less than 204, or 190 on a phone |

Touch means the host says `deviceCapabilities.touch` or the pointer is coarse. Icons: one 16-unit grid, outlined, stroke
1.75 (`--ds-stroke`; `--ds-stroke-mark` 2.25 for marks), round caps, in the colour of their word. A mark's glyph is five
eighths of its disc: 15, 12.5 and 10px.

### Colour roles

Every structural colour is one of Claude's style variables. The table gives the role, the variable and Claude's
documented values, which are also the fallbacks when a host sends none.

| Role | Claude variable | Light | Dark | Used for | Floor |
|---|---|---|---|---|---|
| `--ds-text` | `--color-text-primary` | #141413 | #FAF9F5 | text, headings, answers, the current rule, the chosen ring | 4.5:1 |
| `--ds-text-2` | `--color-text-secondary` | #3D3D3A | #C2C0B6 | captions, eyebrows, numbers, notes, the running head, tool icons, credits, placeholders | 4.5:1 |
| `--ds-control` | `--color-text-tertiary` | #73726C | #9C9A92 | edges that mark a control: answer rings, outlined buttons, fields, segment groups. Never text: on Claude's light #F5F4ED it is 4.38:1 | 3:1 |
| `--ds-off` | `--color-text-disabled` | #141413 50% | #FAF9F5 50% | the words or the icon of a button that is off, and nothing else | 3:1 |
| `--ds-edge` | `--color-border-secondary` | #1F1E1D 30% | #DEDCD1 30% | the card's edge (decorative; the card is not a control) | — |
| `--ds-hair` | `--color-border-tertiary` | #1F1E1D 15% | #DEDCD1 15% | rules between rows, the foot's rule, the code block's edge (decorative), the edge of a button that is off | — |
| `--ds-fill` | `--color-background-secondary` | #F5F4ED | #262624 | hover, code blocks, inline code, the disabled main button | — |
| `--ds-surface` | `--color-background-primary` | #FFFFFF | #30302E | only where something must be opaque: the ground of the steps' names, a table's sticky column, the run's tag, a sticky bar in full screen | — |
| `--ds-paper` (ours) | — | #FBFCFE | #1D1E21 | the sheet a 3D model stands on, and the ground of the names in its picture | — |
| `--ds-marker` (ours) | — | #FFE27A | #FFE27A | the ground of the first of those names, with `--ds-on-marker`, #1D2433, on it | — |
| `--ds-ring` | `--color-ring-primary` | #141413 70% | #FAF9F5 70% | focus | 3:1 |
| `--ds-right` | `--color-text-success` | #265B19 | #7AB948 | ✓: its word, mark, disc and rule | 4.5:1 |
| `--ds-wrong` | `--color-text-danger` | #7F2C28 | #EE8884 | ✗ | 4.5:1 |
| `--ds-unsure` | `--color-text-warning` | #5A4815 | #D1A041 | ? | 4.5:1 |
| `--ds-help` | `--color-text-info` | #3266AD | #80AADD | hints, noted code lines, a figure's variable names | 4.5:1 |
| `--ds-on-mark` | `--color-text-inverse` | #FFFFFF | #141413 | the glyph in a mark disc, the letter in a chosen ring, the chosen segment's label | 4.5:1 |
| `--ds-go` (ours) | — | #15803D | #4ADE80 | the main button | 3:1 shape |
| `--ds-on-go` (ours) | — | #FFFFFF | #052E16 | the main button's label | 4.5:1 |

- One meaning per colour: green fill means "go", never "correct" (correct is Claude's success colour, a different green);
  amber is only "not sure"; blue is only help; red only "not quite".
- The page paints nothing. Inline, Claude's chat shows through; text must read on every ground Claude may put behind it:
  light #FFFFFF, #FAF9F5, #F5F4ED; dark #141413, #262624, #30302E and #181818. The floors above hold on all of
  them.
- A mode the chat is not in (Light or Dark, picked in Settings): Claude's variables are the chat's, so the page leaves
  them out, takes the documented values of the mode picked, and paints `--ds-surface` behind itself. It is the one time the
  page paints a ground in Claude's look.
- Diagrams and the run keep the idea colours from `palette.js` (graphics only, never text, never a result).
- **The reader's own colours** (a Windows contrast theme) take the place of all of these: fills go, and every edge shows,
  a clear one too. What a fill said is then said in theirs. The main button, a chosen segment, answer ring or line number
  and the current step are `Highlight` with `HighlightText` words, and their focus ring is `Highlight`. A button that is
  off has its words and its edge in `GrayText`. A row that is not in play has its rule in `Canvas`, so one row has the
  rule. A figure keeps its own colours, since its key names them: a diagram on `--ds-surface`, a bar on the reader's
  ground, where one with no fill is an empty box.
- **The default full-screen style is the same set** ("Claude"): the page stays see-through in the side panel and full
  screen, and Claude's own panel colour shows behind. The student may pick another style (section 6).

### Elevation

One thing lies over the card: the names of the steps, while they are out. They have one surface (`--ds-surface`), the
card's own edge and radius, and one soft shadow, `--ds-lift` (24px wide, 4px down; 14% in the light look, 45% in the
dark). No veil and no blur. Everything else is layered by the 1px edge of the card alone, but for the foot below.
Inline nothing sticks: the chat scrolls, not the page. So it is on the website's home page, whose frame is always as tall
as the lesson (`data-frame="tall"`); only the style is the student's there. The foot is held at the window's end there all
the same, moved up by the page, with the ground, hairline and shade it has below; it stops 320px under its card's top. Where the host gives the page its height (the side panel and full
screen), two parts lie over what scrolls, each with `--ds-surface` behind it and a hairline at its inner edge while the
page is under it: a step's foot, at the window's bottom inside `safeAreaInsets.bottom`, when the step is taller than the
window (its hairline runs over the card's whole width); and the head, at the top, on a phone and over the whole lesson.
Text cut off cleanly at the foot's hairline looks like all of it. So while more of what the step says is under it (12px or
more, a photo and its caption too; the sources and the photo's credit don't count), the foot throws a soft shade on the
text over it: the one other shadow, `--ds-shade` (24px wide, 8px up; 22% in the light look, 70% in the dark). It is the
only sign of it on a phone; from 600px the Next line says it too. The foot of Contents and of Settings has the shade the
same way. The rail and the steps' 3D model stay in view there too, beside what scrolls.

### Motion

| Token | Value | Used for |
|---|---|---|
| `--ds-dur-1` | 120ms | colour changes: hover, pressed, chosen; the steps' names as they come out |
| `--ds-dur-2` | 200ms | a fade: the comment appearing, the card's content swapping for Contents or Settings |
| `--ds-turn` | 900ms | one turn of the ring in a busy button |
| `--ds-ease` | cubic-bezier(.2, .7, .2, 1) | the colour changes and the fade |

Only opacity and colour animate. Nothing slides, grows or moves. A diagram's labels show with its lines, not after them.
After Continue the new step's heading takes focus and sits at the top of the view (within 120px on a phone). With reduced
motion every duration is 0.

There is one exception. In a 3D picture the change from page to 3D, the steps and going near move, because the movement is
what is being taught. It is described under "Pictures in 3D" in section 4.

---

## 3. Layout by width

The layout follows the width the page gets, not the display mode. Three widths, two breakpoints: 600 and 1050px. No rule
comes or goes by the frame's height: in the chat the frame is as tall as the card, so the browser would lay the whole card
out again as a step grows past that height.

| | Phone and narrow panel: under 600px | Chat and panel: 600 to 1049px | Full screen: 1050px and up |
|---|---|---|---|
| Seen at | phone 320 to 430 inline; the side panel dragged under 600 | chat column 600 to 760; side panel at its opening width (about 620) | full screen 1050 to 1920 |
| Page padding | 16 (12 under 360), plus safe-area insets | 16, plus insets | 32, plus insets; the page is no wider than the rail and a whole card |
| Head | the bar: running head over the track of marks, then Ask, Full screen, Settings (44px) | running head left; Ask, Full screen, Settings right (36px, 44 on touch) | as at 600 to 1049 |
| Steps | in the bar's track; one tap opens Contents in the card's place | the rail: 48px, numbers and marks, current ruled; its names come out over the card, 352px with the rail | as at 600 to 1049 |
| Card | full width, padding 16 | fills the column after the rail and a 16px gap; padding 24 | max 880px, in the middle of the frame, or 32px after the rail where that is further right; padding 24 |
| Prose | about 38 characters a line at 390 | about 66 at 717, 56 at 620 | about 66 (held to 34em) |
| Main button | at the foot; it takes the row's width beside the secondary | at the foot, right | at the foot, right |
| Next line | under the card | in the foot's left slot ("More below" there first, while text is under the foot); under the card when the foot has a second action | as at 600 to 1049 |
| Opening page | goal, photo across, caption, the steps, foot | goal across; the steps beside the photo (photo column 248) | the same, photo column 296, for any number of steps |
| A picture and its words | the words under it | the words under it | the words beside it, a question and its answers too, unless it is a wide drawing |
| Code | the code block runs to the card's edges | in the card | in the card |
| Pseudocode in the run | folded to its heading | folded to the line in play | open beside the bars |

- The card's left edge is the same in every state at a given width (80px at 717 and 620, 200 at 1280, 520 at 1920, 16 on a phone),
  the opening page included: the rail is there from the first view. So is its top, 16px under the head.
- The running head starts at the rail's left edge; the tools end at the card's right edge.
- Where a scrollbar takes room (Windows), the page leaves it that room on a short step too, so nothing moves sideways from
  a short step to a tall one.
- Inline the page is as tall as its content; nothing scrolls inside it. A step should fit about 560px at 717, a
  missed question included, measured to the main button's foot. Where a known cap is smaller than a step, the step's longest
  part folds (the opening list to its count line, the pseudocode to its line) and a line under the step's heading, where
  it does not move the card, offers full screen: "This step needs more room." and Expand (compact). Where the chat gives no
  cap, a run, the 3D model and footage have the line.
- In the side panel and full screen the page fills the height and scrolls as a whole; the foot sticks when the step is
  taller than the window, and the main button and the last line clear `safeAreaInsets.bottom` (Claude's message box) by
  16px. The rail stays in view beside the card.
- The head sticks there too, on a phone and over the whole lesson, which goes on for many screens: Ask is in reach on every
  card. Once the page is under it, it has `--ds-surface` behind it from side to side and a hairline under it. What comes
  into view there, brought by the page or by the keyboard, comes to rest 16px under it.
- A step opens from the page's top: the head, the rail and the card's corner stay where they are, with its heading under
  them. The next question of a card opens the same way, however far down the last one's comment had the page. A second try
  has the question's words back in view, with its answers.
- A text box the student goes to there comes into view whole, clear of the head and the foot. As a phone's keyboard takes
  part of the view it stays, with the card's buttons where both fit, until they scroll. The line they type stays in view
  too, with a line to spare after it. Where the host leaves less than 550px of the view clear, as with a phone's keyboard
  up, the steps' 3D model scrolls away while they type how many tries worked.
- The rail never scrolls inside itself, with its names out or without. Inline it is as tall as the card, or as ten rows
  beside a shorter one; in the side panel and full screen it ends with the window. When its rows are taller than that, it
  shows the ones around the current step and "+N" at each cut end. "+N" brings the names out, with the rows at that end
  and the keyboard on the nearest one it counted. It turns a page: that one comes first, and after it as many more as fit.
- Under 360px: the Ask button shows its icon only (44 × 44, named "Ask about this step", as at every width). The track shows
  the slots around the current step with "+N" at each cut end when they don't all fit.

---

## 4. Components

Each part: anatomy, sizes, states, and what it must not do. States, when they apply: rest, hover, focus, pressed,
disabled, current, done (✓), missed (✗), unsure (?).

### The running head and tools

- Anatomy: the lesson's title; then Ask (icon and word), Full screen (or Back to the chat in full screen), Settings.
- Sizes: title `--ds-cap`/600 `--ds-text-2`, one line, ellipsis. Tools 36 × 36 (44 on touch), icon 20, 4 apart. Ask is a
  compact secondary button (below).
- A title in a right-to-left script that is cut short ends in "…" at the left. So does a step's name in Contents, in the
  rail and in the Next line.
- States: tool hover and open (`aria-expanded`): `--ds-fill` ground, `--ds-text` icon. Focus: the ring.
- Ask is for the step the student is on; over the whole lesson, for the card they are reading. Its list opens in that card,
  and Tab goes from Ask into it and back.
- A view the chat turns down is said in one line, "The chat didn't move the lesson." (`--ds-cap`), in a row of its own under
  what asked for it: the tools, the choice in Settings, or Expand. It goes with the step.
- Must not: hold the step's name, a count, or anything that changes as the student moves; grow a second row except on a
  phone.
- At a lesson's link (`worker/link.js`) the way to the student's other lessons stands over the head: a 16px chevron and "My
  lessons", `--ds-cap`/400 `--ds-text-2`, 4 apart, its words as far left as the title or 20px further in for the chevron. It is
  36 tall (44 on touch) and lies in the page's own padding, which is as tall as it there. It goes up with the page; the head
  sticks as ever. In a chat and in a file there is none.

### The card and its heading

- Anatomy: [eyebrow] → numbered heading → the step's body → [comment] → [Ask's list] → foot.
- Sizes: no fill, 1px `--ds-edge`, radius 12, padding 24 (16 under 600). Heading `--ds-head`/600; its number in
  `--ds-text-2`, 12px before the words, which hang (a wrapped line starts under the first word). 12px under the heading.
- The main button sits 25px from the card's corner, its edge and its padding (17px under 600px), on every kind of step.
- States: the card itself has none. The current step is shown by the rail, not by the card.
- Every step has one h2, its heading (the goal and the recap have no number). It takes the focus when the step opens, and
  Tab goes from it to the step's own controls first.
- Must not: carry a kind label ("CHECK YOURSELF", "READ"), a step count ("3 of 5"), a shadow, a fill, or a second border
  width. Nothing inside it bleeds to its edges except rules and rows, which reach 12px into the padding.

### The eyebrow

- One line above what it labels, `--ds-cap`/600 `--ds-text-2`, sentence case, 4px above its subject, optional 16px icon.
  Words that need a second line (a review card's, on a phone) wrap beside the icon, which stays level with the first.
- Used for: "Goal" (opening page), the kind of question where it changes what you do ("Predict", "Put in order", "Label
  the diagram"), "Review 1 of 2" (review card), "Ask", "Go over these", the opening page's
  "5 steps · about 6 min · beginner".
- One of several questions or problems says which: "Problem 2 of 5", then a track of 16px marks (✓, ✗, ? as answered, the
  one in play as its number on `--ds-text`, an 8px ring for the ones to come). It stands over the question, not over the
  heading. The number's disc is 16px at Normal text, grows with the text, and is wider for two digits.
- A review card has one eyebrow for both: "Review 1 of 3 · Predict". The new case of a prediction may ask for something else,
  such as which line mends a program, so over it the kind is left out, and Check asks for "an answer".
- Must not: be uppercase or tracked; repeat the heading; appear twice in a card (the track's is a question's, not the
  card's).

### Buttons

Five kinds. One state set for all of them.

| Kind | Looks | Size | Label |
|---|---|---|---|
| Main | `--ds-go` fill, `--ds-on-go` label, no edge, radius 8 | 44 tall (48 on touch), 16 sides; on a phone it fills the foot's row | `--ds-body`/600, one to three words, then ↵ (not on touch, and not while Ask's list is open) |
| Secondary | no fill, 1px `--ds-control` edge, radius 8 | 44 tall, 16 sides; compact: 36 (44 on touch), 12 sides | `--ds-body`/600 `--ds-text`; compact `--ds-cap`/600 `--ds-text-2` |
| Tool | no fill, no edge, radius 8 | 36 × 36 (44 × 44 on touch) | a 20px icon in `--ds-text-2`, named for screen readers and in a tooltip |
| Row | no fill, no edge; full width, reaching 12px into the margins | at least 36 (44 on touch), or 44 for Ask's questions | as the list it is in |
| Choice | answer rows (below) and segments (below) | | |

| State | Main | Secondary, tool, row |
|---|---|---|
| Rest | as above | as above |
| Hover | fill mixed 10% toward `--ds-text` | `--ds-fill` ground |
| Focus | 3px `--ds-ring`, 2px outside (rows and answers: 3px inside) | same |
| Pressed | as hover | `--ds-fill` ground; a toggle keeps it (`aria-expanded`, `aria-pressed`) |
| Disabled | `--ds-fill` ground, `--ds-text-2` label, no ↵; pressing it moves focus to what is missing, with one caption line ("Pick an answer first") | `--ds-off` words or icon and, where it has an edge, a `--ds-hair` one; the pointer changes nothing; never opacity, never dashed, and never the look of one that works |
| Busy | label kept, `aria-busy`, a 16px ring icon turning (stops under reduced motion) | — |

- No button is narrower than `--ds-tap`: an answer of one digit is as easy to press as a word. Buttons that share a row
  in equal parts are in columns of `minmax(min-content, 1fr)`: with `1fr` alone one could be narrower than its words.
- At most two buttons at the foot: one secondary on the left, the main on the right. One main button per view; Enter
  presses it when focus is in the card and not in a field. The second of two presses within 400ms in one place does not
  count, but on "Next move", which is there to be pressed fast.
- The main button keeps its place while a step waits for the student: an open question shows Check, disabled, not an empty
  corner. What is missing is a caption beside it (above it on a phone). A press goes to the first field with nothing in it,
  or to the first answer.
- On a phone the main button takes a row of its own when its label does not fit on one line beside the secondary.
- A step walked in place (the how-to) has "Previous" as its secondary, and its count, "2 of 4", as a caption beside it.
- Segments touch and share the edge between them. Each is as tall as anything to press, 36 (44 on touch), with 12px sides
  (8 under 360px). Short of room, a label goes on to a second line, and a program's languages, a word each, on to a second
  row: no label breaks inside a word.
- A fold (`summary`) is a line of words, `--ds-cap`/600 `--ds-text-2`, then a 16px chevron that points down while it is
  open; 36 tall (44 on touch).
- Must not: be text-only links for help or a way forward (every such action is a secondary button); change shape or place
  within a step; use a second green.

### The rail and its names (600px and up)

- Anatomy: the Contents tool at the top; then one row per step: goal (◎), 1 to N, Review (↻ and its count, once something
  comes back), Recap (flag). With the names out each row goes on to the right: the name over its summary.
- Sizes: 48px wide, 352 (`--ds-outline`) with the names out; rows 44 tall, as a name over a summary is, so they stay where
  they are; number `--ds-cap` centred in a 20px column 8px from the left; a 20px mark disc beside it; name `--ds-cap`/600
  `--ds-text`, summary `--ds-cap`/400 `--ds-text-2`, one line each, 8px after the disc. The Contents tool's icon sits on the
  numbers' centre line.
- The names come out over the lesson on one surface with one edge and one soft shadow (Elevation), 8px round the rail. No
  number, no mark and nothing under them moves.
- They come out as a mouse that moved on to the numbers has stayed there for 250ms (so not as it passes by, nor as the
  page is scrolled under it), at a press of the Contents tool, at a press of "+N", and while the keyboard is on a step.
- They go 400ms after the mouse has left them, and at once at a press on a step (which opens it), a press beside them, Esc,
  the Contents tool, and as the keyboard goes on to something else or types. Put away under the mouse,
  they stay away until it has been elsewhere. Opened by a press, a press on the card only puts them away.
- By touch the Contents tool brings them out, and a press on a number opens its step at once.
- States: current: a 3px `--ds-text` bar at the left, 20px tall, number in `--ds-text`/600. Right ✓ / missed ✗ / unsure ?:
  the number stays and its disc sits beside it, filled in the result's colour, the glyph in `--ds-on-mark`. Done with
  nothing to mark (read, watched): a ✓ in `--ds-text-2` in a ring of `--ds-control`, not filled, so it differs from right
  without colour. Not tried: the number alone in `--ds-text-2`. Hover: `--ds-fill`. Focus: the ring inside. Names out: the
  tool pressed (`aria-expanded`).
- The current step's mark shows if it is a result, or if the student was there before: a step just opened is not read yet.
- In the reader's own colours a result's disc is filled in their text's colour, and the ring of a step done is not.
- In a test, until it is handed in: an 8px dot beside a question with an answer, and the ? disc where Not sure is ticked;
  no mark says right or wrong. Then each has its result, and one left open an 8px ring in `--ds-control`.
- Review is one row however many cards it has. Once they are gone over, it has the mark of the one that went least well.
- The numbers' column, and the rail with it, grows with the text size.
- One Tab stop; arrows, Home and End move inside it.
- Must not: come out beside the card or push it; wrap a name to two lines; dim or cover the rest with a veil; scroll inside
  itself; colour a number to show a result.

### Contents in the card's place (under 600px)

- Anatomy: "Contents" heading with "5 steps · about 6 min · beginner" beside it (`--ds-cap` `--ds-text-2`); a ruled list of
  rows; foot with "Back to step N ↵" (or the goal, the review, the recap).
- Rows: number or icon (24px column, `--ds-text-2`); name (`--ds-body`) over its summary (`--ds-cap` `--ds-text-2`,
  one line, ellipsis, whole text in the row's name); how it went: the 24px disc at the right, and its word ("Read",
  "Watched", "Correct", "Not quite", "Not sure"), or "You are here". Padding 8 × 12; hairlines between.
- The other words: "Seen", "Skipped", "Right in review" (its mark is ✓, as nothing is left to do) and "Explained" (in the
  review), "Learnt" (flashcards), "Ran it", "6 of 10 worked" (Try it). Done in part: "1 of 2 tried", "1 of 6 seen" (a
  how-to), with no mark. Not tried: neither.
- The name has the row to itself beside the disc and wraps whole; the word goes before the summary, on the line under it.
- States: current: the margin rule and the name at 600. Hover: `--ds-fill`. Picking a row opens that step in the card.
  Esc, the bar or the main button return, with the card where it was in the view. In the chat, which may have
  scrolled to the end of a long list, the step's heading comes back onto the screen.
- Must not: open over the card, scroll inside a box, or show more than one line of summary.

### The phone's bar (under 600px)

- Anatomy: one button (the running head over the track) that opens Contents; then Ask, Full screen, Settings.
- Sizes: all 44 tall. Track: one slot per step, 4px apart: a 16px disc with a 10px ✓, ✗ or ?, filled as in the rail; an
  8px ring in `--ds-control` for not tried or, in a test, left open; an 8px dot for a question of a test with an answer; the current step a 16px disc in `--ds-text` with its number. When the slots
  don't fit, those around the current step show, with "+N" at each cut end.
- In the side panel and full screen it stays at the top of the view.
- Must not: rely on colour alone (each slot has a shape); be sticky inline (the chat scrolls, not the page).

### Answer options

- Anatomy: a ruled list; each row is a 24px ring with its letter, then the answer.
- Sizes: rows at least 44 tall, padding 8 × 12, reaching 12px into the margins; hairlines above, between and below (not
  below while nothing is said under them: the foot's own ends the list); ring 1px `--ds-control`, letter `--ds-cap`/600
  `--ds-text-2`; answer `--ds-body`/400. 16px under the question.
- Options that are code (`len(x)`, `[1, 2]`) are set in `--ds-code`. A number is not code: it reads as one the student types.
- An answer to type is one field, 44 tall, `--ds-body`, half the measure wide at most; under 600px as wide as the card
  lets it. A number's unit (`--ds-cap`, `--ds-text-2`) stands 8px after the field while that leaves it room for eight
  digits (four times `--ds-num`) and a mark, else on a line 8px under it. The note that the field is full goes 8px under
  both.
- Items to put in order are the same rows, the ring with the item's place in it. At the row's end, a tool to move it up
  and one to move it down; one that would move it nowhere does not show.
  They come mixed, the same way on every load: at most one of four or more stands where it belongs, and none of two or
  three, so three or more take at least two moves. In the review they are mixed again, by the same rule.
- Parts to name are the same rows with, in the ring's place, the part's number in a square (radius 4) as it is in the
  drawing, then a list to pick the name from. A name
  longer than its list ends in "…", with the whole name in the list's tooltip. Once checked, the name stands in the list's
  place as text, all of it; a part with none (skipped, or the answer shown) says "Not named" in `--ds-text-2`.
- The part whose list has the keyboard is lit in the drawing, its number too, and nothing steps back: the rest is what
  tells it. A drawing that scrolls sideways has that part in sight; the first one still open to start with, and a part at
  a press on its row. By touch, where the open list covers the drawing, the next part to name comes into sight as a name is
  picked.

| State | Looks |
|---|---|
| Rest | as above |
| Hover | `--ds-fill` ground |
| Focus | 3px ring inside the row |
| Chosen | ring filled `--ds-text`, letter `--ds-on-mark`, a 3px `--ds-text` margin rule |
| ✓ correct (yours) | the ring becomes a ✓ disc in `--ds-right`; the rule turns `--ds-right` |
| ✗ not quite (yours) | ✗ disc and rule in `--ds-wrong` |
| ? correct but not sure | ? disc and rule in `--ds-unsure` |
| Shown as the answer (after Show answer) | ✓ disc and rule in `--ds-right`, the word "Answer" at the row's end in `--ds-cap`/600 |
| Struck out (a hint removed it) | answer in `--ds-text-2`, struck through; ring kept |
| Locked (checked) | no hover; cursor default |

- The result's word is in the comment right below, not on the row, so it is said once. (A screen reader hears it on the
  row too.)
- The other kinds have the same states. An order and a drawing's parts have a mark on every row, ✓ or ✗ as that row went,
  and ? on all of them where the answer is correct but not sure. An item in order: the disc takes the ring's place. A part
  to name: its number stays in its square, for the drawing, and the disc comes after the name, then "Should be …" once the
  answer is shown, under the name where the row has no room for it. A typed answer: the disc stands in the field's end, and
  the rule at its side.
- "Try again" takes the marks away and unlocks the answers. A name that was right stays, with its mark. A practice problem
  has no "Try again": it stays open. A typed answer's mark goes as the answer changes; an option that was tried keeps its ✗,
  and looks chosen only while it is the one picked again, until it is checked.
- Check waits for an answer of the student's own, and says what is missing: "Pick an answer first" ("Make a prediction
  first" where it asks for one), "Type an answer first", "Change the order first", "Choose a name for every number first";
  on a missed practice problem, "Change your answer first". A number box takes no first number out of a text. "3 million"
  and "3 and a half" it reads whole, and "four" or "two hundred and ten". Where it can't read all of it as one number ("20 or
  21", "5k", "four point five") it says "Type one number, like 2.5"; with another unit than the one asked for "Type just the
  number, in cubic metres", or "in the unit asked for" where only the question names it; and with something else before it
  ("at least 20") "Type just the number". That is no try. The same unit written another way, and the question's own rate
  ("$120 an hour" for what it takes in an hour), are no other unit. A long word typed with a letter or two wrong is a miss,
  and the comment asks whether it is the spelling or another word.
- After a miss, an order and a drawing's parts keep what is right: those rows stay, with their mark and no tools, and an
  item that moves goes past them. A name in place is in no other list. A second miss does not end them: "Need a hint?"
  fills in the first wrong place, once and while more than two are left, and Show answer says the rest, with the misplaced
  items marked.
- Answers that are still under the foot where that sticks are counted on its rule, in the middle, in a round of its own
  ground: "2 more answers below" (`--ds-cap`). One that is more than half in sight is not counted.
  The question that opens under a run is said there too while it waits for an answer: "The question is below".
- Must not: fill a row with a result tint; use a border on the row's sides; be shorter than 44px.

### A picture with a question

- Under the eyebrow: over the words and at most `--ds-look` tall, or beside them from 1050px, the picture first and a little
  wider, both from the same line. A drawing more than twice as wide as high stays over them there too.
- Where the page scrolls in its frame it stays under the head, on `--ds-surface` only while something is under it, and what
  takes the focus comes to rest under it. It scrolls away in the chat (the chat scrolls, not the page) and with a phone's keyboard open.
- A name that would give the answer away is a "?" in the name's place, so nothing moves when the name comes back with the
  answer. A skip does not bring it.
- A drawing the question reveals lights up in the one that is there. It is not drawn twice.
- A drawing that is no step of its own has its text, what to notice in it, under it here and wherever else it shows
  (`--ds-cap` `--ds-text-2`): with steps, stages, an answer and on the back of a card. A text that says the right answer or a name
  that is still a "?", whole or by a part of it ("Respiration" for "Cellular respiration"), comes with the answer. Only the drawing
  stays in view, not its text.
- A photo that did not come leaves a line: "The photo didn’t come. This is what it shows. …".

### How sure

- After an answer is picked, the foot's left side shows one segment group: Not sure · Think so · Sure. Think so is chosen
  already, so pick then Enter checks as "think so". The main button says Check. Under 600px the group takes a row of its
  own above the main button. Where the foot sticks, the answer just picked comes clear of it.
- Segments: 36 tall (44 on touch), `--ds-cap`/600, group edge 1px `--ds-control`, radius 8; chosen: `--ds-text` ground,
  `--ds-on-mark` label.
- Before the group, its label, "How sure?" (`--ds-cap`, `--ds-text-2`). It takes Skip's place: Skip is there until there is
  an answer. Where the row is too short for all of it, as beside "Check in 3D" in a window of 620px, the label goes over
  the segments and the main button stays beside them.
- The first check of a question asks it: not a second try, and not a practice problem, which has its own hints.
- On a segment, the arrows choose and Enter checks, as on an answer.
- Off in Settings ("Just check"): no segments, and Skip stays.
- Must not: replace the main button.

### The comment (the result, and hints)

- Anatomy: a 3px margin rule down its whole height in the result's colour; head: 24px disc and the word (`--ds-body`/600
  in the result's colour): "Correct", "Not quite", "Correct, but you weren't sure", "Not quite, and you were sure"; the
  reason (`--ds-body`, `--ds-text`), at most two sentences, ending "This question comes back at the end." (`--ds-text-2`)
  when it does ("This problem", "This exercise");
  for code, the diff; one caption line with the fold ("Notes on the wrong answers") and the Sources, once the
  question is settled (right, or its answer shown). An open or missed question shows no Sources line.
- Sizes: 16px under the answers; lines 4 apart; text on the card's text edge. Two comments: 12 apart.
- "This question comes back at the end." is said once: on the first miss, of a question, of a guess, of code or of a run's practice,
  or on a right answer that was not sure, once that is settled.
- "The answer", after a second miss of options or a guess, or Show answer, is a comment of its own under the first: a ✓ disc and the word in
  `--ds-right`, the answer, "Why?" and the reason, the drawing the question reveals, the caption line.
- What a check says stands straight under the answer, in the place of what the last check said. What the student asks for
  (a hint, the answer) goes under what is there. "Try again" takes a check's comment away with its marks; a hint stays, as
  it is for the next try, and is in view then: with the question where both fit, else before it.
- What the student said is in quotes, in the text's own font and colour, here and on a review card.
- A review card's first line says what happened last time, on every round (its words: The review card); gone over once more,
  it is what they did in the review, and the case is no longer called new. A step with one question is named without a number.
- A share typed in its other form is right, and the line under "Correct" says how it was read: "0.442 is 44.2 %." Not where
  the two could be mixed up: an answer below 1 %, or one of the problem's likely wrong ones. "44" is 0.44 only where a chance,
  a share or the like is what the problem asks for, not a ratio or a number of days.
- The answer is said alone, never with "±", which reads as a margin of error. After a near miss, what counts goes with it:
  "Anything from 43.5 to 44.9 counts." Under a worked solution whose last line has it already it is not said again.
- Hint: a second comment under the first, rule and word in `--ds-help`, a bulb icon. The first stays. Once the question is settled (right, or its answer or worked solution shown) the hint goes. It can be had until it was read, after a second miss too. One that fills in a
  place ("Number 2 is “fulcrum”. It is filled in now.") starts the next try, so there the first goes. In a drawing's names that row
  has a bulb, not a ✓, and the count ("2 of 3 right") leaves it out.
- A practice problem's worked solution is a fold, "Compare with the worked solution", open where the answer was picked, not
  typed: picking shows no working.
- From a practice's second problem on, the last thing over the foot's rule is a fold, "Look back at problem 1" ("problems 1
  and 2", "problems 1 to 3"): each one's question, its picture, and its answer once that has been shown.
- A note from the lesson (tip, safety, left-out): the same comment with a `--ds-text-2` rule.
- States: appears with a 200ms fade, in view with the main button under it; one too tall for that shows from its head.
  Nothing else animates.
- Must not: fill its ground, replace an earlier comment, or put "Not quite" twice on screen.

### Ask's list

- Ask is in the head on every step. Its list opens at the end of the section, above the foot and under the comment if
  there is one: the question stays where it was. The list comes into view and its first question takes the focus.
- While it is open the button reads "Close" with a ✕, so the button and its list read as one thing. The button keeps its
  width: the longer word takes its room from the sides, so the heading beside it does not move.
- Anatomy: eyebrow "Ask" with the chat icon; up to four questions as rows; one caption line, "The answer comes in the chat.
  Ask anything else there." No host is named: the words are right in any chat.
- Rows: at least 44 tall, `--ds-body`, a 16px arrow at the end, hairlines between, reaching 12px into the margins. Where a
  photo stands beside the step's words, the list and the line on what became of a question go under both.
- Behaviour: a tap sends that question, with the step and the answer, as the student's message. Pressing Ask again or
  Esc closes the list; it never sends.
- A press beside the open list only closes it, as what is under the finger moves up: it picks no answer, skips nothing and goes
  to no other step. The buttons that go through the lesson do what they say at that press, and the list closes too: the main
  button, the Next line, and "Previous" or "Back" on a card that turns.
- For the keyboard the list comes right after the button, though it stands further down: Tab on the button goes to the
  first question, Shift+Tab there goes back, and the arrows, Home and End move among the questions.
- What happened to a question ("Check the chat. Send it there if Claude asks.") shows where the list was, over the foot, in view. Where another button
  sent it ("Ask Claude to check it"), it shows right below that button, in view too.
- **On a page of its own** (the file on the student's disk) there is no chat. There a question
  opens in Claude in a new tab, typed in with what Claude has to know of the lesson, and never sent by itself. The caption
  says so before the press: "A question opens in Claude in a new tab, typed in and ready to send." Each row has a tool at
  its end, "Copy this question". After the press: "It’s in Claude, in the new tab. Send it there. No new tab? Copy it."
  with "Copy" (secondary). Any other button that would write to the chat does the same, with "Opens in Claude, in a new
  tab." beside it; in the recap the button is "Open in Claude". A message too long for an address (6,000 characters) is
  offered to copy whole. A chat that takes no messages is not this case: it offers the text to copy.
- **On show** (the website's lessons, `data-ask="off"` on the page's `<html>`) nobody is there to ask. No Ask, no button
  that opens Claude, no line that speaks of it, and no "About this view" in Settings. What is left stands by itself: the
  recap asks for no explanation and has its key points open, and with nothing left to do it has no foot; a line of code
  without a note is no button; a program that Python did not come for is read, Continue goes on, and it stays out of the
  review while Python is missing; the time at the opening leaves the explanation out.
- That line goes with what it is about: as the card turns to the next question or part, it is gone. In the recap it stays,
  with "Copy", for as long as it is the last message sent.
- The recap's message has the lesson's sources after it, a line each: the web pages the lesson cites, what the student gave
  (with what it says in short, as that Claude can't open it), the other pages. As many as fit; the last line says how many
  did not.
- After a miss the questions do not repeat the Hint button ("Why is my answer wrong?", "Can you show me a similar
  example?", "Which idea do I need here?").
- Must not: show a text box, push the question down, carry a ↵, or look like an answer (no rings).

### The Next line

- One caption line: "Next" (`--ds-text-2`), the step's number and name (`--ds-text`/600), a 16px arrow. While the main
  button leads through parts of the step itself (a how-to, a run, a picture in stages), it is "Skip to" in place of "Next",
  so that one card has no two buttons of that name. The line is a link
  to that step. From 600px it sits in the foot's left slot when the foot has no second action; otherwise 12px under
  the card, its words on the card's text edge.
- In a foot that lies over text of the step it is "More below" (`--ds-text`/600) with a 16px arrow down: a press brings
  up the next view of the text, less a few lines to go on from. Once the end of the text has been in sight it is "Next"
  again, and stays so when the student goes back up; a comment that comes later is more to read. The sources and a
  photo's credit don't count. Only the words in the slot change: the main button, Enter and the keyboard's place are as
  they were, and nothing is said aloud.
- It is one line: a name too long for it ends in "…", with the whole name in its tooltip.
- To a review card it is what stands over that card, "Next Review 2 of 3", and to the first of them "Review what you missed".
- Shown on reading and watching steps (it is the quiet way to leave a run early) and once a question is answered. Not
  while a question is open or missed (a later name can give the answer away).
- Must not: be boxed or dashed.

### The Sources line

- One caption line at the end of the step's text: "Sources 1, 4", each number an underlined link with the source's title
  as its tooltip. 16px under the text, 16px over the foot's rule.
- What the student gave comes first, in words and with no link, as there is nothing to open: "Your notes, page 3 ·
  Source 5". A page is named once, however many of its headings the step is from. The recap's list names it the same way,
  then says the part's title.
- A question shows it once it is settled, in the comment (above). Code and a run show it from the start: it says where the
  rules they follow come from, not what they print or do.
- Must not: use brackets, or say the sources' names (the recap lists them).

### The opening page

- Anatomy: eyebrow "Goal"; the goal at `--ds-head`/600; then two columns: the steps (eyebrow "5 steps · about 6 min ·
  beginner", then one row per step: number in a 24px column, name) and the figure (photo, caption, credit); foot: "Test me
  first" (secondary) and "Start" (main).
- Sizes: 16px under the goal; columns 1fr and 248 (`--ds-photo`; 296 at 1050px+), 24 apart, where the names keep at least 240
  (`--ds-names`) and the photo takes what is left; rows 36 (44 on touch), names wrap whole; photo radius 8 in its own
  shape; caption and credit `--ds-cap` `--ds-text-2`, the source link underlined. The credit names the author and the licence;
  one that is not known is said to be on Wikimedia Commons, which it links to ("Photo, author and licence on Wikimedia
  Commons"). On a phone the photo comes first, full
  width, then the steps. With more than six steps, the list runs in two columns under the figure, and the photo has its
  words beside it. At 1050px+ the steps stay beside the photo however many there are: up to nine in one column, more in two.
- A photo taller than it is wide is held to 240px in height (`--ds-photo-tall`), at its column's start, on a phone too, so
  the opening page is no taller for it. Any other is as wide as its column.
- A skill's safety notes ("Practise safely", `--ds-cap`) come under the steps, and run on round the photo where it is the
  longer.
- States: rows hover `--ds-fill`; picking one opens that step. No photo, or one that fails: the steps take the width. Once
  the lesson has started, each row ends in its step's mark and the main button is "Go to step 1".
- Where the chat caps the view lower than the page, the list folds to its count line; if that is not enough, as on a phone
  or beside a tall photo, the photo goes under the buttons, with its words beside it from 600px. The goal and the buttons
  stay in view, also when the chat's font or the photo's size comes in later. A list the student opened stays open.
- The time is reckoned from what a careful student does (`src/lesson/time.js`) and never said closer than it is known:
  2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30 minutes. Too long is better than too short.
- A practice set (the practice tool's page) has no goal and no steps: eyebrow "Practice", its subject, "2 problems · about
  4 min", and "Start" alone. Its time leaves out the explanation at the end, which nobody has to write there.
- Must not: fold the steps behind "See the steps", show the goal twice, or crop the photo.

### Settings

- Opens in the card's place. Heading "Settings"; one row per setting: label (`--ds-cap`/600 `--ds-text-2`,
  96px column) and a segment group: Show (One step · Whole lesson, or Whole set on a practice set's page), Mode (Match the
  chat · Light · Dark), Text (Normal · Large · Larger), Font (Plain · Wide · Book), Checks (Ask how sure · Just check), and
  in the panel and full screen Style (Claude · Paper · Bold). Rows 12 apart. A fold, "About this view". "Start over"
  (secondary; it asks first). Foot: "Done ↵". A page of its own has no chat to match: Mode says "Match the device".
- On a phone the labels' column is 64px, and segments too wide for the rest of the line go under their label. At any width
  the column grows with a label too wide for it (larger text): a label stays on one line.
- "Start over" asks in its place: "Clear your answers and start again?", "Clear and start again" and "Keep my answers", where
  the keyboard is.
- On a phone it and Contents take each other's place. What plays in the step stops as either opens.
- With Style goes one caption line, beside its segments or under them: "In the chat, lessons keep Claude's look."
- Esc closes it. Enter on a segment chooses it, never presses Done.
- Must not: use a select or a list; push the card down; stay open over the step.

### The code area

- Language tabs: a segment group, 12px above the code.
- Block: `--ds-fill` ground, 1px `--ds-hair` edge, radius 8, padding 12 × 16, `--ds-code` in `--ds-text`, no resize grip.
  Code the student can change has the edge of a field, `--ds-control`.
  Gutter: numbers in `--ds-code` `--ds-text-2`, right-aligned, 1px `--ds-hair` rule; a line with a note: `--ds-help`/600,
  dotted underline; the line a note is open on: the margin rule, its number in `--ds-text`/600. Lines too long scroll
  sideways, never wrap; the fade at the edge is 12px, so the end of a shorter line is still read. The block is as tall as
  its lines and the bar that scrolls them, so it never scrolls up or down, but by the steps that go through it (below).
- On touch all of the block has the size of a box to type in (`--ds-typed`), code to read too, so it does not change from
  tab to tab, or when a guess opens the code to change.
- On a phone the block runs to the card's edges, and its numbers sit on the text edge, with no rule between them and the
  code, so 33 characters fit at 390px. A character is 0.6 of the size wide in every phone's font (`font-size-adjust`): the
  iPhone's own is a little wider. A number of two digits hangs into the margin.
- A program to read by itself (the worked solution, the one a question asks about) is the same block with no numbers, in
  `--ds-code`. On a phone it is as wide as the text, with 12px at its left, and 33 characters fit there too. What a
  program should print stands in such a block, and wraps. It has numbers, to look at only, where what is said of it goes by
  them: a question that names a line by its number, or whose reasons, hint or solution do, and the review of a guess. On a
  phone one with numbers runs to the card's edges, as the code to run does.
- Beside steps that go through it, it has its numbers too, and the lines of the step in play have the margin rule and their
  numbers and words in `--ds-text`/600; the others are `--ds-text-2`. It is ten and a half lines tall at most, or twenty and a
  half beside the list at 1050px+: a longer one scrolls in its box to the lines of the step, and where those
  are too far apart for it, a small line under the box names the ones further down. It stands and stays where a drawing would.
- Code with lines of its own in a question is such a block under the question's words. In an option, or in what is said of an
  answer, it is `--ds-code` with its lines and no box, and a long line folds: a row that is pressed can't be scrolled.
- On touch the number of a line with a note opens it, as with a pointer: 24px high, a row of the code. The other numbers are
  labels. A "Line notes" row under the code has a 44 × 44 secondary button per noted line as well, from the start, since the
  notes help with the guess. A second press on either closes the note.
- As the code is changed, the mark of a noted line goes along with it to its new number, and so does the note that is open. A
  line that is changed itself, or taken out, has no mark: the note was on the line as it was. The mark of an error goes with the
  code it was in: after Reset code the line has its note again, and nothing of the error.
- A line's note is a comment with a `--ds-text-2` rule: the line's number and its code, what it does, a ✕, and "Ask about
  this line". It comes into view as it opens, under a long program too.
- Output: a comment with a `--ds-text-2` rule and the label "Output". An error turns that rule `--ds-wrong`, and what went
  wrong goes on from it under the same rule: Python's word, what it means, and "Ask about this line". It comes into view
  when the code is run, with the main button. So does "Python didn't load." after a run or a check that waited for it.
- The guess field: 44 tall, `--ds-code`, and taller with each line. In it, as in any box of several lines, Enter makes a new
  line and Ctrl or Cmd with Enter presses the main button, which has no ↵ while the box has the keyboard. "Need a hint?" is
  compact and under the box until the guess is sent; Skip stays at the foot.
- Diff (in the comment): labels "You" and "Python" in `--ds-cap`/600 `--ds-text-2`; values in `--ds-code`; the differing
  characters at 600 with a 3px underline, `--ds-wrong` for yours, `--ds-right` for Python's. A line too many is marked as
  that line, however alike the lines are. A comma, an arrow or "then" between lines typed on one line is spacing, not a
  difference; between two values of one printed line it is a difference. A program that prints nothing has "(nothing)" there.
- After the verdict on a guess comes "Why?" and the lesson's reason, then the notes, each after "Line 3." A right guess has the
  notes folded, under "What its lines do".
- The main button is the step's own work, then Continue: "Run to check" for a guess, "Run" to run code, "Check" for code to
  change or write. Once code was run, the second button at the foot, "Run again", runs it as it is now. After a guess that
  button is "Edit and run": it puts the cursor in the code, at its end, and is "Run" from then on. Once changed code has run,
  the guess and its verdict are folded under "Your guess, for the code as it was"; Reset code brings them back. Run with no
  change, it prints what the verdict shows already: a small line says "It ran again. What it printed is below.", until the code
  is changed, and there is no second output. Code to change or write has a compact "Run" under it, to try it before Check.
  "Reset code" is compact and under the code too, once it is changed, with how to leave the box by keyboard beside it once
  the box has had the focus.
- Must not: be a dark box in a light look; use a size other than `--ds-code`; offer three actions at the foot.

### Tables

- No box. A 1px `--ds-hair` rule above, under the header row and between rows, reaching 12px into the margins, so the
  first column's words are on the text edge; header `--ds-cap`/600 `--ds-text-2`; cells `--ds-body`, padding 8 × 12; the
  first column `--ds-strong`.
- A column is at least a fifth of the measure wide, so a few words do not take a line each. One with at most 12 characters in
  each cell ("Up", "Down") is as narrow as its words, and the others have the room.
- Under 600px a table with three columns or more after the names has 8px sides, and its columns may be 2/13 of the measure,
  the names' too, while it fits so.
- Wider than the card: the table scrolls sideways with its first column held (on `--ds-surface`), its far edge fades
  while more is out of sight, and a caption line over it says so: "Scroll the table sideways to see the rest." One that fits
  has no ground anywhere, and no line.
- "P(sick | positive)" in a cell is on one line where the table fits so, under 600px with 8px sides, and where it scrolls
  anyway. Else the bracket breaks, and the table fits.
- Under 360px: cells have 8px sides and `--ds-cap`, so a table of two things fits without scrolling. The first column's
  words stay on the text edge.
- The figures of two clips compared: columns as narrow as their words, with 8px sides, so all five fit a phone.
- Must not: use a second rule weight or fill the header.

### Figures and the run

- A figure is the picture, then its caption (`--ds-body`, what to notice), then its key (`--ds-cap` `--ds-text-2`, 12px
  swatches with radius 4).
- A picture is as wide as the card and at most `--ds-picture` tall, less in the chat, so it is seen with what there is to
  do about it. At 1050px+ a drawing or a note's photo has its words beside it, in columns of about 53 and 47%; a drawing
  much wider than it is tall, which needs the card's width, has them under it.
- The run: bars 160 tall (220 at 1050px+), 1px `--ds-text-2` edges, radius 4 at the top; values `--ds-cap`/600; the index row
  `--ds-cap` `--ds-text-2`; pointers in `--ds-code`/600 `--ds-help`. The narration is the figure's caption, 56px under the bars
  (36 in a run with no pointers).
  Under the key: "Move 6 of 37 · 4 comparisons · 0 writes" (`--ds-cap` `--ds-text-2`), its first line level with a compact
  "Back". Where it wraps, a dot ends a line and never starts one.
- On a phone the bars, the caption and Next move are in one view of 620px, about what Claude's header and message box leave
  of one 844px tall (a guess, not measured): the key is over the bars, and less is between them and the foot. Play brings
  the bars into view.
- The word for the number a move is about ("pivot", "smallest") is a tag on its bar: `--ds-cap`/600 on `--ds-surface`, with a
  1px `--ds-text` edge. It stays inside the run. Where it would hide the number of the bar beside it, it goes above that
  bar too, on a 1px line down to its own.
- All bars of a run are on one scale, that of its largest number. A merge has "The new list" under them, a box for each
  position it goes back to, which fills as it is built and stays while it is copied back: no number goes out of sight. The
  numbers left once a half runs out come last, and the caption says so. Before the first merge and after the last the row
  is not seen, but keeps its place.
- A bar outside the part being worked on is hollow, its number in `--ds-text-2`. One in its final place keeps its colour to
  the end.
- Nothing moves from move to move: the box of the caption, of the count and of the one line of pseudocode is each as tall
  as the longest thing it says in the run.
- The run's own move is the main button: "Next move ↵" while moves remain, then "Continue". Play is the secondary. Leaving
  early is the Next line or the rail. A run with a practice opens it at its last move, and the foot is the practice's: Check,
  then Continue. The practice comes into view with its question, its field and Check, under the run's last words, or under
  the comparisons when the numbers were in another order. Where the student has gone to write to Claude while it played, the
  cursor and the view stay as they are.
- Before the first move the caption says how to see it, and names only buttons that are on the card: Next move and Play, or
  "Back to the run" while the practice has the foot.
- A press that puts the run at its start (In order, Reversed, New array, Start again, "Back to the run") brings it into view
  from the bars down to Next move, with the keyboard on Next move. With "More controls" open a phone may not have room for
  all of that: then Next move is at the end of the view, with what fits over it.
- A round's question, once Predict is ticked, is a comment under the caption with a compact button for each answer. What
  the student picked turns it into "Right." or "Not quite.", the word and the rule in the result's colour, and then why,
  with Next move in view.
- A play button keeps one width whatever its word: Play, Pause, Play again.
- Pseudocode: `--ds-code`, numbers `--ds-text-2`, the line in play in `--ds-text`/600 with the margin rule. A fold
  "All 6 lines" stands on the heading's row: folded, only that line shows, and on a phone none. From 1050px it starts open,
  beside the bars, except in a lesson for beginners, and folded it gives the bars its room. A line too long for its column
  breaks between clauses and hangs from its own indent.
- What a run needs less often is folded under it: "More controls" (the speed, the same numbers in order and reversed, a new
  array) and how fast it is, which a phone shows once "More controls" is open. "Try one yourself", a compact button at that
  row's end, puts the practice in the run's place at the foot, and "Back to the run" puts it back.
- What a fold holds comes into view as the student opens it, clear of a foot that sticks.
- A choice inside a step (a speed) is a segment group, never a menu. Its segments are at least as wide as they are tall.
- Must not: put the explanation far from the bars; make Continue louder than the run's own move.

### Pictures in 3D

A question beside a flat page, as a textbook prints it. The press that takes the answer turns the page into 3D: the thing
grows out of it. `src/scene/` works the picture out and knows no page; `src/page/scene.js` puts it on one.

- **On the card**, from the top: the question, the picture, its caption (what is on it, `--ds-cap` `--ds-text-2`), the
  answers, the comment. The caption stays at every step, so it says only what no step changes. Where the names are a list under
  the picture, the list and the caption go under the comment and the words of the step from the answer on: on a phone there is no
  room for all of it, and how it went and what the step did are what is new.
- **Until the answer** each part has a letter in a ring, on the picture and in the texts, where a text means the part. The
  answers have numbers for that reason. No name, no switch, and nothing about what is drawn simpler than it is. The
  question has room for the names from the start, so that nothing moves the picture when they come.
- **One press does both.** The main button says "Check in 3D": it takes the answer and turns the page into 3D. The other
  answers go, names take the letters' places, and the button says what comes next. It keeps the keyboard and can't be
  pressed until the thing stands there.
- **The change** is the moment that teaches. The drawing stays where it is, dot for dot, because the eye looks straight at the
  cut. The body grows out of the page: every depth goes from nothing to full, ink and greys turn into the colours, the
  shadows and the squared paper come. It begins at the page and ends at the 3D picture, without a jump at either. Beside the
  thing a letter is gone before its name comes, so that no word lies on another.
- **The switch** "Textbook | 3D" lies on the picture from then on, at its foot in the middle: segments as anywhere, but in the
  picture's colours and lower to the eye. One press goes to the other side, and one on the way turns it round. It stays
  through the steps, each of which moves on the side that shows. One finger on the picture scrolls the page.
- **The proof comes before the verdict.** Until the picture has shown the answer (`guess.after`), no word and no mark says
  how it went, on the card, in the rail or in the outline. There is one try. "Show me" stands where other questions have
  "Skip": it goes the same way and counts as skipped.
- **In view:** at each press the picture comes into view with the words of its step and the buttons. Where they don't all fit the
  picture stays, at the verdict too: what the verdict rests on is not scrolled away for the verdict's own words. On a phone 844px
  high and in a window of 1280 by 800 they do: the question with all its answers, in the review too, and the picture with the verdict
  and its reason.
- **The steps** after the proof are the main button, with "Back" beside it; what a step did stands under the picture, in
  the place of the answers, the first line in `--ds-strong`. A review ends with the proof.
- **Names** stand left and right of the thing where the picture is at least 480px wide and has room for both. Elsewhere the
  letters stay, and the names are a list under the picture (`--ds-cap`), only of the parts that are there now. A name stands on
  the side of its part, and of two parts beside each other the left one has its name on the left: its line runs over another part
  that has a name only where there is no other way, or where lines would cross. A part that
  only the page or only the 3D shows has its name on that side alone. A name's line ends in a dot on its part. At something
  under 13px a dot would hide it: there the line ends at the edge, and other lines go round it.
- **Near a part.** As soon as the thing stands in 3D, before the proof too, a press on a part goes near it, from the
  page as well, and so does a press on its name, which is a button (in the list under a narrow picture it is `--ds-tap`
  high). Near is always 3D. From then on the caption of a lesson's first picture ends with "Press a part to go nearer.",
  and has room for that from the answer on. The part gets 2 to 6 times as large, and all of it is in view if it fits:
  one that fits at 1.7 times is shown whole there, not cut off at 2. A slip of paper at the foot says its name and what
  it is or does; what else is in view keeps its name, on a scrap of paper, and small names show that are not there from
  far. A press on any of them goes on to it, and one farther along a part that is cut off goes on there. "Whole picture"
  (secondary, compact) at the top left, Esc, or a press on the same part again or beside it leads back to the side the
  student was on; the next step and Back go back first, and then begin. The switch is away meanwhile. In the whole
  lesson Esc leads back in the picture the keyboard is in, else in the one where the student went near a part last.
- **Settings or Contents in the card's place** change nothing in it: the picture is as it was when the card is back, near a part
  or on its way to the proof, and how the answer went is not said before that. Going on to another step before the proof does
  settle the answer, as it was given; the picture is at its proof when the student is back.
- **A hand or the keyboard on a part or its name** lights the name (`--scene-now`) and makes the other parts paler. A press
  that moved 5px is none: it was for the page. Nor is the second of two within 400ms in one place: what it meets has only
  just come up under the hand. A finger's press counts where the finger was, even if the browser gives it to a button beside
  that, and on the dot at the end of a name's line it means that name. No part is pressed while the picture changes, or while
  a step waits or moves.
- **Movement:** the change takes 1100ms with the answer and 500ms by the switch; a step takes 700ms (up to 1400ms
  where a frame of it takes long), the ways to a part and back 700ms (260ms before a step). A step waits for a change
  that is not over, and a change for a step. Where a frame takes more than 40ms, twelve of the next step and
  twelve of the change are drawn ahead while the student reads; the press plays the step in 1000ms, the change in its
  own time. They are let go once the card is out of view. On a device too slow for either, a step is there
  at once. With reduced motion everything is. The words change first, before anything is drawn.
- **A screen reader** hears the parts' names from the start, the caption with the answers, "Now in 3D you see Body, Plug, …" when
  the thing stands there, and each step's words. The switch is two radio buttons, "Textbook page" and "3D". From then on
  the names are buttons, in reading order: down the left, then down the right. Near a part it hears the name and the line
  about it, and the focus is on "Whole picture"; on the way back it is on the name it left from. The drawing itself is silent.
- **A picture that can't be drawn** has the note for a part that couldn't be shown in its place, and Continue works.

A picture has one look in every style, that of the website's first screen: a sheet of squared paper with ink lines, or the
same sheet in the dark. Only `src/scene/look.js` holds its colours and line widths. The page sets them on the picture as
properties of its own, and no rule outside `.scene` uses them:

| Property | Light | Dark | Used for |
|---|---|---|---|
| `--scene-paper` | #FBFCFE | #1D1E21 | the sheet, and behind a letter and the switch |
| `--scene-ink` | #1D2433 | #ECEDF0 | names, letters and their lines, arrows, the switch. 7:1 at least on the sheet |
| `--scene-under` | #FFFFFF | #151618 | the edge under a name's line and an arrow, so that they show on any colour |
| `--scene-edge` | #1D2433 | #1D2433 | a word printed on a part, a lit name |
| `--scene-now` | #FFE27A | #FFE27A | what happens now, and what a hand is at: a lit name, a button on the picture. A marker line of the same colour lies round the part itself |
| `--scene-grown` | | | how far the page has turned into 3D, from 0 to 1 |

| Size | Value |
|---|---|
| Height | 250 to 340px with names beside the thing, 190 to 300px with letters, and no more than `--ds-scene`: out of the chat a window lower than about 840px (880px on a phone) has a lower one, down to 204px, or 190px on a phone, so that the question, the picture and all its answers fit over the foot, in the review with the line over its heading too. It is known from the width and the window, before anything is drawn |
| Words on a part, as on a sign | in the middle of it, as large as fits, 9 to 20px |
| Names | 13px, weight 560, lines 16px apart; they grow with the Text setting. A ring is 23px, and at most 27px |
| Lines in the drawing | 1.5px round a thing, 1px between two parts, 0.5px where a part turns a corner, 2.6px the marker |
| Lines over it | a name's 1.15px on 3.4px, an arrow's 2px on 5.5px |
| The switch | 28px high, `--ds-tap-main` to a hand. The side that shows is filled in the ink |
| The slip near a part | name `--ds-body`/600, line `--ds-cap`, edge 1px, radius `--ds-r-md`; at most a third of the width. Where only letters have room, one text of `--ds-cap` across the whole foot |

A part has one of ten tones, the same for one material all through a picture. In 3D it is the colour; on the flat page, which
is printed in black and white, it is a grey:

| Tone | Colour | Lines inside it | Grey | Such as |
|---|---|---|---|---|
| `white` | #FDFDFB | #5A6788 | none | paper, plaster |
| `cream` | #FBF1CF | #8A6A2C | 5% | a wall, a floor |
| `straw` | #F0C67C | #7D5116 | 16% | wood, bone, sand, brass |
| `rose` | #F4BCAB | #93432F | 12% | skin, warm water |
| `red` | #E58A72 | #7A2A1C | 36% | fire, blood, copper |
| `sky` | #DBE6FA | #3F5FA5 | 7% | air, steam, glass |
| `blue` | #A9BFF0 | #2C4A96 | 13% | water |
| `green` | #8FCBB6 | #1D5B49 | 22% | plants |
| `violet` | #C6C0EC | #57519A | 18% | what is like none of the others |
| `grey` | #CBD3E2 | #3F4A63 | 28% | metal, stone |

In 3D the surface of a liquid is paler than its cut face, with a line where the two meet. One looks down on it, so its far edge
stands higher in the picture than the level it has.

- Must not: show a name, the switch or a verdict early; let a part be pressed before the answer, or say with it how the
  answer went; use green or red to say right or wrong on a picture; move anything else on the card.

### Diagrams

- Drawn a pixel for a pixel: lines at `--ds-stroke` in `--ds-text`, thin ones 1px, the parts in play 3px in the figures'
  orange. A part that is not in play steps back: it is paler, never see-through, so what it covers stays covered;
  its label keeps its contrast, in `--ds-text-2`.
- Labels are `--ds-cap` at every width and every Text size, and the shapes take the room they leave: the blank a lesson
  puts round its shapes is not drawn. The shapes are at most `--ds-picture` tall, and rows of labels over and under them
  may add about a quarter.
- A label stands in its own shape where its words fit, with no line, and hatching stops behind it: the number in a tree's
  circle, the name in a box. Labels a lesson asks to one side do so only when all of them fit and their shapes are of one
  size. Else all go to that side: under the bars of a chart they are its axis, and in a bar one would read as its value. Not on solid ink, nor in a shape that holds others, where it could seem to name one of them.
- A shape inside one of solid ink is drawn over it, on a patch of the page's ground 3px larger than itself, so it shows.
- Any other label has a line into its shape and is as near it as there is room, on the side its lesson asks for if it can
  be: between the shapes, beside them, or over and under them. The line ends in the middle of its shape, with a 4px dot, or
  at its edge, with none, where the middle is not its alone: a house drawn round its rooms, circles that overlap.
- The name of what stands in a shape is in there too, by its own, where there is room: outside it takes a line through it.
- The name of a line, an axis or an arrow is right by it, 8 to 16px off, with nothing between: no pointer, and no dot,
  which would read as a point of the line. Asked above, below, left or right it stands at the end that is farthest that
  way: "Price" over the tip of its axis, "$4" where its dashed line meets the axis, "Supply" at the end of its curve. An
  arrow between two boxes has its words beside its middle.
- In boxes joined by arrows, every name is in its box and every arrow's words are by their arrow. Where a name has no room
  the drawing is drawn taller, up to 2.2 times, no taller than 1.25 pictures, so that it has two lines. If that is not
  enough, it is shown up to an eighth smaller, words and all; past that it is as much wider as it needs, scrolls sideways,
  its bar clear of the lowest names, and fades at either edge while there is more of it past that. The parts in play come
  into sight, clear of the fade. Where it stays in view over a list, its ground is whole under the fade: nothing that goes
  by shows through. Of a few boxes in a row, the names may stand over and under them instead, each with its line.
- No line runs through a word. While there is another way, none runs through another shape with a label or along its edge
  either, and a label right by such a shape (within a line's height) is as near its own. The shapes get smaller for that,
  never the words.
- The ways to set the labels out are tried up to a set number of comparisons, so that no drawing keeps the page from
  answering. A dozen labels need less than a third of them. With about 20 or more on a phone the best way may not be found,
  and a line may run through a word: so many parts are better as two drawings.
- Shapes of one size are labelled alike, all in them or all outside, where that takes no long lines.
- A label the student is asked for is its number in a 24px square (`--ds-surface`, 1px `--ds-control`, radius 4), the same
  in the drawing and on its row. Not in a ring: on this page a ring is to press.
- Must not: shrink the words with the drawing, but for the names of boxes and arrows above, or say in its name what the
  question asks.

### Cycles, photos and flashcards

- A cycle is a list of rows: number, name at 600, what happens. The one pressed has the margin rule and lights its part of
  the drawing. A number whose press does that is in the ring of an answer to pick (24px), filled while its part is lit; with
  no drawing, or nothing in it to light, the number is plain, as in steps. After the last, one caption line with ↻ says that it starts again.
- A photo keeps its own shape: across the card, or on the text edge at `--ds-picture` where it is tall. What to notice is
  the figure's caption; who took it is a caption line in `--ds-text-2`, its link underlined.
- A flashcard is the one block on a card with an edge (1px `--ds-edge`, radius 8), since it is a card. The front in
  `--ds-head`/600; turned, the front stays and the back comes under it, with its drawing. It is as tall as the tallest of
  them turned, so the buttons keep their places. Foot: "Show the back", then "Knew it" with "Not yet" beside it.
- Must not: crop a photo or put bands round it; turn or slide a card.

### Steps to follow, and the 3D model

- How to do it is a list of rows, a number and a step's words. The one in play has the margin rule, with its tip, its
  common mistake and its why under it, and 8px under those its photo, all on its words' edge.
- The drawing stands over the list, and beside it at 1050px+. The 3D model stands beside it at 600px+, square up to
  `--ds-stage` tall. On a phone it
  is over it, 7 by 3, on a band of `--ds-fill` as wide as the rows, so no step shows round it, and in the chat it goes with
  the step in play. Where the page scrolls in its frame the model stays in view while the list scrolls, in either place.
- The drawing, or the program that the steps go through, stays in view over the list too, under the head, where the page scrolls in its frame and 180px are left under it for the
  words of a step: so the parts that light up are seen with them. Its text goes by with the list. In a lower view it scrolls
  away. Beside the list, at 1050px+, it stays with its text where there is that room. On a phone in the chat it goes with the step in
  play, right over it, as the model does. Stages have it the same way.
- In a list longer than the view, the step that Next or Previous opens comes into view, with the two buttons where both
  fit, and the drawing where that fits too. A step pressed in the list stays where it is, but on a phone, where it comes under its
  drawing or its model. One gone over again after Try it has its picture in view beside it.
- On a phone in the chat, where no foot sticks, the buttons of a list with pictures go with the step in play: under all it
  says and shows, on its words' edge, with no hairline over them. A list with none, and Try it, keep them at the foot.
- "Play the move" and the speed are compact, under the model. The step's main button is Next, then Try it, then Continue.
- Try it is a comment with a `--ds-text-2` rule: what to do, the target, and one field for the count, with "of 10" after it.
  Under the target, "Where did it go wrong?" lists the steps as rows, and each opens its step again.
- The 3D model in its own card is a figure on `--ds-paper`, with a 1px `--ds-edge` line round it, radius 8, 4 by 3 up to
  `--ds-stage`, and 7 by 6 on a phone: "Pose 1 of 5" in one lower corner and "Drag to turn" in the other, each on the
  paper's colour so that it reads over the model, then the pose's caption. Under it the slider, the speed, "Previous
  pose" and "Next pose", in one row where they fit, else the two poses in a row of their own. Under 600px the two poses are
  right under the drawing, over the caption, so that one sees what they change. A speed beside its slider has no label.
- The card shows its frame, its words and its buttons at once, and the model comes into it a moment later. The page never
  stops for it.
- The main button is Play until the move has been seen to its end, then Continue, with "Play again" beside it.
- **How it looks.** Smooth solids with a thin ink line round each part, dark in the light look and pale in the dark one,
  under a soft sun from the upper left, on squared paper that fades out away from the model. A part keeps its colour in
  both looks. What stands on the paper touches it, and what moves up or down hangs over it. Its shadow is soft.
- **The camera** stands as near as the whole move allows, so nothing goes out of the picture as it plays and it does not
  zoom. It goes by the parts that something is said of. A large flat board that nothing is said of may run out of the
  picture, and so may the ends of a long wire that goes far past all the rest, which get paler towards their ends. The
  lesson may say from which side the model is first seen.
- **Names.** Three at most, those the pose gives, the first of them on `--ds-marker`. Where it gives none, those of the parts
  that its caption speaks of, and in a step to follow, those of the parts the step is about. A name begins with a capital.
  It is a tag, `--ds-cap`/600 `--ds-text` on `--ds-paper` with a 1px `--ds-text` line round it, beside its part and never on it, with
  a 1px line to it that ends in a 6px dot. The line has 1px of the paper's colour on both sides, so it can be followed over other parts. The
  dot is where one sees the part. Where nothing of a part can be seen there is no tag.
- A tag goes with its part as the model turns and plays, and keeps its place by it: it goes to another only where it has no
  room left, or one that is much better. No two touch, and none lies on what stands in the corners.
- A line ends where the part is plainly seen, with nothing see-through before it where there is such a place: on the rim of a
  wheel, a gear or a ring, as other things sit at its middle, and on the thumb, the fingers or the palm where the words say so.
- What stands before a part that the pose names stays as it is while the line has a place to end at. Only where there is next
  to none does it go pale, and no more of it than it takes. An arrow needs none of that.
- A press on a part, or a mouse that rests on it, says its name. Another press takes it away. The picture's own words, for the
  keyboard and a screen reader, name all the parts. A screen reader hears after each caption what the picture says in that pose, its
  names and the words of its arrows. Where a device can't draw it, the list of poses has them after each caption.
- A swipe up or down on a phone scrolls the page and leaves the model as it was. The keyboard's ring lies inside the picture.
- A model of many parts is made of fewer pieces, 150,000 triangles for all of it at most. One of few parts is as fine as can be.
- A drawing out of sight for four seconds gives the graphics card back what it had there, and is drawn again as it comes back.
- Parts of one colour, one shape and one name are one ("wheel 1" and "wheel 2" are "Wheel"). Where the lesson's words tell
  them apart ("turn wheel 2"), each has its own name.
- **Arrows** belong to a pose: green for a push, yellow for a move, white for a current. One begins on the skin of the part it is about, on a hand at the
  thumb, the fingertips or the palm where its words say so, and along a long part where it is free. It goes the way the lesson says,
  and is drawn whole over whatever is before it, so that it is always plain. What it says is a tag, with a small arrow of the same colour before
  it that points the same way. One that shows a turn goes three quarters of the way round its part, just outside it, yellow,
  the way that part turns next, and only shows faintly through what is before it, so that one sees it go round.
- **What flows** is drawn as slim white darts with a dark foot that glide along: 18px long at least, and 15 in a low picture.
  There are three on a ring. Rods that go on from one another, as in a chain, are one way, with a few darts evenly apart. Where
  one looks along the way, there is a small coin instead, with a dot for the tip and a cross for the tail.
- A spring ends where it comes to a part, not inside.
- A part that a pose leaves out fades, with what hangs from it. One that is half there, as a bond half made, is dashed.
- There is no key. Under the picture beside a step a line says "Also" and the parts the step names that the model does not
  have.
- **Motion.** With less motion asked for, what flows stands still unless the move is played. Nothing is drawn while nothing changes, and nothing moves
  while the picture is out of sight or its tab is hidden. What flows is drawn 30 times a second at most.
- **Slow devices.** Where a picture takes longer than 55ms to draw, the shadow gets coarser, and then what flows stands still. The
  model and its names stay as they are.
- Must not: put the pose's words or the controls over the model; count the poses twice; end a name's line on nothing.

### The footage step

- Order: what to look for, the pro's moments (rows, each a link that opens at its second), your try, then a fold, "Compare
  with a pro clip".
- The main button is what comes next: "Film my try" (or "Load my clip" where the page cannot film), "Stop filming", then
  Continue once a clip is in. The other of the two is compact, over the clip. The Next line leaves the step without a clip.
- A clip has a box only once there is one: the eyebrow "You" or "Pro", the video on `--clip` in both looks, its name and
  length, and From and To to use a part of it. Filming, and a clip that has loaded, come into view with the main button.
- A file that cannot be played leaves one caption line in the box's place: "This clip can't be played here. Try another
  file."
- Why the camera cannot be used is one caption line, under the buttons, that says what to do in its place. It comes into
  view with the button it names, and goes once a clip comes after it.
- What a comparison is at, or why there is none, is one line under its button in `--ds-text`. Red is for an answer.
- The camera films only in the student's sight: it stops as the step, its card or the page is left, and after 3 minutes.
- Must not: show an empty player, or a main button that is off.

### The review card

- Eyebrow "↻ Review 1 of 2"; the original step's number and its heading, or over a new case, which that heading may not be
  true of, "The same idea, another case"; one caption sentence on last time and one on what to do now; then the
  question as on any question step. In the rail, all review cards are one "Review" row with a count.
- A wrong guess at a program has the diff in the caption line's place, as after the guess, a line for each line, labelled "You
  predicted" and "Python printed", then "Why did it print that?". Of more than 10 lines it shows 10 of each, from two before the
  first that differs, with "…" where there are more.
- Over that heading's new case the caption says where last time was, and ends with "Try it on a new case.". It is one of three.
  In "The lamp goes off" (question 2) you said "about the same". In "The lamp goes off" you got it right, but weren't sure. You
  skipped "The lamp goes off".
- Under the step's own name it needs no other: You said "about the same". Try it again. "You got this one right, but weren't
  sure. Now show you know it." "You skipped this. Try it now." So also when gone over once more.
- Must not: show the earlier answer in a code chip, or add a row per review card.

### The recap

- Order: heading "Recap"; "Explain it in your own words" (`--ds-body`/600) with the goal and a question (`--ds-text-2`); a
  three-line field and "Send to Claude" (secondary); the tally (`--ds-cap`: ✓ 1 correct · ✗ 1 not quite · ? 1 not sure,
  marks in their colours, numbers `--ds-text`/600); "Go over these" and "Not done yet": ruled rows (number, name, what you
  said, mark and word); folds "Key points" and "Sources (4)"; foot: the one thing most worth doing next ("Review the 2 ↵",
  "Answer the 1 you left"), then as in "The foot of the last card" below.
- 16px between the parts. From 600px the two folds share a line.
- The goal is said as the lesson has it, with a question that fits any: "Your goal. Explain why ice floats. How would you
  teach it to a friend?". A practice set asks "How would you solve a problem like these?".
- Beside "Send to Claude", and under it on a phone, "Claude checks it against the sources and answers in the chat." What
  becomes of the message takes that line's place, so nothing moves. The key points open once it is sent: first recall, then
  read.
- The tally counts every question once: a skipped one is ? 1 skipped, one missed or skipped at first and then right in the
  review is "3 answered right in the review", one explained there says so, and the rest are ○ 2 not tried; then Try it's last count against its target (8/10).
- A row under "Go over these" gives another go at that step, afresh. Its line says what the student did there (You said
  “28”.; an arrow between the lines a program prints, in the direction they are read in: You predicted “open 2 → open
  1”.), then "Missed in the review." where they did, or which questions they are where there are several. Then "Not done
  yet", rows that open their step. Each shows three rows, then "and 2 more".
- The short test has a row there with the flag, "Short test": how it went, once it was handed in ("6 of 8 correct"). Before
  that its size ("6 questions · about 4 min"), where nothing is left to do and neither button of the foot is "Test me".
- The foot offers "Go to step 4" where a step with a question was never opened and nothing waits before it.
- Start over is in Settings.
- Must not: lead with the score, set a number larger than the heading, or fold the explain prompt.

### The foot of the last card

One function has the rule (`src/page/foot.js`). The first row that fits counts:

| Where the lesson stands | Main button | Beside it |
|---|---|---|
| Something is left to do | The way there | none |
| Nothing was missed, it is no skill of the hands or the body, and it has a short test not taken yet | Test me | Practise more |
| Something was missed, or it is a practice set; the chat has a way back, and none was taken yet (a skill too) | Come back tomorrow | Practise more |
| It is a skill of the hands or the body | Practise more | none |
| Anything else | Practise more | Test me |

- Beside a main "Test me" its size ("8 questions · about 5 min"). Beside a main "Practise more", after a miss, "On what you
  missed", else "On what you weren’t sure of" or "On what wasn’t checked", only where it stands on the buttons' own line
  (600px and up).
- After a practice set that was all right the button reads "Come back in 3 days".
- Must not: show a third button.

### Come back tomorrow

The rules are in `src/page/comeback.js` (the hour, the words, the link, the file) and `src/page/backview.js` (the list).

- The button opens a list at the end of the card, over the foot, built as Ask's list is: eyebrow "Remind me Saturday at
  4:15 PM"; then a row for each way the chat has, with an icon, its name and in a caption what it needs: "Google Calendar",
  "Another calendar", "Ask Claude to remind me" (it needs a paid plan or a connected calendar, but on a phone neither: there
  "A reminder or a calendar event."). The first takes the focus. While it is open the main button is off, with
  "Pick one" beside it. Esc, Ask and another step close it.
- The hour is the one it is now, to the quarter, but not before 9 or after 20 o'clock. A list still open when that hour has passed works it out again at the press.
- A chat with one way takes it at the first press. So does Claude's app on a phone, which asks Claude.
- Once a way was taken, one or two sentences in `--ds-text` stand in the list's place and say what is still to do ("Press
  Save in the new tab. On the day, press the link in the event."), with "Another way" (compact) under them. Then the foot
  is as if there were no way back.
- A link or a file waits for Claude's own question: "Allow it if Claude asks." Where it failed: "It didn’t open. Try it
  again, or pick another way." A message says under the list what becomes of it, for as long as the list is open.
- A message that may not have gone stands under its line, to copy. Once another message takes that box the line reads "It may
  not have reached the chat."
- What counts is what went through. If nothing did, the button is back. While another message is on its way nothing is sent:
  the list stays, and says to try again in a moment.
- Missed is what was wrong, skipped or left open. What was right but not sure was not missed, unless the review then went
  wrong; nor was an answer Python could not check, nor one in a test that is the student's to decide. The words name each kind
  apart, in this order, three questions in all: "Aim at what I missed, … And at what I got right but wasn't sure of, … And at
  what the lesson page could not check, …" (the first of them that is there begins with "Aim at"). So do "Practise more" and a
  test. The review can still settle what Python could not check: right, and nothing is left to come back for; wrong, and it
  was missed.
- A question stands in the words whole, up to about 300 letters. A longer one keeps the sentence that asks and as many of
  those right before it as fit, with "..." for the rest. A code step has its name, whole, and then its task.
- Google's form takes few letters. Where the words fit in it once and not twice, they stand in the link to Claude alone, and
  under it "If it opens empty, write this." and "Give me 3 new questions. Call research_plan with research r-…, then practice."
- "Another way" goes once nothing is left to come back for.
- After a test it is a second button beside "Teach me", once the answers were looked at.
- It is not there on a page of its own, nor where the result named no research.
- What goes in a calendar is private, and its title names no subject.
- Must not: say that a reminder is set, which the page can't know; offer a way the chat does not have; send anything
  without a press.

### A test

- Opening card, of a test from Claude: eyebrow "Test"; the subject at `--ds-head`; "10 questions · about 8 min · level"; one
  short paragraph on the rules; foot: "Start". The topics are not named. A short test opens on its first question, with
  the rules in one line over it.
- Question: "Question 3 of 10", the last part in `--ds-text-2` at 400; the question and its answers as on any step; under
  them one tick, "Not sure". Foot: "Back" and "Next" ("Finish" on the last). A question can be skipped; Next waits only
  while a number box holds what the page can't read as one number.
- What is chosen is marked in `--ds-text`, not in a result's colour.
- Hand in: "9 of 10 answered"; under it the ones not answered and not sure, each a small button that goes there; foot:
  "Back" and "Hand in".
- Ask is not there until the test is handed in.
- Results: heading "Results" ("All 10 correct"); the count in one caption line; then the topics, weakest first, in ruled
  rows: name; its questions' marks, in their order, 16px, a ring for one left open; how many are right and at most one
  thing more ("2 of 2 correct, 1 left open": left open before not sure). A screen reader hears all of it. At the end
  of the row "Teach me", or in a short test the step to go back to ("Step 4"). Topics known come last, without a button.
- "Step 4" opens that step on the question whose new case was missed, the first where there are several, as it stands
  answered with its why. Over it: "Question 1 of 2 · You missed one like this in the short test" (or "You weren’t sure of",
  or "You left one like this open"). "Next question" goes on to the ones after it, as they stand; the line "Skip to 5 …" goes
  past them.
- Before those, where the student's own notes get something wrong: "What to change in your notes", a ruled row for each,
  with its part of the notes and its source under it, whatever was missed. Nothing tells of them before.
- Foot of the results: first "See the 6 answers", then "Teach me “the topic”" ("Teach me the first topic" where the name does
  not fit on one line), with "Come back tomorrow" beside it. In a short test "Ten new ones from Claude", with "Back to the lesson" beside it.
- A rounded answer has the line "Anything from 7.22 to 7.32 counts." under it. A right order is a numbered list.
- Answer: eyebrow "2 of 6 to go over · topic"; the student's answer marked, with the right one; the comment with its reason
  or working. "You left this one open" has the ring in the place of a disc. A typed word that was missed has "Mine means
  the same", which counts it as correct, with "Undo" in its place to take it back; so has a number only where it is the
  right one in another way to write it ("1.250" for 1250), or the more exact one its solution comes to (311.6 for 312). A mistake the question names has it not. A word that turns the right one down or sets another beside it
  ("not the stroma", "reduced NADP+") is "Not quite", with that button as any other. Where else a right answer stands
  whole in what was typed ("stroma fluid"), the page doesn't call it wrong: the "?" disc, "Does yours mean the same?",
  "The answer is stroma.", and right under it "Mine means the same", before the reason. Until it is pressed it isn't counted
  as correct, and the results say "1 to decide". The page's count and the student's stay apart: "6 of 9 correct · 1
  counted by you". Foot: "Results" and "Next"; on the last "Back to the results", also once that one was counted.
- A test from Claude is still there when the page loads again, as far as the browser lets it be. The page doesn't speak
  of it. Start over ends it. Open in two tabs, each keeps only what it changed, and once it is handed in, one that still
  runs no longer changes what is kept.
- In a short test Settings say "Whole test", and Start over clears that test alone: "Clear this short test? The
  lesson’s answers stay."
- A test that was refused or can't be read says so in the page's own two sentences, with no Details: what was found names
  its topics and answers, and goes to Claude alone.
- While Claude writes one: "Writing your test", its subject, level and how many questions there are so far.
- Must not: say right or wrong, or name a topic, before it is handed in; call a question left open wrong; lead with a
  percentage or a grade.

### States that are not steps

All use the card, the type and the spacing above, at most two short sentences and one action.

- Loading: the head and the card's edge at once; inside, bars with radius 4 where the goal (two, as tall together as
  its two lines), the photo (248 × 138, 296 × 164 at 1050px+; on a phone the full width, 240 tall), its caption (one) and credit (two), the
  count line and the steps (five, 16 tall, 36 apart) will be; the main button's outline. The head's buttons keep their
  room and are not seen until there is a lesson. The eyebrow says "Writing your lesson". No spinner. The bars are
  `--ds-hair`: `--ds-fill` is itself one of the grounds a chat may have, and would not show on it. In the reader's own
  colours each is an outline in `GrayText`.
- What Claude has written takes its bar's place as soon as it is whole, though the step or the lesson it is in is not: the
  topic in the head, the goal, the photo's caption, each step's name. A sixth step adds a row, a seventh makes two columns
  (a tenth, at 1050px+).
- Once it is all there the eyebrow says "Getting photos and sources", and the card is laid out as the opening page will
  be, so what is written stays where it is when that comes. The page learns only then how tall the photo is, or that none
  was found, how long its credit is, and a skill's safety notes; what is under them moves. On a phone the photo's bar is as
  tall as a tall photo, and nearly as a 4:3 one, so most photos hardly move the steps; a wide one brings them up. Where the
  chat caps the view, the list folds then too.
- A practice set has a bar for its subject and one for its count: "Writing your practice problems".
- A lesson that cannot be shown: heading "This lesson can't be shown", one sentence, main "Ask Claude to make it again",
  fold "Details". The same card says that nothing reached the page, that the lesson was stopped, or that it isn't ready
  (the call failed: no button, since Claude has the error and usually tries again). The head keeps the topic if it is known.
- Python did not load: a comment with a `--ds-text-2` rule, "Python didn't load.", secondary "Try again"; the main becomes
  "Check without running", which sends the student's answer to Claude to check. After it the main is Continue; the step has
  a ? and comes back at the end, since the page cannot tell if the answer is right. Its line says "sent to Claude to
  check", or "not checked" where the chat did not take the message; so do its rows in the lists of steps and in the recap,
  in a word ("Sent", "Not checked").
- What became of a message: one caption line under the button that sent it, brought into view as it goes, with "Back to the
  chat" (secondary) under it where the lesson covers the chat.
- A message the chat did not take: that line, a read-only field with the text, and "Copy" (secondary). Once copied the line
  says "Copied. Paste it into the chat."
- An empty review: the Review row is not shown.

### The pages of an account

Signing in, My lessons, the questions before something is deleted, what is kept, and what to do when something went wrong
(`worker/pages.js`). A child has to be able to follow them, so they have less than the lesson page.

- Anatomy: "Visualize" where the lesson's title is, with Sign out at the right on My lessons; one card; its foot with the main
  button at the right and at most one more at the left. My lessons has two links under the card.
- Sizes: the card is as wide as the text (34em) and its padding, in the middle. Page padding, card padding, radius, edges and
  buttons are the lesson page's. Text is `--ds-head` or `--ds-body` and nothing smaller: no caption, also not for a date.
- My lessons is a ruled list as in Contents: the title at 600, under it what it is and the day. All of the row opens the lesson
  but the word Delete at its end, `--ds-text-2` and underlined.
- One green button at most, for the way that loses nothing: "Keep it" is green, "Delete it" is a secondary button.
- Words: a heading that says what is so, then two or three short sentences, then what to do.
- Must not: run a script, load a file, show an icon without its word, or name the lesson to someone who isn't signed in.

---

## 5. Fewer values than today

0.5.0's counts were measured inline at 760px across a walk of a lesson.

| | 0.5.0 | This system |
|---|---|---|
| Font sizes | 18 in use (39 declared) | 3, plus code 15 |
| Line heights | 41 computed | 4 (28, 26, 20, 24) |
| Weights | 6 (400 to 800) | 2 (400, 600) |
| Spacing values | 23 | 6 on one scale, plus one derived 56 in the run |
| Radii | 10 | 3 and round (4, 8, 12, 999) |
| Border and line widths | 3 (1, 2, 3) | 2 (1 edge, 3 rule) |
| Text colours | 15 | per look: 2 structural, 1 for what is off, 4 result and help, 2 "on" colours |
| Shadows | 1 inline, 31 declared | 1, and those drawn in a 3D picture |
| Icon sizes | 8 | 2 (16, 20), and mark discs at 24, 20 and 16 |
| Single-line control heights | 11 (26 to 48) | 2 (36 and 44; 44 on touch) |
| Button looks | main, outline, quiet text, small, how-sure, Ask, Ask list, nav, chips, pills, tabs | 5 kinds, one state set |
| "Picked" looks | 3 | 1 (the text-colour rule, a filled ring or segment) |
| Disabled recipes | 5 | 2 (the main button's, and every other's) |
| Callouts with a left bar | 8 versions | 1 (the comment) |
| Breakpoints | 8 media widths, 2 container widths, 3 in JS | 2 (600, 1050) |
| Styles | 16, 12 of them forcing a mode | 3, each a set of tokens |

---

## 6. Styles

Three styles instead of sixteen, picked from a visible row in Settings. Each is a set of
tokens and nothing else.

| Style | Feel | Sets |
|---|---|---|
| **Claude** (default everywhere, and always in the chat) | Claude's own look | nothing: Claude's variables |
| **Paper** | a squared page with plain sheets on it | the page: `--ds-fill` with 24px squares in `--ds-hair`; the card and the rail: `--ds-surface`, so no squares behind text. Words on the page itself (the running head, the Next line) stand on plain `--ds-fill`. Every colour is one of Claude's variables, light and dark |
| **Bold** | strong lines, easy to see | edges 2px in `--ds-text` on the card, answers and outlined buttons; strong weight 700; card fill `--ds-surface` |

**What a style may set:** the page ground (none, a colour role, or one with the 24px squares, which stay outside the
card), the card fill (none or one role), the edge weight (1 or 2px) and its role, and the strong weight (600 or 700).
In tokens: `--ds-ground` and `--ds-card` (both `none` in Claude's look), `--ds-behind` (what is behind words on the page
itself, nothing in Claude's look), `--ds-line`, `--ds-edge` and `--ds-control`, and `--ds-strong`. Bold's 2px edge puts the
main button 26px from the card's corner (18 on a phone).
**It may not set** sizes, spacing, layout, the font, the rule, component rules or `!important`. The Mode, Text and Font
settings work in every style. A style saved by an earlier version that is gone falls back to Claude.

**Why three:** the sixteen changed only the skin on one layout, twelve of them forced a mode and fought the Mode setting,
four ignored the Font setting, and each one multiplies the screens to keep right (16 styles × 5 views × 2 modes is 160
versions of every screen).

---

## 7. What changed from 0.5.0's choices

- **Ask moves out of the card, to the head beside the view and settings buttons, and its list opens at the end of the
  section.** The card's foot then holds its two actions; the question is never pushed down.
- **The side panel and full screen start in Claude's look**, not Playful, so the lesson looks the same when it moves.
- **The lesson's title is a running head** at 14px, so each step's own heading leads.
- **The steps' numbers and marks stand beside the card from 600px, and their names come out over it.** On a phone Contents
  opens in the card's place.
- Quiet text buttons become outlined ones; the opening page lists its steps open; the code block follows the look; the
  pseudocode starts folded below 1050px, and for beginners at every width.

---

## 8. Decisions

Where the directions, the judge and the fixes of this round pulled apart, this is what was decided and why.

- **The names come out over the lesson, and nothing stands beside the card but the rail.** Until 25 December 2026 a list
  with names and summaries was open beside the card from 1050px, and Contents opened in the card's place below that. Now
  there is one rail at every width, with its names over the lesson when they are wanted, and the card has the room.
- **Later names are to be had while a question is open.** The judge suggested hiding them, since one could give an answer
  away. But the titles and summaries of every step are what lets a student go where they
  want. The lesson's author is told instead that no name, summary
  or goal may answer a question. Only the Next line waits until the question is settled.
- **How sure keeps three choices** (Not sure, Think so, Sure).
- **The recap keeps its text box.** Explaining in your own words is the most useful thing on that page.
- **The rail keeps the number beside the mark**, so a step can be spoken of by its number.
- **The card is 880px at most** (600 in the mock, 696 until the names left the side), so a picture has its words beside it,
  and the run's pseudocode, code and tables have room; lines of text are still held to about 69 characters.
- **Playful is gone.** Its raised buttons need shadows of their own and thick edges, which a style may no longer set.
