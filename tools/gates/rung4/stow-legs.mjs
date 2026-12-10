/**
 * M4 w0e kit: the Node twin of A-stow-clearance's DODGE leg (tools/gates.r5.melee.mjs): a standing roll (0.82 s, the
 * roll row's own clock, tools/gates/hero-sweep/roll-row.mjs) and on every step the lowest 6 % of each stowed piece (by its
 * bind height) against her calf capsules (calf to foot joint, 0.05 m round) and heel capsules (foot to ball, 0.04 m).
 * Bar (the page row's): >= 0.05 m. Also the same from a jog roll (reported; the page row rolls from standing).
 *   node tools/gates/rung4/stow-legs.mjs [--rung 1..4] [--legs [--jitter k]] [--qturn a,b] [--qseat x,y,z]
 * (M4 w17) --legs adds the row's other legs, the sprint, crouch and crouch walk, and the ground under the crouched kit.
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
/* (probes: --qturn a,b the quiver's seat turn about her X and Z, rad; --qseat x,y,z its seat, m, her frame) */
if (flag('--qturn')) { const t = flag('--qturn').split(',').map(Number); R.hero.kit._qSeatTurn[0] = t[0]; R.hero.kit._qSeatTurn[1] = t[1]; }
if (flag('--qseat')) R.hero.kit._qSeat.fromArray(flag('--qseat').split(',').map(Number));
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

/* (M4 w17, A-stow-clearance's other legs: on the Starter page at 47b1a0d2 the quiver came 0.034 m from a calf/heel capsule
 *  at a sprint, the lance 0.020 m in the crouch walk, and the quiver's foot 0.042 m over the terrain crouched (bars 0.05).
 *  --legs: a 4 s sprint, 0.6 s crouched still, a 2 s crouch walk, as the page row runs them, the same reads; the ground
 *  is flat at 0. --jitter k: steps of 1/60 s times [1 - k, 1], as the page's) */
if (args.includes('--legs')) {
  const SP = { sprint: 6.8, crouchWalk: 1.4 };
  const J = +(flag('--jitter') ?? 0); let js = 0x2468ace >>> 0;
  const dt = () => { if (!J) return 1 / 60; js = (Math.imul(js, 1103515245) + 12345) >>> 0; return (1 - J * js / 4294967296) / 60; };
  const read = (best, tag) => {
    model.updateMatrixWorld(true);
    for (const [pc, ids] of Object.entries(low)) {
      if (pc !== 'lance' && ((R.hero.kit?.hidden ?? 0) & PIECES[pc])) continue;
      for (const id of ids) {
        km.getVertexPosition(id, v); km.localToWorld(v);
        if (/crouch/.test(tag) && v.y < best.ground) { best.ground = +v.y.toFixed(4); best.groundPiece = pc; }
        for (const [s, ca, fo, ba] of [['l', b.calfL, b.footL, b.ballL], ['r', b.calfR, b.footR, b.ballR]]) {
          const gc = segPt(v, W(ca), W(fo)) - 0.05, gh = ba ? segPt(v, W(fo), W(ba)) - 0.04 : 9, g = Math.min(gc, gh);
          if (g < best.gap) Object.assign(best, { gap: +g.toFixed(4), piece: pc, leg: s, at: best.n, seg: gc <= gh ? 'calf' : 'heel', where: model.worldToLocal(v.clone()).toArray().map((q) => +q.toFixed(3)) });
        }
      }
    }
    best.n++;
  };
  reset(R); for (let i = 0; i < 40; i++) step(R);
  const legs = {};
  { const best = legs.sprint = { gap: 9, ground: 9, n: 0 }; p.sprinting = true;
    for (let i = 0; i < 48; i++) { fwd(SP.sprint); step(R, dt()); }
    for (let i = 0; i < 240; i++) { fwd(SP.sprint); step(R, dt()); read(best, 'sprint'); }
    p.sprinting = false; fwd(0); for (let i = 0; i < 30; i++) step(R, dt()); }
  p.crouching = true;
  { const best = legs.crouch = { gap: 9, ground: 9, n: 0 }; for (let i = 0; i < 30; i++) step(R, dt()); for (let i = 0; i < 36; i++) { step(R, dt()); read(best, 'crouch'); } }
  { const best = legs.crouchWalk = { gap: 9, ground: 9, n: 0 }; for (let i = 0; i < 24; i++) { fwd(SP.crouchWalk); step(R, dt()); }
    for (let i = 0; i < 120; i++) { fwd(SP.crouchWalk); step(R, dt()); read(best, 'crouchWalk'); } }
  p.crouching = false; fwd(0);
  /* (the page's dodge leg comes 0.4 s after the crouch walk, standing: a standing roll from that state, 0.82 s, read
   *  through its 0.8 s) */
  for (let i = 0; i < 24; i++) step(R, dt());
  { const best = legs.dodge = { gap: 9, ground: 9, n: 0 }, N = Math.round(0.82 * 60); let prog = an.rollProgress(0);
    p.dodging = true;
    for (let i = 0; i <= N; i++) { const k = i / N; p.dodgeK = k; const pr = an.rollProgress(k), d = Math.max(0, pr - prog) * 3.4; prog = pr; fwd(d * 60); step(R, dt()); read(best, 'dodge'); }
    p.dodging = false; p.dodgeK = 1; fwd(0); }
  for (const [k, x] of Object.entries(legs)) console.log(`rung ${RUNG} ${k.padEnd(10)} the kit's lowest 6 % to calf/heel ${x.gap} m (${x.piece}, ${x.leg} ${x.seg}, step ${x.at}, at ${JSON.stringify(x.where)})${/crouch/.test(k) ? `; over the ground ${x.ground} m (${x.groundPiece})` : ''}; bars >= 0.05: ${x.gap >= 0.05 && (!/crouch/.test(k) || x.ground >= 0.05) ? 'PASS' : 'FAIL'}`);
}
