/**
 * M4 w18 (R-M4-64): the three thin clearances, in Node, on many "pages". Each run is one page: its own step pattern
 * (1, 2 or 4 steps per drawn frame, as the page at 60, 30 and 17 frames a second; a little uneven, a half step now and
 * then), its own sim clock when the row starts (the wind's gusts are three sines on that clock, secondaryMotion.js), and
 * the trade wind from another side of her (5.5 m/s, from 45 deg + 137.5 deg a page). The row reads once a drawn frame, as the page does.
 *
 *   A100  the page row's sequence (idle 20, run 40, sprint 40, crouch 20, bow aim and draw 20, holster, dodge 40) and its
 *         reads: the hair, cloth and wrap chains' links against the stowed lance's line (lowest to highest kit vertex),
 *         less 0.0145 m; bar 0.06. Its other clauses too (middle <= 0.30 m off her upper back, 30-60 deg, blade 0.20-0.70 m
 *         over her right shoulder, tip > 0.15 m right of her spine, the shaft's axis >= 0.035 m off the bow's and >= 0.045
 *         off the quiver's), graded on every leg but the roll (here a full roll; on the page p.dodge() rolls only while the
 *         game is 'playing', so the page may read her standing there).
 *   A104  ready, then the holster, 140 frames: the haft (debugMelee) against all 32 back-hair strands; bar 0.02.
 *   STOW  A-stow-clearance's legs: sprint 4 s, crouched 0.6 s, crouch walk 2 s, a standing roll 0.8 s: each stowed
 *         piece's lowest 6 % against her calf capsules (0.05 m round) and heel capsules (0.04 m); bar 0.05.
 *
 *   node tools/gates/hero-sweep/margins.mjs [--rung 1|4] [--rows A100,A104,STOW] [--runs 6] [--from 0] [--json out.json]
 *        [--stages]   (A100: the tail gap after each kitClear stage, at the worst frame)  [--kdebug]  (kitClear's debug lines)
 *        A104DBG=1    (A104: each holster frame's hair gap, its strand, the holster's share done, the nearest hair bone against
 *                      the cloth's heldLance and stowLanceTail capsules less their radii, and the held haft's ends and that
 *                      bone off the place the lance lands)
 *        A100FR=<leg> with --stages: every frame of that A100 leg, not only its worst.  LFDBG=<leg>: in that A100 leg, the
 *        lance's and quiver's push (tr) before and after _seatLance, _offTails and _legsOnFeet.  STOWDBG=<leg>: each frame of
 *        that STOW leg (gap, piece, leg, roll state); with OLDBG=1 also each _offLegs call on the quiver (gap before and
 *        after, its clothes' gap, its push and turn: at MAX_SHIFT / MAX_TURN it has no slack left)
 *   A fresh page is a fresh process: `--from n --runs 1`, one row a process (R-M4-66: rows run one after another in one
 *   process carry state over, a bow draw's pushes into the next row's lance).
 *
 * Margin bars (R-M4-64: the Node worst case at 1.5x the page bar): A100 0.09, A104 0.03, STOW 0.075.
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, SPEEDS } = await import('./bench.mjs');
const { loadDressed, THREE } = await import('./load.mjs');
const { KitClear } = await import('../../../src/hero/kitClear.js');
const { writeFileSync } = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
const RUNG = +(flag('--rung') ?? 1), RUNS = +(flag('--runs') ?? 6), FROM = +(flag('--from') ?? 0);
if (process.env.A104DBG) globalThis.__propCaps = (await import('../../../src/entities/anim/cloth/propCaps.js')).propCaps;
const ROWS = (flag('--rows') || 'A100,A104,STOW').split(',');
const STAGES = args.includes('--stages');
const BAR = { A100: 0.06, A104: 0.02, STOW: 0.05 }, MARGIN = { A100: 0.09, A104: 0.03, STOW: 0.075 };

const quiet = console.log; console.log = () => {}; console.warn = () => {};
const R = await makeBench({ melee: true });
if (RUNG > 1) {
  const A = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${RUNG}.glb`) });
  R.ctx.assets.models.armorPan4 = A.parts.heroOutfitPan1;
  R.hero.outfit.equip('armorPan4');
  R.hero.loadout.armorId = `pan-${RUNG}`;
}
console.log = quiet;
const { an, model, player: p } = R, M = R.melee, b = an.b;
const kit = R.hero.kit, km = kit.meshes[0];
const g = km.geometry, PI = g.getAttribute('_piece'), PO = g.getAttribute('position');
const ext = {}, low = {};
const PIECES = { lance: 1, bow: 2, quiver: 4 };
for (const [name, bit] of Object.entries(PIECES)) {
  let lo = -1, hi = -1, ylo = 9, yhi = -9;
  for (let i = 0; i < PO.count; i++) {
    if ((Math.round(PI.getX(i)) & bit) === 0) continue;
    const y = PO.getY(i);
    if (lo < 0 || y < PO.getY(lo)) lo = i;
    if (hi < 0 || y > PO.getY(hi)) hi = i;
    ylo = Math.min(ylo, y); yhi = Math.max(yhi, y);
  }
  ext[bit] = [lo, hi];
  const cut = ylo + (yhi - ylo) * 0.06, ids = [];
  for (let i = 0; i < PO.count; i++) if ((Math.round(PI.getX(i)) & bit) && PO.getY(i) <= cut) ids.push(i);
  low[name] = ids;
}
const lineOf = (bit, a, c) => {
  const e = ext[bit];
  km.updateMatrixWorld(true);
  km.getVertexPosition(e[0], a); km.localToWorld(a); an._charOfWorld(a.clone(), a);
  km.getVertexPosition(e[1], c); km.localToWorld(c); an._charOfWorld(c.clone(), c);
};
const segPt = (q, A, B) => { const ab = B.clone().sub(A), t = Math.max(0, Math.min(1, q.clone().sub(A).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return A.clone().addScaledVector(ab, t).distanceTo(q); };
const segSeg = (A, B, C, D) => { let m = 9; for (let i = 0; i <= 16; i++) m = Math.min(m, segPt(A.clone().lerp(B, i / 16), C, D)); return m; };
const ta = new V3(), tb = new V3(), lb = new V3(), lt = new V3();
/** the row's tails clause, now; and which chain and link */
const tails = () => {
  lineOf(1, lb, lt);
  let m = 9, at = null;
  for (const cls of ['hair', 'cloth', 'wrap']) {
    const ch = an.chainOf?.(cls) || [], links = Array.isArray(ch) ? ch : (ch.links || []);
    for (let k = 0; k + 1 < links.length; k++) { an._charOf(links[k], ta); an._charOf(links[k + 1], tb); const d = segSeg(ta, tb, lb, lt) - 0.0145; if (d < m) { m = d; at = `${cls}:${k}`; } }
  }
  return [m, at];
};
const oq = { s3: new V3(), uR: new V3(), uL: new V3(), a0: new V3(), a1: new V3(), lat: new V3(), up: new V3(), f: new V3(), ba: new V3(), bb: new V3(), qa: new V3(), qb: new V3() };
/** A100's other clauses for the lance's line B-T (her frame), as the page row reads them */
const other = (B, T) => {
  an._charOf(b.spine3.bone, oq.s3); an._charOf(b.upArmR.bone, oq.uR); an._charOf(b.upArmL.bone, oq.uL);
  oq.lat.subVectors(oq.uL, oq.uR); oq.lat.y = 0; oq.lat.normalize();
  an._charOf(b.pelvis.bone, oq.a0); an._charOf(b.neck1.bone, oq.a1);
  oq.up.subVectors(oq.a1, oq.a0).normalize(); oq.f.crossVectors(oq.lat, oq.up).normalize();
  const back = oq.s3.clone().addScaledVector(oq.f, -0.13), m = B.clone().add(T).multiplyScalar(0.5), d = T.clone().sub(B).normalize();
  lineOf(2, oq.ba, oq.bb); lineOf(4, oq.qa, oq.qb);
  return { mid: m.distanceTo(back), tilt: Math.acos(Math.min(1, Math.abs(d.y))) * 180 / Math.PI, blade: T.y - oq.uR.y,
    tip: -(T.clone().sub(oq.s3).dot(oq.lat)), bow: (kit.hidden & 2) ? 9 : segSeg(B, T, oq.ba, oq.bb), quiver: segSeg(B, T, oq.qa, oq.qb) };
};
const W = (e) => new V3().setFromMatrixPosition((e.bone || e).matrixWorld);
const vv = new V3();
const legGap = () => {
  model.updateMatrixWorld(true);
  let best = { gap: 9 }, gnd = 9, gndP = null;
  for (const [pc, ids] of Object.entries(low)) {
    if (pc !== 'lance' && (kit.hidden & PIECES[pc])) continue;
    for (const id of ids) {
      km.getVertexPosition(id, vv); km.localToWorld(vv);
      // (M4 w19: and its height over the terrain, as the page's row reads it (groundGap; graded only crouched))
      { const gy = R.ctx?.terrain?.getHeight ? R.ctx.terrain.getHeight(vv.x, vv.z) : 0; if (vv.y - gy < gnd) { gnd = vv.y - gy; gndP = pc; } }
      for (const [s, ca, fo, ba] of [['l', b.calfL, b.footL, b.ballL], ['r', b.calfR, b.footR, b.ballR]]) {
        const gc = segPt(vv, W(ca), W(fo)) - 0.05, gh = ba ? segPt(vv, W(fo), W(ba)) - 0.04 : 9, gg = Math.min(gc, gh);
        if (gg < best.gap) best = { gap: gg, piece: pc, leg: s + (gc <= gh ? ' calf' : ' heel'), where: model.worldToLocal(vv.clone()).toArray().map((q) => +q.toFixed(3)) };
      }
    }
  }
  best.ground = gnd; best.groundPiece = gndP;
  return best;
};

