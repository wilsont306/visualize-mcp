// The footage block: the student's attempt beside a professional's. The research's references say which pro videos
// and which seconds to study; the student loads that clip (or any clip of a pro) and films or loads their own. Compare
// tracks the hands or body in both, lines the two attempts up move for move, and reports timing and joint-angle
// differences, each with a button that shows both videos at that moment. Playing them together keeps the student's
// video in step with the pro's through the alignment, at full, half or quarter speed.
import { compareAttempts, frameFeatures } from '../engines/motion.js';
import { loadTracker, trackVideo, BONES } from './tracker.js';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const button = (text, props = {}) => {
  const b = el('button', { type: 'button', ...props }, el('span', { className: 'label-text' }, text));
  b.dataset.sketch = 'box';
  return b;
};
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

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

export function footageBlock(b, { brief, say, tell, post, openLink, chrome }) {
  const refs = b.references.map((id) => brief.references.find((r) => r.id === id)).filter(Boolean);
  const sourceOf = (r) => brief.sources.find((s) => s.id === r.source);

  // One side: a video, a canvas over it for the tracked skeleton, a file input, and the part of the clip to use.
  function side(who) {
    const video = el('video', { playsInline: true, muted: true, preload: 'auto', controls: true });
    const overlay = el('canvas', { className: 'skeleton', ariaHidden: 'true' });
    const file = el('input', { type: 'file', accept: 'video/*' });
    const from = el('input', { type: 'number', min: 0, step: 0.1, value: 0, className: 'secs' });
    const to = el('input', { type: 'number', min: 0, step: 0.1, value: '', className: 'secs', placeholder: 'end' });
    const status = el('p', { className: 'count' }, 'No clip yet.');
    const s = { video, overlay, file, from, to, status, frames: null, url: null };
    const load = (blob, name) => {
      if (s.url) URL.revokeObjectURL(s.url);
      s.url = URL.createObjectURL(blob);
      video.src = s.url;
      s.frames = null;
      video.addEventListener('loadedmetadata', () => {
        if (!to.value || Number(to.value) > video.duration) to.value = video.duration.toFixed(1);
        status.textContent = `${name}: ${video.duration.toFixed(1)} s.`;
        updateCompare();
      }, { once: true });
    };
    file.addEventListener('change', () => file.files[0] && load(file.files[0], file.files[0].name));
    s.load = load;
    s.range = () => [Math.max(0, Number(from.value) || 0), Math.min(video.duration || 0, Number(to.value) || video.duration || 0)];
    s.view = el(
      'figure',
      { className: 'clip' },
      el('figcaption', {}, who),
      el('div', { className: 'clip-stage' }, video, overlay),
      el('label', { className: 'file' }, `Load ${who === 'Pro' ? 'the pro clip' : 'your clip'}: `, file),
      el('div', { className: 'range-row' }, el('label', {}, 'From ', from, ' s'), el('label', {}, 'to ', to, ' s')),
      status,
    );
    return s;
  }
  const pro = side('Pro');
  const you = side('You');

  // Filming with the camera, where the page may use it.
  const record = button('Film with camera');
  let recorder = null;
  record.addEventListener('click', async () => {
    if (recorder) return recorder.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      you.video.srcObject = stream;
      you.video.play();
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        you.video.srcObject = null;
        recorder = null;
        record.querySelector('.label-text').textContent = 'Film with camera';
        you.load(new Blob(chunks, { type: chunks[0]?.type || 'video/webm' }), 'Your recording');
        mirror.checked = true;
      };
      recorder.start();
      record.querySelector('.label-text').textContent = 'Stop filming';
      say('Filming. Press Stop filming when you are done.');
    } catch (err) {
      say(`The camera is not available here (${err.message}). Film on your phone and load the clip instead.`);
      you.status.textContent = `The camera is not available here (${err.message}). Film on your phone and load the clip instead.`;
    }
  });

  const mirror = el('input', { type: 'checkbox' });
  const compare = button('Track and compare');
  const progress = el('progress', { max: 1, value: 0, hidden: true });
  const report = el('div', { className: 'report', ariaLive: 'polite' });
  const speed = el('select', { ariaLabel: 'Speed' }, ...[['1', '1×'], ['0.5', '½×'], ['0.25', '¼×']].map(([v, t]) => el('option', { value: v, selected: v === '0.5' }, t)));
  const together = button('Play both', { disabled: true });
  const updateCompare = () => (compare.disabled = !(pro.video.src && you.video.src));
  updateCompare();
  let result = null;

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
    g.strokeStyle = '#d9733c';
    g.lineCap = 'round';
    for (const [a, b2] of BONES[b.track]) {
      if (!f.landmarks[a] || !f.landmarks[b2]) continue;
      g.beginPath();
      g.moveTo(...P(f.landmarks[a]));
      g.lineTo(...P(f.landmarks[b2]));
      g.stroke();
    }
  }
  for (const s of [pro, you]) s.video.addEventListener('timeupdate', () => drawSkeleton(s, s.video.currentTime));
  for (const s of [pro, you]) s.video.addEventListener('seeked', () => drawSkeleton(s, s.video.currentTime));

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
    compare.disabled = true;
    progress.hidden = false;
    report.replaceChildren(el('p', {}, `Loading the ${b.track === 'hands' ? 'hand' : 'body'} tracker…`));
    try {
      const tracker = await loadTracker(b.track);
      const sides = [pro, you];
      for (let n = 0; n < 2; n++) {
        const s = sides[n];
        const [start, end] = s.range();
        report.replaceChildren(el('p', {}, `Tracking ${n ? 'your clip' : 'the pro clip'}…`));
        s.frames = await trackVideo(tracker, s.video, { start, end, progress: (k) => (progress.value = (n + k) / 2) });
      }
      tracker.close?.();
      const toFeatures = (s, flip) => s.frames.map((f) => ({ t: f.t, features: frameFeatures(b.track, f.landmarks, { mirror: flip }) }));
      result = compareAttempts(b.track, toFeatures(pro, false), toFeatures(you, mirror.checked));
      showReport();
    } catch (err) {
      report.replaceChildren(el('p', { className: 'wrong' }, `Could not track the clips: ${err.message}. The tracker needs the internet the first time.`));
    } finally {
      progress.hidden = true;
      updateCompare();
    }
  });

  function showReport() {
    together.disabled = !result?.ok;
    if (!result.ok) {
      report.replaceChildren(el('p', { className: 'wrong' }, result.why));
      say(result.why);
      return;
    }
    const send = button('Ask the tutor about this');
    // In the student's words: what the page found, then the question. The figures for each part go to the model's
    // context (tell, below).
    send.addEventListener('click', () => post([{ type: 'text', text: [`I compared my attempt at “${b.title ?? brief.topic}” with the pro clip, and they match ${result.similarity}%.`, result.summary, ...result.feedback.map((f) => f.text), 'What should I work on?'].join(' ') }], note));
    const note = el('p', { className: 'tutor-note' });
    report.replaceChildren(
      el('p', { className: 'similarity' }, `Match: ${result.similarity}%`),
      el('p', {}, result.summary),
      el(
        'table',
        { className: 'compare' },
        el('thead', {}, el('tr', {}, ...['Part', 'Pro', 'You', 'Pace', 'Most off'].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, ...result.phases.map((p) => el('tr', {}, el('th', { scope: 'row' }, `${p.phase} of ${result.phases.length}`), el('td', {}, `${p.proSeconds} s`), el('td', {}, `${p.yourSeconds} s`), el('td', {}, `${p.tempo}×`), el('td', {}, `${p.feature} ${p.gap > 0 ? '+' : ''}${p.gap}°`)))),
      ),
      el('ul', { className: 'moments' }, ...result.feedback.map((f) => {
        const show = button('Show me');
        show.addEventListener('click', () => showAt(f.proTime, f.yourTime));
        return el('li', {}, f.text, ' ', show);
      })),
      result.feedback.length ? null : el('p', {}, 'No moment is more than 15° off. Work on timing, or try a harder clip.'),
      el('div', { className: 'actions' }, send),
      note,
    );
    chrome.scan(report);
    say(`Match ${result.similarity}%. ${result.summary}`);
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
    together.querySelector('.label-text').textContent = 'Pause both';
    const follow = () => {
      if (pro.video.paused || pro.video.currentTime >= end) {
        pro.video.pause();
        together.querySelector('.label-text').textContent = 'Play both';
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
      const link = el('a', { href: atTime(s.url, r.start), target: '_blank', rel: 'noopener noreferrer' }, s.title);
      link.addEventListener('click', (e) => {
        if (openLink) {
          e.preventDefault();
          openLink(link.href);
        }
      });
      return el('li', {}, link, ` from ${clockText(r.start)} to ${clockText(r.end)}: ${r.what}`);
    }),
  );
  const checkpoints = b.checkpoints ? el('ul', { className: 'checkpoints' }, ...b.checkpoints.map((c) => el('li', {}, el('strong', {}, `${c.name}: `), c.what))) : null;

  return [
    el('h3', {}, 'The pro footage to study'),
    refList,
    el('p', { className: 'meta' }, 'Watch the moments above. To compare, load a clip of the pro (a screen recording of just that moment, or any clip you have) and a clip of your attempt, filmed from the same side. Both stay on your device: tracking runs in this page.'),
    checkpoints && el('h3', {}, 'What to look for'),
    checkpoints,
    el('div', { className: 'clips' }, pro.view, you.view),
    el('div', { className: 'actions' }, record, el('label', { className: 'inline' }, mirror, ' My clip is mirrored (selfie camera)'), compare, el('label', { className: 'inline' }, 'Speed ', speed), together),
    progress,
    report,
  ];
}
