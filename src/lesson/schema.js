// The tools' input schemas, for the model: the research brief's shape and the lesson's, each field described. zod holds
// a call to the types and names. The rest is checked by research/brief.js and lesson/check.js, whose messages name the
// field to fix: counts, lengths, citations, references between blocks, right answers and copying. Both schemas state the
// lengths and counts too, so the model can keep to them the first time (text, some and whole, below).
// Server only: the page does not load zod.
import { z } from 'zod';
import { BLOCK_TYPES, LEVELS, LIMITS, SHAPE_STYLES, SIDES, PROBLEM_KINDS, EXAM_KINDS, TRACKS, CODE_TASKS, LANGUAGES, PACES } from './check.js';
import { ARROWS, AXES, PART_SHAPES, TONES } from './rig.js';
import { KINDS, KINDS_SAID, SOURCE_TYPES, OWN_TYPES, BRIEF_LIMITS } from '../research/brief.js';
import { ALGORITHMS } from '../engines/algorithms.js';

// ---- Lengths and counts ------------------------------------------------------------------------------------------

// A text of at most max characters, a list of min to max entries, a whole number from min to max. The numbers are for the
// model to read, in the tool's JSON schema: meta describes and refuses nothing, so the two checks stay the only ones, and
// name every field to fix at once.
export const text = (max) => z.string().meta({ maxLength: max });
const whole = (min, max) => z.number().int().meta({ minimum: min, maximum: max }); // no max: none stated, in place of zod's own
// A list of more than most entries (twice max, or 12 where max is small) is refused here all the same, by its count,
// before zod looks at an entry: a line on each of a million wrong entries takes the server many seconds. Up to that, the
// reply names what else is wrong with the lesson too.
export const some = (item, min, max, most = Math.max(2 * max, 12)) =>
  z
    .array(item)
    .max(most, { error: ({ input }) => `must have ${min} to ${max ?? most} entries, not ${input.length}` })
    .meta({ minItems: min, maxItems: max });
// The sources a fact or a block comes from. Research has 20 at most, and to name one twice does no harm: no max is stated.
export const sources = some(whole(1), 1, undefined, 2 * BRIEF_LIMITS.sources[1]).describe('Ids of its research sources');

// ---- The research brief -----------------------------------------------------------------------------------------

const said = text(BRIEF_LIMITS.text);
const cited = z.strictObject({ text: said, sources });
const briefSource = z.strictObject({
  id: z.number().int().describe('1, 2, 3...'),
  title: text(BRIEF_LIMITS.short).describe("The page's title; for the student's own material what that part is about, with no name of a person"),
  url: text(BRIEF_LIMITS.url).optional().describe("A web page's full address"),
  part: text(BRIEF_LIMITS.part).optional().describe('In place of url, for the student\'s own material: where in it, e.g. "page 3", "slides 4 to 6" or "question 2" (of several files, "Lecture 5, page 3")'),
  type: z.enum([...SOURCE_TYPES, ...OWN_TYPES]).describe(`${OWN_TYPES.slice(0, -1).join(', ')} and ${OWN_TYPES.at(-1)} are only for what the student gave you (a photo of the board is notes): the page shows it to them as "Your notes, page 3"`),
  note: said.describe('What this source contributed'),
  extract: z.boolean().optional().describe('true for a web page of which you read only what the search showed. The page tells the student so, once for all of them: leave it out of the notes'),
});
const briefExample = z.strictObject({ text: said, source: z.number().int() });
const briefReference = z.strictObject({
  id: text(BRIEF_LIMITS.name).describe('A short name, e.g. "pro-slow"'),
  source: z.number().int().describe('A video source'),
  start: z.number().describe("In seconds, as its page or the player's chapters give it: don't guess"),
  end: z.number().describe('In seconds, the same way'),
  what: said.describe('What to watch in this moment'),
});

