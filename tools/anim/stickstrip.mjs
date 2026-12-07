/**
 * M4 w0g (R-M4-26): THE ROLL AS STICK FIGURES, in Node (no browser, PNG written with zlib). The roll is run exactly as the
 * Node roll row runs it (tools/gates/hero-sweep/roll-row.mjs: the game's animator, hero rig, kit and outfit, stepped at
 * 60 Hz on flat ground), and at each chosen k her bones and her kit are drawn as lines, side-on and from 3/4, on each rung.
 * Each change to the roll's poses or to how the kit rides can be seen in seconds, before anything is filmed.
 *
 * In each picture:
 *   - grey line: the ground; she rolls left to right (side-on is seen from her LEFT, so her left shoulder faces you)
 *   - dark grey: hips to head; blue: her left arm and leg; red: her right arm and leg; black dot: her head
 *   - orange lines: the kit (thick: the lance; medium: the bow; thin: the quiver), each drawn along its own length
 *   - faint dots: her body and clothes
 *   - red ring: the lowest point of her body (not the kit, not loose cloth panels)
 *   - purple dots: kit points that lie on her back when she stands but stand more than 0.15 m off it in this picture
 *   - top line: rung and k; bottom lines: LOW = how high that lowest point is over the ground (m), KIT = the furthest a
 *     kit point stands off her back (m, points that lie on her back when she stands), HH = head height minus hip height (m)
 *
 *   node tools/anim/stickstrip.mjs [--rungs 1,2,3,4] [--run stand|walk|run|sprint|crouch] [--ks 0.1,0.2,...]
 *        [--out strip.png] [--scale 1]
 * Writes one PNG: for each rung three rows (side-on; 3/4; and looking along the lance, the line she rolls about, so the
 * ball she makes is seen end-on with the kit on her back), one column per k. Also prints each picture's numbers.
 */
import path from 'path';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RUNGS = (flag('--rungs') || '1,2,3,4').split(',').map(Number);
const RUN = flag('--run', 'stand');
const KS = (flag('--ks') || '0.10,0.20,0.28,0.32,0.36,0.44,0.52,0.62').split(',').map(Number);
const OUT = flag('--out', 'stickstrip.png');
const SCALE = +flag('--scale', 1);

const { makeBench, step, reset, SPEEDS } = await import('../gates/hero-sweep/bench.mjs');
const { THREE, loadDressed } = await import('../gates/hero-sweep/load.mjs');
const { makeStrip } = await import('../gates/hero-sweep/png-strip.mjs');
const { PIECE, KIT_PIN } = await import(path.join(ROOT, 'src/hero/stowkit.js'));
// (a tuning aid: KIT_PIN='{"t":0.3,"lance":{"move":[0,0,0.05]}}' lays those values over stowkit.js's KIT_PIN, where it has one;
//  ROLL_POSES='{"0.28":{"curl":70}}' lays those over shoulderRoll.js's hand-keyed poses, as roll-row.mjs does)
if (process.env.KIT_PIN && KIT_PIN) for (const [k, v] of Object.entries(JSON.parse(process.env.KIT_PIN))) KIT_PIN[k] = typeof v === 'object' ? { ...KIT_PIN[k], ...v } : v;
if (process.env.ROLL_POSES) { const S = await import(path.join(ROOT, 'src/entities/anim/shoulderRoll.js')); for (const [k, v] of Object.entries(JSON.parse(process.env.ROLL_POSES))) S.ROLL_POSES[k] = { ...(S.ROLL_POSES[k] || {}), ...v }; S.buildRoll(); }

const PJ = readFileSync(path.join(ROOT, 'src/entities/player.js'), 'utf8');
const pc = (n) => +new RegExp(`const ${n} = ([0-9.]+)`).exec(PJ)[1];
const DODGE_T = pc('DODGE_T'), DODGE_DIST = pc('DODGE_DIST'), DODGE_CANCEL = pc('DODGE_CANCEL');
const RUNS = { stand: { speed: 0 }, walk: { speed: SPEEDS.walk }, run: { speed: SPEEDS.jog }, sprint: { speed: SPEEDS.sprint, sprint: true }, crouch: { speed: 0, crouch: true } };

