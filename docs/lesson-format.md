# Research and lesson format

The model writes both; the server only checks them. The rules are in `src/research/brief.js` and `src/lesson/check.js`, and the tools' input schemas in `src/lesson/schema.js` describe every field. Worked examples: [`examples/balisong-y2k.json`](examples/balisong-y2k.json) , [`examples/quicksort.json`](examples/quicksort.json) and [`examples/python-basics.json`](examples/python-basics.json), each `{ research, lesson }`.

## Research brief (`save_research`)

| Field | Rules |
|---|---|
| `topic`, `summary` | text |
| `kind` | `skill`, `algorithm` or `concept` |
| `sources` | 3 to 20 sources with `id` (1, 2, ...), `title`, `url` (full http(s) address), `type` (video, article, docs, paper, book, forum, course) and `note`. From at least 2 websites |
| `facts` | 3 to 40, each `{ text, sources: [ids] }` |
| `misconceptions` | 1 to 15, each cited the same way |
| `steps` | optional, cited |
| `examples` | optional: the sources' own exercises, `{ text, source }`. Practice and quiz questions that copy one are refused |
| `references` | skills only, required: `{ id, source (a video), start, end (s), what }`, the pro moments to study |
| `safety` | skills only, required: cited advice |
| `prerequisites` | optional list of text |

## Lesson (`teach`)

`{ topic, goal, level?, blocks: [1 to 12] }`. Every block has a unique `id` and an optional `title`. Written blocks (`note`, `steps`, `cycle`, `compare`, `flashcards`, `quiz`, `practice`) need `sources: [ids]` from the brief; `diagram` may have them.

- **note** `{ text }`
- **diagram** `{ view: [w, h], shapes, labels? }`. Shapes are `circle {at, r}`, `ellipse {at, r: [rx, ry]}`, `rect {at, size, corner?}`, `path {points, curve?, closed?}`, `arrow {points, curve?}` and `region {points}`, each with an `id` and an optional `style` (thin, dashed, filled, shaded); they must fit in the view. Labels are `{ on: shapeId, text, side? }`.
- **steps** `{ diagram?, items: [{ text, highlight?, rig?, t?, tip?, mistake?, why? }] }`. `rig` and `t` jump a rig block to that moment.
- **rig** `{ parts, keyframes }`. Parts: `{ id, parent?, shape: box | cylinder | sphere, size: [x, y, z], at?, offset?, axis?: x | y | z, tone? }`. There is exactly one root (no parent); every other part has a hinge `axis`, sits at `at` in its parent's frame, and has its centre at `offset` from the hinge. Keyframes: `{ t, caption?, joints?: { partId: degrees }, turn?: [x, y, z] degrees, move?: [x, y, z] }`. The first `t` is 0, times rise, at most 60 s; a joint left out keeps its last angle.
- **algorithm** `{ algorithm: bubble | insertion | selection | merge | quick | heap, input?: 3 to 12 whole numbers from 1 to 99 }`
- **footage** `{ track: hands | body, references: [brief reference ids], checkpoints?: [{ name, what }] }`. Needs a skill brief.
- **cycle** `{ loop, stages: [{ name, text, diagram?, highlight? }] }`
- **compare** `{ columns: [2 to 4], rows: [{ aspect, cells }] }`
- **flashcards** `{ cards: [{ front, back, diagram?, highlight? }] }`
- **quiz** `{ questions }`. Questions are `choice {q, options, answer, why}`, `predict {..., reveal?}`, `order {q, items}` (in the right order) and `label {q, diagram, targets}`. `why` has one entry per option: the misconception for each wrong one, and `null` for the right one.
- **practice** `{ problems }`. Problems are `number {q, answer, tolerance?, unit?}`, `text {q, accept}` and `choice {q, options, answer, why}`, each with `solution: [lines]` and an optional `hint`.

## What is computed

Only the `algorithm` block (the engine runs the algorithm, so the animation, predictions and practice answers come from the run) and the `footage` comparison (joint angles from tracked landmarks, aligned with dynamic time warping). Everything else comes from the model's research, and the page says so.
