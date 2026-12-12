/**
 * THE DROWNED FLANK'S SEA LENS (M4 wave 2 look, area D; the eye round at 21066b1c). Contract: ./index.mjs. Filmed only
 * when named (`film.mjs --only F82-sea`).
 *
 * F82 (frozen at the blockout: tools/frames/stagings/m4-blockout.mjs) looks east, inland, at the wall's whole face: from
 * there no sea and nothing past 600 m can be seen, so it can never show the Flank as a SEA cliff or reach DF1's 4 to 6
 * silhouette layers (3 at 21066b1c: the bench, the wall, the mountain). The blind eye judge's first fix: "show the sea".
 * F82 stays as frozen; this NEW lens is added beside it and does not replace it.
 *
 * F82-sea stands on the slope at the wall's north end, (-250, -190) engine (north 190), 8 m up, and looks along the
 * wall to the south (bearing 188): the wall on the left running away, the bench in the middle, the southern headland
 * and the sea on the right. Node model of the lens (heights, the wall's columns, the sea; the rock-page layer rule):
 * edges in 4 distance classes (0-60 m 14 % of columns, 60-250 m 58 %, 250-600 m 42 %, the sea's horizon 40 %). At
 * 18:40 the sun (bearing 273, 12 deg up) is 85 deg to the right of the lens: it lights the wall's face from the side,
 * so the north side of every gully, rib and cap is in the wall's own shadow.
 */
import { BOILERS } from '../../../src/world/blockout/places.js';

export const lane = 'm4-flank';

export const FRAMES = Object.freeze([
  {
    id: 'F82-sea', subject: 'the west wall along its length, the bench and the sea at golden hour (wave 2 look)', in: 'M4', hour: 18.67, weather: 'trade',
    at: { en: [-250, 190] }, bearing: 188, camera: { mode: 'eye', eye: 8, pitch: -2, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: "the Flank's ground (the wall and the bench)", kind: 'ground', region: 'flank', minShare: 0.3 },
      ...[3, 4, 5].map((k) => ({ name: `rock band ${k} of the wall`, kind: 'object', object: `blockout-strata${k}`, minPx: 8, inLens: 0.5, visible: 0.2 })),
    ],
    ref: { written: "KEY's dusk vista for light only: layered headlands against the sky and the sea, warm on the lit rock, rose in the shade; 4-6 silhouette layers" },
    note: 'M4 wave 2 look (area D): added at the eye round after 21066b1c; F82 itself is unchanged',
  },
  {
    // THE BOILERS AT GOLDEN HOUR (M4 build-out, area D; beside F84, which is frozen at noon from the sea). From the
    // shallows south-west of the headland (-470, 100) engine, 4 m up, looking north-north-east (bearing 25) along the
    // cliff: the face on the right running away with both wet mouths and the dry cave's shelf, the sea on the left, the
    // sun (bearing about 273, low) from behind the left shoulder lighting the face across its buttresses.
    id: 'F84-gold', subject: "the Boilers' headland, its sea caves and the swell at golden hour (build-out look)", in: 'M4', hour: 18.67, weather: 'trade',
    at: { en: [-470, -100] }, bearing: 25, camera: { mode: 'eye', eye: 4, pitch: 3, fov: 55 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the cave mouths (>= 2)', kind: 'shapes', min: 2, minPx: 20, shapes: BOILERS.mouths.map((m) => ({ id: m.id, kind: 'cylinder', x: m.x, z: m.z, r: m.w / 2, h: m.h, y0: Math.max(m.y, 0) })) },
    ],
    ref: { written: "KEY's dusk vista for light only: the sea cliff warm where the low sun lights it, its caves dark, white water in one mouth" },
    note: 'M4 build-out (area D): a lane lens beside F84; F84 itself is unchanged',
  },
]);

export const STAGED = { 'F82-sea': 'wall', 'F84-gold': 'wall' };

/** The grey blockout, then the Flank's look over it (as F82 and F83: tools/frames/stagings/m4-blockout.mjs). */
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
export const STAGINGS = Object.freeze({ 'F82-sea': flankLook, 'F84-gold': flankLook });
