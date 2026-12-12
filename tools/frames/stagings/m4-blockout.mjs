/**
 * MILESTONE 4 BLOCKOUT FRAMES (the world lane, wave 1; M4-BRIEFS §3.3 and rule 28). Contract: ./index.mjs. Filmed only
 * when named (`film.mjs --only F69,F73`).
 *
 * Each frame is a fixed lens on the GREY blockout (src/world/blockout/index.js): the hook builds the grey shapes of the
 * Cloudline (area A: the seeded forest as grey impostors, the falls, the landing fields), the Harp and Mistfold (area B)
 * and the Flank (area D), waits for their shaders, and takes them down after the shot. The regions stay `built: false`;
 * nothing here changes the game for a player. Places are engine (x, z) in comments; `at.en` is (east, north) = (x, -z).
 *
 * Frozen here at the blockout (rule 28): each frame's subjects, its pose clause and the place it stands on. If a named
 * place later moves, the frame fails as "moved"; it is never quietly re-shot.
 */
import { HUTS, HUT_WALL_M, HUT_ROOF_M, NETS, GOAT_FOLD, BOILERS } from '../../../src/world/blockout/places.js';
import { WINCHES, HARP_FRAME, HARP_CABLES } from '../../../src/world/sites/fogharp-layout.js';
import { ANCHORS } from '../../../src/world/sites/pinned-layout.js';
import { LINES, TRIPODS } from '../../../src/world/sites/muster-layout.js';
import { BASKETS, cableAt, CAR_DROP_M } from '../../../src/world/settlements/mistfold-baskets.js';
import { FOREST } from '../../../src/world/cloudline/forest.js';
import { heightAt } from '../../../src/world/island/recipe.js';

export const lane = 'm4-blockout';

const hutShapes = HUTS.map((h) => ({ id: h.id, kind: 'cylinder', x: h.x, z: h.z, r: h.r, h: HUT_WALL_M + HUT_ROOF_M, y0: h.floor }));
const winchShapes = WINCHES.map((w) => ({ id: w.id, kind: 'cylinder', x: w.x, z: w.z, r: 0.7, h: 1.2, y0: w.y }));
const anchorShapes = ANCHORS.map((a) => ({ id: a.id, kind: 'cylinder', x: a.x, z: a.z, r: 1.0, h: 1.6, y0: a.y - 0.8 }));
const tripodShapes = TRIPODS.map((t) => ({ id: t.id, kind: 'cone', x: t.x, z: t.z, r: 0.55, rTop: 0.1, h: t.h }));
const mouthShapes = BOILERS.mouths.map((m) => ({ id: m.id, kind: 'cylinder', x: m.x, z: m.z, r: m.w / 2, h: m.h, y0: Math.max(m.y, 0) }));
const mid = (b) => cableAt(b, b.along);
/* the forest as counted shapes: every 10th tree's CROWN (the grey tree's crown is the top 0.46 of its height; the tree
 * stands 0.2 m into the ground). Round 1 counted the whole tree from the ground up, so a crown in plain view failed on
 * its trunk, hidden behind the crowns in front (F69 14 and F71 8 passed at a8b3f622). The trees are named as data
 * because the page's subject check skips instanced meshes; a crown half hidden behind others is still a crown of the
 * forest, hence the low `visible`. */
const treeShapes = FOREST.trees.filter((_, i) => i % 10 === 0).map((t) => ({ id: t.id, kind: 'cylinder', x: t.x, z: t.z, r: t.crownR, h: 0.46 * t.height, y0: t.y - 0.2 + 0.54 * t.height }));

