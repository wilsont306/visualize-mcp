// Number text for the tool result and the page, to 4 significant figures. A value under 1e-9, or under a
// millionth of its scale (the size the quantity reaches, when the caller knows it), is rounding noise and prints
// as 0: noise grows with the numbers, so 7.45e-9 J/kg beside 2.85e+7 J/kg is noise, not energy.
const NOISE = 1e-6;

// v to `digits` significant figures as a number. A tie such as 14.715 is stored as 14.71499…: a part in 10¹² more
// rounds it up, as it is written on paper.
export const round = (v, digits) => Number((v * (1 + 1e-12)).toPrecision(digits));

export function formatNumber(v, scale = 0) {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) < Math.max(1e-9, NOISE * Math.abs(scale))) return '0';
  const size = Math.abs(v);
  if (size >= 1e5 || size < 1e-3) return (v * (1 + 1e-12)).toExponential(2);
  return String(round(v, 4));
}

const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

// The page's number text as print sets it: a minus sign (−) for a hyphen before a number, and a power of ten
// (2.85 × 10⁷) for e-notation (2.85e+7). The tool result keeps the plain form, which a model reads as easily.
export function typeset(text) {
  return String(text)
    .replace(/(?<![\w.])(\d+(?:\.\d+)?)e([+-]?\d+)(?![\w.])/g, (_, m, p) => `${m} × 10${[...String(Number(p))].map((c) => SUPERSCRIPT[c]).join('')}`)
    .replace(/(?<![\w.)\]])-(?=\.?\d)/g, '−');
}
