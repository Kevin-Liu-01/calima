/**
 * THE DREDGE'S MARKS ON THE SAND (Milestone 4 build-out fix round, area E; the judge's FIX LIST 8: grounding). The
 * cutter's furrow behind the train and the pocks its fourteen feet leave, drawn as ONE soft dark mesh lying on the
 * sand (one draw, no shadow), from the train's own walked poses: whatever drives the Dredge records its pose each step.
 *
 *   const T = buildTracksView({ groundAt });   T.mesh is named 'm4-dredge-tracks'
 *   T.record(pose)       pose: rules.js trainPose's seven drums (only the front drum is read: every drum walks its line)
 *   T.update()           rebuild the mesh from what was recorded (call when it changed; cheap: a few hundred quads)
 *   T.clear(); T.dispose()
 *
 * The furrow is the roller's width at the roller's offset (form.js TRAIN.cutterX), darkest where it is freshest and
 * fading out over TRACKS.furrowM behind the cutter; a pock is laid under each foot every TRACKS.strideM of walk.
 */
import * as THREE from 'three';
import { TRAIN } from './form.js';

export const TRACKS = Object.freeze({ furrowW: 0.62, furrowM: 46, furrowA: 0.5, spacing: 0.25, strideM: 0.6, pock: 0.32, pockA: 0.42, pocks: 220 });

/** A soft round blob (alpha falling off to its rim). */
function blob() {
  const N = 32, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.min(1, Math.hypot(u, v));
    const i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(255 * Math.pow(1 - r * r, 1.6));
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function buildTracksView({ groundAt }) {
  const T = TRACKS, tex = blob();
  const mat = new THREE.MeshBasicMaterial({ name: 'dredge-tracks', map: tex, color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.name = 'm4-dredge-tracks';
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.renderOrder = 1;
  const line = [];    // the cutter's centre on the sand, newest last: { x, z, hx, hz } (hx, hz: the heading)
  const pocks = [];   // { x, z }
  let walked = 0, lastStride = 0;

  function record(pose) {
    const q = pose[0], s = Math.sin(q.yaw), c = Math.cos(q.yaw);
    // the roller's middle on the sand: its offset across (cutterX) and ahead (1.15 m) of the front drum
    const x = q.x + TRAIN.cutterX * c + 1.15 * s, z = q.z - TRAIN.cutterX * s + 1.15 * c;
    const last = line[line.length - 1];
    const d = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
    if (d >= T.spacing) {
      if (last && d < 5) walked += d;
      line.push({ x, z, hx: s, hz: c });
      while (line.length > T.furrowM / T.spacing) line.shift();
    }
    if (walked - lastStride >= T.strideM) {
      lastStride = walked;
      for (const sx of [1, -1]) {
        const fx = sx * TRAIN.footX, fz = sx * TRAIN.footZ;
        pocks.push({ x: q.x + fx * c + fz * s, z: q.z - fx * s + fz * c });
      }
      while (pocks.length > T.pocks) pocks.shift();
    }
  }

  function update() {
    const pos = [], uv = [], col = [], idx = [];
    const n = line.length;
    // the furrow: a ribbon down the cutter's line, its alpha across from the blob's middle row, fading with age
    for (let i = 0; i < n; i++) {
      const p = line[i], age = (n - 1 - i) / Math.max(1, n - 1), a = T.furrowA * (1 - age * age);
      const rx = p.hz, rz = -p.hx, w = T.furrowW / 2;
      for (const [k, v] of [[-1, 0], [1, 1]]) {
        const x = p.x + rx * w * k, z = p.z + rz * w * k;
        pos.push(x, groundAt(x, z) + 0.008, z); uv.push(0.5, v); col.push(0.05, 0.045, 0.04, a);
      }
      if (i > 0) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    // the pocks: a soft dark disc under each foot's past steps, older ones fainter
    const base = pos.length / 3;
    for (let j = 0; j < pocks.length; j++) {
      const p = pocks[j], a = T.pockA * (0.35 + 0.65 * (j / Math.max(1, pocks.length - 1))), h = T.pock / 2, o = base + j * 4;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const x = p.x + (u * 2 - 1) * h, z = p.z + (v * 2 - 1) * h;
        pos.push(x, groundAt(x, z) + 0.01, z); uv.push(u, v); col.push(0.06, 0.05, 0.045, a);
      }
      idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    mesh.geometry.dispose();
    mesh.geometry = g;
  }

  function clear() { line.length = 0; pocks.length = 0; walked = 0; lastStride = 0; }
  function dispose() { mesh.parent?.remove(mesh); mesh.geometry.dispose(); mat.dispose(); tex.dispose(); }
  return { mesh, record, update, clear, dispose, material: mat };
}
