# Reels

Three vertical promo videos (1080×1920, 30 fps), drawn in code with three.js: no AI video, no stock, no paid services.

| Reel | Hook | What it shows |
|---|---|---|
| `killed` | "Claude just killed learning." A tombstone lands. "Nope. Just the boring part." | Ask, research, lesson, check |
| `kickflip` | "I watched fifty kickflip tutorials. I still can't land one." | The 3D model, scrubbing, the mistake to avoid |
| `race` | "Same numbers. Same code. Which one finishes first?" | Quicksort really running: 120 checks shuffled, 496 already sorted |

Lessons on screen are the real lesson page, filmed from what the real server returned (`kickflip.json` and `docs/examples/quicksort.json`). The race runs `src/engines/algorithms.js`. The prompt box, the source list and the wall of text are drawn for the video. The source list names the sources in `kickflip.json`.

## Change something

Words, voices, moods, camera shots and sound cues are in `reels.json`. **When the new name is picked, set `brand.name` there** (it appears on the end card) and render again. `brand.keyword` changes the word on the end card; the spoken line is in each reel's last `say`.

Pace: `speed` under `voices` is how fast they talk, `after` is the pause after a line in seconds, and `"cut": ["botx", 0.75]` switches camera that many seconds into a line. A sound cue can be timed to `"hot"`, the first word in *stars*.

## Render

Needs ffmpeg, Playwright with Chromium installed globally, and Python with `kokoro-onnx onnx onnxruntime soundfile scipy`.

1. Put `kokoro-v1.0.onnx` and `voices-v1.0.bin` in a folder ([Kokoro release files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)).
2. Put `rubik-latin-700-normal.woff2`, `rubik-latin-900-normal.woff2` (`@fontsource/rubik`) and `jetbrains-mono-latin-500-normal.woff2` (`@fontsource/jetbrains-mono`) in `build/fonts/`.
3. Run, from this folder:

```bash
node capture.mjs                  # films the lesson page
python3 voice.py <model folder>   # voices, effects, music, word timing
node render.mjs killed            # about a minute on 4 cores; build/killed.mp4
node render.mjs killed --at 0,1.5 # single frames, to check a change
```

Don't run `capture.mjs` while a render is loading: it replaces the pictures.

`posts.md` has the captions, the research behind the format, and the next ideas.
