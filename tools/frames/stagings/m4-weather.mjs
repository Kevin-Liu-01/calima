/**
 * MILESTONE 4, AREA H: THE SQUALL AND NIGHT FRAMES (sky-look; M4-BRIEFS §11 WN5, WN6; §3.3 F95, F97). Contract:
 * ./index.mjs. Filmed only when named (`film.mjs --only F95,F97`). The fog frames (F70, F96) are ./m4-fog.mjs.
 *
 * Both stand at Mistfold with its finished look (src/world/settlements/mistfold-look.js: the twelve huts, the town piece,
 * the Harp) over the grey blockout, and the forest's one finished laurel patch, as the settlements lane's F72-look does.
 *
 *   F95  squall on the windward slope: the Harp in a squall at 16:00. The lens stands 50 m south-east of
 *        the Harp's middle, (211.4, -193.6), on the barranco's east side (ground 108.3 m, the Harp's beam at 120 m), and
 *        looks north-west along it (bearing 315). Mistfold is not in this lens (it sits 40 m under the ridge; at
 *        (221.4, -193.6) pitch 1 its huts came in but the page found masts, cables and huts hidden: 31e47683), so the
 *        town is F97's. Looking north-west, the trade's lean (every streak's foot to the SW) reads across the frame,
 *        right to left. Mistfold is windward (0.707 (x - z) = 286 m along the wind axis, past its 140 m ramp),
 *        so it rains here. The written target (brief): rain streaks leaning SW, wet rock, no kite; plus (this lane's)
 *        the far rain as curtains hanging from the cloud, no radial shafts, the Harp's cables still countable.
 *   F97  Mistfold at night, 21:00: (164.3, -253), on the slope 48 m west of the town and 24 m above it, eye 1.7 m,
 *        bearing 84, pitch -19, looking down across the twelve huts (all 12 and every doorway in the lens; 8 doors face
 *        it). (The first lens, 65 m SSW at pitch 3, looked over the town: Mistfold sits 40 m under that ridge.) Every hut's hearth is lit at night
 *        (src/world/weather/hearths.js: the doorway, the light on the ground before it, the smoke hole). The written
 *        target (brief): >= 8 lit doors or windows; no sky pixel brighter than the brightest lamp; the frame's mean
 *        luminance 4-9 %.
 */
export const lane = 'm4-weather';

import { HUTS, HUT_WALL_M, HUT_ROOF_M } from '../../../src/world/blockout/places.js';
import { HARP_FRAME, HARP_CABLES } from '../../../src/world/sites/fogharp-layout.js';
import { HUT_LOOKS } from '../../../src/world/settlements/mistfold-huts.js';

const hutShapes = HUTS.map((h) => ({ id: h.id, kind: 'cylinder', x: h.x, z: h.z, r: h.r, h: HUT_WALL_M + HUT_ROOF_M, y0: h.floor }));
const mastShapes = [HARP_FRAME.west, HARP_FRAME.east].map((f, i) => ({ id: `mast-${i}`, kind: 'cylinder', x: f.x, z: f.z, r: 1.0, h: HARP_FRAME.beamY - f.y, y0: f.y }));
const cableShapes = HARP_CABLES.map((c) => ({ id: c.id, kind: 'cylinder', x: c.x, z: c.z, r: 0.09, h: c.y1 - c.y0, y0: c.y0 }));
/**
 * each hut's lit doorway (1.62 m tall, in the hut's own turn and size) as a thin upright just outside the wall's outer
 * face (2.6 + 0.275 + 0.2 m out): the page tests occlusion against every drawn mesh, so a shape inside the wall (the
 * first one, at 2.6 m and 0.5 m round) was hidden by its own hut and by the lit doorway card (31e47683: 5 of 12)
 */
const DOOR_OUT = 2.6 + 0.275 + 0.2;
const doorShapes = HUT_LOOKS.map((h) => ({ id: `door-${h.id}`, kind: 'cylinder', x: h.x + Math.sin(h.yaw) * DOOR_OUT * h.s, z: h.z + Math.cos(h.yaw) * DOOR_OUT * h.s, r: 0.18 * h.s, h: 1.62 * h.s, y0: h.floor }));

