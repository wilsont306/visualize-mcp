// The research step. Before any lesson is built, the model in the chat researches the topic with its own web search
// and hands the server a brief: where it looked, what it found (each finding citing its sources), the misconceptions
// people have, the exercises the sources use (so practice can be different), and, for a physical skill, how to practise
// safely and, when a video turned up, the moments in it to study. The server keeps the brief and builds lessons only
// from a saved one. Nothing here searches; it checks that the research is there and holds together.

export const KINDS = ['skill', 'algorithm', 'concept'];
export const SOURCE_TYPES = ['video', 'article', 'docs', 'paper', 'book', 'forum', 'course'];

// The save_research schema states these too, for the model to read before it writes (lesson/schema.js).
export const BRIEF_LIMITS = {
  sources: [3, 20],
  domains: 2, // different websites at least
  facts: [3, 40],
  misconceptions: [1, 15],
  examples: [0, 30],
  references: [0, 10], // professional footage moments, skills only, when a video turned up
  safety: [1, 10], // a skill needs one; other kinds may have some
  steps: [0, 30],
  prerequisites: [0, 10],
  text: 500,
  short: 160,
  name: 32, // a reference's id
};
const L = BRIEF_LIMITS;

// What to look for: what every lesson needs, what each kind of topic needs, and (extra) what to keep only if it turns
// up on the way. research_plan returns it, with when to stop, and the save_research description repeats it short.
const EXTRA = "Only if it turns up on the way: the sources' own exercises, what to know or have first, a fact that surprises";
export const PLAN = {
  common: [
    `Search the web for ${L.sources[0]} or more sources from ${L.domains} or more websites, expert ones first (official docs, textbooks, well-known teachers). Note each exact URL and what it gave you; a page read only as a search extract counts, if its note says so.`,
    `Keep the facts the lesson needs (${L.facts[0]} or more), each citing its sources. Where sources disagree, or a simple rule stops being true (real coasts, a different machine), keep that as a fact too.`,
    'Collect the mistakes and wrong ideas learners have.',
    'For each idea, note an everyday thing it is like, and where the likeness stops.',
    'Once you know the goal and the steps, call find_photos, in place of web searches for pictures, for a photo of the goal (what the result looks like done right) and of a step a photo shows better than words. It shows you the photos, each with the exact name the lesson uses. An abstract topic needs none.',
  ],
  skill: [
    'Get the steps as experts teach them, in order: the grip or stance, the motion, the timing, the names of the parts.',
    'Find out how a beginner can tell it came out right, what each common mistake looks like, how to undo it or start again, and what they need to hand.',
    'Find the safety advice: gear, a practice version, a safe place, and how beginners get hurt.',
  ],
  algorithm: [
    'Find a standard description (a textbook, a university course or a well-known reference) and its pseudocode.',
    'Note the time and space complexity in the best, average and worst case, and whether it is stable and in place, each with a source.',
    'Find where it is used in practice and what it is usually compared with.',
  ],
  concept: [
    'Find a clear definition from an authoritative source, and how it is usually explained to beginners (analogies, diagrams).',
    'Find how the parts relate: causes and effects, stages, or a structure that a labelled diagram could show.',
    'When the topic is code (a language, SQL, a library), get small programs that run as they are, what each prints, and the errors beginners meet.',
  ],
  extra: {
    skill: `${EXTRA}, a professional or expert video. Its start and end times come from its page or the player's chapters: don't guess them.`,
    algorithm: `${EXTRA}.`,
    concept: `${EXTRA}.`,
  },
};

const isTable = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

