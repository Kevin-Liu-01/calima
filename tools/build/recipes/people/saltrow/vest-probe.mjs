/**
 * Guild Matron Ansel's robe-vest against her shirt, posed (people; M4 wave 22, a probe: it grades nothing).
 *
 *   node tools/build/recipes/people/saltrow/vest-probe.mjs [--glb <file>] [--json]
 *
 * Filmed at c8e24242 beside Brea (F20-face, F20-profile, F20-front), her oatmeal robe-vest did not show above the belt at
 * all: the salt-white shirt covered her chest and shoulders, and the vest's orchil front band showed only as torn scraps
 * where it came through. This reads it in Node, on the shipped GLB posed in the people's clip pack (as hands.test.mjs poses
 * her, skinned on the CPU): the outfit's vertices are told apart by where they sit on her sheet (the vest's island, the
 * shirt's island, the vest band's trim cell), and every vest and band vertex above the belt is set against the shirt's
 * surface under it (its nearest shirt vertex, signed by that vertex's normal: below 0 the vest is inside the shirt there,
 * the shirt drawn over it). Per clip and clip time: the share of the vest's vertices inside the shirt, how deep the deepest
 * is, and the same for the band. Node only: no browser.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { io } from '../../lib/human/face.mjs';
import { threeTree, readClipPack } from '../../npc/lib/clips.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const GLB = arg('--glb', path.join(REPO, 'public/models/npc/guild-matron.glb'));
/** where her sheet keeps each piece (u, v of the 1024 sheet; matron.mjs packAtlas lays them out, the trim band below 0.78) */
const ISLAND = {
  shirt: (u, v) => u < 0.415 && v < 0.168,
  vest: (u, v) => u > 0.41 && u < 0.915 && v < 0.135,
  band: (u, v) => v > 0.83 && v < 0.88 && u > 0.7 && u < 0.86,
};
export const CLIPS = [['Idle_FoldArms_Loop', [0, 0.25, 0.5, 0.75]], ['Idle_Loop', [0.25, 0.75]], ['Interact', [0.25, 0.75]], ['Idle_Talking_Loop', [0.25, 0.75]], ['Walk_Formal_Loop', [0, 0.25, 0.5, 0.75]]];

export async function rig(glb = GLB) {
  const doc = await (await io()).read(glb);
  const N = doc.getRoot().getAsset().extras.r5Npc;
  const { top, map } = threeTree(doc);
  const bones = {};
  top.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const clipOf = await readClipPack(path.join(REPO, 'public/models/npc/npc-clips.glb'));
  const node = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === 'Outfit_L0');
  const skin = node.getSkin(), js = skin.listJoints(), ibm = skin.getInverseBindMatrices(), prim = node.getMesh().listPrimitives()[0];
  const D = { js: js.map((j) => map.get(j)), ibm: js.map((_, i) => new THREE.Matrix4().fromArray(ibm.getElement(i, new Array(16)))), P: prim.getAttribute('POSITION'), N: prim.getAttribute('NORMAL'), J: prim.getAttribute('JOINTS_0'), W: prim.getAttribute('WEIGHTS_0'), UV: prim.getAttribute('TEXCOORD_0') };
  const kind = new Array(D.P.getCount()).fill(null), uv = [0, 0];
  for (let i = 0; i < kind.length; i++) {
    D.UV.getElement(i, uv);
    for (const [k, f] of Object.entries(ISLAND)) if (f(uv[0], uv[1])) { kind[i] = k; break; }
  }
  const R = { N, top, bones, clipOf, D, kind, idx: prim.getIndices()?.getArray() || [], hands: N.clips?.handsBy || {} };
  // (the positions are quantized; the skin's inverse binds carry the scale) the rest pose, skinned, is the bind; above the
  // belt only (the vest's skirt and the shirt's tail are under the girdle): her waist at about 0.62 of her rest height
  const B = skinAll(R);
  let y0 = 9, y1 = -9;
  for (let i = 0; i < kind.length; i++) { y0 = Math.min(y0, B.pos[i * 3 + 1]); y1 = Math.max(y1, B.pos[i * 3 + 1]); }
  R.bind = B; R.belt = y0 + 0.69 * (y1 - y0);
  for (let i = 0; i < kind.length; i++) if (kind[i] && B.pos[i * 3 + 1] < R.belt) kind[i] = null;
  return R;
}

