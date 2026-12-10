/**
 * CALIMA — Elder Tavo posed in Node (people; M4 w16 round 5): his shipped GLB on the people's clip pack, the way the game
 * plays it (PosePlayer: a clip's tracks by bone name, bind for the rest), with his own finger pose written over the clip
 * (src/world/npc/people/person.js handPose, from extras.r5Npc.clips.hands), skinned on the CPU. Shared by the hand tests and
 * the twine fit (fit-twine.mjs). Node only: no browser. Deterministic.
 *
 *   const R = await rig(glbFile, repoRoot)     the GLB, its bones, the clip pack, its near skin and outfit draws
 *   pose(R, clipName, t)                       { Skin_L0, Outfit_L0 }: skinned positions, normals, each vertex's main bone
 *   rollNow(R)                                 the roll of twine in his right fist, posed: dist(x, y, z), r
 *   handMatrix(R, bone)                        a bone's skinning matrix now (posed world times inverse bind)
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import * as THREE from 'three';
import { io } from '../../../lib/human/face.mjs';
import { threeTree, readClipPack } from '../../../npc/lib/clips.mjs';
import { gripCylinder, GRIP_R } from './tavo-hands.mjs';

export const HAND = /^(hand|thumb|index|middle|ring|pinky)_/;
/** The people staging (tools/frames/stagings/people.mjs): the idle clip at offset 0.25, then 600 ms. */
export const STAGED = { clip: 'Idle_Loop', frac: 0.25, plus: 0.6 };
/** The clips he plays. */
export const CLIPS = ['Idle_Loop', 'Idle_Talking_Loop', 'Interact', 'Walk_Loop'];

export async function rig(GLB, REPO) {
  const doc = await (await io()).read(GLB);
  const N = doc.getRoot().getAsset().extras.r5Npc;
  const { top, map } = threeTree(doc);
  const bones = {};
  top.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const clipOf = await readClipPack(path.join(REPO, 'public/models/npc/npc-clips.glb'));
  const joints = doc.getRoot().listSkins()[0].listJoints();
  const draws = {};
  for (const name of ['Skin_L0', 'Outfit_L0']) {
    const node = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === name);
    const skin = node.getSkin(), js = skin.listJoints(), ibm = skin.getInverseBindMatrices();
    const prim = node.getMesh().listPrimitives()[0];
    draws[name] = {
      js: js.map((j) => map.get(j)), names: js.map((j) => j.getName()), ibm: js.map((_, i) => new THREE.Matrix4().fromArray(ibm.getElement(i, new Array(16)))),
      P: prim.getAttribute('POSITION'), N: prim.getAttribute('NORMAL'), J: prim.getAttribute('JOINTS_0'), W: prim.getAttribute('WEIGHTS_0'),
      idx: prim.getIndices().getArray(),
    };
  }
  return { doc, N, top, bones, clipOf, joints, draws };
}

/** Pose at a clip's time, the hands written over it; returns skinned positions and each vertex's main bone, per draw. */
export function pose(R, clipName, t) {
  const clip = R.clipOf('M', clipName);
  assert.ok(clip, `${clipName} is in the pack`);
  const mixer = new THREE.AnimationMixer(R.top);
  mixer.clipAction(clip).play();
  mixer.setTime(t % clip.duration);
  for (const [k, q] of Object.entries(R.N.clips?.hands || {})) if (R.bones[k]) R.bones[k].quaternion.fromArray(q);
  R.top.updateMatrixWorld(true);
  const out = {};
  for (const [name, D] of Object.entries(R.draws)) {
    const M = D.js.map((b, i) => b.matrixWorld.clone().multiply(D.ibm[i]));
    const n = D.P.getCount(), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), dom = new Array(n);
    const p = [0, 0, 0], q = [0, 0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0], v = new THREE.Vector3(), u = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      D.P.getElement(i, p); D.N.getElement(i, q); D.J.getElement(i, j); D.W.getElement(i, w);
      let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0, bw = 0, bj = 0;
      for (let k = 0; k < 4; k++) {
        if (!w[k]) continue;
        v.set(p[0], p[1], p[2]).applyMatrix4(M[j[k]]); x += v.x * w[k]; y += v.y * w[k]; z += v.z * w[k];
        u.set(q[0], q[1], q[2]).transformDirection(M[j[k]]); nx += u.x * w[k]; ny += u.y * w[k]; nz += u.z * w[k];
        if (w[k] > bw) { bw = w[k]; bj = j[k]; }
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l; dom[i] = D.names[bj];
    }
    out[name] = { pos, nrm, dom, n, idx: D.idx };
  }
  mixer.stopAllAction(); mixer.uncacheRoot(R.top);
  return out;
}

/** The roll in the posed world: its axis line, radius and half-length, from the grip's bind place carried by hand_r. */
export function rollNow(R) {
  const G = gripCylinder(R.joints, 'r', GRIP_R.roll);
  const hb = R.joints.find((j) => j.getName() === 'hand_r');
  const M = R.bones.hand_r.matrixWorld.clone().multiply(new THREE.Matrix4().fromArray(hb.getWorldMatrix()).invert());
  const s = Math.hypot(M.elements[0], M.elements[1], M.elements[2]);
  const c = G.c.clone().applyMatrix4(M), a = G.axis.clone().transformDirection(M);
  // the roll is 0.1 m long in the bind frame (twineRoll's h 0.05 each way); its ends are domed: the last 8 mm narrower
  const half = 0.05 * s, r = G.r * s;
  const dist = (x, y, z) => { const d = new THREE.Vector3(x - c.x, y - c.y, z - c.z); const t = Math.max(-half, Math.min(half, d.dot(a))); return d.sub(a.clone().multiplyScalar(t)).length() - r * (Math.abs(d.dot(a)) > half - 0.008 * s ? 0.9 : 1); };
  return { dist, r };
}


/** A bone's skinning matrix now: its posed world matrix times the inverse of its bind world matrix. */
export function handMatrix(R, bone) {
  const hb = R.joints.find((j) => j.getName() === bone);
  return R.bones[bone].matrixWorld.clone().multiply(new THREE.Matrix4().fromArray(hb.getWorldMatrix()).invert());
}