export const briefSchema = z.strictObject({
  topic: text(BRIEF_LIMITS.short).describe('What the student wants to learn, e.g. "Balisong: the Y2K rollover" or "Quicksort"'),
  kind: z.enum(KINDS).describe(KINDS_SAID),
  summary: said.describe('What the research found, in two or three sentences'),
  sources: some(briefSource, ...BRIEF_LIMITS.sources).describe(`At least ${BRIEF_LIMITS.sources[0]} sources from at least ${BRIEF_LIMITS.domains} websites, found with web search in this conversation. When the student's own material says what to teach: its parts, and at least ${BRIEF_LIMITS.checks} web pages`),
  facts: some(cited, ...BRIEF_LIMITS.facts).describe('What is true about the topic, each citing its sources, with the course\'s own word for each part, state and step. Also where sources disagree, or a simple rule stops being true'),
  misconceptions: some(cited, ...BRIEF_LIMITS.misconceptions).describe('Mistakes and wrong ideas learners have'),
  corrections: some(cited, ...BRIEF_LIMITS.corrections).optional().describe("What the student's own material gets wrong, or leaves out though one needs it, and what is right. Not what it only leaves open: the facts answer that. The student reads each word for word on a test's results: written to them, in short plain sentences without LaTeX (\"Your notes say …. But …\"). Each cites its part and the web page that shows it"),
  steps: some(cited, ...BRIEF_LIMITS.steps).optional().describe('The steps of the skill or procedure, in order, as experts teach them'),
  examples: some(briefExample, ...BRIEF_LIMITS.examples).optional().describe('The exercises and worked examples the sources use. Practice is checked against these and must not copy them'),
  references: some(briefReference, ...BRIEF_LIMITS.references)
    .optional()
    .describe('Skills, optional: moments in a professional or expert video to compare the student with. Leave it out when no video turned up, or its times are not given'),
  safety: some(cited, 0, BRIEF_LIMITS.safety[1]).optional().describe('How to practise safely (gear, a trainer version, where). A skill needs at least one'),
  prerequisites: some(text(BRIEF_LIMITS.short), ...BRIEF_LIMITS.prerequisites).optional().describe('What to know or have first'),
  minutes: whole(1).optional().describe('How long the student has, when they said so'),
  exam: z.boolean().optional().describe('true for a test (exam), not a lesson'),
});

// ---- The lesson -------------------------------------------------------------------------------------------------

const line = text(LIMITS.line);
const name = text(LIMITS.id);
const id = name.describe('Unique: letters, digits, - and _, a letter first');
// So many numbers in a list. As a tuple they would take twice the room in the tool's entry, to say no more.
const numbers = (n) => some(z.number(), n, n);
const pair = numbers(2);
const triple = numbers(3);
// The same field where it was described before: what it is for is said once.
const bare = (field) => field.meta({ ...field.meta(), description: undefined });
const lineNumber = whole(1, LIMITS.codeLines); // of a program
const highlight = some(name, 1, LIMITS.highlight).optional().describe('Shape ids on the diagram to light up');
const diagramRef = name.optional().describe('The id of a diagram block in this lesson');

// What every block has. How to write them is said once, in teach's description, and what they are on the first block (a note).
const base = {
  id,
  title: text(LIMITS.title).optional().describe('Its idea, as its heading and in the outline of steps'),
  summary: text(LIMITS.summary).optional().describe(`What it is for, in about 40 characters (${LIMITS.summary} at most)`),
  ask: some(text(LIMITS.ask), 0, LIMITS.asks).optional().describe(`Up to ${LIMITS.asks} questions to offer, at most ${LIMITS.ask} characters each`),
};
const more = Object.fromEntries(Object.entries(base).map(([k, field]) => [k, bare(field)]));
const cites = bare(sources);
// Each shape's id and style, said once for all of them (shapes, below).
const style = text(Math.max(...SHAPE_STYLES.map((s) => s.length))).optional();
const shape = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('circle'), id: name, style, at: pair.describe('centre'), r: z.number().describe('radius') }),
  z.strictObject({ kind: z.literal('ellipse'), id: name, style, at: pair.describe('centre'), r: pair.describe('[rx, ry]') }),
  z.strictObject({ kind: z.literal('rect'), id: name, style, at: pair.describe('top-left corner'), size: pair.describe('[width, height]'), corner: z.number().optional().describe('corner radius') }),
  z.strictObject({ kind: z.literal('path'), id: name, style, points: some(pair, 2, LIMITS.points).describe("[x, y] in the diagram's units, y down"), curve: z.boolean().optional().describe('smooth through the points'), closed: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('arrow'), id: name, style, points: some(pair, 2, LIMITS.points).describe('from the tail to the head'), curve: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('region'), id: name, style, points: some(pair, 3, LIMITS.points).describe('a closed outline, shaded inside') }),
]);

