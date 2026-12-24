// The look of the 3D pictures: what the website's drawing has, as plain values. Nothing else holds a colour or a line width.

/** A part's colour, the ink of the lines inside it, and how much ink its grey has on the textbook page (0 to 1). */
export const TONES = {
  white: ['#fdfdfb', '#5a6788', 0],
  cream: ['#fbf1cf', '#8a6a2c', 0.05],
  straw: ['#f0c67c', '#7d5116', 0.16],
  rose: ['#f4bcab', '#93432f', 0.12],
  red: ['#e58a72', '#7a2a1c', 0.36],
  sky: ['#dbe6fa', '#3f5fa5', 0.07],
  blue: ['#a9bff0', '#2c4a96', 0.13],
  green: ['#8fcbb6', '#1d5b49', 0.22],
  violet: ['#c6c0ec', '#57519a', 0.18],
  grey: ['#cbd3e2', '#3f4a63', 0.28],
};
/** The sheet both sides lie on. under: the edge round a name's line, so that it shows on any colour. pale: how much of it lies over the other parts while a hand points at one. */
export const LOOKS = {
  light: { paper: '#fbfcfe', rule: '#dbe5f4', ink: '#1d2433', under: '#ffffff', shade: '#1c2f5c', shadow: 0.14, dim: 1, pale: 0.45 },
  dark: { paper: '#1d1e21', rule: '#2e3036', ink: '#ecedf0', under: '#151618', shade: '#000000', shadow: 0.42, dim: 0.9, pale: 0.5 },
};
export const INK = '#1d2433'; // the edge round a thing, in both looks
export const NOW = '#ffe27a'; // what happens now: its name, the marker line round it, the grip of the line
/** Lines, in pixels: round a thing, between two parts, where a part turns a corner, the marker's, a wave in water. */
export const WIDTHS = { whole: 1.5, part: 1, edge: 0.5, mark: 2.6, wave: 7 };
/** What lies over the drawing, in pixels: the line of a name, the edge that makes it show on any colour, the edge of its dot; an arrow, its edge and its head's; the line between the page and 3D; its grip, that one's edge and the sign on it. */
export const OVER = { lead: 1.15, 'lead-under': 3.4, tip: 0.9, arrow: 2, 'arrow-under': 5.5, 'head-under': 3, line: 2, 'grip-wide': 34, 'grip-high': 28, 'grip-edge': 1.5, sign: 2 };
/** The names on it, in pixels: how large, and how far one line of a name is from the next. The font is the page's own. */
export const TYPE = { weight: 560, size: 13, row: 16, high: 1.5 };
export const LAMP = [-5.2, 14, 7]; // above, a little to the left and in front
export const CORNERS = 0.42; // how much light a deep corner loses
