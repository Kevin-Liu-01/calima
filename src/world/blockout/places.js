/**
 * THE M4 BLOCKOUT'S PLACES (Milestone 4 wave 1; M4-BRIEFS §4, §5, §7). Pure data: no THREE, no DOM, so Node reads it.
 *
 * Everything grey that is not a seam record: Mistfold's huts, street, nets, goat fold, cistern and counter; the two
 * landing fields; the two falls; the paths trees keep clear of; the Boilers' cave mouths; the snapped benchmarks.
 * Heights are the island recipe's ground (`heightAt`). Each place's row 0 (src/world/blockout/row0.mjs) measures it on that
 * ground; where the plan's place does not fit, the default chosen here is written beside it with the old value (rule 30).
 *
 * Engine frame: x east, z = minus north.
 */
import { heightAt, CURRENT_DEPTH } from '../island/recipe.js';
import { HARP_FRAME } from '../sites/fogharp-layout.js';

const R = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const slopeDeg = (x, z, e = 1.5) => {
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
  return (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
};

/* ------------------------------------------------------------- Mistfold ---- */
/**
 * Row 0: the only flat ground is a strip about 10 m wide along z -261 from x 200 to 243 (66-72 m); north and south of it
 * the slope is 40-68 deg. West of the street, the barranco's side (x 181-196, z -272 to -238) is 19-27 deg.
 * Round 1 put 12 huts of 3 m radius in two rows 7 m apart on the strip's edges: 1 m between walls, read as silos (the
 * check at a8b3f622). Now: huts of 2.6 m radius, at least 9 m apart centre to centre (3.8 m or more between walls).
 * Six stand along the street, staggered on its two edges, so the street between them is 4.3 m or wider; six stand up the
 * west lane (x 189) on the barranco's side. Each hut's floor is the middle of the ground under its ring; the low half
 * stands on a stone platform and the high half is cut into the slope (the most a ring's ground rises is 3.5 m, so a back
 * wall is buried 1.8 m at most). Old text: the plan's area B, x 200-245 at z -253 / -269.
 */
export const STREET = Object.freeze({ z: -261, x0: 200, x1: 242, half: 2 });
export const HUT_R = 2.6;
export const HUT_WALL_M = 2.4;
export const HUT_ROOF_M = 2.2;
const HUT_AT = [
  // the street: north edge, south edge
  [204, -266], [216, -266], [228, -266], [210, -256.5], [222, -256.5], [234, -256.5],
  // the west lane, south to north up the barranco's side
  [184, -270], [184, -261], [183.5, -252], [194, -249], [184, -243], [194, -240],
];
function ringFloor(x, z, r) {
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, h = heightAt(x + r * Math.cos(a), z + r * Math.sin(a)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return { lo, hi, floor: (lo + hi) / 2 };
}
export const HUTS = Object.freeze(HUT_AT.map(([x, z], i) => {
  const g = ringFloor(x, z, HUT_R);
  return Object.freeze({ id: `hut-${i + 1}`, x, z, r: HUT_R, floor: R(g.floor), groundLo: R(g.lo), groundHi: R(g.hi) });
}));
/** The cistern and the Brazier on Mistfold's pad, the counter on the street (the plan's places; flat: kept). */
export const CISTERN = Object.freeze({ x: 240, z: -261, r: 1.6, y: R(heightAt(240, -261)) });
export const BRAZIER = Object.freeze({ x: 236.5, z: -261.5, y: R(heightAt(236.5, -261.5)) });
export const COUNTER = Object.freeze({ x: 228, z: -261, y: R(heightAt(228, -261)) });
/**
 * Four net frames on the seaward (north) edge, facing the wind. Row 0: the plan's z -275 to -280 is 50-58 deg and
 * 20-30 m under the street; default: the frames stand just past the street's north edge (z -269.5), in the gaps between
 * the north huts.
 */
export const NETS = Object.freeze([198, 210, 222, 234].map((x, i) => Object.freeze({ id: `net-${i + 1}`, x, z: -269.5, w: 4, h: 3, y: R(heightAt(x, -269.5)) })));
/**
 * The goat fold. Row 0: the plan's (250, -250) is on 52 deg (56-72 m within 6 m); default: the street's west end, past
 * the last huts, where the ground is 18-21 deg. Old text: the plan's area B (250, -250).
 */
export const GOAT_FOLD = Object.freeze({ x: 196.5, z: -262, r: 3.5, y: R(heightAt(196.5, -262)) });

/* ------------------------------------------------------- landing fields ---- */
/**
 * Row 0: no 15 m disc of open ground under 28 deg exists anywhere in the Cloudline's band (49,800 m2 of ground 60-215 m;
 * 1,700 m2 of it is under 20 deg, in strips). The plan's (205, -261) on Mistfold's street reaches 60-81 m within 15 m;
 * T4's top is flat only to about 8 m. Default: field-1 on the gentlest 12 m disc found (-44, -250), 155-160 m, steepest
 * 31 deg; field-2 on T4's flat top, 8 m. No tree stands on either. Old text: the plan's area A, (205, -261) and T4, 15 m.
 */
export const LANDING_FIELDS = Object.freeze([
  Object.freeze({ id: 'field-1', x: -44, z: -250, r: 12, y: R(heightAt(-44, -250)) }),
  Object.freeze({ id: 'field-2', x: 64, z: -320, r: 8, y: R(heightAt(64, -320)) }),
]);

/* ---------------------------------------------------------------- falls ---- */
/**
 * CL5: two small falls (3-8 m). fall-1 on the barranco's last drop (the plan's place); fall-2 in the side gully that joins
 * the barranco from the west-north-west above the Harp's west footing (row 0: the steepest step on a flow line with 200+
 * cells of 16 m2 above it, 11.8 m of drop in 8 m).
 */
export const FALLS = Object.freeze([
  Object.freeze({ id: 'fall-1', x: 180, z: -307, h: 7, w: 2.5, top: R(heightAt(180, -307) + 3.5) }),
  Object.freeze({ id: 'fall-2', x: 148, z: -226, h: 5, w: 1.8, top: R(heightAt(148, -226) + 2.5) }),
]);

/* ---------------------------------------------------------------- paths ---- */
/** The ways trees keep clear of (8 m either side): the way in from the Cloudline's edge to the Harp and on to Mistfold. */
export const PATHS = Object.freeze([
  Object.freeze({ id: 'way-in', pts: Object.freeze([[181.6, -145.8], [192, -180], [HARP_FRAME.east.x, HARP_FRAME.east.z], [204, -245], [200, -261]]) }),
  // the barranco's floor from the Harp down Mistfold's west lane (x 189, between the lane's huts) to the street
  Object.freeze({ id: 'barranco', pts: Object.freeze([[176, -229], [183, -234], [189, -238], [189, -256], [200, -261]]) }),
]);

/* ----------------------------------------------------------- benchmarks ---- */
/** B7: 2 m outside the Harp's east footing (the plan's default). Old text kept: BIBLE §3.4 B7 (180, 222). */
const DX = (HARP_FRAME.east.x - HARP_FRAME.west.x) / HARP_FRAME.span, DZ = (HARP_FRAME.east.z - HARP_FRAME.west.z) / HARP_FRAME.span;
const B7 = { x: R(HARP_FRAME.east.x + DX * 2, 1), z: R(HARP_FRAME.east.z + DZ * 2, 1) };
/** B8: the bible's (96, -296) is a 66 deg face; snapped to the nearest ground under 30 deg within 40 m. */
function snapStandable(x0, z0, maxDeg = 30, rMax = 40) {
  for (let r = 0; r <= rMax; r += 1) {
    let best = null;
    const n = Math.max(1, Math.round(r * 2));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = x0 + r * Math.cos(a), z = z0 + r * Math.sin(a);
      const s = slopeDeg(x, z);
      if (s < maxDeg && (!best || s < best.s)) best = { x: R(x, 1), z: R(z, 1), s };
    }
    if (best) return best;
  }
  return null;
}
const B8 = snapStandable(96, -296);
export const BENCHMARKS = Object.freeze({
  B7: Object.freeze({ ...B7, y: R(heightAt(B7.x, B7.z)), from: Object.freeze({ x: 180, z: -222 }) }),
  B8: Object.freeze({ x: B8.x, z: B8.z, y: R(heightAt(B8.x, B8.z)), from: Object.freeze({ x: 96, z: -296 }) }),
});

/* ---------------------------------------------------------- the Boilers ---- */
/**
 * Row 0: the Boilers' site (-368, 59) is 2 m of ground 80 m from the sea and B10 (-358, 52) is 3.3 m: neither is at the
 * waterline nor a headland. A rise 40-60 m west-north-west of the site (x -414 to -398, z 64-88) stands 23-35 m with a
 * west face that drops to the sea at x about -446. Default: the two cave mouths at the waterline under that face (the
 * 1.1 m line, facing west), the dry cave in the face above the swell, and B10 on the rise's top. Old text kept: BIBLE
 * §3.4 B10 (-358, -52), src/world/island/sites.js the-boilers (-368, 59).
 */
function shoreWest(z, from = -400) {
  for (let x = from; x > -500; x -= 0.5) if (heightAt(x, z) < CURRENT_DEPTH) return x;
  return null;
}
const mouth = (id, z, wet) => { const x = shoreWest(z); const xm = wet ? x + 2 : x + 9; return Object.freeze({ id, x: R(xm, 1), z, y: R(Math.max(heightAt(xm, z), 0)), facing: 270, wet, w: wet ? 6 : 4, h: wet ? 4.5 : 3 }); };
export const BOILERS = Object.freeze({
  site: Object.freeze({ x: -368, z: 59 }),
  mouths: Object.freeze([mouth('mouth-1', 62, true), mouth('mouth-2', 74, true), mouth('dry-cave', 84, false)]),
});
function highest(x0, x1, z0, z1) {
  let best = null;
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) { const h = heightAt(x, z); if (!best || h > best.y) best = { x, z, y: R(h) }; }
  return best;
}
export const B10 = Object.freeze({ ...highest(-415, -398, 64, 90), from: Object.freeze({ x: -358, z: 52 }) });

