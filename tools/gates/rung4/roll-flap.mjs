/**
 * M4 w24 (R-M4-96): THE ROLL'S BACK FLAP, in Node. On film (F49-rollfoursideb, rung 4 at k 0.2) one of the coat's back
 * panels sometimes stood straight up behind her as she dove into the roll. This reads, on many "pages" (each its own wind
 * side, gust clock, idle length before the roll and step pattern, as hero-sweep/margins.mjs builds its pages), the roll
 * from standing as the film stages it (m4-roll.mjs: her player stepped 1/60 s on the roll's own clock, the root along
 * the animator's rollProgress x 3.4 m), and on every step from k 0.05 to 0.5, for each back panel (coatSwing.js):
 *   up    the line from the panel's pivot (its hang joint at her hip) to its hem's tip (the hem's hinge plus its line
 *         times its length), its rise in the world: sin of its angle over the horizon. Hanging it is about -1; flat 0;
 *         straight up 1.
 *   rel   the same line's angle off her pelvis's own down (deg): how far the panel is turned off her hips.
 *   away  (R-M4-103) the tip's line in her hips' own frame (the pelvis's turn x the joint's bind turn), its level part
 *         along the panel's "away" line (half back, half out to the panel's own side): > 0 points away from her body.
 * THE GRADE (R-M4-103, the orchestrator's ruling on the wave 24 final): each panel in HER HIPS' OWN FRAME. A panel within
 * REL_BAR (40 deg) of her hips' own down LIES, however her hips are turned in the world (upside down at k 0.28 too, where
 * the tip rises 0.6-0.8 in the world but is only 31-34 deg off her hips). A panel more than REL_BAR off her hips' down
 * that points away from her body STANDS. A page stands when any panel stands at any step of k 0.1-0.3. (The world rule
 * of the w24 fix round, tip up over UP_BAR 0.5, is still read and printed, not graded; the same hips rule on k 0.3-0.6
 * is read only.) Also read: by band, the dive (k 0.1-0.22, the film's b moment), her hips turning
 * over (k 0.22-0.3, the c moment) and k 0.3-0.6; and `jump`, the tip's and the back hem's own line's biggest change of
 * rise in one step (k 0.05-0.6; bar JUMP_BAR 0.5 for the tip). The row: 0 of the pages may stand up or jump. Prints one
 * line a page, the bands and a summary.
 *
 * (Read at 7bc1a923 (4fc6f798's code): 6 of 12 pages; 9603462b, 3229516a and 9903e546 7 of 12; always the RIGHT panel,
 *  turned 0.85-0.95 rad back by the kit hold off the stowed quiver's foot. Live, rung4/roll-flap-page.mjs on 12 films at
 *  7bc1a923: 7 of 12 stood, the same panel, P 0.86-1.05; the films that stood are the ones that show the flap.)
 *
 *   node tools/gates/rung4/roll-flap.mjs [--pages 12] [--from 0] [--from-jog] [--json out.json] [--trace <page>] [--jump-bar 0.5]
 *   (FLAPK1=0.6 with --trace: trace further into the roll)
 *   (R4COAT='{"COAT_BACK_HEM":{...}}' sets coatSwing.js's tables for a probe)
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const { writeFileSync } = await import('node:fs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CS = await import('../../../src/hero/coatSwing.js');
if (process.env.R4COAT) { const o = JSON.parse(process.env.R4COAT); for (const k in o) Object.assign(CS[k], o[k]); }
const { makeBench, step, reset, SPEEDS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const quiet = console.log; console.log = () => {}; console.warn = () => {};
// (FLAPDBG=k0,k1 with --trace: coatSwing.js's debug lines (the kit hold's steps, the hems) on those steps of the roll)
let dbgK = -1;
if (process.env.FLAPDBG) { const [d0, d1] = process.env.FLAPDBG.split(',').map(Number); CS.CoatSwing.debug = (...x) => { if (dbgK >= d0 && dbgK <= d1) quiet('     dbg', ...x); }; }
const R = await makeBench({ melee: true });
const A4 = await loadDressed({ outfitFile: path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1; R.hero.outfit.equip('armorPan4'); R.hero.loadout.armorId = 'pan-4';
for (let i = 0; i < 3; i++) step(R);
console.log = quiet;
const { an, player: p } = R;
const coat = R.hero.outfit.coat;
if (!coat?.joints?.length) { quiet('roll-flap: FAIL no coat on this tree'); process.exit(1); }
const PAGES = +(flag('--pages') ?? 12), FROM = +(flag('--from') ?? 0), TRACE = flag('--trace') == null ? -1 : +flag('--trace');
const UP_BAR = 0.5, REL_BAR = 40, K0 = 0.1, K1 = 0.3, KD = 0.22, JUMP_BAR = +(flag('--jump-bar') ?? 0.5);
const V3 = THREE.Vector3, a = new V3(), h = new V3(), t = new V3(), pl = new V3(), dn = new V3(), q = new THREE.Quaternion();

function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; }
const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
/** each back panel now: [up, rel, panel up, panel rel, hem line's y, away]. The tip: the hem's (its hinge plus its line times
 *  its length) where the coat has back hems (COAT_BACK_HEM), else the panel's own line down from its pivot. */
