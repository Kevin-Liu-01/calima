/**
 * M4 w0d fix round: does the stowed lance JUMP when kitClear.js pushes it off her clothes? In Node (no browser).
 *
 *   node tools/gates/rung4/lance-pop.mjs [--rung 1..4] [--json out.json]
 *
 * At a walk, a jog and a sprint, each step reads the stowed lance's two ends in her own frame (the kit file's lowest and
 * highest lance vertex, skinned, as A100 reads them) with kitClear on, and how far kitClear has turned the lance
 * (KitClear.info.lance, rad). A jump is a step where an end moves much further than the animation itself moves it, so the
 * same clip runs a second time with kitClear off, and the two are put side by side:
 *   push         the largest turn kitClear holds (rad) and the most it changes in one step (rad)
 *   endStep      the most either end moves in one step (m), with and without kitClear
 *   extra        the most the clip with kitClear moves an end in one step beyond the clip without it (m). The two runs
 *                drift apart (the cloth and the hair meet a lance in a different place), so this is an upper bound
 *   pushMove     the push's own move of the lance's far end in one step (m): the change of its turn times the far end's
 *                lever from the strap, plus the change of its shift. This is the jump the push itself makes
 * Bar (this lane's, for "no visible jump"): pushMove no more than 0.012 m in any step (kitClear.js STEP_MAX 0.01 plus
 * rounding; a 1 cm step at 60 Hz is 0.6 m/s, slower than her arm's swing at a walk). Over it only where the cloth would
 * otherwise come nearer than 5.5 mm (kitClear.js SAFE), and those steps are counted.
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
const RUNG = +(flag('--rung') ?? 1), BAR = 0.01;

async function bench(clear) {
  const R = await makeBench({ melee: true });
  if (RUNG > 1) {
    const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
    R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1;
    R.hero.outfit.equip('armorPan4');
    R.hero.loadout.armorId = `pan-${RUNG}`;
  }
  if (!clear) R.hero.kit.clearCloth = () => {};
  return R;
}
const ON = await bench(true), OFF = await bench(false);
function ends(R) {
  const km = R.hero.kit.meshes[0], g = km.geometry, PI = g.getAttribute('_piece'), PO = g.getAttribute('position');
  let lo = -1, hi = -1;
  for (let i = 0; i < PO.count; i++) { if ((Math.round(PI.getX(i)) & 1) === 0) continue; if (lo < 0 || PO.getY(i) < PO.getY(lo)) lo = i; if (hi < 0 || PO.getY(i) > PO.getY(hi)) hi = i; }
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  return () => { km.updateMatrixWorld(true); km.getVertexPosition(lo, a); km.localToWorld(a); R.an._charOfWorld(a.clone(), a); km.getVertexPosition(hi, b); km.localToWorld(b); R.an._charOfWorld(b.clone(), b); return [a.clone(), b.clone()]; };
}
const eOn = ends(ON), eOff = ends(OFF);
// (which of her clothes the lance is pushed off: the cloth point's main joint at each push, counted per clip)
const { KitClear } = await import('../../../src/hero/kitClear.js');
let by = {};
KitClear.debug = (piece) => {
  if (piece !== 'lance') return;
  const C = ON.hero.kit.clear, X = C?.pieces.find((x) => x.bit === 1), m = C?._bm;
  const nm = X && m != null && m >= 0 ? C.slots[X.mM[m]]?.bone?.name : '?';
  by[nm] = (by[nm] || 0) + 1;
};
const fwd = (R, speed) => { const p = R.player; p.velocity.set(Math.sin(p.heading) * speed, 0, Math.cos(p.heading) * speed); p.moveSpeed = speed; };
const CL = { walk: { speed: SPEEDS.walk, n: 240 }, run: { speed: SPEEDS.jog, n: 240 }, sprint: { speed: SPEEDS.sprint, n: 300, sprint: true } };
const out = { rung: RUNG, bar: BAR, clips: {} };
for (const [name, c] of Object.entries(CL)) {
  for (const R of [ON, OFF]) { reset(R); R.player.sprinting = !!c.sprint; for (let i = 0; i < 60; i++) { fwd(R, c.speed); step(R); } }
  let pOn = eOn(), pOff = eOff(), push = 0, dPush = 0, last = ON.hero.kit.clear?.info?.lance ?? 0, stepOn = 0, stepOff = 0, extra = 0, at = -1, pm = 0, pmAt = -1, over = 0;
  const XL = () => ON.hero.kit.clear?.pieces.find((x) => x.bit === 1);
  const st0 = new THREE.Vector3(), tr0 = new THREE.Vector3(), pv = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  { const X = XL(); if (X) { st0.copy(X.st); tr0.copy(X.tr); } }
  for (let i = 0; i < c.n; i++) {
    fwd(ON, c.speed); step(ON); fwd(OFF, c.speed); step(OFF);
    const qOn = eOn(), qOff = eOff(), I = ON.hero.kit.clear?.info?.lance ?? 0;
    push = Math.max(push, I); dPush = Math.max(dPush, Math.abs(I - last)); last = I;
    for (let k = 0; k < 2; k++) {
      const sOn = qOn[k].distanceTo(pOn[k]), sOff = qOff[k].distanceTo(pOff[k]);
      stepOn = Math.max(stepOn, sOn); stepOff = Math.max(stepOff, sOff);
      if (sOn - sOff > extra) { extra = sOn - sOff; at = i; }
    }
    pOn = qOn; pOff = qOff;
    { const C = ON.hero.kit.clear, X = XL();
      if (X && !(ON.hero.kit.hidden & 1) && C._pivotW(X, pv)) { C._lineW(X, la, lb); const lever = Math.max(la.distanceTo(pv), lb.distanceTo(pv)), mv = X.st.distanceTo(st0) * lever + X.tr.distanceTo(tr0); if (mv > pm) { pm = mv; pmAt = i; } if (mv > BAR * 1.2) over++; }
      if (X) { st0.copy(X.st); tr0.copy(X.tr); } }
  }
  for (const R of [ON, OFF]) R.player.sprinting = false;
  const pushedOff = by; by = {};
  out.clips[name] = { pushedOff, push: +push.toFixed(4), pushStepMax: +dPush.toFixed(4), endStep: +stepOn.toFixed(4), endStepNoClear: +stepOff.toFixed(4), extra: +extra.toFixed(4), extraAt: at, pushMove: +pm.toFixed(4), pushMoveAt: pmAt, stepsOver: over, pass: pm <= BAR * 1.2 };
}
out.pass = Object.values(out.clips).every((x) => x.pass);
console.log(JSON.stringify(out, null, 1));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
