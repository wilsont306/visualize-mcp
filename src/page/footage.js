// The footage block: the student's attempt beside a professional's. It starts with what to look for and the pro moments
// the research names (links that open at the right second). Then the student films or loads their own try, which the
// card's main button does first, and watches it back. The step can be left without a clip, and with one the main button
// is Continue. Comparing with a pro waits, folded, until they want it: it needs a clip of the pro too. Compare tracks the
// hands or body in both, lines the two attempts up move for move, and reports timing and joint-angle differences, each
// with a button that shows both videos at that moment. Playing them together keeps the student's video in step with
// the pro's through the alignment, at full, half or quarter speed. A player is made only when its clip is there.
import { compareAttempts, frameFeatures } from '../engines/motion.js';
import { loadTracker, trackVideo, BONES } from './tracker.js';
import { quoted } from './asks.js';
import { TONES } from './palette.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const LONGEST = 3; // minutes a filming lasts, unless it is stopped before
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Calls back with a clip's length once the video knows it. A clip recorded in the browser (MediaRecorder's webm) has no
// length in its header: asked for a time past its end, the browser reads to the end and finds it.
function whenTimed(video, done) {
  video.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(video.duration)) return done(video.duration);
    const found = () => {
      if (!Number.isFinite(video.duration)) return;
      video.removeEventListener('durationchange', found);
      video.currentTime = 0;
      done(video.duration);
    };
    video.addEventListener('durationchange', found);
    video.currentTime = 1e9;
  }, { once: true });
}

// Whether this page may film: false where the frame's permissions policy refuses the camera, or the browser can't
// record; otherwise filming is tried, and a refusal explained.
function canFilm() {
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  if (policy?.allowsFeature && !policy.allowsFeature('camera')) return false;
  return Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
}

// A YouTube link that starts at the given second; other links as they are.
export function atTime(url, seconds) {
  try {
    const u = new URL(url);
    if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(u.hostname)) u.searchParams.set('t', `${Math.floor(seconds)}s`);
    return u.href;
  } catch {
    return url;
  }
}

