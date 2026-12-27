// Comparing a student's attempt with professional footage. The page tracks hands (21 points each) or a body (33
// points) in both videos, frame by frame; this turns each frame into joint angles, which do not depend on how far
// the camera is or where the person stands, lines the two attempts up in time with dynamic time warping (so a slower
// attempt is matched move for move, not second for second), and reports where they differ most and where the
// student is slower or faster. Pure functions, so the maths is tested without a camera.

const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0)];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const norm = (u) => Math.hypot(...u) || 1e-9;
const deg = (r) => (r * 180) / Math.PI;
// The angle at b between a and c, in degrees: 180 when straight.
const angleAt = (a, b, c) => {
  const u = sub(a, b);
  const v = sub(c, b);
  return deg(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (norm(u) * norm(v))))));
};

// Each feature: what it is called in feedback, how to read it, and how it is measured from the joints.
export const FEATURES = {
  hands: {
    tilt: { name: 'hand tilt', circular: true, more: 'turned further clockwise', less: 'turned further anticlockwise', of: (p, mirror) => {
      const v = sub(p[9], p[0]);
      const a = deg(Math.atan2(v[1], v[0]));
      return mirror ? 180 - a : a;
    } },
    thumb: { name: 'thumb bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[1], p[2], p[4]) },
    index: { name: 'index finger bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[5], p[6], p[8]) },
    middle: { name: 'middle finger bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[9], p[10], p[12]) },
    ring: { name: 'ring finger bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[13], p[14], p[16]) },
    pinky: { name: 'little finger bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[17], p[18], p[20]) },
    spread: { name: 'finger spread', more: 'spread wider', less: 'held closer together', of: (p) => {
      const u = sub(p[8], p[5]);
      const v = sub(p[20], p[17]);
      return deg(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (norm(u) * norm(v))))));
    } },
  },
  body: {
    leftElbow: { name: 'left elbow bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[11], p[13], p[15]) },
    rightElbow: { name: 'right elbow bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[12], p[14], p[16]) },
    leftShoulder: { name: 'left arm raise', more: 'raised higher', less: 'held lower', of: (p) => angleAt(p[23], p[11], p[13]) },
    rightShoulder: { name: 'right arm raise', more: 'raised higher', less: 'held lower', of: (p) => angleAt(p[24], p[12], p[14]) },
    leftKnee: { name: 'left knee bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[23], p[25], p[27]) },
    rightKnee: { name: 'right knee bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[24], p[26], p[28]) },
    leftHip: { name: 'left hip bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[11], p[23], p[25]) },
    rightHip: { name: 'right hip bend', more: 'more bent', less: 'straighter', of: (p) => 180 - angleAt(p[12], p[24], p[26]) },
  },
};

// Where the joints are, for measuring angles, from what the tracker returned for one frame of a video of this width
// and height (null when nothing was tracked). Its landmarks are shares of the width and of the height, so that angles
// between them change with the shape of the video: hands are scaled back (z is in shares of the width too). A body's
// depth in them is too rough even then, and its worldLandmarks, in metres, are nearer. A hand's are not: they bend
// fingers that are straight.
export function jointsOf(track, { landmarks, worldLandmarks }, { width, height }) {
  if (track === 'body') return worldLandmarks?.[0] ?? null;
  return landmarks?.[0]?.map((p) => ({ x: p.x * width, y: p.y * height, z: (p.z ?? 0) * width })) ?? null;
}

// One frame's features from its joints (null when nothing was tracked in it).
export function frameFeatures(track, joints, { mirror = false } = {}) {
  if (!joints) return null;
  return Object.fromEntries(Object.entries(FEATURES[track]).map(([k, f]) => [k, f.of(joints, mirror)]));
}

const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const diff = (track, key, a, b) => (FEATURES[track][key].circular ? wrap180(a - b) : a - b);

// Fills frames with nothing tracked by joining the tracked frames either side (circular features the short way
// round). Returns null when fewer than half the frames, or fewer than 5, were tracked.
export function fillGaps(track, frames) {
  const seen = frames.map((f, i) => (f.features ? i : -1)).filter((i) => i >= 0);
  if (seen.length < 5 || seen.length < frames.length / 2) return null;
  return frames.map((f, i) => {
    if (f.features) return f;
    const before = [...seen].reverse().find((k) => k < i);
    const after = seen.find((k) => k > i);
    if (before === undefined) return { ...f, features: frames[after].features, filled: true };
    if (after === undefined) return { ...f, features: frames[before].features, filled: true };
    const k = (i - before) / (after - before);
    const [A, B] = [frames[before].features, frames[after].features];
    return { ...f, filled: true, features: Object.fromEntries(Object.keys(A).map((key) => [key, A[key] + diff(track, key, B[key], A[key]) * k])) };
  });
}

// How far apart two frames are: the mean difference of their features, in degrees.
export function distance(track, a, b) {
  const keys = Object.keys(a);
  return keys.reduce((s, k) => s + Math.abs(diff(track, k, a[k], b[k])), 0) / keys.length;
}

// Dynamic time warping: the cheapest way to pair every frame of a with frames of b, both in order. A pairing may
// only stray `band` (a share of the whole attempt) from the diagonal, and each frame held while the other moves on
// costs `hold` more, so an attempt that differs is not warped into a different part of the move to look alike.
// Returns the path as [i, j] pairs from the start to the end.
export function dtw(a, b, cost, { band = 0.25, hold = 2 } = {}) {
  const n = a.length;
  const m = b.length;
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (Math.abs((i - 1) / Math.max(1, n - 1) - (j - 1) / Math.max(1, m - 1)) > band) continue;
      const c = cost(a[i - 1], b[j - 1]);
      D[i][j] = Math.min(D[i - 1][j - 1] + c, D[i - 1][j] + c + hold, D[i][j - 1] + c + hold);
    }
  }
  const path = [];
  let [i, j] = [n, m];
  while (i > 0 && j > 0) {
    path.push([i - 1, j - 1]);
    if (i === 1) j--;
    else if (j === 1) i--;
    else {
      const diag = D[i - 1][j - 1];
      const up = D[i - 1][j] + hold;
      const left = D[i][j - 1] + hold;
      if (diag <= up && diag <= left) [i, j] = [i - 1, j - 1];
      else if (up <= left) i--;
      else j--;
    }
  }
  return path.reverse();
}

const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

// Compares the student's frames with the pro's. Each frame: { t (s), features } as frameFeatures gives them (null
// when nothing was tracked). phases: how many equal parts of the pro's attempt to report on.
export function compareAttempts(track, pro, you, { phases = 4, top = 3, threshold = 15 } = {}) {
  const P = fillGaps(track, pro);
  const Y = fillGaps(track, you);
  if (!P || !Y) return { ok: false, why: `${!P ? 'The pro clip' : 'Your clip'} had too few frames with ${track === 'hands' ? 'a hand' : 'a person'} in view to compare. Film closer, with better light, and keep ${track === 'hands' ? 'your hands' : 'your whole body'} in the frame.` };
  const path = dtw(P, Y, (a, b) => distance(track, a.features, b.features));
  const keys = Object.keys(FEATURES[track]);
  const span = (F) => F.at(-1).t - F[0].t || 1e-9;
  const pairs = path.map(([i, j]) => ({ i, j, pt: P[i].t, yt: Y[j].t, gaps: Object.fromEntries(keys.map((k) => [k, diff(track, k, Y[j].features[k], P[i].features[k])])) }));
  const mean = pairs.reduce((s, p) => s + distance(track, P[p.i].features, Y[p.j].features), 0) / pairs.length;

  // Per phase of the pro's attempt: how long the student took for it, and the feature furthest off on average.
  const t0 = P[0].t;
  const phaseOf = (t) => Math.min(phases - 1, Math.floor(((t - t0) / span(P)) * phases));
  const report = Array.from({ length: phases }, (_, k) => {
    const inPhase = pairs.filter((p) => phaseOf(p.pt) === k);
    if (inPhase.length === 0) return null;
    const proTime = (span(P) / phases);
    const youTime = Math.max(...inPhase.map((p) => p.yt)) - Math.min(...inPhase.map((p) => p.yt));
    const worst = keys
      .map((key) => ({ key, gap: inPhase.reduce((s, p) => s + p.gaps[key], 0) / inPhase.length }))
      .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))[0];
    return { phase: k + 1, proSeconds: round(proTime, 2), yourSeconds: round(youTime, 2), tempo: round(youTime / proTime, 2), feature: worst.key, gap: round(worst.gap) };
  }).filter(Boolean);

  // The moments furthest off: the biggest gap of any feature, at least a quarter of the pro's attempt apart.
  const moments = [];
  const flat = pairs.flatMap((p) => keys.map((key) => ({ ...p, key, gap: p.gaps[key] }))).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  for (const m of flat) {
    if (moments.length >= top || Math.abs(m.gap) < threshold) break;
    if (moments.some((x) => Math.abs(x.pt - m.pt) < span(P) / 4)) continue;
    moments.push(m);
  }
  const feedback = moments.map((m) => {
    const f = FEATURES[track][m.key];
    return { proTime: round(m.pt, 2), yourTime: round(m.yt, 2), feature: m.key, gap: round(m.gap), text: `At ${round(m.pt, 2)} s in the pro clip (${round(m.yt, 2)} s in yours), your ${f.name} is ${round(Math.abs(m.gap))}° ${m.gap > 0 ? f.more : f.less} than the pro's.` };
  });
  const tempo = round(span(Y) / span(P), 2);
  const slowest = [...report].sort((a, b) => b.tempo - a.tempo)[0];
  return {
    ok: true,
    track,
    similarity: Math.round(100 * Math.exp(-mean / 30)),
    meanGap: round(mean),
    proSeconds: round(span(P), 2),
    yourSeconds: round(span(Y), 2),
    tempo,
    summary: `${tempo > 1.15 ? `You took ${tempo}× as long as the pro` : tempo < 0.87 ? `You were faster than the pro (${tempo}× their time)` : 'Your timing is close to the pro’s'}; ${slowest && slowest.tempo > tempo * 1.25 ? `you slow down most in part ${slowest.phase} of ${phases}` : 'your pace is even through the move'}. On average your joint angles are ${round(mean)}° off.`,
    phases: report,
    feedback,
    // For playback: the student's time to show for each pro time, from the warping path.
    sync: pairs.filter((p, k) => k === 0 || p.i !== pairs[k - 1].i).map((p) => [round(p.pt, 3), round(p.yt, 3)]),
  };
}
