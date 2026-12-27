# Reels

Eight vertical promo videos (1080×1920, 30 fps), drawn in code with three.js: no AI video, no stock, no paid services.

| Reel | Hook | What it shows |
|---|---|---|
| `killed` | The Claude logo smashes the word LEARNING. "Nope. Just the boring part." | Ask, research, lesson, check |
| `kickflip` | A counter runs from 47 to 50 while Sam falls four ways. "I fell fifty times. One mistake." | Film your try, put it next to a pro's, the tracker's lines on both, then the count of ten tries |
| `plug` | A plug marked MCP swings down on a cable from the word LEARNING and into Claude's head. "Someone just created an MCP for learning." | Topic, sources, guess first, see why, then "Test me" |
| `race` | The letters of QUICKSORT sort themselves. "Quicksort has one embarrassing flaw." | Quicksort really running: 120 checks shuffled, 496 already sorted, then why, with seven numbered blocks, and the fix |
| `book` | A textbook page opens and its heart turns into 3D and beats. "Someone just made textbooks come alive." | The lesson page's own 3D pictures: heart, volcano, engine, geyser; then guess first, and see why |
| `notes` | Claude reads lecture notes line by line and rings one. "Your notes are wrong." | A lesson on your own notes (`docs/examples/photosynthesis-notes.*`), its sources, then "Test me" and what to change |
| `apps` | Claude lands on a phone full of study apps. "Someone just killed study apps." | A flashcard against a lesson, then topic, sources, lesson, check, price |
| `open` | A padlock bursts off LEARNING. "Learning is now open source." | The same story as `apps` |
| `delete` | App icons wobble and pop. "Delete your study apps." | The same story as `apps` |

Lessons on screen are the real lesson page, filmed from what the real server returned (`kickflip.json`, `docs/examples` and `src/pictures`), version 0.7.0. The race runs `src/engines/algorithms.js`; both lists run at one speed until the shuffled one finishes, then the rest is slowed down until the score (the counter shows real comparisons throughout). The prompt box, the source list and the wall of text are drawn for the video. The source list names the sources in `kickflip.json`.

**The skateboard reel.** Both clips in it are animated (`clip.html`, with `skater.js` and `spot.js`), then loaded into the real page, which tracks and compares them itself. The lines on the bodies are the page's own; the rings, the scan line, REC and the words STRAIGHT and BENT are drawn for the video. The page's first finding is a knee that is straighter than the pro's, and in three of the four parts of the move a knee is furthest off. The figures in degrees are left out of the video: a body's joints are still some 15° off on average, measured on these clips, where the true angle is known.

## Change something

Words, voices, moods, camera shots and sound cues are in `reels.json`. The product's name is `brand.name`, on the name card and end card; the spoken lines say it too. **When the website works, set `brand.site` to its full address** and render again. `brand.keyword` changes the word on the end card; the spoken line is in each reel's last `say`.

Pace: `speed` under `voices` is how fast they talk, `after` is the pause after a line in seconds, and `"cut": ["botx", 0.75]` switches camera that many seconds into a line. A sound cue can be timed to `"hot"`, the first word in *stars*.

**The student.** `node render.mjs cast` draws all four (`kai`, `mina`, `jun`, `yuna`, in `cast.js`) side by side. `"rest": "apps"` in a reel means: its own two opening lines, then the story of `apps`. Use it to try another hook.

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
node capture.mjs                  # films the lesson page (or only parts of it: node capture.mjs heart exam)
python3 voice.py <model folder>   # voices, effects, music, word timing
node render.mjs killed            # a few minutes on 4 cores; build/killed.mp4
node render.mjs killed --at 0,1.5 # single frames, to check a change
```

**3D pictures.** `"panel": "pic"` shows one, and the line's `film` says which: `[[0, "volcano", ""], ["volcano", "volcano", "012", 1.25]]` holds the textbook page, then from the word "volcano" plays the change to 3D (part 0) and steps 1 and 2 at 1.25 times the speed. `PICTURES` in `capture.mjs` lists the filmed ones; the lesson page has nineteen.

Don't run `capture.mjs` while a render is loading: it replaces the pictures.

`posts.md` has the captions, the research behind the format, and the next ideas.