/* ------------------------------------------------------ the Pinned Cliff ---- */
/**
 * The west wall as grey cliff bands (round 1's wall was the bare ground: 44-57 deg, read as "a soft low mound" and "a
 * smooth volcano cone" at a8b3f622). Two vertical bands of rock stand on the slope's own contours, 5 m slices from
 * z -152.5 to -72.5 (none where the slope lies back: deeper than 14 m): the lower band from the 15 m contour up to 22 m, the upper band from the 31 m contour up to 41 m.
 * The twelve discs (27.5 m) stay on the sloping ledge between the bands, where pinned-layout.js puts them. Each band's
 * west face is vertical; its top runs back into the slope to its upper contour. Grey only: the strata are area D's wave 2.
 */
function contourWest(z, y) {
  let prev = heightAt(-170, z);
  for (let x = -170.25; x > -320; x -= 0.25) {
    const h = heightAt(x, z);
    if (prev >= y && h < y) return x + 0.25 * (y - h) / (prev - h);
    prev = h;
  }
  return null;
}
const BANDS = [[15, 22], [31, 41]];
export const WALL_BANDS = Object.freeze((() => {
  const out = [];
  for (let z = -150; z <= -75; z += 5) {
    for (const [lo, hi] of BANDS) {
      const xf = contourWest(z, lo), xb = contourWest(z, hi);
      // where the slope lies back (a band deeper than 14 m, the wall's north end), there is no cliff to stand up
      if (xf == null || xb == null || xb < xf || xb - xf > 14) continue;
      out.push(Object.freeze({ id: `band-${lo}-${z}`, z, w: 5.4, xFace: R(xf), xBack: R(xb + 1.5), yLo: lo - 2, yTop: hi }));
    }
  }
  return out;
})());
/** Is (x, z) inside a cliff band's footprint (no trail or walk goes up the face)? */
export function inWallBand(x, z, pad = 0) {
  for (const b of WALL_BANDS) if (Math.abs(z - b.z) <= b.w / 2 + pad && x >= b.xFace - pad && x <= b.xBack + pad) return b.id;
  return null;
}
