/**
 * Area B's page measure for F74 / F75 (M4 build-out 4; M4-BRIEFS §5 MF3, MF4): her hands on the Harp's winch bar and
 * the basket's rim, read every drawn frame while she works or rides. A .js file (not a lane: tools/frames/stagings/
 * index.mjs loads only .mjs), served by Vite to the page; also the film's `--probe`:
 *
 *   node tools/frames/film.mjs --port <p> --only F74-winch,F75-basket --probe /tools/frames/stagings/settlements-hands.js --no-review
 *
 * Kevin's bars come from the hero sweep's own measure (tools/gates/hero-sweep/measure.mjs: `behind` the skull, `plane`
 * a hand or forearm point over its shoulder and behind the head's frontal plane, `overShoulder` the highest wrist over
 * its shoulder joint), the elbow over its shoulder and the palms' fit from the hold's own read-back
 * (src/world/settlements/mistfold-hands.js), and on the basket her feet in the car's own frame against its floor.
 */
import * as THREE from 'three';
import { buildSweep } from '../../gates/hero-sweep/measure.mjs';
import { basketById, basketClock, CAR, CAR_DROP_M } from '../../../src/world/settlements/mistfold-baskets.js';
import { carMatrix } from '../../../src/world/settlements/mistfold-play.js';

const FEET = ['foot_l', 'foot_r', 'ball_l', 'ball_r'];
const r4 = (v) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);

/**
 * Sample her for `seconds` of drawn frames. `basket`: the basket id she rides (her feet read in its car's frame);
 * `weapons`: hold both mouse buttons down the whole window and count what answers. Only frames where the hold's hands
 * weight is 1 count toward the palms' fit (`fitW`).
 */
export async function measureHold(C, { seconds = 3, basket = null, weapons = false, label = '' } = {}) {
  const P = C.player, an = P?.animator, play = C.mistfoldPlay;
  if (!an || !play) return { error: 'no player animator or no Mistfold play' };
  const S = buildSweep({ an, model: P.model }, THREE);
  S.begin(label);
  const acc = { label, frames: 0, fitFrames: 0, wristOverShoulder: -9, elbowOverShoulder: -9, palmErrMax: 0, palmErrMean: 0, wristFrontMin: 9,
    feetOut: 0, feetWorst: 9, feetFrames: 0, aimingFrames: 0, meleeFrames: 0, arrows: 0, phases: {}, rideStates: {} };
  const bones = FEET.map((n) => P.model.getObjectByName(n)).filter(Boolean);
  const inv = new THREE.Matrix4(), v = new THREE.Vector3(), M = new THREE.Matrix4();
  const off = [];
  let arrows = 0;
  if (weapons) {
    off.push(C.events.on('arrow-fired', () => { arrows++; }));
    C.input.mouse.buttons = 1 | 4;
  }
  const t0 = performance.now();
  while (performance.now() - t0 < seconds * 1000) {
    await new Promise((r) => requestAnimationFrame(() => r()));
    const R = play.lastRead, H = play.h;
    if (!H.active || !R) continue;
    acc.frames++;
    acc.phases[H.phase] = (acc.phases[H.phase] || 0) + 1;
    acc.rideStates[P.rideState] = (acc.rideStates[P.rideState] || 0) + 1;
    P.model.updateMatrixWorld(true);
    S.sample({ cloth: false, run: false, aiming: !!P.aiming });
    acc.wristOverShoulder = Math.max(acc.wristOverShoulder, ...R.wristOverShoulder);
    acc.elbowOverShoulder = Math.max(acc.elbowOverShoulder, ...R.elbowOverShoulder);
    acc.wristFrontMin = Math.min(acc.wristFrontMin, ...R.wristFront);
    if (R.w >= 0.999 && (H.kind === 'winch' ? H.phase === 'work' : H.phase === 'ride')) {
      const e = Math.max(...R.palmErr);
      acc.fitFrames++;
      acc.palmErrMax = Math.max(acc.palmErrMax, e);
      acc.palmErrMean += (e - acc.palmErrMean) / acc.fitFrames;
    }
    if (P.aiming) acc.aimingFrames++;
    if (C.combat?.melee?.active) acc.meleeFrames++;
    if (basket && H.phase === 'ride') {
      const b = basketById(basket);
      carMatrix(b, basketClock(), M);
      inv.copy(M).invert();
      acc.feetFrames++;
      // her root (P.position) and the model's, in the car's frame: where the hold put her and where she is drawn
      if (acc.feetFrames === 1 || acc.feetFrames % 60 === 0) {
        const r = P.position.clone().applyMatrix4(inv), mo = P.model.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
        const pe = P.model.getObjectByName('pelvis')?.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
        const fl = bones.map((bo) => bo.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)).map((u) => [r4(u.x), r4(u.y), r4(u.z)]);
        (acc.where ||= []).push({ root: [r4(r.x), r4(r.y), r4(r.z)], model: [r4(mo.x), r4(mo.y), r4(mo.z)], pelvis: pe && [r4(pe.x), r4(pe.y), r4(pe.z)], feet: fl, terrain: C.terrain?.getHeight === undefined ? null : 'own' });
      }
      let out = false;
      for (const bo of bones) {
        bo.getWorldPosition(v).applyMatrix4(inv);
        // inside the floor's rectangle (CAR.d across, CAR.w along the cable), standing on it (not under it)
        const m = Math.min(CAR.d / 2 - Math.abs(v.x), CAR.w / 2 - Math.abs(v.z), v.y - (-CAR_DROP_M - 0.05));
        acc.feetWorst = Math.min(acc.feetWorst, m);
        if (m < 0) out = true;
      }
      if (out) acc.feetOut++;
    }
  }
  if (weapons) C.input.mouse.buttons = 0;
  for (const f of off) f?.();
  const sw = S.end();
  return {
    ...acc, arrows, wristOverShoulder: r4(acc.wristOverShoulder), elbowOverShoulder: r4(acc.elbowOverShoulder), palmErrMax: r4(acc.palmErrMax),
    palmErrMean: r4(acc.palmErrMean), wristFrontMin: r4(acc.wristFrontMin), feetWorst: acc.feetFrames ? r4(acc.feetWorst) : null,
    sweep: { frames: sw.frames, behind: sw.behind, plane: sw.plane, overShoulder: sw.overShoulder, behindAt: sw.behindAt, planeAt: sw.planeAt },
  };
}

/** film.mjs --probe: what the staging measured for this frame, and the hold as frozen. */
export function probe(f) {
  const C = window.__CTX__, play = C?.mistfoldPlay;
  return {
    measured: window.__mistfoldHands?.[f.id] ?? null,
    frozen: play ? { kind: play.h.kind, phase: play.h.phase, id: play.h.id, w: play.h.w, rideState: C.player?.rideState, read: play.lastRead && JSON.parse(JSON.stringify(play.lastRead)) } : null,
    stats: play ? { gripMs: play.stats.gripMs, releaseMs: play.stats.releaseMs, rides: play.stats.rides, refusals: play.stats.refusals, saveRefusals: play.stats.saveRefusals } : null,
  };
}
