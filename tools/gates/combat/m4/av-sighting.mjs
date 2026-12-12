/**
 * M4 area G-b: the Sighting Bow's rows in Node (AV2 "Kevin's bars" at zoom 1 and 2, AV3's numbers, its weak point, how
 * she earns it). The page rows (the field of view read off the game's camera, the draw clock off combat's own ramp, F91)
 * are tools/gates/combat/m4/av-sighting-page.mjs.
 *
 *   node tools/gates/combat/m4/av-sighting.mjs [--json out.json] [--quick]
 *
 * AV2 (the aim rig bench: Brea's real animator in Node, tools/gates/aim-rig/{load,measure}.mjs, every bar the bench
 *      grades): the bow rows' cells (stand and crouch, still and strafing, the camera held and swept, five pitches;
 *      `--quick`: stand and crouch, still, held, five pitches) drawn over the Sighting Bow's 0.9 s, once at aimZoom 1 and
 *      once at aimZoom 2 with the lens narrowed to the zoomed view. Bars: the index knuckle within 0.03 m of the
 *      jaw-corner anchor, the elbow level or back, the bow arm clear of the chest, 0 hand-vertex steps in the wrap, 0
 *      behind-head steps; and the zoom moves nothing: the knuckle's worst distance to the jaw at zoom 2 within 0.002 m of
 *      zoom 1's in every cell (the hand does not move with the zoom).
 * AV3 numbers (the game's code): the def's draw 0.9 s +-0.05; its zoom x2.0 +-0.05 (zoomFov over the Sabina's 44 deg
 *      aim, read back as a magnification); Steady (kit.js, the real state machine, the bow's holdS written as combat
 *      writes it): sway exactly 0 for 6.0 s +-1 step with the Sighting Bow and 4.0 s with the Sabina (bible: "Steady
 *      6 s"); the weak point x1.5 (combat.js _buildHit, called on a stand-in: a weak hit's impact over the Sabina's).
 * Earn (sightingBow.js on a stand-in ctx): 2 triangles: nothing waits; the 3rd: it waits; far from the stud: not hers;
 *      at the stud (within 6 m): hers and carried, key 1's bow is the Sighting Bow; the save field round-trips.
 */
