# What the owner said about the lesson page on 25 December, 08:03 UTC (wins over everything older)

Seen at 1280 wide (list of steps 352 px, card 696 px, the step "Watch it in 3D" of `lessons/sn2`): the side bar is far too big beside the lesson; do it as Google Docs does, so that it lies over the page. And what teaches in a lesson, not the questions, is to be explained as to a five-year-old.

## A. The list of steps, the Google Docs way (part "page": claude/rh-page-wip)
Picture of what is meant: `lesson-list-over.png` (made by the main session by putting a style over the page; it shows the idea, not the finish).
1. **The lesson has the room.** Beside it there is never more than the narrow rail (48 px: goal, numbers, marks, recap), at every width from 600 px up. The wide open list that pushes the card aside is gone, and so is the setting that kept it open.
2. **The names come over the lesson, not beside it.** Pointing at the rail (a mouse, after a short moment, so that passing by does not open it), pressing the button at its top, or the keyboard in it, opens the same list with names, summaries and marks as a panel that lies over the card: the numbers stay exactly where they are, the names come out to their right, and nothing under it moves. It closes when the pointer leaves it (with a little patience), by a press on a step (which goes there), by a press beside it, by Esc, by the button. Touch: the button or a press on the rail's button opens it; a press on a number goes to that step as before.
   This replaces "Contents opens in the card's place" from 600 px up. On a phone it stays as it is (the bar's track opens it), unless the same panel is simply better there too: weigh it.
3. **The card is wider and in the middle**: up to about 880 px where there is room, so that pictures, 3D, runs and code are larger. Lines of text stay as long as they read well (`--ds-measure`); the room beside a short text is used where a step gains by it (a picture beside its words), and no step looks like a narrow column in an empty card. Weigh 800, 880 and 960 on the real steps; the side panel (about 620 px) and the chat (717 px) stay as good as they are.
4. The owner has turned down before: noise, boxes in boxes, things that jump. The panel is quiet: one surface, one edge, a soft shadow, no veil over the lesson.
5. `docs/design/system.md` says so now: "Contents and Settings open in the card's place, never over it" no longer holds for the list of steps; the table of widths, tokens (`--ds-outline`, `--ds-card-max`), the settings, the tests follow. Settings stay as they are.

## B. Names in the 3D picture (part "page")
The owner missed names on the parts before. In a rig (`src/page/rigview.js`) the reader now has to match eleven colour patches under the picture with eleven parts, three of them in the same colour. Put the names at the parts in the picture (small, readable, a short line where the part is small, never on each other, none for a part that is behind another, following while it turns), and take from the legend whatever is said in the picture; parts of one colour that are one kind of thing are one entry. Where there are too many parts for names, the legend stays. A check with the cube, the balisong and `lessons/sn2`.

## C. Explain it like I'm five (part "words": claude/rh-eli5, wt/eli5, later joined)
See `eli5.md`.
