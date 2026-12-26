// What the cell lesson answers, word for word or shorter (lessons/cell-words.js), and which of its sources say so.
const PMC = 'https://pmc.ncbi.nlm.nih.gov/articles/';
export const PICKS = {
  time: {
    answer: 2,
    why: [
      'A cell is tiny, so a quick trip sounds right. But the protein has to be built, folded, carried and packed, and each of these takes its time.',
      'Building one can be that quick. But then it still has to be folded, carried on, finished and packed.',
      'In 1967 two scientists marked new proteins in pancreas cells of a guinea pig and followed them. The first ones were packed and ready after about an hour.',
      'You are right that it is slow for such a small place. But scientists who followed marked proteins saw the first ones packed long before a day was over.',
    ],
    source: ['Jamieson and Palade 1967', `${PMC}PMC2107311/`],
  },
  last: {
    answer: 1,
    why: [
      'The pile is there, so this is tempting. But the collagen was built: it fills the ER. That step works.',
      'The pile is in the ER, so suspect the step after it: leaving the ER in small vesicles. And it fits: these children have a fault in a gene which helps to make those vesicles.',
      'The Golgi can only pack what reaches it. Look at where the pile is.',
      'Then full vesicles would crowd at the membrane. Here the pile is much earlier on the way.',
    ],
    source: ['Boyadjiev and others 2011', `${PMC}PMC4143380/`],
  },
};
export const FIRST = { kept: 'It stays there. The same question comes again at minute 7.', open: 'Leave it open. The same question comes again at minute 7.' };

// The way out: how far the batch is at each stop
export const STOPS = [
  { at: '3 min', name: 'rough ER', says: 'The rough ER is building them.' },
  { at: '10 min', name: 'small vesicles', says: 'Small vesicles carry them to the Golgi.' },
  { at: '40 min', name: 'Golgi', says: 'The Golgi packs them into big vesicles.' },
  { at: '1 hour', name: 'full vesicles', says: 'Packed, they wait near the membrane for a signal.' },
  { at: 'a meal', name: 'membrane', says: 'A meal is the signal: the vesicles open, and the proteins go out.' },
];

// Three broken cells. A step stands between two stops: 0 leaves the ER, 1 joins the Golgi, 2 leaves the Golgi, 3 joins the membrane.
export const STEPS = ['Leaving the rough ER', 'Joining the Golgi', 'Leaving the Golgi', 'Joining the membrane'];
export const CELLS = [
  { state: 'full', broken: 3, done: true, right: 'The pile is in the full vesicles. The step after it is the broken one.' },
  {
    state: 'golgi', broken: 2, right: 'The pile is in the Golgi, and the next stop is almost empty.',
    why: ['Then the pile would be in the ER, and hardly anything new would reach the Golgi.', 'Then the pile would be in front of the Golgi. These proteins are inside it already.', null, 'Then full vesicles would crowd at the membrane. Here there are hardly any.'],
  },
  {
    state: 'small', broken: 1, right: 'The pile is in the small vesicles: they can’t hand their proteins over.',
    why: ['The way out of the ER is open here, so the proteins leave it.', null, 'The Golgi can only pack what reaches it. Look at where the pile is.', 'Then full vesicles would crowd at the membrane. Here there is hardly one.'],
  },
];
