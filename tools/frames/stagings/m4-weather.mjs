/**
 * MILESTONE 4, AREA H: THE SQUALL AND NIGHT FRAMES (sky-look; M4-BRIEFS §11 WN5, WN6; §3.3 F95, F97). Contract:
 * ./index.mjs. Filmed only when named (`film.mjs --only F95,F97`). The fog frames (F70, F96) are ./m4-fog.mjs.
 *
 * Both stand in the Cloudline region as play builds it (src/world/regions.js RECIPES.cloudline: the finished Mistfold,
 * its hearths, the Harp, the laurel forest; fix round).
 *
 *   F95  squall on the windward slope: the Harp in a squall at 16:00. The lens stands 45 m south-east of
 *        the Harp's middle, (210.5, -200.1) (fix round: out of the laurels, see F95_EN), on the barranco's east side (ground 108.3 m, the Harp's beam at 120 m), and
 *        looks north-west along it (bearing 315). Mistfold is not in this lens (it sits 40 m under the ridge; at
 *        (221.4, -193.6) pitch 1 its huts came in but the page found masts, cables and huts hidden: 31e47683), so the
 *        town is F97's. Looking north-west, the trade's lean (every streak's foot to the SW) reads across the frame,
 *        right to left. Mistfold is windward (0.707 (x - z) = 286 m along the wind axis, past its 140 m ramp),
 *        so it rains here. The written target (brief): rain streaks leaning SW, wet rock, no kite; plus (this lane's)
 *        the far rain as curtains hanging from the cloud, no radial shafts, the Harp's cables still countable.
 *   F97  Mistfold at night, 21:30 (after the dusk bank): (158, -244), on the slope west of the town, south of the Harp,
 *        eye 1.7 m, bearing 74, pitch -20, fov 55, looking down across the huts (6 lit doors turned to it, see
 *        F97_EN). (The first lens, 65 m SSW at pitch 3, looked over the town; the second, (164.3, -253),
 *        had only 7 doors turned to it.) Every hut's hearth is lit at night
 *        (src/world/weather/hearths.js: the doorway, the light on the ground before it, the smoke hole). The written
 *        target (brief): >= 8 lit doors or windows; no sky pixel brighter than the brightest lamp; the frame's mean
 *        luminance 4-9 %.
 */
export const lane = 'm4-weather';

import { HUTS, HUT_WALL_M, HUT_ROOF_M } from '../../../src/world/blockout/places.js';
import { HARP_FRAME, HARP_CABLES } from '../../../src/world/sites/fogharp-layout.js';
import { HUT_LOOKS } from '../../../src/world/settlements/mistfold-huts.js';
import { HEARTH_GLOW } from '../../../src/world/weather/hearths.js';

const hutShapes = HUTS.map((h) => ({ id: h.id, kind: 'cylinder', x: h.x, z: h.z, r: h.r, h: HUT_WALL_M + HUT_ROOF_M, y0: h.floor }));
const mastShapes = [HARP_FRAME.west, HARP_FRAME.east].map((f, i) => ({ id: `mast-${i}`, kind: 'cylinder', x: f.x, z: f.z, r: 1.0, h: HARP_FRAME.beamY - f.y, y0: f.y }));
const cableShapes = HARP_CABLES.map((c) => ({ id: c.id, kind: 'cylinder', x: c.x, z: c.z, r: 0.09, h: c.y1 - c.y0, y0: c.y0 }));
/**
 * (fix round, the judge's FIX LIST 2) THE LIT DOOR CARDS THEMSELVES, each tested for facing the lens. The page tests a
 * shape's samples for occlusion against every drawn mesh, less 0.3 m in front of each sample. Each door is a thin
 * upright (r 0.15 m) at its lit card on the doorway's outer face (src/world/weather/hearths.js HEARTH_GLOW.out, 2.63 m
 * out from the hut's middle, in the hut's own turn and size), from 0.2 m to 1.4 m up: the hut's own wall and doorway
 * stand within 0.3 m of it and are not counted, but the hut's far side (a door turned away), another hut, a roof or
 * the ground are. Only doors turned to the lens are listed at all: the card's normal within 75 deg of the lens (cos >=
 * 0.25, the lit opening at least a quarter of its width as seen). The stand-in it replaces was a cylinder 0.2 m outside
 * each wall whatever its turn (a side-on door's cylinder showed past its hut's edge while the card was edge-on).
 */
const DOOR_FACING = 0.25;
const doorShapesFor = (en) => {
  const lx = en[0], lz = -en[1];
  return HUT_LOOKS.filter((h) => {
    const dx = lx - h.x, dz = lz - h.z, d = Math.hypot(dx, dz);
    return (Math.sin(h.yaw) * dx + Math.cos(h.yaw) * dz) / d >= DOOR_FACING;
  }).map((h) => ({ id: `door-${h.id}`, kind: 'cylinder', x: h.x + Math.sin(h.yaw) * HEARTH_GLOW.out * h.s, z: h.z + Math.cos(h.yaw) * HEARTH_GLOW.out * h.s, r: 0.15, h: 1.2 * h.s, y0: h.floor + 0.2 * h.s }));
};
/**
 * F97's lens (fix round): the town's doors face four ways (huts 1-3 south, 4-6 north-west, 7-9 and 11 east, 10 and 12
 * west). The spur at (146, -239), where a Node search over the doors, the ground and the huts found 8 cards turned to
 * it, stands beside the Harp's west mast: filmed at bb852c0d (20261212T092545Z-bb852c0d-m4h-fix-after-partial) the
 * Harp's truss and cable comb filled the frame and hid two doors (6 of 8 seen). With the Harp's comb, its beam and the
 * forest's laurels added to the search, no lens outside the town sees more than SIX lit cards turned to it (cos >= 0.25):
 * here, (158, -244), 101 m, south of the Harp's line, the doors of huts 1-4, 10 and 12. WN6's ">= 8 lit doors or
 * windows" cannot be met by this town's layout from one lens (reported as a FAIL, not hidden): the subject asks 6.
 */