/* (--stages) the tail gap after each of kitClear's stages this step */
let stage = null;
if (process.env.LFDBG) { const P = KitClear.prototype; for (const nm of ['_legsOnFeet', '_offTails', '_seatLance']) { const f = P[nm]; P[nm] = function (...a) { const L = this.pieces.find((x) => x.bit === 1), Q = this.pieces.find((x) => x.bit === 4); const l0 = L?.tr.length(), q0 = Q?.tr.length(); const r = f.apply(this, a); if (globalThis.__lf) quiet('    ', nm, 'L.tr', l0?.toFixed(4), '->', L?.tr.length().toFixed(4), 'Q.tr', q0?.toFixed(4), '->', Q?.tr.length().toFixed(4), 'tailF', this.tailF); return r; }; } }
if (process.env.OLDBG) { const P = KitClear.prototype, f = P._offLegs, g = P._legGap; P._offLegs = function (X, b, gC, bar, step) { const g0 = g.call(this, X, b); const r = f.call(this, X, b, gC, bar, step); if (globalThis.__ol && X.bit === 4) quiet('     offLegs q', R.t.toFixed(3), 'bar', bar ?? 'LEG', 'gap', g0.toFixed(4), '->', g.call(this, X, b).toFixed(4), 'gC', gC?.toFixed?.(4), 'ret', r == null ? r : r.toFixed(4), 'tr', X.tr.length().toFixed(4), 'st', X.st.length().toFixed(4)); return r; }; }
if (args.includes('--kdebug')) KitClear.debug = (...a) => { if (a[0] === 'tails' || a[0] === 'legsOnFeet' || a[0] === 'legs') quiet('   kit', R.ctx.renderer.info.render.frame, ...a); };
if (STAGES) {
  const P = KitClear.prototype;
  for (const nm of ['_seatLance', '_seatQuiver', '_keepApart', '_midCap', '_tiltBand', '_offTails', '_legsOnFeet', '_bowOffLance']) {
    const f = P[nm];
    P[nm] = function (...a) { const r = f.apply(this, a); if (stage) stage[nm] = +tails()[0].toFixed(4); return r; };
  }
  const U = P.update;
  P.update = function (...a) { if (stage) stage.inKit = +tails()[0].toFixed(4); return U.apply(this, a); };
  const { HeroStowKit } = await import('../../../src/hero/stowkit.js');
  const { LanceCarry } = await import('../../../src/hero/carry.js');
  const H = HeroStowKit.prototype, Cu = LanceCarry.prototype.update, Hs = H.solve, Hk = H._kickLance, Hp = H._pressLance;
  H.solve = function (...a) { if (stage) stage.preSolve = +tails()[0].toFixed(4); return Hs.apply(this, a); };
  LanceCarry.prototype.update = function (...a) { const r = Cu.apply(this, a); if (stage) stage.carry = +tails()[0].toFixed(4); return r; };
  H._kickLance = function (...a) { const r = Hk.apply(this, a); if (stage) stage.kick = +tails()[0].toFixed(4); return r; };
  H._pressLance = function (...a) { const r = Hp.apply(this, a); if (stage) stage.press = +tails()[0].toFixed(4); return r; };
}

