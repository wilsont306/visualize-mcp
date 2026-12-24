# The lesson page's design system

The owner picked this on 22 December 2026 from three directions drawn on the real page: **A, the doc**, with the filled
✓ ✗ ? marks and the sticky foot of B, the player, and three styles in place of sixteen. The page is built to this file.
A part that needs a value that is not here either changes, or the value is added here first.

A lesson reads like a short, well-made document you work through. A contents list runs down the side, each step is a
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

1. **A lesson is a document you work through.** A contents list down the side, numbered sections, one task per section,
   one main button at the section's end. The student can see the whole at a glance and go anywhere in one tap.
2. **Claude's look, the same everywhere.** Claude's colours and font in the chat, the side panel and full screen; no fill
   of our own, 1px edges, no shadows. Our own colour is the green main button and nothing else.
3. **One rule says "this one".** A 3px bar in the margin, 12px left of the text, marks the current step, the chosen
   answer and each result. Its colour says which (text colour: here or chosen; green, red, amber: the result; blue: a
   hint). A result never relies on colour: it always has its mark, a filled disc with ✓, ✗ or ?, and its word.
4. **Nothing moves unless the student moved it.** The head, the rail or outline and the card keep their places from the
   opening page to the recap. Contents and Settings open in the card's place, never over it. Nothing scrolls inside a box.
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
| `--ds-cap` | 14 / 20 px | 400, 600 | the running head, eyebrows, captions, credits, sources, notes, the rail's numbers, outline rows at 1050px+, segment labels, the Next line |
| `--ds-code` | 15 / 24 px mono | 400, 600 | code, pseudocode, typed code answers, the diff, line numbers, variable names in figures |

- A type token is a size with its line height, for the `font` shorthand:
  `font: var(--ds-strong) var(--ds-cap) var(--font-ui)`. `--ds-head-row`, `--ds-body-row`, `--ds-cap-row` and
  `--ds-code-row` are the line heights alone, for a part that sits level with a line.
- `--ds-typed` is `--ds-code` in a box the student types in: 16px or more on touch, since an iPhone zooms in on a box with
  smaller text.
- Inline code is `--ds-code` in body text and takes the text's own size in headings and captions. It never changes the
  height of its line.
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
| `--ds-r-sm` | 4px | inline code, bars in the run, swatches |
| `--ds-r-md` | 8px | buttons, segments, fields, code blocks, photos, hover fills, outline rows |
| `--ds-r-lg` | 12px | the card |
| `--ds-r-round` | 999px | answer rings, mark discs |
| `--ds-line` | 1px | every edge: card, rows, rings, fields, buttons, segments, the foot's rule |
| `--ds-rule` | 3px | every "this one": the margin rule, the current step, the current pseudocode line, the diff's underline, the focus ring |
| `--ds-ring-gap` | 2px | from a control to its focus ring |

### Sizes

| Token | Value | Used for |
|---|---|---|
| `--ds-tap` | 36px with a mouse, 44px on touch | tools, rail rows, plan rows, segments, folds, compact secondary buttons; the least width of any button or segment |
| `--ds-tap-main` | 44px; in the foot 48px on touch | the main button, secondary buttons, answer rows, Ask's questions, fields, Line notes buttons |
| `--ds-icon` / `--ds-icon-tool` | 16 / 20px | icons beside words / tool icons |
| `--ds-mark` / `--ds-mark-rail` / `--ds-mark-track` | 24 / 20 / 16px | mark discs in the card, Contents and the outline, and answer rings / discs in the rail / discs in the phone's track |
| `--ds-num` | 24px at Normal text, grows with the text | the column of a number before a line, and the ring of a number. Two digits fit, so the lines after 9 and 10 start on one edge. The number stands at the column's start, on the text edge |
| `--ds-rail` | 48px | the rail's width |
| `--ds-outline` | 352px | the open outline (one line of a 36-character name at 14px/600) |
| `--ds-card-max` | 696px | the card at 1050px+ (prose stays held to `--ds-measure`; the room is for the run, code and tables) |
| `--ds-photo` | 248px | the opening page's figure column at 600px+ |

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
| `--ds-fill` | `--color-background-secondary` | #F5F4ED | #262624 | hover, the current outline row, code blocks, inline code, the disabled main button | — |
| `--ds-surface` | `--color-background-primary` | #FFFFFF | #30302E | only where something must be opaque: a table's sticky column, the run's tag, a sticky bar in full screen | — |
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
  light #FFFFFF, #FAF9F5, #F5F4ED; dark #141413, #262624, #30302E and the owner's #181818. The floors above hold on all of
  them.
