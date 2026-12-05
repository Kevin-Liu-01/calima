/**
 * THE GREY SLATE (Milestone 4 wave 1 blockout, areas E and C). Contract: ./index.mjs. Filmed only when named
 * (`film.mjs --only F23-dredge`).
 *
 * F23-dredge: the grey Dredge with Brea 6 m from it and a grey Leveler beside her, on the line-up slate (F23's place:
 * the raked salt cell at E -314.8, N -267.0, bearing 315, 16:30, trade wind, HUD off). The Dredge stands broadside
 * across her view, its centre 6 m in front of her, the cutter to her right and the reel to her left, so all seven drums
 * can be counted; its lamp is calm. The Leveler stands 1.3 m to her left, turned three-quarters back toward the lens
 * (so its mask and sash read), its staff planted, its one lamp lit calm. Both are grey: proportion and silhouette only (wave 2 brings the surfaces).
 * The lens stands 8 m behind her and a little to her left, 4.6 m up, so it is 14 m from the Dredge (the brief's line-up
 * lens) and the two figures stand below the train in the frame instead of in front of its drums (first film, d26eba3d
 * / e2b14a6a: they covered three drums).
 *
 * The staging builds both from the game's own modules: the hull's drums are placed by the Dredge's rules
 * (src/instruments/kinds/dredge/rules.js trainPose, on the real ground), and the Leveler is a real person record
 * (src/world/npc/people/leveler.js: it registers in the persons seam while the frame stands, and leaves it after).
 *
 * F80 (a Leveler on a pegged line ahead of a Screed) is not staged yet: the Muster's lines are area D's (wave 1) and the
 * Screed on a line is wave 3. This file adds only F23-dredge.
 */
export const lane = 'm4-dredge';

const SUBJECTS = [
  { name: 'the grey Dredge, whole', kind: 'object', object: 'm4-dredge-grey', minPx: 70, minShare: 0.03, inLens: 0.95 },
  { name: 'the grey Leveler beside her', kind: 'object', object: 'm4-leveler-grey', minPx: 120, inLens: 0.95 },
  { name: 'Brea', kind: 'hero', minPx: 150, inLens: 0.9 },
];

export const frames = [
  {
    id: 'F23-dredge', subjects: SUBJECTS, in: 'M4',
    subject: 'the grey Dredge with Brea at 6 m and a grey Leveler beside her (wave 1 blockout)',
    hour: 16.5, weather: 'trade', at: { en: [-314.8, -267] }, bearing: 315,
    camera: { mode: 'orbit', yawRel: 165, dist: 8.0, height: 4.6, target: { fwd: 4.0, side: 0.4, up: 0.3 }, fov: 50 },
    state: { pose: 'idle', hud: false },
    ref: { crops: ['inst-lineup'], written: 'seven drum segments and fourteen legs countable, the cutter at the front, the reel behind, the whole hull above the ground; a Leveler: hood, blank mask, cloak, banded sash, banded staff with one lamp, no weapon' },
    note: 'M4 wave 1 blockout (grey). Material, lamp and finish against the line-up are wave 2; at blockout judge the silhouette, the size beside her and the originality checklist (no head, no jaw, no tail, no lens on a neck, no red lamp).',
  },
];

export const STAGED = { 'F23-dredge': 'wall' };

export const stagings = {
  'F23-dredge': {
    async world(f, api) {
      const C = api.C;
      const G = await import('/src/instruments/kinds/dredge/grey.js');
      const RU = await import('/src/instruments/kinds/dredge/rules.js');
      const LG = await import('/src/world/npc/people/leveler-grey.js');
      const LV = await import('/src/world/npc/people/leveler.js');
      const ground = (x, z) => C.terrain.getHeight(x, z);
      const b = (api.bearing * Math.PI) / 180;
      const fw = { x: Math.sin(b), z: -Math.cos(b) }, right = { x: Math.cos(b), z: Math.sin(b) };
      const her = api.rec;
      // the Dredge: broadside, its middle drum 6 m in front of her, walking to her right (the cutter on her right)
      const mid = { x: her.x + fw.x * 6, z: her.z + fw.z * 6 };
      const path = RU.makePath([{ x: mid.x - right.x * 30, z: mid.z - right.z * 30 }, { x: mid.x + right.x * 30, z: mid.z + right.z * 30 }], false);
      const D = G.buildDredgeGrey();
      // the front drum stands 3 pitches ahead of the middle one along the path
      const pose = RU.trainPose(path, 30 + 3 * 1.5, ground);
      D.applyPose(pose, RU.legLifts(0.15), 'calm');
      C.scene.add(D.root);
      api.undo(() => D.dispose());
      // the Leveler: 1.3 m to her left, facing as she faces, a person while the frame stands
      const at = { x: her.x - right.x * 1.3, z: her.z - right.z * 1.3 };
      const rec = LV.makeLeveler('leveler-slate', { x: at.x, y: ground(at.x, at.z), z: at.z });
      // turned three-quarters back toward the lens (150 deg from her facing), so its mask and sash can be read
      rec.heading = Math.atan2(fw.x, fw.z) + (150 * Math.PI) / 180;
      const L = LG.buildLevelerGrey();
      L.place(rec, 0);
      C.scene.add(L.root);
      api.undo(() => { L.dispose(); LV.removeLeveler(rec); });
      try { C.engine?.compileAsDrawn?.(D.root, C.camera, C.scene); C.engine?.compileAsDrawn?.(L.root, C.camera, C.scene); await C.engine?._awaitProgramsReady?.(10000); } catch (e) { api.standIn(`grey programs warm: ${e.message}`); }
      // the numbers the frame stands on, for run.json
      let low = Infinity;
      for (let i = 0; i < 7; i++) low = Math.min(low, RU.clearanceOf(pose[i], i, ground));
      window.__f23dredge = { mid, lowestHullOverGround: +low.toFixed(3), triangles: D.triangles() + L.triangles(), leveler: at };
    },
  },
};
