/**
 * MILESTONE 4, AREA H: THE FOGBANK FRAMES (sky-look; M4-BRIEFS §11, WN5). Contract: ./index.mjs. Filmed only when named
 * (`film.mjs --only F70,F96,F96-wary,F96-hostile`).
 *
 * All stand inside the fog bank in the forest's one finished patch of laurels (src/world/cloudline/patch.js: 74 trees,
 * 22 m round (246, -228) in engine x, z; ground 50-105 m, the bank's top 110-150 m, so fogAt is 1 there at dawn and
 * dusk). The bank is the environment's own (the fog seam: environment.fogAt): the frames set no fog weather; the hour
 * and the place make it. The grey blockout is built first; the patch then takes its 74 grey trees out (as F72-laurel).
 *
 * (fix round, Dec 6) Both frames moved into the patch: at be197ee0 they stood at (222, -196), 40 m out of it, where every
 * tree is a grey stand-in; F96 was filmed at dusk (the brief asks for dawn) and its Plumb was a speck.
 *   F70  (236, -246), bearing 130 (south-east, along the slope): level ground ahead (-0.2 m at 20 m), so the trunks'
 *        north-west faces, with the moss, face the lens; 5 finished laurels within 12 m, 14 at 12-25 m, 23 at 25-45 m,
 *        and 7 grey ones only at 30-45 m, deep in the fog (Node, forest.js and the recipe's ground).
 *   F96  (235, -247), bearing 168, looking 29 deg up the slope: clear 25 m lines to the Plumb's foot, middle and top
 *        (no trunk within 0.7 m of them, no crown over them, the ground at least 0.25 m under them) to a Plumb 8 m
 *        from the patch's middle and 14.2 m higher; 19 patch trunks within 8 m of the line stand in the fog as
 *        silhouettes. Dawn, 6.8 h. A narrower lens (38 deg) than before (50), so the Plumb is not a speck. (At
 *        955bfd70 the lens stood at (260, -216), bearing 305: a hump of ground hid the Plumb's lower 60 %. No level line
 *        in the patch shows the whole Plumb: the patch lies on a 30 deg slope.)
 *   F96-wary, F96-hostile  the same lens with the Plumb's lamp held wary and hostile (WN5: "a person reads calm, wary
 *        and hostile from three stills"). The lamp is the game's own (lamps.js); only the machine's state is held.
 */
export const lane = 'm4-fog';

import { patchTrees } from '../../../src/world/cloudline/patch.js';

/** the patch's trunks as shapes (foot to the crown's base, 3.5 m in a 10 m laurel), for the subject check: from inside
 * the forest a whole tree never fits the lens (at 5a5cedc2 every near laurel was 0-19 % inside its safe area) */
const trunkShapes = (pick) => patchTrees().filter(pick).map((t) => ({ id: t.id, kind: 'cylinder', x: t.x, z: t.z, r: Math.max(0.35, t.trunkR * 1.4), h: 0.35 * t.height, y0: t.y }));
const F70_AT = { x: 236, z: -246 };
const F96_AT = { x: 235, z: -247 };
const near70 = (t) => Math.hypot(t.x - F70_AT.x, t.z - F70_AT.z) < 25;

const f96 = (id, lampState, what) => ({
  id, subject: `a lamp in the fog bank at dawn: a Plumb 25 m off in the finished laurels, its lamp ${what}`, in: 'M4', hour: 6.8, weather: 'trade',
  at: { en: [F96_AT.x, -F96_AT.z] }, bearing: 168, camera: { mode: 'eye', eye: 1.7, pitch: 18, fov: 46 },
  // (M4 w2 look) side 1.2 deg: the Plumb stands 0.5 m to the left, in the middle of the gap between laurels 1191 and
  // 1240 (Node: the lens sees past both from 165.5 to 169 deg). At side 0 its lamp sat at the gap's right edge and the
  // re-made laurel 1240's stem hid it.
  state: { pose: 'idle', hud: false, actors: [{ type: 'instrument', kind: 'plumb', dist: 25, side: 1.2, face: 'brea', calm: true }] },
  lampState,
  // 'seen' counts its pixels that change when it is hidden; the fog greys it, so fewer change (44 % at fb29ebfc): 30 %
  subjects: [{ name: 'the Plumb 25 m off (30 % of it seen)', kind: 'machines', machine: 'plumb', min: 1, minPx: 20, visible: 0.3 }],
  ref: { written: `WN5: a lamp in fog keeps its state readable by iris and rhythm at 25 m; this still: ${what}. The body grey in the fog, the trunks between as silhouettes` },
  note: 'M4 area H fix round (the fog seam): in the finished patch, at dawn',
});

