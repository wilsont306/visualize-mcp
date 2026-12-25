// The second of two quick presses in one place: what it meets there has only just come up under it, so nobody has seen it
// yet. The main button and the 3D picture both go by this.
const TWICE = 300; // two presses within so many milliseconds, and no further apart than this many pixels, are one: a double tap
const BESIDE = 24;

/** Whether a press counts, one after another: a function of its click event. The second of two doesn't, and the third is a new one. */
export function counter() {
  let last = null; // the last press, while the next can be its second
  return (e) => {
    const twice = Boolean(last) && (e.detail > 1 || (e.timeStamp - last.timeStamp < TWICE && Math.hypot(e.clientX - last.clientX, e.clientY - last.clientY) < BESIDE));
    last = twice ? null : e;
    return !twice;
  };
}
