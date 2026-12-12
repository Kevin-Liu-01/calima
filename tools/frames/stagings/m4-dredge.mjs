/**
 * THE DREDGE'S FRAMES (Milestone 4, area E; the grey Leveler beside it is area C's). Contract: ./index.mjs. Filmed only when
 * named (`film.mjs --only F23-dredge,F86,F87,F88`).
 *
 * F23-dredge: the Dredge with Brea 6 m from it and a grey Leveler beside her, on the line-up slate (F23's place: the raked
 * salt cell at E -314.8, N -267.0, bearing 315, 16:30, trade wind, HUD off). The Dredge stands broadside across her
 * view, its centre 6 m in front of her, the cutter to her right and the reel to her left, so all seven drums can be
 * counted; its lamp is calm. The Leveler stands 1.3 m to her left, turned three-quarters back toward the lens, its staff
 * planted, its one lamp lit calm (grey: area C's). The lens stands 8 m behind her and a little to her left, 4.6 m up, 14 m
 * from the Dredge (the brief's line-up lens). Wave 2 (area E): the Dredge is SURFACED (src/instruments/kinds/dredge/art.js,
 * the generated hull public/models/instruments/dredge.glb); the frame's lens and places are unchanged.
 *
 * F86, F87, F88 (M4-FREEZE: written targets, sim time) stand on the Drowned Flank's beach below the Pinned Cliff, with
 * the Flank's look built (as F82-sea). The Dredge in each is its own brain run on the anchor round to the frame's moment
 * (tools/gates/instruments/m4/dredge-moments.mjs: the same run in Node, so these definitions place Brea from it):
 *   F86  80 s in, stopped at the third anchor paying out, three loops on the sand; Brea 9 m off its landward side (the
 *        loops lie between her and it), the lens behind her and up, the sun low behind the lens (18:20): seven drums, 14 legs, the cutter, the reel, the loops.
 *   F87  Haul Taut 0.6 s into the 1.2 s lift: Brea in the newest loop, the loop up off the sand around her and its lead
 *        to the reel, the reel hauling, the lamp hostile; the lens ahead of the train's right shoulder so the lamp's face
 *        reads.
 *   F88  two couplings broken (3 at 88 s, 5 at 89 s), 1 s after the second: the rear four drums stopped where the break
 *        left them, their seals dark; the front three walking on along the round; the lamp wary.
 * The brain is stepped on its own fixed clock and the frame is drawn at that moment; the page's clock moves nothing in it.
 */
import * as R from '../../../src/instruments/kinds/dredge/rules.js';
import * as CB from '../../../src/instruments/kinds/dredge/cable.js';
import { heightAt } from '../../../src/world/island/recipe.js';
import { runToMoment } from '../../gates/instruments/m4/dredge-moments.mjs';

export const lane = 'm4-dredge';

const SUBJECTS = [
  { name: 'the Dredge, whole', kind: 'object', object: 'm4-dredge', minPx: 70, minShare: 0.03, inLens: 0.95 },
  { name: 'the grey Leveler beside her', kind: 'object', object: 'm4-leveler-grey', minPx: 120, inLens: 0.95 },
  { name: 'Brea', kind: 'hero', minPx: 150, inLens: 0.9 },
];

/** Brea's place and facing at each moment, from the same brain run the page makes. */
const HER = Object.fromEntries(['f86', 'f87', 'f88'].map((id) => { const r = runToMoment(id, { R, CB, heightAt }); return [id, r.her]; }));
CB.clearLoops();
const en = (h) => [+h.x.toFixed(2), +(-h.z).toFixed(2)];
const bear = (h) => +h.bearing.toFixed(1);

const ORIGINALITY = 'the originality checklist: no head, no jaw, no tail, no eye or lens on a neck, no red lamp; the cutter a roller across the path, the reel a spool on a frame';

