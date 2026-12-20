# Lesson page design options

> **Update:** the living notebook was chosen and built, then replaced after a first real test in claude.ai with a **clean and plain** page: no handwriting or squared margin, the goal and its photo first, photos from Wikimedia Commons, and shorter wording. See "Lesson page design" in `docs/HANDOFF.md`. The options below are kept for reference.

> **Light looks:** six light, easy-to-read looks for the clean page, side by side on a real lesson, are in [`light/`](light/README.md), with [research on what people like to study with](light/research.md).

There are five options for the lesson page's redesign. Each mockup shows the same lesson ("Python first steps") in the same eight frames, so they can be compared frame by frame:

1. a note;
2. three states of a predict-then-run code step (before running, not yet, right);
3. a quiz after a wrong pick;
4. practice with a hint;
5. review;
6. the recap.

The options differ in look and in structure, not in how they teach. Every option keeps the same learning rules:
- a guess before Run or Check;
- one primary action per screen;
- a hint before the solution;
- "Not yet" in amber, never red, with no points, lives or timers;
- misses come back in Review;
- the lesson ends by explaining it in your own words;
- the tutor is reachable from every step.

## See them

Open any `mockup.html` in a browser: download it or open it from a clone, since GitHub only shows its source. It needs no network. The buttons at the top switch between 640 px (in a chat) and 1000 px (a browser tab), and between light and dark; `?w=1000&t=dark` does the same from the address bar. Each folder also has full-page screenshots.

The same frame side by side:

**Frame 2b, "not yet", at 640 px (chat width)**
![Frame 2b of each option at 640 px](compare-640.webp)

**Frame 2b at 1000 px (a browser tab)**
![Frame 2b of each option at 1000 px](compare-1000.webp)

**Frame 3, the quiz, at 640 px in dark**
![Frame 3 of each option at 640 px, dark](compare-640-dark.webp)

## The options

| Option | Files | Feel | Structural idea |
|---|---|---|---|
| **Calm focus** | [notes](ui-redesign.md), [mockup](mockup.html) | Paper notebook, hand-drawn headings, plain UI text | A step player: one step on screen, one action bar, an outline rail when wide |
| **Quiet editorial** | [notes](variants/editorial/design.md), [mockup](variants/editorial/mockup.html) | A well-set textbook page: serif text, hairline rules, almost no boxes | A margin column (when wide) holds sources, notes, the hint and "ask the tutor why" beside the line they belong to |
| **Living notebook** | [notes](variants/notebook/design.md), [mockup](variants/notebook/mockup.html) | Warmer hand-drawn notebook, squared-paper margin | One page that grows: finished steps fold to one-line cells that keep how they went, and the open cell holds its own actions |
| **Playful path** | [notes](variants/playful/design.md), [mockup](variants/playful/mockup.html) | Bright, rounded, chunky buttons, a small pebble character | Progress is a trail of stepping stones (across the top, or down the side when wide); feedback comes in the pebble's speech bubble |
| **Developer studio** | [notes](variants/studio/design.md), [mockup](variants/studio/mockup.html) | A small code editor, dark first, monospace headings | Steps are files in an explorer; you type at a `>>>` console, and results come back there as a diff, with a status bar below |

## What each is good and bad at

These summaries come from each option's own Trade-offs section, where there is more detail.

- **Calm focus**
  - Good: the least interface, and the least code to change.
  - Bad: the least distinctive. Its notes have no Trade-offs section, so this line is the reviewer's view.
- **Quiet editorial**
  - Good for adults and reading-heavy topics; it uses a browser tab's width best.
  - Bad: it loses the hand-drawn warmth, a ruled "Not yet" is easier to miss than a filled panel, and notes in the margin can go unread.
- **Living notebook**
  - Good for self-paced learners who like a record of their own work, and for longer lessons.
  - Bad: it is the busiest, it has no Back button, and it is the most to build (the stepper is rewritten). In a chat it is a little taller than calm focus.
- **Playful path**
  - Good for younger or nervous learners, and for short lessons in a chat.
  - Bad: adults may find the pebble patronising, and stickers sit close to gamification. Its notes suggest a plain-tone setting.
- **Developer studio**
  - Good for people learning to code who want real tools.
  - Bad: it is odd for non-code topics (a tennis serve in a file explorer), it has more interface, and feedback in a side pane splits attention when wide.

## Measured

| Option | Inlined fonts | Mockup size | Step height at 640 px: median, and frames over 560 px | Lowest text contrast, light / dark |
|---|---|---|---|---|
| Calm focus | Patrick Hand | 72 KB | 574 px, 4 of 8 | 4.9:1 / 6.0:1 |
| Quiet editorial | Source Serif 4 ×3, Source Code Pro | 147 KB | 578 px, 4 of 8 | 5.4:1 / 5.9:1 |
| Living notebook | Patrick Hand, Inter ×2 | 177 KB | 600 px, 5 of 8 | 5.2:1 / 5.8:1 |
| Playful path | Nunito ×3 | 143 KB | 604 px, 7 of 8 | 5.2:1 / 6.1:1 |
| Developer studio | JetBrains Mono ×2, Inter ×2 | 207 KB | 562 px, 4 of 8 | 5.2:1 / 5.7:1 |

The 560 px target comes from calm focus: one step and its button should fit in one view of the chat. No option meets it on every frame, and the recap is the tallest frame in every option. Living notebook keeps every open cell under 560 px; the folded trail above it adds the rest. Mockup size is mostly inlined fonts: each face adds 20–35 KB.

All five pass `check.mjs` in all four views. Two small fixes were made to calm focus along the way: its input border colour now passes 3:1, and in the 1000 px layout its "Python" label no longer overlaps the first line of code.

## Choosing

The server teaches any topic, so the default look has to suit a physics lesson or a tennis serve as well as Python. That makes calm focus, quiet editorial and living notebook candidates for the default. Playful path and developer studio fit an audience or a topic. They would work best as a second look that a lesson opts into (for example a `style` field), at the cost of maintaining two looks.

Ideas can also be mixed: editorial's margin column or notebook's one-line outcome trail would fit into calm focus's wide layout.

## Tools

Run these from the repo root. They need Playwright with Chromium, and ImageMagick for the WebP files.

- `node docs/design/variants/check.mjs <folder>...` checks a mockup at 640 and 1000 px, light and dark:
  - the eight frames are there;
  - each frame has one primary action;
  - nothing is wider than its frame;
  - the page makes no network requests and logs no errors;
  - the colour tokens meet WCAG contrast (text 4.5:1, borders and focus 3:1).
- `node docs/design/variants/shoot.mjs <folder>` makes `mockup-640.webp`, `mockup-1000.webp` and `mockup-640-dark.webp`.
- `node docs/design/variants/compare.mjs` makes the three comparison images on this page.
- `node docs/design/variants/font-face.mjs <fontsource-name> <weight> [style] "Family"` prints an `@font-face` rule with the font inlined, so a mockup works offline.

Every option uses the same colour token names (`--bg`, `--surface`, `--ink`, `--accent`, `--notyet` and so on). Moving the chosen option into `src/page/` therefore starts with swapping the token block.
