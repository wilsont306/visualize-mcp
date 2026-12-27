// A picture's text names a part by its id, {plug}. On its card each has a ringed letter and its name (page/lesson.js). Where
// the text stands alone, in a list, in the chat or in what a tool says, it reads as a sentence does: "the tricuspid valve and
// the mitral valve", not "Tricuspid valve and Mitral valve", as the names stand on the drawing.
const HAS_ITS = /(?:^|\s)(?:the|an?|its|each|every)\s+(?:\p{L}+\s+)?$/iu; // "the third {pin}" needs no "the"
const OPENS = /(?:^|[.!?…]["”’')]*\s+)["“‘'(]*$/;

const NUMBERED = /\d$/; // "the current in side 1"

/** A text with the name of each part in it. names: what each id stands for, a Map. */
export const asSentence = (text, names) =>
  text.replace(/\{([^}]*)\}/g, (_, id, at) => {
    const before = text.slice(0, at);
    if (NUMBERED.test(names.get(id)) && OPENS.test(before)) return names.get(id);
    const name = names.get(id).replace(/^\p{Lu}(?=\p{Ll})/u, (letter) => letter.toLowerCase());
    if (HAS_ITS.test(before) || NUMBERED.test(name)) return name;
    return `${OPENS.test(before) ? 'The' : 'the'} ${name}`;
  });
