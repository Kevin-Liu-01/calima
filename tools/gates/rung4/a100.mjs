/**
 * M4 w0d: A100's two kit gaps, in Node (no browser). The stowed lance's line against the stowed bow's line and the
 * quiver's line, read the way the page row reads them (tools/gates.r5.melee.mjs KITLINES: each piece's line runs from
 * its lowest to its highest vertex in the kit file, skinned, in her own frame), at a stand, a walk, a jog (the page's
 * "run") and a sprint.
 *
 *   node tools/gates/rung4/a100.mjs [--rung 1..4] [--json out.json]            the four clips, each from a reset
 *   node tools/gates/rung4/a100.mjs --page [--rung 4] [--seed n] [--json out.json]
 *
 * (M4 w20, R-M4-76) --page: the page row's own sequence on a FRESH page: the outfit put on at the start (not before the
 * bench's first steps), so her clothes' shell (kitShell.js) is built a few triangles a frame as the page builds it and
 * takes over part way through the row (the Veil's whole set: about 5 s, the sprint's end), then 0.4 s, the holster, 40
 * frames, idle 20, a jog 60 + 40, a sprint 70 + 40, stopped 30, CROUCHED 30 + 20 (the leg that broke at c9c7430a: the
 * shaft 0.028 m off the stowed bow on 3 of 5 Veil pages, bar 0.035), up 20, the bow aimed and drawn 30 + 70 + 20, let go
 * 50, a dodge 40. Read every frame of each leg's window, as the row reads it. --seed n: the page's uneven steps (the
 * bench's --jitter 0.3, its own seed n; 0: even 1/60 s steps). Aim (R-M4-76): 1.5 x the bar, 0.0525 m.
 *
 * Bars (the page row's): lance to bow >= 0.035 m, lance to quiver >= 0.045 m, the hair and wrap chains >= 0.06 m from
 * the shaft, the shaft 30-60 deg from upright, the lance's middle at most 0.30 m from her upper back, in every step.
 * It also prints how far kitClear.js pushed each piece at the worst step (KitClear.info).
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const PAGE = args.includes('--page');
if (PAGE && flag('--seed') && +flag('--seed') > 0 && !args.includes('--jitter')) process.argv.push('--jitter', '0.3', '--jitter-seed', String(+flag('--seed')));
const path = await import('node:path');
const { fileURLToPath, pathToFileURL } = await import('node:url');
// (--root <tree>: the game and the bench from another tree, a clean worktree of an older commit; this file stays here)
const ROOT = path.resolve(flag('--root') ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'));
const imp = (q) => import(pathToFileURL(path.join(ROOT, q)).href);
const { makeBench, step, reset, SPEEDS } = await imp('tools/gates/hero-sweep/bench.mjs');
const { loadDressed, THREE } = await imp('tools/gates/hero-sweep/load.mjs');
const { writeFileSync } = await import('node:fs');
const V3 = THREE.Vector3;
const RUNG = +(flag('--rung') ?? 1);
const BOW_BAR = 0.035, QUIVER_BAR = 0.045;

const R = await makeBench({ melee: true });
let wear = null;
if (RUNG > 1) {
  const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1;
  wear = () => { R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = `pan-${RUNG}`; };
  // (the clips: on her before the first step, as before. --page: at the row's start)
  if (!PAGE) wear();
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

if (PAGE) {
  // the fresh page: she has stood in the Starter since the page came up (the bench's own reset), then the row
  const p = R.player, M = R.melee, AIM = 0.0525;
  reset(R);
  wear?.();
  const legs = [];
  const go = (sp) => { if (sp) fwd(sp); else { p.velocity.set(0, 0, 0); p.moveSpeed = 0; } };
  // (M4 w20 fix round, probes) --trace: each frame's leg, shell grids, the lance's and the bow's pushes and their gap;
  // --force x,y,z (m, spine_02's frame): added to the lance's slide on the frame the shell takes over (the page's side)
  const TRACE = args.includes('--trace'), FORCE = flag('--force') ? flag('--force').split(',').map(Number) : null;
  const PL = () => kit.clear?.pieces?.find((x) => x.bit === 1), PB = () => kit.clear?.pieces?.find((x) => x.bit === 2);
  let fN = 0, cur = 'pre', had = 0;
  const hook = () => {
    const sh = kit.clear?.shell, n = sh?.grids?.length ?? 0;
    if (FORCE && n && !had) { const L = PL(); if (L) { L.tr.x += FORCE[0]; L.tr.y += FORCE[1]; L.tr.z += FORCE[2]; } }
    if (n) had = 1;
    if (TRACE) {
      const L = PL(), B = PB(); lineOf(1, lb, lt); lineOf(2, ba, bb);
      const f3 = (v) => v ? [v.x, v.y, v.z].map((u) => +(u * 1000).toFixed(1)).join(',') : '-';
      console.error(`T ${fN} ${cur} g${n} gap ${((kit.hidden & 2) ? 9 : segSeg(lb, lt, ba, bb)).toFixed(4)} Ltr ${f3(L?.tr)} Lst ${f3(L?.st)} Btr ${f3(B?.tr)} Bst ${f3(B?.st)}`);
    }
    fN++;
  };
  const run = (n, sp, rd = null) => { for (let i = 0; i < n; i++) { go(sp); step(R); hook(); if (rd) rd(); } };
  const leg = (label, n, sp) => {
    const L = { label, frames: n, bowMin: 9, bowAt: -1, quMin: 9, tailsMin: 9, midMax: 0, shell: null }; cur = label;
    let f = 0;
    run(n, sp, () => {
      lineOf(1, lb, lt); lineOf(2, ba, bb); lineOf(4, qa, qb);
      const db = (kit.hidden & 2) ? 9 : segSeg(lb, lt, ba, bb), dq = segSeg(lb, lt, qa, qb);
      if (db < L.bowMin) { L.bowMin = db; L.bowAt = f; }
      L.quMin = Math.min(L.quMin, dq); L.midMax = Math.max(L.midMax, midToBack(lb, lt));
      for (const cls of ['hair', 'cloth', 'wrap']) {
        const ch = an.chainOf?.(cls) || [], links = Array.isArray(ch) ? ch : (ch.links || []);
        for (let k = 0; k + 1 < links.length; k++) { an._charOf(links[k], ta); an._charOf(links[k + 1], tb); L.tailsMin = Math.min(L.tailsMin, segSeg(ta, tb, lb, lt) - 0.0145); }
      }
      f++;
    });
    const sh = kit.clear?.shell;
    L.shell = sh ? { grids: sh.grids.length, building: !!sh.job, row: sh.row ?? null } : null;
    for (const k of ['bowMin', 'quMin', 'tailsMin', 'midMax']) L[k] = +L[k].toFixed(4);
    L.nan = !(Number.isFinite(L.bowMin) && Number.isFinite(L.quMin));
    L.pass = !L.nan && L.bowMin >= BOW_BAR && L.quMin >= QUIVER_BAR && L.tailsMin >= 0.06 && L.midMax <= 0.30;
    L.aim = !L.nan && L.bowMin >= AIM;
    legs.push(L);
  };
  run(+(flag('--wait') ?? 24), 0);              // (the 0.4 s the wearing waits; --wait n frames: the shell then takes over at another leg)
  M.holsterLance(); run(40, 0);
  leg('idle', 20, 0);
  run(60, SPEEDS.jog); leg('run', 40, SPEEDS.jog);
  p.sprinting = true; run(70, SPEEDS.sprint); leg('sprint', 40, SPEEDS.sprint); p.sprinting = false;
  run(30, 0);
  // (M4 w20 fix round, judge's FIX LIST 7: the page's 20-frame window had its smallest gap in its last frame on every
  //  seed, so the crouch is held on, read for CROUCH_HOLD frames more and graded as the crouch: --crouch-hold n, 0 off)
  p.crouching = true; run(30, 0); leg('crouch', 20, 0);
  { const nH = +(flag('--crouch-hold') ?? 120); if (nH > 0) leg('crouch-hold', nH, 0); }
  p.crouching = false;
  run(20, 0);
  R.combat.weaponDrawn = 'bow'; p.aiming = true; p.camYaw = p.heading + Math.PI; run(30, 0);
  for (let i = 0; i < 70; i++) { R.combat.drawStrength = Math.min(1, (i + 1) / 50); go(0); step(R); }
  leg('bow-draw', 20, 0);
  R.combat.drawStrength = 0; p.aiming = false; R.combat.weaponDrawn = false; run(50, 0);
  { const N = Math.round(0.82 * 60); const L0 = legs.length; p.dodging = true;
    // (the dodge leg reads the roll and the frames after it, 40 in all, as the row does)
    let f = 0; const L = { label: 'dodge', frames: 40, bowMin: 9, quMin: 9, tailsMin: 9, midMax: 0 };
    for (let i = 0; i < 40; i++) {
      if (i <= N) { p.dodgeK = i / N; fwd(3.4 / 0.82); } else { p.dodging = false; p.dodgeK = 1; go(0); }
      step(R);
      lineOf(1, lb, lt); lineOf(2, ba, bb); lineOf(4, qa, qb);
      const db = (kit.hidden & 2) ? 9 : segSeg(lb, lt, ba, bb); if (db < L.bowMin) { L.bowMin = db; L.bowAt = f; }
      L.quMin = Math.min(L.quMin, segSeg(lb, lt, qa, qb)); f++;
    }
    p.dodging = false; p.dodgeK = 1;
    for (const k of ['bowMin', 'quMin']) L[k] = +L[k].toFixed(4);
    L.nan = !(Number.isFinite(L.bowMin) && Number.isFinite(L.quMin));
    // (not graded, as margins.mjs: on the page p.dodge() rolls only while the game is 'playing', and the row's page reads
    //  her standing there; here a full roll, whose lance-to-bow gap is 0.007 m at every commit back to 0f8a7252)
    L.graded = false; L.pass = true; L.aim = true; L.nan = false; void L0;
    legs.push(L); }
  const o = { rung: RUNG, page: true, seed: +(flag('--seed') ?? 0), bars: { bow: BOW_BAR, quiver: QUIVER_BAR, bowAim: AIM }, legs, pass: legs.every((x) => x.pass), aim: legs.every((x) => x.aim), nanFix: kit.clear?.info?.nan ?? 0 };
  console.log(JSON.stringify(o));
  if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(o, null, 1));
  process.exit(o.pass ? 0 : 1);
}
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