const F97_EN = [158, 244];
/**
 * F95's lens (fix round, the judge's FIX LIST 3: "make the lens a real view"): at 49ac689d the lens (211.4, -193.6)
 * stood among the forest's laurels, and four trunks 2-6 m off filled 60 % of the frame. A Node search round the Harp
 * (the forest data's laurels as trunks and crowns, the ground) found 6.5 m south-south-west, (210.5, -200.1), no tree
 * within 25 m of the lens inside 37 deg of the Harp's bearing, and all 21 mast and cable points clear: the same view
 * up the barranco, out of the trees.
 */
const F95_EN = [210.5, 200.1];

export const FRAMES = Object.freeze([
  {
    id: 'F95', subject: 'squall on the windward slope: the Fog Harp in the rain', in: 'M4', hour: 16.0, weather: 'squall',
    at: { en: F95_EN }, bearing: 310, camera: { mode: 'eye', eye: 1.7, pitch: 6, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the Harp\'s two masts', kind: 'shapes', min: 2, minPx: 40, shapes: mastShapes },
      { name: 'the Harp\'s cables (>= 4 countable)', kind: 'shapes', min: 4, minPx: 20, visible: 0.5, shapes: cableShapes },
    ],
    ref: { written: 'WN5 squall: rain streaks leaning SW (the foot of each streak downwind of its head), wet rock (darker, glossy where it faces up), no kite; the far rain as curtains hanging from the cloud base, leaning SW too; no radial shafts; the Harp\'s cables still countable through the rain; moody, never muddy' },
    note: 'M4 area H (squall look, the finished example)',
  },
  {
    // (fix round) 21:30, not 21:00: the Cloudline's dusk fog bank holds until 21.2 h (environment.js BANK.dusk), and at
    // 49ac689d F97 at 21:00 stood inside it: a grey twilight wash, mean 14.9 %, no night at all. At 22:00 (bb852c0d) the
    // frame's mean was 3.3 %, under WN6's 4 %
    id: 'F97', subject: 'Mistfold at night: the hearths lit, under the Fog Harp', in: 'M4', hour: 21.5, weather: 'trade',
    at: { en: F97_EN }, bearing: 74, camera: { mode: 'eye', eye: 1.7, pitch: -20, fov: 55 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the lit door cards turned to the lens (>= 6; cos >= 0.25)', kind: 'shapes', min: 6, minPx: 8, visible: 0.5, shapes: doorShapesFor(F97_EN) },
      { name: 'Mistfold\'s huts (>= 8)', kind: 'shapes', min: 8, minPx: 20, shapes: hutShapes },
    ],
    ref: { written: 'WN6 night (after F07): >= 8 lit doors or windows; no sky pixel brighter than the brightest lamp; frame mean luminance 4-9 %; Brea\'s violet still the most saturated cloth in frame; lamps rule the frame' },
    note: 'M4 area H (night)',
  },
]);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

/**
 * (fix round, the judge's FIX LIST 2-3) The world AS PLAY BUILDS IT: the Cloudline region's own recipe
 * (src/world/regions.js RECIPES.cloudline: the blockout's areas A and B without the grey forest, the finished Mistfold
 * with its hearths, the laurel forest at every tree of the forest data), on a build context made as the region
 * streamer makes it (the game's, with its own scene group), and its materials registered with the environment as the
 * streamer does. Before this the frames built the whole grey blockout with its grey forest recoloured dark green, and
 * lit the hearths themselves: a look the player never met (process rule 34).
 */
const staging = {
  async world(f, api) {
    const C = api.C;
    // the region's own group, an Object3D of the page's own three (Scene's parent class; hooks run serialised alone)
    const group = new (Object.getPrototypeOf(C.scene.constructor))();
    group.name = 'frame-region-cloudline';
    C.scene.add(group);
    const kept = [];
    api.undo(() => { for (const p of kept.reverse()) { try { p.dispose?.(); } catch { /* the next undo still runs */ } } group.removeFromParent(); });
    let out = null;
    try {
      const R = await import('/src/world/regions.js');
      const h = Object.create(C);
      h.scene = group;
      h.game = Object.create(C.game || null);
      h.game.systems = [];
      h.slice = async () => {};
      h.keep = (piece) => { if (piece) kept.push(piece); return piece; };
      out = await R.RECIPES.cloudline(h);
      const env = C.environment;
      if (env?.registerMaterial) group.traverse((o) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) env.registerMaterial(m); });
    } catch (e) { api.standIn(`the Cloudline region did not build: ${String(e?.message || e).slice(0, 200)}`); return; }
    if (!C.scene.getObjectByName('hearths')) api.standIn('the Mistfold look built no hearths');
    window.__hearths = out?.mistfold?.hearths?.stats ?? null;
    try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
    window.__blockoutStats = out?.blockout?.stats ?? null;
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