const options = some(line, 2, LIMITS.options).describe("Alike in length and form, each wrong one a real mistake. Shown in this order: vary the right one's place");
const answer = whole(0, LIMITS.options - 1).describe('Index of the right option');
const why = some(z.string().nullable().meta({ maxLength: LIMITS.line }), 2, LIMITS.options).describe('What is wrong with each option, read before a second try, so without the right answer; null for the right one');
const qhint = line.optional().describe("A nudge after a miss that doesn't give the answer away");
const because = line.optional().describe('The rule that makes the right option right');
// The picture a question or problem shows with its words. A photo of its own has no caption: the student reads the
// question, and what is in the photo is the answer more often than not.
const commons = { file: text(LIMITS.file).optional(), search: text(LIMITS.short).optional() };
const picture = {
  diagram: name.optional().describe('A diagram to look at while they answer, by its id'),
  highlight,
  hide: some(name, 1, LIMITS.highlight).optional().describe('Shape ids whose labels would tell: they show once it is answered'),
  image: z.strictObject({ ...commons, alt: text(LIMITS.alt).describe('What can be seen in it, without the answer') }).optional().describe('Or a photo, as on a step'),
};
// The same on the other kinds: of its photo only the names of the fields, as of an "again" (below).
const pictureAgain = { ...Object.fromEntries(Object.entries(picture).map(([k, field]) => [k, bare(field)])), image: z.looseObject({}).optional().meta({ properties: { file: {}, search: {}, alt: {} }, required: ['alt'] }) };
// A question or problem of a kind, with its fields, and "again": a new case, which the review asks in its place. It has the
// same fields but kind, and check.js reads them as it reads the question's own, so the model is given their names there, and
// what each one is only once. told: what to put there, short after the first (NEW_CASE).
const NEW_CASE = 'The same idea on a new case, for the review: this same object without kind and again, clear by itself, with a different right answer, which was no wrong option of the first case. It takes nothing over: a drawing or hint it needs is its own';
const asks = (kind, fields, told = 'A new case, for the review: the same without kind and again') => {
  const names = Object.keys(fields);
  const again = { description: told, properties: Object.fromEntries(names.map((k) => [k, {}])), required: names.filter((k) => !fields[k].safeParse(undefined).success) };
  return z.strictObject({ kind, ...fields, again: z.looseObject({}).optional().meta(again) });
};

const question = z.discriminatedUnion('kind', [
  asks(
    z.enum(['choice', 'predict']).describe('predict: q is a change or situation, and the student predicts what happens'),
    { q: line, options, answer, why, because, hint: qhint, ...picture, reveal: z.strictObject({ diagram: name, highlight: bare(highlight) }).optional().describe('A diagram shown once they have answered') },
    NEW_CASE,
  ),
  asks(z.literal('order'), { q: line, items: some(text(LIMITS.short), 3, LIMITS.order).describe('Written in the right order, each clear on its own: the page shuffles them'), because: line.optional().describe('Why this is the order'), hint: bare(qhint), ...pictureAgain }),
  asks(z.literal('label'), { q: line, diagram: name, targets: some(name, 1, LIMITS.targets).describe('Shape ids whose labels the student must put back; each needs a label on that diagram'), because: line.optional().describe('What tells the parts apart'), hint: bare(qhint) }),
]);

const solution = some(line, 1, LIMITS.solution).describe('The worked solution, a line per step');
const wrong = (answer, near = '') => some(z.strictObject({ answer, why: line }), 1, LIMITS.wrong).optional().describe(`Likely wrong answers.${near} why: what went wrong on the way there, without the right answer`);
const numberFields = { q: line, answer: z.number(), tolerance: z.number().optional().describe('How far off an answer may be; default 0'), unit: text(LIMITS.short).optional(), wrong: wrong(z.number(), ' A number typed within tolerance of one counts as it, also with its unit or a decimal comma.'), hint: line.optional(), solution };
const textFields = { q: line, accept: some(text(LIMITS.short), 1, LIMITS.accept).describe('Right answers: other names, not other spellings. Capitals, articles, H2O for H₂O or a plain minus change nothing. Add a word\'s plural'), wrong: wrong(text(LIMITS.short), ' Matched as accept is: one per mistake, not per spelling.'), hint: line.optional(), solution };
const pickFields = { q: line, options, answer, why, hint: line.optional(), solution };
// shown: what a problem may show with its words. A set from the practice tool has no drawings to show, and its page loads
// no photos.
const problems = (shown = {}) => {
  const problem = z.discriminatedUnion('kind', [
    asks(z.literal('number'), { ...numberFields, ...shown }),
    asks(z.literal('text'), { ...textFields, ...shown }),
    asks(z.literal('choice'), { ...pickFields, ...shown }, NEW_CASE),
  ]);
  if (problem.options.length !== PROBLEM_KINDS.length) throw new Error('schema.js and check.js disagree on the problem kinds');
  return some(problem, 1, LIMITS.problems).describe("New problems, not the sources' own exercises");
};
export const problemsSchema = problems();

