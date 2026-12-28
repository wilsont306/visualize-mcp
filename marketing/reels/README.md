# Reels

Eleven vertical promo videos (1080×1920, 30 fps), drawn in code with three.js: no AI video, no stock, no paid services.

A reel is a list of parts in its own order. Those in the new look have no boxed lesson on screen. One picture carries over from the explanation to the product: it stays where it is, "Teach me …" is typed over it, and each new topic changes it in place. Then it turns out to be one of a wall of them ("it can visualize anything").

| Reel | Hook | Order after the hook |
|---|---|---|
| `apps-d` | Claude lands on a phone full of study apps. "Someone just killed study apps." | A chapter becomes four sentences, those become merge sort in 3D, ask, anything, name and price |
| `apps` | The same | Name and price first, then as `apps-d` |
| `apps-c` | The same, "And gave it away for free." | Ask for merge sort, anything, name and price: no chapter |
| `open` | A padlock bursts off LEARNING. "Learning is now open source." | Name and price, ask how a lock works, anything |
| `delete` | App icons wobble and pop. "Delete your study apps." | A flashcard, ask for the cell, anything, name and price |
| `race` | The letters of QUICKSORT sort themselves. "Quicksort has one embarrassing flaw." | The race, why it is slow and the fix, ask, anything, name and price. 120 checks shuffled, 496 already sorted |

Not yet in the new look (they show the lesson page of 0.7.0 in a frame):

| Reel | Hook | Lesson on screen |
|---|---|---|
| `killed` | The Claude logo smashes the word LEARNING. "Nope. Just the boring part." | Quicksort |
| `book` | A textbook page opens and its heart turns into 3D and beats. "Someone just made textbooks come alive." | The heart |
| `plug` | A plug marked MCP swings down on a cable from the word LEARNING and into Claude's head. "Someone just created an MCP for learning." | A car engine |
| `notes` | Claude reads lecture notes line by line and rings one. "Your notes are wrong." | `docs/examples/photosynthesis-notes.*` and its test |
| `kickflip` | A counter runs from 47 to 50 while he falls four ways. "I fell fifty times. One mistake." | The kickflip |

**What is real.** The 3D models are the ready-made ones of 0.8.0, drawn by the lesson's own code; quicksort's bars and the four-sentence card are the lesson page itself. **The merge sort in 3D is the picture on the website's first screen**: a lesson shows merge sort as flat bars. The message bar is drawn for the video.

In the older reels, lessons on screen are the real lesson page, filmed from what the real server returned (`lessons.json`, `kickflip.json`, `docs/examples` and `src/pictures`), version 0.7.0 with the joint-angle fix in the tracker. The race runs `src/engines/algorithms.js`; both lists run at one speed until the shuffled one finishes, then the rest is slowed down until the score (the counter shows real comparisons throughout). The chat before a lesson, its frame with the name on it, the dots where a finger taps, the flashcard and the wall of text are drawn for the video. The sources in the chat are the ones that lesson cites.

**The skateboard reel.** Both clips in it are animated (`clip.html`, with `skater.js` and `spot.js`), then loaded into the real page, which tracks and compares them itself. The lines on the bodies are the page's own; the rings, the scan line, REC and the words STRAIGHT and BENT are drawn for the video. The page's first finding is a knee that is straighter than the pro's, and in three of the four parts of the move a knee is furthest off. The figures in degrees are left out of the video: a body's joints are still some 15° off on average, measured on these clips, where the true angle is known.

## Change the order

`order` in a reel lists its parts: `["hook", "short", "runs", "ask", "anything", "name", "end"]`. A part is a list of lines, either the reel's own (`parts` in the reel) or one that all share (`parts` at the top of `reels.json`). Shared by the new ones: `short` (the chapter and its four sentences), `runs` (merge sort), `ask`, `anything`, `name` (with the price) and `end`. The others are for the older reels. Move the names around, run `voice.py` and render: nothing else has to change. `"like": "apps-d"` makes a reel the same as another, but for what else it says.

**The message bar.** `"bar": [[0.5, "the heart"], [1.4, "engines"]]` in a line types "Teach me the heart" so that it is sent at that second, then the next one. An empty list keeps the bar as it is. Time the picture in `big` 0.05 s later.

**The lesson on screen.** `"panel": "chat"` and `"chat2"` are the question and the sources, with `chat` naming the lesson. `"panel": "show"` plays the filmed page in `use`: `[[0, "heart", "ask", 1], [0.55, "heart", "pick", 1.15]]` starts at that second (or word) with that act, at that speed. `build/shots/use-<lesson>.json` lists the acts. An act holds on its last frame; write `stage2+` to play on into the next.

## The wide scenes

These panels have no frame round them and little to read:

- `chapter` pulls back from the first page of a textbook chapter to all of it, and `eat` lets Claude take the pages. `chapter.json` holds how long each of its 4,142 words is, and each is drawn as a bar of that length. None of the book's text is kept or shown.
- `idea` is a lesson's opening card, with its four sentences marked one by one (`node capture.mjs idea-merge`). If a `big` picture comes next, the card itself becomes the top of it.
- `big` plays a 3D picture as wide as the video, cut out: no squared paper and no shadow under it. A line's list says `[when, picture, act, speed, zoom from, zoom to, height, height at the end]`.
- `all` zooms out from the last `big` picture to the wall. The wall then stays, dimmed, behind the name and the end card.

`node film.mjs` films the pictures for the last two (merge sort and all 22 models, about five minutes), `node film.mjs heart --at 0,0.5,1` single moments of one, and `node capture.mjs big-quicksort-dark` the quicksort bars.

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
node film.mjs                     # films the 3D pictures, cut out
node capture.mjs                  # films the lesson page (or only parts of it: node capture.mjs use-heart exam)
python3 voice.py <model folder>   # voices, effects, music, word timing
node render.mjs killed            # a few minutes on 4 cores; build/killed.mp4
node render.mjs killed --at 0,1.5 # single frames, to check a change
```

**3D pictures by themselves.** The page in `book` shows one, and the line's `film` says which: `[[0, "volcano", ""], ["volcano", "volcano", "012", 1.25]]` holds the textbook page, then from the word "volcano" plays the change to 3D (part 0) and steps 1 and 2 at 1.25 times the speed. `PICTURES` in `capture.mjs` lists the filmed ones; the lesson page has 22.

Don't run `capture.mjs` while a render is loading: it replaces the pictures.

`posts.md` has the captions, the research behind the format, and the next ideas.
