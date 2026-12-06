/**
 * MILESTONE 4, AREA H: THE FOGBANK FRAMES (sky-look; M4-BRIEFS §11, WN5). Contract: ./index.mjs. Filmed only when named
 * (`film.mjs --only F70,F96`).
 *
 * Both stand in the Cloudline's forest at dusk, inside the fog bank. The bank is the environment's own (the fog seam:
 * environment.fogAt): the frames set no fog weather; the hour and the place make it. The forest is the grey blockout's
 * (built by the hook below, as m4-blockout.mjs builds it).
 *
 * The place, (222, -196) in engine x, z: ground 107.5 m, 64 m inside the Cloudline, the bank's top over it 124 m at
 * 19:30 (fogAt 1 at eye height), the nearest trunk 2.6 m, 92 trees within 30 m (Node, src/world/cloudline/forest.js).
 * F96 looks down the slope on bearing 15: the only bearing from this place where neither the ground nor a trunk (within
 * 0.9 m of the line) stands between the lens and a Plumb 25 m off; it stands 10.5 m lower (Node, the recipe's ground).
 * (Bearing 135 was tried first: a hump of ground 3-5 m high hid the Plumb, 0 of its 3,649 px drawn, 1ab275a4.)
 */
export const lane = 'm4-fog';

const PLACE = { en: [222, 196] };

export const FRAMES = Object.freeze([
  {
    id: 'F70', subject: 'inside the Cloudline forest, in the fog bank at dusk (grey blockout)', in: 'M4', hour: 19.5, weather: 'trade',
    at: PLACE, bearing: 315, camera: { mode: 'eye', eye: 1.7, pitch: 6, fov: 60 }, state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the forest around the lens (canopy >= 30 % of the frame)', kind: 'canopy', path: 'blockout.forest.group', region: 'cloudline', band: [60, 215], minShare: 0.3, minFrame: 0.3 },
    ],
    ref: { written: 'inside the bank at dusk: near trunks clear, the next ones grey, the far ones gone within about 40 m; light from above and behind the fog, golden-weighted, no radial shafts' },
    note: 'M4 area H first look (the fog seam)',
  },
  {
    id: 'F96', subject: 'a lamp in the fog bank: a Plumb 25 m off in the forest at dusk (grey blockout)', in: 'M4', hour: 19.5, weather: 'trade',
    at: PLACE, bearing: 15, camera: { mode: 'eye', eye: 1.7, pitch: -18, fov: 50 },
    state: { pose: 'idle', hud: false, actors: [{ type: 'instrument', kind: 'plumb', dist: 25, side: 0, face: 'brea', calm: true }] },
    // 'seen' counts its pixels that change when it is hidden; the fog itself greys it, so fewer change: 62 % at 5a0d41e3
    // with the first bank, 44 % at fb29ebfc with the thick one (its feet also sink behind the slope's near edge). The
    // lamp is the subject, so 30 % is the bar
    subjects: [{ name: 'the Plumb 25 m off (30 % of it seen)', kind: 'machines', machine: 'plumb', min: 1, minPx: 20, visible: 0.3 }],
    ref: { written: 'WN5: a lamp in fog keeps its state readable by iris and rhythm at 25 m (calm bone-gold #F2EAD3); the body grey in the fog' },
    note: 'M4 area H first look (the fog seam)',
  },
]);

export const STAGED = Object.fromEntries(FRAMES.map((f) => [f.id, 'wall']));

/** Build the grey blockout for the frame, and note the fog where the lens stands (self-contained: serialised alone). */
const fogFrame = {
  async world(f, api) {
    const C = api.C;
    let B;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); return; }
    api.undo(() => B.dispose());
    try { C.engine.compileAsDrawn?.(B.group, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000); } catch (e) { api.standIn(`blockout program warm: ${e.message}`); }
    window.__blockoutStats = B.stats;
    if (typeof C.environment?.fogAt !== 'function') api.standIn('no fog seam (environment.fogAt) in this build');
  },
  async beforeFreeze(f, api) {
    const C = api.C, E = C.environment, c = C.camera.position;
    window.__fogFrame = { id: f.id, fogAtLens: E?.fogAt ? +E.fogAt(c.x, c.y, c.z).toFixed(3) : null, inBank: E?.inBank ? E.inBank(c) : null,
      sight: E?.perceptionScale ?? null, hour: E?.time ?? null, phase: E?.phase ?? null };
  },
};
export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id, fogFrame])));