export const frames = [
  {
    id: 'F23-dredge', subjects: SUBJECTS, in: 'M4',
    subject: 'the Dredge (surfaced) with Brea at 6 m and a grey Leveler beside her',
    hour: 16.5, weather: 'trade', at: { en: [-314.8, -267] }, bearing: 315,
    camera: { mode: 'orbit', yawRel: 165, dist: 8.0, height: 4.6, target: { fwd: 4.0, side: 0.4, up: 0.3 }, fov: 50 },
    state: { pose: 'idle', hud: false },
    ref: { crops: ['inst-lineup'], written: 'seven drum segments and fourteen legs countable, the cutter at the front, the reel behind, the whole hull above the ground; white enamel plates over gunmetal, tarnished brass trim and rivets, graduations as flat ink, one calm lamp in a drum; a Leveler: hood, blank mask, cloak, banded sash, banded staff with one lamp, no weapon' },
    note: `M4 wave 2 (area E): the Dredge surfaced; judge material, lamp and finish against the line-up crop (DR10), and ${ORIGINALITY}. The Leveler is still area C's grey.`,
  },
  {
    id: 'F86', in: 'M4', subject: 'the Dredge at the waterline below the Pinned Cliff, its loops on the sand',
    hour: 18.33, weather: 'trade', at: { en: en(HER.f86) }, bearing: bear(HER.f86),
    camera: { mode: 'orbit', yawRel: 200, dist: 5.5, height: 3.4, target: { fwd: 7.0, side: 0, up: 0.4 }, fov: 58 },
    state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the Dredge, whole', kind: 'object', object: 'm4-dredge', minPx: 70, minShare: 0.03, inLens: 0.95 },
      { name: 'the loops on the sand', kind: 'object', object: 'm4-dredge-loops', minPx: 20, inLens: 0.5 },
      { name: 'Brea', kind: 'hero', minPx: 150, inLens: 0.9 },
    ],
    ref: { written: 'seven drum segments, 14 legs, the cutter at the front, the reel behind, >= 2 loops of cable on the sand, the whole hull above the sand' },
    note: `M4 wave 2 (area E). Sim moment: the brain 80 s into its round (stopped at the third anchor). ${ORIGINALITY}.`,
  },
  {
    id: 'F87', in: 'M4', subject: 'Haul Taut: the loop around Brea 0.6 s into its 1.2 s lift, the reel hauling, the lamp hostile',
    hour: 17.8, weather: 'trade', at: { en: en(HER.f87) }, bearing: bear(HER.f87),
    camera: { mode: 'orbit', yawRel: 100, dist: 9.0, height: 2.6, target: { fwd: 1.5, side: 1.5, up: 0.7 }, fov: 58 },
    state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the Dredge, whole', kind: 'object', object: 'm4-dredge', minPx: 70, inLens: 0.8 },
      { name: 'the lifting loop', kind: 'object', object: 'm4-dredge-loops', minPx: 40, inLens: 0.6 },
      { name: 'Brea', kind: 'hero', minPx: 150, inLens: 0.9 },
    ],
    ref: { written: 'a loop lifted off the sand around Brea, 0.6 s into the 1.2 s lift; the reel turning; one hostile lamp' },
    note: `M4 wave 2 (area E), the sixth timed frame. Sim moment: Haul Taut chosen as she stands in the newest loop (80.05 s), 0.6 s into its lift. ${ORIGINALITY}.`,
  },
  {
    id: 'F88', in: 'M4', subject: 'two couplings broken: the rear drums still and dark, the front ones walking',
    hour: 18.0, weather: 'trade', at: { en: en(HER.f88) }, bearing: bear(HER.f88),
    camera: { mode: 'orbit', yawRel: 190, dist: 5.0, height: 3.2, target: { fwd: 8.0, side: 0, up: 0.4 }, fov: 58 },
    state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'the Dredge, whole', kind: 'object', object: 'm4-dredge', minPx: 70, minShare: 0.03, inLens: 0.9 },
      { name: 'Brea', kind: 'hero', minPx: 150, inLens: 0.9 },
    ],
    ref: { written: 'the rear segments still and dark, the front ones walking (1 s after the second break)' },
    note: `M4 wave 2 (area E). Sim moment: couplings 3 and 5 broken at 88 and 89 s, the frame 1 s after the second. ${ORIGINALITY}.`,
  },
];

export const STAGED = { 'F23-dredge': 'wall', F86: 'wall', F87: 'wall', F88: 'wall' };