const ang = (x, y) => Math.acos(Math.max(-1, Math.min(1, x.dot(y)))) * 180 / Math.PI;
const tl = new V3(), qi = new THREE.Quaternion();
function read() {
  R.model.updateMatrixWorld(true);
  return coat.joints.map((J, j) => {
    const S = coat.backs?.find((x) => x.bone === J.bone), M = S?.hem;
    a.setFromMatrixPosition(J.bone.matrixWorld);
    // (her hips' own down for this panel: the joint's frame at no swing, the pelvis's turn on its bind frame; and the
    //  panel's own down: the same axis in the joint's frame as it is turned now)
    J.pelvis.getWorldQuaternion(q); q.multiply(J.bindQ); dn.set(0, -1, 0).applyQuaternion(q); qi.copy(q).invert();
    J.bone.getWorldQuaternion(q); pl.set(0, -1, 0).applyQuaternion(q);
    if (M) { h.setFromMatrixPosition(M.bone.matrixWorld); t.copy(h).addScaledVector(M.d, M.len).sub(a).normalize(); } else t.copy(pl);
    // (the tip's line in her hips' own frame: its level part along OUT, > 0 when it points away from her body)
    tl.copy(t).applyQuaternion(qi);
    return [t.y, ang(t, dn), pl.y, ang(pl, dn), M ? M.d.y : pl.y, tl.x * OUT[j].x + tl.z * OUT[j].z];
  });
}
const sideOf = (j) => (coat.joints[j].side > 0 ? 'L' : 'R');
// (R-M4-103: "away from her body" for each panel, in her hips' own frame (the pelvis's turn x the joint's bind turn: x
//  her left, y up, z ahead): level, half out to the panel's own side (the side its pivot sits on, read off the pelvis bone's
//  origin) and half back. A tip whose level part points that way (dot > 0: back, out to its side, or both) points away
//  from her; one that points ahead or in across her (into her legs or belly) does not. The pivots sit straight out to the
//  side of the pelvis's origin (|x| 1.00, z -0.05), so the pivot line alone would not count "straight back" as away.)
const OUT = coat.joints.map((J) => { const o = J.bindPos.clone().applyQuaternion(J.bindQ.clone().invert()); return new V3(Math.sign(o.x) || J.side, 0, -1).normalize(); });
if (args.includes('--out')) quiet('  out (hips frame x left, z ahead): ' + coat.joints.map((J, j) => `${sideOf(j)} ${OUT[j].x.toFixed(2)},${OUT[j].z.toFixed(2)}`).join('  '));

