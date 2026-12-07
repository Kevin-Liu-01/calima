/**
 * M4 w0d: A100's two kit gaps, in Node (no browser). The stowed lance's line against the stowed bow's line and the
 * quiver's line, read the way the page row reads them (tools/gates.r5.melee.mjs KITLINES: each piece's line runs from
 * its lowest to its highest vertex in the kit file, skinned, in her own frame), at a stand, a walk, a jog (the page's
 * "run") and a sprint.
 *
 *   node tools/gates/rung4/a100.mjs [--rung 1..4] [--json out.json]
 *
 * Bars (the page row's): lance to bow >= 0.035 m, lance to quiver >= 0.045 m, the hair and wrap chains >= 0.06 m from
 * the shaft, the shaft 30-60 deg from upright, the lance's middle at most 0.30 m from her upper back, in every step.
 * It also prints how far kitClear.js pushed each piece at the worst step (KitClear.info).
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, SPEEDS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const { writeFileSync } = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
const RUNG = +(flag('--rung') ?? 1);
const BOW_BAR = 0.035, QUIVER_BAR = 0.045;

const R = await makeBench({ melee: true });
if (RUNG > 1) {
  const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
}
const { an } = R;
const kit = R.hero.kit, km = kit.meshes[0];
if (flag('--seat')) kit._qSeat.fromArray(flag('--seat').split(',').map(Number));   // (a probe: the quiver's seat, m, her frame)
if (args.includes('--no-clear')) kit.clearCloth = () => {};   // (a probe: the kit as it hung before kitClear.js)
const g = km.geometry, PI = g.getAttribute('_piece'), PO = g.getAttribute('position');
const ext = {};
for (const bit of [1, 2, 4]) {
  let lo = -1, hi = -1;
  for (let i = 0; i < PO.count; i++) {
    if ((Math.round(PI.getX(i)) & bit) === 0) continue;
    if (lo < 0 || PO.getY(i) < PO.getY(lo)) lo = i;
    if (hi < 0 || PO.getY(i) > PO.getY(hi)) hi = i;
  }
  ext[bit] = [lo, hi];
}
const lineOf = (bit, a, b) => {
  const e = ext[bit];
  km.updateMatrixWorld(true);
  km.getVertexPosition(e[0], a); km.localToWorld(a); an._charOfWorld(a.clone(), a);
  km.getVertexPosition(e[1], b); km.localToWorld(b); an._charOfWorld(b.clone(), b);
};
const segPt = (q, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, q.clone().sub(A).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return A.clone().addScaledVector(ab, t).distanceTo(q); };
const segSeg = (A, B, C, D) => { let m = 9; for (let i = 0; i <= 16; i++) m = Math.min(m, segPt(A.clone().lerp(B, i / 16), C, D)); return m; };
const ta = new V3(), tb = new V3(), lb = new V3(), lt = new V3(), ba = new V3(), bb = new V3(), qa = new V3(), qb = new V3();
/* (M4 w8 fix: the row's midpoint clause, read as the page reads it: the lance's middle against a point 0.13 m behind
 *  spine3, along her own forward (from her shoulders' left-right line and her pelvis -> neck line); bar 0.30 m) */
const MID_BAR = 0.30;
const mq = { s3: new V3(), uR: new V3(), uL: new V3(), a0: new V3(), a1: new V3(), lat: new V3(), up: new V3(), f: new V3(), m: new V3() };
const midToBack = (B, T) => {
  const b = an.b;
  an._charOf(b.spine3.bone, mq.s3); an._charOf(b.upArmR.bone, mq.uR); an._charOf(b.upArmL.bone, mq.uL);
  mq.lat.subVectors(mq.uL, mq.uR); mq.lat.y = 0; mq.lat.normalize();
  an._charOf(b.pelvis.bone, mq.a0); an._charOf(b.neck1.bone, mq.a1);
  mq.up.subVectors(mq.a1, mq.a0).normalize();
  mq.f.crossVectors(mq.lat, mq.up).normalize();
  mq.m.addVectors(B, T).multiplyScalar(0.5);
  return mq.m.distanceTo(mq.s3.addScaledVector(mq.f, -0.13));
};
const fwd = (speed) => { const p = R.player; p.velocity.set(Math.sin(p.heading) * speed, 0, Math.cos(p.heading) * speed); p.moveSpeed = speed; };

const out = { rung: RUNG, bars: { bow: BOW_BAR, quiver: QUIVER_BAR }, clips: {} };
const CL = {
  idle: { speed: 0, n: 120 },
  walk: { speed: SPEEDS.walk, n: 240 },
  run: { speed: SPEEDS.jog, n: 240 },
  sprint: { speed: SPEEDS.sprint, n: 300, sprint: true },
};
for (const [name, c] of Object.entries(CL)) {
  reset(R);
  R.player.sprinting = !!c.sprint;
  for (let i = 0; i < 60; i++) { if (c.speed) fwd(c.speed); step(R); }
  let bow = 9, qu = 9, bowAt = -1, quAt = -1, push = null, tails = 9, tilt0 = 90, tilt1 = 0, mid = 0, midAt = -1, midPush = null;
  for (let i = 0; i < c.n; i++) {
    if (c.speed) fwd(c.speed);
    step(R);
    lineOf(1, lb, lt); lineOf(2, ba, bb); lineOf(4, qa, qb);
    const db = (kit.hidden & 2) ? 9 : segSeg(lb, lt, ba, bb), dq = segSeg(lb, lt, qa, qb);
    if (db < bow) { bow = db; bowAt = i; const I = kit.clear?.info; push = I ? { bow: +I.bow.toFixed(4), lance: +I.lance.toFixed(4), quiver: +I.quiver.toFixed(4) } : null; }
    if (dq < qu) { qu = dq; quAt = i; }
    { const m = midToBack(lb, lt); if (m > mid) { mid = m; midAt = i; const I = kit.clear?.info; midPush = I ? +I.lance.toFixed(4) : null; } }
    { const d = lt.clone().sub(lb).normalize(), t = Math.acos(Math.min(1, Math.abs(d.y))) * 180 / Math.PI; tilt0 = Math.min(tilt0, t); tilt1 = Math.max(tilt1, t); }   // (the row's 30-60 deg)
    // (the row's tails clause: the hair, cloth and wrap chains' links against the shaft, less the link's 0.0145 m radius)
    for (const cls of ['hair', 'cloth', 'wrap']) {
      const ch = an.chainOf?.(cls) || [], links = Array.isArray(ch) ? ch : (ch.links || []);
      for (let k = 0; k + 1 < links.length; k++) { an._charOf(links[k], ta); an._charOf(links[k + 1], tb); tails = Math.min(tails, segSeg(ta, tb, lb, lt) - 0.0145); }
    }
  }
  R.player.sprinting = false;
  out.clips[name] = { bow: +bow.toFixed(4), bowAt, quiver: +qu.toFixed(4), quiverAt: quAt, tails: +tails.toFixed(4), tilt: [+tilt0.toFixed(1), +tilt1.toFixed(1)], pushAtBowWorst: push, midToBack: +mid.toFixed(4), midAt, lancePushAtMid: midPush, pass: bow >= BOW_BAR && qu >= QUIVER_BAR && tails >= 0.06 && tilt0 >= 30 && tilt1 <= 60 && mid <= MID_BAR };
}
out.pass = Object.values(out.clips).every((x) => x.pass);
console.log(JSON.stringify(out, null, 1));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
