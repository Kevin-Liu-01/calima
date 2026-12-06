/**
 * MISTFOLD'S GROUND: the cut terrace of a hut on the cliff edge (Milestone 4 wave 2 look, settlements; the
 * Dec 6 final check: "from the sea side the first hut stands on a 2 m stone base like a short tower: lower it into a
 * cut terrace"). Plain data and pure maths, no three, so the island recipe, every terrain worker and Node run the same
 * code. The recipe applies `mistfoldHeight` last in `heightAt` (as it does Ninewalls' ground); outside the three cuts
 * the ground is the island's to the bit.
 *
 * Huts 1, 2 and 3 stand on the street's north edge, where the hill falls to the sea at 50-65 deg, so from the sea side
 * each stands on a tall stone footing. A hut in SUNK is lowered by its `lower` into a level cut: the ground inside the cut's outline is taken down to the cut's floor (it is only ever
 * lowered, never raised, so the downhill side keeps its own ground). The outline is the hut's wall plus an apron
 * (CUT.apron), reaching further out in front of the door (CUT.door) where the steps go up to the street. The town
 * piece (tools/build/recipes/settlements/mistfold/works.mjs) builds the cut's drystone retaining wall round the outline
 * and the steps; the hut's own floor follows by the floor rule (src/world/settlements/mistfold-huts.js: the floor is
 * the cut's floor less 0.05 m).
 *
 * Frame: the recipe's authored (e, n); engine x = e S, z = -n S. The cuts' numbers are fixed here (not read from the
 * huts' file: that file reads the ground, so it cannot be read by it).
 */
import { ISLAND_SCALE as S } from '../island/extent.js';

/** The hut kit's wall radius at size 1 (hut.mjs HUT.r), and the cut's apron and its reach in front of the door (m). */
export const CUT = Object.freeze({ wallR: 2.6, apron: 0.7, door: 0.9, doorHalf: 0.55 });

/**
 * The sunk huts: engine (x, z), size, door yaw (the kit's door faces +z turned by yaw), and the cut floor's height
 * (the hut's floor before, less `lower`, plus 0.05: the floor rule then sets the floor 0.05 m under the cut's floor).
 */
/*
 * Only hut 3 is sunk. Huts 1 and 2 open straight onto the street's deck (trail-winch-1 runs along the street's north
 * edge, its 3 m deck reaching their walls at their door's height, src/world/blockout/trails-data.js), so a cut in
 * front of their doors would go under the street: they can be lowered only when the street itself is cut (the world
 * lane's decks). Their entries are ready here, commented out, with the depth each wants.
 *   { id: 'hut-1', x: 204, z: -266, s: 1, yaw: 0, lower: 0.85, y: 71.95 - 0.85 + 0.05 }
 *   { id: 'hut-2', x: 216, z: -266, s: 0.93, yaw: -0.0021, lower: 1.0, y: 69.96 - 1.0 + 0.05 }
 */
export const SUNK = Object.freeze([
  Object.freeze({ id: 'hut-3', x: 228, z: -266, s: 1.03, yaw: 0.0336, lower: 1.0, y: 67.54 - 1.0 + 0.05 }),
]);

/** The cut's outline radius about hut `k` at plan angle `a` (engine: a measured like yaw, toward (sin a, cos a)). */
export function cutRadius(k, a) {
  const c = Math.max(0, Math.cos(a - k.yaw));
  return (CUT.wallR + CUT.apron) * k.s + CUT.door * c ** 6;
}

/** The ground at engine (x, z) given the island's ground `h` there: lowered to a cut's floor inside its outline. */
export function mistfoldHeightXZ(x, z, h) {
  for (let i = 0; i < SUNK.length; i++) {
    const k = SUNK[i], dx = x - k.x, dz = z - k.z;
    if (dx > 5 || dx < -5 || dz > 5 || dz < -5) continue;
    const d = Math.hypot(dx, dz);
    if (d <= cutRadius(k, Math.atan2(dx, dz)) && h > k.y) return k.y;
  }
  return h;
}

/** The same in the recipe's (e, n). */
export function mistfoldHeight(e, n, h) {
  return mistfoldHeightXZ(e * S, -n * S, h);
}
