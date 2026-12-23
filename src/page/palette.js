// The figures' colours in a light look, in OKLCH: the grey of a pencil line, and the few that each stand for one idea in
// a diagram or in the run. They mean the same thing in every figure, and are never text of the page's own, nor a
// result. page.js writes them into the page as custom properties; the dark look has its own (lesson.html, the tokens).
// The rest of the page takes its colours from Claude (docs/design/system.md, section 2).

// [lightness 0..1, chroma, hue in degrees]
const PALETTE = {
  graphite: [0.54, 0.012, 75], // pencil lines
  kinetic: [0.64, 0.175, 42],
  kineticText: [0.52, 0.16, 38], // a lit label, 4.5:1 on a card
  potential: [0.56, 0.13, 248],
  velocity: [0.62, 0.12, 168],
  force: [0.55, 0.16, 345],
};

const percent = (v) => `${Math.round(v * 1000) / 10}%`;

// Every colour as a custom property: --graphite, --kinetic-text and so on.
export function cssTokens() {
  return Object.entries(PALETTE)
    .map(([name, [l, c, h]]) => `--${name.replace(/[A-Z]/g, (up) => `-${up.toLowerCase()}`)}: oklch(${percent(l)} ${c} ${h});`)
    .join('\n  ');
}
