// Makes odd lessons that keep every rule the tools state: many languages (some from right to left), very short and very
// long texts, texts of exactly the longest length, one block or twelve, every optional field now there and now not.
// odd(seed, { which }) -> { brief, lesson, problems }.
const W = '/tmp/claude-0/s/187930985799/scratchpad/whole/server';
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const WORDS = {
  en: 'the magnet pushes a wire and coil turns round because current flows from battery to lamp when you close switch so light shines on wall. half as much water needs less time. count each turn it makes'.split(' '),
  es: 'el imán empuja el hilo y la bobina gira porque la corriente pasa de la pila a la lámpara cuando cierras el interruptor. ¿qué ocurre si no hay luz? la señal llega tarde'.split(' '),
  de: 'der Magnet schiebt den Draht und die Spule dreht sich, weil Strom fließt. Geschwindigkeitsbegrenzung Donaudampfschifffahrtsgesellschaftskapitän Übergangszustand größer als vorher'.split(' '),
  ru: 'магнит толкает провод и катушка вращается потому что ток идёт от батареи к лампе. когда ты замыкаешь выключатель, свет горит. скорость 60 км/ч'.split(' '),
  ar: 'المغناطيس يدفع السلك فتدور اللفة لأن التيار يمر من البطارية إلى المصباح. عندما تغلق المفتاح يضيء الضوء. كم ٤٥ درجة؟'.split(' '),
  he: 'המגנט דוחף את החוט והסליל מסתובב כי הזרם עובר מהסוללה לנורה. כשסוגרים את המתג האור נדלק. כמה זה 45 מעלות?'.split(' '),
  fa: 'آهن‌ربا سیم را هل می‌دهد و پیچه می‌چرخد چون جریان از باتری به لامپ می‌رود. وقتی کلید را ببندی چراغ روشن می‌شود'.split(' '),
  hi: 'चुंबक तार को धकेलता है और कुंडली घूमती है क्योंकि धारा बैटरी से बल्ब तक जाती है। क्षेत्र में शक्ति बढ़ती है'.split(' '),
  zh: '磁铁推动导线，线圈转动。因为电流从电池流到灯泡。合上开关，灯就亮了。每小时180公里'.split(/(?<=[，。])|(?<=..)/u).filter(Boolean),
  ja: '磁石が導線を押すとコイルが回ります。電流は電池から電球へ流れます。スイッチを入れると光ります'.split(/(?<=[、。])|(?<=...)/u).filter(Boolean),
  ko: '자석이 전선을 밀면 코일이 돌아갑니다. 전류는 전지에서 전구로 흐릅니다. 스위치를 닫으면 불이 켜집니다'.split(' '),
  th: 'แม่เหล็กดันเส้นลวดแล้วขดลวดหมุน เพราะกระแสไฟฟ้าไหลจากแบตเตอรี่ไปยังหลอดไฟ เมื่อปิดสวิตช์ไฟจะติด'.split(' '),
  vi: 'nam châm đẩy sợi dây và cuộn dây quay vì dòng điện chạy từ pin đến bóng đèn khi bạn đóng công tắc'.split(' '),
  el: 'ο μαγνήτης σπρώχνει το σύρμα και το πηνίο γυρίζει γιατί το ρεύμα περνά από την μπαταρία. γιατί;'.split(' '),
  tr: 'mıknatıs teli iter ve bobin döner çünkü akım pilden lambaya gider. İki ışık yanar. IŞIK ılık'.split(' '),
  odd: ['x²', '+', '3x', '=', '10', '“quoted”', '‘it’s’', '`print(a, b)`', '`a < b && c`', '<b>bold</b>', '&amp;', '1,000', '1.000,5', '2 1/2', '50%', '−40', '°C', 'H₂O', 'CO₂', '→', '—', '–', '…', '👨‍👩‍👧', '❤️', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'e=mc²', '\\frac{1}{2}', '$5', '"', "'", '`', '[3, 1, 2]', '{a: 1}', 'NaN', 'null', '__proto__', '0', 'a/b', 'https://x.org/a?b=1&c=2', '#1', '(', ')', '*', '_', '~'],
};
export const LANGS = Object.keys(WORDS);
export async function odd(seed, { which = 'new', lang = null } = {}) {
  const { LIMITS: L, SHAPE_KINDS, SHAPE_STYLES, SIDES, TONES, AXES, PART_SHAPES, LEVELS } = await import(`${W}/${which}/src/lesson/check.js`);
  const { BRIEF_LIMITS: B } = await import(`${W}/${which}/src/research/brief.js`);
  const { ALGORITHMS } = await import(`${W}/${which}/src/engines/algorithms.js`);
  const now = which === 'new';
  const r = rng(seed);
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (l) => l[Math.floor(r() * l.length)];
  const may = (p) => r() < p;
  const main = lang ?? pick(LANGS);
  const size = pick(['tiny', 'short', 'usual', 'usual', 'long', 'most']); // how long the texts are
  let seq = 0;
  const text = (max, { unlike = '' } = {}) => {
    seq++;
    const from = WORDS[may(0.85) ? main : pick(LANGS)];
    const glue = ['zh', 'ja'].includes(main) ? '' : ' ';
    const want = { tiny: int(1, 3), short: int(4, 40), usual: int(20, 160), long: int(100, 400), most: max }[may(0.9) ? size : pick(['tiny', 'usual', 'most'])];
    const n = Math.max(1, Math.min(max, want));
    if (n <= 3 && !unlike) return pick(['A', 'b', '1', '?', 'Ω', 'م', '水', 'я', '7', '½', '!', 'x=1'.slice(0, n)]);
    let s = unlike ? `${unlike}${seq} ` : '';
    while (s.length < n) s += pick(from) + glue;
    s = [...s].reduce((t, c) => (t.length + c.length <= n ? t + c : t), '').trim(); // never half an emoji
    if (unlike && s.length < unlike.length + 1) s = `${unlike}${seq}`.slice(0, max);
    return s || 'A';
  };
  const unique = (n, max) => { const seen = new Set(); const out = []; while (out.length < n) { const t = text(max, { unlike: size === 'tiny' ? '' : '' }); const u = seen.has(t) ? `${out.length}${t}`.slice(0, max) : t; if (!seen.has(u)) { seen.add(u); out.push(u); } else { const v = `${pick('abcdefghijkl'.split(''))}${int(0, 9999)}`; if (!seen.has(v)) { seen.add(v); out.push(v); } } } return out; };
  const opt = (p, key, make) => (may(p) ? { [key]: make() } : {});
  const count = (min, max) => (may(0.1) ? min : may(0.08) ? max : int(min, Math.min(max, min + 4)));
  const names = new Set();
  const name = (start) => { for (;;) { const n = `${start}${may(0.1) ? 'X'.repeat(32 - start.length - 4) : ''}${may(0.5) ? '-' : '_'}${int(0, 999)}`.slice(0, 32); if (!names.has(n)) { names.add(n); return n; } } };
  // ---- research
  const kind = pick(['skill', 'algorithm', 'concept']);
  const own = now && may(0.3);
  const nSources = count(B.sources[0], B.sources[1]);
  const ownN = own ? Math.max(1, Math.min(nSources - 3, int(1, 4))) : 0;
  const total = own ? Math.max(nSources, ownN + 3) : nSources;
  const sourceIds = Array.from({ length: total }, (_, i) => i + 1 + (may(0.05) ? 100 * (i + 1) : 0));
  const web = sourceIds.slice(ownN);
  const sources = sourceIds.map((id, i) => i < ownN ? { id, title: text(B.short), type: pick(['notes', 'slides', 'chapter', 'worksheet', 'file']), part: text(B.part), note: text(B.text) } : { id, title: text(B.short), url: `https://${i % 2 ? 'www.' : ''}site${i}.org/${encodeURIComponent(text(20))}`, type: i === ownN ? 'video' : pick(['video', 'article', 'docs', 'paper', 'book', 'forum', 'course']), note: text(B.text) });
  const citing = () => (own && may(0.8) ? [sourceIds[0], ...(may(0.4) ? [pick(web)] : [])] : [pick(sourceIds)]);
  const cited = (min, max) => Array.from({ length: count(min, max) }, () => ({ text: text(B.text), sources: citing() }));
  const facts = Array.from({ length: count(...B.facts) }, () => ({ text: text(B.text), sources: own ? [sourceIds[0]] : [pick(sourceIds)] }));
  const refs = kind === "skill" && (!now || may(0.5)) ? Array.from({ length: int(1, 3) }, (_, i) => ({ id: name('pro'), source: web[0], start: i * 5, end: i * 5 + int(1, 9) + 0.5, what: text(B.text) })) : null;
  const brief = {
    topic: text(B.short), kind, summary: text(B.text), sources, facts, misconceptions: cited(...B.misconceptions),
    ...opt(0.4, 'steps', () => (own ? facts.slice(0, 2).map((f) => ({ ...f })) : cited(0, 5))),
    ...(refs ? { references: refs } : {}),
    ...(kind === 'skill' || may(0.2) ? { safety: cited(1, 3) } : {}),
    ...opt(0.3, 'prerequisites', () => Array.from({ length: int(0, 4) }, () => text(B.short))),
    ...(now ? opt(0.4, 'minutes', () => pick([1, 2, 3, 5, 7, 8, 10, 14, 15, 30, 60, 1000])) : {}),
    ...(own ? opt(0.6, 'corrections', () => Array.from({ length: int(0, 3) }, () => ({ text: text(B.text), sources: [sourceIds[0], pick(web)] }))) : {}),
  };
  // ---- lesson
  const photos = may(0.4);
  const image = (withCaption = true) => ({ ...(may(0.7) ? { file: pick(['Rubik’s cube.svg', 'File:As_de_guia_1.jpg', 'Ñandú (Rhea).JPG', 'Поезд.jpeg', '水.png', `${'長'.repeat(200)}.webp`, 'a.tif']) } : { search: text(L.short) }), alt: text(L.alt), ...(withCaption ? opt(0.5, 'caption', () => text(L.alt)) : {}) });
  const nDiagrams = pick([0, 0, 1, 1, 2]);
  const diagrams = Array.from({ length: nDiagrams }, () => {
    const view = [pick([1, 50, 100, 200, 0.5]), pick([1, 60, 100, 200])];
    const n = count(1, L.shapes);
    const shapes = Array.from({ length: n }, () => {
      const k = pick(SHAPE_KINDS);
      const p = () => [r() * view[0], r() * view[1]];
      const inside = () => { const a = p(), b = p(); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(Math.abs(a[0] - b[0]), 1e-6 * view[0]), Math.max(Math.abs(a[1] - b[1]), 1e-6 * view[1])]; };
      const [x, y, w, h] = inside();
      const fit = [Math.min(x, view[0] - w), Math.min(y, view[1] - h)];
      const geometry = k === 'circle' ? { at: [fit[0] + w / 2, fit[1] + h / 2], r: Math.min(w, h) / 2 * 0.99 } : k === 'ellipse' ? { at: [fit[0] + w / 2, fit[1] + h / 2], r: [w / 2 * 0.99, h / 2 * 0.99] } : k === 'rect' ? { at: fit, size: [w * 0.99, h * 0.99], ...opt(0.3, 'corner', () => pick([0, 1, 5])) } : { points: Array.from({ length: k === 'region' ? count(3, L.points) : count(2, L.points) }, p), ...(k !== 'region' ? opt(0.3, 'curve', () => may(0.5)) : {}), ...(k === 'path' ? opt(0.3, 'closed', () => may(0.5)) : {}) };
      return { id: name('s'), kind: k, ...opt(0.4, 'style', () => pick(SHAPE_STYLES)), ...geometry };
    });
    const labelled = shapes.filter(() => may(0.7));
    return { type: 'diagram', id: name('drawing'), view, shapes, ...(labelled.length || may(0.3) ? { labels: labelled.map((s) => ({ on: s.id, text: text(L.short), ...opt(0.4, 'side', () => pick(SIDES)) })) } : {}), ...(now ? opt(0.4, 'text', () => text(L.line)) : {}), ...(now ? opt(0.2, 'sources', () => [pick(sourceIds)]) : {}) };
  });
  const point = (p = 0.4) => { if (!diagrams.length || !may(p)) return {}; const d = pick(diagrams); return { diagram: d.id, ...opt(0.6, 'highlight', () => [...new Set(Array.from({ length: int(1, 4) }, () => pick(d.shapes).id))]) }; };
  const shows = (q) => {
    if (!now) return {};
    if (photos && may(0.2)) return { image: image(false) };
    const p = point(0.3);
    if (!p.diagram) return {};
    const d = diagrams.find((x) => x.id === p.diagram);
    // Every label is hidden, so none can give the answer away.
    const labels = (d.labels ?? []).map((l) => l.on);
    return labels.length > L.highlight ? {} : { ...p, ...(labels.length ? { hide: labels } : {}) };
  };
  const options = () => { const all = unique(count(2, L.options), L.line); const answer = int(0, all.length - 1); return { options: all, answer, why: all.map((_, i) => (i === answer ? null : text(L.line))) }; };
  const again = (make, p = 0.4) => { const q = make(); return { ...q, ...(may(p) ? { again: make() } : {}) }; };
  const reveal = () => { const p = point(0.3); return p.diagram ? { reveal: p } : {}; };
  const question = () => {
    const kinds = ['choice', 'predict', 'order', ...(diagrams.some((d) => d.labels?.length) ? ['label'] : [])];
    const k = pick(kinds);
    const base = () => ({ q: text(L.line), ...opt(0.7, 'because', () => text(L.line)), ...(now || k === 'choice' || k === 'predict' ? opt(0.4, 'hint', () => text(L.line)) : {}) });
    if (k === 'choice' || k === 'predict') {
      if (now) return { kind: k, ...again(() => ({ ...base(), ...options(), ...reveal(), ...shows() })) };
      return { kind: k, ...again(() => ({ ...base(), ...options() })), ...(k === 'predict' ? reveal() : {}) };
    }
    if (k === 'order') { const one = () => ({ ...base(), items: unique(count(3, L.order), L.short), ...shows() }); return { kind: k, ...(now ? again(one) : one()) }; }
    const d = pick(diagrams.filter((x) => x.labels?.length));
    const one = () => ({ ...base(), diagram: d.id, targets: [...new Set(d.labels.map((l) => l.on))].sort(() => r() - 0.5).slice(0, int(1, Math.min(L.targets, d.labels.length))) });
    return { kind: k, ...(now ? again(one) : one()) };
  };
  const problem = () => {
    const k = pick(['number', 'text', 'choice']);
    const set = () => ({ q: text(L.line), ...opt(0.5, 'hint', () => text(L.line)), solution: Array.from({ length: count(1, L.solution) }, () => text(L.line)) });
    const one = () => {
      if (k === 'choice') return { ...set(), ...options(), ...shows() };
      if (k === 'number') { const answer = pick([0, -3, 0.5, 1 / 3, 1e6, 12.75, -0.001, 1e-7, 6.02e23, int(1, 100)]); const tolerance = may(0.4) ? Math.abs(answer) * pick([0, 0.01, 0.1]) : undefined; return { ...set(), answer, ...(tolerance === undefined ? {} : { tolerance }), ...opt(0.5, 'unit', () => pick(['cm', 'km/h', 'm²', '%', '°C', '€', text(L.short)])), ...(now ? opt(0.4, 'wrong', () => [2, 3, -1].slice(0, int(1, 3)).map((f) => ({ answer: answer === 0 ? f : answer * (f + 1.5), why: text(L.line) }))) : {}), ...shows() }; }
      const accept = unique(count(1, L.accept), L.short);
      return { ...set(), accept, ...shows() };
    };
    return { kind: k, ...((now || k !== 'choice') ? again(one) : one()) };
  };
  let rig = null;
  const code = () => {
    const program = (n) => Array.from({ length: n }, (_, i) => pick([`x${i} = ${i}`, `print("${pick(WORDS[main]).replace(/["\\`]/g, '')}", ${i})`, '# ' + pick(WORDS[main]), '', `for i in range(${i}):\n    print(i)`])).join('\n').split('\n').slice(0, L.codeLines).join('\n').slice(0, L.code);
    const task = pick(['predict', 'run', 'modify', 'make']);
    const c = task === 'make' && may(0.4) ? '' : `a = ${int(1, 9)}\n${program(int(1, 20))}`;
    const lines = c.split('\n').length;
    const at = (n, max) => [...new Set(Array.from({ length: n }, () => int(1, max)))];
    return { language: 'python', task, prompt: text(L.line), code: c, ...(task === 'modify' || task === 'make' ? { solution: `${c}\nprint("done")` } : {}), ...opt(0.4, 'hint', () => text(L.line)), ...opt(0.4, 'notes', () => at(int(1, 5), lines).map((line) => ({ line, text: text(L.step) }))), ...opt(0.3, 'also', () => ['JavaScript', 'C', 'Rust'].slice(0, int(1, 3)).map((language) => { const other = `let a = 1;\n${program(int(1, 9))}`; const n = other.split('\n').length; return { language, code: other, ...opt(0.5, 'match', () => at(3, Math.min(n, lines)).map((k) => ({ python: k, line: k }))), ...opt(0.5, 'differs', () => at(2, n).map((line) => ({ line, text: text(L.step) }))) }; })) };
  };
  const make = {
    note: () => ({ text: may(0.2) ? `${text(L.note / 2 - 4)}\n\n${text(L.note / 2 - 4)}` : text(L.note), ...(photos ? opt(0.3, 'image', () => image()) : {}) }),
    steps: () => { const d = diagrams.length && may(0.4) ? pick(diagrams) : null; return { ...(d ? { diagram: d.id } : {}), items: Array.from({ length: count(2, L.steps) }, () => ({ text: text(L.step), ...(photos ? opt(0.3, 'image', () => image()) : {}), ...(d ? opt(0.5, 'highlight', () => [pick(d.shapes).id]) : {}), ...opt(0.3, 'tip', () => text(L.line)), ...opt(0.3, 'mistake', () => text(L.line)), ...opt(0.3, 'why', () => text(L.line)), ...(rig && may(0.4) ? { rig: rig.id, t: pick([0, rig.keyframes.at(-1).t / 2, rig.keyframes.at(-1).t]) } : {}) })), ...opt(0.3, 'tries', () => { const c = int(2, L.tries); return { count: c, target: int(1, c), ...opt(0.5, 'what', () => text(L.step)) }; }) }; },
    cycle: () => ({ loop: may(0.5), stages: Array.from({ length: count(2, L.stages) }, () => ({ name: text(L.short), text: text(L.line), ...point() })) }),
    compare: () => { const n = int(2, L.columns); return { columns: Array.from({ length: n }, () => text(L.title)), rows: Array.from({ length: count(1, L.rows) }, () => ({ aspect: text(L.title), cells: Array.from({ length: n }, () => text(L.line)) })) }; },
    flashcards: () => ({ cards: Array.from({ length: count(1, L.cards) }, () => ({ front: text(L.line), back: text(L.line), ...point(0.2) })) }),
    quiz: () => ({ questions: Array.from({ length: count(1, L.questions) }, question) }),
    practice: () => ({ problems: Array.from({ length: count(1, L.problems) }, problem) }),
    algorithm: () => ({ algorithm: pick(Object.keys(ALGORITHMS)), ...opt(0.5, 'input', () => Array.from({ length: int(3, 12) }, () => int(1, 99))) }),
    footage: () => ({ track: pick(['hands', 'body']), references: refs.map((x) => x.id), ...opt(0.5, 'checkpoints', () => Array.from({ length: int(1, 3) }, () => ({ name: text(L.short), what: text(L.line) }))) }),
    code,
  };
  const makeRig = () => {
    const n = int(1, 6); const ids = Array.from({ length: n }, () => name('part'));
    const parts = ids.map((id, i) => ({ id, shape: pick(PART_SHAPES), size: [r() + 0.1, r() + 0.1, r() + 0.1], ...opt(0.5, 'at', () => [r(), r(), r()]), ...opt(0.3, 'offset', () => [r(), -r(), 0]), ...opt(0.5, 'tone', () => pick(TONES)), ...(i ? { parent: ids[int(0, i - 1)], axis: pick(AXES) } : {}) }));
    let t = 0;
    return { type: 'rig', id: name('rig'), parts, keyframes: Array.from({ length: count(2, 12) }, (_, i) => { if (i) t += pick([0.25, 0.5, 1, 1 / 3]); return { t, ...opt(0.5, 'caption', () => text(L.line)), ...(n > 1 ? opt(0.6, 'joints', () => ({ [pick(ids.slice(1))]: int(-(L.angle ?? 1080), L.angle ?? 1080) })) : {}), ...opt(0.2, 'turn', () => [0, int(-360, 360), 0]), ...opt(0.2, 'move', () => [0, r(), 0]) }; }) };
  };
  const kinds = ['note', 'steps', 'cycle', 'compare', 'flashcards', 'quiz', 'quiz', 'practice', 'algorithm', 'rig', 'code', ...(refs ? ['footage'] : [])];
  const n = Math.max(1, pick([1, 1, 2, 3, 5, 8, 12]) - diagrams.length);
  if (may(0.3)) rig = makeRig();
  const blocks = [...diagrams, ...(rig ? [rig] : [])];
  while (blocks.length < Math.min(L.blocks, n + diagrams.length + (rig ? 1 : 0))) {
    const type = pick(kinds);
    if (type === 'rig') { blocks.push(makeRig()); continue; }
    blocks.push({ type, id: name(type.slice(0, 6)), ...make[type](), ...(['algorithm', 'footage'].includes(type) ? {} : { sources: [...new Set(Array.from({ length: int(1, 3) }, () => pick(sourceIds)))] }) });
  }
  blocks.sort(() => r() - 0.5);
  for (const b of blocks) { if (may(0.8)) b.title = text(L.title); if (now) { if (may(0.6)) b.summary = text(L.summary); if (may(0.3)) b.ask = Array.from({ length: int(0, 2) }, () => text(L.ask)); } }
  const lesson = { topic: text(L.title), goal: text(L.goal), ...(photos ? opt(0.5, 'image', () => image()) : {}), ...opt(0.5, 'level', () => pick(LEVELS)), ...opt(0.3, 'pace', () => pick(['steps', 'page'])), ...(now ? opt(0.5, 'keyPoints', () => Array.from({ length: int(2, L.keyPoints) }, () => text(L.keyPoint))) : {}), blocks };
  return { brief, lesson, problems: Array.from({ length: count(1, L.problems) }, () => { const strip = ({ diagram, highlight, hide, image: _i, ...q }) => (q.again ? { ...q, again: strip(q.again) } : q); return strip(problem()); }), sources: [pick(sourceIds)], about: `${main} ${size} ${kind}${own ? ' own' : ''} ${blocks.length} blocks` };
}
