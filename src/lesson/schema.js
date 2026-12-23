// The tools' input schemas, for the model: the research brief's shape and the lesson's, each field described. They
// give types and names only; counts, lengths, citations, references between blocks, right answers and copying are
// checked by research/brief.js and lesson/check.js, whose messages name the field to fix. Server only: the page does
// not load zod.
import { z } from 'zod';
import { BLOCK_TYPES, LEVELS, LIMITS, SHAPE_STYLES, SIDES, PROBLEM_KINDS, PART_SHAPES, TONES, AXES, TRACKS, CODE_TASKS, LANGUAGES, PACES } from './check.js';
import { KINDS, SOURCE_TYPES, BRIEF_LIMITS } from '../research/brief.js';
import { ALGORITHMS } from '../engines/algorithms.js';

// ---- The research brief -----------------------------------------------------------------------------------------

// Its lengths and counts are stated for the model, not enforced here: checkBrief goes by the same numbers, and names
// every field to fix at once.
const briefText = (max = BRIEF_LIMITS.text) => z.string().meta({ maxLength: max });
const briefList = (item, [min, max]) => z.array(item).meta({ ...(min ? { minItems: min } : {}), maxItems: max });

const cites = z.array(z.number().int()).describe('Ids of the sources this came from');
const cited = z.strictObject({ text: briefText(), sources: cites });
const briefSource = z.strictObject({
  id: z.number().int().describe('1, 2, 3...'),
  title: briefText(BRIEF_LIMITS.short),
  url: z.string().describe('The full address you read'),
  type: z.enum(SOURCE_TYPES),
  note: briefText().describe('What this source contributed. If you read only a search extract of it, say so'),
});
const briefExample = z.strictObject({ text: briefText(), source: z.number().int() });
const briefReference = z.strictObject({
  id: briefText(BRIEF_LIMITS.name).describe('A short name, e.g. "pro-slow"'),
  source: z.number().int().describe('A video source'),
  start: z.number().describe("In seconds, as its page or the player's chapters give it: don't guess"),
  end: z.number().describe('In seconds, the same way'),
  what: briefText().describe('What to watch in this moment'),
});

export const briefSchema = z.strictObject({
  topic: briefText(BRIEF_LIMITS.short).describe('What the student wants to learn, e.g. "Balisong: the Y2K rollover" or "Quicksort"'),
  kind: z.enum(KINDS).describe('skill: something done with the body or hands; algorithm: a procedure a computer runs; concept: anything else to understand'),
  summary: briefText().describe('What the research found, in two or three sentences'),
  sources: briefList(briefSource, BRIEF_LIMITS.sources).describe(`At least ${BRIEF_LIMITS.sources[0]} sources from at least ${BRIEF_LIMITS.domains} websites, found with web search in this conversation`),
  facts: briefList(cited, BRIEF_LIMITS.facts).describe('What is true about the topic, each citing its sources. Also where sources disagree, or a simple rule stops being true'),
  misconceptions: briefList(cited, BRIEF_LIMITS.misconceptions).describe('Mistakes and wrong ideas learners have'),
  steps: briefList(cited, BRIEF_LIMITS.steps).optional().describe('The steps of the skill or procedure, in order, as experts teach them'),
  examples: briefList(briefExample, BRIEF_LIMITS.examples).optional().describe('The exercises and worked examples the sources use. Practice is checked against these and must not copy them'),
  references: briefList(briefReference, BRIEF_LIMITS.references)
    .optional()
    .describe('Skills, optional: moments in a professional or expert video to compare the student with. Leave it out when no video turned up, or its times are not given'),
  safety: briefList(cited, [0, BRIEF_LIMITS.safety[1]]).optional().describe('How to practise safely (gear, a trainer version, where). A skill needs at least one'),
  prerequisites: briefList(briefText(BRIEF_LIMITS.short), BRIEF_LIMITS.prerequisites).optional().describe('What to know or have first'),
});

// ---- The lesson -------------------------------------------------------------------------------------------------

const id = z.string().describe('A name, unique among its kind: letters, digits, - and _, starting with a letter');
const point = z.tuple([z.number(), z.number()]).describe("[x, y] in the diagram's units, y down");
const triple = z.tuple([z.number(), z.number(), z.number()]);
const title = z.string().optional().describe('A few words that name this block\'s idea, not its kind: "Partition around a pivot", not "Quiz". The page shows it as the step\'s heading and in the outline of steps');
const summary = z
  .string()
  .optional()
  .describe(`A short line, about 40 characters (${LIMITS.summary} at most), that says what this step is for, as you would say it to the student, without repeating its title: "Guess first: what does a sorted list do?". The page shows it under the step's name in the outline of steps from the start, so it must not give away the answer to a question the lesson asks`);