function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };

function oneRun(n) {
  const rand = rng(0x3a7 + n * 7919);
  const SUB = [1, 2, 4][n % 3], info = R.ctx.renderer.info.render;
  const one = (hook) => { hook?.(); if (!n) { step(R, 1 / 60); return; } const dt = (1 - 0.06 * rand()) / 60; if (rand() < 0.1) { step(R, dt / 2); hook?.(); step(R, dt / 2); } else step(R, dt); };
  /** one drawn frame: SUB steps, `hook` before each (the keys) */
  const frame = (hook) => { const f = info.frame; for (let i = 0; i < SUB; i++) { one(hook); info.frame = f; } info.frame = f + 1; };
  const frames = (k, hook) => { for (let i = 0; i < k; i++) frame(hook); };
  const secs = (s, hook, read) => { const n0 = Math.round(s * 60 / SUB); for (let i = 0; i < n0; i++) { frame(hook); read?.(); } };
  reset(R);
  // (the wind from another side for each page: turning her instead would be a teleport turn the kit and the cloth answer)
  const windFrom = (45 + n * 137.5) % 360;
  an.setWind(windFrom * Math.PI / 180, 5.5);
  // (the wind's gust phase: a different clock when the row starts)
  frames(20 + Math.floor(rand() * 400 / SUB));
  const out = { run: n, sub: SUB, t0: +R.t.toFixed(2), windFrom };

  if (ROWS.includes('A100')) {
    const rows = {};
    const worst = (label, k, hook) => {
      const r = rows[label] = { tails: 9, at: null, mid: 0, tilt: [90, 0], blade: [9, -9], tip: 9, bow: 9, quiver: 9 };
      globalThis.__lf = process.env.LFDBG === label;
      for (let i = 0; i < k; i++) {
        if (globalThis.__lf) quiet('   frame', i);
        if (STAGES) stage = {};
        frame(hook);
        const [t, at] = tails();
        if (t < r.tails) { r.tails = +t.toFixed(4); r.at = at; r.f = i; if (STAGES) r.stages = stage; }
        if (STAGES && process.env.A100FR === label) quiet(`   ${label} f${i}: ${JSON.stringify(stage)} -> ${+t.toFixed(4)} ${at}`);
        // (the row's other clauses: the middle off her upper back, the tilt, the blade over her right shoulder, the tip right
        //  of her spine, the shaft's axis off the bow's and the quiver's)
        lineOf(1, lb, lt);
        const c = other(lb, lt);
        r.mid = Math.max(r.mid, +c.mid.toFixed(4)); r.tilt = [Math.min(r.tilt[0], +c.tilt.toFixed(2)), Math.max(r.tilt[1], +c.tilt.toFixed(2))];
        r.blade = [Math.min(r.blade[0], +c.blade.toFixed(3)), Math.max(r.blade[1], +c.blade.toFixed(3))]; r.tip = Math.min(r.tip, +c.tip.toFixed(3));
        r.bow = Math.min(r.bow, +c.bow.toFixed(4)); r.quiver = Math.min(r.quiver, +c.quiver.toFixed(4));
      }
      stage = null; globalThis.__lf = false;
      const bad = [];
      if (!(r.mid <= 0.30)) bad.push('mid'); if (!(r.tilt[0] >= 30 && r.tilt[1] <= 60)) bad.push('tilt');
      if (!(r.blade[0] > 0.20 && r.blade[1] <= 0.70)) bad.push('blade'); if (!(r.tip > 0.15)) bad.push('tip');
      if (!(r.bow >= 0.035)) bad.push('bow'); if (!(r.quiver >= 0.045)) bad.push('quiver');
      // (not in the roll: on the page the row's p.dodge() rolls only while the game is 'playing'; the tails are read there too)
      r.otherBad = label === 'dodge' ? [] : bad;
    };
    M.holsterLance(); frames(40);
    worst('idle', 20);
    frames(60, () => fwd(SPEEDS.jog)); worst('run', 40, () => fwd(SPEEDS.jog));
    p.sprinting = true; frames(70, () => fwd(SPEEDS.sprint)); worst('sprint', 40, () => fwd(SPEEDS.sprint)); p.sprinting = false;
    fwd(0); frames(30);
    p.crouching = true; frames(30); worst('crouch', 20); p.crouching = false; frames(20);
    R.combat.weaponDrawn = 'bow'; p.aiming = true; frames(30);
    let ds = 0; frames(70, () => { ds = Math.min(1, ds + 1 / 40); R.combat.drawStrength = ds; });
    worst('bow-draw', 20, () => { R.combat.drawStrength = 1; });
    R.combat.drawStrength = 0; p.aiming = false; R.combat.weaponDrawn = false; frames(50);
    M.holsterLance(); for (let i = 0; i < 90 && M.stance !== 'holstered'; i++) frame();
    // (the roll as player.js runs it: 0.82 s on the clock, her root along rollProgress x 3.4 m; the row reads 40 frames)
    {
      let tt = 0, prog0 = an.rollProgress(0) ?? 0; p.dodging = true;
      const hook = () => { const dt = R.lastDt || 1 / 60; tt += dt; const k = Math.min(1, tt / 0.82); p.dodgeK = k; const pr = an.rollProgress(k) ?? k; const s = Math.max(0, pr - prog0) * 3.4; prog0 = pr; p.velocity.set(Math.sin(p.heading) * s / dt, 0, Math.cos(p.heading) * s / dt); if (k >= 1) { p.dodging = false; p.dodgeK = 1; p.velocity.set(0, 0, 0); } };
      worst('dodge', 40, hook);
      p.dodging = false; p.dodgeK = 1; fwd(0);
    }
    out.A100 = rows;
    out.A100min = Math.min(...Object.values(rows).map((r) => r.tails));
    out.A100other = Object.entries(rows).flatMap(([k, r]) => r.otherBad.map((x) => `${k}:${x}`));
    out.A100ext = { midMax: Math.max(...Object.values(rows).map((r) => r.mid)), tilt: [Math.min(...Object.values(rows).map((r) => r.tilt[0])), Math.max(...Object.values(rows).map((r) => r.tilt[1]))],
      bladeMin: Math.min(...Object.values(rows).map((r) => r.blade[0])), tipMin: Math.min(...Object.values(rows).map((r) => r.tip)), bowMin: Math.min(...Object.values(rows).map((r) => r.bow)), quiverMin: Math.min(...Object.values(rows).map((r) => r.quiver)) };
  }

  if (ROWS.includes('A104')) {
    M.drawLance(30); for (let i = 0; i < 180 && M.stance !== 'ready'; i++) frame(); frames(20);
    M.holsterLance();
    let hair = 9, at = null;
    for (let i = 0; i < 140; i++) {
      frame();
      const d = an.debugMelee();
      if (d && (d.hairClear ?? 9) < hair) { hair = d.hairClear; at = { i, stance: d.stance, dk: +(M._drawT / (M._holsterDur || 1)).toFixed(2), strand: d.hairArgmin }; }
      if (process.env.A104DBG && d) {
        const PC = globalThis.__propCaps(an), H = PC.heldLance, T = PC.stowLanceTail;
        // (the nearest hair bone, world, against the cloth's two capsules as the cloth last read them, less their radii)
        let hb = null; model.traverse((o) => { if (!hb && o.name === d.hairArgmin) hb = o; });
        const q = hb ? new V3().setFromMatrixPosition(hb.matrixWorld) : null, cap = (S) => (S.on && q ? +(segPt(q, new V3(S.a.x, S.a.y, S.a.z), new V3(S.b.x, S.b.y, S.b.z)) - S.r).toFixed(4) : null);
        console.log('  a104', i, d.stance, +(d.hairClear ?? 9).toFixed(4), d.hairArgmin, 'dk', +(M._drawT / (M._holsterDur || 1)).toFixed(2), 'held', H.on, cap(H), 'r', H.r, 'tailcap', T.on, cap(T), 'r', T.r, 'land', (() => { const C = kit.carry; if (!C || !(C.butt.lengthSq() > 1e-8)) return null; model.updateMatrixWorld(true); const A = C.butt.clone().applyMatrix4(model.matrixWorld), B = C.tip.clone().applyMatrix4(model.matrixWorld); return [+segPt(new V3(H.a.x, H.a.y, H.a.z), A, B).toFixed(3), +segPt(new V3(H.b.x, H.b.y, H.b.z), A, B).toFixed(3), q ? +segPt(q, A, B).toFixed(3) : null]; })());
      }
      if (d && d.stance === 'holstered' && i > 30) break;
    }
    out.A104 = { hair: +hair.toFixed(4), at };
    out.A104min = hair;
  }

  if (ROWS.includes('STOW')) {
    const legs = {};
    const take = (tag) => { globalThis.__ol = !!process.env.OLDBG; const r = legGap(); if (process.env.STOWDBG === tag) quiet('   ', tag, R.t.toFixed(3), r.gap.toFixed(4), r.piece, r.leg, 'dodging', p.dodging, (p.dodgeK ?? 0).toFixed(2), 'srW', (an._srW ?? 0).toFixed(2)); const L = legs[tag] || (legs[tag] = { gap: 9, ground: 9 }); const gr = L.ground, gp = L.groundPiece; if (r.gap < L.gap) Object.assign(L, r, { gap: +r.gap.toFixed(4) }); if (r.ground < gr) { L.ground = +r.ground.toFixed(4); L.groundPiece = r.groundPiece; } else { L.ground = gr; L.groundPiece = gp; } };
    p.sprinting = true; secs(0.8, () => fwd(SPEEDS.sprint));
    secs(4, () => fwd(SPEEDS.sprint), () => take('sprint')); p.sprinting = false; fwd(0); secs(0.3);
    p.crouching = true; secs(0.5); secs(0.6, null, () => take('crouch'));
    secs(0.4, () => fwd(SPEEDS.crouch)); secs(2, () => fwd(SPEEDS.crouch), () => take('crouchWalk'));
    p.crouching = false; fwd(0); secs(0.4);
    {
      let tt = 0, prog0 = an.rollProgress(0) ?? 0; p.dodging = true;
      const hook = () => { const dt = R.lastDt || 1 / 60; tt += dt; const k = Math.min(1, tt / 0.82); p.dodgeK = k; const pr = an.rollProgress(k) ?? k; const s = Math.max(0, pr - prog0) * 3.4; prog0 = pr; p.velocity.set(Math.sin(p.heading) * s / dt, 0, Math.cos(p.heading) * s / dt); if (k >= 1) { p.dodging = false; p.dodgeK = 1; p.velocity.set(0, 0, 0); } };
      secs(0.8, hook, () => take('dodge'));
      p.dodging = false; p.dodgeK = 1; fwd(0);
    }
    out.STOW = legs;
    out.STOWmin = Math.min(...Object.values(legs).map((r) => r.gap));
  }
  return out;
}

