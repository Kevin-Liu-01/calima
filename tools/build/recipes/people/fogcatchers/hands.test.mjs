// Elder Tavo's hands over his clips (M4 w15 round 3): his shipped GLB posed in Node on the people's clip pack, the way the
// game plays it (PosePlayer: a clip's tracks by bone name, bind for the rest), with his own finger pose written over the clip
// (src/world/npc/people/person.js handPose, from extras.r5Npc.clips.hands), skinned on the CPU. Node only: no browser.
//
// What it holds: his left hand never closes into a pinch round empty air (filmed at 68dbd271: the idle clip held the thumb's
// tip 12 mm off the index finger); his right hand is closed round the roll of twine it carries (every finger's end pad and
// the thumb's on it, nothing of the hand inside it); the roll stays out of his clothes in the clips he plays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { io } from '../../lib/human/face.mjs';
import { threeTree, readClipPack } from '../../npc/lib/clips.mjs';
import { gripCylinder, GRIP_R } from './lib/tavo-hands.mjs';
import { skinPatch } from './lib/skin-depth.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
// (TAVO_GLB: a GLB built elsewhere, e.g. into a scratch root, checked before it is shipped)
const GLB = process.env.TAVO_GLB || path.join(REPO, 'public/models/people/fogcatchers/tavo.glb');
const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);
const HAND = /^(hand|thumb|index|middle|ring|pinky)_/;

async function rig() {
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
function pose(R, clipName, t) {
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
function rollNow(R) {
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

const STAGED = { clip: 'Idle_Loop', frac: 0.25, plus: 0.6 };   // tools/frames/stagings/people.mjs: offset 0.25, then 600 ms

test('Tavo\'s left hand is relaxed and open, never a pinch round empty air', async () => {
  const R = await rig();
  assert.ok(R.N.clips?.hands, 'his GLB carries his own finger pose (extras.r5Npc.clips.hands)');
  const rows = [];
  for (const c of ['Idle_Loop', 'Idle_Talking_Loop', 'Interact', 'Walk_Loop']) for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const P = pose(R, c, f * R.clipOf('M', c).duration), S = P.Skin_L0;
    const th = [], ix = [];
    for (let i = 0; i < S.n; i++) { if (S.dom[i] === 'thumb_03_l') th.push(i); else if (/^index_0[23]_l$/.test(S.dom[i])) ix.push(i); }
    let m = 1e9;
    for (const a of th) for (const b of ix) m = Math.min(m, Math.hypot(S.pos[a * 3] - S.pos[b * 3], S.pos[a * 3 + 1] - S.pos[b * 3 + 1], S.pos[a * 3 + 2] - S.pos[b * 3 + 2]));
    rows.push({ c, f, mm: +(m * 1000).toFixed(1) });
  }
  const worst = rows.reduce((a, b) => (b.mm < a.mm ? b : a));
  report('left-hand', { thumbTipToIndexMm: worst, samples: rows.length });
  // (the idle clip's own pinch: 11.9 mm; a relaxed hand's thumb lies beside the index finger's root, well clear of its end)
  assert.ok(worst.mm >= 25, `his left thumb's tip stays 25 mm or more off the index finger's two outer bones (worst ${worst.mm} mm, ${worst.c} ${worst.f})`);
});

test('Tavo\'s right hand closes round his roll of twine: every finger\'s end and the thumb on it, none in it', async () => {
  const R = await rig();
  const dur = R.clipOf('M', STAGED.clip).duration;
  const P = pose(R, STAGED.clip, STAGED.frac * dur + STAGED.plus), S = P.Skin_L0, roll = rollNow(R);
  const near = {};
  let inside = 0, deep = 0;
  for (let i = 0; i < S.n; i++) {
    const b = S.dom[i];
    if (!HAND.test(b) || !b.endsWith('_r')) continue;
    const d = roll.dist(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]);
    if (d < -0.001) { inside++; deep = Math.max(deep, -d); }
    if (/_0[23]_r$/.test(b)) near[b] = Math.min(near[b] ?? 1e9, d);
  }
  const mm = Object.fromEntries(Object.entries(near).map(([k, v]) => [k, +(v * 1000).toFixed(1)]));
  report('right-hand-grip', { pads: mm, handVertsInsideRoll: inside, deepestMm: +(deep * 1000).toFixed(1), rollRadiusMm: +(roll.r * 1000).toFixed(1) });
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) assert.ok(mm[`${f}_03_r`] <= 3, `${f}'s end pad is on the roll (${mm[`${f}_03_r`]} mm off; 3 at most)`);
  assert.ok(deep <= 0.0015, `nothing of his hand goes into the roll more than 1.5 mm (${(deep * 1000).toFixed(1)} mm)`);
});

