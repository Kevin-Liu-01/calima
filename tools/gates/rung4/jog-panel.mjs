/**
 * M4 w23 (kit lane): DOES HER LEG SHOW THROUGH THE STARTER'S BACK PANEL AT A JOG? In Node (no browser). A check: exit 1
 * on a fail.
 *
 *   node tools/gates/rung4/jog-panel.mjs [--root <tree>] [--hole-bar 10] [--trace] [--json out.json]
 *
 * The clip is kStarterJogBack's (tools/gates/hero-sweep/clips-handling.mjs) as the page films it: the film's slate (the
 * lance drawn and put back, 3 s on her mark), the Starter with the lance holstered stood 0.6 s, a jog (W) 3.5 s, and the
 * stop after it (her speed eased up and down at the game's 5.5/s), on a fresh bench (bench.mjs: the real animator,
 * melee, hero rig, kit check and cloth), on F15's heading, in its gusting side wind (as the page read it, every 10
 * steps), with a chase camera behind her as the clip's lens (her head looks along the camera; without one her head, the
 * lance's carry and the stowed kit sat differently than on film). Step k here is the page's clip step k.
 *
 * GRADED: every step from the jog's start, her drawn meshes skinned as the renderer skins them and seen from straight
 * behind (panel-hole.mjs): the area where her drawn leg (trousers, wraps, skin) lies nearer the lens than the drawn back
 * panel by more than 2 mm, i.e. where the film shows her leg through the panel. The worst step's area at most --hole-bar
 * cm^2 (default 10: a few specks). Node at a5aa95e1: 0 cm^2 over the clip; 2fbf19e2: 153.8 at k138 (mid-jog); 1c2b903c
 * (the back panel's stave on): 340.6 at k264 (the stop; the page read 350.2 at k263 at 1c2b903c, 40.8 at 2fbf19e2).
 * Also printed (not graded): the deepest panel particle and drawn vertex inside a leg's cloth capsule, and the least
 * gap from a panel particle to the stowed bow's stave.
 * M4 w24 fix round (the panel judge's FIX LIST 2-3): --variant <name> reads the same clip with other wind or another way
 * into and out of the run (jog, gust15, steady, sprint, walk, roll, crouch, stand1; see VARIANTS below), on the same bar;
 * --variant all runs every one, one process each, at most 3 at a time, and passes only if all pass. Node, every variant:
 * a5aa95e1 fails sprint 127.8, walk 310.1 and crouch 49.0 cm^2 (the rest 0); bcd11a5d fails all eight (jog 340.3).
 * --root: import the game and the bench from another tree (a clean detached worktree of an older commit).
 * Probes: --trace (HOLE k area panel [depth percentiles]), --ppm k,.. --side k,.. --ppm-dir d (pictures), --legfit k,..
 * (her drawn leg vertices outside the leg capsules), --bulge k,.. [--bulge-near m] (what each panel particle near a leg needs
 * and has, legX), --fitdbg k,.. (each particle's bin in the left legs' fit tables, cloth/rig.js PANEL_LEG_FIT), --contact
 * (the panel's gaps to the stowed kit's capsules), --grid,
 * --dump, --trace-kit, --gust-scale f, --steady-wind, --no-cam.
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const path = await import('node:path');
const { fileURLToPath, pathToFileURL } = await import('node:url');
const ROOT = path.resolve(flag('--root') ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'));
const imp = (q) => import(pathToFileURL(path.join(ROOT, q)).href);
// (M4 w24, the blind judge's FIX LIST 2-3) --variant <name>: the same clip with other wind or another way into and out of
//  the run. Each is graded on the same bar. `all` runs every variant, one process each (at most 3 at a time), and passes
//  only if all pass. The variants:
//    jog       the clip as the page films it (the default)
//    gust15    the clip's gusts 1.5 times as strong              steady    a steady 6.87 m/s wind
//    sprint    a sprint (6.8 m/s, sprinting) 3.5 s and the stop  walk      a walk (1.5 m/s) 3.5 s and the stop
//    roll      a roll straight into the jog                      crouch    1 s crouched, straight into the jog
//    stand1    only 1 s on her mark before the jog (no 3 s wait after the slate's holster: 0 s)
const VARIANTS = {
  jog: {}, gust15: { gust: 1.5 }, steady: { steady: true }, sprint: { speed: 'sprint', sprint: true }, walk: { speed: 'walk' },
  roll: { pre: 'roll' }, crouch: { pre: 'crouch' }, stand1: { mark: 0, stand: 60 },
};
const VNAME = flag('--variant') ?? 'jog';
if (VNAME === 'all') {
  const { spawn } = await import('node:child_process');
  const names = Object.keys(VARIANTS), out = {}, rest = args.filter((a, i) => a !== '--variant' && args[i - 1] !== '--variant' && a !== '--json' && args[i - 1] !== '--json');
  const run1 = (nm) => new Promise((ok) => { let buf = ''; const ch = spawn(process.execPath, [fileURLToPath(import.meta.url), ...rest, '--variant', nm], { stdio: ['ignore', 'pipe', 'inherit'] }); ch.stdout.on('data', (d) => { buf += d; }); ch.on('close', () => { const m = buf.match(/@@RESULT (.*)/); out[nm] = m ? JSON.parse(m[1]) : { ok: false, err: 'no result' }; ok(); }); });
  const q = [...names]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await run1(q.shift()); }));
  for (const nm of names) console.log(nm.padEnd(8), out[nm].ok ? 'PASS' : 'FAIL', 'hole max', out[nm].holeMaxCm2, 'cm2 at k', out[nm].holeMaxK, 'sum', out[nm].holeSumCm2);
  const res = { ok: names.every((nm) => out[nm].ok), variants: out };
  if (flag('--json')) (await import('node:fs')).writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
  console.log('@@RESULT', JSON.stringify({ ok: res.ok, max: Object.fromEntries(names.map((nm) => [nm, out[nm].holeMaxCm2])) }));
  process.exit(res.ok ? 0 : 1);
}
const RIG = await imp('src/entities/anim/cloth/rig.js');
const PC = await imp('src/entities/anim/cloth/propCaps.js');
const { makeBench, step, reset, SPEEDS } = await imp('tools/gates/hero-sweep/bench.mjs');
const q0 = console.log; console.log = () => {}; console.warn = () => {};
const R = await makeBench({ melee: true });
console.log = q0;
reset(R);
const p = R.player, an = R.an;
const BAR = +(flag('--bar') ?? 0.004), SECS = +(flag('--secs') ?? 3.5), TRACE = args.includes('--trace');
// (her heading on F15's mark, and the camera behind her as the film's: her head follows the look, camYaw. Left at the
//  bench's reset (pi, behind heading 0) her head looked 38 deg off to her right, the lance's search kept the blade behind
//  that head's frontal plane by rolling the lance (beta 0.2-0.5 rad against the page's 0-0.05), and the stowed kit hung
//  some 0.1 m further off her back than on film)
p.heading = -2.3562; p.camYaw = p.heading + Math.PI;
// (...and the game's camera, which her head looks along (locomotionDriver.js _lookLayer): the bench has none, the
//  chase camera stands behind her, 2.8 m back and 1.45 m up, looking at her 1.05 m over her feet, as the clip's lens)
const { THREE } = await imp('tools/gates/hero-sweep/load.mjs');
const CAM = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 200);
if (!args.includes('--no-cam')) R.ctx.camera = CAM;
const camFollow = () => { const h = p.heading; CAM.position.set(p.position.x - Math.sin(h) * 2.8, p.position.y + 1.45, p.position.z - Math.cos(h) * 2.8); CAM.lookAt(p.position.x, p.position.y + 1.05, p.position.z); CAM.updateMatrixWorld(true); };
const WIND = [90, 6.87];
const VARIANTS0 = { gust15: { gust: 1.5 }, steady: { steady: true } };
// (the page's wind on the clip's steps: the trade wind's gusts on the film's own clock, read off the cloth's wind in the
//  page every 10th step of kStarterJogBack (rung4/jog-panel-page.mjs at 1c2b903c, m/s; its bearing does not move). In a
//  steady 6.87 m/s the hair and the wrap's tails stood further out at a jog and the lance's search laid the lance flatter
//  on her back than on film, and the bow lay 0.1 m further out. --steady-wind: the steady wind)
const GUST = [6.929, 7.034, 7.099, 7.119, 7.095, 7.026, 6.915, 6.767, 6.585, 6.377, 6.151, 5.915, 5.676, 5.444, 5.24, 5.091, 4.969, 4.877, 4.817, 4.79, 4.796, 4.832, 4.896, 4.982, 5.084, 5.197, 5.313, 5.425, 5.528];
let clipK = 0;
const GSCALE = +(flag("--gust-scale") ?? 1) * (VARIANTS0[flag('--variant') ?? 'jog']?.gust ?? 1);
const STEADY = args.includes("--steady-wind") || !!VARIANTS0[flag('--variant') ?? 'jog']?.steady;
const gust = (k) => GSCALE * gust0(k);
const gust0 = (k) => { if (STEADY) return WIND[1]; const u = Math.max(0, k - 1) / 10, i = Math.min(GUST.length - 2, Math.floor(u)), f = Math.min(1, u - i); return GUST[i] + (GUST[i + 1] - GUST[i]) * f; };
const holdWind = () => { camFollow?.(); const h = p.heading, d = WIND[0] * Math.PI / 180, sp = clipK > 0 ? gust(clipK) : WIND[1]; const sx = Math.cos(d) * Math.sin(h) - Math.sin(d) * Math.cos(h), sz = Math.cos(d) * Math.cos(h) + Math.sin(d) * Math.sin(h); an.wind.x = -sx * sp; an.wind.z = -sz * sp; };
const rig = RIG.peekClothRig(an), P = rig.pieces.find((x) => x.name === 'panelB');
if (!P) { console.log('@@RESULT', JSON.stringify({ ok: false, err: 'no panelB' })); process.exit(1); }
const LEGS = ['thighL', 'thighR', 'shinL', 'shinR'].map((n) => rig.sys.colliders.find((c) => c.name === n)).filter(Boolean);
const stave = () => { const S = PC.propCaps(an); return (PC.STAVE_SLOTS || []).some((k) => S[k]?.on); };
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
// depth of point (x,y,z) inside a tapered capsule's surface (m; + inside)
const depth = (K, x, y, z) => {
  const a = K.a, b = K.b, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz;
  let u = l2 > 0 ? ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
  const ex = x - a[0] - dx * u, ey = y - a[1] - dy * u, ez = z - a[2] - dz * u;
  return K.r0 + (K.r1 - K.r0) * u - Math.sqrt(ex * ex + ey * ey + ez * ez);
};
const C = P.C, Rr = P.R, X = P.x;
// the panel's drawn vertices (its own mesh's, skinned as the renderer skins them), the outfit mesh only
const VERTS = P.verts.filter((v) => v.mesh && v.mesh.isSkinnedMesh && !/caster/i.test(v.mesh.name || '') && v.mesh === P.verts[0].mesh);
const _v = new (R.model.position.constructor)();
// (the film's slate, tools/frames/page.mjs: the lance drawn and put back once (its hand, carry and stow fields are unset
//  until the first draw: without it the stowed kit hangs some 0.1 m further off her back than on the page), then 3 s on
//  her mark; then the clip's own holster)
const VAR = VARIANTS[VNAME];
if (!VAR) { console.log('@@RESULT', JSON.stringify({ ok: false, err: `no variant ${VNAME}` })); process.exit(1); }
const MARK = VAR.mark ?? 3, STAND = VAR.stand ?? 36, RUN_SPEED = SPEEDS[VAR.speed ?? 'jog'];
const M = R.melee;
M.drawLance(0.2);
for (let i = 0; i < 120 && !(M.stance === 'ready' || M.lanceInHand === true); i++) { holdWind(); step(R, 1 / 60); }
for (let i = 0; i < 240; i++) { if (!M.active && M.stance !== 'holstered' && M.stance !== 'holster') M.holsterLance(true); if (!M.active && M.stance === 'holstered') break; holdWind(); step(R, 1 / 60); }
p.velocity.set(0, 0, 0); p.moveSpeed = 0;
for (let i = 0; i < Math.round(MARK * 60); i++) { holdWind(); step(R, 1 / 60); }
M.holsterLance();
let t = 0, n = 0, bad = 0, vbad = 0, vsum = 0;
const HOLE = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'panel-hole.mjs')).href);
const HOLE_FROM = +(flag('--hole-from') ?? 37);
let holeSum = 0; const holeMax = { a: 0, k: 0, panel: 0 };
const CONTACT = args.includes('--contact');
const LEGFIT = (flag('--legfit') || '').split(',').filter(Boolean).map(Number);
const BULGE = (flag('--bulge') || '').split(',').filter(Boolean).map(Number);
const SIDE = (flag('--side') || '').split(',').filter(Boolean).map(Number);
const PPM = (flag('--ppm') || '').split(',').filter(Boolean).map(Number);
const GRID = (flag('--grid') || '').split(',').filter(Boolean).map(Number);
const TRACE_KIT = args.includes('--trace-kit');
const DUMP = (flag('--dump') || '').split(',').filter(Boolean).map(Number);
const LOW = +(flag('--low') ?? 0.35), VBAR = +(flag('--vbar') ?? 0.005);
const vmost = { n: 0, t: 0 }; let staveGap = 9, staveMin = 9;
const vworst = { d: -1, t: 0, leg: '', vt: 0 };
const worst = { d: -1, t: 0, leg: '', row: -1, col: -1, stave: false };
const holdIdle = () => { p.velocity.set(0, 0, 0); p.moveSpeed = 0; };
for (let i = 0; i < STAND; i++) { clipK = Math.min(36, i + 1); holdIdle(); holdWind(); step(R, 1 / 60); }
// (w24 variants: what comes straight before the run. A roll (0.82 s, 3.4 m, as player.js runs it) or a crouch (1 s still)
//  ends on the run's first step; the hole is graded from the run's first step, as in the default clip)
if (VAR.pre === 'roll') { p.dodging = true; const N = Math.round(0.82 * 60); for (let i = 0; i <= N; i++) { p.dodgeK = i / N; fwd(3.4 / 0.82); holdWind(); step(R, 1 / 60); } p.dodging = false; p.dodgeK = 1; }
if (VAR.pre === 'crouch') { p.crouching = true; for (let i = 0; i < 60; i++) { holdIdle(); holdWind(); step(R, 1 / 60); } p.crouching = false; }
if (VAR.sprint) p.sprinting = true;
// (the page's player: her speed eases to the asked one, THREE.MathUtils.damp at 5.5/s (player.js), and she stops the same way)
const steps = Math.round(SECS * 60), STOP = Math.round(+(flag('--stop') ?? 0.6) * 60), ease = 1 - Math.exp(-5.5 / 60);
let sp = 0;
for (let s = 0; s < steps + STOP; s++) {
  if (s === steps) p.sprinting = false;
  sp += ((s < steps ? RUN_SPEED : 0) - sp) * ease;
  globalThis.__jpK?.(s + 37); clipK = s + 37;
  fwd(sp); holdWind(); step(R, 1 / 60); t += 1 / 60; n++;
  let d = -1, leg = '', at = -1;
  for (const K of LEGS) for (let i = C; i < C * Rr; i++) { const q = depth(K, X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); if (q > d) { d = q; leg = K.name; at = i; } }
  R.model.updateMatrixWorld(true);
  let dv = -1, vleg = '', vat = -1, nin = 0;
  for (const v of VERTS) { v.mesh.getVertexPosition(v.i, _v); _v.applyMatrix4(v.mesh.matrixWorld); let dd = -1; for (const K of LEGS) { const q = depth(K, _v.x, _v.y, _v.z); if (q > dd) dd = q; if (q > dv) { dv = q; vleg = K.name; vat = v.t; } } if (v.t >= LOW && dd > VBAR) nin++; }
  { const S = PC.propCaps(an); let sg = 9; for (const k of [...(PC.STAVE_SLOTS || []), 'stowString']) { const c = S[k]; if (!c?.on) continue; const K = { a: [c.a.x, c.a.y, c.a.z], b: [c.b.x, c.b.y, c.b.z], r0: c.r, r1: c.r }; for (let i = C; i < C * Rr; i++) sg = Math.min(sg, -depth(K, X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); } staveGap = sg; if (sg < staveMin) staveMin = sg; }
  if (GRID.includes(s + 37)) {
    const S = PC.propCaps(an), st = [...(PC.STAVE_SLOTS || []), 'stowString'].map((k) => S[k]).filter((c) => c?.on).map((c) => ({ a: [c.a.x, c.a.y, c.a.z], b: [c.b.x, c.b.y, c.b.z], r0: c.r, r1: c.r }));
    const inv = R.model.matrixWorld.clone().invert();
    console.log('GRID k', s + 37, 'cells: leg depth mm (thighL/shinL best) | stave gap mm | legC | back m');
    for (let r = 0; r < Rr; r++) { const row = []; for (let c = 0; c < C; c++) { const i = r * C + c; let ld = -1, ln = ''; for (const K of LEGS) { const q = depth(K, X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); if (q > ld) { ld = q; ln = K.name; } } let sg = 9; for (const K of st) sg = Math.min(sg, -depth(K, X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); _v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]).applyMatrix4(inv); row.push(`${(ld * 1000).toFixed(0)}${ln.slice(0, 1)}${ln.slice(-1)}|${(sg * 1000).toFixed(0)}|${P.legC?.[i] ?? '-'}|${(-_v.z).toFixed(2)},${_v.y.toFixed(2)},${(-_v.x).toFixed(2)}`); } console.log(' r' + r, row.join('  ')); }
  }
  if (DUMP.includes(s + 37)) {
    const inv = R.model.matrixWorld.clone().invert(), loc = (x, y, z) => { _v.set(x, y, z).applyMatrix4(inv); return [+_v.x.toFixed(4), +_v.y.toFixed(4), +_v.z.toFixed(4)]; };
    const S = PC.propCaps(an);
    const km = R.hero.kit.meshes[0], g = km.geometry, PI = g.getAttribute('_piece'), PO = g.getAttribute('position'), kit = {};
    km.updateMatrixWorld(true);
    for (const bit of [1, 2, 4]) { let lo = -1, hi = -1; for (let i = 0; i < PO.count; i++) { if ((Math.round(PI.getX(i)) & bit) === 0) continue; if (lo < 0 || PO.getY(i) < PO.getY(lo)) lo = i; if (hi < 0 || PO.getY(i) > PO.getY(hi)) hi = i; } if (lo < 0) continue; km.getVertexPosition(lo, _v); km.localToWorld(_v); const A = loc(_v.x, _v.y, _v.z); km.getVertexPosition(hi, _v); km.localToWorld(_v); kit[bit] = [A, loc(_v.x, _v.y, _v.z)]; }
    const bn = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head'].map((nm) => { const b = an.b[nm]?.bone; if (!b) return null; b.getWorldPosition(_v); return loc(_v.x, _v.y, _v.z); });
    console.log('DUMP', s + 37, JSON.stringify({ bn, kit, legs: LEGS.map((K) => ({ n: K.name, a: loc(...K.a), b: loc(...K.b), r0: K.r0, r1: K.r1 })), caps: [...(PC.STAVE_SLOTS || []), 'stowString', 'stowLance', 'stowBow'].map((k) => S[k]?.on ? { n: k, a: loc(S[k].a.x, S[k].a.y, S[k].a.z), b: loc(S[k].b.x, S[k].b.y, S[k].b.z), r: S[k].r } : { n: k, off: true }), parts: Array.from({ length: C * Rr }, (_, i) => loc(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])) }));
  }
  if (TRACE_KIT && (s === 0 || s === 43)) { const c = R.hero.kit.carry, hc = new (R.model.position.constructor)(), hf = hc.clone(); an.skull(hc, hf); console.log('SKULL', s + 37, JSON.stringify([hc.x, hc.y, hc.z, hf.x, hf.y, hf.z].map((x) => +x.toFixed(4))), JSON.stringify([c.butt.x, c.butt.y, c.butt.z, c.tip.x, c.tip.y, c.tip.z].map((x) => +x.toFixed(4)))); }
  if (TRACE_KIT && s === 0) { const c = R.hero.kit.carry, b0 = c.butt.clone(), t0 = c.tip.clone(); console.log('VIOL now', JSON.stringify(c.debugViol()), JSON.stringify(b0), JSON.stringify(t0)); c.butt.set(0.2808, 0.6205, -0.1508); c.tip.set(-0.6297, 1.8387, -0.1131); console.log('VIOL page pose', JSON.stringify(c.debugViol())); c.butt.copy(b0); c.tip.copy(t0); }
  if (TRACE_KIT && (s % 20 === 3 || s < 4)) { const c = R.hero.kit.carry; console.log('CARRY', s + 37, JSON.stringify([+c.alpha.toFixed(4), +c.beta.toFixed(4), +c.sl.toFixed(4), c._lastFeas, +(c._tA ?? 0).toFixed(4), +(c._tB ?? 0).toFixed(4), c.out?.active])); }
  if (TRACE_KIT) { const S = PC.propCaps(an), c = S.stowStave2, inv = R.model.matrixWorld.clone().invert(); const K = R.hero.kit.clear; if (c?.on && (s % 6 === 0 || s >= steps - 2)) { _v.set(c.a.x, c.a.y, c.a.z).applyMatrix4(inv); console.log('KIT', s + 37, 'bz', _v.z.toFixed(4), JSON.stringify(K ? { ok: !!K.ok, bow: +K.info.bow.toFixed(4), bowGap: +K.info.bowGap.toFixed(4), lance: +K.info.lance.toFixed(4), quiver: +K.info.quiver.toFixed(4) } : null)); } }
  if (CONTACT && s + 37 >= +(flag("--ct-from") ?? 230) && s + 37 <= +(flag("--ct-to") ?? 270)) {
    const cols = rig.sys.colliders, out = [];
    for (let c = 0; c < cols.length; c++) { const K = cols[c]; if (!K.on || !(P.mask & K.bit) || !/stow|Stave|String/.test(K.name)) continue; let g = 9, n = 0; const oc = P.offC ? P.offC[c] : P.off; for (let i = C; i < C * Rr; i++) { const q = -depth(K, X[i * 3], X[i * 3 + 1], X[i * 3 + 2]) - oc; if (q < g) g = q; if (q < 0.002) n++; } out.push(`${K.name}:${(g * 1000).toFixed(0)}/${n}`); }
    console.log('CT', s + 37, out.join(' '));
  }
  if (LEGFIT.includes(s + 37)) {
    // (a probe: how far her drawn leg vertices lie outside the legs' cloth capsules (their outer radius), by joint)
    const LG = rig.sys.colliders.filter((c) => /^(thigh|shin)[LR]$/.test(c.name)), by = {};
    R.model.traverseVisible((m) => { if (!m.isSkinnedMesh) return; const g = m.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = g.getAttribute('position').count, bones = m.skeleton.bones; for (let i = 0; i < n; i++) { let bw = -1, bb = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bb = si.getComponent(i, c); } } const nm = bones[bb]?.name || ''; if (!/thigh|calf|knee/i.test(nm) || /^cl_|^dyn_|coat_/.test(nm)) continue; m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); let o = -9; for (const K of LG) o = Math.max(o, depth(K, _v.x, _v.y, _v.z)); const key = m.name + '|' + nm; (by[key] || (by[key] = [])).push(-o); } });
    for (const [k2, a] of Object.entries(by)) { a.sort((x, y) => x - y); console.log('LEGFIT', s + 37, k2, a.length, [0.5, 0.9, 0.99, 1].map((f) => (a[Math.min(a.length - 1, Math.floor(f * a.length))] * 1000).toFixed(0)).join('/')); }
  }
  if (BULGE.includes(s + 37)) {
    // (a probe: per panel particle on a leg capsule (within its stand-off + 3 mm), how far her drawn leg (trousers, wraps)
    //  stands outside that capsule in the particle's own direction off its axis (vertices within 25 deg and 4 cm along it):
    //  the stand-off the particle would need there; and per leg, the drawn leg's outward extent by sector and along it)
    const LG = rig.sys.colliders.filter((c) => /^(thigh|shin)[LR]$/.test(c.name)), pts = [];
    R.model.traverseVisible((m) => { if (!m.isSkinnedMesh || m.material?.colorWrite === false) return; const g = m.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = g.getAttribute('position').count, bones = m.skeleton.bones; if (!si) return; for (let i = 0; i < n; i++) { let bw = -1, bb = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bb = si.getComponent(i, c); } } const nm = bones[bb]?.name || ''; if (!/thigh|calf|knee/i.test(nm) || /^cl_|^dyn_|coat_/.test(nm)) continue; m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); pts.push(_v.x, _v.y, _v.z); } });
    const e = R.model.matrixWorld.elements, fl = Math.hypot(e[8], e[9], e[10]), F = [e[8] / fl, e[9] / fl, e[10] / fl];
    const geo = (K, x, y, z) => { const a = K.a, b = K.b, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), ax = [dx / L, dy / L, dz / L]; let u = ((x - a[0]) * ax[0] + (y - a[1]) * ax[1] + (z - a[2]) * ax[2]) / L; const uc = u < 0 ? 0 : u > 1 ? 1 : u; const ex = x - a[0] - dx * uc, ey = y - a[1] - dy * uc, ez = z - a[2] - dz * uc, r = Math.hypot(ex, ey, ez); return { u, r, out: r - (K.r0 + (K.r1 - K.r0) * uc), dir: [ex / r, ey / r, ez / r], ax, L }; };
    const lines = [];
    for (let i = C; i < C * Rr; i++) {
      let best = null, bd = 9; for (const K of LG) { const q = -depth(K, X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); if (q < bd) { bd = q; best = K; } }
      if (!best || bd > +(flag('--bulge-near') ?? 0.013)) continue;
      const g0 = geo(best, X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); let mx = -9;
      for (let j = 0; j < pts.length; j += 3) { const g1 = geo(best, pts[j], pts[j + 1], pts[j + 2]); if (Math.abs(g1.u - g0.u) * g1.L > 0.04 || g1.u < -0.05 || g1.u > 1.05) continue; const c = g1.dir[0] * g0.dir[0] + g1.dir[1] * g0.dir[1] + g1.dir[2] * g0.dir[2]; if (c < 0.906) continue; if (g1.out > mx) mx = g1.out; }
      const bk = -(g0.dir[0] * F[0] + g0.dir[1] * F[1] + g0.dir[2] * F[2]);
      const cb = rig.sys.colliders.indexOf(best), has = P.legX ? P.legX[i * P.legNC + cb] : 0;
      lines.push(`r${Math.floor(i / C)}c${i % C}:${best.name}@u${g0.u.toFixed(2)} gap${(bd * 1000).toFixed(0)} need${(mx * 1000).toFixed(0)} has${(has * 1000).toFixed(0)} back${bk.toFixed(2)}`);
    }
    console.log('BULGE', s + 37, lines.join('  '));
    for (const K of LG) { const sec = [[], [], []]; for (let j = 0; j < pts.length; j += 3) { let own = K, od = 9; for (const K2 of LG) { const q = -depth(K2, pts[j], pts[j + 1], pts[j + 2]); if (q < od) { od = q; own = K2; } } if (own !== K) continue; const g1 = geo(K, pts[j], pts[j + 1], pts[j + 2]); if (g1.u < 0 || g1.u > 1) continue; const ap = g1.ax[0] * F[0] + g1.ax[1] * F[1] + g1.ax[2] * F[2], bx = -(F[0] - g1.ax[0] * ap), by = -(F[1] - g1.ax[1] * ap), bz = -(F[2] - g1.ax[2] * ap), bl = Math.hypot(bx, by, bz) || 1; const c = (g1.dir[0] * bx + g1.dir[1] * by + g1.dir[2] * bz) / bl; const sct = c > 0.7 ? 0 : c > -0.3 ? 1 : 2; const ub = Math.min(4, Math.floor(g1.u * 5)); (sec[sct][ub] || (sec[sct][ub] = [])).push(g1.out); }
      console.log('LEGOUT', s + 37, K.name, ['back', 'side', 'front'].map((nm, si) => nm + ' ' + sec[si].map((a) => { if (!a) return '-'; a.sort((x, y) => x - y); return `${(a[Math.floor(a.length * 0.5)] * 1000).toFixed(0)}/${(a[Math.floor(a.length * 0.9)] * 1000).toFixed(0)}/${(a[a.length - 1] * 1000).toFixed(0)}`; }).join(' ')).join(' | ')); }
  }
  if ((flag('--fitdbg') || '').split(',').map(Number).includes(s + 37) && P.legT) {
    // (a probe: each panel particle's place in each left leg capsule's fit table, its lookup now and its legX)
    const cols = rig.sys.colliders, F = P.legFit, M4 = new THREE.Matrix4();
    for (const tb of P.legT) { const K = cols[tb.c]; if (!/L$/.test(tb.name)) continue; const e = M4.copy(K.boneA.matrixWorld).invert().elements, out = [];
      for (let i = C; i < C * Rr; i++) { const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2];
        const lx = e[0] * x + e[4] * y + e[8] * z + e[12] - tb.aL[0], ly = e[1] * x + e[5] * y + e[9] * z + e[13] - tb.aL[1], lz = e[2] * x + e[6] * y + e[10] * z + e[14] - tb.aL[2];
        const ax = tb.ax, u = (lx * ax[0] + ly * ax[1] + lz * ax[2]) / tb.L, uc = Math.max(0, Math.min(1, u)), rx = lx - ax[0] * uc * tb.L, ry = ly - ax[1] * uc * tb.L, rz = lz - ax[2] * uc * tb.L;
        const ang = Math.atan2(rx * tb.e2[0] + ry * tb.e2[1] + rz * tb.e2[2], rx * tb.e1[0] + ry * tb.e1[1] + rz * tb.e1[2]), gap = Math.hypot(rx, ry, rz) * tb.s - (K.r0 + (K.r1 - K.r0) * uc);
        if (gap > 0.12) continue;
        const iu = Math.floor((u - F.u0) / (F.u1 - F.u0) * F.nu), ia = Math.floor((ang + Math.PI) / (2 * Math.PI) * F.na);
        out.push(`r${Math.floor(i / C)}c${i % C}:u${u.toFixed(2)}/a${ia} gap${(gap * 1000).toFixed(0)} tab${iu >= 0 && iu < F.nu ? Math.round(tb.tab[iu * F.na + ia] * 1000) : '-'} lx${Math.round(P.legX[i * P.legNC + tb.c] * 1000)}`); }
      console.log('FIT', s + 37, tb.name, out.join('  ')); }
  }
  if (SIDE.includes(s + 37)) {
    // (a probe: her left side, b back / y up, from x right > -0.05 (her left half): grey leg vertices, magenta panel ones, blue panel particles)
    const W = 300, H = 300, img = new Uint8Array(W * H * 3).fill(250), put = (b, y, c) => { const i = Math.round(150 + b * 400), j = Math.round(290 - y * 400 + 100); if (i < 0 || i >= W || j < 0 || j >= H) return; img.set(c, (j * W + i) * 3); };
    const inv = R.model.matrixWorld.clone().invert();
    R.model.traverseVisible((m) => { if (!m.isSkinnedMesh) return; const g = m.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = g.getAttribute('position').count, bones = m.skeleton.bones; for (let i = 0; i < n; i++) { let bw = -1, bb = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bb = si.getComponent(i, c); } } const nm = bones[bb]?.name || ''; const kind = /^cl_panelB_/.test(nm) ? 1 : /thigh_l|calf_l|knee_l/i.test(nm) && !/^cl_|^dyn_/.test(nm) ? 2 : 0; if (!kind) continue; m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); put(-_v.z, _v.y, kind === 1 ? [220, 60, 190] : [110, 90, 70]); } });
    for (let i = 0; i < C * Rr; i++) { _v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]).applyMatrix4(inv); for (let d = -1; d <= 1; d++) { put(-_v.z + d / 400, _v.y, [0, 0, 255]); put(-_v.z, _v.y + d / 400, [0, 0, 255]); } }
    const head = `P6 ${W} ${H} 255\n`; (await import('node:fs')).writeFileSync(`${flag('--ppm-dir') || '.'}/side-${s + 37}.ppm`, Buffer.concat([Buffer.from(head), Buffer.from(img)]));
  }
  if (PPM.includes(s + 37)) { const h = HOLE.holeArea(R.model, { ppm: true }); (await import('node:fs')).writeFileSync(`${flag('--ppm-dir') || '.'}/hole-${s + 37}.ppm`, h.ppm); }
  if (s >= HOLE_FROM - 37) { const h = HOLE.holeArea(R.model, { depths: TRACE }); holeSum += h.hole; if (h.hole > holeMax.a) Object.assign(holeMax, { a: h.hole, k: s + 37, panel: h.panel }); if (TRACE) console.log('HOLE', s + 37, h.hole, h.panel, JSON.stringify(h.depthMm || null)); }
  if (nin > vmost.n) Object.assign(vmost, { n: nin, t }); vsum += nin;
  if (dv > vworst.d) Object.assign(vworst, { d: dv, t, leg: vleg, vt: vat });
  if (dv > BAR) vbad++;
  if (d > BAR) bad++;
  if (d > worst.d) Object.assign(worst, { d, t, leg, row: Math.floor(at / C), col: at % C, stave: stave() });
  if (TRACE && (s % 6 === 0 || s >= steps - 2)) console.log('k', s + 37, 'T', t.toFixed(2), 'deepest', (d * 1000).toFixed(1), 'mm', leg, 'row', Math.floor(at / C), 'stave', stave(), 'vert', (dv * 1000).toFixed(1), vleg, 'vt', (+vat).toFixed(2), 'sp', sp.toFixed(2), 'w', rig.sys.wind.x.toFixed(2), rig.sys.wind.z.toFixed(2), 'nin', nin, 'staveGap', (staveGap * 1000).toFixed(1));
}
const HOLE_BAR = +(flag('--hole-bar') ?? 10);
const res = { variant: VNAME, ok: holeMax.a <= HOLE_BAR, holeBar: HOLE_BAR, bar: BAR, steps: n, badSteps: bad, worstMm: +(worst.d * 1000).toFixed(1), worstT: +worst.t.toFixed(3), worstLeg: worst.leg, worstRow: worst.row, worstCol: worst.col, rows: Rr, staveOnAtWorst: worst.stave, verts: VERTS.length, vertBadSteps: vbad, vertWorstMm: +(vworst.d * 1000).toFixed(1), vertWorstT: +vworst.t.toFixed(3), vertWorstLeg: vworst.leg, vertWorstAlong: +(+vworst.vt).toFixed(2), vertsInMost: vmost.n, vertsInMostT: +vmost.t.toFixed(3), vertsInSum: vsum, staveGapMinMm: +(staveMin * 1000).toFixed(1), holeMaxCm2: holeMax.a, holeMaxK: holeMax.k, holeSumCm2: +holeSum.toFixed(1), root: ROOT };
if (flag('--json')) (await import('node:fs')).writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
console.log('@@RESULT', JSON.stringify(res));
process.exit(res.ok ? 0 : 1);
