# Ideas: what could make learning faster and better

Five research agents looked at this in December 2026, each from one angle:

- the camera and clips (physical skills, led by the Rubik's Cube)
- learning to code
- learning science and the AI tutor itself
- other subjects and media
- the lesson page's design

A sixth check read Claude's own connector docs to confirm what a lesson page can and can't do. This page puts their findings together, ranked, with what each would take. The agents' scratch prototypes are in [`prototypes/`](prototypes/).

**Since then** (25 December 2026): the five ideas under "Now" are built, and parts of four others. Each of them says below what is there. The rest is not built. What Claude allows, and the studies, are as they were read when this was written.

## First, what Claude allows (checked in its docs)

| | What the docs say | What it means for us |
|---|---|---|
| Messages from the page to the chat | Text only, up to 8,000 characters, and only with the user's agreement ([send-messages](https://claude.com/docs/connectors/building/mcp-apps/send-messages)) | The page can't send a photo to Claude directly. It can save the photo on our server and send a short text; Claude then opens the picture with a server tool (see "Show the tutor"). |
| The page asking the model itself (sampling) | Not supported yet ([index](https://claude.com/docs/connectors/building/index)) | Every "sub-agent" is the chat's own Claude taking a role, guided by our tools. |
| Camera and microphone | iOS: after the user allows it. Android: none. ([design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines)) | Every camera idea needs a no-camera fallback (tap colours in, attach a photo in the chat). |
| Embedding another site (YouTube) | Allowing a frame origin removes camera and microphone ([embedded sites](https://claude.com/docs/connectors/building/mcp-apps/embedded-sites)) | Don't embed YouTube. Open tutorial clips at the right second with `openLink` instead. |
| Height inline in the chat | Inline views fit their content with no scrolling inside, and the host caps the height and clips the rest ([design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines)) | A long, growing lesson gets cut off inline. So the page shows one step at a time, and offers full screen where a step needs more room. |
| Background and colours | Leave the background transparent and use the host's colour tokens and font ([transparent theming](https://claude.com/docs/connectors/building/mcp-apps/transparent-theming)) | The page lets the chat show through and takes its colours and font. |
| Display modes | Inline and fullscreen (the side panel reports fullscreen). Fullscreen only on a click ([display modes](https://claude.com/docs/connectors/building/mcp-apps/display-modes)) | The lesson asks to open beside the chat, and has a button for full screen. |
| App tools (Claude drives the open page) | Available in some organizations and conversations. Each call asks for approval unless "Always allow" ([app tools](https://claude.com/docs/connectors/building/mcp-apps/app-tools)) | A bonus where available: Claude can ring a piece or jump to a step. The page must work without it. |
| Remembering between chats | The page starts fresh from its HTML. `_meta.ui.domain` shares one origin across chats, but only for a remote connector ([troubleshooting](https://claude.com/docs/connectors/building/mcp-apps/troubleshooting)) | Settings and progress that must last belong on the server (KV), keyed by an anonymous learner code. |
| Entry points | A tile on the Artifacts page or a pinned sidebar item that opens the app without a tool call (remote connectors only) ([entry points](https://claude.com/docs/connectors/building/mcp-apps/entry-points)) | A "Review today" tile becomes possible. |

## The plan, ranked

### Now: small, and they make every lesson better

1. **Fit inside Claude.**
   - What changes:
     - a transparent background with the chat's colours and font, and the bold outlines kept only in the content
     - one fixed-height "stage" per step instead of a column that keeps growing
     - a "Do it fullscreen" button for hands-on lessons
   - Why: it follows Claude's guidelines and stops lessons being clipped.
   - Effort: S–M.
   - **Built**, with a step as tall as what is in it rather than one height for all.
2. **Before → after opener.**
   - The first screen is only the result: scrambled → solved in 3 seconds, "4 moves, about 5 minutes", **Show me move 1**.
   - A small link, "I can already: test me", skips ahead.
   - The step bar and settings appear after Start.
   - Effort: S.
   - **Built** as a goal card: what you will be able to do, a photo where the lesson has one, the steps by name, how long it takes, **Start** and **Test me first**.
3. **One-tap confidence.**
   - Check becomes **Sure / Think so / Guess**: still one tap.
   - A lucky guess comes back later. A confident mistake gets a "Surprise!" card that names the misconception, rebuts it and retests it later.
   - Errors made with high confidence are the ones that get corrected most, if they're retested ([hypercorrection](https://pubmed.ncbi.nlm.nih.gov/21989771/)).
   - Effort: S.
   - **Built** as Not sure, Think so and Sure, chosen before **Check**. Settings can turn it off.
4. **Tap a line of code.**
   - Each line has Claude's one-line note ("`b = a` doesn't copy").
   - Errors get a plain-words card.
   - "Ask about this line" fills in the tutor box.
   - Effort: S.
   - **Built.** "Ask about this line" sends the question to the chat.
5. **Same program in other languages (shown).**
   - Tabs for Python | JavaScript | Java | C, with matching lines lit.
   - "False friend" badges flag lines that look alike but behave differently (`7/2` is 3.5 in Python and 3 in Java).
   - Effort: S to show; M to run (see 9).
   - **Built**, shown and not run. A line that behaves differently says "Not like Python".

### Next: medium, the core upgrades

6. **Do-along stage.**
   - Each step loops its exact move slowly, from the learner's side: ringed piece, arrow, "2×".
   - Below it: one line of text, **Show again** and a big **I did it**.
   - Swipe or tap a thumbnail to move between steps. With reduced motion on, it shows a still before and after.
   - Precedent: step diagrams with the part highlighted and an action arrow cut assembly time by about 35% and errors by about 50% ([Stanford](https://graphics.stanford.edu/papers/assembly_instructions_study/)).
   - Builds on design A on the canvas, plus the `rig` keyframes.
   - Effort: M.
7. **Watch it run (code).**
   - A step-through of variables and lists as boxes, with arrows when two names share one list.
   - Questions like "what will `s` be after this line?" before each reveal, and a slider to go back.
   - **Verified:** `sys.settrace` works in our Pyodide ([prototypes/python-trace.mjs](prototypes/python-trace.mjs)).
   - Precedent: [Python Tutor](https://pg.ucsd.edu/publications/Online-Python-Tutor-web-based-program-visualization_SIGCSE-2013.pdf).
   - Effort: M.
8. **Lesson critic: the "sub-agent" inside the product.** Claude reviews its own lesson before showing it, in two parts:
   - **Hard checks** in `teach`:
     - something to do within the first two blocks
     - never two "telling" blocks in a row
     - every misconception in the research is targeted by a wrong option
     - a prediction before every run or animation
     - a goal you can see someone do
   - **A `critique_lesson` tool** that returns a checklist naming the blocks to look at. Claude answers it and revises before calling `teach`.
   - The same pattern gives tutor, critic and assessor roles as skills.
   - Effort: M.
   - There so far: `teach`'s reply names the sentences that are hard to follow, a lesson that takes too long, and questions that give their answer away, and asks Claude to write the first two again.
9. **Puzzle ladder for code.**
   - Put the lines in order, fill the gaps, then find and fix the bug.
   - "Turn it into a puzzle" when stuck on a write-it task.
   - Answers are marked by running them, so any working order counts.
   - Research: [Parsons problems](https://acris.aalto.fi/ws/portalfiles/portal/131069230/Parsons_Problems_and_Beyond_-_Systematic_Literature_Review_and_Empirical_Study_Designs_.pdf).
   - Running other languages in the page: JavaScript (QuickJS, 491 KB), Lua (265 KB) and SQL (sql.js, 672 KB) all fit; Ruby (16–30 MB) doesn't.
   - Effort: M.
   - There so far: a question can have things put in order, marked against one right order. SQL runs through Python's `sqlite3`.
10. **Show the tutor (photos and sketches).** The way around "text only":
    1. The page saves a picture with a server tool (`save_attempt`).
    2. It sends "Check my attempt 7f3".
    3. Claude calls `see_attempt`, which returns the picture.

    What it covers:
    - sketches (a free-body diagram, a map from memory, working for a sum)
    - photos of paper, a knot, origami, a plated dish
    - for the cube, the scanned state as exact text instead of a photo

    It needs verifying that Claude sees images returned by our tools in claude.ai. Effort: M.
11. **Come-back review across days.**
    - Missed, guessed and confident-wrong questions are stored as their own JSON, so they cost no tokens to review.
    - They come back in 1, 3, 7 and 21 days: at the start of the next lesson, or from a pinned "Review today" tile.
    - Storage: in KV, under a random learner code, with "Copy my code" and "Forget me" buttons.
    - Evidence: spaced recall gave 68% retention against 26% for the same recall in one session ([Rawson & Dunlosky](https://journals.sagepub.com/doi/full/10.1177/09637214221100484)).
    - Effort: M–L.
12. **Predict, then run, for graphs and science.**
    - The learner drags the curve they expect (a projectile, a population, a supply shift), then the real curve draws over it and the gap is scored. Sliders come after.
    - Precedent: [PhET](https://phet.colorado.edu/publications/PhET_Simulations_That_Enhance_Learning.pdf). Surprise only helped learning when people predicted first ([Brod et al.](https://escholarship.org/content/qt0qn99739/qt0qn99739_noSplash_c8cf6501aac0923a831547b6df257a04.pdf)).
    - Effort: M.

### Signature features: larger, and they make this different

13. **Scan my cube.**
    - Hold each face to a 3×3 guide on the camera. Colours fill in live; tap to fix one. Without a camera, tap the colours onto a flat map.
    - The lesson then becomes the solve of *their* cube: "Your white-green edge is bottom right. Do F2", with drawn pictures in their colours.
    - **Verified:** a beginner-method solver using only the algorithms the lesson teaches solved 50 of 50 random cubes, in about 37 ms each (203 ms at worst), in about 39 steps ([prototypes/cube-beginner-solver.cjs](prototypes/cube-beginner-solver.cjs), built on cubejs, MIT, 24 KB).
    - The same engine catches a wrong algorithm written by Claude: with one wrong middle-layer algorithm, all 10 test cubes got stuck.
    - Risk: red and orange, white and yellow in poor light.
    - Effort: M–L.
14. **Check my move.**
    - After a step, flash the front face. The page names the slip ("You did R′ instead of R. Undo with R").
    - "Rescan" plans again from wherever the cube is now, so there's no starting over.
    - Builds on 13. Effort: S–M.
15. **Checked working, line by line, for maths and science.**
    - The learner types each line; the page finds the first line that isn't equivalent to the one before, by evaluating both at random points.
    - MathLive gives phones a maths keyboard.
    - Step-based tutors: d = 0.76, against 0.31 for answer-only checking ([VanLehn 2011](https://eric.ed.gov/?id=EJ946764)).
    - Effort: M.
16. **Say it, for languages.**
    - Native recordings from Lingua Libre (1.4M+ in 315+ languages, on Wikimedia, which we already allow), played at 0.75× if wanted.
    - Record yourself and see your pitch line over theirs.
    - A pitch overlay improved intonation, and the gains carried over to new sentences ([Hardison 2004](https://scholarspace.manoa.hawaii.edu/items/ae144937-a72c-45dc-b696-cb57c28de8b2)).
    - No microphone on Android: listen, repeat, rate yourself.
    - Effort: M.
17. **Make something you can see (code).**
    - Turtle drawing ("make this star"), checked against the target drawing.
    - A robot grid world (Karel-style).
    - **Verified:** Pyodide has no `turtle`, but a 30-line stand-in that records lines works ([prototypes/python-turtle.mjs](prototypes/python-turtle.mjs)).
    - Effort: M.
18. **Mistake loop with a ghost skeleton.**
    - The footage block jumps to the worst-matching 1.5 seconds and loops it at ½× speed, with the pro's skeleton drawn over the learner's video and one plain hint.
    - Watching an expert model and watching yourself both help motor learning ([meta-analysis](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9690366/)).
    - Effort: S–M.
    - There so far: the comparison names the moments furthest off, with a button for each that shows both clips there. Each clip has its own skeleton drawn over it.
19. **Busy-hands mode.** For physical skills where one hand holds the object:
    - tap anywhere low on the screen to go on, double-tap to replay
    - the loop keeps going until tapped
    - voice "next" where speech recognition exists

    Effort: S.
20. **Proof, not points.**
    - Each step moves through mastery levels: Seen → Did it → From memory → Next day.
    - The lesson ends with a real proof: a photo of the cross, code that runs, or an explanation Claude checks.
    - The cheat card can be downloaded.
    - Effort: M.

### Moonshots

- **Live cube coach:** the camera watches the cube all the time, arrows sit on the real cube, and it moves on by itself when it sees the turn. Blocked today: no JavaScript library finds a cube's pose from a camera, phone speed is unknown, and Android has no camera.
- **Beside the chat:** the lesson stays open in the side panel while you talk. When you type "I'm stuck, it's on the bottom", Claude rings the piece in the lesson through app tools. There so far: the lesson asks to open beside the chat, and Claude hears where the student is and how they did.
- **Lessons that learn:** with consent, anonymous results show which questions are too easy, which wrong options nobody picks, and which explanations fixed a misconception at the 7-day check. The critic then works from that evidence.
- **Voice-first lessons:** Whisper running in the page, for role-plays and pronunciation in 99 languages. Desktop only, and about a 60 MB opt-in download.

## Not verified yet

- Whether Claude sees images that our server tools return, in claude.ai (needed for 10, and for `find_photos`, which shows it photos this way).
- The camera inside claude.ai on web and desktop.
- Colour scanning on real camera frames, in poor light.
- MediaPipe speed on phones.
- Speech recognition inside the lesson frame.
- How large an argument `callServerTool` takes.

Effect sizes mostly come from abstracts or secondary summaries.