import { writeFileSync } from 'node:fs';
import { loadBrea, makeRig, THREE } from '../../aim-rig/load.mjs';
import { buildMeasure } from '../../aim-rig/measure.mjs';
import { reset, step } from '../../aim-rig/bench.mjs';
import { WEAPON_DEFS, SIGHTING, zoomFov, fovZoom } from '../../../../src/combat/weapons.js';
import { Steady, STEADY, swayAt } from '../../../../src/combat/kit.js';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const QUICK = args.includes('--quick');
const out = { rows: {}, fails: [] };
const row = (id, pass, value) => { out.rows[id] = { pass, ...value }; if (!pass) out.fails.push(id); console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${JSON.stringify(value)}`); };

const SIGHT = WEAPON_DEFS.find((d) => d.id === SIGHTING.id);
const SABINA = WEAPON_DEFS.find((d) => d.id === 'sabina-bow');

/* ------------------------------------------------------------------ AV3: the numbers */
row('AV3-draw', Math.abs(SIGHT.drawTime - 0.9) <= 0.05, { drawS: SIGHT.drawTime, bar: '0.9 +-0.05' });
const fovS = zoomFov(SIGHT.aimFov, SIGHT.aimZoom);
const zoom = fovZoom(SABINA.aimFov, fovS);
row('AV3-zoom', Math.abs(zoom - 2) <= 0.05, { sabinaAimFov: SABINA.aimFov, sightingAimFov: +fovS.toFixed(3), zoom: +zoom.toFixed(4), bar: '2.0 +-0.05' });

/** Steady's hold (s of exactly zero sway) for a bow def, on kit.js's own machine at 60 Hz, Shift held from a fresh press. */
function steadyHold(def) {
  const S = new Steady(), dt = 1 / 60, sw = { yaw: 0, pitch: 0, deg: 0 };
  S.holdS = def.steadyHoldS ?? STEADY.holdS;
  S.step(dt, { aiming: true, shiftDown: false });
  let t = 0, zero = 0, ended = null;
  for (let i = 0; i < 60 * 12; i++) {
    S.step(dt, { aiming: true, shiftDown: true });
    t += dt;
    swayAt(t, { aiming: true, holdFull: 5, steadyT: S.active ? S.t : -1, holdS: S.holdS }, sw);
    if (S.active && sw.deg === 0) zero = S.t;
    if (!S.active && ended == null) ended = t;
  }
  return { holdS: +zero.toFixed(3), breathS: ended == null ? null : +ended.toFixed(3) };
}
const stS = steadyHold(SIGHT), stB = steadyHold(SABINA);
row('AV3-steady', Math.abs(stS.holdS - 6) <= 1 / 30 && Math.abs(stB.holdS - 4) <= 1 / 30,
  { sighting: stS, sabina: stB, bar: 'sway 0 for 6 s (Sighting) and 4 s (Sabina), each +-2 steps' });

/* the weak point: weapons.js weakMulFor, the factor combat.js _buildHit puts on a hit's impact (combat.js itself does not
 * import in Node: its particles build canvases). The line in _buildHit that applies it is checked by its text. */
{
  const { weakMulFor } = await import('../../../../src/combat/weapons.js');
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../../../src/combat/combat.js', import.meta.url), 'utf8');
  const wired = /_buildHit\([^)]*\) \{[\s\S]{0,900}impact \*= weakMulFor\(this\.activeWeapon, !!\(machine && this\._weakAt\(machine, point\)\)\)/.test(src);
  const k = weakMulFor(SIGHT, true) / weakMulFor(SABINA, true), body = weakMulFor(SIGHT, false) / weakMulFor(SABINA, false);
  row('AV3-weak', Math.abs(k - 1.5) < 1e-9 && Math.abs(body - 1) < 1e-9 && wired, { weakRatio: k, bodyRatio: body, wiredInBuildHit: wired, bar: 'weak x1.5, body x1.0' });
}

/* ------------------------------------------------------------------ earning it */
{
  const { SightingBowKeeper } = await import('../../../../src/combat/sightingBow.js');
  const { GUILD_STUD } = await import('../../../../src/world/settlements/saltrow-layout.js');
  const handlers = new Map(), emitted = [];
  const ctx = {
    events: { on: (n, f) => { handlers.set(n, f); return () => handlers.delete(n); }, emit: (n, e) => emitted.push(n) },
    player: { position: { x: GUILD_STUD.x + 40, y: 0, z: GUILD_STUD.z } },
    assets: null,
  };
  const set = [];
  const combat = { activeWeapon: { id: 'sabina-bow' }, setWeapon: (id) => set.push(id), feedback: { toast() {} } };
  const K = new SightingBowKeeper(ctx, combat);
  const tri = handlers.get('triangle-closed');
  tri({ id: 'slice' }); tri({ id: 'holds' }); tri({ id: 'holds' });
  const at2 = { waiting: K.waiting, earned: K.earned };
  tri({ id: 'cloudline' });
  const at3 = { waiting: K.waiting };
  K.update();
  const far = { owned: K.owned };
  ctx.player.position.x = GUILD_STUD.x + SIGHTING.handInM - 0.5;
  K.update();
  const near = { owned: K.owned, carried: K.carried, bowId: K.bowId, setWeapon: set.slice() };
  const saved = ctx.saveFields?.pairs?.get('sightingBow')?.get?.() ?? null;
  const K2 = new SightingBowKeeper({ ...ctx, saveFields: undefined }, combat);
  K2.restore(saved);
  const pass = !at2.waiting && at3.waiting && !far.owned && near.owned && near.carried && near.bowId === SIGHTING.id
    && near.setWeapon.includes(SIGHTING.id) && emitted.includes('sighting-bow-waits') && emitted.includes('sighting-bow-granted')
    && K2.owned && K2.bowId === SIGHTING.id && K2.tri.size === 3;
  row('AV-earn', pass, { at2, at3, far, near, saved, restored: { owned: K2.owned, bowId: K2.bowId, tri: K2.tri.size } });
}

/* ------------------------------------------------------------------ AV2: the hand at zoom 1 and 2 */
{
  const log = console.log, warn = console.warn, table = console.table;
  console.log = () => {}; console.warn = () => {}; console.table = () => {};
  const A = await loadBrea();
  const R = await makeRig(A);
  console.log = log; console.warn = warn; console.table = table;
  const M = buildMeasure(R, THREE);
  R.M = M;
  const { makeBow } = await import('../../aim-rig/bench.mjs');
  const MOVES = { still: null, strafeL: [1, 0], strafeR: [-1, 0] };
  const cells = [];
  for (const s of ['stand', 'crouch']) for (const m of (QUICK ? ['still'] : Object.keys(MOVES))) for (const y of (QUICK ? ['0'] : ['0', 'sweep3'])) cells.push(`${s}.${m}.${y}`);
  const pitches = [-0.55, 0, 0.4, 0.75, 1.02];
  const drawS = SIGHT.drawTime;
  const runCell = (id, pitch, zoomK) => {
    const [stance, move, yaw] = id.split('.');
    const { player: p, combat: c, an, camera } = R;
    if (!c.bow) c.bow = makeBow(R);
    an.aimZoom = 1;
    reset(R);
    p.camPitch = pitch;
    if (stance === 'crouch') { p.crouching = true; for (let i = 0; i < 40; i++) step(R, 1 / 60); }
    const mv = MOVES[move];
    if (mv) for (let i = 0; i < 30; i++) step(R, 1 / 60, { move: mv });
    M.begin();
    const sweep = yaw.startsWith('sweep') ? +yaw.slice(5) : 0, yaw0 = p.camYaw, dt = 1 / 60;
    let T = 0, drawing = false, loosed = 0, kn = 0;
    const jaw = new THREE.Vector3(), knuck = new THREE.Vector3();
    while (T < 4.2) {
      T += dt;
      p.aiming = T < 3.6;
      p.crouchAim = p.crouching && p.aiming;
      // the zoom while aimed, exactly as combat writes it (the lens narrows; the rig is told)
      an.aimZoom = p.aiming ? zoomK : 1;
      camera.fov = zoomFov(SIGHT.aimFov, an.aimZoom); camera.updateProjectionMatrix?.();
      const lmb = (T > 0.25 && T < 2.4) || (T > 2.75 && T < 3.55);
      if (p.aiming && lmb) { if (!drawing) { drawing = true; c.drawStrength = 0; } else c.drawStrength = Math.min(1, c.drawStrength + dt / drawS); }
      else { if (drawing && p.aiming && c.drawStrength > 0.02) { loosed++; R.events.emit('arrow-fired', {}); M.loose(T); } drawing = false; c.drawStrength = 0; }
      // (the bench's own sweep: a triangle 1.2 rad each way, whole periods from 1.0 s, so the camera never jumps back)
      const per = sweep ? 4 * 1.2 / sweep : 0, sEnd = sweep ? 1.0 + per * Math.max(1, Math.round(1.2 / per)) : 0;
      if (sweep && T > 1.0 && T < sEnd) {
        const ph = (T - 1.0) * sweep, A2 = 1.2;
        const tri = (x) => { const m = x % (4 * A2); return m < A2 ? m : m < 3 * A2 ? 2 * A2 - m : m - 4 * A2; };
        p.camYaw = yaw0 + tri(ph);
      } else if (sweep && T >= sEnd) p.camYaw = yaw0;
      step(R, dt, { move: mv });
      M.sample({ T, aiming: p.aiming, draw: c.drawStrength });
      if (!loosed && c.drawStrength >= 0.999 && p.aiming) { an._charOf(an.bones.index_01_r, knuck); kn = Math.max(kn, knuck.distanceTo(M.jawChar(jaw))); }
    }
    const r = M.end();
    return { fails: r.fails, knuckleJaw: +r.knuckleJaw.toFixed(4), knFull: +kn.toFixed(4), elbowH: r.elbowH.map((x) => +x.toFixed(3)), elbowBack: +r.elbowBack.toFixed(3), bowChest: +r.bowChest.toFixed(3), wrapIn: r.wrapIn, behind: r.behind };
  };
  const res = [];
  let worst = 0, n = 0, nf = 0;
  for (const id of cells) for (const pitch of pitches) {
    const z1 = runCell(id, pitch, 1), z2 = runCell(id, pitch, SIGHT.aimZoom);
    const dk = Math.abs(z2.knFull - z1.knFull);
    worst = Math.max(worst, dk);
    const fails = [...z1.fails.map((f) => `z1 ${f}`), ...z2.fails.map((f) => `z2 ${f}`)];
    if (dk > 0.002) fails.push(`the knuckle moved ${dk.toFixed(4)} m with the zoom`);
    n++; if (fails.length) nf++;
    res.push({ id, pitch, z1, z2, dKnuckle: +dk.toFixed(4), fails });
    log(`${fails.length ? 'fail' : 'pass'} ${id.padEnd(20)} p${String(pitch).padStart(5)}  z1 knuckle ${z1.knuckleJaw.toFixed(3)} elbowH ${z1.elbowH.join('..')} back ${z1.elbowBack} chest ${z1.bowChest} wrap ${z1.wrapIn} behind ${z1.behind} | z2 knuckle ${z2.knuckleJaw.toFixed(3)} elbowH ${z2.elbowH.join('..')} back ${z2.elbowBack} chest ${z2.bowChest} wrap ${z2.wrapIn} behind ${z2.behind} | moved ${dk.toFixed(4)}${fails.length ? '  ' + fails.join('; ') : ''}`);
  }
  row('AV2-bow-zoom', nf === 0, { cells: n, failing: nf, worstKnuckleMoveM: +worst.toFixed(4), worstKnuckleJawM: Math.max(...res.map((r) => Math.max(r.z1.knuckleJaw, r.z2.knuckleJaw))), drawS });
  out.av2 = res;
}

console.log(`\n${Object.keys(out.rows).length - out.fails.length} of ${Object.keys(out.rows).length} rows pass${out.fails.length ? ' (FAIL: ' + out.fails.join(', ') + ')' : ''}`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exitCode = out.fails.length ? 1 : 0;