/* (a 3x5 pixel font: enough for the labels) */
const GLYPH = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111',
  6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '.': '000000000000010', '-': '000000111000000',
  '+': '000010111010000', ' ': '000000000000000', '/': '001001010100100', ':': '000010000010000', '=': '000111000111000',
  A: '111101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '111100101101111', H: '101101111101101', I: '111010010010111', K: '101101110101101', L: '100100100100111', M: '101111111101101',
  N: '111101101101101', O: '111101101101111', P: '111101111100100', R: '111101110101101', S: '111100111001111', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
};
function text(S, col, row, x, y, s, c, px = 2) {
  let cx = x;
  for (const ch of String(s).toUpperCase()) {
    const g = GLYPH[ch] || GLYPH[' '];
    for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) if (g[r * 3 + q] === '1') S.dot(col, row, cx + q * px + px / 2, y + r * px + px / 2, c, Math.max(1, Math.round(px / 2)));
    cx += 4 * px;
  }
}

const LOOSE = /^(cl_|coat|dyn_)/;
const TRUNK_BONE = /^(pelvis|spine_0\d|neck_01|clavicle_[lr])$/;
const boneOf = (m, i) => {
  const si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight');
  if (!si || !sw) return '';
  let best = 0, bw = -1;
  for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; best = si.getComponent(i, c); } }
  return m.skeleton.bones[best]?.name || '';
};