// c: the cell; table: puts a table in a box that scrolls where the card is narrower; reveal: brings a part of the card
// into view with its foot; keepBox: called on a part of the card before what is in it goes.
export function footageBlock(b, { c, brief, say, tell, rich, own, post, openLink, btn, player, choice, table, reveal, keepBox, mayAsk, leaves = '', handheld = false }) {
  const refs = b.references.map((id) => brief.references.find((r) => r.id === id)).filter(Boolean);
  const sourceOf = (r) => brief.sources.find((s) => s.id === r.source);
  let result = null;
  let comparing = null; // the comparison under way, which a new clip ends

  // One side: a slot that gets a player when the clip comes (a video, a canvas over it for the tracked skeleton, and,
  // once its length is known, the part of the clip to use) and loses it when the clip can't be played, and a hidden file
  // picker that its button opens.
  function side(who, extra = null) {
    const s = { note: null, video: null, overlay: null, from: null, to: null, use: null, status: null, frames: null, url: null };
    s.slot = el('div', { className: 'clip-slot' });
    s.file = el('input', { type: 'file', accept: 'video/*', hidden: true });
    s.file.addEventListener('change', () => s.file.files[0] && s.load(s.file.files[0], s.file.files[0].name));
    function make() {
      s.video = el('video', { playsInline: true, muted: true, preload: 'auto', controls: true });
      s.overlay = el('canvas', { className: 'skeleton', ariaHidden: 'true' });
      s.from = el('input', { type: 'number', min: 0, step: 0.1, value: 0, className: 'secs' });
      s.to = el('input', { type: 'number', min: 0, step: 0.1, value: '', className: 'secs', placeholder: 'end' });
      s.use = el('div', { className: 'range-row', hidden: true }, el('label', {}, 'From ', s.from, ' s'), el('label', {}, 'to ', s.to, ' s'), extra);
      s.status = el('p', { className: 'count' });
      for (const e of ['timeupdate', 'seeked']) s.video.addEventListener(e, () => drawSkeleton(s, s.video.currentTime));
      s.video.addEventListener('error', () => {
        if (!s.video.getAttribute('src')) return;
        s.video.pause();
        s.video.removeAttribute('src');
        s.clip = null;
        s.status.textContent = 'This clip can’t be played here. Try another file.';
        s.slot.replaceChildren(s.status);
        forget();
        foot();
        updateCompare();
        say(s.status.textContent);
      });
    }
    s.player = () => {
      s.note?.replaceChildren(); // the line that said why there is none yet
      if (!s.video) make();
      s.slot.replaceChildren(el('figure', { className: 'clip' }, el('figcaption', { className: 'eyebrow' }, who), el('div', { className: 'clip-stage' }, s.video, s.overlay), s.status, s.use));
    };
    s.load = (blob, name) => {
      s.player();
      if (s.url) URL.revokeObjectURL(s.url);
      s.url = URL.createObjectURL(blob);
      const clip = (s.clip = {}); // the clip now loading: a slower one loaded before it doesn't overwrite it
      s.video.srcObject = null;
      s.video.src = s.url;
      s.frames = null;
      s.to.value = '';
      s.use.hidden = true;
      s.status.textContent = `${name} is loading…`;
      forget();
      foot();
      whenTimed(s.video, (length) => {
        if (s.clip !== clip) return;
        s.to.value = length.toFixed(1);
        s.use.hidden = false;
        s.status.textContent = `${name} is ${length.toFixed(1)} s long.`;
        updateCompare();
        if (s.slot.getClientRects().length) reveal(s.slot); // not where the student has gone on
      });
      updateCompare();
    };
    s.range = () => [Math.max(0, Number(s.from.value) || 0), Math.min(s.video.duration || 0, Number(s.to.value) || s.video.duration || 0)];
    return s;
  }
  const mirror = el('input', { type: 'checkbox' });
  const you = side('You', el('label', { className: 'tick' }, mirror, 'Mirrored (filmed with the selfie camera)'));
  const pro = side('Pro');
  const ready = (s) => Boolean(s.video?.src) && Number.isFinite(s.video.duration);

  // Your try: filmed with the camera, where the page may use it, or loaded from the device. Where the page may not film,
  // on a phone or tablet Load my clip can film it, since the device offers its camera there; on a computer, the student
  // films on their phone.
  const ELSEWHERE = handheld ? 'Load my clip can film your try. Press it and pick the camera.' : 'Film your try on your phone, then press Load my clip.';
  const mayFilm = canFilm();
  let camera = mayFilm ? '' : `${mayAsk ? 'This chat can’t use your camera.' : 'The camera can’t be used here.'} ${ELSEWHERE}`; // why it can't be used
  you.note = el('p', { className: 'small-note try-note' }, camera);
  let recorder = null;
  const load = () => {
    wanted = false;
    you.file.click();
  };
  const stopFilming = () => recorder?.state === 'recording' && recorder.stop();
  // The main button is what to do next: film the try, or load it where the camera can't be used, then stop filming, then
  // go on. What is not on it at the time stands in a row over the clip.
  const filmBtn = btn('Film my try', 'compact');
  const loadBtn = btn('Load my clip', 'compact');
  filmBtn.addEventListener('click', film);
  loadBtn.addEventListener('click', load);
  const others = el('div', { className: 'actions' }, filmBtn, loadBtn);
  function foot() {
    const held = others.contains(document.activeElement);
    c.primary(...(recorder ? ['Stop filming', stopFilming] : you.clip ? ['Continue'] : camera ? ['Load my clip', load] : ['Film my try', film]));
    filmBtn.hidden = Boolean(recorder || !mayFilm || (!you.clip && !camera));
    loadBtn.hidden = Boolean(recorder || (!you.clip && camera));
    others.hidden = filmBtn.hidden && loadBtn.hidden;
    if (held) c.refocus(); // the one pressed may be gone from the row
  }
  let asking = false; // the browser is asking the student for the camera
  let wanted = false; // the student still wants to film: not once they have left the step while it asks
  async function film() {
    wanted = true;
    if (asking || recorder) return;
    asking = true;
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (!wanted || !you.slot.isConnected || document.hidden) return stream.getTracks().forEach((t) => t.stop());
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const enough = setTimeout(() => {
        stopFilming();
        say(`Filming stopped after ${LONGEST} minutes.`);
      }, LONGEST * 60000);
      recorder.onstop = () => {
        clearTimeout(enough);
        stream.getTracks().forEach((t) => t.stop());
        you.video.srcObject = null;
        recorder = null;
        you.load(new Blob(chunks, { type: chunks[0]?.type || 'video/webm' }), 'Your recording');
        mirror.checked = true;
      };
      recorder.start();
      camera = '';
      you.player();
      you.clip = null;
      you.video.removeAttribute('src');
      you.video.srcObject = stream;
      you.video.play().catch(() => {}); // the preview only: the recording runs either way
      you.use.hidden = true;
      you.status.textContent = `Filming… It stops by itself after ${LONGEST} minutes.`;
      forget();
      updateCompare();
      foot();
      say('Filming. Press Stop filming when you are done.');
      reveal(you.slot);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      recorder = null;
      camera = `The camera can’t be used here. ${ELSEWHERE}`;
      you.note.textContent = camera;
      foot();
      if (!wanted) return;
      say(camera);
      if (!you.clip) reveal(you.note); // it names the main button, and has moved it down
    } finally {
      asking = false;
    }
  }

  // Comparing with a pro: Track and compare once both clips are in, saying what is missing until then; Play both once
  // they are compared.
  const loadPro = btn('Load the pro clip', 'compact');
  loadPro.addEventListener('click', () => pro.file.click());
  const compare = btn('Track and compare', 'compact');
  const compareWhy = el('span', { className: 'off-why' });
  const progress = el('progress', { max: 1, value: 0, hidden: true });
  const report = el('div', { className: 'report' });
  const reports = (...parts) => {
    keepBox(report); // what became of a message about the last one is in it
    report.replaceChildren(...parts);
  };
  const speed = choice('Speed', [['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']], '0.5');
  const together = player(['Play both'], 'compact');
  const playRow = el('div', { className: 'actions play-row', hidden: true }, together, speed);
  // A new clip makes a comparison made before it stale.
  const forget = () => {
    result = null;
    comparing?.abort();
    playRow.hidden = true;
    reports();
  };
  // A line in place of the report, said aloud too: what the comparison is at, or why there is none.
  const inReport = (text) => {
    reports(el('p', {}, text));
    say(text);
  };
  const updateCompare = () => {
    const missing = [!ready(you) && 'your clip', !ready(pro) && 'the pro clip'].filter(Boolean);
    compare.disabled = missing.length > 0;
    // While it compares it is off, but keeps the keyboard, so that the next key does not act on the card.
    if (progress.hidden) compare.removeAttribute('aria-disabled');
    else compare.setAttribute('aria-disabled', 'true');
    compareWhy.textContent = missing.length ? `Load ${missing.join(' and ')} first.` : '';
  };
  updateCompare();
  // The skeleton nearest time t, drawn over a video.
  function drawSkeleton(s, t) {
    const c = s.overlay;
    const w = s.video.clientWidth;
    const h = s.video.clientHeight;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    if (!s.frames?.length || !s.video.videoWidth) return;
    const f = s.frames.reduce((best, x) => (Math.abs(x.t - t) < Math.abs(best.t - t) ? x : best));
    if (!f.landmarks || Math.abs(f.t - t) > 0.2) return;
    // The video is letterboxed inside its box: work out where its picture is.
    const scale = Math.min(w / s.video.videoWidth, h / s.video.videoHeight);
    const [vw, vh] = [s.video.videoWidth * scale, s.video.videoHeight * scale];
    const [ox, oy] = [(w - vw) / 2, (h - vh) / 2];
    const P = (p) => [ox + p.x * vw, oy + p.y * vh];
    g.lineWidth = 3;
    g.strokeStyle = TONES.accent;
    g.lineCap = 'round';
    for (const [a, b2] of BONES[b.track]) {
      if (!f.landmarks[a] || !f.landmarks[b2]) continue;
      g.beginPath();
      g.moveTo(...P(f.landmarks[a]));
      g.lineTo(...P(f.landmarks[b2]));
      g.stroke();
    }
  }
  // The student's time for a pro time, through the alignment.
  const yourTime = (pt) => {
    const sync = result?.sync ?? [];
    if (!sync.length) return pt;
    let best = sync[0];
    for (const p of sync) if (Math.abs(p[0] - pt) < Math.abs(best[0] - pt)) best = p;
    return best[1];
  };
  const showAt = (pt, yt) => {
    pro.video.pause();
    you.video.pause();
    pro.video.currentTime = pt;
    you.video.currentTime = yt;
  };

  compare.addEventListener('click', async () => {
    if (!progress.hidden) return; // comparing already
    progress.hidden = false;
    playRow.hidden = true;
    updateCompare();
    inReport(`Loading the ${b.track === 'hands' ? 'hand' : 'body'} tracker…`);
    const { signal } = (comparing = new AbortController());
    let tracker = null;
    try {
      const coming = loadTracker(b.track);
      await Promise.race([coming, new Promise((_, stopped) => signal.addEventListener('abort', () => stopped(signal.reason)))]).catch((err) => {
        coming.then((late) => late.close?.(), () => {});
        throw err;
      });
      tracker = await coming;
      const sides = [pro, you];
      for (let n = 0; n < 2; n++) {
        const s = sides[n];
        const [start, end] = s.range();
        inReport(`Tracking ${n ? 'your clip' : 'the pro clip'}…`);
        s.frames = await trackVideo(b.track, tracker, s.video, { start, end, signal, progress: (k) => (progress.value = (n + k) / 2) });
      }
      const toFeatures = (s, flip) => s.frames.map((f) => ({ t: f.t, features: frameFeatures(b.track, f.joints, { mirror: flip }) }));
      result = compareAttempts(b.track, toFeatures(pro, false), toFeatures(you, mirror.checked));
      showReport();
    } catch (err) {
      if (signal.aborted) inReport('It stopped, as a clip was changed. Press Track and compare to start again.');
      else inReport(`The clips could not be tracked. ${err.message}. The tracker needs the internet the first time.`);
    } finally {
      tracker?.close?.();
      comparing = null;
      progress.hidden = true;
      progress.value = 0;
      updateCompare();
    }
  });

  function showReport() {
    playRow.hidden = !result?.ok;
    if (!result.ok) return inReport(result.why);
    const send = btn('Ask Claude about this', 'compact');
    // In the student's words: what the page found, then the question. The figures for each part go to the model's
    // context (tell, below).
    send.addEventListener('click', () => post([{ type: 'text', text: [`I compared my attempt at ${quoted(b.title ?? brief.topic)} with the pro clip, and they match ${result.similarity}%.`, result.summary, ...result.feedback.map((f) => f.text), 'What should I work on?'].join(' ') }], note));
    const note = el('p', { className: 'tutor-note' }, leaves);
    reports(
      el('p', { className: 'similarity' }, `${result.similarity}% match`),
      el('p', {}, result.summary),
      table(
        el(
          'table',
          {},
          el('thead', {}, el('tr', {}, ...['Part', 'Pro', 'You', 'Pace', 'Most off'].map((h) => el('th', { scope: 'col' }, h)))),
          el('tbody', {}, ...result.phases.map((p) => el('tr', {}, el('th', { scope: 'row' }, `${p.phase} of ${result.phases.length}`), el('td', {}, `${p.proSeconds}\u00a0s`), el('td', {}, `${p.yourSeconds}\u00a0s`), el('td', {}, `${p.tempo}×`), el('td', {}, `${p.feature} ${p.gap > 0 ? '+' : ''}${p.gap}°`)))),
        ),
      ),
      el('ul', { className: 'moments' }, ...result.feedback.map((f) => {
        const show = btn('Show me', 'compact');
        show.addEventListener('click', () => showAt(f.proTime, f.yourTime));
        return el('li', {}, el('span', {}, f.text), ' ', show);
      })),
      ...(result.feedback.length ? [] : [el('p', {}, 'No moment is more than 15° off. Work on timing, or try a harder clip.')]),
      ...(mayAsk ? [el('div', { className: 'actions' }, send), note] : []),
    );
    say(`${result.similarity}% match. ${result.summary}`);
    tell({ block: b.id, type: 'footage', similarity: result.similarity, summary: result.summary, feedback: result.feedback.map((f) => f.text), phases: result.phases });
  }

  // Playing both: the pro clip plays at the chosen speed and the student's follows it through the alignment.
  let raf = 0;
  together.addEventListener('click', () => {
    if (!pro.video.paused) {
      pro.video.pause();
      return;
    }
    const [start, end] = pro.range();
    if (pro.video.currentTime < start || pro.video.currentTime >= end - 0.05) pro.video.currentTime = start;
    pro.video.playbackRate = Number(speed.value);
    pro.video.play();
    together.playing(true);
    const follow = () => {
      if (pro.video.paused || pro.video.currentTime >= end) {
        pro.video.pause();
        together.playing(false);
        return;
      }
      const yt = yourTime(pro.video.currentTime);
      if (Math.abs(you.video.currentTime - yt) > 0.04) you.video.currentTime = yt;
      drawSkeleton(pro, pro.video.currentTime);
      drawSkeleton(you, yt);
      raf = requestAnimationFrame(follow);
    };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(follow);
  });

  const refList = el(
    'ul',
    { className: 'refs' },
    ...refs.map((r) => {
      const s = sourceOf(r);
      const link = el('a', { className: 'btn-row', href: atTime(s.url, r.start), target: '_blank', rel: 'noopener noreferrer' }, el('span', {}, el('b', {}, rich(s.title)), ' ', el('span', { className: 'small-note' }, `${clockText(r.start)} to ${clockText(r.end)}. `, own(r.what))));
      link.addEventListener('click', (e) => {
        if (openLink) {
          e.preventDefault();
          openLink(link.href);
        }
      });
      return el('li', {}, link);
    }),
  );
  const checkpoints = b.checkpoints ? el('ul', { className: 'checkpoints' }, ...b.checkpoints.map((p) => el('li', {}, el('strong', {}, rich(p.name), '.'), ' ', rich(p.what)))) : null;

  c.free = true; // the step can be left without a clip
  // The camera never goes on out of the student's sight: it stops as they leave the step or scroll it away, and with the page hidden or closed.
  // What was filmed until then is kept.
  for (const [of, gone] of [[document, 'visibilitychange'], [window, 'pagehide']]) of.addEventListener(gone, () => (document.hidden || gone === 'pagehide') && stopFilming());
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver(([{ isIntersecting }]) => isIntersecting || stopFilming()).observe(c.step.cell); // in the whole lesson, scrolled away
  }
  c.leave = () => {
    wanted = false;
    stopFilming();
    for (const s of [you, pro]) s.video?.pause();
  };
  foot();
  return [
    checkpoints && el('h3', {}, 'What to look for'),
    checkpoints,
    el('h3', {}, 'Watch a pro'),
    refList,
    el('h3', {}, 'Your try'),
    el('p', { className: 'meta' }, `${mayFilm ? 'Film your try, or load a clip of it,' : 'Load a clip of your try'} and watch it back slowly. It stays on this device.`),
    others,
    you.note,
    you.file,
    you.slot,
    el(
      'details',
      { className: 'pro-compare' },
      el('summary', {}, 'Compare with a pro clip'),
      el('p', { className: 'meta' }, 'Load a clip of the pro. It can be a screen recording of a moment above, or any clip of the move. Pick one filmed from the same side as yours. Track and compare lines the two up and shows where they differ. Both stay on this device.'),
      el('div', { className: 'actions' }, loadPro, pro.file),
      pro.slot,
      el('div', { className: 'actions' }, compare, compareWhy),
      playRow,
      progress,
      report,
    ),
  ];
}
