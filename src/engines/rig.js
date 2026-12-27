// The 3D rig: an object made of simple parts joined by hinges (a balisong's two handles and blade, a yo-yo and its
// string, an arm), posed by keyframes. The model writes the parts and the poses; this works out the pose at any
// time, easing between keyframes, so the page can play a move slowly, scrub it and step from one keyframe to the next.

const ease = (x) => x * x * (3 - 2 * x); // smoothstep: each move starts and ends gently
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a = [0, 0, 0], b = [0, 0, 0], k) => [0, 1, 2].map((i) => lerp(a[i], b[i], k));

// The rig's joints (every part with a parent) and their angles at time t, in degrees, with how far each part has slid, the root's
// turn and move, and what the pose says: its caption, its names, its arrows, what flows and what is half there, those of the keyframe last passed (at a
// keyframe's time, that keyframe). A joint or a slide a keyframe leaves out stays as it was in the keyframe before (or 0 at the
// start). hidden: how far each part that a pose leaves out is gone, from 0 to 1, as it goes and comes back.
export function poseAt(rig, t) {
  const frames = filled(rig);
  const last = frames.length - 1;
  if (t <= frames[0].t) return { ...frames[0], index: 0 };
  if (t >= frames[last].t) return { ...frames[last], index: last };
  let k = 0;
  while (frames[k + 1].t <= t) k++;
  const [a, b] = [frames[k], frames[k + 1]];
  const f = ease((t - a.t) / (b.t - a.t));
  const joints = {};
  for (const id of Object.keys(a.joints)) joints[id] = lerp(a.joints[id], b.joints[id], f);
  const slide = {};
  for (const id of Object.keys(b.slide)) slide[id] = lerp3(a.slide[id], b.slide[id], f);
  const hidden = {};
  for (const id of new Set([...Object.keys(a.hidden), ...Object.keys(b.hidden)])) hidden[id] = lerp(a.hidden[id] ?? 0, b.hidden[id] ?? 0, f);
  const { caption, names, arrows, flow, half } = a;
  return { t, joints, slide, turn: lerp3(a.turn, b.turn, f), move: lerp3(a.move, b.move, f), hidden, caption, names, arrows, flow, half, index: k };
}

// Keyframes with every joint, slide, turn and move written out, carried forward from the frame before. Names, arrows, what flows,
// what is half there and what is hidden are a keyframe's own.
const cache = new WeakMap();
export function filled(rig) {
  if (cache.has(rig)) return cache.get(rig);
  const ids = rig.parts.filter((p) => p.parent).map((p) => p.id);
  let prev = { joints: Object.fromEntries(ids.map((id) => [id, 0])), slide: {}, turn: [0, 0, 0], move: [0, 0, 0] };
  const out = rig.keyframes.map((k) => {
    const f = {
      t: k.t,
      caption: k.caption ?? '',
      joints: { ...prev.joints, ...(k.joints ?? {}) },
      slide: { ...prev.slide, ...(k.slide ?? {}) },
      turn: k.turn ?? prev.turn,
      move: k.move ?? prev.move,
      hidden: Object.fromEntries((k.hide ?? []).map((id) => [id, 1])),
      names: k.names ?? {},
      arrows: k.arrows ?? [],
      flow: k.flow ?? {},
      half: k.half ?? [],
    };
    prev = f;
    return f;
  });
  cache.set(rig, out);
  return out;
}

export const duration = (rig) => rig.keyframes.at(-1).t;

// Parts in an order where each comes after its parent (the root first), for building the scene.
export function partOrder(rig) {
  const out = [];
  const placed = new Set();
  while (out.length < rig.parts.length) {
    const before = out.length;
    for (const p of rig.parts) {
      if (!placed.has(p.id) && (!p.parent || placed.has(p.parent))) {
        out.push(p);
        placed.add(p.id);
      }
    }
    if (out.length === before) throw new Error('the parts form a loop');
  }
  return out;
}