const highlight = z.array(z.string()).optional().describe('Shape ids on the diagram to light up');
const diagramRef = z.string().optional().describe('The id of a diagram block in this lesson');
const sources = cites.describe('Ids of the research brief sources this block comes from');

const ask = z
  .array(z.string())
  .optional()
  .describe('Up to 2 questions a curious student would ask here, at most 120 characters each and best about 60 characters, two lines on a button, e.g. "Why does the duckling follow the first thing it sees?". The page offers them under Ask once the step opens (on a quiz, practice or code block, once it is answered; on flashcards, once the card is turned), so they must not give away the answer to a question the lesson asks, and sends the one they tap to you');

const base = { id: z.string().describe('Unique id of this block'), title, summary, ask };
const style = z.enum(SHAPE_STYLES).optional().describe('thin: a fine line; dashed; filled: solid ink; shaded: hatched');

const shape = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('circle'), id, style, at: point.describe('centre'), r: z.number().describe('radius') }),
  z.strictObject({ kind: z.literal('ellipse'), id, style, at: point.describe('centre'), r: point.describe('[rx, ry]') }),
  z.strictObject({ kind: z.literal('rect'), id, style, at: point.describe('top-left corner'), size: point.describe('[width, height]'), corner: z.number().optional().describe('corner radius') }),
  z.strictObject({ kind: z.literal('path'), id, style, points: z.array(point), curve: z.boolean().optional().describe('smooth through the points'), closed: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('arrow'), id, style, points: z.array(point).describe('from the tail to the head'), curve: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('region'), id, style, points: z.array(point).describe('a closed outline, shaded inside') }),
]);

const why = z.array(z.string().nullable()).describe('One per option: why that option is wrong (the misconception behind it), and null for the right one');
const qhint = z.string().optional().describe('A nudge shown when the student asks for a hint after a miss, without giving the answer away. Without one, a question with four or more options rules out one more wrong option');
const because = z.string().optional().describe('Why the right option is right, in a sentence. The page shows it with the answer');
// A new case of a question or problem, for the review to ask in its place. fields are its own, and without names what
// they leave out: kind, and a predict's reveal.
const again = (fields, without = 'kind') =>
  z
    .strictObject(fields)
    .optional()
    .describe(`The same idea on a new case (new numbers or a new situation), in the same fields without ${without}. The review asks it in place of this one, so the student cannot answer from memory`);

const choiceFields = { q: z.string(), options: z.array(z.string()), answer: z.number().int().describe('Index of the right option'), why, because, hint: qhint };
const predictFields = { ...choiceFields, q: z.string().describe('A change or situation; the student predicts what happens') };
const question = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('choice'), ...choiceFields, again: again(choiceFields) }),
  z.strictObject({ kind: z.literal('predict'), ...predictFields, reveal: z.strictObject({ diagram: z.string(), highlight }).optional().describe('A diagram shown once they have answered'), again: again(predictFields, 'kind or reveal') }),
  z.strictObject({ kind: z.literal('order'), q: z.string(), items: z.array(z.string()).describe('Written in the right order; the page shuffles them'), because: z.string().optional().describe('Why this is the order, in a sentence, e.g. what has to happen before what. The page shows it with the answer') }),
  z.strictObject({ kind: z.literal('label'), q: z.string(), diagram: z.string(), targets: z.array(z.string()).describe('Shape ids whose labels the student must put back; each needs a label on that diagram'), because: z.string().optional().describe('What tells the parts apart, in a sentence. The page shows it with the answer') }),
]);

const solution = z.array(z.string()).describe('The worked solution, a line per step, shown after an attempt');
const numberFields = { q: z.string(), answer: z.number(), tolerance: z.number().optional().describe('How far off an answer may be; default 0'), unit: z.string().optional(), hint: z.string().optional(), solution };
const textFields = { q: z.string(), accept: z.array(z.string()).describe('Answers to accept, case and spacing ignored'), hint: z.string().optional(), solution };
const problem = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('number'), ...numberFields, again: again(numberFields) }),
  z.strictObject({ kind: z.literal('text'), ...textFields, again: again(textFields) }),
  z.strictObject({ kind: z.literal('choice'), q: z.string(), options: z.array(z.string()), answer: z.number().int(), why, hint: z.string().optional(), solution }),
]);
if (problem.options.length !== PROBLEM_KINDS.length) throw new Error('schema.js and check.js disagree on the problem kinds');
export const problemsSchema = z.array(problem).describe("New problems, not the sources' own exercises");

