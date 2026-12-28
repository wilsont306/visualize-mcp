# Reels

Twelve vertical promo videos (1080×1920, 30 fps), drawn in code with three.js: no AI video, no stock, no paid services.

Each reel is the same four parts in its own order: the hook, **what** it is, that it is **free** and open source, and what it **does**.

| Reel | Hook | Order after the hook | Lesson on screen |
|---|---|---|---|
| `apps` | Claude lands on a phone full of study apps. "Someone just killed study apps." | what, free, does | The heart |
| `apps-d` | The same | A whole chapter shrinks to four sentences, which turn into 3D; then what, free | A volcano; the heart, an engine and an earthquake go by |
| `apps-b` | The same as `apps-d`, on white | | |
| `apps-c` | The same, "And gave it away for free." | free, what, does | A car engine |
| `delete` | App icons wobble and pop. "Delete your study apps." | A flashcard, does, free, what | The heart |
| `open` | A padlock bursts off LEARNING. "Learning is now open source." | free, does, what | Quicksort |
| `killed` | The Claude logo smashes the word LEARNING. "Nope. Just the boring part." | A wall of text, what, does, free | Quicksort |
| `book` | A textbook page opens and its heart turns into 3D and beats. "Someone just made textbooks come alive." | A volcano and an engine, what, does, free | The heart |
| `plug` | A plug marked MCP swings down on a cable from the word LEARNING and into Claude's head. "Someone just created an MCP for learning." | free, does, "Test me", the name | A car engine |
| `notes` | Claude reads lecture notes line by line and rings one. "Your notes are wrong." | does (on your own notes), what, free | `docs/examples/photosynthesis-notes.*` and its test |
| `kickflip` | A counter runs from 47 to 50 while he falls four ways. "I fell fifty times. One mistake." | what, film your try and compare, land it, free | The kickflip |
| `race` | The letters of QUICKSORT sort themselves. "Quicksort has one embarrassing flaw." | The race, what, why it is slow and the fix, a quiz, free | Quicksort: 120 checks shuffled, 496 already sorted |

Lessons on screen are the real lesson page, filmed from what the real server returned (`lessons.json`, `kickflip.json`, `docs/examples` and `src/pictures`), version 0.7.0 with the joint-angle fix in the tracker. The race runs `src/engines/algorithms.js`; both lists run at one speed until the shuffled one finishes, then the rest is slowed down until the score (the counter shows real comparisons throughout). The chat before a lesson, its frame with the name on it, the dots where a finger taps, the flashcard and the wall of text are drawn for the video. The sources in the chat are the ones that lesson cites.

**The skateboard reel.** Both clips in it are animated (`clip.html`, with `skater.js` and `spot.js`), then loaded into the real page, which tracks and compares them itself. The lines on the bodies are the page's own; the rings, the scan line, REC and the words STRAIGHT and BENT are drawn for the video. The page's first finding is a knee that is straighter than the pro's, and in three of the four parts of the move a knee is furthest off. The figures in degrees are left out of the video: a body's joints are still some 15° off on average, measured on these clips, where the true angle is known.

## Change the order

`order` in a reel lists its parts: `["hook", "what", "free", "does-heart", "end"]`. A part is a list of lines, either the reel's own (`parts` in the reel) or one that all share (`parts` at the top of `reels.json`): three ways to say what it is (`what`, `what-b`, `what-c`), three for the price (`free`, `free-b`, `free-c`), one lesson from question to answer for each topic (`does-heart`, `does-volcano`, `does-engine`, `does-quicksort`), and `test`, `any` and `end`. Move the names around, run `voice.py` and render: nothing else has to change. `"like": "apps-d"` makes a reel the same as another, but for what else it says.

**The lesson on screen.** `"panel": "chat"` and `"chat2"` are the question and the sources, with `chat` naming the lesson. `"panel": "show"` plays the filmed page in `use`: `[[0, "heart", "ask", 1], [0.55, "heart", "pick", 1.15]]` starts at that second (or word) with that act, at that speed. `build/shots/use-<lesson>.json` lists the acts. An act holds on its last frame; write `stage2+` to play on into the next.

## The wide scenes

Four kinds of panel have no frame round them and little to read. They stand on the stage at night (`apps-d`) or, with `"light": true` in the reel, on the white of the lesson page (`apps-b`):

