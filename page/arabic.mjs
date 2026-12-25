// A lesson with its words turned into Arabic ones, about as long, its code, numbers, marks and ids kept.
const WORDS = { 1: ['و', 'ب'], 2: ['في', 'من', 'هو', 'ما'], 3: ['على', 'كان', 'هذا', 'ماء', 'يدك'], 4: ['الذي', 'ينزل', 'فوقه', 'بارد'], 5: ['الماء', 'الهواء', 'يتحرك', 'المقبض'], 6: ['السكين', 'الحرارة', 'يدورون', 'القطعة'], 7: ['المغناطيس', 'التيار', 'الأنبوب', 'الصفيحة'], 8: ['البروتين', 'المفاتيح', 'الأسطوانة'], 9: ['الاستدارة', 'الميكانيكي', 'المستطيلات'], 10: ['الاحتراقات', 'المستقيمات', 'البلاستيدات'] };
const hash = (w) => [...w].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
export const arabic = (t) => t.replace(/`[^`]*`|\{\w+\}|[A-Za-zÀ-ÿ’']+/g, (w) => (/^[`{]/.test(w) ? w : ((l) => l[hash(w.toLowerCase()) % l.length])(WORDS[Math.min(10, w.length)])));
const TEXT = new Set(['topic', 'goal', 'keyPoints', 'title', 'summary', 'ask', 'text', 'q', 'options', 'why', 'because', 'hint', 'columns', 'aspect', 'cells', 'caption', 'tip', 'mistake', 'what', 'name', 'items', 'prompt', 'front', 'back', 'alt', 'about', 'small', 'do', 'then', 'say', 'simplified', 'unit', 'count', 'counts']);
export const arabicLesson = (v, key = '') => {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? (TEXT.has(key) || (key === 'solution') ? arabic(x) : x) : arabicLesson(x, key)));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? (TEXT.has(k) ? arabic(x) : x) : arabicLesson(x, k)]));
  return v;
};
