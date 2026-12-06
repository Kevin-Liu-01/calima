/**
 * MISTFOLD'S PATHS, as built paths (Milestone 4 wave 2 look, settlements). Pure data: Node (the town recipe) and the
 * page (./mistfold-look.js) read the same list.
 *
 * The ways up (src/world/blockout/trails.js) are grey decks everywhere. Round Mistfold, every deck piece whose middle is
 * within PATHS_AREA.r of the town's middle is built as a real path in the town piece (tools/build/recipes/settlements/
 * mistfold/town.mjs): trodden earth with flat stones in it and grass at its edges, on the deck's own line and height,
 * with an edge of earth and stones down to the slope on its low side. The page then hides those grey deck pieces.
 */
import { TRAILS, TRAIL_HALF_M } from '../blockout/trails.js';

/** The town's middle (engine x, z) and the radius inside which the decks are built as paths (m). */
export const PATHS_AREA = Object.freeze({ x: 205, z: -255, r: 75 });

/** The deck pieces built as paths: each { trail, i, a: [x, y, z], b: [x, y, z] } (y the deck's line height). */
export const MISTFOLD_PATHS = Object.freeze(TRAILS.flatMap((t) => {
  const out = [];
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i];
    if (Math.hypot((a[0] + b[0]) / 2 - PATHS_AREA.x, (a[2] + b[2]) / 2 - PATHS_AREA.z) < PATHS_AREA.r) out.push(Object.freeze({ trail: t.id, i, a, b }));
  }
  return out;
}));

/** Half a path's width: the deck's. */
export const PATH_HALF_M = TRAIL_HALF_M;

/** Is (x, z) on a built path piece (within its half width plus `pad`, in plan)? */
export function onBuiltPath(x, z, pad = 0) {
  const h = PATH_HALF_M + pad;
  for (const s of MISTFOLD_PATHS) {
    const ax = s.a[0], az = s.a[2], dx = s.b[0] - ax, dz = s.b[2] - az, L2 = dx * dx + dz * dz;
    let t = L2 > 0 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    if ((ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 <= h * h) return true;
  }
  return false;
}
