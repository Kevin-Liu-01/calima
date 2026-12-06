/**
 * MISTFOLD'S TWELVE HUTS, placed (Milestone 4 wave 2 "look", settlements; M4-BRIEFS §3.4, §5 MF1). Pure data: no THREE,
 * no DOM, so Node (the recipes in tools/build/recipes/settlements/mistfold/) and the page (./mistfold-look.js) read the
 * same numbers.
 *
 * The one finished hut is copied to the twelve blockout spots (src/world/blockout/places.js HUTS) with small seeded
 * changes, so no two read the same:
 *   - size: 0.92 to 1.06 times the first hut (the whole hut scales: wall, roof, door);
 *   - door: turned to the street or the west lane, then up to 11 degrees off it;
 *   - roof: one of three roofs (a, b, c; four huts each), each with its own lumps, ragged edge and stones;
 *   - things by the door: a bench, a water jar, a stack of laurel billets, each at some huts and not others.
 * hut-1 (the turntable's hut) keeps size 1, its door straight to the street and roof a.
 *
 * THE FLOOR, so the hut sits down in the slope: as low as the ground allows, but never under the ground at the door
 * (so the doorway is never buried) and never more than 1.4 m (times the size) under the highest ground round the wall
 * (so the uphill wall is cut into the slope, not buried). On the downhill side the wall's own stones go on down into the
 * slope (the town piece builds them, stone by stone, on the real ground). Where the ground at the door is lower than the
 * floor, stone steps lead up to the threshold.
 *
 * Engine frame: x east, z = minus north. A yaw turns the kit's door (+z) toward (sin yaw, cos yaw).
 */
import { heightAt } from '../island/recipe.js';
import { HUTS, STREET, NETS, GOAT_FOLD } from '../blockout/places.js';

/** The kit hut's own measures at size 1 (tools/build/recipes/settlements/mistfold/hut.mjs HUT). */
export const HUT_KIT = Object.freeze({ r: 2.6, rTop: 2.44, wall: 2.4, doorHalf: 0.46 });

/** Which way a hut's door faces: the street for the six street huts, the west lane (x 189) for the six up the barranco. */
export function hutYaw(h) {
  const onStreet = Math.abs(h.z - STREET.z) < 7 && h.x > STREET.x0 - 4 && h.x < STREET.x1 + 4;
  const dx = onStreet ? 0 : 189 - h.x, dz = onStreet ? STREET.z - h.z : 0;
  return Math.atan2(dx, dz);
}

/** Each hut's roof: four of each, no two neighbours on the street alike (hut-1 is a). */
const ROOF_ORDER = 'acbbacbcaacb';
const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const R2 = (v) => Math.round(v * 100) / 100;

/** The ground round a ring of radius r about (x, z): lowest, highest, 32 samples. */
export function ringGround(x, z, r, n = 32) {
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, g = heightAt(x + Math.sin(a) * r, z + Math.cos(a) * r);
    lo = Math.min(lo, g); hi = Math.max(hi, g);
  }
  return { lo, hi };
}

export const HUT_LOOKS = Object.freeze(HUTS.map((h, i) => {
  const first = h.id === 'hut-1';
  const s = first ? 1 : R2(0.92 + 0.14 * hash(i, 1));
  const yaw = hutYaw(h) + (first ? 0 : (hash(i, 2) - 0.5) * 0.38);
  const roof = ROOF_ORDER[i % ROOF_ORDER.length];
  const r = HUT_KIT.r * s;
  const out = r + 0.55;
  const door = heightAt(h.x + Math.sin(yaw) * out, h.z + Math.cos(yaw) * out);
  const { lo, hi } = ringGround(h.x, h.z, r);
  const floor = Math.max(door - 0.05, hi - 1.4 * s);
  return Object.freeze({
    id: h.id, x: h.x, z: h.z, s, yaw: Math.round(yaw * 1e4) / 1e4, roof, floor: R2(floor),
    door: R2(door), lo: R2(lo), hi: R2(hi),
    // the things by the door: hut-1 has all three (it is the one seen close)
    bench: first || hash(i, 4) < 0.6, jar: first || hash(i, 5) < 0.7, billets: first || hash(i, 6) < 0.5,
  });
}));

/** The four fog-net frames, at the blockout's places (just past the street's north edge, by the north huts). */
export const NET_LOOKS = Object.freeze(NETS.map((n, i) => Object.freeze({ id: n.id, x: n.x, z: n.z, w: n.w, y: n.y, yaw: 0, seed: i + 1 })));

/** The goat fold, at the blockout's place (the street's west end); its gate faces east, to the street. */
export const FOLD_LOOK = Object.freeze({ x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r, gate: Math.PI / 2 });

/** Where the town piece (town.glb) is built about: hut-1's spot at the street's height. */
export const TOWN_ORIGIN = Object.freeze({ x: 204, y: 72, z: -266 });
