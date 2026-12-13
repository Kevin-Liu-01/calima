/**
 * M4 area G-b's frames: the Sighting Bow (bible §8.1, §8.4). Contract: ./index.mjs. Filmed only when named.
 *
 *   F91         the Sighting Bow drawn at x2, over her shoulder, the HUD on, a Plumb standing 22 m down her line:
 *               the brief's written target, "stadia hairs, no scope ring, no glint, nothing drawn on any Instrument".
 *               The game's own x2 lens (weapons.js SIGHTING.lens: the boom longer, wider, higher) puts her in the
 *               lower-left third; the pitch is set so the hairs sit on the Plumb's body, not its feet
 *   F91-side    the same full draw from her DRAW side, three-quarter front (the eye judge at d40b0353: from the bow
 *               side the hand at the cheek was behind her face and the wrap's tail lay over the draw elbow): the draw
 *               hand at the jaw corner OUTSIDE the wrap, the elbow level or back, the bow's length past her
 *   F91-back    the same full draw from high behind her right shoulder, looking down her line at the Plumb 22 m off
 *               (the hand at the cheek seen past the elbow, not behind the head; the bow arm clear of the chest)
 *
 * Every one records in its `sim` the nearest of her skinned vertices to the lens (view depth, m) and how many sit
 * within NEAR_MARGIN of the near plane: the x2 row the judge asked for (0 of her nearer than near + 0.25 m).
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
/** her skinned vertices nearer the lens than its near plane plus this (m) count as clipped (the judge's F91 row) */
const NEAR_MARGIN = 0.25;
/** the Plumb's distance down her line, m */
const PLUMB_M = 22;

