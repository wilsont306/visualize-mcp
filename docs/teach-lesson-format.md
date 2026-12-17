# The lesson format for the `teach` tool

Status: built as the `teach` tool (first version). The rules are in `src/lesson/check.js`, the page in `src/page/lesson.js` and `src/page/doodle.js`. Worked example: [`examples/yoyo-sleeper.json`](examples/yoyo-sleeper.json).

## The idea

`visualize` covers mechanics because the server computes the physics. To teach any topic, the model in the chat
writes the lesson itself and passes it to `teach` as one JSON object. The server never writes content: it checks the
lesson against the rules below, refuses it with reasons if it breaks one, and draws the rest in the same hand-drawn
paper style as the physics scenes. No API key is needed, because the content is written by the model the student is
already talking to.

```
student asks ──► model writes a lesson ──► teach(lesson) ──► server checks, draws the page
                                                                   │
        ◄── model answers, may call teach again ◄── page sends answers and questions to the chat
```

## Shape

A lesson is a topic, a goal and an ordered list of blocks. Blocks refer to each other by `id`; a diagram's shapes are
named, and every label, highlight and quiz target points at a shape by its name.

```ts
type Lesson = {
  topic: string;               // "Yo-yo: the sleeper"
  level?: 'beginner' | 'intermediate' | 'advanced';
  goal: string;                // one sentence: what the student can do afterwards
  blocks: Block[];             // 1 to 12, shown in order
};

type Block = Diagram | Steps | Cycle | Compare | Flashcards | Quiz | Simulation | Note;
```

### Diagram: a labelled drawing

The model describes the picture with a few named shapes; it never writes SVG. The server draws them with the existing
pencil strokes, so every diagram looks hand-drawn whatever the topic.

```ts
type Diagram = {
  type: 'diagram'; id: string; title?: string;
  view: [width: number, height: number];   // the coordinate box, y down; at most 200 × 200
  shapes: Shape[];                         // at most 40
  labels: { on: string; text: string; side?: 'left' | 'right' | 'above' | 'below' }[];
};

type Shape = { id: string; style?: 'thin' | 'dashed' | 'filled' | 'shaded' } & (
  | { kind: 'circle'; at: [x, y]; r: number }
  | { kind: 'ellipse'; at: [x, y]; r: [rx, ry] }
  | { kind: 'rect'; at: [x, y]; size: [w, h]; corner?: number }
  | { kind: 'path'; points: [x, y][]; curve?: boolean; closed?: boolean }
  | { kind: 'arrow'; points: [x, y][]; curve?: boolean }   // motion, force, flow
  | { kind: 'region'; points: [x, y][] }                   // a shaded area, such as a wing cell
);
```

### Steps: a how-to, one move at a time

Each step can light up shapes on a diagram, so the student sees which part the step is about.

```ts
type Steps = {
  type: 'steps'; id: string; title?: string;
  diagram?: string;                       // a diagram id in this lesson
  items: {
    text: string;
    highlight?: string[];                 // shape ids on that diagram
    tip?: string; mistake?: string; why?: string;
  }[];                                    // 2 to 15
};
```

### Cycle: a timeline or a loop

```ts
type Cycle = {
  type: 'cycle'; id: string; title?: string;
  loop: boolean;                          // true: the last stage leads back to the first (a life cycle)
  stages: { name: string; text: string; diagram?: string; highlight?: string[] }[];
};
```

### Compare: things side by side

```ts
type Compare = {
  type: 'compare'; id: string; title?: string;
  columns: string[];                      // 2 to 4: "Ionic", "Covalent"
  rows: { aspect: string; cells: string[] }[];   // one cell per column
};
```

### Flashcards

```ts
type Flashcards = {
  type: 'flashcards'; id: string;
  cards: { front: string; back: string; diagram?: string; highlight?: string[] }[];   // 1 to 30
};
```

### Quiz: four kinds of question

The page marks every kind on its own, with no call to the model. A wrong answer shows the `why` for the option picked,
so each wrong option names the misconception behind it.

```ts
type Quiz = { type: 'quiz'; id: string; questions: Question[] };   // 1 to 15

type Question =
  | { kind: 'choice'; q: string; options: string[]; answer: number; why: (string | null)[] }
  | { kind: 'predict'; q: string; options: string[]; answer: number; why: (string | null)[];
      reveal?: { diagram: string; highlight?: string[] } }        // shown after the answer
  | { kind: 'order'; q: string; items: string[] }                  // written in the right order; the page shuffles
  | { kind: 'label'; q: string; diagram: string; targets: string[] };  // drag that diagram's labels onto its shapes
```

### Simulation: a physics scene inside the lesson

Uses the existing templates, so a lesson can mix a computed scene with written content.

```ts
type Simulation = { type: 'simulation'; id: string; template: string; params?: Record<string, number> };
```

### Note: a short paragraph

```ts
type Note = { type: 'note'; id: string; text: string };   // at most 600 characters
```

## What the server checks

It refuses a lesson rather than fixing it, the way `visualize` refuses an out-of-range param, and lists every problem
so the model can resend it in one go.

- Every `id` is unique in the lesson; every `diagram`, `on`, `highlight` and `targets` entry names something that exists.
- A `choice` or `predict` answer is an index into its options, `why` has one entry per option, and the right
  option's entry is `null`.
- A `label` question's targets all have a label on that diagram.
- Shapes stay inside the diagram's `view`; sizes and counts stay within the limits above.
- A `simulation` passes the same checks as `visualize` for its template and params.
- Fields the format does not have are refused, so a typo is not silently ignored.

Text is always shown as plain text, never read as HTML.

## Trust

Only a `simulation` block is computed. The page marks every other block as written by the model, and the `tutor`
prompt gains a line: for a dispute about a `simulation`, run `experiment`; for anything else, say the content is
the model's own account and suggest how to check it.

## Talking back to the chat

As the physics page already does, the page sends the student's words to the chat with `App.sendMessage`, followed by a
JSON snapshot. For a lesson the snapshot names the lesson's topic, the block and question in play, what the student
answered and whether it was right. It keeps the model up to date with `App.updateModelContext` after each answered
question, so the model can pick up from there: re-explain the step the student got wrong, or call `teach` again with
the next lesson.

## Open questions

1. **One call or several?** A full lesson can run to a few thousand tokens. Another way is a short first lesson plus
   `teach_more({ lesson, blocks })` to add blocks as the student goes.
2. **Remembering progress.** A small file per topic in the server's folder (cards seen, questions missed) would let a
   later session start with review. It is easy to add, but it means the server stores something about the student.
3. **Animation.** Steps only highlight shapes. Moving them (the yo-yo dropping, a wing flapping) would need a few
   keyframes per step, such as `move: { yoyo: { to: [50, 60] } }`.
4. **Pictures.** Some topics, such as a butterfly's wing pattern or a knot, are hard to describe with shapes. A link
   out to a photo or video may be better than a poor drawing.