// Returns the problems with a brief, each naming where it is. Empty: the research can be saved.
export function checkBrief(brief) {
  const problems = [];
  const bad = (where, what) => problems.push(`${where}: ${what}`);
  const text = (where, v, max = L.text, optional = false) => {
    if (v === undefined && optional) return true;
    if (typeof v !== 'string' || !v.trim()) return bad(where, 'must be some text'), false;
    if (v.length > max) return bad(where, `must be at most ${max} characters, not ${v.length}`), false;
    return true;
  };
  const list = (where, v, [min, max], optional = false) => {
    if (v === undefined && optional && min === 0) return false;
    if (!Array.isArray(v)) return bad(where, `must be a list of ${min} to ${max}`), false;
    if (v.length < min || v.length > max) return bad(where, `must have ${min} to ${max} entries, not ${v.length}`), false;
    return true;
  };
  const fields = (where, v, keys) => {
    if (!isTable(v)) return bad(where, 'must be an object'), false;
    const extra = Object.keys(v).filter((k) => !keys.includes(k));
    if (extra.length) bad(where, `has fields it does not take: ${extra.join(', ')} (it takes ${keys.join(', ')})`);
    return true;
  };

  if (!fields('brief', brief, ['topic', 'kind', 'summary', 'sources', 'facts', 'misconceptions', 'examples', 'steps', 'references', 'safety', 'prerequisites', 'minutes'])) return problems;
  text('topic', brief.topic, L.short);
  if (!KINDS.includes(brief.kind)) bad('kind', `must be one of ${KINDS.join(', ')}`);
  text('summary', brief.summary);
  if (brief.minutes !== undefined && !(Number.isInteger(brief.minutes) && brief.minutes >= 1)) bad('minutes', 'must be a whole number from 1');

  const ids = new Set();
  if (list('sources', brief.sources, L.sources)) {
    const domains = new Set();
    brief.sources.forEach((s, i) => {
      const at = `sources[${i}]`;
      if (!fields(at, s, ['id', 'title', 'url', 'type', 'note'])) return;
      if (!Number.isInteger(s.id) || s.id < 1) bad(`${at}.id`, 'must be a whole number from 1');
      else if (ids.has(s.id)) bad(`${at}.id`, `${s.id} is used by another source`);
      else ids.add(s.id);
      text(`${at}.title`, s.title, L.short);
      text(`${at}.note`, s.note);
      if (!SOURCE_TYPES.includes(s.type)) bad(`${at}.type`, `must be one of ${SOURCE_TYPES.join(', ')}`);
      const d = typeof s.url === 'string' && /^https?:\/\//.test(s.url) ? domainOf(s.url) : null;
      if (!d) bad(`${at}.url`, 'must be the full http(s) address of the page');
      else domains.add(d);
    });
    if (domains.size > 0 && domains.size < L.domains) bad('sources', `come from ${domains.size} website; use at least ${L.domains} different ones`);
  }

  const cites = (where, v) => {
    if (!Array.isArray(v) || v.length === 0) return bad(where, 'must list the ids of the sources this came from');
    v.forEach((id, k) => {
      if (!ids.has(id)) bad(`${where}[${k}]`, `${JSON.stringify(id)} is not a source id`);
    });
  };
  const cited = (name, range, keys = ['text', 'sources']) => {
    if (!list(name, brief[name], range, true)) return;
    brief[name].forEach((f, i) => {
      if (!fields(`${name}[${i}]`, f, keys)) return;
      text(`${name}[${i}].text`, f.text);
      cites(`${name}[${i}].sources`, f.sources);
    });
  };
  cited('facts', L.facts);
  cited('misconceptions', L.misconceptions);
  cited('steps', L.steps);
  if (brief.examples !== undefined && list('examples', brief.examples, L.examples)) {
    brief.examples.forEach((e, i) => {
      if (!fields(`examples[${i}]`, e, ['text', 'source'])) return;
      text(`examples[${i}].text`, e.text);
      if (!ids.has(e.source)) bad(`examples[${i}].source`, `${JSON.stringify(e.source)} is not a source id`);
    });
  }
  if (brief.prerequisites !== undefined && list('prerequisites', brief.prerequisites, L.prerequisites)) brief.prerequisites.forEach((p, i) => text(`prerequisites[${i}]`, p, L.short));

  const isSkill = brief.kind === 'skill';
  if (brief.references !== undefined) {
    if (!isSkill) bad('references', 'are for skills: professional footage to compare with');
    else if (list('references', brief.references, L.references)) {
      brief.references.forEach((r, i) => {
        const at = `references[${i}]`;
        if (!fields(at, r, ['id', 'source', 'start', 'end', 'what'])) return;
        if (typeof r.id !== 'string' || !/^[A-Za-z][\w-]{0,31}$/.test(r.id)) bad(`${at}.id`, 'must be a short name');
        const s = brief.sources?.find?.((x) => x?.id === r.source);
        if (!s) bad(`${at}.source`, `${JSON.stringify(r.source)} is not a source id`);
        else if (s.type !== 'video') bad(`${at}.source`, `source ${r.source} is not a video`);
        if (!(Number.isFinite(r.start) && r.start >= 0)) bad(`${at}.start`, 'must be the time it starts, in seconds');
        if (!(Number.isFinite(r.end) && r.end > r.start)) bad(`${at}.end`, 'must be after start, in seconds');
        text(`${at}.what`, r.what);
      });
      const refIds = brief.references.map((r) => r?.id);
      if (new Set(refIds).size !== refIds.length) bad('references', 'ids must all be different');
    }
  }
  if (brief.safety !== undefined || isSkill) {
    if (list('safety', brief.safety, isSkill ? L.safety : [0, L.safety[1]])) cited('safety', [0, L.safety[1]]);
  }
  return problems;
}

// ---- Practice must not copy the sources ---------------------------------------------------------------------------

const words = (t) => t.toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim().split(' ').filter(Boolean);
const grams = (t, n = 3) => {
  const w = words(t);
  const out = new Set();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' '));
  return out;
};
const numbers = (t) => (t.match(/\d+(?:\.\d+)?/g) ?? []).sort().join(',');

// How much of a problem's wording comes from an example (0 to 1): the share of its word triples (asked) that the example has.
function share(asked, example) {
  if (asked.size === 0) return 0;
  let shared = 0;
  for (const g of asked) if (example.has(g)) shared++;
  return shared / asked.size;
}

// Finds the example a problem copies, if any: more than half its wording, or more than a quarter with the same numbers. The
// examples are read once, for however many problems are held against them.
export function copyFinder(examples = []) {
  const read = examples.map((e) => ({ example: e, grams: grams(e.text), numbers: numbers(e.text) }));
  return (problem) => {
    const asked = grams(problem);
    const given = numbers(problem);
    for (const e of read) {
      const shared = share(asked, e.grams);
      const sameNumbers = given !== '' && given === e.numbers;
      if (shared > 0.5 || (sameNumbers && shared > 0.25)) return e.example;
    }
    return null;
  };
}