// ---- A test ------------------------------------------------------------------------------------------------------
// Its questions: the kinds the page marks by itself, each on one of the test's topics. No hint and no second try: what the
// student reads of an answer comes once the test is handed in. The reason or the working stands before the answer, so
// that the model has worked the question out by the time it says what is right.
const onTopic = { topic: text(LIMITS.short).describe('One of "topics", word for word') };
const reasoned = line.describe('First, before the options: what is right here and why, in everyday words');
const worked = some(line, 1, LIMITS.solution).describe('First: work it out, a line per step, down to the answer in digits');
// What a field is said of once, with the first kind that has it.
const onTopicToo = { topic: bare(onTopic.topic) };
const examQuestion = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('choice'), ...onTopic, q: line, because: reasoned, options: options.describe('Alike in length and form'), answer, why: some(z.string().nullable().meta({ maxLength: LIMITS.line }), 2, LIMITS.options).describe('What is wrong with each option; null for the right one') }),
  z.strictObject({ kind: z.literal('order'), ...onTopicToo, q: line, because: line.describe('Why this is the order'), items: some(text(LIMITS.short), 3, LIMITS.order).describe('In the right order; the page shuffles them') }),
  z.strictObject({ kind: z.literal('number'), ...onTopicToo, q: line, solution: worked, answer: z.number(), tolerance: z.number().optional().describe('How far off an answer may be: at most a tenth of it, or half a step of its last digit; of a year 10. Needed unless the answer is exactly whole, not rounded'), unit: text(LIMITS.short).optional().describe('Shown beside the box; no number or power of ten in it'), wrong: wrong(z.number()) }),
  z.strictObject({ kind: z.literal('text'), ...onTopicToo, q: line, solution: some(line, 1, LIMITS.solution).describe('First: how one gets to it, a line per step'), accept: some(text(LIMITS.short), 1, LIMITS.accept).describe('Right answers, in every form you would take: the full name beside the short, perhaps the plural, "in the stroma". If one can be read in this or another question or its options, make this a choice'), wrong: bare(wrong(text(LIMITS.short))) }),
]);
if (examQuestion.options.length !== EXAM_KINDS.length) throw new Error('schema.js and check.js disagree on the kinds of question in a test');
export const examFields = {
  title: text(LIMITS.title).describe('What the test is on, e.g. "SN2 reactions". The student sees it before the test, so it gives no answer away'),
  level: text(LIMITS.short).describe('The course and level it is set for, e.g. "first course in organic chemistry"'),
  topics: some(z.strictObject({ name: text(LIMITS.short).describe('The idea itself: it shows with the results, not before'), sources }), ...LIMITS.examTopics),
  questions: some(examQuestion, ...LIMITS.exam),
};
// What the tool takes: any test with lists of topics and questions. check.js goes through them one by one (readExam), so that a
// field amiss in one costs that question, and not the whole test, which zod would send back.
export const examTaken = {
  title: z.string(),
  level: z.string(),
  topics: some(z.unknown(), ...LIMITS.examTopics),
  questions: some(z.unknown(), ...LIMITS.exam),
};

