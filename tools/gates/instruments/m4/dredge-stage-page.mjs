/**
 * THE DREDGE ON THE PAGE (Milestone 4 wave 2, area E; brief §8 F23-dredge, F86, F87, F88). Page side: imported by the
 * stagings in tools/frames/stagings/m4-dredge.mjs (served by Vite) and by nothing in the game.
 *
 * Every staged Dredge is the game's own: its brain is rules.js `DredgeBrain` on the anchor round (`workRound`), stepped on a
 * fixed 1/20 s clock from its start with the island's own ground (recipe `heightAt`), so the same moment is the same pose
 * in Node and on the page; the hull is ./art.js on the drawn ground; the loops are ./loops-view.js reading the slack cable
 * seam. Nothing here decides what the Dredge does: the brain does, and the page draws it.
 *
 *   await stageDredge(C, 'f86' | 'f87' | 'f88', { her })  -> { D, V, brain, stats, dispose }
 *   await stageDredgeAt(C, { pose, legs, lamp })           -> { D, dispose }      (a Dredge where a frame puts it)
 */
import * as R from '/src/instruments/kinds/dredge/rules.js';
import * as CB from '/src/instruments/kinds/dredge/cable.js';
import { TRAIN } from '/src/instruments/kinds/dredge/form.js';
import { loadDredgeModel, buildDredgeArt, dredgeReady } from '/src/instruments/kinds/dredge/art.js';
import { buildLoopsView } from '/src/instruments/kinds/dredge/loops-view.js';
import { buildTracksView } from '/src/instruments/kinds/dredge/tracks-view.js';
import { heightAt } from '/src/world/island/recipe.js';
import { installHull } from '/src/instruments/lib/hull.js';
import { DREDGE_MOMENTS, runToMoment } from './dredge-moments.mjs';

/** The drawn pose of the brain's train on the drawn ground (each drum's axis TRAIN.axisY over the highest ground under it). */
export function drawnPose(pose, groundDraw) {
  return pose.map((q, i) => ({ ...q, y: R.groundUnder(q.x, q.z, q.yaw, i, groundDraw) + TRAIN.axisY }));
}

async function build(C) {
  await dredgeReady();
  const M = await loadDredgeModel();
  return buildDredgeArt(M, { ctx: C, installHull, groundAt: (x, z) => C.terrain.getHeight(x, z) });
}

/**
 * A Dredge placed where a frame puts it (F23-dredge's slate): its pose, legs and lamp given; `walked` (optional) the
 * poses it walked to get there, so its furrow and foot pocks lie behind it (fix round, FIX LIST 8).
 */
export async function stageDredgeAt(C, { pose, legs = null, lamp = 'calm', o = {}, walked = null }) {
  const D = await build(C);
  D.applyPose(pose, legs, lamp, o);
  D.tick(0);
  C.scene.add(D.root, D.decals);
  let T = null;
  if (walked?.length) {
    T = buildTracksView({ groundAt: (x, z) => C.terrain.getHeight(x, z) });
    for (const p of walked) T.record(p);
    T.update();
    C.scene.add(T.mesh);
  }
  return { D, T, dispose: () => { T?.dispose(); D.dispose(); } };
}

/**
 * One of the brief's moments (./dredge-moments.mjs): the brain run from its start to the moment, then drawn.
 * @param {object} C   the game's context (C.scene, C.terrain, C.machines)
 * @param {'f86'|'f87'|'f88'} id
 */
export async function stageDredge(C, id) {
  const ground = (x, z) => C.terrain.getHeight(x, z);
  CB.clearLoops();
  // the train's marks on the sand: its furrow and foot pocks, recorded from the same run (FIX LIST 8)
  const T = buildTracksView({ groundAt: ground });
  const run = runToMoment(id, { R, CB, heightAt, onStep: (b) => T.record(b.pose) });
  const B = run.brain;
  const D = await build(C);
  const pose = drawnPose(B.pose, ground);
  const broken = B.couplings.map((c) => c.broken), inert = Array.from({ length: 7 }, (_, i) => B.inert(i));
  const m = DREDGE_MOMENTS[id];
  D.state.reel = m.reelAngle ?? 0.7; D.state.cutter = 0.4;
  // a dead rear has settled by the moment (the rules' inert time has run: FIX LIST 7)
  D.applyPose(pose, B.legs, B.lamp, { windup: B.state === 'windup', broken, inert, settled: true, cutterW: B.state === 'walk' ? 1.6 : 0, reelW: m.reelW ?? 0 });
  // the seals of a dead rear are dark by the time of the moment (the rules' inert time has run)
  for (let i = 0; i < 6; i++) if (broken[i] || inert[i + 1]) D.state.seal[i] = 0;
  D.state.t = m.lampT ?? 0.1;
  D.tick(0);
  C.scene.add(D.root, D.decals);
  const V = buildLoopsView({ groundAt: ground });
  // the reel's hub in the world (a lifting loop's lead runs to it)
  D.root.updateMatrixWorld(true);
  const reelBone = D.bones.find((b) => b.name === 'dredge-reel');
  const reelAt = reelBone ? reelBone.getWorldPosition(new (await import('three')).Vector3()) : null;
  // a broken coupling's back cable hangs loose across the gap it left (FIX LIST 7)
  const spans = [];
  for (let i = 0; i < 6; i++) if (broken[i]) { const [a, b] = D.cableGap(i); if (a.distanceTo(b) > 0.3) spans.push([a, b]); }
  V.update(CB.LOOPS, B.t, reelAt, spans);
  C.scene.add(V.mesh, V.shadow);
  T.update();
  C.scene.add(T.mesh);
  let low = Infinity;
  for (let i = 0; i < 7; i++) low = Math.min(low, R.clearanceOf(pose[i], i, ground));
  const stats = {
    id, t: +B.t.toFixed(2), state: B.state, lamp: B.lamp, s: +B.s.toFixed(2), loops: CB.LOOPS.length,
    lifting: CB.LOOPS.filter((l) => l.state === 'lifting').map((l) => ({ id: l.id, u: +CB.taut(l.id, B.t).toFixed(3) })),
    broken, inert, lowestHullOverGround: +low.toFixed(3), triangles: D.triangles(), mid: { x: +pose[3].x.toFixed(2), z: +pose[3].z.toFixed(2) }, spans: spans.length,
    events: run.events.slice(-12),
  };
  return { D, V, T, brain: B, stats, dispose: () => { T.dispose(); V.dispose(); D.dispose(); CB.clearLoops(); } };
}