/** The Flank's look under F86-F88 (as F82-sea), then the Dredge at the frame's moment. */
const flankDredge = (id) => ({
  async world(f, api) {
    const C = api.C;
    let B = null, L = null;
    try { B = await (await import('/src/world/blockout/index.js')).buildBlockout(C); api.undo(() => B.dispose()); } catch (e) { api.standIn(`the blockout did not build: ${String(e?.message || e).slice(0, 160)}`); }
    if (B) {
      try { L = await (await import('/src/world/flank/region.js')).buildFlankLook(C, { blockout: B }); } catch (e) { api.standIn(`the Flank's look did not build: ${String(e?.message || e).slice(0, 160)}`); }
      if (L) { api.undo(() => L.dispose()); if (!L.stats.scanned) api.standIn('a Flank texture did not load: flat stand-in'); }
    }
    const S = await import('/tools/gates/instruments/m4/dredge-stage-page.mjs');
    let st = null;
    try { st = await S.stageDredge(C, f.id.toLowerCase()); api.undo(() => st.dispose()); } catch (e) { api.standIn(`the Dredge did not stage: ${String(e?.message || e).slice(0, 200)}`); return; }
    try {
      if (B) C.engine?.compileAsDrawn?.(B.group, C.camera, C.scene);
      if (L) C.engine?.compileAsDrawn?.(L.group, C.camera, C.scene);
      C.engine?.compileAsDrawn?.(st.D.root, C.camera, C.scene); C.engine?.compileAsDrawn?.(st.V.mesh, C.camera, C.scene); C.engine?.compileAsDrawn?.(st.T.mesh, C.camera, C.scene);
      await C.engine?._awaitProgramsReady?.(15000);
    } catch (e) { api.standIn(`programs warm: ${e.message}`); }
    window.__dredgeFrame = { ...st.stats, her: api.rec };
  },
});

export const stagings = {
  'F23-dredge': {
    async world(f, api) {
      const C = api.C;
      const S = await import('/tools/gates/instruments/m4/dredge-stage-page.mjs');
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
      // the front drum stands 3 pitches ahead of the middle one along the path
      const pose = RU.trainPose(path, 30 + 3 * 1.5, ground);
      let st = null;
      // the 20 m it walked to stand here, so its furrow and foot pocks lie behind it (fix round, FIX LIST 8)
      const walked = []; for (let s = 14.5; s <= 34.5; s += 0.25) walked.push(RU.trainPose(path, s, ground));
      try { st = await S.stageDredgeAt(C, { pose, legs: RU.legLifts(0.15), lamp: 'calm', walked }); api.undo(() => st.dispose()); } catch (e) { api.standIn(`the Dredge did not stage: ${String(e?.message || e).slice(0, 200)}`); return; }
      // the Leveler: 1.3 m to her left, facing as she faces, a person while the frame stands
      const at = { x: her.x - right.x * 1.3, z: her.z - right.z * 1.3 };
      const rec = LV.makeLeveler('leveler-slate', { x: at.x, y: ground(at.x, at.z), z: at.z });
      // turned three-quarters back toward the lens (150 deg from her facing), so its mask and sash can be read
      rec.heading = Math.atan2(fw.x, fw.z) + (150 * Math.PI) / 180;
      const L = LG.buildLevelerGrey();
      L.place(rec, 0);
      C.scene.add(L.root);
      api.undo(() => { L.dispose(); LV.removeLeveler(rec); });
      try { C.engine?.compileAsDrawn?.(st.D.root, C.camera, C.scene); C.engine?.compileAsDrawn?.(L.root, C.camera, C.scene); await C.engine?._awaitProgramsReady?.(10000); } catch (e) { api.standIn(`programs warm: ${e.message}`); }
      // the numbers the frame stands on, for run.json
      let low = Infinity;
      for (let i = 0; i < 7; i++) low = Math.min(low, RU.clearanceOf(pose[i], i, ground));
      window.__f23dredge = { mid, lowestHullOverGround: +low.toFixed(3), triangles: st.D.triangles() + L.triangles(), leveler: at };
    },
  },
  F86: flankDredge('F86'),
  F87: flankDredge('F87'),
  F88: flankDredge('F88'),
};