const out = { upBar: UP_BAR, relBar: REL_BAR, k: [K0, K1], pages: [] };
let stood = 0, jumped = 0;
for (let n = FROM; n < FROM + PAGES; n++) {
  const rand = rng(0x5eed + n * 7919);
  reset(R);
  an.setWind?.(((45 + n * 137.5) % 360) * Math.PI / 180, 5.5);
  // (the gust clock and the idle's phase: a different wait before the roll; a jog in on odd pages with --from-jog)
  const wait = 20 + Math.floor(rand() * 300);
  for (let i = 0; i < wait; i++) step(R, 1 / 60);
  if (args.includes('--from-jog') && n % 2) for (let i = 0; i < 30; i++) { fwd(SPEEDS.jog); step(R, 1 / 60); }
  fwd(0);
  // (the film's 45 steps standing, then the roll on its own clock: 1/60 s a step, a little uneven on odd pages)
  for (let i = 0; i < 45; i++) step(R, 1 / 60);
  let tt = 0, prog0 = an.rollProgress(0) ?? 0;
  p.dodging = true;
  const pg = { page: n, wait, stand: [null, null], offMax: [0, 0], offAt: [null, null], offAway: [0, 0], lateStand: [null, null], worst: [-9, -9], at: [null, null], rel: [0, 0], relMax: [0, 0], late: [-9, -9], jump: [0, 0], jumpAt: [null, null], dive: [-9, -9], turn: [-9, -9], hemJump: [0, 0], hemJumpAt: [null, null] };
  let prev = null;
  for (let i = 0; i < 200; i++) {
    const dt = n % 2 ? (1 - 0.06 * rand()) / 60 : 1 / 60;
    tt += dt; const k = Math.min(1, tt / 0.82);
    p.dodgeK = k; if (TRACE === n) dbgK = k;
    const pr = an.rollProgress(k) ?? k, s = Math.max(0, pr - prog0) * 3.4; prog0 = pr;
    p.velocity.set(Math.sin(p.heading) * s / dt, 0, Math.cos(p.heading) * s / dt);
    step(R, dt);
    const r = read();
    if (TRACE === n && k <= +(process.env.FLAPK1 || 0.5)) quiet(`  k ${k.toFixed(3)}  ` + r.map((x, j) => `${sideOf(j)} up ${x[0].toFixed(2)} rel ${x[1].toFixed(0)} panel up ${x[2].toFixed(2)} rel ${x[3].toFixed(0)} hem d.y ${x[4].toFixed(2)} fold ${(coat.backs?.find((b) => b.bone === coat.joints[j].bone)?.hem.turn ?? 0).toFixed(2)}`).join(' | ') + `  P/push/Q ${coat.joints.map((J) => J.P[0].toFixed(2) + '/' + J.pushP.toFixed(2) + '/' + J.Q[0].toFixed(2)).join(' ')}`);
    // (the worst: the highest rise among the steps turned more than REL_BAR off her hips; else the highest turn's rise)
    // (w24 fix round, the blind judge: ANY step of k 0.1-0.3 with the tip over UP_BAR stands, however far off her hips
    //  (e41aed31's rule capped steps turned 40 deg or less at UP_BAR, which hid the hips-up rise at k 0.27-0.3); the
    //  rest of the roll (k 0.3-0.6) read as `late`; and the tip's biggest change of rise in one step (k 0.05-0.6): `jump`)
    if (k >= K0 && k <= K1) r.forEach(([u], j) => { const b = k <= KD ? pg.dive : pg.turn; if (u > b[j]) b[j] = +u.toFixed(3); });
    if (k >= K0 && k <= K1) r.forEach(([u, rel], j) => { if (rel > pg.relMax[j]) pg.relMax[j] = +rel.toFixed(1); if (u > pg.worst[j]) { pg.worst[j] = +u.toFixed(3); pg.at[j] = +k.toFixed(3); pg.rel[j] = +rel.toFixed(1); } });
    if (k > K1 && k <= 0.6) r.forEach(([u], j) => { if (u > pg.late[j]) pg.late[j] = +u.toFixed(3); });
    // (R-M4-103, THE GRADE: in her hips' own frame. A step stands a panel when its tip's line is more than REL_BAR off her
    //  hips' own down AND points away from her body (away > 0); within REL_BAR it lies, however her hips are turned in the
    //  world (upside down at k 0.28 too). Kept per panel: the first standing step of k 0.1-0.3 [k, rel, away, up]; the
    //  most a panel is turned off her hips there and that step's away; the same rule on k 0.3-0.6, read only.)
    r.forEach(([u, rel, , , , aw], j) => {
      const st = rel > REL_BAR && aw > 0;
      if (k >= K0 && k <= K1) {
        if (rel > pg.offMax[j]) { pg.offMax[j] = +rel.toFixed(1); pg.offAt[j] = +k.toFixed(3); pg.offAway[j] = +aw.toFixed(2); }
        if (st && !pg.stand[j]) pg.stand[j] = [+k.toFixed(3), +rel.toFixed(1), +aw.toFixed(2), +u.toFixed(3)];
      } else if (k > K1 && k <= 0.6 && st && !pg.lateStand[j]) pg.lateStand[j] = [+k.toFixed(3), +rel.toFixed(1), +aw.toFixed(2), +u.toFixed(3)];
    });
    if (prev && k >= 0.05 && k <= 0.6) r.forEach((x, j) => { const d = Math.abs(x[4] - prev[j][4]); if (d > pg.hemJump[j]) { pg.hemJump[j] = +d.toFixed(3); pg.hemJumpAt[j] = +k.toFixed(3); } });
    if (prev && k >= 0.05 && k <= 0.6) r.forEach(([u], j) => { const d = Math.abs(u - prev[j][0]); if (d > pg.jump[j]) { pg.jump[j] = +d.toFixed(3); pg.jumpAt[j] = +k.toFixed(3); } });
    prev = r;
    if (k >= 1) break;
  }
  p.dodging = false; p.dodgeK = 1; fwd(0);
  pg.stood = pg.stand.some(Boolean);
  pg.stoodWorld = pg.worst.some((u) => u > UP_BAR);
  pg.jumped = pg.jump.some((d) => d > JUMP_BAR);
  if (pg.stood) stood++;
  if (pg.jumped) jumped++;
  out.pages.push(pg);
  quiet(`page ${n} (wait ${wait}${n % 2 ? ', uneven steps' : ''}): ${coat.joints.map((J, j) => `${J.side > 0 ? 'left' : 'right'} ${pg.stand[j] ? `STANDS at k ${pg.stand[j][0]} (${pg.stand[j][1]} deg off her hips' down, away ${pg.stand[j][2]})` : 'lies'}; most off her hips ${pg.offMax[j]} deg at k ${pg.offAt[j]} (away ${pg.offAway[j]})${pg.lateStand[j] ? `; k 0.3-0.6 stands at k ${pg.lateStand[j][0]} (${pg.lateStand[j][1]} deg)` : ''}; world up ${pg.worst[j]} at k ${pg.at[j]} (${pg.rel[j]} deg off her hips; most ${pg.relMax[j]} deg; k 0.3-0.6 up ${pg.late[j]}; jump ${pg.jump[j]} at k ${pg.jumpAt[j]}; hem line jump ${pg.hemJump[j]} at k ${pg.hemJumpAt[j]})`).join(', ')}${pg.stood ? '  STANDS UP' : ''}${pg.jumped ? '  JUMPS' : ''}`);
}
out.stood = stood; out.jumped = jumped; out.jumpBar = JUMP_BAR; out.pass = stood === 0 && jumped === 0;
out.worst = Math.max(...out.pages.flatMap((x) => x.worst));
out.late = Math.max(...out.pages.flatMap((x) => x.late));
out.jump = Math.max(...out.pages.flatMap((x) => x.jump));
out.hemJump = Math.max(...out.pages.flatMap((x) => x.hemJump));
out.offMax = Math.max(...out.pages.flatMap((x) => x.offMax));
out.stoodWorld = out.pages.filter((x) => x.stoodWorld).length;
out.lateStood = out.pages.filter((x) => x.lateStand.some(Boolean)).length;
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
out.bands = { dive: { k: [K0, KD], max: Math.max(...out.pages.flatMap((x) => x.dive)), median: med(out.pages.map((x) => Math.max(...x.dive))), over: out.pages.filter((x) => x.dive.some((u) => u > UP_BAR)).length },
  turn: { k: [KD, K1], max: Math.max(...out.pages.flatMap((x) => x.turn)), median: med(out.pages.map((x) => Math.max(...x.turn))), over: out.pages.filter((x) => x.turn.some((u) => u > UP_BAR)).length },
  late: { k: [K1, 0.6], max: out.late, median: med(out.pages.map((x) => Math.max(...x.late))) } };
quiet(`  by band (highest up of the worse panel a page: most / median / pages over ${UP_BAR}): dive k ${K0}-${KD} ${out.bands.dive.max} / ${out.bands.dive.median} / ${out.bands.dive.over}; her hips turning over k ${KD}-${K1} ${out.bands.turn.max} / ${out.bands.turn.median} / ${out.bands.turn.over}; k ${K1}-0.6 ${out.bands.late.max} / ${out.bands.late.median}`);
quiet(`roll-flap: ${stood} of ${PAGES} pages stand a back panel (R-M4-103: in her hips' own frame, more than ${REL_BAR} deg off her hips' down and pointing away from her body, at any step of k ${K0}-${K1}); most off her hips ${out.offMax} deg; k 0.3-0.6 (read only) ${out.lateStood} pages; the old world rule (tip up > ${UP_BAR}, not graded) ${out.stoodWorld} pages, highest up ${out.worst}, k 0.3-0.6 ${out.late}; ${jumped} pages jump over ${JUMP_BAR} in one step (most ${out.jump}; the back hem's own line, rise, most ${out.hemJump}): ${out.pass ? 'PASS' : 'FAIL'}`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exit(0);