// A 3D model. Its fields are told in few words: research_plan's guide (rigguide.js) shows how to build one.
const part = z.strictObject({
  id: name,
  parent: name.optional().describe('What it hangs from. Only the root has none'),
  shape: z.enum(PART_SHAPES),
  size: triple.optional().describe('[x, y, z], the box it fills. Long shapes lie along y (tip and plus up), flat round ones face z'),
  at: triple.optional().describe("Its hinge, in the parent's frame"),
  offset: triple.optional().describe('From there to its centre'),
  tilt: triple.optional().describe('How it is set in, in degrees about x, y, z'),
  axis: z.enum(AXES).optional().describe("What it turns about, in the parent's frame (y up, z towards the viewer). Without, it is fixed"),
  tone: z.enum(TONES).optional(),
  kind: text(LIMITS.kind).optional().describe('An atom needs its element. A hand needs left or right and open, flat, fist, point, grip or thumb. A magnet of one pole is N or S. An arrow is push, move or current, a coil round or square'),
  n: z.number().optional().describe('Teeth of a gear, turns of a coil or spring, spokes of a wheel'),
  arc: pair.optional().describe('Only a piece of a ring or magnet, [from, to] in degrees, anticlockwise from +x'),
  hole: z.number().meta({ minimum: LIMITS.hole[0], maximum: LIMITS.hole[1] }).optional().describe("A ring's opening, as a share of its width"),
  path: some(triple, ...LIMITS.path).optional().describe("A tube's points, in the parent's frame, in place of size and at"),
  between: some(name, 2, 2).optional().describe('The two parts a cylinder, tube, spring or arrow joins and follows, in place of size and at'),
  thick: z.number().optional().describe('With path or between'),
  print: text(LIMITS.print).optional().describe('Letters on it'),
});
const moment = z.number().meta({ minimum: 0, maximum: LIMITS.seconds });
const angle = z.number().meta({ minimum: -LIMITS.angle, maximum: LIMITS.angle });
// Each names parts, so far too many are refused by their count, as a list's entries are.
const byPart = (value, most) => z.object({}).catchall(value).refine((v) => Object.keys(v).length <= 2 * LIMITS.parts, { error: ({ input }) => `must name ${most} parts at most, not ${Object.keys(input).length}` });
const says = text(LIMITS.says);
const keyframe = z.strictObject({
  t: moment.describe('s; the first is 0'),
  caption: line.optional(),
  joints: byPart(angle, LIMITS.parts).optional().describe('Degrees, by part id. One left out stays'),
  slide: byPart(triple, LIMITS.parts).optional().describe('How far each is pushed from its place. It stays too'),
  turn: triple.optional().describe("The root's turn, in degrees about x, y, z"),
  move: triple.optional().describe("The root's position"),
  names: byPart(says, LIMITS.names).optional().describe(`Up to ${LIMITS.names} parts to name, in words or "" for the id. Names, arrows, flow and hide are for this pose alone`),
  arrows: some(z.strictObject({ on: name, way: triple.describe('Also its length'), kind: z.enum(ARROWS).optional(), says: says.optional() }), 1, LIMITS.arrows).optional(),
  flow: byPart(z.number(), LIMITS.parts).optional().describe('1 or -1, for what runs in a tube, coil, ring or rod'),
  hide: some(name, 1, LIMITS.parts - 1).optional().describe('Parts not there, with what hangs from them'),
});

// A photo from Wikimedia Commons (free to reuse; the page credits the author and licence).
const photo = {
  file: text(LIMITS.file).optional().describe('The exact name of a Commons file you have seen, as find_photos gives it'),
  search: text(LIMITS.short).optional().describe('Or words to search Commons with, when the exact picture does not matter'),
  alt: text(LIMITS.alt).describe('What is really in the picture, for people who cannot see it'),
  caption: text(LIMITS.alt).optional().describe('A few words under it, naming any parts that could be mixed up'),
};
const image = z.strictObject(photo).optional().describe('A photo: "file" or "search", one of the two');
const imageAgain = z.strictObject(Object.fromEntries(Object.entries(photo).map(([k, field]) => [k, bare(field)]))).optional();