/** The lenses. Each fixed; Brea is hidden in an eye lens and stands at the Harp's foot in F73. */
export const FRAMES = Object.freeze([
  {
    // from the forest's lower edge on the east slope (326, -134), 58 m of ground (the forest starts at 60 m; the nearest
    // trunk 13 m away), looking up the slope to the north-west. At the wave 2 check (4a3bc488) the lens on the east shore
    // (415, -130) saw mostly bare ground under 60 m: the forest was a strip on the skyline (4.5 % of the frame was slope).
    // Node model at this lens (src/world/blockout/canopy.js, the crowns as the grey tree's ellipsoids, 96 x 54 rays):
    // canopy 83.6 % of the slope's pixels, the forest 48.9 % of the frame.
    id: 'F69', subject: 'the Cloudline from below: the forest vista', in: 'M4', hour: 10.0, weather: 'trade',
    at: { en: [326, 134] }, bearing: 305, camera: { mode: 'eye', eye: 1.7, pitch: 26, fov: 40 }, state: { pose: 'idle', hud: false },
    subjects: [
        // CL1's frame half, the brief's own line: canopy on >= 70 % of the slope's pixels (the slope: the Cloudline's ground
      // 60-215 m). And the frame is OF the forest: it is >= 30 % of the picture. (The count of every 10th tree's crown
      // is gone from F69: from below, the near crowns hide the far ones, so 2 of 199 passed at f82db1a0 in a frame that
      // is half forest. The canopy share reads the drawn forest instead.)
      // (build-out round 2) the canopy is the finished forest's (the grey forest is no longer built for this lens)
      { name: "the canopy (>= 70 % of the slope's pixels, >= 30 % of the frame)", kind: 'canopy', path: 'cloudlineLook.forest', region: 'cloudline', band: [60, 215], minShare: 0.7, minFrame: 0.3 },
    ],
    ref: { written: "BOARD's forest thumbnail for density and green only: canopy over 70 % of the slope's pixels; fog top at 110-150 m; no giant tree. Wave 1: grey tree cards over the slope, the barranco's line, no texture" },
    note: 'M4 wave 1 blockout (area A); a timed frame: its cost is measured at blockout (CL10)',
  },
  {
    // B8 snapped off its 66 deg face to (72.2, -292.9), 207 m; looking south-east and down over the crowns below the
    // spur. B8 keeps 24 m of open ground (forest.js B8_CLEAR_M): at 12 m the crowns round it hid the slope below and 8
    // passed (a8b3f622). Node precheck at this lens (ground and near crowns): 40 of 199 crowns pass.
    id: 'F71', subject: "above the cloud from Benchmark 8's spur", in: 'M4', hour: 18.5, weather: 'trade',
    // (wave 1 close) the lens stands 5 m on from B8 along its bearing, (76.3, -290.0): on B8 itself it stood on the end
    // of trail-t4's deck, which filled the lower right fifth of the frame (f82db1a0)
    at: { en: [76.3, 290.0] }, bearing: 125, camera: { mode: 'eye', eye: 1.7, pitch: -20, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [{ name: 'the crowns below the spur (>= 30 of every 10th tree in view)', kind: 'shapes', min: 30, minPx: 3, visible: 0.3, shapes: treeShapes }],
    ref: { written: "the deck's top below the lens, crowns breaking through, the caldera rim beyond; deck top 110-150 m measured. Wave 1: the grey crowns below, no fog deck yet (area H)" },
    note: 'M4 wave 1 blockout (area A)',
  },
  {
    // from the barranco's west-north-west rim (150, -268), about 100 m, 9 m up (lower, the ground hides the fold and the nets), looking east across the ravine at Mistfold's street
    // (204-239, -261), 66-72 m
    id: 'F72', subject: 'Mistfold across the ravine', in: 'M4', hour: 12.0, weather: 'trade',
    // pitch -28 (was -20): six huts now stand up the west lane, 30-40 m below the lens; at -20 three of them fell under the frame
    at: { en: [150, 268] }, bearing: 92, camera: { mode: 'eye', eye: 9, pitch: -28, fov: 55 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the 12 huts (>= 10 countable)', kind: 'shapes', min: 10, minPx: 30, shapes: hutShapes },
      // the nets and the fold stand behind the huts' shoulders from across the ravine (the page at 3a5973d7: 62-67 % seen)
      { name: 'the net frames (>= 3)', kind: 'shapes', min: 3, minPx: 12, visible: 0.55, shapes: NETS.map((n) => ({ id: n.id, kind: 'cylinder', x: n.x, z: n.z, r: n.w / 2, h: n.h, y0: n.y })) },
      { name: 'the goat fold', kind: 'shapes', min: 1, minPx: 12, visible: 0.55, shapes: [{ id: 'goat-fold', kind: 'cylinder', x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r, h: 1.3 }] },
      { name: 'a basket on its cable', kind: 'shapes', min: 1, minPx: 6, shapes: BASKETS.map((b) => ({ id: b.id, kind: 'cylinder', x: mid(b).x, z: mid(b).z, r: 0.8, h: 1.0, y0: mid(b).y - CAR_DROP_M })) },
    ],
    ref: { written: '12 round sod-roofed huts countable, >= 4 net frames, a goat fold, one basket on its cable. Wave 1: grey cylinders with cone roofs' },
    note: 'M4 wave 1 blockout (area B)',
  },
  {
    // Brea at winch-3 on the barranco's floor (176, -229), facing north-east down the barranco; the lens 58 m in front of
    // her and 24 m up (at 9 m the trees down the barranco hid winch-2 and winch-4: the page at 3a5973d7), looking back at the frame broadside (the span runs across the lens)
    id: 'F73', subject: 'the Fog Harp, whole, Brea at its foot', in: 'M4', hour: 15.0, weather: 'trade',
    // she stands 4 m north-east of winch-3, on the lens's side of it and 2.5 m clear of every trail deck: behind the
    // winch 34 % of her was seen (894970ad), and on the trails' junction 55 % (44b134ca)
    at: { en: [176, 225] }, bearing: Math.round(HARP_FRAME.bearing - 90),
    camera: { mode: 'orbit', yawRel: 0, dist: 58, height: 24, target: { fwd: 0, side: 0, up: 11 }, fov: 55 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'Brea', kind: 'hero', minPx: 20 },
      { name: 'the five winches (>= 4 in view)', kind: 'shapes', min: 4, minPx: 6, shapes: winchShapes },
      { name: 'the two masts', kind: 'shapes', min: 2, minPx: 40, shapes: [HARP_FRAME.west, HARP_FRAME.east].map((f, i) => ({ id: `mast-${i}`, kind: 'cylinder', x: f.x, z: f.z, r: 0.6, h: HARP_FRAME.beamY - f.y, y0: f.y })) },
      // MF2 asks for the cables countable: all five, each mostly clear of anything in front of it
      { name: 'the five cables (all countable)', kind: 'shapes', min: 5, minPx: 40, visible: 0.7, shapes: HARP_CABLES.map((c) => ({ id: c.id, kind: 'cylinder', x: c.x, z: c.z, r: 0.125, h: c.y1 - c.y0, y0: c.y0 })) },
    ],
    ref: { written: 'the frame at the ruled 60 m +-2, its cables countable, five winches or their footings in view; a built collector, never a stone gate or a tree. Wave 1: grey masts, beam, five cables' },
    note: 'M4 wave 1 blockout (area B)',
  },
  {
    // from the bench 85 m west of the wall (-300, -112), 8 m up, looking east at the wall's whole west face at 18:40
    id: 'F82', subject: 'the west wall at golden hour (grey blockout)', in: 'M4', hour: 18.67, weather: 'trade',
    at: { en: [-300, 112] }, bearing: 90, camera: { mode: 'eye', eye: 8, pitch: 6, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: "the Flank's ground (the wall and the bench)", kind: 'ground', region: 'flank', minShare: 0.4 },
      // the wall is one stepped cliff of six rock bands (src/world/sites/pinned-layout.js STRATA): bands 2 to 6 must each
      // be drawn and in the lens (>= 5 strata, the brief's count); band 1, the lowest, may sink behind the bench's rise.
      // 'seen' is read on pixels that change by more than 8 of 255 when the band is hidden: a grey band in front of
      // ground of the same grey in the low sun changes few, so the bar is 20 % (f82db1a0: band 3 41 %, band 5 24 %)
      ...[2, 3, 4, 5, 6].map((k) => ({ name: `rock band ${k} of the wall`, kind: 'object', object: `blockout-strata${k}`, minPx: 8, inLens: 0.5, visible: 0.2 })),
    ],
    ref: { written: "KEY's dusk vista for light only; strata by the M1.1c count. Wave 1: the grey wall, one stepped cliff of >= 5 grey bands, lit from the west, the twelve discs on it" },
    note: 'M4 wave 1 blockout (area D)',
  },
  {
    // closer: 50 m west of the discs' line (-262, -112), 6 m up, looking east and up at the twelve discs (z -140 to -85)
    id: 'F83', subject: 'the Pinned Cliff: twelve anchor discs (grey blockout)', in: 'M4', hour: 18.5, weather: 'trade',
    at: { en: [-262, 112] }, bearing: 90, camera: { mode: 'eye', eye: 6, pitch: 12, fov: 62 }, state: { pose: 'idle', hud: false },
    subjects: [{ name: 'the 12 anchor heads (all countable)', kind: 'shapes', min: 12, minPx: 6, shapes: anchorShapes }],
    ref: { written: '12 anchor heads countable, 3 m discs, a cable from each into the sea; >= 5 strata bands. Wave 1: grey discs on the grey wall, their cables as lines' },
    note: 'M4 wave 1 blockout (area D)',
  },
  {
    // from the sea 40 m west of the cave mouths (-487, 70), 4 m over the water, looking east at the rise's west face
    id: 'F84', subject: "the Boilers' cave mouths (grey blockout)", in: 'M4', hour: 13.0, weather: 'trade',
    at: { en: [-487, -70] }, bearing: 90, camera: { mode: 'eye', eye: 5, pitch: 2, fov: 55 }, state: { pose: 'idle', hud: false },
    subjects: [{ name: 'the cave mouths (>= 2)', kind: 'shapes', min: 2, minPx: 20, shapes: mouthShapes }],
    ref: { written: '>= 2 cave mouths, white swell in one, the dry cave\'s floor. Wave 1: dark grey recesses at the waterline, no swell yet' },
    note: 'M4 wave 1 blockout (area D); the cave mouths moved to the waterline (row 0)',
  },
  {
    // from the bench's south edge (-294, -121), 7 m up (at 4 m tripod-4 hid a third of line-1: the page at 3a5973d7), looking north across the three lines (z -152 to -140)
    id: 'F85', subject: 'the Muster: tripods and pegged lines (grey blockout)', in: 'M4', hour: 18.5, weather: 'trade',
    // from the bench north of the lines (-294, -170), looking south: the Pinned Cliff's cables run west across the bench
    // just south of line-3, so from the south (round 1's lens) four of them crossed the whole foreground (894970ad)
    at: { en: [-294, 170] }, bearing: 182, camera: { mode: 'eye', eye: 7, pitch: -18, fov: 62 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the tripods (>= 5)', kind: 'shapes', min: 5, minPx: 10, shapes: tripodShapes },
      { name: 'the three pegged lines', kind: 'shapes', min: 3, minPx: 8, shapes: LINES.map((L) => ({ id: L.id, kind: 'cylinder', x: (L.pegs[0].x + L.pegs[L.pegs.length - 1].x) / 2, z: L.pegs[0].z, r: 0.5, h: 0.5 })) },
    ],
    ref: { written: '>= 5 banded tripods, 3 pegged lines, pegs countable. Wave 1: grey tripods, pegs and cords' },
    note: 'M4 wave 1 blockout (area D)',
  },
  {
    // A STAND-IN FOR THE FLIGHT FRAME, for its cost at blockout only (the brief's F99 is 20 s into a glide off T4, sim
    // time, never judged against a reference; the engine lane films the real one once she can be flown there by input).
    // Row 0 on the glide line from T4 (64, -320) on bearing 245: at 20 s (about 170 m out) she is already past the
    // forest's west edge, so a lens there sees no forest at all (Node model: 0 canopy rays). This lens stands where the
    // chase camera is about 10 s in (80 m out, (-8.5, -286.2)), 205 m up (T4's top is 214 m; the kite sinks 1.5 m/s),
    // looking along the glide and down at the canopy and on to the Flank and the sea: the costliest view of the glide.
    // Node model: canopy 87.5 % of the slope's pixels, the forest 23.6 % of the frame.
    id: 'F99', subject: 'flight over the forest, cost stand-in (a fixed lens on the glide from T4)', in: 'M4', hour: 13.0, weather: 'trade',
    at: { en: [-8.5, 286.2] }, bearing: 245, camera: { mode: 'eye', eye: +(205 - heightAt(-8.5, -286.2)).toFixed(1), pitch: -25, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [{ name: "the canopy under the glide (>= 70 % of the slope's pixels, >= 15 % of the frame)", kind: 'canopy', path: 'cloudlineLook.forest', region: 'cloudline', band: [60, 215], minShare: 0.7, minFrame: 0.15 }],
    ref: { written: 'measured only: the frame bar, draws <= 350, triangles <= 6.5 M, no pop over 3 px in the 10 s before the freeze. Blockout: the cost of the view only (no flight, no kite, no Brea)' },
    note: 'M4 wave 1 blockout (area A/I): F99 cost stand-in; the real F99 is a flight frame (engine lane)',
  },
]);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

