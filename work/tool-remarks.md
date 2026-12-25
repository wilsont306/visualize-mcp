# Faults of the tool found by writing five real lessons (24 Dec)

Found by five writers and five separate reviewers (`lessons/result.json`, `toolRemarks` and `open`). For after the lesson pages are joined; line numbers are from `claude/real-host` and will have moved. Overlaps with `as-written.md` part B (points 4 and 5): do them once.

## Teach worse than they should (first)
1. **The recap never shows the lesson's own `keyPoints`** (all five lessons). `keyPoints()` in `src/page/lesson.js` ~1940 takes the first four reasons. `docs/lesson-format.md`, `src/lesson/schema.js`, `src/learn.js`, `src/lesson/check.js` promise otherwise. Tried: use `lesson.keyPoints` when there are any.
2. **A typed wrong answer gets only "Not quite"**: `typedView()` `grade()` ~1285 always returns `why: ''` although the lesson gives a reason for each expected wrong number (pyramid). Tried: find the entry in `q.wrong` with that answer.
3. A typed answer with its unit or noun ("20 rounds") is marked wrong when the answer is a bare number (sort, "How many rounds…").
4. Order and label questions take no hint, no reason and no second case; the review asks the very same again. After a right answer the label question gives no reason.
5. A practice problem with options gives no reason after a right answer, and the numbers of an earlier problem it needs are gone from the page.
6. On a phone `placeNarrow` (`src/page/doodle.js`) can put a name nearest to a shape it does not mean, which turned a lesson's main fact round; `teach` should check each drawing for it and say so.
7. A question cannot show a drawing or photo beside it (only label can); a drawing step cannot ask anything; a `reveal` can only show a drawing that is also a step.

## Look wrong
8. The merge sort run does not draw the second list and scales the bars to the largest number present at that moment, so numbers vanish and bars jump.
9. `style: 'dashed'` is drawn solid (`pathLength` 1 in `doodle.js` ~469 against `stroke-dasharray` 6 5 in `lesson.html` ~657).
10. Short options with a number and a word ("3 merges") are set in the code font (`looksLikeCode` ~1083); review cards quote earlier answers in it too.
11. Two full stops: "The answer is: … is left.."
12. Faded shapes under filled ones show through (`.doodle.dim` by opacity); a name's line can end on a neighbour (`aimer`).
13. At 1080x720 and 1000x800 the main button is cut or below the edge on the goal card, beside pseudocode and beside a step's photo (which is only ~270 px wide).
14. Pseudocode beside a run cannot be folded away for beginners.
15. The photo credit keeps the wiki's "( talk )" (`src/media/commons.js`).
16. The notes of a predicted program appear twice after a wrong guess.
17. The time on the start card counts blocks, not words: about 5 min for 1000 words.

## Photos
18. Commons answers 429 with `retry-after` (seconds to the next minute); the server gives up at once and the photo loses author and licence. Wait that long once, ask again.

## On the website, not in the chat
19. In the stand-alone page Ask, "More problems like these", "Send to tutor", "More practice" open "Copy this into the chat to send it", and there is no chat. Say that these are answered in a chat with learn and link to how to get it, or leave them out.
20. The two photos of the cell lesson come from Wikimedia's servers; keep copies with the site (both public domain; check the others' licences and keep the credit).
21. `site/hero/scenes/pyramid.js` ~32 says "Five gaps, perhaps to spread the weight"; the lesson corrects that (the leaning slabs lead the weight aside).
