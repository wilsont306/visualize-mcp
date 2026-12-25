# New in the drawing (branch claude/rh-scene-stock, src/ here is at its state)

All of this goes in the same `picture.json`; nothing old changed. The tools here (`see`, `check`, `dots`, `eyes`) now read with the limits of a ready-made picture.

**More room for a ready-made picture:** 90 parts, 140 things with all copies, 320 points in an outline, 8 `small` names. A chat keeps 24, 60, 40 and 4. Still at most 8 names and 6 stages.

**Round on every side** (heart, lung, cell, ash cloud, tooth root): `"round": "all"`, as deep everywhere as it is wide there; `"deep": 4.5` makes it so deep at its deepest.
Rooms and linings `in` it become bags by themselves: leave out their own `deep`. A cloud is one outline, not many balls.

**To a point, with flat sides:** `{ "shape": "path", "points": [[-5,0],[5,0],[0,7]], "round": "standing", "sides": 4 }` is a pyramid. 4, 6, 8, 10 or 12; with `lying` too. A box is a pillar or a nut. A room on its middle line gets the same sides.

**In a circle** (coils of a motor, bolts, threads of the lens, streams down a cone): draw one, then `"row": { "n": 12, "round": "axle" }`: that many round the middle line of the round part `axle`.
Those before a cut are gone with the rest. Nothing can be in, on or with such a copy.

**Behind the cut:** `"back": 2` begins 2 behind it, and the page shows it behind the rest. A pipe can go back on its way, one number for each point: `"points": [[1,1],[0,3],[-2,4],[-2,6]], "back": [0,1.6,2,1]` (the aorta behind the pulmonary artery). Not for what is `in` something.

**Along a line** (electrons in a wire, drops round a bend): `{ "id": "e", "shape": "oval", "size": [0.4,0.4], "along": "wire", "row": { "n": 10 } }`; no `at`. `along` is a pipe, an arrow or a line (it may have `hide: true`).
A stage moves them round the bends with `"change": { "e": { "go": 0.35 } }`: `go` is where the first one is, 0 to 1; without it, it is half a step in (with 10: 0.05). Past the end they come in at the start.

**One after the other in a stage:** `"first": ["valve1", "valve2"]` move in the first half, all else in the second (the valve shuts, then the other opens).

**Speed:** what is round on every side, with rooms in rooms, costs most. Where the page needs more than 50 ms for a frame, the next stage is there at once, without moving. The heart with `round: "all"` is over that; without its four linings it is faster. So: few linings, few rooms.

**Not there:** more than 8 names (use `small`), a look from another side (draw a second, smaller thing beside it), movement without a press, more than two beats in a stage, signs that grow on a phone: a `print` with no room there is left out, so nothing may depend on it.

Small pictures of each are in `new/` (bag, pyramid, ring, back, along). `new/heart-round.json` is the heart as it was, tried with `all`, `back` and `first`: take from it what you like, `new/bag-and-heart.png` shows it.