// Each kind of block, with a line on what it is for: a chat may cut teach's description short, and shows this whole.
const block = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('note'), ...base, text: text(LIMITS.note).describe('One idea, in a few short, direct sentences'), image: imageAgain.describe('A photo, as on a step'), sources }).describe('A short text: one idea in a few sentences, with a photo if one helps'),
  z.strictObject({
    type: z.literal('diagram'),
    ...more,
    view: pair.describe('[width, height] of the drawing area; shapes must fit inside'),
    shapes: some(shape, 1, LIMITS.shapes).describe('Named shapes; the server draws them, so write no SVG. Each id is unique, written as a block id. style is thin (a fine line), dashed, filled (solid ink) or shaded (hatched)'),
    labels: some(z.strictObject({ on: name.describe('A shape id'), text: text(LIMITS.short), side: z.enum(SIDES).optional().describe('Where it goes when it is not in its shape. Labels under the bars of a chart: all below') }), 0, LIMITS.shapes).optional(),
    text: line.optional().describe('A sentence or two under the drawing: what to notice in it, e.g. what the shaded part is'),
    step: z.boolean().optional().describe('false: no step of its own. It shows, with its text under it and without its title, only where a question, step, stage or card names it'),
    sources: cites.optional(),
  }).describe('A labelled drawing of named shapes, which steps, stages, cards and questions can point at'),
  z.strictObject({
    type: z.literal('steps'),
    ...more,
    diagram: diagramRef,
    code: name.optional().describe('For steps through a program, its code block, shown in place of a diagram. For a predict block, put the steps after the guess'),
    items: some(
      z.strictObject({
        text: text(LIMITS.step).describe('One action, starting with a verb'),
        image: image.describe('A photo of what the step says at that moment, from the student\'s side where that matters. A still, unless the motion is the point: a GIF loops with no way to stop it'),
        highlight,
        lines: some(lineNumber, 1, LIMITS.highlight).optional().describe('Lines of that code, to light'),
        tip: line.optional(),
        mistake: line.optional(),
        why: line.optional(),
        rig: name.optional().describe('A rig block to jump to the moment of this step'),
        t: moment.optional().describe('That moment, in seconds'),
      }),
      2,
      LIMITS.steps,
    ),
    tries: z
      .strictObject({
        count: whole(2, LIMITS.tries).describe('How many times to do the whole move, e.g. 10'),
        target: whole(1, LIMITS.tries).describe('How many of them should work: the goal, e.g. 8 for "8 times out of 10"'),
        what: text(LIMITS.step).optional().describe('What counts as a try that worked, e.g. "The handle lands back in your grip, fingers clear"'),
      })
      .optional()
      .describe('Skills: after the last step the student does the whole move count times and says how many worked, against the target. Then they pick the step that went wrong and go over it'),
    sources: cites,
  }).describe('A how-to, one action at a time, each with its photo, diagram shapes or moment of a rig'),
  z.strictObject({
    type: z.literal('cycle'),
    ...more,
    loop: z.boolean().describe('true when the last stage leads back to the first'),
    stages: some(z.strictObject({ name: text(LIMITS.short), text: line, diagram: bare(diagramRef), highlight: bare(highlight) }), 2, LIMITS.stages),
    sources: cites,
  }).describe('Stages in order, each a name and what happens in it; it can lead back to the start'),
  z.strictObject({
    type: z.literal('compare'),
    ...more,
    columns: some(text(LIMITS.title), 2, LIMITS.columns).describe("The things compared, or a table's column names"),
    rows: some(z.strictObject({ aspect: text(LIMITS.title).describe("The row's name, on its left"), cells: some(line, 2, LIMITS.columns).describe('One per column') }), 1, LIMITS.rows),
    sources: cites,
  }).describe('Things side by side, or a small table: the rows of some data, or what a query gives'),
  z.strictObject({ type: z.literal('flashcards'), ...more, cards: some(z.strictObject({ front: line, back: line, diagram: bare(diagramRef), highlight: bare(highlight) }), 1, LIMITS.cards), sources: cites }).describe('Cards to turn over, for what has to be known by heart: terms, signs, numbers'),
  z.strictObject({ type: z.literal('quiz'), ...more, questions: some(question, 1, LIMITS.questions), sources: cites }).describe('Questions the page marks: choose, predict what happens, put in order, or label a diagram'),
  z.strictObject({ type: z.literal('practice'), ...more, problems: problems(pictureAgain), sources: cites }).describe('Problems to work out, each answered by a number, a short text or a choice, with a worked solution'),
  z.strictObject({
    type: z.literal('algorithm'),
    ...more,
    algorithm: z.enum(Object.keys(ALGORITHMS)).describe('Under More controls, In order and Reversed run the same numbers sorted and largest first, with the comparisons of each side by side: point the student there for best and worst cases'),
    input: some(whole(1, 99), ...LIMITS.array).optional().describe('Whole numbers to start with; a random array if left out'),
  }).describe('A sorting algorithm the page really runs, not you: animated step by step, with practice on fresh numbers'),
  z.strictObject({
    type: z.literal('rig'),
    ...more,
    view: pair.optional().describe('Degrees round and up it is first seen from'),
    parts: some(part, 1, LIMITS.parts),
    keyframes: some(keyframe, 2, LIMITS.keyframes).describe('The page eases between them'),
  }).describe('A 3D model of stiff parts that turn, slide or join two others, played pose by pose'),
  z.strictObject({
    type: z.literal('footage'),
    ...more,
    track: z.enum(TRACKS).describe('What to track: hands (finger and wrist angles) or body (elbows, shoulders, hips, knees)'),
    references: some(name, 1, LIMITS.references).describe("Ids of the research brief's references: the pro moments to study"),
    checkpoints: some(z.strictObject({ name: text(LIMITS.short), what: line }), 1, LIMITS.checkpoints).optional().describe('What to look for when comparing'),
  }).describe("The student's own video of a move beside a pro's, with timing and joint angles compared"),
  z.strictObject({
    type: z.literal('code'),
    ...more,
    language: z.enum(LANGUAGES),
    task: z
      .enum(CODE_TASKS)
      .describe('predict: the student types what the code prints, a line for each line it prints, and the page marks it; run: they play with it; modify: they change it to do what the prompt asks; make: they write it'),
    prompt: line.describe('What to do, e.g. "What does this print?" or "Change it so it prints the squares from 1 to 5"'),
    code: text(LIMITS.code).describe(`The code shown (for make, a starting point; may be empty). Up to ${LIMITS.codeLines} lines; no input()`),
    solution: text(LIMITS.code).optional().describe(`modify and make: code that does what the prompt asks, up to ${LIMITS.codeLines} lines`),
    hint: line.optional().describe('Offered before the guess, or after a miss'),
    because: line.optional().describe('predict: why it prints this, in this order, in one to three short sentences'),
    notes: some(z.strictObject({ line: lineNumber, text: text(LIMITS.step) }), 1, LIMITS.notes)
      .optional()
      .describe('Notes on single lines of `code`, shown when the student taps the line number, e.g. {line: 2, text: "`b = a` does not copy the list: both names now point at one list"}. In a predict block they open after the guess'),
    also: some(
      z.strictObject({
        language: text(LIMITS.language).describe('e.g. JavaScript, Java or C'),
        code: text(LIMITS.code).describe(`Line for line where it can be. Up to ${LIMITS.codeLines} lines`),
        match: some(z.strictObject({ python: lineNumber, line: lineNumber }), 1, LIMITS.codeLines).optional().describe('Lines that do the same job: a Python line and the line here'),
        differs: some(z.strictObject({ line: lineNumber, text: text(LIMITS.step) }), 1, LIMITS.notes).optional().describe('Lines here that look like the Python but behave differently, e.g. {line: 3, text: "/ between two whole numbers drops the fraction here"}. In a predict block they open after the guess'),
      }),
      1,
      LIMITS.also,
    )
      .optional()
      .describe('The same program in other languages, in tabs beside the Python to compare. They are shown, not run'),
    sources: cites,
  }).describe('Python the page runs (also SQL, with sqlite3): the student predicts what it prints, runs it, changes it or writes it'),
  z.strictObject({ type: z.literal('scene'), ...more, title: text(LIMITS.title), picture: name.describe('A name from research_plan') }).describe('A ready-made 3D picture with its own question, where research_plan names one'),
]);
if (block.options.length !== BLOCK_TYPES.length) throw new Error('schema.js and check.js disagree on the block types');
// The types that take no "sources", for the reply that says where to name a part of the student's own material.
export const UNCITED = block.options.filter((o) => !('sources' in o.shape)).map((o) => o.shape.type.value);

export const lessonSchema = z.strictObject({
  topic: text(LIMITS.title).describe('What the lesson teaches, as a title'),
  level: z.enum(LEVELS).optional().describe('beginner assumes nothing'),
  pace: z.enum(PACES).optional().describe('steps (the default): one block at a time, with a review and a recap; page: all on one page'),
  goal: text(LIMITS.goal).describe('What the student will be able to do, in words a newcomer knows'),
  image: image.describe('A photo of the goal, shown first'),
  keyPoints: some(text(LIMITS.keyPoint), 2, LIMITS.keyPoints).optional().describe('What the recap shows: the rule, where it stops, any limit that keeps them safe'),
  blocks: some(block, 1, LIMITS.blocks).describe('4 to 8 blocks, shown in order. id, title, summary, ask and sources are the same on each as on a note'),
});