/** Build the grey blockout for the frame (self-contained: each hook is serialised on its own). */
const blockout = {
  async world(f, api) {
    const C = api.C;
    let B;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    try { C.engine.compileAsDrawn?.(B.group, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`blockout program warm: ${e.message}`); }
    window.__blockoutStats = B.stats;
  },
};
/**
 * F82 and F83 (M4 wave 2 look, area D): the grey blockout, then the Flank's look over it (src/world/flank/region.js):
 * the wall's bands in the scanned rocks, the twelve bronze anchor heads and their cables, the bench's ground. The band
 * meshes keep their names (blockout-strata1..6), so F82's subject check is unchanged.
 */
const flankLook = {
  async world(f, api) {
    const C = api.C;
    let B, L;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    try { L = await (await import('/src/world/flank/region.js')).buildFlankLook(C, { blockout: B }); } catch (e) { api.standIn(`the Flank's look did not build: ${String(e?.message || e).slice(0, 160)}`); }
    if (L) { api.undo(() => L.dispose()); if (!L.stats.scanned) api.standIn('a Flank texture did not load: flat stand-in'); }
    try { C.engine.compileAsDrawn?.(B.group, C.camera, C.scene); if (L) C.engine.compileAsDrawn?.(L.group, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`program warm: ${e.message}`); }
    window.__blockoutStats = B.stats;
    window.__flankLookStats = L?.stats ?? null;
  },
};
// (M4 build-out, area D: F84 and F85 film the Flank's look too: the Boilers' headland, caves and swell, and the bench
// under the Muster; their lenses, subjects and hours are as frozen)
const LOOK_FRAMES = new Set(['F82', 'F83', 'F84', 'F85']);
/**
 * (M4 build-out round 2, area A; the creative director's change 9: "the Cloudline is still grey lollipop trees and white
 * trail decks") F69, F71, F72, F73 and F99 film the FINISHED Cloudline, as the game's own stream builds it
 * (./m4-cloudline.mjs finishedWorld: Mistfold and the Harp finished, the finished forest whole, the ways up as earth and
 * stone; F99, which looks west over the Flank, the Flank's look too). Their lenses, subjects and hours are as frozen;
 * F69's and F99's canopy is read on the finished forest. The grey blockout's own cost record is in the films before this
 * change (rule 28).
 */
const CLOUDLINE_FRAMES = new Set(['F69', 'F71', 'F72', 'F73', 'F99']);
/* self-contained (the page runs each hook from its own source): the finished world is imported in the page */
const finished = {
  async world(f, api) { await (await import('/tools/frames/stagings/m4-cloudline.mjs')).finishedWorld().world(f, api); },
  async beforeFreeze(f, api) { await (await import('/tools/frames/stagings/m4-cloudline.mjs')).finishedWorld().beforeFreeze(f, api); },
};
export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id,
  LOOK_FRAMES.has(f.id) ? flankLook : CLOUDLINE_FRAMES.has(f.id) ? finished : blockout])));
