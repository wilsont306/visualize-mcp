// An answer that is typed: its box, with the unit after it, in one row (CSS: .typed). Once checked it has what a picked
// option has, its mark, at the box's end, and the rule at the row's side in the result's colour, until the student
// changes the answer. disc(kind) draws the mark (lesson.js). Returns the row, and mark(r), r as the answer was graded.
export function typedRow(field, disc, unit = '') {
  const part = (tag, className, ...children) => {
    const node = Object.assign(document.createElement(tag), { className });
    node.append(...children);
    return node;
  };
  const sign = part('span', 'verdict');
  const row = part('div', 'answer-row typed', part('span', 'answer-box', field, sign), ...(unit ? [part('span', 'unit', unit)] : []));
  field.addEventListener('input', () => {
    row.classList.remove('right', 'wrong');
    sign.replaceChildren();
  });
  return {
    row,
    mark({ right }) {
      const kind = right ? 'right' : 'wrong';
      row.classList.remove('right', 'wrong');
      row.classList.add(kind);
      sign.replaceChildren(disc(kind), part('span', 'sr-only', right ? 'correct' : 'not quite'));
    },
  };
}
