/**
 * M4 area G-b's frames: the Sighting Bow (bible §8.1, §8.4). Contract: ./index.mjs. Filmed only when named.
 *
 *   F91         the Sighting Bow drawn at x2, over her shoulder, the HUD on, a Plumb standing 22 m down her line:
 *               the brief's written target, "stadia hairs, no scope ring, no glint, nothing drawn on any Instrument"
 *   F91-side    the same full draw side-on from her bow side (the bow's whole length, the vane on the riser, the draw
 *               hand at the jaw corner OUTSIDE the wrap, the elbow level or back)
 *   F91-back    the same full draw from behind her right shoulder (the hand at the cheek, not behind the head; the
 *               bow arm clear of the chest)
 *
 * Staged on simulation time as F16 and F17 are (page.mjs's 'draw' pose: key 1, the aim, the draw held 1.3 s), with the
 * Sighting Bow made hers first (combat.sighting.grant: the same path as the guild house's hand-in, its GLB loaded),
 * so key 1 readies it. The world hook records, each step, the draw's clock off combat's own `drawStrength` and the
 * lens's fov; the freeze hook writes them into the frame's `sim` (run.json): AV3's page reading, at the commit filmed.
 * Everything it changes is undone (the bow given back, the Plumb removed).
 */
export const lane = 'm4-sighting';

// (F16 and F17's salt cell at golden hour: the raked crust, nothing tall round her feet)
const PLACE = { hour: 17.75, weather: 'trade' };
const HER = { name: 'Brea, the whole figure', kind: 'hero', minPx: 250 };
const BARS = "the owner's bars: the draw hand at the cheek, outside the wrap; the elbow level or back; the bow arm clear of the chest; never a hand or arm behind the head";
const F91_TARGET = 'the Sighting Bow at x2: stadia hairs, no scope ring, no glint, nothing drawn on any Instrument';