const all = [];
for (let n = FROM; n < FROM + RUNS; n++) {
  const o = oneRun(n); all.push(o);
  const parts = [];
  if (o.A100) parts.push('A100 tails ' + Object.entries(o.A100).map(([k, r]) => `${k} ${r.tails}${r.tails < MARGIN.A100 ? `(${r.at})` : ''}`).join(' ') + ` | other ${JSON.stringify(o.A100ext)}${o.A100other.length ? ' FAIL ' + o.A100other.join(',') : ''}`);
  if (o.A104) parts.push(`A104 holster hair ${o.A104.hair} (${o.A104.at?.stance} dk ${o.A104.at?.dk} ${o.A104.at?.strand})`);
  if (o.STOW) parts.push('STOW ' + Object.entries(o.STOW).map(([k, r]) => `${k} ${r.gap} ${r.piece}/${r.leg} ground ${r.ground} ${r.groundPiece}`).join(' '));
  quiet(`rung ${RUNG} run ${n} (sub ${o.sub}, t0 ${o.t0}, wind from ${o.windFrom} deg): ${parts.join(' | ')}`);
  if (STAGES && o.A100) for (const [k, r] of Object.entries(o.A100)) if (r.stages) quiet(`   ${k} f${r.f}: ${JSON.stringify(r.stages)} -> ${r.tails}`);
}
const sum = {};
for (const k of ['A100', 'A104', 'STOW']) {
  const xs = all.map((o) => o[k + 'min']).filter((x) => typeof x === 'number');
  if (!xs.length) continue;
  const w = Math.min(...xs);
  sum[k] = { worst: +w.toFixed(4), bar: BAR[k], margin: MARGIN[k], pass: w >= BAR[k], margined: w >= MARGIN[k] };
  if (k === 'A100') { sum[k].otherFails = all.flatMap((o) => o.A100other || []).length; const E = all.map((o) => o.A100ext).filter(Boolean);
    sum[k].other = { midMax: Math.max(...E.map((e) => e.midMax)), tiltMin: Math.min(...E.map((e) => e.tilt[0])), tiltMax: Math.max(...E.map((e) => e.tilt[1])), bladeMin: Math.min(...E.map((e) => e.bladeMin)), tipMin: Math.min(...E.map((e) => e.tipMin)), bowMin: Math.min(...E.map((e) => e.bowMin)), quiverMin: Math.min(...E.map((e) => e.quiverMin)) }; }
}
quiet(`rung ${RUNG} worst over ${RUNS} runs: ${JSON.stringify(sum)}`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify({ rung: RUNG, sum, runs: all }, null, 1));
process.exit(0);