async function filmRung(rung) {
  const R = await makeBench({ melee: true });
  if (rung > 1) {
    const A4 = await loadDressed({ outfitFile: path.join(ROOT, `public/models/armory/armor-pan-${rung}.glb`) });
    R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
    R.hero.outfit.equip('armorPan4');
    R.hero.loadout.armorId = `pan-${rung}`;
    for (let i = 0; i < 30; i++) step(R);
  }
  const p = R.player, an = R.an, b = an.b;
  const W = (e, v = new THREE.Vector3()) => e.bone.getWorldPosition(v);
  const fwd = (s) => { p.velocity.set(Math.sin(p.heading) * s, 0, Math.cos(p.heading) * s); p.moveSpeed = s; };
  const _v = new THREE.Vector3();
  const kit = R.hero.kit, km = kit?.meshes?.[0];
  // (each kit piece cut into 10 slices along its own length, in the kit's bind pose: a slice's live centre is a point of
  //  the piece's line)
  const SL = 10, slices = {};
  if (km) {
    const P = km.geometry.getAttribute('_piece'), pos = km.geometry.getAttribute('position');
    for (const [name, bit] of [['lance', PIECE.lance], ['bow', PIECE.bow], ['quiver', PIECE.quiver]]) {
      const ids = [];
      for (let i = 0; i < pos.count; i += 2) if (Math.round(P.getX(i)) & bit) ids.push(i);
      if (ids.length < 4) continue;
      // (its long axis: the line through its two furthest-apart points, read off a sample)
      let a = ids[0], c = ids[0], best = -1;
      const pt = (i, v) => v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      const va = new THREE.Vector3(), vc = new THREE.Vector3();
      for (let s = 0; s < 3; s++) { let far = -1, fi = a; pt(a, va); for (const i of ids) { const d = pt(i, vc).distanceToSquared(va); if (d > far) { far = d; fi = i; } } c = a; a = fi; best = far; }
      pt(a, va); pt(c, vc); const ax = vc.clone().sub(va), L2 = ax.lengthSq();
      const bins = Array.from({ length: SL }, () => []);
      for (const i of ids) { const t = pt(i, _v).sub(va).dot(ax) / L2; bins[Math.min(SL - 1, Math.max(0, Math.floor(t * SL)))].push(i); }
      slices[name] = { bit, bins: bins.filter((x) => x.length) };
      void best;
    }
  }
  const pieceLine = (name) => {
    const s = slices[name];
    if (!s || ((kit.hidden || 0) & s.bit)) return null;
    return s.bins.map((ids) => { const c = new THREE.Vector3(); for (const i of ids) { km.getVertexPosition(i, _v); km.localToWorld(_v); c.add(_v); } return c.multiplyScalar(1 / ids.length); });
  };
  // (her body points, the trunk's points, and the kit's points, for the numbers)
  const BODY = [];
  R.model.traverse((o) => { if (o.isSkinnedMesh && !kit?.meshes?.includes(o)) BODY.push(o); });
  const trunkIx = BODY.map((o) => { const P = o.geometry.getAttribute('position'), ix = []; for (let i = 0; i < P.count; i += 4) if (TRUNK_BONE.test(boneOf(o, i))) ix.push(i); return ix; });
  const looseIx = BODY.map((o) => { const P = o.geometry.getAttribute('position'), set = new Uint8Array(P.count); for (let i = 0; i < P.count; i += 3) set[i] = LOOSE.test(boneOf(o, i)) ? 1 : 0; return set; });
  const KIT_IX = [];
  if (km) { const Pc = km.geometry.getAttribute('_piece'); for (let i = 0; i < Pc.count; i += 4) if (Math.round(Pc.getX(i)) & (PIECE.bow | PIECE.lance | PIECE.quiver)) KIT_IX.push(i); }
  const kitOff = () => {
    const T = [];
    BODY.forEach((o, j) => { if (!o.visible) return; for (const i of trunkIx[j]) { o.getVertexPosition(i, _v); o.localToWorld(_v); T.push(_v.x, _v.y, _v.z); } });
    const Pc = km.geometry.getAttribute('_piece'), hide = kit.hidden || 0, out = new Float64Array(KIT_IX.length);
    KIT_IX.forEach((i, j) => {
      if (Math.round(Pc.getX(i)) & hide) { out[j] = NaN; return; }
      km.getVertexPosition(i, _v); km.localToWorld(_v);
      let best = Infinity;
      for (let t = 0; t < T.length; t += 3) { const dx = T[t] - _v.x, dy = T[t + 1] - _v.y, dz = T[t + 2] - _v.z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
      out[j] = Math.sqrt(best);
    });
    return out;
  };
  reset(R); for (let i = 0; i < 40; i++) step(R);
  const KIT_REST = km ? kitOff() : null;
  const c = RUNS[RUN];
  reset(R); for (let i = 0; i < 40; i++) step(R);
  p.sprinting = !!c.sprint; p.crouching = !!c.crouch;
  for (let i = 0; i < 45; i++) { fwd(c.speed); step(R); }
  const moving = c.speed > 0.5, N = Math.round(DODGE_T * 60), NC = moving ? Math.round(DODGE_CANCEL * 60) : N;
  p.dodging = true;
  let prog = an.rollProgress(0);
  const frames = [];
  const last = Math.max(...KS);
  for (let i = 0; i <= NC + 24; i++) {
    const k = i / N;
    if (i <= NC) {
      p.dodgeK = Math.min(1, k);
      const pr = an.rollProgress(p.dodgeK), d = Math.max(0, pr - prog) * DODGE_DIST; prog = pr;
      p.velocity.set(Math.sin(p.heading) * d * 60, 0, Math.cos(p.heading) * d * 60); p.moveSpeed = d * 60;
    } else { if (p.dodging) { p.dodging = false; p.dodgeK = 1; } fwd(moving ? Math.min(c.speed, 4.5) : 0); }
    step(R);
    const hit = KS.find((x) => k >= x - 1e-9 && (i - 1) / N < x - 1e-9);
    if (hit == null) { if (k > last + 0.02) break; continue; }
    const f = { k: +k.toFixed(3), want: hit, root: p.position.clone(), body: [], bones: {}, kit: {} };
    let lo = Infinity, loP = null;
    BODY.forEach((o, j) => {
      if (!o.visible) return;
      const P = o.geometry.getAttribute('position');
      for (let q = 0; q < P.count; q += 3) {
        o.getVertexPosition(q, _v); o.localToWorld(_v);
        if (q % 9 === 0) f.body.push(_v.clone());
        if (!looseIx[j][q] && _v.y < lo) { lo = _v.y; loP = _v.clone(); }
      }
    });
    f.low = loP; f.lowM = lo - p.position.y;
    for (const key of ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head', 'clavL', 'upArmL', 'loArmL', 'handL', 'clavR', 'upArmR', 'loArmR', 'handR', 'thighL', 'calfL', 'footL', 'ballL', 'thighR', 'calfR', 'footR', 'ballR']) if (b[key]) f.bones[key] = W(b[key]);
    for (const name of ['lance', 'bow', 'quiver']) f.kit[name] = pieceLine(name);
    f.kitOff = 0; f.kitPiece = '-';
    f.byPiece = { lance: 0, bow: 0, quiver: 0 }; f.splay = 0;
    f.far = [];
    if (KIT_REST) { const o = kitOff(); o.forEach((d, j) => { if (!(d >= 0)) return; if (KIT_REST[j] <= 0.15 && d > 0.15) { km.getVertexPosition(KIT_IX[j], _v); km.localToWorld(_v); f.far.push(_v.clone()); } const pcb = Math.round(km.geometry.getAttribute('_piece').getX(KIT_IX[j])), pn = pcb & PIECE.lance ? 'lance' : pcb & PIECE.bow ? 'bow' : 'quiver'; if (d - KIT_REST[j] > f.splay) f.splay = d - KIT_REST[j]; if (KIT_REST[j] > 0.15) return; if (d > f.byPiece[pn]) f.byPiece[pn] = d; if (d > f.kitOff) { f.kitOff = d; f.kitPiece = pn; } }); }
    f.hh = f.bones.head.y - f.bones.pelvis.y;
    const u = f.bones.spine3.clone().sub(f.bones.pelvis).normalize();
    f.tilt = Math.acos(Math.max(-1, Math.min(1, u.y))) * 180 / Math.PI;
    frames.push(f);
  }
  return frames;
}

const SZ = SCALE, PW = Math.round(220 * SZ), PH = Math.round(230 * SZ), SC = 110 * SZ, GY = Math.round(185 * SZ);
/* (the third view looks along the lance, the line she rolls about: the ball she makes is seen end-on, with the kit
 *  where it lies on her back and the ground under it. `f.ax` is that line in the picture's frame) */
const _u1 = { x: 0, y: 0, z: 0 }, _u2 = { x: 0, y: 1, z: 0 };
function axleBasis(f) {
  const L = f.kit.lance;
  let ax = L && L.length > 1 ? { x: L[L.length - 1].x - L[0].x, y: L[L.length - 1].y - L[0].y, z: L[L.length - 1].z - L[0].z } : { x: 1, y: 0, z: 0 };
  // (seen level: the line's up-and-down part is left out, so the ground stays a flat line)
  ax.y = 0; const l = Math.hypot(ax.x, ax.z) || 1; ax.x /= l; ax.z /= l;
  _u1.x = -ax.z; _u1.y = 0; _u1.z = ax.x;
}
const VIEWS = [
  ['side', (v, r) => [PW / 2 + (v.z - r.z) * SC, GY - (v.y - r.y) * SC]],
  // (3/4: from her front left, a little above)
  ['3/4', (v, r) => { const x = v.x - r.x, z = v.z - r.z; return [PW / 2 + (z * 0.707 - x * 0.707) * SC, GY - (v.y - r.y) * SC + (z * 0.707 + x * 0.707) * SC * 0.25]; }],
  ['axle', (v, r) => { const x = v.x - r.x, z = v.z - r.z; let s = x * _u1.x + z * _u1.z; if (_u1.z < 0) s = -s; return [PW / 2 + s * SC, GY - (v.y - r.y) * SC]; }],
];
const LIMBS = [['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head'], ['spine3', 'clavL', 'upArmL', 'loArmL', 'handL'], ['spine3', 'clavR', 'upArmR', 'loArmR', 'handR'],
  ['pelvis', 'thighL', 'calfL', 'footL', 'ballL'], ['pelvis', 'thighR', 'calfR', 'footR', 'ballR']];
const COL = [[70, 70, 70], [40, 110, 200], [200, 60, 40], [40, 110, 200], [200, 60, 40]];
const KITW = { lance: 3, bow: 2, quiver: 1 };

const all = [];
for (const rung of RUNGS) all.push([rung, await filmRung(rung)]);
const cols = KS.length;
const S = makeStrip({ cols, rows: all.length * VIEWS.length, w: PW, h: PH });
const fmt = (x) => (x >= 0 ? '+' : '-') + Math.abs(x).toFixed(2).replace(/^0/, '');
console.log(`stick strip: run '${RUN}', rungs ${RUNGS.join(',')}. Per picture: k | lowest body point over the ground (m) | kit furthest off her back (m, piece) | head minus hips (m) | trunk tilt off upright (deg)`);
all.forEach(([rung, frames], ri) => {
  for (const f of frames) console.log(`  rung ${rung} k ${f.want.toFixed(2)} (${f.k}) | low ${f.lowM.toFixed(3)} | kit ${f.kitOff.toFixed(3)} ${f.kitPiece} (lance ${f.byPiece.lance.toFixed(2)} bow ${f.byPiece.bow.toFixed(2)} quiver ${f.byPiece.quiver.toFixed(2)}; moved off ${f.splay.toFixed(2)}) | head-hips ${f.hh.toFixed(3)} | tilt ${f.tilt.toFixed(0)}`);
  VIEWS.forEach(([vn, V], vi) => {
    const row = ri * VIEWS.length + vi;
    frames.forEach((f, ci) => {
      axleBasis(f);
      S.frame(ci, row);
      S.line(ci, row, 0, GY, PW, GY, [150, 140, 120], 1);
      for (const v of f.body) { const [x, y] = V(v, f.root); S.dot(ci, row, x, y, vn === 'axle' ? [175, 160, 140] : [215, 205, 192], vn === 'axle' ? 2 : 1); }
      LIMBS.forEach((L, li) => { for (let i = 1; i < L.length; i++) { const a = f.bones[L[i - 1]], c = f.bones[L[i]]; if (!a || !c) continue; const [x0, y0] = V(a, f.root), [x1, y1] = V(c, f.root); S.line(ci, row, x0, y0, x1, y1, COL[li], Math.max(1, Math.round(2 * SZ))); } });
      for (const [name, pts] of Object.entries(f.kit)) {
        if (!pts) continue;
        for (let i = 1; i < pts.length; i++) { const [x0, y0] = V(pts[i - 1], f.root), [x1, y1] = V(pts[i], f.root); S.line(ci, row, x0, y0, x1, y1, [235, 140, 20], Math.max(1, Math.round(KITW[name] * SZ))); }
      }
      for (const v of f.far) { const [x, y] = V(v, f.root); S.dot(ci, row, x, y, [200, 0, 160], Math.max(1, Math.round(2 * SZ))); }
      { const [hx, hy] = V(f.bones.head, f.root); S.dot(ci, row, hx, hy, [20, 20, 20], Math.round(5 * SZ)); }
      if (f.low) { const [lx, ly] = V(f.low, f.root); for (let a = 0; a < 40; a++) S.dot(ci, row, lx + Math.cos(a / 40 * 6.283) * 6 * SZ, ly + Math.sin(a / 40 * 6.283) * 6 * SZ, [220, 0, 0], Math.max(1, Math.round(SZ))); }
      text(S, ci, row, 4, 4, `R${rung} K${f.want.toFixed(2).replace(/^0/, '')} ${vn}`, [40, 40, 40], Math.max(1, Math.round(2 * SZ)));
      text(S, ci, row, 4, PH - 32 * SZ, `LOW ${fmt(f.lowM)} KIT ${f.kitOff.toFixed(2).replace(/^0/, '')}`, f.lowM > 0.06 || f.kitOff > 0.15 ? [200, 30, 30] : [40, 40, 40], Math.max(1, Math.round(2 * SZ)));
      text(S, ci, row, 4, PH - 16 * SZ, `HH ${fmt(f.hh)} TILT ${f.tilt.toFixed(0)}`, [40, 40, 40], Math.max(1, Math.round(2 * SZ)));
    });
  });
});
writeFileSync(OUT, S.png());
console.log(`wrote ${OUT} (${S.W} x ${S.H}): per rung, side-on (seen from her left), 3/4, and along the lance; one column per k`);
process.exit(0);