test('the roll of twine stays out of his clothes in the clips he plays', async () => {
  const R = await rig();
  const rows = [];
  for (const c of ['Idle_Loop', 'Idle_Talking_Loop', 'Interact', 'Walk_Loop']) for (const f of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
    const P = pose(R, c, f * R.clipOf('M', c).duration), O = P.Outfit_L0, roll = rollNow(R);
    let m = 1e9;
    for (let i = 0; i < O.n; i++) { if (HAND.test(O.dom[i])) continue; m = Math.min(m, roll.dist(O.pos[i * 3], O.pos[i * 3 + 1], O.pos[i * 3 + 2])); }
    rows.push({ c, f, mm: +(m * 1000).toFixed(1) });
  }
  const worst = rows.reduce((a, b) => (b.mm < a.mm ? b : a));
  report('roll-clear', { worst, samples: rows.length });
  // (his clothes are a layer of cloth over his thigh: a touch is a touch, not a cut through)
  assert.ok(worst.mm >= -2, `the roll is never more than 2 mm into his clothes (worst ${worst.mm} mm, ${worst.c} ${worst.f})`);
});

// (M4 w16, round 4) The twine wound on his right hand: filmed at 979e8970 (F77-hands) it still went into the skin on the
// thumb's side; the round 3 fix counted 24 of about 480 twine vertices behind the skin at the staged idle, the deepest
// 13.6 mm. The turns are rigid on the hand bone while the flesh at the thumb's root and the little finger's side moves with
// the thumb and fingers. On the GLB of 48f5543a this measure gives 12.9 mm (the turns through his thumb's root); at 979e8970
// 2.2 mm, where the twine's end runs from the last turn under his palm toward the roll. Measured here as the signed distance from each twine vertex to the posed skin of his right hand
// (its nearest point on the hand's triangles, signed by the skin's own normal there), over the four clips he plays.
test('the twine wound on his right hand lies on his skin, never into it', async () => {
  const R = await rig();
  // his right hand and forearm (the turns nearest the wrist lie by the forearm's flesh)
  const isHand = (b) => (HAND.test(b) || /^lowerarm/.test(b)) && b.endsWith('_r');
  const rows = [];
  let worst = { mm: 1e9 }, under = 0, twineN = 0;
  for (const c of ['Idle_Loop', 'Idle_Talking_Loop', 'Interact', 'Walk_Loop']) for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const t = f * R.clipOf('M', c).duration;
    const P = pose(R, c, t), S = P.Skin_L0, O = P.Outfit_L0, roll = rollNow(R);
    const patch = skinPatch(S.pos, S.nrm, S.idx, (i) => isHand(S.dom[i]));
    let m = 1e9, n = 0, u = 0;
    for (let i = 0; i < O.n; i++) {
      if (O.dom[i] !== 'hand_r') continue;
      const x = O.pos[i * 3], y = O.pos[i * 3 + 1], z = O.pos[i * 3 + 2];
      // the roll itself (its surface, under his finger pads) and the twine's end inside it are not the twine on his skin
      if (roll.dist(x, y, z) < 0.0015) continue;
      const s = patch.signed(x, y, z, 0.03);
      if (!s) continue;
      n++;
      if (s.d < -0.001) u++;
      m = Math.min(m, s.d);
    }
    twineN = Math.max(twineN, n);
    rows.push({ c, f, mm: +(m * 1000).toFixed(1), under: u });
    if (m * 1000 < worst.mm) worst = { c, f, mm: +(m * 1000).toFixed(1), under: u, of: n };
    under = Math.max(under, u);
  }
  report('twine-in-skin', { worst, mostUnder: under, twineVerts: twineN, samples: rows.length });
  assert.ok(twineN >= 300, `the wound twine is found on his hand (${twineN} vertices)`);
  // (a turn pulled tight sits on the skin: a millimetre into it is the skin giving, not a cut)
  assert.ok(worst.mm >= -1, `no twine vertex is more than 1 mm inside his skin (worst ${worst.mm} mm, ${worst.c} ${worst.f}, ${worst.under} of ${worst.of} under)`);
});
