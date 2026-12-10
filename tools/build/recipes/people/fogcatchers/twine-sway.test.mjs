// Elder Tavo's twine, its loose end in motion (M4 w17 fix round). Node only: his shipped GLB on the people's clip pack, the
// clip played frame by frame at 60 fps, and the people's own chain solver (src/world/npc/people/chains.js, PersonChains)
// swinging the loose end's short chain (`twineEnd`, on his right hand) as the game swings it; the skin and the twine
// skinned on the CPU each frame.
//
// What it holds: filmed at fb66d13f the loose end hung off the hand as a straight stick, rigid on the hand bone. Its free
// part now rides a chain of its own: as he walks and works it moves a little against his hand (its cut tip ranges at least
// 0.3 mm against the hand over a clip), but only a little (the tip never more than 3 mm from where the hand alone would
// carry it: it lies on the hand, it does not flap), and no vertex of the twine goes more than 1 mm into his skin while it
// moves (the same floor as the still twine, hands.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { skinPatch } from './lib/skin-depth.mjs';
import { rig as rigOf, HAND } from './lib/tavo-pose.mjs';
import { PersonChains } from '../../../../../src/world/npc/people/chains.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const GLB = process.env.TAVO_GLB || path.join(REPO, 'public/models/people/fogcatchers/tavo.glb');
const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);

/** Skinned positions of one draw from the bones as they stand (the hand test's own skinning, lib/tavo-pose.mjs). */
function skinNow(D, keep) {
  const M = D.js.map((b, i) => b.matrixWorld.clone().multiply(D.ibm[i]));
  const n = D.P.getCount(), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), dom = new Array(n);
  const p = [0, 0, 0], q = [0, 0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0], v = new THREE.Vector3(), u = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    D.J.getElement(i, j); D.W.getElement(i, w);
    let bw = 0, bj = 0;
    for (let k = 0; k < 4; k++) if (w[k] > bw) { bw = w[k]; bj = j[k]; }
    dom[i] = D.names[bj];
    if (keep && !keep(dom[i])) continue;
    D.P.getElement(i, p); D.N.getElement(i, q);
    let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) {
      if (!w[k]) continue;
      v.set(p[0], p[1], p[2]).applyMatrix4(M[j[k]]); x += v.x * w[k]; y += v.y * w[k]; z += v.z * w[k];
      u.set(q[0], q[1], q[2]).transformDirection(M[j[k]]); nx += u.x * w[k]; ny += u.y * w[k]; nz += u.z * w[k];
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l;
  }
  return { pos, nrm, dom, n, idx: D.idx };
}

test('the twine\'s loose end sways a little with his hand, never flaps, never goes into his skin', async () => {
  const R = await rigOf(GLB, REPO);
  const row = (R.N.chains || []).find((c) => c.key === 'twineEnd');
  assert.ok(row, 'his GLB carries the loose end\'s chain (extras.r5Npc.chains twineEnd)');
  assert.equal(row.parent, 'hand_r', 'the chain rides his right hand');
  const link = R.bones[row.root], tipBone = link.children.find((c) => c.isBone);
  const isHand = (b) => (HAND.test(b) || /^lowerarm/.test(b)) && b.endsWith('_r');
  const isTwine = (b) => b === 'hand_r' || /^dyn_twineEnd/.test(b);
  const rows = [];
  let sway = 0, worst = { mm: 1e9 }, sag = 0, far = 0;
  const handB = R.bones.hand_r;
  for (const clip of ['Walk_Loop', 'Interact', 'Idle_Talking_Loop']) {
    const ch = new PersonChains(R.bones, [row], { worldScale: 1 });
    const mixer = new THREE.AnimationMixer(R.top);
    const dur = R.clipOf('M', clip).duration;
    mixer.clipAction(R.clipOf('M', clip)).play();
    const bindQ = link.quaternion.clone();
    let worstC = 1e9;
    const lo = new THREE.Vector3(1, 1, 1), hi = new THREE.Vector3(-1, -1, -1), d = new THREE.Vector3(), inv = new THREE.Matrix4();
    let off = 0, offN = 0, offMax = 0;
    // (a clip's loop point is a jump of the hand: the frames run within one loop)
    const frames = Math.min(240, Math.floor(dur * 60) - 1);
    for (let f = 0; f < frames; f++) {
      mixer.setTime(f / 60);
      for (const [k, q] of Object.entries(R.N.clips?.hands || {})) if (R.bones[k]) R.bones[k].quaternion.fromArray(q);
      link.quaternion.copy(bindQ);
      R.top.updateMatrixWorld(true);
      // where the hand alone carries the tip (the link at its bind turn), in the hand's frame; then the solve
      inv.copy(handB.matrixWorld).invert();
      const rigid = new THREE.Vector3().setFromMatrixPosition(tipBone.matrixWorld).applyMatrix4(inv);
      ch.dt = 1 / 60;
      ch.update(null);
      R.top.updateMatrixWorld(true);
      const now = new THREE.Vector3().setFromMatrixPosition(tipBone.matrixWorld).applyMatrix4(inv);
      if (f >= 30) { d.subVectors(now, rigid); lo.min(d); hi.max(d); off += d.length(); offN++; offMax = Math.max(offMax, d.length()); }
      if (f >= 30 && f % 6 === 0) {
        const S = skinNow(R.draws.Skin_L0), O = skinNow(R.draws.Outfit_L0, isTwine);
        const patch = skinPatch(S.pos, S.nrm, S.idx, (i) => isHand(S.dom[i]));
        for (let i = 0; i < O.n; i++) {
          if (!/^dyn_twineEnd/.test(O.dom[i])) continue;
          const s = patch.signed(O.pos[i * 3], O.pos[i * 3 + 1], O.pos[i * 3 + 2], 0.05);
          if (s) worstC = Math.min(worstC, s.d);
        }
      }
    }
    mixer.stopAllAction(); mixer.uncacheRoot(R.top);
    link.quaternion.copy(bindQ);
    // its sway: how far the tip ranges against the hand (the diagonal of the box its offsets fill); its mean offset (the sag)
    const swayC = hi.clone().sub(lo).length();
    rows.push({ clip, frames, swayMm: +(swayC * 1000).toFixed(2), offMaxMm: +(offMax * 1000).toFixed(2), meanOffMm: +(off / offN * 1000).toFixed(2), inSkinMm: +(worstC * 1000).toFixed(2) });
    sway = Math.max(sway, swayC); far = Math.max(far, offMax); sag = Math.max(sag, off / offN);
    if (worstC * 1000 < worst.mm) worst = { mm: +(worstC * 1000).toFixed(2), clip };
  }
  report('twine-sway', { rows, swayMaxMm: +(sway * 1000).toFixed(2), offMaxMm: +(far * 1000).toFixed(2), meanOffMaxMm: +(sag * 1000).toFixed(2), deepest: worst, linkMm: +(tipBone.position.length() * 1000).toFixed(1) });
  assert.ok(sway >= 0.0003, `the loose end moves against his hand as he moves (its tip ranges ${(sway * 1000).toFixed(2)} mm against the hand; 0.3 at least)`);
  assert.ok(far <= 0.003, `the loose end only sways, it does not flap (its tip at most ${(far * 1000).toFixed(2)} mm from the hand's own carry; 3 at most)`);
  assert.ok(worst.mm >= -1, `no vertex of the swaying end goes more than 1 mm into his skin (deepest ${worst.mm} mm, ${worst.clip})`);
});
