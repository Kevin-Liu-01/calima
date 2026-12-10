// Guild Matron Ansel's hands in her fold-armed idle (M4 wave 18 fix round; the judge at 1b98a071, F20-front: "her hands lie
// flat as paddles on her forearms instead of holding them"). Her shipped GLB posed in Node on the people's clip pack (the clip's
// tracks by bone name, bind for the rest), her own fingers for that clip written over it (src/world/npc/people/person.js
// handBy, from extras.r5Npc.clips.handsBy), skinned on the CPU. Node only: no browser.
//
// What it holds: her right hand, on her left upper arm, holds it: each finger's end is on the sleeve (its nearest point on the
// other arm's skin or sleeve, signed by that vertex's normal), not standing off it as a straight finger does, and not deep in it;
// the pose is for that clip only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { io } from '../../lib/human/face.mjs';
import { threeTree, readClipPack } from '../../npc/lib/clips.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const GLB = process.env.ANSEL_GLB || path.join(REPO, 'public/models/npc/guild-matron.glb');
const CLIP = 'Idle_FoldArms_Loop';
const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);

async function rig() {
  const doc = await (await io()).read(GLB);
  const N = doc.getRoot().getAsset().extras.r5Npc;
  const { top, map } = threeTree(doc);
  const bones = {};
  top.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const clipOf = await readClipPack(path.join(REPO, 'public/models/npc/npc-clips.glb'));
  const draws = {};
  for (const name of ['Skin_L0', 'Outfit_L0']) {
    const node = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === name);
    const skin = node.getSkin(), js = skin.listJoints(), ibm = skin.getInverseBindMatrices(), prim = node.getMesh().listPrimitives()[0];
    draws[name] = { js: js.map((j) => map.get(j)), names: js.map((j) => j.getName()), ibm: js.map((_, i) => new THREE.Matrix4().fromArray(ibm.getElement(i, new Array(16)))), P: prim.getAttribute('POSITION'), N: prim.getAttribute('NORMAL'), J: prim.getAttribute('JOINTS_0'), W: prim.getAttribute('WEIGHTS_0') };
  }
  return { N, top, bones, clipOf, draws, sex: N.sex || 'F' };
}

function pose(R, frac, hands) {
  const clip = R.clipOf('F', CLIP);
  const mixer = new THREE.AnimationMixer(R.top);
  mixer.clipAction(clip).play();
  mixer.setTime(frac * clip.duration);
  for (const [k, q] of Object.entries(hands || {})) if (R.bones[k]) R.bones[k].quaternion.fromArray(q);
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
    out[name] = { pos, nrm, dom, n };
  }
  mixer.stopAllAction(); mixer.uncacheRoot(R.top);
  return out;
}

/** each finger's end (its third bone and tip) against the other arm's skin and sleeve: the nearest vertex, signed by its normal (mm) */
function fingerEnds(P, s) {
  const o = s === 'l' ? 'r' : 'l';
  const other = new RegExp(`^(upperarm|lowerarm|upperarm_twist_0[12]|lowerarm_twist_0[12])_${o}$`);
  const surf = [];
  for (const name of ['Skin_L0', 'Outfit_L0']) { const D = P[name]; for (let i = 0; i < D.n; i++) if (other.test(D.dom[i])) surf.push(i, name === 'Skin_L0' ? 0 : 1); }
  const S = P.Skin_L0, res = {};
  for (let i = 0; i < S.n; i++) {
    const m = new RegExp(`^(index|middle|ring|pinky)_0[34](_leaf)?_${s}$`).exec(S.dom[i]);
    if (!m) continue;
    let best = 1e9, sd = 0;
    for (let k = 0; k < surf.length; k += 2) {
      const D = surf[k + 1] ? P.Outfit_L0 : P.Skin_L0, j = surf[k];
      const dx = S.pos[i * 3] - D.pos[j * 3], dy = S.pos[i * 3 + 1] - D.pos[j * 3 + 1], dz = S.pos[i * 3 + 2] - D.pos[j * 3 + 2], d = dx * dx + dy * dy + dz * dz;
      if (d < best) { best = d; sd = dx * D.nrm[j * 3] + dy * D.nrm[j * 3 + 1] + dz * D.nrm[j * 3 + 2]; }
    }
    res[m[1]] = Math.min(res[m[1]] ?? 1e9, sd);
  }
  return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, +(v * 1000).toFixed(1)]));
}

test('Ansel\'s right hand holds her left arm in her fold-armed idle: every finger\'s end on the sleeve, none standing off it', async () => {
  const R = await rig();
  const HB = R.N.clips?.handsBy?.[CLIP];
  assert.ok(HB, 'her GLB carries her own fingers for the fold-armed idle (extras.r5Npc.clips.handsBy)');
  assert.ok(!R.N.clips?.hands, 'no finger pose over every clip: her walk and her talk keep the clip\'s own hands');
  const rows = [];
  for (const frac of [0.25, 0.5, 0.75]) {
    // (the clip's own fingers, for the record: straight and sunk 15-50 mm into the sleeve, so only the back of the hand shows)
    rows.push({ frac, own: fingerEnds(pose(R, frac, HB), 'r'), clip: fingerEnds(pose(R, frac, {}), 'r') });
  }
  report('right-hand-hold', rows);
  for (const r of rows) for (const f of ['index', 'middle', 'ring', 'pinky']) {
    // on the sleeve: the end's nearest point is no more than 4 mm off it (her bind's straight finger stands 20-90 mm off) ...
    assert.ok(r.own[f] <= 4, `${f}'s end is on her sleeve at ${r.frac} (${r.own[f]} mm off; 4 at most)`);
    // ... and pressed into the soft cloth no deeper than 12 mm (the clip sinks the hand most at mid-loop)
    assert.ok(r.own[f] >= -12, `${f}'s end goes no more than 12 mm into her sleeve at ${r.frac} (${r.own[f]} mm)`);
  }
});
