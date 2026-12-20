# What other learning products decided for their lesson UI

Four research agents looked at 20 products in December 2026: gamified apps, maths and science, coding, and AI tutors inside a chat. Many company sites were blocked from the research machine, so some facts come from search excerpts; those are marked "secondhand". Design-system values (colours, type) were read from the companies' own code where they publish it (Khan Academy's Wonder Blocks, Codecademy's Gamut, freeCodeCamp, PhET).

## What almost everyone agrees on

1. **One task per screen**, one main button at the bottom, progress always visible at the top (Duolingo, Brilliant, Khan Academy, freeCodeCamp, Mimo).
2. **Feedback right after each answer, on a tinted panel with an icon and words**, never colour alone. A wrong answer always gets a reason, not a bare red ✗ (Brilliant says so outright), and the right answer is shown.
3. **Kind words.** Duolingo's writing guide: "Not quite correct. Try again!" instead of "WRONG". Khan Academy: "Keep trying". freeCodeCamp rotates "Keep trying / You're getting there / Don't give up". Desmos: plain right/wrong makes learners think about themselves instead of the work.
4. **Help comes in layers**: a hint, then more direct help, then the worked steps (Khan Academy, Codecademy, freeCodeCamp, Boot.dev). Help that waits behind a button is rarely used: only about 15% of students opened Khanmigo, so Khan moved it into practice; in a Tennessee trial students asked for help in only 17% of the sessions where they had made a mistake.
5. **Mistakes come back later**: at the end of the lesson, in review, or as "only the cards you missed" (Duolingo, Busuu's Mistake Repair, NotebookLM, Codecademy's quiz review).
6. **An in-between state** exists: Khan Academy's amber "attempted", "almost correct". Our **?** (correct, but not sure: explain why) is a stronger version of it. No product found pairs a confidence rating with an explain step.
7. **Punishing mechanics are being removed**: Duolingo turned Hearts into Energy in 2025 (beginners were twice as likely to run out mid-lesson); Khan Academy dropped daily streaks (over 99% did not use them, and breaks were demotivating) for weekly learning goals; Sololearn's hearts drew complaints; Exercism refuses gamification because it encourages "gaming the stats and rushing".
8. **Start with the interaction, explain after, keep text short** (Brilliant: "you press play and just know what to do"; PhET: learners read only the 1–3 words attached to controls; Desmos: learners ignore paragraph-heavy screens).

## The rules for apps inside a chat

OpenAI, Google and Claude publish guidelines for apps shown inside their chats, and they agree:

- **Look like the host.** Host colours and fonts for everything structural; the brand only as an accent on the primary button. OpenAI: "Don't use custom fonts, even in full screen modes" and "avoid custom gradients or patterns". Claude: "never hardcode colors", light and dark both required.
- **Claude's MCP Apps guidelines** (https://claude.com/docs/connectors/building/mcp-apps/design-guidelines): inline views size to their content with no scrolling inside and the host clips what is too tall; at most 2 actions; corner radii of 4–12 px; 0.5 px borders; 3 type sizes and 2 weights; icons support understanding rather than carry it; 44 pt tap targets; skeletons rather than spinners. Multi-step, focused work belongs in fullscreen.
- **Typing and open questions go to the chat**; the app handles taps and choices.

## Product by product (short)

