// (M4 w15) The wrap's tails never cross her face when she draws or puts away the lance, whatever the wind.
// Filmed at F16 (clip hLanceGrabSide, run 20261208T071932Z-w15-before, frames 28-36) the tails were thrown forward over
// her head and across her face as the lance came up off her back; the Node bench did not show it. What differed was
// the WIND'S SIDE: the bench stands her at heading 0 in the NE trade wind, which blows the tails to her right, out of
// the shaft's way. In the world's wind at F16 (from her right) the tails hang where the shaft comes up through them at
// 13 m/s, and the grid cloth's swept capsule carried them over her head. Node, 613aa5a0, lanceDraw with the wind at
// 6 m/s from her right: tail particles up to 0.14 m in front of the head joint over her chin (0.18 with the wind from
// behind her right). The fix: the tail's FACESTOP (cloth/solver.js, rig.js FACESTOP).
// The window: ahead of her face (more than 0.05 m ahead of the skull's centre along her level forward), from her chin
// to her brow, out to 0.5 m to either side (the flung strands stood 0.15-0.45 m out to her side and 0.1-0.2 m ahead:
// from the side lens that is across her face); every tail particle as drawn. Bar: none inside it, in any frame.
// Browser-free: node --test tools/gates/hero-sweep/tail-face.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeBench, step, reset } from './bench.mjs';
import { peekClothRig } from '../../../src/entities/anim/cloth/rig.js';

const WINDS = [['from her right', 90], ['from behind her right', 45]];
const _c = new THREE.Vector3(), _f = new THREE.Vector3(), _p = new THREE.Vector3(), _inv = new THREE.Matrix4();

/** Tail particles in front of her face this frame: [{ f, v, l }] (m from the skull's centre). */
export function tailInFace(R) {
  const { an, model } = R;
  const HR = an.skull(_c, _f), fl = Math.hypot(_f.x, _f.z) || 1, Fx = _f.x / fl, Fz = _f.z / fl;
  model.updateMatrixWorld(true); _inv.copy(model.matrixWorld).invert();
  const CR = peekClothRig(an), out = [];
  for (const P of CR?.sys?.pieces || []) {
    if (P.kind !== 'tail') continue;
    for (let i = 0; i < P.n; i++) {
      const k = i * 3, ro = P.ro;
      _p.set(P.x[k] + (ro ? ro[k] : 0), P.x[k + 1] + (ro ? ro[k + 1] : 0), P.x[k + 2] + (ro ? ro[k + 2] : 0)).applyMatrix4(_inv).sub(_c);
      const f = _p.x * Fx + _p.z * Fz, l = _p.x * Fz - _p.z * Fx, v = _p.y;
      if (f > 0.05 && v > -(HR.y + 0.03) && v < 0.06 && Math.abs(l) < 0.5) out.push({ f: +f.toFixed(3), v: +v.toFixed(3), l: +l.toFixed(3) });
    }
  }
  return out;
}

test('the wrap tails stay out of the window in front of her face through the lance draw and stow, in a side and a following wind', { timeout: 120000 }, async () => {
  const R = await makeBench({ melee: true });
  const bad = [];
  for (const [name, deg] of WINDS) {
    reset(R);
    R.an.wind.x = Math.sin(deg * Math.PI / 180) * 6; R.an.wind.z = Math.cos(deg * Math.PI / 180) * 6;
    for (let i = 0; i < 60; i++) step(R);
    const look = (what, n) => { for (let i = 0; i < n; i++) { step(R); const w = tailInFace(R); if (w.length) bad.push(`${name} ${what} f${i}: ${w.length} particles, ${JSON.stringify(w[0])}`); } };
    R.melee.drawLance(); look('draw', 60);
    R.melee.holsterLance(); look('stow', 75);
  }
  R.an.wind.x = 0; R.an.wind.z = 0;
  assert.ok(peekClothRig(R.an), 'the grid cloth runs');
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} frames with the tail in front of her face`);
});