export const FRAMES = Object.freeze([
  {
    id: 'F95', subject: 'squall on the windward slope: the Fog Harp in the rain', in: 'M4', hour: 16.0, weather: 'squall',
    at: { en: [211.4, 193.6] }, bearing: 315, camera: { mode: 'eye', eye: 1.7, pitch: 4, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the Harp\'s two masts', kind: 'shapes', min: 2, minPx: 40, shapes: mastShapes },
      { name: 'the Harp\'s cables (>= 4 countable)', kind: 'shapes', min: 4, minPx: 20, visible: 0.5, shapes: cableShapes },
    ],
    ref: { written: 'WN5 squall: rain streaks leaning SW (the foot of each streak downwind of its head), wet rock (darker, glossy where it faces up), no kite; the far rain as curtains hanging from the cloud base, leaning SW too; no radial shafts; the Harp\'s cables still countable through the rain; moody, never muddy' },
    note: 'M4 area H (squall look, the finished example)',
  },
  {
    id: 'F97', subject: 'Mistfold at night: the hearths lit, under the Fog Harp', in: 'M4', hour: 21.0, weather: 'trade',
    at: { en: [164.3, 253] }, bearing: 84, camera: { mode: 'eye', eye: 1.7, pitch: -19, fov: 55 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the lit doorways facing the lens (>= 8)', kind: 'shapes', min: 8, minPx: 4, visible: 0.3, shapes: doorShapes },
      { name: 'Mistfold\'s huts (>= 8)', kind: 'shapes', min: 8, minPx: 20, shapes: hutShapes },
    ],
    ref: { written: 'WN6 night (after F07): >= 8 lit doors or windows; no sky pixel brighter than the brightest lamp; frame mean luminance 4-9 %; Brea\'s violet still the most saturated cloth in frame; lamps rule the frame' },
    note: 'M4 area H (night)',
  },
]);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

/** Build the grey blockout, the finished Mistfold and the laurel patch; light the hearths (self-contained hooks). */
const staging = {
  async world(f, api) {
    const C = api.C;
    let B;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    for (const m of B.forest ? [B.forest.solid.material, B.forest.band.material, B.forest.impostors.material] : []) {
      const c = m.color.clone();
      m.color.setRGB(0.16, 0.2, 0.15);
      api.undo(() => m.color.copy(c));
    }
    try {
      const M = await import('/src/world/settlements/mistfold-look.js');
      const L = await M.buildMistfoldLook(C, { huts: 'all', town: true, harp: true });
      api.undo(() => L.dispose());
      const g = M.hideGreyUnder(B, { huts: L.huts.map((h) => h.id), harp: true, nets: !!L.town, fold: !!L.town, paths: !!L.town, baskets: !!L.town });
      api.undo(g.undo);
      const P = await (await import('/src/world/cloudline/patch.js')).buildLaurelPatch(C, { blockout: B });
      api.undo(() => P.dispose());
      // the hearths (night): every hut's fire is in at night; the settlement's builder may already light them
      if (!C.scene.getObjectByName('hearths')) {
        const H = await import('/src/world/weather/hearths.js');
        const T = C.terrain;
        const hh = H.buildHearths(C, L.huts, { groundAt: T?.getHeight ? (x, z) => T.getHeight(x, z) : null });
        C.scene.add(hh.group);
        api.undo(() => hh.dispose());
        window.__hearths = hh.stats;
      }
    } catch (e) { api.standIn(`Mistfold's look did not build: ${String(e?.message || e).slice(0, 200)}`); }
    try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
    window.__blockoutStats = B.stats;
  },
  async beforeFreeze(f, api) {
    // the frame before must not tint this one (m4-fog.mjs says why): wait for the hour's grade, solve the light again,
    // bake the sky light again; under a squall let the wetness and the rain reach their weather (they ease in)
    const C = api.C, E = C.environment;
    if (!E) return;
    if (f.weather === 'squall') {
      E.wetness = E.w?.wet ?? E.wetness;
      E._lightDirty = true;
    }
    await api.frames?.(32);
    E._lightDirty = true;
    await api.frames?.(2);
    if (typeof E._bakeIBL === 'function') { E._bakeIBL(); await api.frames?.(2); }
    const R = E.rainFx;
    window.__rain = R ? { visible: R.group.visible, amount: R.amount, curtains: R._curtainPlan?.n ?? 0, wetLook: E._wetLook ?? null } : null;
  },
};

export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id, staging])));