export const frames = [
  { id: 'F91', subject: 'the Sighting Bow drawn at x2 over her shoulder, a Plumb 22 m down her line, the HUD on', in: 'M4', ...PLACE,
    // (pitch: world() sets it so the hairs sit on the Plumb's body; 0 is only the fallback)
    at: { en: [-314, -267.8] }, bearing: 300, camera: { mode: 'chase', pitch: 0 }, state: { pose: 'draw', hud: true },
    // at x2 the game's lens puts her head, shoulders and draw arm in the lower-left third and the rest below the frame:
    // a fifth of her in the safe area is the bar (her upper body), the Plumb whole
    subjects: [{ name: 'Brea drawing (her head, shoulders and draw arm)', kind: 'hero', minPx: 120, inLens: 0.2 }, { name: 'the Plumb down her line', kind: 'machines', machine: 'plumb', min: 1, minPx: 12 }],
    ref: { written: F91_TARGET }, note: 'M4 area G-b' },
  { id: 'F91-side', subject: 'the Sighting Bow at full draw, three-quarter front from her draw side', in: 'M4', ...PLACE,
    at: { en: [-316.9, -264.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: -58, dist: 2.9, height: 1.55, target: { fwd: 0.25, side: 0.1, up: 1.3 }, fov: 38, lensAfterPose: true },
    state: { pose: 'draw', hud: false }, subjects: [HER], ref: { written: BARS }, note: 'M4 area G-b' },
  { id: 'F91-back', subject: 'the Sighting Bow at full draw, from high behind her right shoulder down her line to a Plumb', in: 'M4', ...PLACE,
    at: { en: [-316.9, -264.9] }, bearing: 315, camera: { mode: 'orbit', yawRel: -160, dist: 2.2, height: 2.45, target: { fwd: 5, side: 0, up: 1.2 }, fov: 40, lensAfterPose: true },
    state: { pose: 'draw', hud: false }, subjects: [HER, { name: 'the Plumb down her line', kind: 'machines', machine: 'plumb', min: 1, minPx: 12 }], ref: { written: BARS }, note: 'M4 area G-b' },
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
  if (f.id === 'F91' || f.id === 'F91-back') {
    // a Plumb held still 22 m down her line (her bearing from her mark), facing her
    const M = C.machines;
    const t0 = performance.now();
    while (!M?.expansionReady && performance.now() - t0 < 30000) await api.sleep(200);
    if (!M?.spawn) { api.standIn('no machines: no Plumb'); return; }
    const b = (f.bearing ?? 300) * Math.PI / 180, fx = Math.sin(b), fz = -Math.cos(b);
    const x = api.rec.x + fx * PLUMB_M, z = api.rec.z + fz * PLUMB_M;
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
    if (f.id === 'F91') {
      // the hairs on the Plumb's body: the pitch from the x2 lens's height (her pivot + SIGHTING.lens.lift) to its middle
      const V3 = C.camera.position.constructor;   // (three, borrowed: a page body cannot import it)
      let mid = null;
      try { m.root.updateMatrixWorld(true); const lo = new V3(Infinity, Infinity, Infinity), hi = new V3(-Infinity, -Infinity, -Infinity), v = new V3();
        m.root.traverse((o) => { if (!o.isMesh || !o.geometry) return; o.geometry.computeBoundingBox?.(); const bb = o.geometry.boundingBox; if (!bb) return;
          for (const cx of [bb.min.x, bb.max.x]) for (const cy of [bb.min.y, bb.max.y]) for (const cz of [bb.min.z, bb.max.z]) { v.set(cx, cy, cz).applyMatrix4(o.matrixWorld); lo.min(v); hi.max(v); } });
        if (Number.isFinite(lo.y)) mid = lo.y + 0.7 * (hi.y - lo.y); } catch { /* */ }   // its sphere: 0.7 of its height
      if (mid != null) {
        const lift = 0.2, back = 1.75 + 0.6;   // weapons.js SIGHTING.lens (lift, back) on the 1.75 m aim boom
        const camY = C.terrain.getHeight(api.rec.x, api.rec.z) + 1.45 + lift;
        const pitchDeg = Math.max(-6, Math.min(4, -Math.atan2(mid - camY, PLUMB_M + back) * 180 / Math.PI));
        try { f.camera.pitch = +pitchDeg.toFixed(2); } catch { /* */ }
        window.__sbRec.plumbMidY = +mid.toFixed(2); window.__sbRec.pitchDeg = +pitchDeg.toFixed(2);
      }
    }
  }
}

/** The nearest of her skinned vertices to the lens (view depth, m) and how many are within NEAR_MARGIN of the near plane. */
function nearOfHer(C) {
  const cam = C.camera, V3 = cam.position.constructor, v = new V3();
  cam.updateMatrixWorld(true);
  const inv = cam.matrixWorld.clone().invert();
  let min = Infinity, close = 0, n = 0;
  C.player?.model?.traverse?.((o) => {
    if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
    const P = o.geometry.attributes.position, step = P.count > 40000 ? 2 : 1;
    for (let i = 0; i < P.count; i += step) {
      if (o.isSkinnedMesh && o.getVertexPosition) o.getVertexPosition(i, v); else v.fromBufferAttribute(P, i);
      v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      const d = -v.z; n++;
      if (d < min) min = d;
      if (d < cam.near + NEAR_MARGIN) close++;
    }
  });
  return { nearM: Number.isFinite(min) ? +min.toFixed(3) : null, within: close, of: n, nearPlane: cam.near, margin: NEAR_MARGIN };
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
    lensAim: C.combat?.aimLens ?? null, zoomK: C.player?._zoomK != null ? +C.player._zoomK.toFixed(3) : null,
    pitchDeg: rec.pitchDeg ?? null, plumbMidY: rec.plumbMidY ?? null,
    hudSighted: !!document.getElementById('hud')?.classList.contains('cal-sighted'),
  };
  try { out.near = nearOfHer(C); } catch (e) { out.near = { error: String(e?.message || e).slice(0, 120) }; }
  if (api.sim?.out) api.sim.out.sighting = out;
  if (out.weapon !== 'sighting-bow') api.standIn('the bow drawn is ' + out.weapon);
}

export const stagings = Object.fromEntries(frames.map((f) => [f.id, { world, beforeFreeze }]));
