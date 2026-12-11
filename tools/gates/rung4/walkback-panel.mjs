/**
 * M4 w21 (cloth lane, probe; reads only, grades nothing): THE BACK SASH PANEL AND THE STOWED LANCE IN gWalkBack, in Node.
 * The clip (hero-sweep/clips-handling.mjs gWalkBack) on a fresh bench (bench.mjs, the real animator, melee and grid cloth):
 * a walk (1.5 m/s), the lance drawn at 0.5 s and holstered at 1.8 s, the bow out at 2.8 s and stowed at 4.0 s, to 4.9 s.
 * The film's F15 heading and trade wind: --heading -2.3562 --wind 90,6.87 (deg round her from her front, + from her
 * right; m/s). Read per frame from --from s (default 2.75, the film's f165) on the back panel's particles, her level frame:
 *   leanColA/B  each edge column's chord (belt -> hem) leaning sideways in her frontal plane (deg; plumb 0)
 *   hemRoll     the hem row's tilt in her frontal plane (deg; level 0)
 *   hemBack     the hem row's middle behind the belt row's middle (m)
 *   width       the hem row's length over its length at the start
 *   over        particles behind the lance's line within 0.12 m of it (the panel on the lance's far side)
 *   node tools/gates/rung4/walkback-panel.mjs [--heading=R] [--wind=deg,mps] [--from=s] [--trace] [--dump s] [--png=out.png]
 * --png draws six moments (3.0-4.8 s) from behind (row 1) and from her side (row 2): her legs, the lance's cloth capsule
 * line (brown), the panel's grid (magenta). Prints one @@RESULT line.
 */