const part = z.strictObject({
  id,
  parent: z.string().optional().describe('The part this one hangs from; leave out for the one root part'),
  shape: z.enum(PART_SHAPES),
  size: triple.describe('[x, y, z] in the rig\'s units; a cylinder is [diameter, length, diameter], its length along y'),
  at: triple.optional().describe('Where the hinge is, in the parent\'s frame (for the root: where it stands)'),
  offset: triple.optional().describe("Where the part's centre is from its hinge, in its own frame"),
  axis: z.enum(AXES).optional().describe('The axis the hinge turns about, in the parent\'s frame (y up, z towards the viewer)'),
  tone: z.enum(TONES).optional(),
});

// A photo from Wikimedia Commons (free to reuse; the page credits the author and licence).
const image = z
  .strictObject({
    file: z.string().optional().describe('The exact name of a Wikimedia Commons file you found, the part after "File:", e.g. "Rubik\'s cube.svg". Preferred'),
    search: z.string().optional().describe('Or a few words to search Commons with, e.g. "solved Rubik\'s cube"; the server picks the best match'),
    alt: z.string().describe('What the photo shows, for people who cannot see it'),
    caption: z.string().optional().describe('A few words under the photo'),
  })
  .optional()
  .describe('A photo: "file" or "search", one of the two');

