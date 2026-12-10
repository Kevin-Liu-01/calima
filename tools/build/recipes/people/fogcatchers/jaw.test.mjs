// Elder Tavo's beard follows his jaw (M4 w15): the face rig (src/world/npc/people/face.js) read off his shipped GLB, the way
// the game builds it (bank.js: installFaceGeometry on the near skin, installJawFollow on the near hair and outfit), and the
// follow's weight and offset taken for every vertex of his near hair draw (the beard's strand cards) and near outfit (the
// beard's modelled mass). Node only: no browser, no GPU.
//
// What it holds: enough of each draw follows (the beard, not a few stray vertices); nothing at or above the mouth's line
// moves (his moustache, his cheeks and his wrap stay with the skull); with the mouth fully open (the AA shape's jaw) the
// beard's lowest point drops at least as far as his lower lip does, and not absurdly far.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from '../../lib/human/face.mjs';
import { bindMatrix } from '../../npc/density.mjs';
import { buildFaceRig, jawFollowWeight, jawFollowDelta, JAW_FOLLOW_DEG, FACE_TARGETS } from '../../../../../src/world/npc/people/face.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
const GLB = path.join(REPO, 'public/models/people/fogcatchers/tavo.glb');
const report = (name, o) => console.log(`# ${name}: ${JSON.stringify(o)}`);

/** One near draw in the bind frame: positions, which vertices are rigid on the Head, which lie in the skin's eye patches. */
function readDraw(doc, name) {
  const A = doc.getRoot().getAsset().extras || {};
  const node = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === name);
  assert.ok(node, `${name} is in his GLB`);
  const M = bindMatrix(node);
  const prim = node.getMesh().listPrimitives()[0];
  const Pa = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
  const hi = node.getSkin().listJoints().findIndex((j) => j.getName() === 'Head');
  const info = prim.getMaterial()?.getBaseColorTextureInfo(), X = info?.getExtension?.('KHR_texture_transform');
  const patches = [].concat(A.r5Paint?.layout?.eyePatch || []);
  const n = Pa.getCount(), P = new Float32Array(n * 3), eye = new Uint8Array(n), head = new Uint8Array(n);
  const p = [0, 0, 0], u = [0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    Pa.getElement(i, p);
    for (let r = 0; r < 3; r++) P[i * 3 + r] = M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r];
    J.getElement(i, j); W.getElement(i, w);
    let hw = 0;
    for (let k = 0; k < 4; k++) if (j[k] === hi) hw += w[k];
    if (hw >= 0.5) head[i] = 1;
    if (!head[i] || !U) continue;
    U.getElement(i, u);
    if (X) { const o = X.getOffset(), sc = X.getScale(); u[0] = o[0] + u[0] * sc[0]; u[1] = o[1] + u[1] * sc[1]; }
    if (patches.some((e) => u[0] >= e.x && u[0] <= e.x + e.w && u[1] >= e.y && u[1] <= e.y + e.h)) eye[i] = 1;
  }
  return { P, n, head, eye, index: prim.getIndices().getArray() };
}

test('Tavo\'s beard follows his jaw: its cards and its mass move with the open mouth, nothing above the mouth\'s line moves', async () => {
  const doc = await (await io()).read(GLB);
  const S = readDraw(doc, 'Skin_L0');
  const rig = buildFaceRig(S.P, S.index, S.eye, S.head);
  assert.ok(!rig.error, `his face rig builds (${rig.error})`);
  const J = rig.jaw;
  assert.ok(J, 'the rig gives the jaw');
  // the skin's own lower lip at a full AA, for scale
  const ll = rig.mouth.lowerLip, D = rig.targets[FACE_TARGETS.indexOf('jawAA')];
  const lipMm = Math.hypot(D[ll * 3 + 1], D[ll * 3 + 2]) * 1000;
  const out = { lowerLipDropMm: +lipMm.toFixed(2) };
  for (const name of ['Hair_L0', 'Outfit_L0']) {
    const G = readDraw(doc, name);
    let follow = 0, maxMm = 0, lowY = Infinity, lowMm = 0, aboveMouth = 0;
    for (let i = 0; i < G.n; i++) {
      if (!G.head[i]) continue;
      const p = [G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]], w = jawFollowWeight(J, p);
      if (!w) continue;
      follow++;
      const d = jawFollowDelta(J, p, JAW_FOLLOW_DEG * Math.PI / 180, w), mm = Math.hypot(...d) * 1000;
      maxMm = Math.max(maxMm, mm);
      if (p[1] > J.slitY + 0.0005) aboveMouth++;
      if (p[1] < lowY) { lowY = p[1]; lowMm = mm; }
    }
    out[name] = { follow, maxMm: +maxMm.toFixed(2), lowestPointMm: +lowMm.toFixed(2), aboveMouth };
  }
  report('jaw-follow', out);
  // the beard, not a few vertices: at 7ff05a5f 861 hair and 857 outfit vertices followed (round 2 thins the shell's cards)
  assert.ok(out.Hair_L0.follow >= 500, `only ${out.Hair_L0.follow} hair vertices follow the jaw`);
  assert.ok(out.Outfit_L0.follow >= 500, `only ${out.Outfit_L0.follow} outfit vertices follow the jaw`);
  for (const name of ['Hair_L0', 'Outfit_L0']) {
    assert.equal(out[name].aboveMouth, 0, `${name}: ${out[name].aboveMouth} vertices above the mouth's line follow the jaw`);
    // the beard's lowest point drops at least as far as the lower lip (it hangs further from the hinge), and under 3x it
    assert.ok(out[name].lowestPointMm >= lipMm * 0.95, `${name}: the beard's lowest point drops ${out[name].lowestPointMm} mm, the lip ${lipMm.toFixed(2)} mm`);
    assert.ok(out[name].maxMm <= lipMm * 3, `${name}: a vertex moves ${out[name].maxMm} mm (the lip ${lipMm.toFixed(2)} mm)`);
  }
});

test('jaw follow: the weight is 0 at and above the mouth\'s line and behind the jaw\'s angle, and 1 on the chin', async () => {
  const doc = await (await io()).read(GLB);
  const S = readDraw(doc, 'Skin_L0');
  const J = buildFaceRig(S.P, S.index, S.eye, S.head).jaw;
  const x = J.x0;
  // on the mouth's line and a little above it: still
  assert.equal(jawFollowWeight(J, [x, J.slitY + 0.002, J.menton[1]]), 0);
  // far behind the jaw's angle (the neck, the ear): still
  assert.equal(jawFollowWeight(J, [x, J.slitY - 0.03, J.gonion[1] - 0.03]), 0);
  // on the chin's front, well under the lip: follows fully
  const chin = jawFollowWeight(J, [x, J.menton[0] + 0.005, J.menton[1]]);
  assert.ok(chin > 0.95, `the chin's weight is ${chin}`);
  // and the offset at full open moves the chin down (y falls) and back
  const d = jawFollowDelta(J, [x, J.menton[0], J.menton[1]], JAW_FOLLOW_DEG * Math.PI / 180, 1);
  assert.ok(d[1] < 0, `the chin moves up (${d[1]})`);
  assert.equal(d[0], 0);
});
