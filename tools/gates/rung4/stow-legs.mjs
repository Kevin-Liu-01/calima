/**
 * M4 w0e kit: the Node twin of A-stow-clearance's DODGE leg (tools/gates.r5.melee.mjs): a standing roll (0.82 s, the
 * roll row's own clock, tools/gates/hero-sweep/roll-row.mjs) and on every step the lowest 6 % of each stowed piece (by its
 * bind height) against her calf capsules (calf to foot joint, 0.05 m round) and heel capsules (foot to ball, 0.04 m).
 * Bar (the page row's): >= 0.05 m. Also the same from a jog roll (reported; the page row rolls from standing).
 *   node tools/gates/rung4/stow-legs.mjs [--rung 1..4]
 */
const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const { makeBench, step, reset } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const RUNG = +(flag('--rung') ?? 1);
const R = await makeBench({ melee: true });
if (RUNG > 1) {
  const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1; R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = `pan-${RUNG}`;
}
const { model, an, player: p } = R, b = an.b, V3 = THREE.Vector3;
let km = null; model.traverse((o) => { if (o.isSkinnedMesh && o.userData?.heroPart === 'stowkit') km = o; });
const P = km.geometry.getAttribute('_piece'), pos = km.geometry.getAttribute('position');
const PIECES = { lance: 1, bow: 2, quiver: 4 }, low = {};
for (const [name, bit] of Object.entries(PIECES)) {
  let lo = 9, hi = -9; const ids = [];
  for (let i = 0; i < pos.count; i++) { if ((Math.round(P.getX(i)) & bit) === 0) continue; const y = pos.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  const cut = lo + (hi - lo) * 0.06;
  for (let i = 0; i < pos.count; i++) { if ((Math.round(P.getX(i)) & bit) && pos.getY(i) <= cut) ids.push(i); }
  low[name] = ids;
}
const W = (e) => new V3().setFromMatrixPosition((e.bone || e).matrixWorld);
const segPt = (q, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, q.clone().sub(A).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return A.clone().addScaledVector(ab, t).distanceTo(q); };
const v = new V3();
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
const out = {};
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
      if (pc !== 'lance' && ((R.hero.stow?.hidden ?? 0) & PIECES[pc])) continue;
      for (const id of ids) {
        km.getVertexPosition(id, v); km.localToWorld(v);
        for (const [s, ca, fo, ba] of [['l', b.calfL, b.footL, b.ballL], ['r', b.calfR, b.footR, b.ballR]]) {
          let g = segPt(v, W(ca), W(fo)) - 0.05; if (ba) g = Math.min(g, segPt(v, W(fo), W(ba)) - 0.04);
          if (g < best.gap) best = { gap: +g.toFixed(4), piece: pc, leg: s, k: +k.toFixed(3) };
        }
      }
    }
  }
  p.dodging = false; p.dodgeK = 1;
  out[name] = best;
  console.log(`rung ${RUNG} ${name.padEnd(5)} roll: stowed kit to calf/heel ${best.gap} m (${best.piece}, ${best.leg} leg, k ${best.k}); bar >= 0.05: ${best.gap >= 0.05 ? 'PASS' : 'FAIL'}`);
}