const T = (await import('node:path')).resolve((await import('node:path')).dirname((await import('node:url')).fileURLToPath(import.meta.url)), '../../..');
globalThis.__CALIMA_CLOTH = 2;
const args = process.argv.slice(2);
const RIG = await import(T + '/src/entities/anim/cloth/rig.js');
const { makeBench, step, reset, SPEEDS } = await import(T + '/tools/gates/hero-sweep/bench.mjs');
const q0 = console.log; console.log = () => {}; console.warn = () => {};
const R = await makeBench({ melee: true });
console.log = q0;
reset(R);
const p = R.player, an = R.an;
const HEAD = +(args.find((a) => a.startsWith('--heading='))?.slice(10) ?? 0); p.heading = HEAD;
const WIND = (args.find((a) => a.startsWith('--wind='))?.slice(7) || '0,0').split(',').map(Number);
const holdWind = () => { const h = p.heading, d = WIND[0] * Math.PI / 180, sp = WIND[1]; const sx = Math.cos(d) * Math.sin(h) - Math.sin(d) * Math.cos(h), sz = Math.cos(d) * Math.cos(h) + Math.sin(d) * Math.sin(h); an.wind.x = -sx * sp; an.wind.z = -sz * sp; };
const rig = RIG.peekClothRig(an), P = rig.pieces.find((x) => x.name === 'panelB'), L = rig.sys.colliders.find((c) => c.name === 'stowLance');
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
const C = P.C, Rr = P.R, x = P.x;
const rest = Math.hypot(...[0, 1, 2].map((k) => x[((Rr - 1) * C) * 3 + k] - x[((Rr - 1) * C + C - 1) * 3 + k]));
const PNG = args.find((a) => a.startsWith('--png='))?.slice(6); const SHOTS = [3.0, 3.3, 3.6, 4.0, 4.4, 4.8];
const { makeStrip } = await import(T + '/tools/gates/hero-sweep/png-strip.mjs'); const SS = makeStrip({ cols: SHOTS.length, rows: 2, w: 220, h: 300 });
const bone = (n) => { let r = null; R.model.traverse((o) => { if (!r && o.isBone && o.name === n) r = o; }); return r; };
const BN = ['pelvis', 'spine_03', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'].map(bone);
const acc = { roll: 0, rollMax: 0, lnL: 0, lnR: 0, lnMax: 0 }; let t = 0, f = 0; const out = []; let sumOver = 0, sumTw = 0, nT = 0, worstTw = 0, overFrames = 0, sumW = 0;
const FROM = +(args.find((a) => a.startsWith('--from='))?.slice(7) ?? 2.75);
while (t < 4.9) {
  const dt = 1 / 60; t += dt; f++;
  if (Math.abs(t - 0.5) < 0.009) R.melee.drawLance(30);
  if (Math.abs(t - 1.8) < 0.009) R.melee.holsterLance();
  if (Math.abs(t - 2.8) < 0.009) R.combat.weaponDrawn = 'bow';
  if (Math.abs(t - 4.0) < 0.009) R.combat.weaponDrawn = false;
  fwd(SPEEDS.walk); holdWind(); step(R, dt);
  if (t < FROM) continue;
  const h = p.heading, lx = Math.cos(h), lz = -Math.sin(h), bx = -Math.sin(h), bz = -Math.cos(h);
  // the lance's axis and the inside: toward her spine (the pelvis's world place, square to the axis)
  let over = 0;
  if (L.on) {
    const ax = L.a, d = [L.b[0] - ax[0], L.b[1] - ax[1], L.b[2] - ax[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    for (let i = C; i < C * Rr; i++) { const px = x[i * 3] - ax[0], py = x[i * 3 + 1] - ax[1], pz = x[i * 3 + 2] - ax[2]; let u = (px * d[0] + py * d[1] + pz * d[2]) / l2; if (u < 0 || u > 1) continue; const nx = px - d[0] * u, ny = py - d[1] * u, nz = pz - d[2] * u; const back = nx * bx + nz * bz; const r = Math.hypot(nx, ny, nz); if (back > 0 && r < 0.12) over++; }
  }
  const a0 = (Rr - 1) * C * 3, a1 = ((Rr - 1) * C + C - 1) * 3, hx = x[a1] - x[a0], hy = x[a1 + 1] - x[a0 + 1], hz = x[a1 + 2] - x[a0 + 2];
  // hem row in her level frame: its turn off her left axis about the vertical, toward her back
  const hl = -(hx * lx + hz * lz), hb = hx * bx + hz * bz; const tw = Math.atan2(Math.abs(hb), Math.abs(hl)) * 180 / Math.PI; const w = Math.hypot(hx, hy, hz) / rest;
  // frontal plane: her left (lft), up; the hem row's roll (deg: + its left end low), each edge column's sideways lean out
  const lft = (i) => -(x[i*3] * lx + x[i*3+2] * lz) * -1, upv = (i) => x[i*3+1];
  const hL = (Rr - 1) * C, hR = (Rr - 1) * C + C - 1;
  const roll = Math.atan2(upv(hR) - upv(hL), Math.abs(lft(hR) - lft(hL))) * 180 / Math.PI;
  const lean = (top, bot) => { const dx = lft(bot) - lft(top), dy = upv(top) - upv(bot); return Math.atan2(dx, dy) * 180 / Math.PI; };
  const lnL = lean(0, hL), lnR = lean(C - 1, hR);
  { const bk = (i) => (x[i*3] - p.position.x) * bx + (x[i*3+2] - p.position.z) * bz; let hb = 0, tb = 0; for (let c = 0; c < C; c++) { hb += bk((Rr - 1) * C + c) / C; tb += bk(c) / C; } acc.back = (acc.back || 0) + (hb - tb); acc.backMax = Math.max(acc.backMax || 0, hb - tb); }
  acc.roll += Math.abs(roll); acc.rollMax = Math.max(acc.rollMax, Math.abs(roll)); acc.lnL += lnL; acc.lnR += lnR; acc.lnMax = Math.max(acc.lnMax, Math.abs(lnL), Math.abs(lnR));
  const si = SHOTS.findIndex((v) => Math.abs(t - v) < 0.009);
  if (PNG && si >= 0) {
    const ox = p.position.x, oz = p.position.z;
    const view = (X, Y, Z, side) => { const l = (X - ox) * lx + (Z - oz) * lz, b = (X - ox) * bx + (Z - oz) * bz; return side ? [60 + b * 260, 300 - Y * 260] : [110 - l * 230, 300 - Y * 260]; };
    for (const side of [0, 1]) {
      const V = new (R.model.position.constructor)();
      const bp = BN.map((b) => b ? V.setFromMatrixPosition(b.matrixWorld).toArray() : null);
      const segs = [[0, 1], [0, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7]];
      for (const [a, c] of segs) if (bp[a] && bp[c]) { const A = view(...bp[a], side), B2 = view(...bp[c], side); SS.line(si, side, A[0], A[1], B2[0], B2[1], [150, 150, 150], 3); }
      if (L.on) { const A = view(...L.a, side), B2 = view(...L.b, side); SS.line(si, side, A[0], A[1], B2[0], B2[1], [120, 80, 20], 4); }
      for (let r = 0; r < Rr; r++) for (let c = 0; c < C; c++) { const i = r * C + c, A = view(x[i*3], x[i*3+1], x[i*3+2], side); if (c < C - 1) { const j = i + 1, B2 = view(x[j*3], x[j*3+1], x[j*3+2], side); SS.line(si, side, A[0], A[1], B2[0], B2[1], [220, 40, 180], 1); } if (r < Rr - 1) { const j = i + C, B2 = view(x[j*3], x[j*3+1], x[j*3+2], side); SS.line(si, side, A[0], A[1], B2[0], B2[1], [220, 40, 180], 1); } SS.dot(si, side, A[0], A[1], c === 0 ? [0, 0, 200] : [180, 0, 120], 2); }
    }
  }
  sumOver += over; if (over) overFrames++; sumTw += tw; nT++; worstTw = Math.max(worstTw, tw); sumW += w;
  if (args.includes('--dump') && Math.abs(t - +args[args.indexOf('--dump')+1]) < 0.009) { const loc = (X, Y, Z) => [-((X - p.position.x) * lx + (Z - p.position.z) * lz), Y - p.position.y, (X - p.position.x) * bx + (Z - p.position.z) * bz].map((v) => +v.toFixed(3)); console.log('LANCE', JSON.stringify(loc(...L.a)), JSON.stringify(loc(...L.b)), 'r', L.r0, 'on', L.on); for (let r = 0; r < Rr; r++) { const row = []; for (let c = 0; c < C; c++) { const i = r * C + c; row.push(loc(x[i*3], x[i*3+1], x[i*3+2]).join(',')); } console.log('ROW', r, row.join('  ')); } }
  if (args.includes('--trace') && f % 10 === 0) console.log('T', t.toFixed(2), 'over', over, 'tw', tw.toFixed(1), 'w', w.toFixed(2), 'lanceOn', L.on);
}
if (PNG) (await import('node:fs')).writeFileSync(PNG, SS.png());
console.log('@@RESULT', JSON.stringify({ frames: nT, overFrames, overMean: +(sumOver / nT).toFixed(2), twistMean: +(sumTw / nT).toFixed(1), twistMax: +worstTw.toFixed(1), widthMean: +(sumW / nT).toFixed(3), hemRollMean: +(acc.roll / nT).toFixed(1), hemRollMax: +acc.rollMax.toFixed(1), leanColA: +(acc.lnL / nT).toFixed(1), leanColB: +(acc.lnR / nT).toFixed(1), leanMax: +acc.lnMax.toFixed(1), hemBackMean: +(acc.back / nT).toFixed(3), hemBackMax: +acc.backMax.toFixed(3) }));
