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
const R = await makeBench({ melee: true });
console.log = quiet;
const { an, model } = R, M = R.melee;
const sweep = buildSweep(R, THREE);
const round = (v, n = 4) => (typeof v === 'number' ? +v.toFixed(n) : v);

const fwd = (s) => { const p = R.player; p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }

function oneRun(n) {
  const rand = rng(0x51ed + n * 7919);
  // run 0: plain 1/60 s; later runs: every step 1/60 s or a little shorter, some split in two halves
  const st = () => { if (!n) { step(R); return; } const dt = (1 - 0.06 * rand()) / 60; if (rand() < 0.12) { step(R, dt / 2); step(R, dt / 2); } else step(R, dt); };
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
        want: an.melee._lhOnWant, lack: an.melee._lhReachLack, shaft: d.shaft, hand: d.handChar, handL: an._charOf(an.b.handL.bone, new THREE.Vector3()).toArray().map((x) => round(x, 3)) });
      if (M.stance === 'swing') seen = true;
      if (seen && !M.active) break;
    }
    return out;
  };
  toReady();
  const beats = [rec(false), rec(false), rec(false), rec(true)];
  const at = (L, key, f) => { const w = L.reduce((b, x) => (f(x[key]) > f(b[key]) ? x : b), L[0]); return `${round(w[key], 3)} @ ${w.stance} ${w.phase} ${w.k.toFixed(2)}`; };
  beats.forEach((s, i) => {
    const label = i < 3 ? `light-${i + 1}` : 'heavy';
    const held = s.filter((x) => x.stance === 'swing' || x.stance === 'ready');
    const two = held.filter((x) => (x.stance === 'swing' && !(x.phase === 'windup' && x.k < 0.58) && x.beat !== 'light-3')
      || (x.beat === 'light-3' && x.phase === 'windup' && x.k >= 0.30 && x.k <= 0.58) || (x.stance === 'ready' && label !== 'light-3'));
    const lp = Math.max(...two.map((x) => x.lp ?? 9));
    const live = s.filter((x) => (x.w ?? 0) > 0.3);
    const on = live.filter((x) => typeof x.lp === 'number' && x.lp <= 0.05);
    rows.push(`${label}: palm ${at(two, 'lp', (v) => v ?? 9)} | spine ${at(live, 'toSpine', (v) => -(v ?? 9))} | spineL ${on.length ? at(on, 'toSpineL', (v) => -(v ?? 9)) : '-'} | haft ${at(live, 'clear', (v) => -(v ?? 9))} | hair ${at(live, 'hair', (v) => -(v ?? 9))} | ahead ${at(held, 'ahead', (v) => -(v ?? 9))}`);
    if (!(lp <= 0.05)) bad.push(`A101 ${label}: left palm ${lp.toFixed(3)}`);
    if (Math.min(...held.map((x) => x.ahead ?? 9)) < 0.35) bad.push(`A101 ${label}: blade ahead`);
    if (Math.min(...live.map((x) => x.toSpine ?? 9)) < 0.10) bad.push(`A104 ${label}: forearm to spine`);
    if (on.length && Math.min(...on.map((x) => x.toSpineL ?? 9)) < 0.10) bad.push(`A104 ${label}: left forearm to spine`);
    if (Math.min(...live.map((x) => x.clear ?? 9)) < 0.12) bad.push(`A104 ${label}: haft`);
    if (Math.min(...live.map((x) => x.hair ?? 9)) < 0.06) bad.push(`A104 ${label}: hair`);
    if (TRACE === label) for (const x of s) quiet('   ', x.stance, x.phase, x.k.toFixed(2), 'palm', x.lp, 'want', round(x.want, 3), 'on', round(x.lhOn, 3), 'lack', round(x.lack, 3), 'shaft', x.shaft?.map((v) => round(v, 2)).join(','), 'R', x.hand?.map((v) => round(v, 2)).join(','), 'L', x.handL.join(','), 'spL', round(x.toSpineL, 3));
  });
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
    for (let i = 0; i < 48 + n * 5; i++) { fwd(sp); st(); }
    sweep.begin(name); M.drawLance(30);
    let elbow = 0, el0 = null, hi = -9;
    for (let i = 0; i < 110; i++) {
      fwd(sp); st(); model.updateMatrixWorld(true); sweep.sample({ T: i / 60 });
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
for (let n = 0; n < RUNS; n++) {
  const r = oneRun(n); total += r.bad.length;
  quiet(`run ${n}: ${r.bad.length ? 'FAIL ' + r.bad.join('; ') : 'PASS'}`);
  if (n === 0 || args.includes('--all')) for (const s of r.rows) quiet('   ' + s);
}
quiet(`lance rows: ${total} failing clauses in ${RUNS} runs`);
process.exit(0);
