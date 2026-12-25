# 3D pictures in lessons: notes for the session that does it

Temporary branch `claude/pictures-work`: `claude/rh-scene-page` plus this folder. It is never merged. Copy the folder first: `cp -r /home/user/visualize-mcp/work /home/user/work`; all paths in the notes point there.

| File | What |
|---|---|
| `common.md` | rules for everybody, and the kit |
| `design.md`, `1-picture.md`, `1b-zoom.md`, `1c-button.md` | the picture in a lesson: the design, what to build and "Done when", going near, the button |
| `4-stock.md` | the ready-made pictures: list, when one is ready, how a lesson gets one |
| `eli5.md`, `redesign-common.md`, `redesign-wave2.md`, `join-notes.md` | how teaching texts are written; how to build and test the page; the choices of the newest page |
| `kit/`, `look/`, `first/`, `LATER.md`, `zoom-critic-2.json` | tools to write and see pictures; pictures and a page to play; a lesson about a door lock for the owner; known weaknesses |
| `pictures.js` | the workflow |

Where it stands:
- **page**: `claude/rh-scene-page` daeb9f7. The drawing, the question, the button with its change from page to 3D, the switch and going near are built; 35 of 35 of its page tests passed on 623c9ce. Its last builder was going down "Done when" of `1-picture.md` when the work was cut off (going near from the 3D on: done, daeb9f7; the page's size was being measured; the pictures for docs/screenshots begun: one open change in page-tests/host-scene.js, on `claude/unfinished-scene-page`). Never reviewed as a whole.
- It is 237 commits behind `claude/rh-next`, the newest lesson page. A trial merge clashes in docs/design/system.md, docs/lesson-format.md, src/lesson/check.js, src/page/lesson.html, lesson.js and rigview.js.
- **ready-made pictures**: six there (`docs/examples/scenes/`), none of the twenty begun.

Mended on the third machine: `see.mjs` read a value the drawing code no longer gives; `same.mjs` wanted a folder that isn't here.