- A mode the chat is not in (Light or Dark, picked in Settings): Claude's variables are the chat's, so the page leaves
  them out, takes the documented values of the mode picked, and paints `--ds-surface` behind itself. It is the one time the
  page paints a ground in Claude's look.
- Diagrams and the run keep the idea colours from `palette.js` (graphics only, never text, never a result).
- **The reader's own colours** (a Windows contrast theme) take the place of all of these: fills go, and every edge shows,
  a clear one too. What a fill said is then said in theirs. The main button, a chosen segment, answer ring or line number
  and the current step are `Highlight` with `HighlightText` words, and their focus ring is `Highlight`. A button that is
  off has its words and its edge in `GrayText`. A row that is not in play has its rule in `Canvas`, so one row has the
  rule. A figure keeps its own colours, since its key names them: a diagram, or a bar with no fill, on `--ds-surface`.
- **The default full-screen style is the same set** ("Claude"): the page stays see-through in the side panel and full
  screen, and Claude's own panel colour shows behind. The student may pick another style (section 6).

### Elevation

None. No shadows, no blur, nothing over the card except a focus ring. The only layering is the 1px edge of the card. Two
parts stick, and only where the host gives the page its height (the side panel and full screen), each with `--ds-surface`
behind it and a hairline at its inner edge: the foot, at the window's bottom inside `safeAreaInsets.bottom`, when the step
is taller than the window; and the phone's bar, at the top. Inline nothing sticks: the chat scrolls, not the page.

### Motion

| Token | Value | Used for |
|---|---|---|
| `--ds-dur-1` | 120ms | colour changes: hover, pressed, chosen |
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

The layout follows the width the page gets, not the display mode. Three widths, two breakpoints: 600 and 1050px.

| | Phone and narrow panel: under 600px | Chat and panel: 600 to 1049px | Full screen: 1050px and up |
|---|---|---|---|
| Seen at | phone 320 to 430 inline; the side panel dragged under 600 | chat column 600 to 760; side panel at its opening width (about 620) | full screen 1050 to 1920 |
| Page padding | 16 (12 under 360), plus safe-area insets | 16, plus insets | 32, plus insets; the page is centred, max 1080px wide |
| Head | the bar: running head over the track of marks, then Ask, Full screen, Settings (44px) | running head left; Ask, Full screen, Settings right (36px, 44 on touch) | as at 600 to 1049, over both columns |
| Contents | in the bar's track; one tap opens Contents in the card's place | the rail: 48px, numbers and marks, current ruled; Contents opens in the card's place | the outline: 352px, open, one line of name and one of summary, marks at the end, current ruled and filled; folds to the rail without moving the card |
| Card | full width, padding 16 | fills the column after the rail and a 16px gap; padding 24 | max 696px after the outline and a 32px gap; padding 24 |
| Prose | about 38 characters a line at 390 | about 66 at 717, 56 at 620 | about 66 (held to 34em) |
| Main button | at the foot; it takes the row's width beside the secondary | at the foot, right | at the foot, right |
| Next line | under the card | in the foot's left slot; under the card when the foot has a second action | none beside the open outline, which shows what is next; with the outline folded, as at 600 to 1049 |
| Opening page | goal, photo across, caption, the steps, foot | goal across; the steps beside the photo (photo column 248) | as at 600 to 1049 |
| Code | the code block runs to the card's edges | in the card | in the card |
| Pseudocode in the run | folded to the line in play | folded to the line in play | open beside the bars |

- The card's left edge is the same in every state at a given width (80px at 717 and 620, 484 at 1280, 16 on a phone),
  the opening page included: the rail is there from the first view.
- The running head starts at the side column's left edge; the tools end at the card's right edge.
- Inline the page is as tall as its content; nothing scrolls inside it. A step should fit about 560px at 717, a
  missed question included, measured to the main button's foot. Where a known cap is smaller than a step, the step's longest
  part folds (the opening list to its count line, the pseudocode to its line) and a line above the card offers full
  screen.
