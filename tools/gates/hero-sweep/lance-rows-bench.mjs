/**
 * The lance's page rows in Node (A101's palm clauses, A104's swing and holster clauses, and the two sweep clips whose
 * failing step is the jogging guard), on the dressed bench: the same reads (`debugMelee`) and the same bars as
 * tools/gates.r5.melee.mjs. Not a gate (the page rows are); it names the frame that fails without a browser.
 *
 *   node tools/gates/hero-sweep/lance-rows-bench.mjs [--runs 6] [--trace light-2]
 *
 * Each run after the first steps with uneven steps (a half step every few frames, its own seed), as the page does.
 */
import { makeBench, step, reset, SPEEDS } from './bench.mjs';
import { buildSweep } from './measure.mjs';
import { THREE } from './load.mjs';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RUNS = Number(flag('--runs', 6)), TRACE = flag('--trace');
const quiet = console.log; console.log = () => {}; console.warn = () => {};
// (M4 w0d: --outfit armor-pan-4.glb dresses her in a rung's outfit from public/models/armory, as the @pan-N page rows do)
const OUTFIT = flag('--outfit');
/* (M4 w0e: --equip armor-pan-4.glb puts the rung's outfit on her the game's way instead, as tools/gates/rung4/row.mjs does:
 *  the Starter loaded, then the rung's row equipped over it through src/hero/outfit.js (its coat, its kit clear)) */
const EQUIP = flag('--equip');
const R = await makeBench({ melee: true, outfitFile: OUTFIT ? new URL(`../../../public/models/armory/${OUTFIT}`, import.meta.url).pathname : null });
if (EQUIP) {
  const { loadDressed } = await import('./load.mjs');
  const A4 = await loadDressed({ outfitFile: new URL(`../../../public/models/armory/${EQUIP}`, import.meta.url).pathname });
  R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
}
console.log = quiet;
const { an, model } = R, M = R.melee;
const sweep = buildSweep(R, THREE);
const round = (v, n = 4) => (typeof v === 'number' ? +v.toFixed(n) : v);

const fwd = (s) => { const p = R.player; p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; R._fwd = true; };
/* (M4 w0g, R-M4-24: as player.js does on the page, her speed is what she covered and, with no key held, her speed falls
 *  toward 0 at 5.5/s; melee.js's step-in floor still carries her. Without this the bench stood her still through every
 *  swing's step-in, and the light-2 recover's left palm read 0.023 m here where the page read up to 0.052 m.
 *  --still turns it off) */
const STILL = args.includes('--still');
const pageMove = (RR, dt) => { const p = RR.player; if (STILL) return;
  if (!RR._fwd) { const f = Math.min(1, 5.5 * dt); p.velocity.x -= p.velocity.x * f; p.velocity.z -= p.velocity.z * f; }
  RR._fwd = false; p.moveSpeed = Math.hypot(p.velocity.x, p.velocity.z); };
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }

