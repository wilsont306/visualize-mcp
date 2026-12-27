// A box whose text goes to the chat as the student's own words takes at most max characters (HOLDS in asks.js), so the
// message keeps to what Claude takes and nothing the student wrote is cut on its way. The box itself stops at max, and
// a paste longer than that stops there too, so a note says when the box is full. Returns the note, to go under the box.
export function holds(box, max) {
  box.maxLength = max;
  const note = Object.assign(document.createElement('p'), { className: 'small-note', hidden: true });
  note.setAttribute('role', 'status');
  box.addEventListener('input', () => {
    const full = box.value.length >= max;
    if (full === !note.hidden) return;
    note.hidden = !full;
    note.textContent = full ? `This box holds up to ${max.toLocaleString('en')} characters.` : '';
  });
  return note;
}