- In the side panel and full screen the page fills the height and scrolls as a whole; the foot sticks when the step is
  taller than the window, and the main button and the last line clear `safeAreaInsets.bottom` (Claude's message box) by
  16px.
- The rail never scrolls inside itself. When its rows are taller than the card inline, it shows the numbers around the
  current step and "+N" at each cut end; "+N" opens Contents, which shows every step.
- Under 360px: the Ask button shows its icon only (44 × 44, named "Ask"). The track shows the slots around the current step
  with "+N" at each cut end when they don't all fit.

---

## 4. Components

Each part: anatomy, sizes, states, and what it must not do. States, when they apply: rest, hover, focus, pressed,
disabled, current, done (✓), missed (✗), unsure (?).

### The running head and tools

- Anatomy: the lesson's title; then Ask (icon and word), Full screen (or Back to the chat in full screen), Settings.
- Sizes: title `--ds-cap`/600 `--ds-text-2`, one line, ellipsis. Tools 36 × 36 (44 on touch), icon 20, 4 apart. Ask is a
  compact secondary button (below).
- States: tool hover and open (`aria-expanded`): `--ds-fill` ground, `--ds-text` icon. Focus: the ring.
- Must not: hold the step's name, a count, or anything that changes as the student moves; grow a second row except on a
  phone.

### The card and its heading

- Anatomy: [eyebrow] → numbered heading → the step's body → [comment] → [Ask's list] → foot.
- Sizes: no fill, 1px `--ds-edge`, radius 12, padding 24 (16 under 600). Heading `--ds-head`/600; its number in
  `--ds-text-2`, 12px before the words, which hang (a wrapped line starts under the first word). 12px under the heading.
- The main button sits 25px from the card's corner, its edge and its padding (17px under 600px), on every kind of step.
- States: the card itself has none. The current step is shown by the rail and outline, not by the card.
- Every step has one h2, its heading (the goal and the recap have no number). It takes the focus when the step opens, and
  Tab goes from it to the step's own controls first.
- Must not: carry a kind label ("CHECK YOURSELF", "READ"), a step count ("3 of 5"), a shadow, a fill, or a second border
  width. Nothing inside it bleeds to its edges except rules and rows, which reach 12px into the padding.

### The eyebrow