- `chapter` pulls back from the first page of a textbook chapter to all of it, and `eat` lets Claude take the pages. `chapter.json` holds how long each of its 12,458 words is, and each is drawn as a bar of that length. None of the book's text is kept or shown: its licence is non-commercial (CC BY-NC-SA).
- `idea` is the lesson's own card on that chapter, with its four sentences marked one by one (`node capture.mjs idea-volcano`).
- `big` plays the page's 3D pictures as wide as the video, cut out: the squared paper and the shadow the page has behind them are left out. Each is filmed twice, in the page's light look for the white stage and in its dark look for the other (`node capture.mjs big-heart big-heart-dark`, for each picture in `BIG`). A line's list says `[when, picture, act, speed, zoom from, zoom to, height, height at the end]`; `s2` is the second step, `s2+` plays on, `s2~` stops before the names show, and `s2$` holds its last picture, with the names. The names only fit at a zoom below 1.

## Change something else

Words, voices, moods, camera shots and sound cues are in `reels.json`. The product's name is `brand.name`, on the name card and end card; the spoken lines say it too. **When the website works, set `brand.site` to its full address** and render again. `brand.keyword` changes the word on the end card; the spoken line is in each reel's last `say`.

Pace: `speed` under `voices` is how fast they talk, `after` is the pause after a line in seconds, and `"cut": ["botx", 0.75]` switches camera that many seconds into a line. A sound cue can be timed to `"hot"`, the first word in *stars*.

**The student.** `node render.mjs cast` draws all four (`kai`, `mina`, `jun`, `yuna`, in `cast.js`) side by side.

Every reel uses Jun: `student` at the top of `reels.json`. Empty it and each reel uses its own. In the script the student is always called `sam`. The other character, `bot`, is Claude (a clay block with slit eyes, `claudeBot` in `stage.js`). Run `voice.py` after changing it, because the voice changes too.

**Effects** (`effects.js`) go in a line's `fx`: `["hit", "killed"]` punches the picture when that word is said. `ring`, `spark`, `bolt` and `glitch` are the others in use, with an optional x and y in pixels; `speed`, `crack` and `what` still work but look dated next to the reels in `posts.md`. Every camera cut gets a slight zoom blur by itself.

`claude.svg` is Claude's logo from [Simple Icons](https://simpleicons.org); it belongs to Anthropic (see `posts.md`). `letters.json` holds the Rubik Black outlines for the 3D words.

## Render

Needs ffmpeg, Playwright with Chromium installed globally, and Python with `kokoro-onnx onnx onnxruntime soundfile scipy`.

1. Put `kokoro-v1.0.onnx` and `voices-v1.0.bin` in a folder ([Kokoro release files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)).
2. Put `rubik-latin-700-normal.woff2`, `rubik-latin-900-normal.woff2` (`@fontsource/rubik`) and `jetbrains-mono-latin-500-normal.woff2` (`@fontsource/jetbrains-mono`) and `kalam-latin-700-normal.woff2` (`@fontsource/kalam`, the handwriting) in `build/fonts/`.
3. For the skateboard reel, put the page's body tracker in `build/tracker/`: `vision_bundle.mjs` and `wasm/` from `@mediapipe/tasks-vision` (the version in `src/page/tracker.js`), and `pose_landmarker_lite.task` from the address there.
4. Run, from this folder:

```bash
node capture.mjs                  # films the lesson page (or only parts of it: node capture.mjs use-heart exam)
python3 voice.py <model folder>   # voices, effects, music, word timing
node render.mjs killed            # a few minutes on 4 cores; build/killed.mp4
node render.mjs killed --at 0,1.5 # single frames, to check a change
```

**3D pictures by themselves.** The page in `book` shows one, and the line's `film` says which: `[[0, "volcano", ""], ["volcano", "volcano", "012", 1.25]]` holds the textbook page, then from the word "volcano" plays the change to 3D (part 0) and steps 1 and 2 at 1.25 times the speed. `PICTURES` in `capture.mjs` lists the filmed ones; the lesson page has nineteen.

Don't run `capture.mjs` while a render is loading: it replaces the pictures.

`posts.md` has the captions, the research behind the format, and the next ideas.