function oneRun(n) {
  const rand = rng(0x51ed + n * 7919);
  // run 0: plain 1/60 s; later runs: every step 1/60 s or a little shorter, some split in two halves. A drawn frame is SUB steps
  // (the page at 30 and 17 frames a second runs 2 and 4 a frame: the layer's per-frame budgets go by the drawn frame, and the
  // row reads once a frame): runs 0, 3, ... are 1, runs 1, 4, ... are 2, runs 2, 5, ... are 4
  const SUB = [1, 2, 4][n % 3], info = R.ctx.renderer.info.render;
  const one = () => { if (!n) { step(R, 1 / 60, pageMove); return; } const dt = (1 - 0.06 * rand()) / 60; if (rand() < 0.12) { step(R, dt / 2, pageMove); const f = info.frame; step(R, dt / 2, pageMove); info.frame = f; } else step(R, dt, pageMove); };
  const st = (hook) => { const f = info.frame; for (let i = 0; i < SUB; i++) { hook?.(); one(); info.frame = f; } info.frame = f + 1; };
  reset(R);
  for (let i = 0; i < (n * 11) % 37; i++) st();
  const bad = [], rows = [];
  const toReady = () => { M.drawLance(30); for (let i = 0; i < 180 && M.stance !== 'ready'; i++) st(); for (let i = 0; i < 20; i++) st(); };
  const rec = (heavy) => {
    const out = []; M.swing({ heavy }); let seen = false;
    for (let i = 0; i < 360; i++) {
      st(); const d = an.debugMelee(); if (!d) break;
      out.push({ stance: d.stance, phase: d.phase, beat: d.beat, w: d.w, k: M._phaseEnd > 1e-4 ? M._t / M._phaseEnd : 0, lp: d.leftPalmToHaft,
        toSpine: d.forearmToSpine, toSpineL: d.forearmToSpineL, clear: d.shaftClear, hair: d.hairClear, elbow: d.elbowOverHead, ahead: d.bladeAhead, lhOn: an.melee._lhSOn,
        want: an.melee._lhOnWant, lack: an.melee._lhReachLack, far: an.melee._lhSFar, lpd: [d.lpFinalPre, d.lpFinalPost, d.lpRightIn, d.lpFinal, d.lhPalmErr, d.lhReseat, d.swingSeatLate, d.swingBellyClear], shaft: d.shaft, hand: d.handChar, handL: an._charOf(an.b.handL.bone, new THREE.Vector3()).toArray().map((x) => round(x, 3)) });
      if (M.stance === 'swing') seen = true;
      if (seen && !M.active) break;
    }
    return out;
  };
  /* as the page's row gets here: a held click from holstered at a sprint (the heavy), then she stops in the guard. The
   * guard is read 20 frames on (the tip 0.35-0.55 m), and her feet stay where the stance put them (they marched on the
   * spot for 1.2 s, the hips 0.15 m up, until 53274f4) */
  for (const [name, sp, heavy] of [['jog', SPEEDS.jog, false], ['sprint', SPEEDS.sprint, true]]) {
    reset(R);
    for (let i = 0; i < 40; i++) st(() => fwd(sp));
    M.swing({ heavy });
    for (let i = 0, seen = false; i < 400; i++) { st(() => fwd(sp)); if (M.stance === 'swing') seen = true; if (seen && !M.active) break; }
    fwd(0); R.player.velocity.set(0, 0, 0);
    toReady();
    const d = an.debugMelee(), tip = d?.tipChar?.[1] ?? 9; let air = 0, pelLo = 9, pelHi = 0, n60 = 0, tipLo = 9, tipHi = -9;
    for (let i = 0; i < 90 / SUB; i++) {
      st(); const y = an._charOf(an.b.pelvis.bone, new THREE.Vector3()).y; pelLo = Math.min(pelLo, y); pelHi = Math.max(pelHi, y); n60++;
      { const t = an.debugMelee()?.tipChar?.[1]; if (t != null) { tipLo = Math.min(tipLo, t); tipHi = Math.max(tipHi, t); }
        if (TRACE === 'guard') { const dd = an.debugMelee(); quiet('   ', name, i, 'tip', round(t, 3), 'pel', round(y, 3), 'lp', round(dd?.leftPalmToHaft, 3), 'shaft', dd?.shaft?.map((v) => round(v, 3)).join(','), 'hand', dd?.handChar?.map((v) => round(v, 3)).join(','), 'lhOn', round(an.melee._lhSOn, 3)); } }
      if (an._flight[0] && an._flight[1]) air++;
    }
    rows.push(`guard after a ${name}: tip ${round(tip, 3)} (the next 1.5 s: ${round(tipLo, 3)}-${round(tipHi, 3)}), hips ${pelLo.toFixed(3)}-${pelHi.toFixed(3)}, both feet up ${air} of ${n60} frames, drawn frames of ${SUB} steps`);
    if (!(tip >= 0.35 && tip <= 0.55)) bad.push(`A101 guard after a ${name}: tip ${tip.toFixed(3)}`);
    if (air) bad.push(`guard after a ${name}: both feet up on ${air} frames`);
  }
  toReady();
  const beats = [rec(false), rec(false), rec(false), rec(true)];
  const at = (L, key, f) => { const w = L.reduce((b, x) => (f(x[key]) > f(b[key]) ? x : b), L[0]); return `${round(w[key], 3)} @ ${w.stance} ${w.phase} ${w.k.toFixed(2)}`; };
  beats.forEach((s, i) => {
    const label = i < 3 ? `light-${i + 1}` : 'heavy';
    const held = s.filter((x) => x.stance === 'swing' || x.stance === 'ready');
    const two = held.filter((x) => (x.stance === 'swing' && !(x.phase === 'windup' && x.k < 0.58) && x.beat !== 'light-3')
      || (x.beat === 'light-3' && x.phase === 'windup' && x.k >= 0.30 && x.k <= 0.58) || (x.stance === 'ready' && label !== 'light-3'));
    const lp = Math.max(...two.map((x) => x.lp ?? 9));
    const shs = held.map((x) => x.shaft).filter(Boolean); let sw = 0;
    for (let a = 0; a < shs.length; a++) for (let c = a + 1; c < shs.length; c++) sw = Math.max(sw, Math.acos(Math.max(-1, Math.min(1, shs[a][0] * shs[c][0] + shs[a][1] * shs[c][1] + shs[a][2] * shs[c][2]))) * 180 / Math.PI);
    if (sw < 45) bad.push(`A101 ${label}: the haft swept ${sw.toFixed(1)} deg`);
    const live = s.filter((x) => (x.w ?? 0) > 0.3);
    const on = live.filter((x) => typeof x.lp === 'number' && x.lp <= 0.05);
    const farMin = Math.min(...two.map((x) => x.far ?? 9));   // (M4 w0g: the left arm's spare reach along the haft, at its least)
    rows.push(`${label}: farMin ${farMin.toFixed(3)} | sweep ${sw.toFixed(1)} | palm ${at(two, 'lp', (v) => v ?? 9)} | spine ${at(live, 'toSpine', (v) => -(v ?? 9))} | spineL ${on.length ? at(on, 'toSpineL', (v) => -(v ?? 9)) : '-'} | haft ${at(live, 'clear', (v) => -(v ?? 9))} | hair ${at(live, 'hair', (v) => -(v ?? 9))} | ahead ${at(held, 'ahead', (v) => -(v ?? 9))}`);
    if (!(lp <= 0.05)) bad.push(`A101 ${label}: left palm ${lp.toFixed(3)}`);
    if (Math.min(...held.map((x) => x.ahead ?? 9)) < 0.35) bad.push(`A101 ${label}: blade ahead`);
    if (Math.min(...live.map((x) => x.toSpine ?? 9)) < 0.10) bad.push(`A104 ${label}: forearm to spine`);
    if (on.length && Math.min(...on.map((x) => x.toSpineL ?? 9)) < 0.10) bad.push(`A104 ${label}: left forearm to spine`);
    if (Math.min(...live.map((x) => x.clear ?? 9)) < 0.12) bad.push(`A104 ${label}: haft`);
    if (Math.min(...live.map((x) => x.hair ?? 9)) < 0.06) bad.push(`A104 ${label}: hair`);
    if (TRACE === label) for (const x of s) quiet('   ', x.stance, x.phase, x.k.toFixed(2), 'palm', x.lp, 'want', round(x.want, 3), 'on', round(x.lhOn, 3), 'lack', round(x.lack, 3), 'far', round(x.far, 3), 'lpFinal pre/post/rightIn/place, palmErr, reseat, seatLate, belly', (x.lpd || []).map((v) => round(v, 3)).join('/'), 'shaft', x.shaft?.map((v) => round(v, 2)).join(','), 'R', x.hand?.map((v) => round(v, 2)).join(','), 'L', x.handL.join(','), 'spL', round(x.toSpineL, 3));
  });
  /* A102's four arcs: each swing's yaw sweep, contact pitch, the fist's height span and height at contact, apart from every
   * other swing's in at least one (20 deg, 20 deg, 0.12 m, 0.10 m) */
  const D2 = 180 / Math.PI, sigs = beats.map((s) => {
    const L = s.filter((x) => x.stance === 'swing' && x.shaft && x.hand), y = L.map((x) => Math.atan2(x.shaft[0], x.shaft[2]) * D2);
    const iLo = y.indexOf(Math.min(...y)), iHi = y.indexOf(Math.max(...y)), hy = L.map((x) => x.hand[1]), k = L.filter((x) => x.phase === 'strike');
    const c = k.reduce((b, x) => (Math.abs(x.k - 0.70) < Math.abs(b.k - 0.70) ? x : b), k[0]);
    return [(y[iHi] - y[iLo]) * (iHi > iLo ? 1 : -1), Math.asin(c.shaft[1]) * D2, Math.max(...hy) - Math.min(...hy), c.hand[1]].map((v) => +v.toFixed(3));
  });
  const TOL = [20, 20, 0.12, 0.10], groups = [];
  for (const v of sigs) if (!groups.find((x) => x.every((q, i) => Math.abs(q - v[i]) <= TOL[i]))) groups.push(v);
  rows.push(`arcs ${groups.length}: ${sigs.map((v) => v.join(' ')).join(' | ')}`);
  if (groups.length < 4) bad.push(`A102 only ${groups.length} arcs`);
  for (let i = 0; i < 12; i++) st();
  for (const [name, ask] of [['holster', () => M.holsterLance()], ['holster calm', () => M.holsterLance(false, true)], ['holster aim', () => M.holsterLance(true)]]) {
    if (name !== 'holster') toReady();
    ask();
    const hol = [];
    for (let i = 0; i < 140; i++) {
      st(); const d = an.debugMelee(); if (d) hol.push({ stance: d.stance, phase: `dk ${round(M._drawT / (M._holsterDur || 1), 2)}`, k: i / 60, toSpine: d.forearmToSpine, toSpineL: d.forearmToSpineL, clear: d.shaftClear, hair: d.hairClear });
      if (d && d.stance === 'holstered' && i > 30) break;
    }
    rows.push(`${name}: ${hol.length} steps, spine ${at(hol, 'toSpine', (v) => -(v ?? 9))} | haft ${at(hol, 'clear', (v) => -(v ?? 9))} | hair ${at(hol, 'hair', (v) => -(v ?? 9))}`);
    if (TRACE === name) for (const x of hol) quiet('   ', x.stance, x.phase, 'spine', round(x.toSpine, 3), 'haft', round(x.clear, 3));
    if (Math.min(...hol.map((x) => x.toSpine ?? 9)) < 0.10) bad.push(`A104 ${name}: forearm ${Math.min(...hol.map((x) => x.toSpine ?? 9)).toFixed(3)}`);
    if (Math.min(...hol.map((x) => x.clear ?? 9)) < 0.12) bad.push(`A104 ${name}: haft ${Math.min(...hol.map((x) => x.clear ?? 9)).toFixed(3)}`);
    if (Math.min(...hol.map((x) => x.hair ?? 9)) < 0.02) bad.push(`A104 ${name}: hair ${Math.min(...hol.map((x) => x.hair ?? 9)).toFixed(3)}`);
  }
  // the jogging guard: the sweep's head tests, and how near the right hand's points come to the nape box (head units)
  for (const [name, sp] of [['jog draw', SPEEDS.jog], ['sprint draw', SPEEDS.sprint]]) {
    reset(R);
    for (let i = 0; i < 48 + n * 5; i++) st(() => fwd(sp));
    sweep.begin(name); M.drawLance(30);
    let elbow = 0, el0 = null, hi = -9;
    for (let i = 0; i < 110; i++) {
      fwd(sp); one(); model.updateMatrixWorld(true); sweep.sample({ T: i / 60 });
      const e = an._charOf(an.b.loArmR.bone, new THREE.Vector3()), s = an._charOf(an.b.upArmR.bone, new THREE.Vector3()), w = an._charOf(an.b.handR.bone, new THREE.Vector3());
      e.sub(s); if (el0 && M.stance === 'ready') elbow = Math.max(elbow, e.distanceTo(el0)); el0 = e.clone();
      if (M.stance === 'ready') hi = Math.max(hi, w.y - s.y);
    }
    const m = sweep.end();
    rows.push(`${name}: behind ${m.behind} ${JSON.stringify(m.behindAt)} plane ${m.plane}; in the guard the elbow moves ${elbow.toFixed(3)} m a step (about the shoulder), the fist ${hi.toFixed(3)} over its shoulder`);
    if (m.behind || m.plane) bad.push(`sweep ${name}: behind ${m.behind} plane ${m.plane}`);
  }
  return { bad, rows };
}
let total = 0;
/* (M4 w0g: --from k runs the runs k .. k + RUNS - 1, each with its own step pattern) */
const FROM = Number(flag('--from', 0));
for (let n = FROM; n < FROM + RUNS; n++) {
  const r = oneRun(n); total += r.bad.length;
  quiet(`run ${n}: ${r.bad.length ? 'FAIL ' + r.bad.join('; ') : 'PASS'}`);
  if (n === FROM || args.includes('--all')) for (const s of r.rows) quiet('   ' + s);
}
quiet(`lance rows: ${total} failing clauses in ${RUNS} runs`);
process.exit(0);