- One line above what it labels, `--ds-cap`/600 `--ds-text-2`, sentence case, 4px above its subject, optional 16px icon.
  Words that need a second line (a review card's, on a phone) wrap beside the icon, which stays level with the first.
- Used for: "Goal" (opening page), the kind of question where it changes what you do ("Predict", "Put in order", "Label
  the diagram"), "Review 1 of 2" (review card), "Ask", "Go over these", "Contents" (outline), the opening page's
  "5 steps · about 6 min · beginner".
- One of several questions or problems says which: "Problem 2 of 5", then a track of 16px marks (✓, ✗, ? as answered, the
  one in play as its number on `--ds-text`, an 8px ring for the ones to come). It stands over the question, not over the
  heading. The number's disc is 16px at Normal text, grows with the text, and is wider for two digits.
- A review card has one eyebrow for both: "Review 1 of 3 · Predict".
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
  presses it when focus is in the card and not in a field.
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

### The rail (600 to 1049px)

- Anatomy: Contents tool at the top; then one row per step: goal (◎), 1 to N, Review (↻ and its count, once something
  comes back), Recap (flag).
- Sizes: 48px wide; rows 36 tall (44 on touch); number `--ds-cap` centred in a 20px column 8px from the left; a 20px mark
  disc at the right. The Contents tool's icon sits on the numbers' centre line.
- States: current: a 3px `--ds-text` bar at the left, 20px tall, number in `--ds-text`/600. Right ✓ / missed ✗ / unsure ?:
  the number stays and its disc sits beside it, filled in the result's colour, the glyph in `--ds-on-mark`. Done with
  nothing to mark (read, watched): a ✓ disc filled `--ds-control`. Not tried: the number alone in `--ds-text-2`. Hover:
  `--ds-fill`. Focus: the ring inside. Contents open: the tool pressed.
- One Tab stop; arrows, Home and End move inside it.
- Must not: show names (they can give away an answer; names live in Contents); scroll inside itself; colour a number to
  show a result.

### Contents in the card's place (600 to 1049px)

- Anatomy: "Contents" heading with "5 steps · about 6 min" beside it (`--ds-cap` `--ds-text-2`); a ruled list of rows; foot
  with "Back to step N ↵".
- Rows: number or icon (24px column, `--ds-text-2`); name (`--ds-body`, one line) over its summary (`--ds-cap` `--ds-text-2`,
  one line, ellipsis, whole text in the row's name); at the right how it went: the 24px disc and its word ("Read",
  "Watched", "Correct", "Not quite", "Not sure"), or "You are here". Padding 8 × 12; hairlines between.
- States: current: the margin rule and the name at 600. Hover: `--ds-fill`. Picking a row opens that step in the card.
  Esc, the Contents tool or the main button return.
- Must not: open over the card, scroll inside a box, or show more than one line of summary.

### The outline (1050px and up)

- Anatomy: "Contents" eyebrow and a fold tool; rows: number or icon (24), name over summary, the mark disc (24) at the
  end.
- Sizes: 352 wide; rows padded 8 / 8 / 8 / 12, radius 8; name `--ds-cap`/600 `--ds-text`, summary `--ds-cap`/400
  `--ds-text-2`, one line each.
- States: current: `--ds-fill` ground, 3px `--ds-text` bar at the left, number `--ds-text-2`. Done, missed, unsure: the mark.
  Hover: `--ds-fill`. Folded: the rail, in the outline's column, so the card does not move.
- Must not: wrap a name to two lines, float, or push the card sideways when it folds.

### The phone's bar (under 600px)

- Anatomy: one button (the running head over the track) that opens Contents; then Ask, Full screen, Settings.
- Sizes: all 44 tall. Track: one slot per step, 4px apart: a 16px disc with a 10px ✓, ✗ or ?, filled as in the rail; an
  8px ring in `--ds-control` for not tried; the current step a 16px disc in `--ds-text` with its number. When the slots
  don't fit, those around the current step show, with "+N" at each cut end.
- Must not: rely on colour alone (each slot has a shape); be sticky inline (the chat scrolls, not the page).

### Answer options

- Anatomy: a ruled list; each row is a 24px ring with its letter, then the answer.
- Sizes: rows at least 44 tall, padding 8 × 12, reaching 12px into the margins; hairlines above, between and below; ring
  1px `--ds-control`, letter `--ds-cap`/600 `--ds-text-2`; answer `--ds-body`/400. 16px under the question.
- An answer to type is one field, 44 tall, `--ds-body`, half the measure wide at most; under 600px as wide as the card
  lets it. A number's unit (`--ds-cap`, `--ds-text-2`) stands 8px after the field while that leaves it room for eight
  digits (four times `--ds-num`) and a mark, else on a line 8px under it. The note that the field is full goes 8px under
  both.
- Items to put in order are the same rows, the ring with the item's place in it. At the row's end, a tool to move it up
  and one to move it down; one that would move it nowhere does not show.
- Parts to name are the same rows, the ring with the part's number in the drawing, then a list to pick the name from. A name
  longer than its list ends in "…", with the whole name in the list's tooltip. Once checked, the name stands in the list's
  place as text, all of it; a part with none (skipped, or the answer shown) says "Not named" in `--ds-text-2`.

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
  to name: its number stays in its ring, for the drawing, and the disc comes after the name, then "Answer: …" once the
  answer is shown, under the name where the row has no room for it. A typed answer: the disc stands in the field's end, and
  the rule at its side.
- "Try again" takes the marks away and unlocks the answers. A name that was right stays, with its mark. A practice problem
  has no "Try again": it stays open. A typed answer's mark goes as the answer changes; an option that was tried keeps its ✗,
  and looks chosen only while it is the one picked again, until it is checked.
- Check waits for an answer of the student's own, and says what is missing: "Pick an answer first" ("Make a prediction
  first" where it asks for one), "Type an answer first", "Change the order first", "Choose a name for every number first";
  on a missed practice problem, "Change your answer first".
- Must not: fill a row with a result tint; use a border on the row's sides; be shorter than 44px.

### How sure

- After an answer is picked, the foot's left side shows one segment group: Not sure · Think so · Sure. Think so is chosen
  already, so pick then Enter checks as "think so". The main button says Check. Under 600px the group takes a row of its
  own above the main button.
- Segments: 36 tall (44 on touch), `--ds-cap`/600, group edge 1px `--ds-control`, radius 8; chosen: `--ds-text` ground,
  `--ds-on-mark` label.
- Before the group, its label, "How sure?" (`--ds-cap`, `--ds-text-2`). It takes Skip's place: Skip is there until there is
  an answer.
- The first check of a question asks it: not a second try, and not a practice problem, which has its own hints.
- On a segment, the arrows choose and Enter checks, as on an answer.
- Off in Settings ("Just check"): no segments, and Skip stays.
- Must not: replace the main button.

### The comment (the result, and hints)

- Anatomy: a 3px margin rule down its whole height in the result's colour; head: 24px disc and the word (`--ds-body`/600
  in the result's colour): "Correct", "Not quite", "Correct, but you weren't sure", "Not quite, and you were sure"; the
  reason (`--ds-body`, `--ds-text`), at most two sentences, ending "It comes back at the end." (`--ds-text-2`) when it does;
  for code, the diff; one caption line with the fold ("Why each wrong answer is wrong") and the Sources, once the
  question is settled (right, or its answer shown). An open or missed question shows no Sources line.
- Sizes: 16px under the answers; lines 4 apart; text on the card's text edge. Two comments: 12 apart.
- "It comes back at the end." is said once: on the first miss, or on a right answer that was not sure, once that is
  settled.
- "The answer", after a second miss or Show answer, is a comment of its own under the first: a ✓ disc and the word in
  `--ds-right`, the answer, "Why: …", the drawing the question reveals, the caption line.
- What a check says stands straight under the answer, in the place of what the last check said. What the student asks for
  (a hint, the answer) goes under what is there. "Try again" takes a check's comment away with its marks; a hint stays, as
  it is for the next try.
- What the student said is in quotes, in the text's own font and colour, here and on a review card.
- Hint: a second comment under the first, rule and word in `--ds-help`, a bulb icon. The first stays.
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
- Rows: at least 44 tall, `--ds-body`, a 16px arrow at the end, hairlines between, reaching 12px into the margins.
- Behaviour: a tap sends that question, with the step and the answer, as the student's message. Pressing Ask again or
  Esc closes the list; it never sends.
- For the keyboard the list comes right after the button, though it stands further down: Tab on the button goes to the
  first question, Shift+Tab there goes back, and the arrows, Home and End move among the questions.
- What happened to a question ("Check the chat: …") shows where the list was, over the foot, in view. Where another button
  sent it ("Ask the tutor to check it"), it shows right below that button, in view too.
- After a miss the questions do not repeat the Hint button ("Why is my answer wrong?", "Can you show me a similar
  example?", "Which idea do I need here?").
- Must not: show a text box, push the question down, carry a ↵, or look like an answer (no rings).

### The Next line

- One caption line: "Next" (`--ds-text-2`), the step's number and name (`--ds-text`/600), a 16px arrow. The line is a link
  to that step. At 600 to 1049px it sits in the foot's left slot when the foot has no second action; otherwise 12px under
  the card, its words on the card's text edge.
- It is one line: a name too long for it ends in "…", with the whole name in its tooltip.
- Shown on reading and watching steps (it is the quiet way to leave a run early) and once a question is answered. Not
  while a question is open or missed (a later name can give the answer away), and not beside an open outline, whose next
  row says it.
- Must not: be boxed or dashed.

### The Sources line

- One caption line at the end of the step's text: "Sources 1, 4", each number an underlined link with the source's title
  as its tooltip. 16px under the text, 16px over the foot's rule.
- A question shows it once it is settled, in the comment (above).
- Must not: use brackets, or say the sources' names (the recap lists them).

### The opening page

- Anatomy: eyebrow "Goal"; the goal at `--ds-head`/600; then two columns: the steps (eyebrow "5 steps · about 6 min ·
  beginner", then one row per step: number in a 24px column, name) and the figure (photo, caption, credit); foot: "Test me
  first" (secondary) and "Start" (main).
- Sizes: 16px under the goal; columns 1fr and 248, 24 apart; rows 36 (44 on touch), names wrap whole; photo radius 8 in
  its own shape; caption and credit `--ds-cap` `--ds-text-2`, the source link underlined. On a phone the photo comes first,
  full width, then the steps. With more than six steps, the list runs in two columns under the figure.
- A tall photo keeps the 248px column and is held to 240px in height, at the column's start, so the opening page is no
  taller for it.
- States: rows hover `--ds-fill`; picking one opens that step. No photo, or one that fails: the steps take the width.
- Must not: fold the steps behind "See the steps", show the goal twice, or crop the photo.

### Settings

- Opens in the card's place, like Contents. Heading "Settings"; one row per setting: label (`--ds-cap`/600 `--ds-text-2`,
  96px column) and a segment group: Show (One step · Whole lesson), Mode (Match the chat · Light · Dark), Text (Normal ·
  Large · Larger), Font (Plain · Wide · Book), Checks (Ask how sure · Just check), and in the panel and full screen Style
  (Claude · Paper · Bold). Rows 12 apart. A fold, "About this view". "Start over" (secondary; it asks first). Foot: "Done ↵".
- With Style goes one caption line, beside its segments or under them: "In the chat, lessons keep Claude's look."
- Esc closes it. Enter on a segment chooses it, never presses Done.
- Must not: use a select or a list; push the card down; stay open over the step.

### The code area

- Language tabs: a segment group, 12px above the code.
- Block: `--ds-fill` ground, 1px `--ds-hair` edge, radius 8, padding 12 × 16, `--ds-code` in `--ds-text`, no resize grip.
  Gutter: numbers in `--ds-code` `--ds-text-2`, right-aligned, 1px `--ds-hair` rule; a line with a note: `--ds-help`/600,
  dotted underline. Lines too long scroll sideways with a fade at the edge, never wrap.
- On a phone the block runs to the card's edges, and its numbers sit on the text edge, so 33 characters fit at 390px.
- On touch the numbers are labels; a "Line notes" row under the code has a 44 × 44 secondary button per noted line.
- Output: a comment with a `--ds-text-2` rule and the label "Output". The guess field: 44 tall, `--ds-code`.
- Diff (in the comment): labels "You" and "Python" in `--ds-cap`/600 `--ds-text-2`; values in `--ds-code`; the differing
  characters at 600 with a 3px underline, `--ds-wrong` for yours, `--ds-right` for Python's.
- Must not: be a dark box in a light look; use a size other than `--ds-code`; offer three actions at the foot.

### Tables

- No box. A 1px `--ds-hair` rule above, under the header row and between rows; header `--ds-cap`/600 `--ds-text-2`; cells
  `--ds-body`, padding 8 × 12; the first column `--ds-strong`. Wider than the card: the table scrolls sideways with its
  first column held (on `--ds-surface`).
- Must not: use a second rule weight or fill the header.

### Figures and the run

- A figure is the picture, then its caption (`--ds-body`, what to notice), then its key (`--ds-cap` `--ds-text-2`, 12px
  swatches with radius 4).
- The run: bars 160 tall (220 at 1050px+), 1px `--ds-text-2` edges, radius 4 at the top; values `--ds-cap`/600; the index row
  `--ds-cap` `--ds-text-2`; pointers in `--ds-code`/600 `--ds-help`. The narration is the figure's caption, 56px under the bars.
  Under the key: "Move 6 of 37 · 4 comparisons · 0 writes" (`--ds-cap` `--ds-text-2`) and a compact "Back".
- The run's own move is the main button: "Next move ↵" while moves remain, then "Continue". Play is the secondary. Leaving
  early is the Next line or the rail.
- Pseudocode: `--ds-code`, numbers `--ds-text-2`, the line in play in `--ds-text`/600 with the margin rule. Below 1050px only
  that line shows, with a fold "All 6 lines".
- Must not: put the explanation far from the bars; make Continue louder than the run's own move.

### Pictures in 3D

A question beside a flat page, as a textbook prints it. The press that takes the answer turns the page into 3D: the thing
grows out of it. `src/scene/` works the picture out and knows no page; `src/page/scene.js` puts it on one.

- **On the card**, from the top: the question, the picture, its caption (what is on it, `--ds-cap` `--ds-text-2`), the
  answers, the comment.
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
- **The steps** after the proof are the main button, with "Back" beside it; what a step did stands under the picture, in
  the place of the answers, the first line in `--ds-strong`. A review ends with the proof.
- **Names** stand left and right of the thing where the picture is at least 480px wide and has room for both. Elsewhere the
  letters stay, and the names are a list under the picture (`--ds-cap`), only of the parts that are there now. A part that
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
- **A hand or the keyboard on a part or its name** lights the name (`--scene-now`) and makes the other parts paler. A press
  that moved 5px is none: it was for the page. Nor is the second of two within 300ms in one place: what it meets has only
  just come up under the hand. A finger's press counts where the finger was, even if the browser gives it to a button beside
  that, and on the dot at the end of a name's line it means that name. No part is pressed while the picture changes, or while
  a step waits or moves.
- **Movement:** the change takes 1100ms with the answer and 500ms by the switch; a step takes 700ms, and so do the ways to a
  part and back (260ms before a step). A step waits for a change that is not over, and a change for a step. On a device too
  slow to draw it, a step is there at once. With reduced motion everything is. The words change first, before anything is
  drawn.
- **A screen reader** hears the parts' names from the start, the caption with the answers, "Now in 3D: Body, Plug, …" when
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
| Height | 250 to 340px with names beside the thing, 190 to 300px with letters. It is known from the width, before anything is drawn |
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

### The review card

- Eyebrow "↻ Review 1 of 2"; the original step's numbered heading; one caption line: You said "about the same". Try it on
  a new case.; then the question as on any question step. In the outline, all review cards are one "Review" row with a
  count.
- The caption line's other words: "You guessed this one right. Try it on a new case.", "You skipped this. Try it on a new
  case."; with no new case, "Try it again.", "Now show you know it.", "Try it now."
- Must not: show the earlier answer in a code chip, or add a row per review card.

### The recap

- Order: heading "Recap"; "Explain it in your own words" (`--ds-body`/600) with the goal as a question (`--ds-text-2`); a
  three-line field and "Send to Claude" (secondary); the tally (`--ds-cap`: ✓ 1 correct · ✗ 1 not quite · ? 1 not sure,
  marks in their colours, numbers `--ds-text`/600); "Go over these": ruled rows (number, name, what you said, mark and
  word), each opening its step; folds "Key points" and "Sources (4)"; foot: the one thing most worth doing next ("Review
  the 2 ↵", "Answer the 1 you left", or "Practise more").
- Start over is in Settings.
- Must not: lead with the score, set a number larger than the heading, or fold the explain prompt.

### States that are not steps

All use the card, the type and the spacing above, at most two short sentences and one action.

- Loading: the head and the card's edge at once; inside, `--ds-fill` bars with radius 4 where the goal (two bars, 28
  tall), the photo (248 × 138) and the steps (five bars, 16 tall, 36 apart) will be; the main button's outline. The
  eyebrow says "Writing your lesson". No spinner.
- A lesson that cannot be shown: heading "This lesson can't be shown", one sentence, main "Ask Claude to make it again",
  fold "Details".
- Python did not load: a comment with a `--ds-text-2` rule, "Python didn't load.", secondary "Try again"; the main becomes
  "Check without running".
- A message the chat did not take: one caption line under the button that sent it, a read-only field with the text, and
  "Copy" (secondary).
- An empty review: the Review row is not shown.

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
| Shadows | 1 inline, 31 declared | 0, but for those drawn in a 3D picture |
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

Three styles instead of sixteen (the owner: "Cut to 3 or 4"), picked from a visible row in Settings. Each is a set of
tokens and nothing else.

| Style | Feel | Sets |
|---|---|---|
| **Claude** (default everywhere, and always in the chat) | Claude's own look | nothing: Claude's variables |
| **Paper** | the owner's "white wallpaper grid": a squared page with plain sheets on it | the page: `--ds-fill` with 24px squares in `--ds-hair`; the card and the outline: `--ds-surface`, so no squares behind text. Words on the page itself (the running head, the Next line) stand on plain `--ds-fill`. Every colour is one of Claude's variables, light and dark |
| **Bold** | "bold and clear" | edges 2px in `--ds-text` on the card, answers and outlined buttons; strong weight 700; card fill `--ds-surface` |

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
- **The outline opens beside the card from 1050px.** Below that, Contents opens in the card's place.
- Quiet text buttons become outlined ones; the opening page lists its steps open; the code block follows the look; the
  pseudocode folds below 1050px.

---

## 8. Decisions

Where the directions, the judge and the fixes of this round pulled apart, this is what was decided and why.

- **Step names stay visible while a question is open.** The judge suggested hiding later names, since one could give an
  answer away. The owner asked for titles and summaries down the side, and names that come and go would move under the
  student. The lesson's author is told instead that no name, summary or goal may answer a question. Only the Next line
  waits until the question is settled.
- **How sure keeps three choices**, in the owner's words (Not sure, Think so, Sure).
- **The recap keeps its text box.** Explaining in your own words is the most useful thing on that page.
- **The rail keeps the number beside the mark**, since the owner asked for 1, 2, 3, 4 down the side.
- **The card is 696px at most**, not the mock's 600, so the run's pseudocode, code and tables have room; lines of text are
  still held to about 69 characters.
- **Playful is gone.** Its raised buttons need shadows and thick edges, which a style may no longer set.