export const FRAMES = Object.freeze([
  {
    id: 'F70', subject: 'inside the Cloudline forest, in the fog bank at dusk (the finished laurel patch)', in: 'M4', hour: 19.5, weather: 'trade',
    at: { en: [F70_AT.x, -F70_AT.z] }, bearing: 130, camera: { mode: 'eye', eye: 1.7, pitch: 6, fov: 60 }, state: { pose: 'idle', hud: false },
    patch: true,
    // in a forest the trunks hide each other: 40 % of a trunk unhidden counts (at 955bfd70, 7 of 35 had 40-57 %)
    // (R-M4-22: at least 8 of them, not 6; eye round, Dec 6: with no plant moved out of the shot)
    subjects: [{ name: 'the finished laurels\' trunks within 25 m (>= 8 seen, 40 % of each unhidden)', kind: 'shapes', min: 8, minPx: 60, visible: 0.4, shapes: trunkShapes(near70) }],
    ref: { written: 'inside the bank at dusk: near trunks clear, the next ones grey, the far ones gone within about 40 m; laurel trunks with moss on their north faces; light from above and behind the fog, golden-weighted, no radial shafts' },
    note: 'M4 area H fix round (the fog seam): in the finished patch',
  },
  f96('F96', null, 'calm (bone-gold, iris open, steady)'),
  f96('F96-wary', 'search', 'wary (chartreuse, iris half, 1 Hz pulse)'),
  f96('F96-hostile', 'alert', 'hostile (magenta, iris small, 4 Hz flicker)'),
].map((f) => (f.patch === undefined ? { ...f, patch: true } : f)));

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
    if (f.patch) {
      try {
        const P = await (await import('/src/world/cloudline/patch.js')).buildLaurelPatch(C, { blockout: B });
        api.undo(() => P.dispose());
        window.__laurelPatch = P.stats;
        C.engine.compileAsDrawn?.(C.scene, C.camera, C.scene); await C.engine._awaitProgramsReady?.(15000);
      } catch (e) { api.standIn(`the finished laurel patch did not build: ${String(e?.message || e).slice(0, 160)}`); }
    }
    if (typeof C.environment?.fogAt !== 'function') api.standIn('no fog seam (environment.fogAt) in this build');
  },
  async beforeFreeze(f, api) {
    const C = api.C, E = C.environment, c = C.camera.position;
    // (eye round, Dec 6) THE FRAME BEFORE MUST NOT TINT THIS ONE. Under the frames' frozen clock two things lagged one
    // frame behind: (1) the engine picks the hour's colour grade only every 30 frames, but the bank's fog colour is solved
    // through the grade when the hour is set, so the first dawn frame after a dusk frame had a lavender fog; (2) the sky
    // light (IBL) was baked when the hour was set, before the frame's own sky was drawn. At 5f1f8996 F70 (filmed first)
    // had a mustard floor, F96 next a grey one and F96-wary a green one, all at one commit. So: wait for the grade, solve
    // the light and fog again, and bake the sky light again.
    if (E) {
      await api.frames?.(32);
      E._lightDirty = true;
      await api.frames?.(2);
      if (typeof E._bakeIBL === 'function') { E._bakeIBL(); await api.frames?.(2); }
    }
    // F96-wary / F96-hostile: the Plumb's state is held (its lamp follows the state: lamps.js lampStateFor)
    if (f.lampState) {
      const m = (C.machines?.list || []).find((q) => q.kind === 'plumb' && q.root?.visible && !q._disposed);
      if (!m) api.standIn('no Plumb to hold wary or hostile');
      else {
        const own = Object.prototype.hasOwnProperty.call(m, 'state'), v = m.state;
        Object.defineProperty(m, 'state', { configurable: true, enumerable: true, get: () => f.lampState, set: () => {} });
        api.undo(() => { delete m.state; if (own) m.state = v; });
        await api.frames(8);
      }
    }
    // F96: a fern or shrub of the understory standing between the lens and the Plumb is moved out of the shot (at
    // 2c556429 a fern stood in front of the Plumb's legs and the calm still saw 29.7 % of it, under its 30 % bar).
    // (F70 no longer moves anything (eye round, Dec 6): a player would still see the plant. At f1d319d2 two tree heather
    // shrubs 11-12 m off hid four trunks; the world now keeps tree heather out of the closed canopy, ./understory.js.)
    // Screen test: the plant's bounding circle overlaps the subject's screen box and the plant is nearer than the subject.
    let cleared = 0;
    const cam = C.camera, V = c.constructor, H = innerHeight, W = innerWidth;
    cam.updateMatrixWorld();
    const fpx = (H / 2) / Math.tan(cam.fov * Math.PI / 360);
    const scr = (p) => { const v = p.clone().project(cam); return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H]; };
    const targets = [];   // [{ box: [x0, y0, x1, y1], d }]
    let names = [];
    const pm = f.id.startsWith('F96') ? (C.machines?.list || []).find((q) => q.kind === 'plumb' && q.root?.visible && !q._disposed) : null;
    if (pm) {
      pm.root.updateMatrixWorld(true);
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      pm.root.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const bs = o.geometry.boundingSphere, w = bs.center.clone().applyMatrix4(o.matrixWorld);
        const e = o.matrixWorld.elements, k = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
        const [sx, sy] = scr(w), rr = bs.radius * k * fpx / Math.max(0.1, w.distanceTo(c));
        bx0 = Math.min(bx0, sx - rr); by0 = Math.min(by0, sy - rr); bx1 = Math.max(bx1, sx + rr); by1 = Math.max(by1, sy + rr);
      });
      targets.push({ box: [bx0, by0, bx1, by1], d: pm.position.distanceTo(c) });
      names = ['understory-fern', 'understory-fern-b', 'understory-herb', 'understory-heather'];
    }
    if (targets.length) {
      for (const name of names) {
        const mesh = C.scene.getObjectByName(name);
        if (!mesh || !mesh.count) continue;
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        const gb = mesh.geometry.boundingSphere, a = mesh.instanceMatrix.array, saved = [];
        for (let i = 0; i < mesh.count; i++) {
          const o = i * 16, s = Math.hypot(a[o], a[o + 1], a[o + 2]);
          if (s < 1e-6) continue;
          const w = new V(a[o + 12], a[o + 13], a[o + 14]).add(gb.center.clone().multiplyScalar(s));
          const d = w.distanceTo(c);
          const [sx, sy] = scr(w), rr = gb.radius * s * fpx / Math.max(0.1, d);
          const hit = targets.some((t) => d <= t.d - 0.5 && !(sx + rr < t.box[0] || sx - rr > t.box[2] || sy + rr < t.box[1] || sy - rr > t.box[3]));
          if (!hit) continue;
          saved.push([o, a.slice(o, o + 12)]);
          for (let k = 0; k < 12; k++) a[o + k] = 0;
        }
        if (saved.length) {
          mesh.instanceMatrix.needsUpdate = true; cleared += saved.length;
          api.undo(() => { for (const [o, s] of saved) a.set(s, o); mesh.instanceMatrix.needsUpdate = true; });
        }
      }
      await api.frames?.(2);
    }
    window.__fogFrame = { id: f.id, plantsMovedOut: cleared, fogAtLens: E?.fogAt ? +E.fogAt(c.x, c.y, c.z).toFixed(3) : null, inBank: E?.inBank ? E.inBank(c) : null,
      sight: E?.perceptionScale ?? null, hour: E?.time ?? null, phase: E?.phase ?? null };
  },
};
export const STAGINGS = Object.freeze(Object.fromEntries(FRAMES.map((f) => [f.id, fogFrame])));
