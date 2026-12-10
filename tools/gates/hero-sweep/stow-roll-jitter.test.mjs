// (M4 w17, the blind judge's FIX LIST 5) A-stow-clearance's dodge leg in Node with the page's uneven steps: Node
// rung4/stow-legs.mjs --rung 1 --legs --jitter 0.4 read the stand roll's quiver 0.0199 m from her right calf/heel capsule
// at the roll's first frame (bar 0.05; 0.0606 with even steps). On that frame the quiver is caught between her right leg
// and her clothes, and the roll's leg guard (kitClear.js _offLegs) only took short steps that kept her clothes as far as
// they were. Now, nearer than LEG_DEEP, it takes the full steps and may bring her clothes to LEG_DEEP_FLOOR (4 mm).
// Here: the same standing roll and roll from a jog, steps of 1/60 s times [0.6, 1] (the bench's --jitter 0.4 stream, every
// 23rd a half step), each piece's lowest 6 % against her calf (calf to foot, 0.05 m round) and heel (foot to ball, 0.04 m)
// capsules on every step. Bar: >= 0.05 m.
// Browser-free: node --test tools/gates/hero-sweep/stow-roll-jitter.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.BENCH_JITTER = '0.4';
const { makeBench, step, reset } = await import('./bench.mjs');
const { THREE } = await import('./load.mjs');

const BAR = 0.05;

test('the stowed kit keeps 0.05 m off her calves and heels through a standing roll and a jog roll, on uneven steps', { timeout: 600000 }, async () => {
  const R = await makeBench({ melee: true });
  const { model, an, player: p } = R, b = an.b, V3 = THREE.Vector3;
  let km = null; model.traverse((o) => { if (o.isSkinnedMesh && o.userData?.heroPart === 'stowkit') km = o; });
  const P = km.geometry.getAttribute('_piece'), pos = km.geometry.getAttribute('position');
  const low = {};
  for (const [name, bit] of Object.entries({ lance: 1, bow: 2, quiver: 4 })) {
    let lo = 9, hi = -9; const ids = [];
    for (let i = 0; i < pos.count; i++) { if ((Math.round(P.getX(i)) & bit) === 0) continue; const y = pos.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    for (let i = 0; i < pos.count; i++) if ((Math.round(P.getX(i)) & bit) && pos.getY(i) <= lo + (hi - lo) * 0.06) ids.push(i);
    low[name] = ids;
  }
  const W = (e) => new V3().setFromMatrixPosition((e.bone || e).matrixWorld);
  const segPt = (q, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, q.clone().sub(A).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return A.clone().addScaledVector(ab, t).distanceTo(q); };
  const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
  const v = new V3(), bad = [];
  for (const [name, speed] of [['stand', 0], ['jog', 5]]) {
    reset(R); for (let i = 0; i < 40; i++) step(R);
    for (let i = 0; i < 45; i++) { fwd(speed); step(R); }
    const N = Math.round(0.82 * 60); let prog = an.rollProgress(0), best = { gap: 9 };
    p.dodging = true;
    for (let i = 0; i <= N; i++) {
      const k = i / N; p.dodgeK = k;
      const pr = an.rollProgress(k), d = Math.max(0, pr - prog) * 3.4; prog = pr; fwd(d * 60);
      step(R); model.updateMatrixWorld(true);
      for (const [pc, ids] of Object.entries(low)) {
        for (const id of ids) {
          km.getVertexPosition(id, v); km.localToWorld(v);
          for (const [ca, fo, ba] of [[b.calfL, b.footL, b.ballL], [b.calfR, b.footR, b.ballR]]) {
            let g = segPt(v, W(ca), W(fo)) - 0.05; if (ba) g = Math.min(g, segPt(v, W(fo), W(ba)) - 0.04);
            if (g < best.gap) best = { gap: g, piece: pc, k };
          }
        }
      }
    }
    p.dodging = false; p.dodgeK = 1;
    if (!(best.gap >= BAR)) bad.push(`${name} roll: the ${best.piece} ${best.gap.toFixed(4)} m from a calf/heel at k ${best.k.toFixed(3)} (bar ${BAR})`);
  }
  assert.deepEqual(bad, []);
});
