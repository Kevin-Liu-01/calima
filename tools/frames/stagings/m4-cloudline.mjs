/**
 * MILESTONE 4, AREA A: THE CLOUDLINE'S LOOK FRAMES (world, sky-look; M4-BRIEFS §4 CL1, CL7, CL10). Contract: ./index.mjs.
 * Filmed only when named (`film.mjs --only F69-look,F71-look`; frame ids must be Fnn-word).
 *
 * F69 and F71 were frozen on the grey blockout (./m4-blockout.mjs, rule 28: place, subjects and pose). These are the same
 * lenses, the same hours and the same subject checks, on the FINISHED forest: every laurel and tree heather of the
 * forest data (src/world/cloudline/forest.js) as the finished tree (src/world/cloudline/patch.js, extent 'forest': the
 * mesh near, a cross-fade band, octahedral impostors far), with the understory, the forest floor and its dressing near
 * the lens, and Mistfold and the Harp finished (src/world/settlements/mistfold-look.js), so no grey stand-in is left in
 * either lens. The Cloudline stays `built: false`; nothing here changes the game for a player.
 *
 *   F69-look  the Cloudline from below (326, -134), 58 m of ground, bearing 305, pitch +26, fov 40, 10:00 trade: the
 *             forest climbing the slope into the fog belt. Subject: canopy on >= 70 % of the slope's pixels and the
 *             forest >= 30 % of the frame (the finished forest's own pixels).
 *   F71-look  above the forest from Benchmark 8's spur (76.3, -290.0), bearing 125, pitch -20, fov 60, 18:30 trade:
 *             the crowns below the spur, the cloud deck's top among them. Subject: >= 30 of every 10th tree's crown seen.
 *   F70-rays  inside the forest near the fog bank's top at dawn, looking east into the low sun: light through the mist
 *             between the trunks (226, -192), ground 109 m, the bank's top about 124 m, bearing 89, 7:12 (the sun 13 deg
 *             up on bearing 89). The ground falls away east (7 m in 20 m), so the sun stands over the trunks. 18 laurels
 *             within 25 m in a 60 deg cone ahead (Node, forest.js). Subject: >= 4 of those trunks seen, 40 % unhidden.
 *
 * Places are engine (x, z) in comments; `at.en` is (east, north) = (x, -z).
 */
import { FOREST } from '../../../src/world/cloudline/forest.js';

export const lane = 'm4-cloudline';

/* every 10th tree's CROWN (the top 0.46 of its height), as F71 counts it (./m4-blockout.mjs) */
const RAYS_AT = { x: 226, z: -192 };
/* the laurels' trunks (foot to 0.35 of the height) within 25 m of the rays lens, for its subject check */
const raysTrunks = FOREST.trees.filter((t) => t.species === 'laurel' && Math.hypot(t.x - RAYS_AT.x, t.z - RAYS_AT.z) < 25)
  .map((t) => ({ id: t.id, kind: 'cylinder', x: t.x, z: t.z, r: Math.max(0.35, t.trunkR * 1.4), h: 0.35 * t.height, y0: t.y }));
const crownShapes = FOREST.trees.filter((_, i) => i % 10 === 0).map((t) => ({ id: t.id, kind: 'cylinder', x: t.x, z: t.z, r: t.crownR, h: 0.46 * t.height, y0: t.y - 0.2 + 0.54 * t.height }));