function skinAll(R) {
  R.top.updateMatrixWorld(true);
  const { D } = R, M = D.js.map((b, i) => b.matrixWorld.clone().multiply(D.ibm[i]));
  const n = D.P.getCount(), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  const p = [0, 0, 0], q = [0, 0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0], v = new THREE.Vector3(), u = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (!R.kind[i]) continue;
    D.P.getElement(i, p); D.N.getElement(i, q); D.J.getElement(i, j); D.W.getElement(i, w);
    let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) {
      if (!w[k]) continue;
      v.set(p[0], p[1], p[2]).applyMatrix4(M[j[k]]); x += v.x * w[k]; y += v.y * w[k]; z += v.z * w[k];
      u.set(q[0], q[1], q[2]).transformDirection(M[j[k]]); nx += u.x * w[k]; ny += u.y * w[k]; nz += u.z * w[k];
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l;
  }
  return { pos, nrm };
}

export function pose(R, clipName, frac) {
  const clip = R.clipOf('F', clipName);
  const mixer = new THREE.AnimationMixer(R.top);
  mixer.clipAction(clip).play();
  mixer.setTime(frac * clip.duration);
  for (const [k, q] of Object.entries(R.hands[clipName] || {})) if (R.bones[k]) R.bones[k].quaternion.fromArray(q);
  const P = skinAll(R);
  mixer.stopAllAction(); mixer.uncacheRoot(R.top);
  return P;
}

/** each vest (and band) vertex against the shirt under it: signed mm by the nearest shirt vertex's normal */
export function read(R, P) {
  const sh = [];
  for (let i = 0; i < R.kind.length; i++) if (R.kind[i] === 'shirt') sh.push(i);
  const out = {};
  for (const k of ['vest', 'band']) {
    let n = 0, inside = 0, worst = 0;
    for (let i = 0; i < R.kind.length; i++) {
      if (R.kind[i] !== k) continue;
      let best = 1e9, sd = 0;
      for (const s of sh) {
        const dx = P.pos[i * 3] - P.pos[s * 3], dy = P.pos[i * 3 + 1] - P.pos[s * 3 + 1], dz = P.pos[i * 3 + 2] - P.pos[s * 3 + 2], d = dx * dx + dy * dy + dz * dz;
        if (d < best) { best = d; sd = dx * P.nrm[s * 3] + dy * P.nrm[s * 3 + 1] + dz * P.nrm[s * 3 + 2]; }
      }
      // only where the shirt is under it (its nearest shirt vertex within 30 mm)
      if (best > 0.03 * 0.03) continue;
      n++;
      if (sd < -0.0005) inside++;
      worst = Math.min(worst, sd);
    }
    out[k] = { n, insidePct: +(100 * inside / Math.max(1, n)).toFixed(1), worstMm: +(worst * 1000).toFixed(1) };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const R = await rig();
  const counts = Object.fromEntries(['shirt', 'vest', 'band'].map((k) => [k, R.kind.filter((q) => q === k).length]));
  const rows = [];
  for (const [clip, fr] of CLIPS) for (const f of fr) rows.push({ clip, f, ...read(R, pose(R, clip, f)) });
  const bind = read(R, R.bind);
  if (process.argv.includes('--json')) console.log(JSON.stringify({ glb: GLB, counts, bind, rows }));
  else {
    console.log(`${path.relative(REPO, GLB)}: vertices above the belt: shirt ${counts.shirt}, vest ${counts.vest}, band ${counts.band}`);
    console.log(`bind pose: vest ${bind.vest.insidePct} % inside the shirt (worst ${bind.vest.worstMm} mm), band ${bind.band.insidePct} % (worst ${bind.band.worstMm} mm)`);
    for (const r of rows) console.log(`${r.clip.padEnd(20)} ${r.f.toFixed(2)}  vest ${String(r.vest.insidePct).padStart(5)} % inside (worst ${r.vest.worstMm} mm, of ${r.vest.n})   band ${String(r.band.insidePct).padStart(5)} % (worst ${r.band.worstMm} mm, of ${r.band.n})`);
  }
}
