// The teach tool's input schema, for the model: the lesson's shape, each field described. It gives types and names
// only; counts, lengths, references between blocks and the right answers' bookkeeping are checked by check.js, whose
// messages name the field to fix. Server only: the page does not load zod.
import { z } from 'zod';
import { BLOCK_TYPES, LEVELS, SHAPE_STYLES, SIDES } from './check.js';

const id = z.string().describe('A name for this, unique among its kind: letters, digits, - and _, starting with a letter');
const point = z.tuple([z.number(), z.number()]).describe('[x, y] in the diagram\'s units, y down');
const title = z.string().optional().describe('A short heading');
const highlight = z.array(z.string()).optional().describe('Shape ids on the diagram to light up');
const diagramRef = z.string().optional().describe('The id of a diagram block in this lesson');

const base = { id: z.string().describe('Unique id of this block'), title };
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

const question = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('choice'), q: z.string(), options: z.array(z.string()), answer: z.number().int().describe('Index of the right option'), why }),
  z.strictObject({
    kind: z.literal('predict'),
    q: z.string().describe('A change or situation; the student predicts what happens'),
    options: z.array(z.string()),
    answer: z.number().int().describe('Index of the right option'),
    why,
    reveal: z.strictObject({ diagram: z.string(), highlight }).optional().describe('A diagram shown once they have answered'),
  }),
  z.strictObject({ kind: z.literal('order'), q: z.string(), items: z.array(z.string()).describe('Written in the right order; the page shuffles them') }),
  z.strictObject({ kind: z.literal('label'), q: z.string(), diagram: z.string(), targets: z.array(z.string()).describe('Shape ids whose labels the student must put back; each needs a label on that diagram') }),
]);

const block = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('diagram'),
    ...base,
    view: point.describe('[width, height] of the drawing area, each at most 200; shapes must fit inside'),
    shapes: z.array(shape).describe('Named shapes; the server draws them hand-drawn. Describe the picture, do not write SVG'),
    labels: z.array(z.strictObject({ on: z.string().describe('A shape id'), text: z.string(), side: z.enum(SIDES).optional() })).optional(),
  }),
  z.strictObject({
    type: z.literal('steps'),
    ...base,
    diagram: diagramRef,
    items: z.array(z.strictObject({ text: z.string(), highlight, tip: z.string().optional(), mistake: z.string().optional(), why: z.string().optional() })),
  }),
  z.strictObject({
    type: z.literal('cycle'),
    ...base,
    loop: z.boolean().describe('true when the last stage leads back to the first, as in a life cycle'),
    stages: z.array(z.strictObject({ name: z.string(), text: z.string(), diagram: diagramRef, highlight })),
  }),
  z.strictObject({
    type: z.literal('compare'),
    ...base,
    columns: z.array(z.string()).describe('The things compared, 2 to 4'),
    rows: z.array(z.strictObject({ aspect: z.string(), cells: z.array(z.string()).describe('One per column') })),
  }),
  z.strictObject({ type: z.literal('flashcards'), ...base, cards: z.array(z.strictObject({ front: z.string(), back: z.string(), diagram: diagramRef, highlight })) }),
  z.strictObject({ type: z.literal('quiz'), ...base, questions: z.array(question) }),
  z.strictObject({
    type: z.literal('simulation'),
    ...base,
    template: z.string().describe('A visualize template, such as "pendulum": the one block whose numbers are computed, not written'),
    params: z.record(z.string(), z.number()).optional().describe('Params for that template, as visualize takes them'),
  }),
  z.strictObject({ type: z.literal('note'), ...base, text: z.string() }),
]);

if (block.options.length !== BLOCK_TYPES.length) throw new Error('schema.js and check.js disagree on the block types');

export const lessonSchema = z.strictObject({
  topic: z.string().describe('What the lesson teaches, as a title'),
  level: z.enum(LEVELS).optional(),
  goal: z.string().describe('One sentence: what the student can do afterwards'),
  blocks: z.array(block).describe('1 to 12 blocks, shown in order'),
});