export const FRAMES = Object.freeze([
  {
    id: 'F69-look', subject: 'the Cloudline from below: the finished forest climbing the slope into the fog belt', in: 'M4', hour: 10.0, weather: 'trade',
    at: { en: [326, 134] }, bearing: 305, camera: { mode: 'eye', eye: 1.7, pitch: 26, fov: 40 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: "the canopy (>= 70 % of the slope's pixels, >= 30 % of the frame)", kind: 'canopy', path: 'cloudlineLook.forest', region: 'cloudline', band: [60, 215], minShare: 0.7, minFrame: 0.3 },
    ],
    ref: { written: "the forest thumbnail of the direction board for density and green only: canopy over 70 % of the slope's pixels; dark glossy laurel crowns layered up the slope, trunks under the first row, the fog belt's lower edge over the upper slope (110-150 m); golden-weighted morning light; no giant tree" },
    note: 'M4 area A look: F69\'s frozen lens on the finished forest',
  },
  {
    id: 'F71-look', subject: "above the forest from Benchmark 8's spur at dusk: crowns below, the cloud deck among them", in: 'M4', hour: 18.5, weather: 'trade',
    at: { en: [76.3, 290.0] }, bearing: 125, camera: { mode: 'eye', eye: 1.7, pitch: -20, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [{ name: 'the crowns below the spur (>= 30 of every 10th tree in view)', kind: 'shapes', min: 30, minPx: 3, visible: 0.3, shapes: crownShapes }],
    ref: { written: "the deck's top below the lens, crowns breaking through, the caldera rim beyond; deck top 110-150 m; the low sun gold on the deck, the forest's crowns dark green against it" },
    note: 'M4 area A look: F71\'s frozen lens on the finished forest',
  },
  {
    id: 'F70-rays', subject: 'inside the forest at dawn near the fog bank\'s top, looking into the low sun: light through the mist between the trunks', in: 'M4', hour: 7.2, weather: 'trade',
    at: { en: [RAYS_AT.x, -RAYS_AT.z] }, bearing: 89, camera: { mode: 'eye', eye: 1.7, pitch: 8, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [{ name: 'the laurels\' trunks within 25 m (>= 4 seen, 40 % of each unhidden)', kind: 'shapes', min: 4, minPx: 60, visible: 0.4, shapes: raysTrunks }],
    ref: { written: 'the cloud forest at dawn: dark laurel trunks and crowns against the low sun in the mist, light falling between them in soft shafts, the near trunks mossed, the far ones grey in the fog; golden-weighted, never a white-out' },
    note: 'M4 area A look: a new look frame (god rays through mist)',
  },
]);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

/**
 * The finished Cloudline, as the game's own stream builds it (src/world/regions.js RECIPES.cloudline): the grey shapes
 * with no grey forest, Mistfold and the Harp finished with the grey under them folded away, the finished forest whole
 * (its understory, floor, far floor, crown greens and, since build-out round 2, the ways up as earth and stone with the
 * grey decks, fields and falls folded: src/world/cloudline/paths.js). F99 (a lens that sees the west) builds the Flank's
 * look over area D too. SELF-CONTAINED: the page runs each hook from its own source (no closure, no module variable;
 * at 23ba6d67 a closed-over option threw "flank is not defined" in every frame), so the hook reads what it needs from
 * the frame itself.
 */
export function finishedWorld() {
  return {
    async world(f, api) {
      const C = api.C;
      const flank = /^F99/.test(f.id);
      let B;
      try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C, { areas: ['A', 'B', 'D'], forest: false }); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
      api.undo(() => B.dispose());
      try {
        const M = await import('/src/world/settlements/mistfold-look.js');
        const L = await M.buildMistfoldLook(C, { huts: 'all', town: true, harp: true });
        api.undo(() => L.dispose());
        const g = M.hideGreyUnder(B, { huts: L.huts.map((h) => h.id), harp: true, nets: !!L.town, fold: !!L.town, paths: !!L.town, baskets: !!L.town });
        api.undo(g.undo);
      } catch (e) { api.standIn(`Mistfold's look did not build: ${String(e?.message || e).slice(0, 200)}`); }
      try {
        const P = await (await import('/src/world/cloudline/patch.js')).buildLaurelPatch(C, { blockout: B, areaLook: true, farFloor: !/^F7[23]/.test(f.id) });
        api.undo(() => P.dispose());
        window.__laurelPatch = P.stats;
        const prev = C.cloudlineLook;
        C.cloudlineLook = { forest: P.group };
        api.undo(() => { C.cloudlineLook = prev; });
      } catch (e) { api.standIn(`the finished forest did not build: ${String(e?.message || e).slice(0, 200)}`); }
      if (flank) {
        try {
          const L = await (await import('/src/world/flank/region.js')).buildFlankLook(C, { blockout: B });
          api.undo(() => L.dispose());
          if (!L.stats.scanned) api.standIn('a Flank texture did not load: flat stand-in');
          window.__flankLookStats = L.stats;
        } catch (e) { api.standIn(`the Flank's look did not build: ${String(e?.message || e).slice(0, 160)}`); }
      }
      try { C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
      window.__blockoutStats = B.stats;
    },
    /** the frame before must not tint this one (./m4-fog.mjs says why): wait for the hour's grade, solve the light, bake the sky light */
    async beforeFreeze(f, api) {
      const E = api.C.environment;
      if (!E) return;
      await api.frames?.(32);
      E._lightDirty = true;
      await api.frames?.(2);
      if (typeof E._bakeIBL === 'function') { E._bakeIBL(); await api.frames?.(2); }
    },
  };
}
const cloudline = finishedWorld();
export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id, cloudline])));
