// One perspective camera for both views. For the flat diagram it looks straight down through a field of view
// under a degree, which draws like a parallel projection; lifting tilts it to a three-quarter view from the front
// and widens the field of view, backing off to keep the framing (a dolly zoom). Every frame it fits the figure's
// corners into the stage, so nothing is cut off at any width or tilt. Nothing here allocates per frame.
export function createRig(THREE, camera) {
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const back = new THREE.Vector3();
  const target = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const lerp = (a, b, t) => a + (b - a) * t;

  // The distance from target that keeps every corner inside the frame's half-extents fx, fy (as tangents).
  function fit(corners, count, fx, fy) {
    let d = 0;
    for (let i = 0; i < count; i++) {
      rel.subVectors(corners[i], target);
      const z = rel.dot(back);
      d = Math.max(d, z + Math.abs(rel.dot(right)) / fx, z + Math.abs(rel.dot(up)) / fy);
    }
    return d;
  }

  const rig = {
    // Turned by dragging in the lifted view: radians added to the yaw and pitch, scaled in by the tilt.
    drag: { yaw: 0, pitch: 0 },
    corners: Array.from({ length: 16 }, () => new THREE.Vector3()),

    // tilt 0..1; count of rig.corners in use; the stage's width and height in CSS px; margin in px kept clear
    // around the figure for its labels.
    update(tilt, count, width, height, margin) {
      const pitch = Math.min(Math.PI / 2, Math.max(0.2, lerp(Math.PI / 2, 0.5, tilt) + rig.drag.pitch * tilt));
      const yaw = lerp(0, -0.36, tilt) + rig.drag.yaw * tilt;
      const fov = Math.exp(lerp(Math.log(0.9), Math.log(30), tilt));
      back.set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      up.crossVectors(back, right); // straight down, screen up is -z: the top of the page
      const tanV = Math.tan((fov * Math.PI) / 360);
      const fx = tanV * (width / height) * Math.max(0.2, 1 - (2 * margin) / width);
      const fy = tanV * Math.max(0.2, 1 - (2 * margin) / height);
      const corners = rig.corners;

      // Fit from the corners' centre, then shift so their image is centred, and fit again.
      target.set(0, 0, 0);
      for (let i = 0; i < count; i++) target.add(corners[i]);
      target.multiplyScalar(1 / count);
      let d = fit(corners, count, fx, fy);
      for (let pass = 0; pass < 3; pass++) {
        let x0 = Infinity;
        let x1 = -Infinity;
        let y0 = Infinity;
        let y1 = -Infinity;
        for (let i = 0; i < count; i++) {
          rel.subVectors(corners[i], target);
          const depth = d - rel.dot(back);
          const sx = rel.dot(right) / depth;
          const sy = rel.dot(up) / depth;
          x0 = Math.min(x0, sx);
          x1 = Math.max(x1, sx);
          y0 = Math.min(y0, sy);
          y1 = Math.max(y1, sy);
        }
        target.addScaledVector(right, ((x0 + x1) / 2) * d).addScaledVector(up, ((y0 + y1) / 2) * d);
        d = fit(corners, count, fx, fy);
      }

      let reach = 0;
      for (let i = 0; i < count; i++) reach = Math.max(reach, corners[i].distanceTo(target));
      camera.fov = fov;
      camera.aspect = width / height;
      camera.near = Math.max(1e-3, d - 1.5 * reach);
      camera.far = d + 1.5 * reach;
      camera.position.copy(target).addScaledVector(back, d);
      basis.makeBasis(right, up, back);
      camera.quaternion.setFromRotationMatrix(basis);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
  return rig;
}
