# Reels

Eleven vertical promo videos (1080×1920, 30 fps), drawn in code with three.js: no AI video, no stock, no paid services.

A reel is a list of parts in its own order. In all of them one picture carries over from the explanation to the product: what was on screen stays there while "Teach me …" is typed over it, and each new topic changes the picture in place. Then it turns out to be one of a wall of them ("it can visualize anything"), and the wall stays, dimmed, behind the name.

| Reel | Hook | Order after the hook |
|---|---|---|
| `apps-d` | Claude lands on a phone full of study apps. "Someone just killed study apps." | A chapter becomes four sentences, those become merge sort in 3D, ask, anything, name and price |
| `apps` | The same | Name and price first, then as `apps-d` |
| `apps-c` | The same, "And gave it away for free." | Ask for merge sort, anything, name and price: no chapter |
| `race` | The letters of QUICKSORT sort themselves. "Quicksort has one embarrassing flaw." | The race, why it is slow and the fix, ask, anything, name and price. 120 checks shuffled, 496 already sorted |
| `open` | A padlock bursts off LEARNING. "Learning is now open source." | Name and price, ask how locks work, anything |
| `delete` | App icons wobble and pop. "Delete your study apps." | A flashcard on heart valves, ask for them, anything, name and price |
| `book` | The heart on a textbook page stands up and beats. "Someone just made textbooks come alive." | Ask for the heart, anything, name and price |
| `notes` | Claude reads lecture notes line by line and rings one. "Your notes are wrong." | Ask for photosynthesis, anything, name and price |
| `plug` | A plug marked MCP swings down on a cable from the word LEARNING and into Claude's head. "Someone just created an MCP for learning." | Name and price, ask for electric motors, anything |
| `killed` | The Claude logo smashes the word LEARNING. "Nope. Just the boring part." | A page read nine times, ask for quicksort, anything, name and price |
| `kickflip` | A counter runs from 47 to 50 while he falls four ways. "I fell fifty times. One mistake." | The kickflip lesson, film your try and compare, land it, anything, price |

**What is real.** The 3D models are the ready-made ones of 0.8.0, drawn by the lesson's own code; quicksort's bars and the four-sentence card are the lesson page itself. **The merge sort in 3D is the picture on the website's first screen**: a lesson shows merge sort as flat bars. The message bar is drawn for the video.

The race runs `src/engines/algorithms.js`; both lists run at one speed until the shuffled one finishes, then the rest is slowed down until the score (the counter shows real comparisons throughout). The flashcard and the page of text are drawn for the video. The mistake in `notes` is the real one from `docs/examples/photosynthesis-notes.*`. The lesson in `kickflip` is the real page, filmed from what the real server returned (`kickflip.json`), with its own sources in the chat; that chat, its frame and the dots where a finger taps are drawn.

**The skateboard reel.** Both clips in it are animated (`clip.html`, with `skater.js` and `spot.js`), then loaded into the real page, which tracks and compares them itself. The lines on the bodies are the page's own; the rings, the scan line, REC and the words STRAIGHT and BENT are drawn for the video. In this take the page finds the hips and elbows furthest off and the knees next: some 50° straighter than the pro's on average, 55° against about 110° at the moment that is held. The student in the clip is the one named in `reels.json`, so after changing it run `node capture.mjs tries` again. The figures in degrees are left out of the video: a body's joints are still some 15° off on average, measured on these clips, where the true angle is known.

## Change the order

`order` in a reel lists its parts: `["hook", "short", "runs", "ask", "anything", "name", "end"]`. A part is a list of lines, either the reel's own (`parts` in the reel) or one that all share (`parts` at the top of `reels.json`). Shared by the new ones: `short` (the chapter and its four sentences), `runs` (merge sort), `ask`, `anything`, `name` (with the price) and `end`. Move the names around, run `voice.py` and render: nothing else has to change. `"like": "apps-d"` makes a reel the same as another, but for what else it says.

**The message bar.** `"bar": [[0.5, "the heart"], [1.4, "engines"]]` in a line types "Teach me the heart" so that it is sent at that second, then the next one. An empty list keeps the bar as it is. Time the picture in `big` 0.05 s later.

