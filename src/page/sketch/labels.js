// Puts the figure's labels on screen each frame. Labels are HTML over the canvas: crisp at any zoom, real text,
// and moved with a transform so nothing reflows. Overlapping labels are pushed apart and every label is kept
// inside the stage; one the stage's edge would push back over its own point goes to the point's other side.
const SIDES = {
  n: [0, -1],
  s: [0, 1],
  e: [1, 0],
  w: [-1, 0],
  ne: [Math.SQRT1_2, -Math.SQRT1_2],
  nw: [-Math.SQRT1_2, -Math.SQRT1_2],
  se: [Math.SQRT1_2, Math.SQRT1_2],
  sw: [-Math.SQRT1_2, Math.SQRT1_2],
  c: [0, 0],
};

const shownOnScreen = (object) => {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
};

export function createLabeller(THREE) {
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();

  // drawSeconds: the draw-on clock; lift 0..1 fades labels kept to one view.
  return function place(labels, camera, width, height, drawSeconds, lift) {
    for (const L of labels) {
      let alpha = Math.min(1, Math.max(0, (drawSeconds - L.appear) / 0.3));
      if (L.view === 'diagram') alpha *= 1 - Math.min(1, lift * 2);
      else if (L.view === 'lift') alpha *= Math.max(0, lift * 2 - 1);
      if (alpha > 0 && !shownOnScreen(L.object)) alpha = 0;
      L.alpha = alpha;
      if (alpha <= 0) continue;
      if (!L.w) {
        L.w = L.el.offsetWidth;
        L.h = L.el.offsetHeight;
      }
      p.copy(L.local);
      L.object.localToWorld(p).project(camera);
      if (p.z > 1) {
        L.alpha = 0;
        continue;
      }
      const ax = (p.x + 1) * 0.5 * width;
      const ay = (1 - p.y) * 0.5 * height;
      let dx;
      let dy;
      if (L.away) {
        q.copy(L.away);
        L.object.localToWorld(q).project(camera);
        const bx = (q.x + 1) * 0.5 * width;
        const by = (1 - q.y) * 0.5 * height;
        const len = Math.hypot(ax - bx, ay - by);
        dx = len > 1e-3 ? (ax - bx) / len : 0;
        dy = len > 1e-3 ? (ay - by) / len : -1;
      } else {
        dx = SIDES[L.side][0];
        dy = SIDES[L.side][1];
      }
      // Centre the box so its nearest edge sits gap px from the anchor, in direction (dx, dy).
      const reach = L.gap + Math.abs(dx) * L.w * 0.5 + Math.abs(dy) * L.h * 0.5;
      L.x = ax + dx * reach - L.w * 0.5;
      L.y = ay + dy * reach - L.h * 0.5;
      L.anchor = [ax, ay, dx * reach, dy * reach];
    }

    const inStage = (L) => {
      L.x = Math.min(Math.max(L.x, 2), width - L.w - 2);
      L.y = Math.min(Math.max(L.y, 2), height - L.h - 2);
    };
    // Push overlapping labels apart along the axis that separates them soonest. Each push keeps both in the stage, so
    // when the stage's edge holds one, the other takes the whole push over the passes.
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < labels.length; i++) {
        const a = labels[i];
        if (a.alpha <= 0) continue;
        for (let j = i + 1; j < labels.length; j++) {
          const b = labels[j];
          if (b.alpha <= 0) continue;
          const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (ox <= -2 || oy <= -2) continue;
          if (ox < oy) {
            const push = (ox + 2) / 2;
            const s = a.x + a.w / 2 < b.x + b.w / 2 ? 1 : -1;
            a.x -= s * push;
            b.x += s * push;
          } else {
            const push = (oy + 2) / 2;
            const s = a.y + a.h / 2 < b.y + b.h / 2 ? 1 : -1;
            a.y -= s * push;
            b.y += s * push;
          }
          inStage(a);
          inStage(b);
        }
      }
    }

    // Well inside the box (2 px in from its edges): a label set right against its point, at gap 0, does not cover it.
    const covers = (L, [ax, ay]) => ax > L.x + 2 && ax < L.x + L.w - 2 && ay > L.y + 2 && ay < L.y + L.h - 2;
    for (const L of labels) {
      if (L.alpha > 0) {
        inStage(L);
        const [ax, ay, ox, oy] = L.anchor;
        if ((ox || oy) && covers(L, L.anchor)) {
          L.x = ax - ox - L.w * 0.5;
          L.y = ay - oy - L.h * 0.5;
          inStage(L);
        }
        if (Math.abs(L.x - L.shownX) > 0.2 || Math.abs(L.y - L.shownY) > 0.2 || Number.isNaN(L.shownX)) {
          L.el.style.transform = `translate(${L.x.toFixed(1)}px, ${L.y.toFixed(1)}px)`;
          L.shownX = L.x;
          L.shownY = L.y;
        }
      }
      if (Math.abs(L.alpha - L.shownAlpha) > 0.01 || (L.alpha === 0) !== (L.shownAlpha === 0)) {
        L.el.style.opacity = L.alpha.toFixed(2);
        L.shownAlpha = L.alpha;
      }
    }
  };
}