| Product | What they decided |
|---|---|
| **Duolingo** | Feather Green #58CC02 and a bright palette, the rounded Feather Bold typeface, illustrations from round shapes only. One exercise per screen, full-width Check at the bottom, then a green or red panel with sound and the correct answer, and an optional "Explain my answer" (free since 2026). The 2022 path replaced free choice to cut confusion, and drew loud complaints. |
| **Babbel / Busuu / Memrise / Speak** | Guided paths with "the next lesson" always visible; light gamification; Busuu ranks a learner's mistakes and practises the top one; Memrise avoids streaks that "feel like pressure or guilt-trips"; Speak has learners speaking within 10 seconds with one prominent next button. |
| **Brilliant** | Lighter, brighter refresh (CoFo Sans, a "pear" yellow-green for buttons), a mascot it nearly removed for looking unserious. Lessons open with an interactive problem; about 5 problems and a 3-question check; a wrong answer gets an explanation of why, and reading it is encouraged even when right. Streak Charges forgive a missed day. |
| **Khan Academy** | Wonder Blocks: Lato, blue #1865F2, green #00A60E, red #D92916. The newer learner theme ("Thunderblocks", Plus Jakarta Sans, indigo #5753FA) has chunky pressable buttons with a solid offset edge. Feedback colours: success #E3F7E3 / #3C6D4A, critical #FFEBEB / #BE2626, warning #FEF1D0 / #966B00. One hint at a time, all hints add up to a worked example; mastery levels Familiar → Proficient → Mastered. |
| **Desmos / PhET / Photomath / Synthesis** | Desmos: interpret rather than judge student thinking, easy to start and hard to finish. PhET: guidance comes from what the controls allow, not from text; colour-blind-safe red #FF5500 and green #008700. Photomath shows the answer first (the pattern to avoid). |
| **Codecademy** | Gamut: navy #10162F, purple #3A10E5, right #008A27, error #BE1809; lines of about 66 characters. The lesson view defaults to a dark editor and shows only the panes an exercise needs, after a separate concept-card flow tested as "disjointed and confusing". Hints in the instructions, the solution behind "Get Unstuck". |
| **freeCodeCamp / Exercism / Boot.dev / Mimo / Sololearn** | freeCodeCamp puts each step's instruction right above the editable lines and the Check button right below, shows only the first failing test, and nudges with the AI hint after 2 failed checks; dark by default with contrast above 7:1. Sololearn's plain-words error explanations made learners measurably more likely to solve the problem. Boot.dev charges XP for help (criticised); Mimo's tap-to-fill drew "not enough real typing". |
| **ChatGPT Study mode, Gemini Guided Learning, NotebookLM, Quizlet** | Mostly plain chat text with Socratic questions; quiz cards in the chat with feedback and a short explanation after each answer; NotebookLM's "Got it ✓ / Missed it ✗" and "retake only the ones you missed". Reviewers disliked walls of text, exam-style marking at the end, and loops that make learners change a right answer. |

## What this means for our lesson page

**Already in line with the field**: one step at a time with a step bar; ✓ / ✗ / ? with icon, word and colour; a reason with every wrong answer; missed and unsure questions back in the review; plain-words code errors with the line marked; Run free and separate from Check; no hearts, XP or streaks.

**Worth changing**

1. **Style: two layers.** Inside the chat, use Claude's own look (host colours and font, radius 8–12 px, hairline borders, colour only for the marks and one button): the **Soft** or **Clean** style built on the host's tokens. In fullscreen, let the student's chosen style take over (**Playful** fits best: Khan Academy's newest learner theme and Brilliant's brighter refresh are both close to it). The loud themes (Pop, Glass, Pastel, Terminal, Comic and others) break the chat guidelines inline and are better as fullscreen options, if at all.
2. **Kinder word on the ✗.** Keep the red ✗ mark, but say "Not quite" instead of "Wrong", as Duolingo, Khan Academy and freeCodeCamp do.
3. **The step bar shows results**: green, red, amber or grey per step, not only done or not done.
4. **A hint ladder on quiz questions too**: after a miss, a hint first (taken from the wrong option's reason), then the answer.
5. **At most 2 buttons inline** (Claude's rule): Skip and Show answer move into a small "More" or appear only when needed.
6. **A dark code surface** in every style, as most coding products use.
7. **An end summary**: counts of ✓ / ✗ / ?, and "Review the ones I missed".

**Avoid**: lives that block learning; guilt or streak pressure; penalties for asking for help (they would make "Not sure" dishonest); walls of text; marking everything at the end; a near copy of Duolingo's look (bright green, chunky buttons and a mascot together read as Duolingo).

## Not verified

Brilliant's hex colours and exact button placement; that "Thunderblocks" is the theme of Khan Academy's reimagined site (inferred from the token names); Duolingo's button edge and UI font (third-party token sites); Mimo's and Sololearn's current colours; ChatGPT's 2026 quiz cards; Gemini's reported switch to marking at the end; Khanmigo's panel layout.