**What stays.** `"under": "flash"` in a line keeps that panel (here the flashcard) until the line's first picture comes, so the stage is never empty while the message is typed.

**A lesson page on screen** (only `kickflip`). `"panel": "chat"` and `"chat2"` are the question and the sources, with `chat` naming the lesson. `"panel": "show"` plays the filmed page in `use`: `[[0, "kickflip", "move", 1]]` starts at that second (or word) with that act, at that speed. `build/shots/use-kickflip.json` lists the acts. An act holds on its last frame; write `move+` to play on into the next.

## The wide scenes

These panels have no frame round them and little to read:

- `chapter` pulls back from the first page of a textbook chapter to all of it, and `eat` lets Claude take the pages. `chapter.json` holds how long each of its 4,142 words is, and each is drawn as a bar of that length. None of the book's text is kept or shown.
- `idea` is a lesson's opening card, with its four sentences marked one by one (`node capture.mjs idea-merge`). If a `big` picture comes next, the card itself becomes the top of it.
- `big` plays a 3D picture as wide as the video, cut out: no squared paper and no shadow under it. A line's list says `[when, picture, act, speed, zoom from, zoom to, height, height at the end]`.
- `all` zooms out from the last `big` picture to the wall. The wall then stays, dimmed, behind the name and the end card.

`node film.mjs` films the pictures for the last two (merge sort and all 22 models, about five minutes), `node film.mjs heart --at 0,0.5,1` single moments of one, and `node capture.mjs big-quicksort-dark` the quicksort bars.

## Change something else

Words, voices, moods, camera shots and sound cues are in `reels.json`. The product's name is `brand.name`, on the name card and end card; the spoken lines say it too. **When the website works, set `brand.site` to its full address** and render again. `brand.keyword` changes the word on the end card; the spoken line is in each reel's last `say`.

Pace: `speed` under `voices` is how fast they talk, `after` is the pause after a line in seconds (0.12 at most, except where something is meant to be waited for), and `"cut": ["botx", 0.75]` switches camera that many seconds into a line. A sound cue can be timed to `"hot"`, the first word in *stars*. `voice.py` cuts the silence around every line and shortens the pauses inside it to 0.1 seconds. If something needs longer to be seen, give it a line that says what to look at rather than a pause.

If the voice reads a word wrong, put what it should read in `as`: `"as": "I have to reed *all this?!*"`. The caption stays as in `say`. It needs the same number of words.

**Ren's hair.** `hair.html` shows Ren with ten haircuts side by side (`?turn=.75` from the side). To change it, set `hair` on `ren` in `cast.js` to one of the names there.

**The characters.** `node render.mjs cast leads` draws the four new students side by side (`ren`, `haru`, `minho`, `dae`), `cast first` the first four (`kai`, `mina`, `jun`, `yuna`), all in `cast.js`. `cast friends` draws the ones who are not people, in `friends.js`: `page` (a grumpy textbook), `ping` (a needy study app), `pivot` (the number quicksort picks) and `noodle` (a brain). They are not in any reel yet. Their voices are under `friends` in `reels.json`. The reel `audition` lets the new eight say a line each: `python voice.py <models> audition`, then `node render.mjs audition`.

Every reel uses Ren: `student` at the top of `reels.json`. Empty it and each reel uses its own. In the script the student is always called `sam`. The other character, `bot`, is Claude (a clay block with slit eyes, `claudeBot` in `stage.js`). Run `voice.py` after changing it, because the voice changes too.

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
node capture.mjs                  # films the lesson page (or only parts of it: node capture.mjs idea-merge)
python3 voice.py <model folder>   # voices, effects, music, word timing
node render.mjs killed            # a few minutes on 4 cores; build/killed.mp4
node render.mjs killed --at 0,1.5 # single frames, to check a change
```

Don't run `film.mjs` or `capture.mjs` while a render is loading: they replace the pictures.

`posts.md` has the captions, the research behind the format, and the next ideas.
