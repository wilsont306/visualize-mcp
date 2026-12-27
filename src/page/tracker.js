// The hand and body tracker for comparing footage: Google's MediaPipe landmarkers, fetched from a CDN the first time a
// student presses Compare (the library is some 10 MB with its WebAssembly, too big to inline in every lesson). The
// server lists these domains in the page's content security policy. The rest of the page works without them.

import { jointsOf } from '../engines/motion.js';

const VERSION = '1.4.0';
export const TRACKER = {
  lib: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`,
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`,
  models: {
    hands: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    body: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  },
  domains: ['https://cdn.jsdelivr.net', 'https://storage.googleapis.com'],
};

// The bones to draw between landmarks.
export const BONES = {
  hands: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]],
  body: [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]],
};

let vision = null;
// A landmarker for track ('hands' or 'body') that reads video frames. Tries the GPU, then the CPU.
export async function loadTracker(track) {
  vision ??= await import(TRACKER.lib);
  const fileset = await vision.FilesetResolver.forVisionTasks(TRACKER.wasm);
  const Kind = track === 'hands' ? vision.HandLandmarker : vision.PoseLandmarker;
  const options = (delegate) => ({ baseOptions: { modelAssetPath: TRACKER.models[track], delegate }, runningMode: 'VIDEO', ...(track === 'hands' ? { numHands: 1 } : { numPoses: 1 }) });
  try {
    return await Kind.createFromOptions(fileset, options('GPU'));
  } catch {
    return Kind.createFromOptions(fileset, options('CPU'));
  }
}

// A clip that is changed never gets to the time it was sent to: signal ends the wait.
const seek = (video, t, signal) =>
  new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    if (Math.abs(video.currentTime - t) < 1e-3) return resolve();
    const done = () => {
      video.removeEventListener('seeked', done);
      signal?.removeEventListener('abort', done);
      if (signal?.aborted) reject(signal.reason);
      else resolve();
    };
    video.addEventListener('seeked', done);
    signal?.addEventListener('abort', done);
    video.currentTime = t;
  });

// Tracks a video from start to end (s), fps frames a second. Returns [{ t, landmarks, joints }]: landmarks to draw over
// the picture and joints to measure (jointsOf), both null where nothing was found. progress(share) is told how far it
// has got. It rejects once signal is aborted.
let clock = 0; // landmarkers need timestamps that only go up
export async function trackVideo(track, tracker, video, { start = 0, end = video.duration, fps = 15, progress = () => {}, signal } = {}) {
  const frames = [];
  const n = Math.max(2, Math.floor((end - start) * fps));
  for (let k = 0; k <= n; k++) {
    const t = start + ((end - start) * k) / n;
    await seek(video, t, signal);
    clock += 1000 / fps;
    const result = tracker.detectForVideo(video, clock);
    frames.push({ t, landmarks: result.landmarks?.[0] ?? null, joints: jointsOf(track, result, { width: video.videoWidth, height: video.videoHeight }) });
    progress(k / n);
  }
  return frames;
}