const block = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('note'), ...base, text: z.string().describe('At most 360 characters: one idea, in a few short, direct sentences'), image, sources }),
  z.strictObject({
    type: z.literal('diagram'),
    ...base,
    view: point.describe('[width, height] of the drawing area, each at most 200; shapes must fit inside'),
    shapes: z.array(shape).describe('Named shapes; the server draws them hand-drawn. Describe the picture, do not write SVG'),
    labels: z.array(z.strictObject({ on: z.string().describe('A shape id'), text: z.string(), side: z.enum(SIDES).optional() })).optional(),
    text: z.string().optional().describe('One or two sentences under the drawing: what to notice in it, e.g. what the shaded part is or which way to read it'),
    sources: sources.optional(),
  }),
  z.strictObject({
    type: z.literal('steps'),
    ...base,
    diagram: diagramRef,
    items: z.array(
      z.strictObject({
        text: z.string().describe('One action, starting with a verb, at most 200 characters'),
        image: image.describe('A photo of this step, when one shows it better than words'),
        highlight,
        tip: z.string().optional(),
        mistake: z.string().optional(),
        why: z.string().optional(),
        rig: z.string().optional().describe('A rig block to jump to the moment of this step'),
        t: z.number().optional().describe('That moment, in seconds'),
      }),
    ),
    tries: z
      .strictObject({
        count: z.number().int().describe('How many times to do the whole move, 2 to 30, e.g. 10'),
        target: z.number().int().describe('How many of them should work: the goal, e.g. 8 for "8 times out of 10"'),
        what: z.string().optional().describe('What counts as a try that worked, e.g. "The handle lands back in your grip, fingers clear"'),
      })
      .optional()
      .describe('Skills: after the last step, "Try it" asks the student to do the whole move count times and say how many worked, against the target. Below it, they pick the step that went wrong and go over it'),
    sources,
  }),
  z.strictObject({
    type: z.literal('cycle'),
    ...base,
    loop: z.boolean().describe('true when the last stage leads back to the first, as in a life cycle'),
    stages: z.array(z.strictObject({ name: z.string(), text: z.string(), diagram: diagramRef, highlight })),
    sources,
  }),
  z.strictObject({
    type: z.literal('compare'),
    ...base,
    columns: z.array(z.string()).describe('The things compared, 2 to 4'),
    rows: z.array(z.strictObject({ aspect: z.string(), cells: z.array(z.string()).describe('One per column') })),
    sources,
  }),
  z.strictObject({ type: z.literal('flashcards'), ...base, cards: z.array(z.strictObject({ front: z.string(), back: z.string(), diagram: diagramRef, highlight })), sources }),
  z.strictObject({ type: z.literal('quiz'), ...base, questions: z.array(question), sources }),
  z.strictObject({ type: z.literal('practice'), ...base, problems: problemsSchema, sources }),
  z.strictObject({
    type: z.literal('algorithm'),
    ...base,
    algorithm: z.enum(Object.keys(ALGORITHMS)).describe('The engine runs the real algorithm: animation, predict-the-next-step and endless practice on fresh arrays come from the run, not from you. Under More controls, In order and Reversed run the same numbers sorted and largest first, with the comparisons of each side by side: point the student there for best and worst cases'),
    input: z.array(z.number().int()).optional().describe('3 to 12 whole numbers from 1 to 99 to start with; a random array if left out'),
  }),
  z.strictObject({
    type: z.literal('rig'),
    ...base,
    parts: z.array(part).describe('A 3D object of simple parts on hinges, e.g. a balisong: a root handle, the blade on the pivot, the other handle on the pivot'),
    keyframes: z
      .array(z.strictObject({ t: z.number().describe('s; the first is 0'), caption: z.string().optional(), joints: z.record(z.string(), z.number()).optional().describe('Hinge angles in degrees, by part id; a joint left out keeps its angle'), turn: triple.optional().describe("The root's rotation about x, y, z in degrees"), move: triple.optional().describe("The root's position") }))
      .describe('The move, keyframe by keyframe; the page eases between them and plays it at any speed'),
  }),
  z.strictObject({
    type: z.literal('footage'),
    ...base,
    track: z.enum(TRACKS).describe('What to track: hands (finger and wrist angles) or body (elbows, shoulders, hips, knees)'),
    references: z.array(z.string()).describe("Ids of the research brief's references: the pro moments to study"),
    checkpoints: z.array(z.strictObject({ name: z.string(), what: z.string() })).optional().describe('What to look for when comparing'),
  }),
  z.strictObject({
    type: z.literal('code'),
    ...base,
    language: z.enum(LANGUAGES),
    task: z
      .enum(CODE_TASKS)
      .describe('predict: the student guesses what the code prints, then runs it to check; run: they run it and play with it; modify: they change it to do what the prompt asks; make: they write it'),
    prompt: z.string().describe('What to do, e.g. "What does this print?" or "Change it so it prints the squares from 1 to 5"'),
    code: z.string().describe('The code shown (for make, a starting point; may be empty). Up to 60 lines; no input()'),
    solution: z.string().optional().describe('modify and make only: code that does what the prompt asks. The page runs it and marks the attempt against its output, so you never write the expected output yourself'),
    hint: z.string().optional(),
    notes: z
      .array(z.strictObject({ line: z.number().int(), text: z.string() }))
      .optional()
      .describe('Notes on single lines of `code`, shown when the student taps the line number, e.g. {line: 2, text: "`b = a` does not copy the list: both names now point at one list"}. In a predict block they open only after the guess, but still never give away what it prints. At most 8, 200 characters each'),
    also: z
      .array(
        z.strictObject({
          language: z.string().describe('The language, e.g. JavaScript, Java or C'),
          code: z.string().describe('The same program in that language, line for line where it can be'),
          match: z.array(z.strictObject({ python: z.number().int(), line: z.number().int() })).optional().describe('Lines that do the same job: a Python line and the line here'),
          differs: z.array(z.strictObject({ line: z.number().int(), text: z.string() })).optional().describe('Lines here that look like the Python but behave differently, e.g. {line: 3, text: "/ between two whole numbers drops the fraction here"}. On a predict block they show after the guess, as its notes do'),
        }),
      )
      .optional()
      .describe('The same program in up to 3 other languages, in tabs beside the Python to compare. They are shown, not run. On a predict block, the notes on how a line differs open after the guess'),
    sources,
  }),
]);
if (block.options.length !== BLOCK_TYPES.length) throw new Error('schema.js and check.js disagree on the block types');

export const lessonSchema = z.strictObject({
  topic: z.string().describe('What the lesson teaches, as a title'),
  level: z.enum(LEVELS).optional().describe('Where the lesson really starts: beginner assumes nothing; if it builds on a skill, the first block says so'),
  pace: z.enum(PACES).optional().describe('steps (the default): one block at a time, with a review of missed questions and a recap; page: all on one page'),
  goal: z.string().describe('One sentence, at most 160 characters, in words a newcomer knows: what the student will be able to do. The page opens on it, and the last question or problem asks for it on a new case'),
  image: image.describe('A photo of the goal: what the result looks like when it is done right. The page shows it first'),
  blocks: z.array(block).describe('4 to 8 blocks, about ten minutes in all (at most 12), shown in order'),
});
