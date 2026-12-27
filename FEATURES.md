# Features

What the lesson page does for a student. Each part names the tests that hold it, and shows a picture that one of them takes. Those in `page-tests/` walk there in a stand-in chat; those in `test/` try the rules behind it, without a page.

- [The goal and the way there](#the-goal-and-the-way-there)
- [Finding your way](#finding-your-way)
- [Your own notes](#your-own-notes)
- [Answers that say why](#answers-that-say-why)
- [Questions with a picture, an order or names](#questions-with-a-picture-an-order-or-names)
- [Marks, the review and the recap](#marks-the-review-and-the-recap)
- [Sorting that really runs](#sorting-that-really-runs)
- [A skill, with a model that moves](#a-skill-with-a-model-that-moves)
- [A textbook page that turns into 3D](#a-textbook-page-that-turns-into-3d)
- [Your try beside a professional's](#your-try-beside-a-professionals)
- [Python you can change](#python-you-can-change)
- [Ask](#ask)
- [In the chat, beside it or full screen](#in-the-chat-beside-it-or-full-screen)
- [More practice](#more-practice)
- [Test me](#test-me)
- [Come back tomorrow](#come-back-tomorrow)
- [Looks and settings](#looks-and-settings)
- [On a phone, by keyboard, in large text](#on-a-phone-by-keyboard-in-large-text)
- [When something goes wrong](#when-something-goes-wrong)
- [Before the page](#before-the-page)
- [Run a test, take a picture](#run-a-test-take-a-picture)

## The goal and the way there

A lesson opens on its goal: what you will be able to do, each step by name, about how long it takes, and how to stay safe where that matters. **Start** goes through the steps. **Test me first** goes from question to question.

Tests: `page-tests/host-guidance.js`, "the worked examples follow the guidance"; `page-tests/host-d-pages.js`, "from 3 steps to 20 each shows by name"; `page-tests/host-map.js`, "test me: it opens on the first check"; `page-tests/host-look.js`, "safety notes stand under the steps"

<img src="docs/screenshots/guidance.webp" width="520" alt="The opening card of a lesson on quicksort: the goal, five steps by name, about 12 minutes, Start and Test me first">

## Finding your way

The numbers of the steps stand beside the lesson, each with a mark for how it went. Point at them, or press the button on top, and their names come out over the lesson. Any step can be opened at any time, and any question can be skipped. A line under the step says what comes next, or "Skip to" the next step while there is more to the one you are on. Full screen, where the buttons stay at the bottom, that line is "More below" until you have had the end of the text in sight, and brings it up; a shade over the buttons shows that text goes on, on a phone too. On a phone the title is a button with a mark for each step, and a tap lists them.

Tests: `page-tests/host-outline.js`, "in the chat, at 760px and in the widest frame, the rail shows"; `page-tests/host-names.js`, "the names come out for a mouse that stays on the numbers"; `page-tests/host-map.js`, "on a phone the head has a mark for every step under the title" and "the open card says what comes next, at every width"; `page-tests/host-skill.js`, "a how-to left before its last part is not marked as seen"; `page-tests/host-d-frame.js`, "in its left slot “More below” brings it up"

<img src="docs/screenshots/outline-chat-open-light.webp" width="520" alt="The names of the steps, out over the lesson beside their numbers, each with a line on what it is for"> <img src="docs/screenshots/map-phone-list.webp" width="250" alt="On a phone: the list of steps, each with its mark and what it is for">

## Your own notes

A lesson on your notes, slides, a chapter or a worksheet says at each step which part of them it is from, and names the web pages that check it. The recap and more practice say it too.

Tests: `page-tests/host-notes.js`, "each step says which part of their notes it is from", "several things of theirs go by their own names" and "practice from the same research says it too"

<img src="docs/screenshots/notes-question-717-light.webp" width="520" alt="A question answered: the reason says which line of the notes needs changing, and under it stand the part of the notes and the source on the web">

## Answers that say why

You say how sure you are, then check. After a first miss you can try again, or take a hint. The answer is there to see once you had the hint, or at once where there is none. Then the page says why the right answer is right and what was wrong with each of the others. A wrong answer that many people type can have a reason of its own. What you type is read as you mean it: "2,5" for 2.5, "CO2" for CO₂, "the stroma" for "stroma", "water, H2O" where each of the two is right, "3, 6, 12" for "3 6 12", and 0.442 where the answer is 44.2 %, which the page then says. `J/mol/K` is `J K⁻¹ mol⁻¹`, and "$120 an hour" is right where the question asks what a shop takes in an hour. A long word with a letter or two wrong is not right, but the page asks whether it is the spelling. Where commas or spaces are part of the answer, as in what `print(1, 2, 3)` prints, it says that only they are off. A number in another unit is asked again.

Tests: `page-tests/host-feedback.js`, "a right answer says why it is right" and "a first miss keeps the answer back"; `page-tests/host.js`, "how sure: a confident mistake is a surprise the tutor hears of"; `page-tests/host-as-written.js`, "a likely wrong answer gets the reason written for it" and "a chance typed as 0.442 where a percent is asked counts"; `test/as-written.test.js`, "may be left out, but not an"; `test/fix-input.test.js`, "a number reads a comma as the decimal point", "what no keyboard has is typed another way", "a unit is read by all its parts", "three or more numbers, words or letters in a row are right", "a comma for a space is a mistake where the program itself puts something between its values" and "one long word with a letter or two wrong stays wrong"; `page-tests/host-small.js`, "what is typed another way than the lesson has it", "a unit of several parts, and the rate the question names" and "in a lesson on a language or on code"

<img src="docs/screenshots/feedback.webp" width="520" alt="A right answer, marked, with the reason under it and a fold that says why each wrong answer is wrong">

## Questions with a picture, an order or names

A question can show a drawing or a photo. A line under a drawing says what to notice in it. A name in the drawing that would give the answer away is a question mark until you have answered. As you name the parts of a drawing, the one whose list you are on lights up, and one wider than your screen moves to it. When you put things in order or give the parts of a drawing their names, what is right stays after a miss. The hint is the lesson's own. Where it has none, the page puts the first missed one right for you, unless only two are left.

Tests: `page-tests/host-questions.js`, "a question shows its drawing", "what a drawing says to notice in it stands under it at a question", "a photo stands with its question", "an order: the hint puts the first missed place right" and "the hint names the first one missed"; `page-tests/host-d-work.js`, "wider than the phone shows the part it asks for"

<img src="docs/screenshots/question-picture.webp" width="400" alt="A question about the lit part of a drawing of a lever: the names that would tell are question marks"> <img src="docs/screenshots/order-hint.webp" width="400" alt="Five steps to put in order: three are right and stay, and a hint says which one it has put in its place">

## Marks, the review and the recap

A step's mark says what you did there: ✓ right, ✗ not quite, ? skipped or not sure, a ✓ in a ring for a step you read, and none for one you haven't tried. What you missed, skipped or were not sure of comes back at the end, as a new case where the lesson has one. Once it is right there, its step has a ✓ too, and the words "right in review".

The recap first asks you to explain the goal in your own words, which Claude checks in the chat. Under it is how you did, what to go over, each with a fresh try, then the key points and the sources.

Tests: `page-tests/host-progress.js`, "each mark shows what was done there", "a missed question with a new case", "a review card says what happened last time" and "the recap asks the goal back first"; `page-tests/host-walk-page.js`, "Go over these gives a fresh try at what is still to put right"

<img src="docs/screenshots/progress.webp" width="520" alt="The recap: a box to explain the goal, how it went, and what to go over">

## Sorting that really runs

The page runs bubble, insertion, selection, merge, quick and heap sort. You go move by move, with what each move does in words and the line of pseudocode it is on. **Try one yourself** gives a new list to work out, as often as you like. Under **More controls**, **In order** and **Reversed** run the same numbers sorted and largest first, and the comparisons of each stand side by side.

Tests: `page-tests/host-algorithm.js`, "watch first: the bars" and "try one yourself: a first miss gets Try again"; `page-tests/host-walk-content.js`, "In order and Reversed run the same numbers"; `page-tests/host-small.js`, "the bars of a merge keep one scale"

<img src="docs/screenshots/algorithm.webp" width="400" alt="A quicksort run: the bars, the pivot, what the move compares, and Next move"> <img src="docs/screenshots/walk-content.webp" width="400" alt="The same numbers run in order: 28 comparisons, against 17 shuffled">

## A skill, with a model that moves

The steps stand beside a 3D model that plays each of them, at full, half or quarter speed, with the names of its parts beside them. You can turn it. **Try it** asks how many of your tries worked, against a target, and goes over the step that went wrong. On a phone in full screen the model stays in view while the steps scroll under it.

Tests: `page-tests/host-skill.js`, "the 3D move plays beside its steps" and "Try it: the student counts how many tries worked"; `page-tests/host-names.js`, "parts have their names in the picture"; `page-tests/host-walk-skill.js`, "in full screen on a phone the model stays in view"

<img src="docs/screenshots/skill-steps.webp" width="400" alt="A how-to step beside the 3D model: the handle it is about is lit, and each part has its name"> <img src="docs/screenshots/skill.webp" width="400" alt="Try it: 6 of 10 tries worked, and the steps to pick the one that went wrong">

## A textbook page that turns into 3D

You see a page as in a textbook, with letters on its parts, and answer the question beside it. When you check, the page turns into the thing itself, cut open, and that shows the answer before the page says how it went. Then the picture's own steps go on. A switch goes back to the page, and a press on a part goes near it.

There are nineteen: an animal cell, a battery, a car engine, a cone, an ear, an earthquake fault, an eye, a geyser, a heart, the layers of the Earth, a leaf, a lock, lungs, a plant cell, a Roman bath, skin, a speaker, a tooth and a volcano. Claude is told of those that may fit the topic, and takes one by its name. Their words are in English.

Tests: `page-tests/host-scene.js`, "the picture shows how the answer went before the page says it", "the thing grows out of the page it was, and back into it" and "from the 3D on a press on a part goes near it"; `test/scene-stock.test.js`, "research_plan names the pictures that fit the topic" and "a lesson with each picture by its name builds"

<img src="docs/screenshots/scene-change-light.webp" width="820" alt="The drawing of a door lock, as in a textbook, turning into a model in 3D, cut open, in four moments">

## Your try beside a professional's

You film your try, or load a clip of it, and watch it slowly. With a clip of a professional too, the page tracks the hands or the body in both, lines the two up and says where they differ. It does not matter if one was filmed upright and the other sideways. A camera in another place does: film from the side the professional was filmed from. Both clips stay on your device.

Tests: `page-tests/host-skill.js`, "footage starts with what to look for" and "Film my try records the student"; `page-tests/host-d-work.js`, "d-work driver"; `test/engines.test.js`, "a slower attempt with straighter fingers mid-move is reported as both", "a hand has the same angles in an upright, a square and a sideways video", "a body is measured from the positions in metres, whatever the shape of the video" and "the same move filmed upright and sideways matches fully, from the video to the report"

<img src="docs/screenshots/skill-footage.webp" width="400" alt="What to look for, two moments of a professional to watch, and a clip loaded, here a made-up one">

## Python you can change

You say what a program prints and then run it, change one until it does what is asked, or write one. Checked before anything was changed, it says so and counts as no try. There is a hint before the guess. After it, the page says why the program prints that, in that order, and a wrong guess stands beside what Python printed. Steps can go through the same program, with the lines of each step marked. A line with a note has its number underlined: tap it. The marks go along with their lines when you change the code. SQL runs too, inside Python. Tabs show the same program in other languages, which don't run. A loop that never ends is stopped after 5 seconds. Python is loaded from the web as the lesson opens. If that fails, the step says so and can try again, and Claude checks the guess in the chat.

Tests: `page-tests/python.js`, "a prediction is marked against what the code really prints", "a line number opens its note", "a run block can teach SQL", "a change-it exercise is marked against its solution" and "a loop that never ends is stopped after 5 seconds"; `page-tests/host-feedback.js`, "code: a wrong prediction says why from the line notes"; `page-tests/host-code.js`, "a guess at what a program prints" and "steps through a program have it by them"; `page-tests/host-robust.js`, "a code step says so in one plain line"

<img src="docs/screenshots/feedback-code.webp" width="400" alt="A wrong prediction beside what Python printed, the difference underlined, and why"> <img src="docs/screenshots/robust-python-failed.webp" width="400" alt="Python didn't load: the step says so, with Try again">

## Ask

**Ask** opens a short list of questions that fit the step and what you have done on it, such as a hint, a why, or "Explain it like I'm 5". The one you tap goes to the chat as a message that makes sense on its own, and the answer comes there. The page says what became of the message, and lets you copy one that didn't go through.

A lesson opened as a file has no chat. There a tap opens Claude in a new tab, with the question typed in. Your explanation of the goal takes the lesson's sources with it, the web pages first. A lesson on the website asks nobody: there is no Ask, and nothing in it speaks of Claude.

Tests: `page-tests/host-ask.js`, "Ask opens a list that fits the step", "every question of every list", "the list fits inside the frame at 760px" and "in a host that takes no messages"; `page-tests/host-tutor.js`, "after a send the page says to check the chat"; `page-tests/host-small.js`, "with no chat, a question under Ask opens in Claude in a new tab", "the message of the recap names the web pages the lesson cites first" and "a lesson on show has no Ask"

<img src="docs/screenshots/ask-light.webp" width="520" alt="Ask, open under the text of a step: Explain it like I'm 5, and three more questions to pick from">

## In the chat, beside it or full screen

A lesson asks to open beside the chat, where the app can do that. In the chat it is as tall as its step. Where the chat gives it less room, the step says so, with **Expand** beside it: that opens it beside the chat, or full screen where the app can't do that. Your place and your answers stay as it moves.

Tests: `page-tests/host-side.js`, "a lesson that opens in the chat and is then shown beside it" and "beside a light chat the lesson takes"; `page-tests/host-fit.js`, "inline, the frame is as tall as the step" and "a step taller than the chat lets the view be says so"

<img src="docs/screenshots/side-light.webp" width="400" alt="The lesson as wide as the panel beside the chat: a question answered right, with why"> <img src="docs/screenshots/fit.webp" width="400" alt="A run in a chat that gives it 600 pixels: This step needs more room, and Expand">

## More practice

`practice` sets more problems from the same research. They come on a page of their own in the chat, so the lesson stays where it is.

Tests: `page-tests/host-fix-safe.js`, "the practice page reads as a set of problems" and "the practice page works with only what it asks for"; `page-tests/host-side.js`, "the practice page inline only"

<img src="docs/screenshots/fix-safe-practice.webp" width="520" alt="More practice in a dark chat: what it is on, 2 problems, about 5 minutes, and Start">

## Test me

A test shows what you know and what to go over. Claude sets one from the same research as a lesson, or on its own. It asks one question at a time, with no help and no marks. You can skip a question, go back, say **Not sure**, or hand it in early. Handed in, it shows topic by topic how it went, the weakest first, and why each answer is right. Made from your own notes, it also lists what to change in them. **Teach me** asks Claude for a short lesson on one topic.

A word that was marked wrong and means the same, you can count as right, and take that back. The results say how many you counted. Where the right answer stands in yours with more words, the page asks if yours means the same. The page keeps your answers when it loads again, where the browser lets it. A lesson with enough new cases ends with a short test of its own, which opens at once. From its results a press opens the step on the question you missed one like, with why its answer is right.

Tests: `page-tests/host-exam.js`, "a word marked wrong can be counted by the student’s own word", "what the student’s own notes get wrong stands on the results" and "from the results a press goes to the step on the question whose new case was missed"

## Come back tomorrow

A chat forgets the lesson. After a miss, or a set of practice problems, you can have a reminder for another day, for 3 new questions on what you missed. On a computer that is a press, a pick and Save; on a phone one press asks Claude. The page opens Google Calendar filled in, gives a file for any other calendar, or asks Claude to remind you: whichever the chat can do. It never says that a reminder is set, as you save it yourself. What you got right but weren't sure of comes along too, and so does code that couldn't be checked, as Python didn't load. Neither is called missed.

What stands in the calendar brings Claude back to the same research, for the 30 days it is kept. After that Claude looks it up again. The event is private and its title names no subject. The server keeps nothing new.

Tests: `page-tests/host-come-back.js`, "its list says the hour and what each way needs", "right, but not sure: nowhere is it said that they missed it", "after a miss the main button is Come back tomorrow" and "on a phone one press asks Claude"; `page-tests/host-d-work.js`, "what Python could not check is not called missed"; `test/come-back.test.js`

## Looks and settings

The page takes the chat's colours, light or dark, and its font. **Settings** has one step or the whole lesson, light or dark, the size of the text, three fonts, and whether to ask how sure you are. Beside the chat and in full screen there are three styles too: Claude, Paper and Bold.

Tests: `page-tests/host-d-base.js`, "the styles are a row of three beside the chat and in full screen" and "the Text and Font settings reach every size"; `page-tests/host.js`, "the page shows the chat through"; `page-tests/host-d-frame.js`, "Settings is a card with a row a setting"; `page-tests/host-fix-outline.js`, "on a phone in full screen the settings open in the card"

<img src="docs/screenshots/fix-outline-settings-phone.webp" width="250" alt="Settings on a phone in the dark: a row each for steps, mode, text, font, checks and style">

## On a phone, by keyboard, in large text

Everything works by keyboard alone, and at the end of a step the keyboard goes on to the next thing to do. Larger text reaches answers, code and tables too. On a phone the labels of a drawing stay as large as the page's small text, a formula too long for the line breaks before its "=", a short piece of code is never torn in two at a line's end, and a table too wide for the screen says that it goes on and scrolls to its last column. A result has a sign and a word, never a colour alone. The page keeps to the colours a reader has set for all pages, and reads from the right in a right-to-left script. For who asked for less motion, a 3D model shows each step at once instead of playing it.

Tests: `page-tests/host-fix-input.js`, "a keyboard-only walk of quicksort"; `page-tests/host-robust.js`, "the Larger text setting scales the options", "on a phone diagram labels show at the size", "a formula is on one line where it fits one", "a short piece of code in a sentence is on one line" and "a table that is too wide says that it goes on"; `page-tests/host-d-answers.js`, "their signs still tell them apart"; `page-tests/host-d-base.js`, "own colours the main button and what is chosen are filled"; `page-tests/host-as-written.js`, "a lesson in a right-to-left script reads from the right"; `page-tests/host-skill.js`, "the 3D move plays beside its steps"

<img src="docs/screenshots/robust-diagram-phone.webp" width="250" alt="A labelled drawing on a phone">

## When something goes wrong

While Claude writes the lesson, the page fills in what is there. A step it can't show is left out with a note, and the rest is shown. A lesson it can't show at all says so, with a button that asks Claude to make it again. A lesson written for a newer or an older page opens too.

Tests: `page-tests/host-tutor.js`, "while the lesson is written the page says so" and "offers a one-press retry"; `page-tests/host.js`, "a block or a question the page cannot show is left out" and "a lesson written for a newer page opens"

<img src="docs/screenshots/lesson-left-out.webp" width="400" alt="A question with two notes over it: a step and a question that this page couldn't show"> <img src="docs/screenshots/tutor-retry.webp" width="400" alt="This lesson can't be shown, with Ask Claude to make it again">

## Before the page

What Claude is asked for, and what the server holds it to, is covered by `npm test`:

- research from enough websites, each fact with its source, and no exercise copied from one: `test/rules.test.js`
- a lesson on the student's own notes: `test/notes.test.js`
- questions with a reason to each answer, and none that gives its answer away: `test/questions.test.js`
- a test: what it must hold to, and what is left out of one: `test/exam.test.js`
- pictures with questions, and hints: `test/pictures.test.js`
- the ready-made 3D pictures, how each is drawn and which one fits a topic: `test/scene-stock.test.js`, `test/scene.test.js`
- plain words where the lesson teaches: `test/plain.test.js`
- how long a lesson takes, and what to do when the student has little time: `test/time.test.js`
- coming back to it: the hour, the words, the link and the file, and what `research_plan` gives back: `test/come-back.test.js`
- a look at photos before one is picked, their credits, and a file that isn't there: `test/find-photos.test.js`, `test/photos.test.js`
- a word to the student before the search, when to stop searching, and where the research is kept: `test/sooner.test.js`
- limits the tools state themselves: `test/limits.test.js`
- the hosted server: `test/http.test.js`

`page-tests/worker.js` (`npm run test:worker`) runs the tools in Cloudflare's runtime.

## Run a test, take a picture

The names above are parts of the tests' names. One test runs with

```bash
node --test --test-name-pattern="the steps as a list" page-tests/host-map.js
```

Node reports a pass for a name that no test has, so `test/features.test.js` checks the names and the pictures of this file.

To take pictures again, name a folder of your own: `SHOTS=<folder>` in front of the command saves what the test sees there, as `<name>.png`. Copy only the ones this file shows, as WebP without loss, about a quarter of the size:

```bash
node -e "require('sharp')(process.argv[1]).webp({ lossless: true, effort: 6 }).toFile(process.argv[2])" <folder>/<name>.png docs/screenshots/<name>.webp
```
