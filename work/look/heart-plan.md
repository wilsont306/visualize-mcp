# The heart in the new look: what is known, what was chosen
Branch claude/look-3d-pictures, worktree /home/user/wt/look (from claude/look-3d 7f2a7f0). Sample: origin/claude/look-3d-samples, samples-3d/heart.

Measured on the sample: 405,420 triangles in 173 pieces; the flesh 95,214; nearly each piece a second time for its ink line. 2.4 of 2.75 s go to finding the flesh's skin.
Tried (thin.mjs, meshoptimizer 1.3.0, MIT, only as a tool): off by 0.02 at most (a screen pixel is about 0.03): 45,048 triangles, 24,855 points, 197 KB deflated, 262 KB as text. An estimate: not looked at yet, and the in-between shapes of the flaps and strings are not in it.

Chosen
- A tool bakes the model ahead (shape, second shape, colours); the page only unpacks it. The ink line uses the same points as its part.
- The model does not travel in teach's answer (chat apps limit how long that is): the page fetches it as a resource of its own when a lesson has that picture. A copy saved as a file has it inside.
- No model, no fetch or no WebGL: the drawing of today. So old lessons get the new heart, and none can break.
- The textbook side, the question, the texts and the steps stay as they are. src/pictures/*.json is not touched (its words are being rewritten on claude/words-site).
- Light, floor, line and paints come from src/page/rig/studio.js (machine 2 owns it).
- The website's home page keeps the old drawing.
