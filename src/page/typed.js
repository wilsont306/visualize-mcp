// An answer that is typed: its box, then a number's unit, in one row (CSS: .typed). Once checked it has what a picked
// option has, its mark, at the box's end, and the rule at the row's side in the result's colour, until the student
// changes the answer or has another try. disc(kind) draws the mark (lesson.js). Returns the row; mark(r), r as the answer
// was graded (decide: whether it is right is the student's to say); and reset(), for another try: the mark goes, and what was typed is selected, to type over.
export function typedRow(field, disc, unit = '') {
  const part = (tag, className, ...children) => {
    const node = Object.assign(document.createElement(tag), { className });
    node.append(...children);
    return node;
  };
  const sign = part('span', 'verdict');
  const row = part('div', 'answer-row typed', part('span', 'answer-box', field, sign), ...(unit ? [part('span', 'unit', unit)] : []));
  const unmark = () => {
    row.classList.remove('right', 'wrong', 'unsure');
    sign.replaceChildren();
  };
  field.addEventListener('input', unmark);
  return {
    row,
    mark({ right, decide = false }) {
      const kind = right ? 'right' : decide ? 'unsure' : 'wrong';
      unmark();
      row.classList.add(kind);
      sign.replaceChildren(disc(kind), part('span', 'sr-only', { right: 'correct', unsure: 'you decide', wrong: 'not quite' }[kind]));
    },
    reset() {
      unmark();
      field.select();
    },
  };
}
