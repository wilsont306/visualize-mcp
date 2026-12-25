// Prototype of the check on hard teaching texts.
import { readFileSync } from 'node:fs';
export const LIST = new Set(readFileSync(new URL('./words.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean));
const has = (w) => LIST.has(w);
// Whether a small child or a grandparent knows the word: in the list, or made from one in it.
export function everyday(word, depth = 0) {
  const w = word.toLowerCase().replace(/[’']/g, "'").replace(/'(s|re|ll|ve|d|m|t)?$/, '').replace(/n$/, (m) => m);
  if (w.length < 3 || has(w)) return true;
  const tries = [];
  const cut = (re, ...ends) => { if (re.test(w)) for (const e of ends) tries.push(w.replace(re, e)); };
  cut(/ies$/, 'y', 'ie'); cut(/es$/, 'e', ''); cut(/s$/, ''); cut(/ves$/, 'f', 'fe');
  cut(/ied$/, 'y'); cut(/ed$/, 'e', ''); cut(/(.)\1ed$/, '$1');
  cut(/ing$/, 'e', ''); cut(/(.)\1ing$/, '$1'); cut(/ings$/, 'e', '');
  cut(/iers?$/, 'y'); cut(/ers?$/, 'e', ''); cut(/(.)\1ers?$/, '$1'); cut(/iest$/, 'y'); cut(/est$/, 'e', ''); cut(/(.)\1est$/, '$1');
  cut(/ily$/, 'y'); cut(/ly$/, '', 'le'); cut(/y$/, '', 'e'); cut(/ful(ly)?$/, ''); cut(/less(ly)?$/, ''); cut(/ness$/, ''); cut(/iness$/, 'y'); cut(/able$/, 'e', '');
  cut(/en(ed|s|ing)?$/, 'e', ''); cut(/wards?$/, ''); cut(/^un/, ''); cut(/^re/, ''); cut(/^mis/, ''); cut(/^over/, ''); cut(/^out/, ''); cut(/^under/, '');
  if (tries.some((t) => t.length >= 2 && has(t))) return true;
  if (depth < 1 && tries.some((t) => t.length >= 4 && everyday(t, depth + 1))) return true;
  // Two everyday words written as one: halfway, backside, seafront.
  for (let i = 3; i <= w.length - 3; i++) if (has(w.slice(0, i)) && (has(w.slice(i)) || (depth < 1 && w.length - i >= 4 && everyday(w.slice(i), 1)))) return true;
  return false;
}
