# The 3D models of the ready-made pictures

A ready-made picture (`src/pictures/<id>.json`) holds the words, the facts and the sources. Its textbook page is drawn from there. Its 3D side
can have a model of its own, which is made here:

- `<id>.js` builds the model with three.js, in fine detail. `heart.js` is the one to learn from.
- `kit/` has the shapes and paints they share.
- `node models/bake.js <id>` thins it and writes `src/pictures/models/<id>.json`, which is all that is published and all that a page loads.
- The page unpacks it with `src/page/solid/`. A picture without a model keeps the plain drawing, and so does a page that can't get or show one.

After baking a new one, add its id to `MODELS` in `src/page/solid/unpack.js`. `test/models.test.js` then checks that it fits its picture.

## What make() returns

| | |
|---|---|
| `model` | a three.js Object3D. Every mesh, or a parent of it, has `userData.id`: the id of the picture's part it is |
| `steps` | as many as the picture has `stages` |
| `pose(t)` | sets the model for `t` from 0 (right after the answer) to `steps`. At a whole number it stands as that stage ends |
| `names(t)` | one for each part with a `name` in the picture, always the same and in the same order: `{ id, at, spots, dx, dy, near, state }` |
| `signs` | words that stand by an arrow, `{ id, at, from, to, arrow }`: the part's `print` in the picture is the word, `from` and `to` are when it shows, and `arrow` is the arrow's two ends, which no name or sign may then cover |
| `free` | places that no name may cover, such as the point that light comes from: `{ at, room, from, to }`. `room` is how much space it needs round it, `from` and `to` are when |
| `view` | `{ yaw, pitch, dist, look, reach }`: from where one sees all of it. `reach` is how far it goes from its middle |
| `floor` | the height of the floor under it |
| `squeeze`, `also` | for skins that go from one shape to another, as in `kit/parts.js`: what `pose` sets their share to |
| `times` | how long each step takes, in milliseconds, where 1100 is too short to see what happens: `[1100, 2400]` |
| `simplified` | what the model leaves out or makes simpler, in plain words, where that isn't the same as for the drawing |

`at` is the place on the part its line ends at; it has to be in sight from the front at every step, and `spots` are other places to try when it isn't.
`dx`, `dy` say to which side the name goes, in pixels. `near` is how far off the camera stands to show the part from near. `state` is a word that
changes with the step, such as open or shut.

A part with a `small` name gets it only from near. Where it points is found by the baking tool, which warns when the part can't be seen from the front.
A model can say it itself where that is better, for a gap for example: `small: { slot: { at: V(1, 2, 0), room: 0.4 } }`. `room` is how much space there is round it.
`at` may be a function of the step, `(t) => V(…)`, for a part that moves, and `beside` too.
A part that stands in a row has copies. `userData.copy = 3` on a mesh says it is the third one, so that a step can be about that one alone (`lit: ['pin.3']`).

With `beside: [dx, dy]` its name stands on the whole picture too, and `during: [[from, to]]` says at which moments it is there at all.
`wide: true` leaves a long one out on a small picture, where it would cover things. `wide: [[from, to]]` leaves it out there but for those moments, such as the step that is about it. `whole: [[from, to]]` leaves it out on every whole picture but for those moments; from near it is always there.

A mesh with `castShadow = receiveShadow = false` throws no shadow. That is for signs, such as an arrow or a line of sound.

What can be baked: meshes with a plain paint or with colours at their points, ink lines round them (`solid`, `moving`), lines on them (`lines`), and
what moves, turns, bends or shows for some of the time. A part may move in at most six ways at once. No pictures, no letters and no see-through paint:
cut a part open instead, so that one looks into it. An arrow whose way lies behind something has `userData.over` and is drawn as dashes.

A part a step is about goes over to yellow. Where its own colour matters, as for water, steam or light, the model says how far, by the
part's id: `lit: { water: 0.15 }`. 0.6 is usual, 0.15 only a touch. Its name turns yellow anyway. While a part isn't shown its name isn't either.

A mesh made with `moving()` that `pose` also changes: take its morph off, or it goes back to its first shape once `squeeze` is 1.

## What makes a good one

- About as wide as the heart (14 units across), for the light, the lines and the limits of thinning are made for that size.
- Under 300 KB zipped. The heart, with round vessels and moving flaps, has 256. Less is better.
- One looks at the real thing: its true shape and proportions, rounded edges, thickness where it is cut. The cut faces are pale and flat, with a line
  round them, so one sees at once what is cut and what is whole.
- One idea to a colour, the same as on the textbook page. The page paints what a step is about yellow, so no part is yellow by itself.
- What a step says happens has to be seen in the picture between `t` and `t + 1`, large enough to be noticed on a phone (309 px wide).
- Nothing that the picture's sources don't carry, and what is simpler than the real thing is said under the picture.
