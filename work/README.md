# Work on the lesson page: notes for the session that does it

Temporary branch `claude/lesson-work`: `claude/rh-next` plus this folder. It is never merged. Copy the folder first: `cp -r /home/user/visualize-mcp/work /home/user/work` (all paths in the notes point there; where a note names something under `/home/user/work` that is not there, it stayed on the other machine: go on without it).

| File | What |
|---|---|
| `wishes.md` | the newest wishes for the page: the list of steps over the lesson, a wider card, names in the 3D picture (track **page**) |
| `eli5.md` | what teaches is explained as to a five-year-old (track **words**) |
| `weak.md` | pictures beside questions, help after a miss (track **questions**); honest time, photo credits, Ask without a chat, then the smaller faults (track **small**) |
| `common.md` | rules for every track. `redesign-common.md`, `redesign-wave2.md`: "How to build" and the suites |
| `tool-remarks.md`, `join-notes.md`, `claude-as-host.txt` | faults found by lesson writers; choices of the joined page; what Claude allows a page |
| `lessons/` | five real lessons (`make.mjs <worktree>` runs one through the tools) |
| `tools/` | `lesson-shots.cjs` and `photo.jpg` (pictures of a lesson, the photo supplied, because the network may refuse it), `stopwatch/`, `eli5/` (first trials for the remark on hard sentences) |
| `lessons.js` | the workflow: builder and separate reviewer for each track |

Where the tracks stand (each had about half an hour): 
- **page**: `claude/rh-page-wip` 83c868a, one commit "Unfinished" on top of rh-next: older open work of the join (read `git diff 87d1d36 origin/claude/unfinished-next`), and the beginning of the list over the lesson. Not tested as a whole.
- **words**: `claude/rh-eli5` 3e4c93d, the rule and the remark in the tool, committed; the lessons are still to be rewritten.
- **questions**: `claude/rh-ask-better` 5512483, schema and checks begun, "Unfinished".
- **small**: nothing kept but the stopwatch.
- On the first machine, not to be touched: `claude/rh-notes` (learning from one's own notes) and everything `claude/site-*`.
