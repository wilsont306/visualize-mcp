**Lessons on your own notes, in plainer words, beside the chat.**

- **Learn from your own notes.** Give Claude your class notes, slides, a chapter, a worksheet or a photo of the board, and ask for a lesson on it.
  - The lesson keeps to your material: its order, its words, its level. A long one is taken in parts, a lesson for each.
  - Web pages check it. Where your notes get something wrong or leave it out, the lesson says so.
  - A step says where it comes from: "Your notes, page 3".
  - The questions are like the ones on your sheet, never the same ones.
  - Your file stays in the chat. What the server keeps, for 30 days, is what the notes teach, in short, and their questions.
- **Say how long you have.** Tell Claude you have 5 minutes, and it is asked to teach one small part of the topic and to offer the rest in the chat.
- **Plainer words.** Claude is now asked to start from something you have seen or done, to keep to one idea a sentence, and to give the course's word once the idea stands. The server tells it which sentences are still hard to follow, so that it can write them again. Questions stay at the level of your course.
- **Beside the chat.** A lesson asks to open next to the chat, where your app can do that, so you can read and ask at the same time. Extra practice stays in the chat.
- **A calmer page.**
  - The steps' numbers run down the side. Point at them, or press the button on top, and their names come out.
  - On a phone, the title is a button with a mark for each step. Tap it for the whole list.
  - Beside the chat, in full screen and in a saved lesson, you choose from three styles in place of sixteen: Claude, Paper and Bold. The paper colours are gone. If you had picked a style that is gone, you get Claude's. Your other settings stay.
- **Ask gives you a choice.** It opens a short list of questions that fit the step you are on, such as a hint, a "why", or "Explain it like I'm 5". Nothing is sent until you tap one. In a lesson saved as a file, a tap opens Claude in a new tab with the question typed in.
- **Better questions.**
  - A question can show a drawing or a photo beside its words.
  - Questions about an order, or about the names in a drawing, keep what you got right after a miss, and can give a hint.
  - A wrong answer that many people type can get its own reply: what went wrong on the way there.
  - More of what you type is read as you meant it: `2,5` for 2.5, "the stroma" for "stroma", "6:35pm" for "6:35 pm".
- **An honest time.** "About 12 min" now counts the reading, the questions, the runs and the recap. 0.5.0 said about 6 for the same lesson.
- **Photos Claude has looked at.** Claude can now see photos from Wikimedia Commons, with what each is said to show, before it picks one.
- **Less waiting.** The research has a clear end: Claude is told to stop after about 6 to 10 searches. A skill no longer needs a professional's video before you can start.
- **3D models with names.** The names of the parts stand at the parts and turn with them.
- **Algorithms.** Merge sort shows the new list as it is built.
- **On your own computer,** the research is kept for 30 days, also when you close Claude. So you can ask for more practice another day. In 0.5.0 it was gone once the server stopped.

**What stays the same.** Lessons from 0.5.0 still open in old chats. Research that 0.5.0 saved on a hosted server can still be taught from.

**For those who write lessons or run the server**

- New tool: `find_photos`.
- New optional fields:
  - in the plan and the research: `minutes`; `material` in the plan; `corrections`, and `part` on a source that is the student's own;
  - on a lesson: `keyPoints`; on every block: `summary` and `ask`; on a drawing that only a question shows: `step: false`;
  - on questions and problems: `diagram`, `highlight`, `hide` and `image`; `wrong` on number and text problems; `hint` and `again` on order and label questions; `again` on problems with options.
- `references` in a skill's research is optional.
- One call may be 2 MB at most. It was 4 MB.
- A server on your own computer keeps research in the user's data folder. `LEARN_DATA_DIR` sets another one.

<!-- To add on the day, once each is true: which version the hosted server runs, and the bundle attached to the release. -->