export const frames = [
  { id: 'F91', subject: 'the Sighting Bow drawn at x2 over her shoulder, a Plumb 22 m down her line, the HUD on', in: 'M4', ...PLACE,
    at: { en: [-314, -267.8] }, bearing: 300, camera: { mode: 'chase', pitch: 2 }, state: { pose: 'draw', hud: true },
    // at x2 over her shoulder her legs fall below the frame (the game's own aimed view): half of her in the safe area is the bar
    subjects: [{ name: 'Brea drawing (her upper body)', kind: 'hero', minPx: 120, inLens: 0.5 }, { name: 'the Plumb down her line', kind: 'machines', machine: 'plumb', min: 1, minPx: 12 }],
    ref: { written: F91_TARGET }, note: 'M4 area G-b' },
  { id: 'F91-side', subject: 'the Sighting Bow at full draw, side-on from her bow side', in: 'M4', ...PLACE,
    at: { en: [-316.9, -264.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: 90, dist: 3.5, height: 1.3, target: 'body', fov: 42, lensAfterPose: true },
    state: { pose: 'draw', hud: false }, subjects: [HER], ref: { written: BARS }, note: 'M4 area G-b' },
  { id: 'F91-back', subject: 'the Sighting Bow at full draw, from behind her right shoulder', in: 'M4', ...PLACE,
    at: { en: [-316.9, -264.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: -150, dist: 2.6, height: 1.75, target: { fwd: 0.4, side: 0, up: 1.45 }, fov: 42, lensAfterPose: true },
    state: { pose: 'draw', hud: false }, subjects: [HER], ref: { written: BARS }, note: 'M4 area G-b' },
];
export const STAGED = Object.fromEntries(frames.map((f) => [f.id, 'sim']));

/** In the page, before the pose: the bow made hers (its GLB in the hand's node), a Plumb for F91, the clock recorder. */
async function world(f, api) {
  const C = api.C, p = C.player, cb = C.combat, K = cb?.sighting;
  if (!K) { api.standIn('no combat.sighting in this build: the Sabina is filmed'); return; }
  const was = { tri: [...K.tri], owned: K.owned, carried: K.carried };
  await K.grant({ silent: true });
  api.undo(() => { K.tri = new Set(was.tri); K.owned = was.owned; K.carried = was.carried; if (cb.activeWeapon?.id === 'sighting-bow' && !was.owned) cb.setWeapon('sabina-bow'); });
  if (!K.model) api.standIn('the Sighting Bow GLB did not load: the stand-in bow is filmed');
  // the clock: drawStrength's first step over 0 and first step at 1 (virtual ms), the fov each step
  const rec = { t0: null, t1: null, fovMin: 999, fovEnd: null, zoomRig: null, weapon: null, nockAt: null };
  window.__sbRec = rec;
  const u0 = cb.update;
  cb.update = function (dt, t) {
    const r = u0.call(this, dt, t);
    const now = performance.now(), d = this.drawStrength;
    if (d > 0 && rec.t0 == null) rec.t0 = now;
    if (d >= 0.999 && rec.t1 == null) rec.t1 = now;
    if (p.aiming) { rec.fovMin = Math.min(rec.fovMin, C.camera.fov); rec.fovEnd = C.camera.fov; rec.zoomRig = p.animator?.aimZoom ?? null; }
    rec.weapon = this.activeWeapon?.id ?? null;
    return r;
  };
  api.undo(() => { cb.update = u0; });
  if (f.id === 'F91') {
    // a Plumb held still 22 m down her line (bearing 300 from her mark), facing her
    const M = C.machines;
    const t0 = performance.now();
    while (!M?.expansionReady && performance.now() - t0 < 30000) await api.sleep(200);
    if (!M?.spawn) { api.standIn('no machines: no Plumb'); return; }
    const b = (f.bearing ?? 300) * Math.PI / 180, fx = Math.sin(b), fz = -Math.cos(b);
    const x = api.rec.x + fx * 22, z = api.rec.z + fz * 22;
    let m = null;
    try { m = M.spawn('plumb', x, z, { heading: Math.atan2(api.rec.x - x, api.rec.z - z) }); } catch (e) { api.standIn('the Plumb did not stand up: ' + String(e?.message || e).slice(0, 120)); }
    if (!m) return;
    api.undo(() => { try { if (M.sites?.dispose) M.sites.dispose(m); else m.dispose?.(); } catch { try { m.dispose?.(); } catch { /* */ } } });
    await api.sleep(450);
    const hd = Math.atan2(api.rec.x - x, api.rec.z - z);
    m.heading = hd; m.root.position.set(x, C.terrain.getHeight(x, z), z); m.root.rotation.y = hd;
    try { m.seatFeet?.(); } catch { /* */ }
    m.suspicion = 0; if (m.sc) m.sc.suspicion = 0;
    const mu = m.update; m.update = function () {}; api.undo(() => { m.update = mu; });
  }
}

/** After the pose (frozen): AV3's page reading into the frame's `sim` (run.json). */
async function beforeFreeze(f, api) {
  const C = api.C, rec = window.__sbRec || {};
  const D = Math.PI / 180;
  const zoom = Number.isFinite(rec.fovEnd) ? Math.tan(44 * D / 2) / Math.tan(rec.fovEnd * D / 2) : null;
  const out = {
    weapon: rec.weapon, model: C.combat?.bow?.group?.name ?? null, glb: !!C.combat?.sighting?.model,
    drawS: rec.t0 != null && rec.t1 != null ? +((rec.t1 - rec.t0) / 1000).toFixed(3) : null,
    fovAimed: Number.isFinite(rec.fovEnd) ? +rec.fovEnd.toFixed(3) : null, zoomVsSabina44: zoom == null ? null : +zoom.toFixed(4),
    rigAimZoom: rec.zoomRig, draw: +(C.combat?.drawStrength ?? 0).toFixed(3), aiming: !!C.player?.aiming,
  };
  if (api.sim?.out) api.sim.out.sighting = out;
  if (out.weapon !== 'sighting-bow') api.standIn('the bow drawn is ' + out.weapon);
}

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world, beforeFreeze }]));
