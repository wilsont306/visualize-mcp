# Lessons explain like you are five (owner, 25 December, 08:03 UTC)

**whatever teaches is written for a bright five-year-old. Whatever asks stays at the level of the course.**
- Teaches: a step's text, the words beside a picture, a run or a 3D model, captions and key moments, what a comment says after an answer (why it is right, why it is wrong), hints, worked solutions, summaries, the key points at the end, and what the tutor answers in the chat when asked to explain.
- Asks: questions, their choices, problems, code to write, numbers. These stay what a class or an exam asks, with the words of the course. Nothing is made easier by leaving out what one has to be able to do.

## The rule
1. **Start from something they have seen or done**: an umbrella in the wind, a queue, a tug of war, a swing. One comparison per idea, and the same one all through the lesson where it holds.
2. **Then what happens, then why.** One idea in a sentence, about twelve words. Say who does what: "the magnet pushes the wire", not "a force acts on the conductor".
3. **Everyday words first, the course's word last**, once the idea stands: "Books call this halfway moment the transition state." From then on the word may be used.
4. **True.** The comparison must hold in the point it is used for. Where it breaks and that would mislead, say so in one short sentence. No fact, unit, condition or source goes missing; a formula comes after the idea it writes down.
5. **Never talk down**: no baby talk, no "imagine you are", no praise, no jokes that need explaining, no exclamation marks. A physicist reads it without wincing and a grandmother without asking.
6. **Shorter, not longer.** If the simple version is longer than the old one, it is not simple yet.

An example (`lessons/sn2`, step 2). Before: "Before. Hydroxide comes from the left with a pair of electrons (the orange stick). Press Play, and watch what happens to the old bond (the brown stick) at the same time." After: "The carbon in the middle can hold four hands. All four are taken. Now the orange one comes from behind and wants in. Press Play: as it grabs on, the brown one lets go." and only then: "The orange one is hydroxide, the brown one bromine."

## Where it goes in the tool
- `src/learn.js`: the text a model reads before it writes a lesson (now: "Use words a newcomer knows, from the goal on, and explain each term in plain words the first time it appears."), the server's instructions for tutoring in the chat, `research_plan`'s answer, `docs/lesson-format.md`, the examples in `docs/examples/` (a model copies what it sees). The list of tools has a limit of 47,000 letters and stands at 46,995: whatever comes in, something else goes; say it once, in the place where it is read when writing.
- `teach` looks at the teaching texts and remarks, without refusing, where one is hard: which text, which sentence, what makes it hard (long sentences, words of the course that come before their idea, nouns for deeds), so that the model mends it at once. Few false alarms: try it on every lesson in `docs/examples` and `/home/user/work/lessons/*`, and on the texts after they have been made simple. Never on questions. It has to work for lessons in other languages too, or say nothing there.
- The page: among the ready questions under "Ask", "Can you explain this another way?" becomes **"Explain it like I'm 5"**, and the message that goes to the chat asks for just that, about the step they are on, with a new comparison. (`src/page/asks.js`)
