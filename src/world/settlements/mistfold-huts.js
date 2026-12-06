/**
 * MISTFOLD'S TWELVE HUTS, placed (Milestone 4 wave 2 "look", settlements; M4-BRIEFS §3.4, §5 MF1). Pure data: no THREE,
 * no DOM, so Node (the recipes in tools/build/recipes/settlements/mistfold/) and the page (./mistfold-look.js) read the
 * same numbers.
 *
 * The one finished hut is copied to the twelve blockout spots (src/world/blockout/places.js HUTS) with small seeded
 * changes, so no two read the same:
 *   - size: 0.92 to 1.06 times the first hut (the whole hut scales: wall, roof, door);
 *   - door: turned to the street or the west lane, then turned again to fit the slope (THE FLOOR AND THE DOOR below);
 *   - roof: one of three roofs (a, b, c; four huts each), each with its own lumps, ragged edge and stones;
 *   - things by the door: a bench, a water jar, a stack of laurel billets, each at some huts and not others.
 * hut-1 (the turntable's hut) keeps size 1, its door straight to the street and roof a.
 *
 * THE FLOOR AND THE DOOR, so the hut sits down in the slope and never stands up like a tower (Dec 6 check: huts 4 to 9
 * had their doors to the downhill street, so the floor stood 0.5-1.1 m over the ground at the door, with steps up to a
 * high door). Each hut's door is turned, up to 60 degrees off its street or lane, to where the slope lets the floor be
 * lowest over the ground at the door; the floor is then as low as it can be, but:
 *   - never under the ground at the door (the doorway is never buried);
 *   - the uphill wall buried at most 1.8 m (times the size), so at least 0.6 m of it shows;
 *   - the turf's lip never under the hill (the ground under the eave at most HUT_KIT.lipY over the floor).
 * A small cost keeps doors near their street (turning 45 degrees costs as much as 0.15 m more of steps). On the
 * downhill side the wall's own stones go on down into the slope (the town piece builds them, stone by stone, on the
 * real ground). Where the ground at the door is lower than the floor, stone steps lead up to the threshold.
 *
 * Engine frame: x east, z = minus north. A yaw turns the kit's door (+z) toward (sin yaw, cos yaw).
 */
import { heightAt } from '../island/recipe.js';
import { HUTS, STREET, NETS, GOAT_FOLD } from '../blockout/places.js';

/** The kit hut's own measures at size 1 (tools/build/recipes/settlements/mistfold/hut.mjs HUT). */
export const HUT_KIT = Object.freeze({ r: 2.6, rTop: 2.44, wall: 2.4, doorHalf: 0.46,
  // the hill under the eave (sampled at the lipR radii) may come up to lipY over the floor: the lip's lowest point is
  // 1.88 m, but it hangs that low only in places and at its inner edge, so 2.1 leaves every hut's turf 0.1 m or more
  // over the ground (the Node test checks each roof vertex of each hut against the real ground)
  lipY: 2.1, lipR: Object.freeze([2.7, 2.85, 3.0]) });
/** The floor rule's numbers (above): the uphill wall's most buried, the door's most turn, the cost of a turn. */
export const FLOOR_RULE = Object.freeze({ bury: 1.8, turnMax: (60 * Math.PI) / 180, turnCost: 0.15, turn45: Math.PI / 4 });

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

/** The floor a hut at (x, z), size s, door turned to yaw would get by the rule above, and why (`door`, `bury`, `lip`). */
export function floorFor(x, z, s, yaw) {
  const r = HUT_KIT.r * s, out = r + 0.55;
  const door = heightAt(x + Math.sin(yaw) * out, z + Math.cos(yaw) * out);
  const { hi } = ringGround(x, z, r, 48);
  let hiLip = -Infinity;
  for (const rr of HUT_KIT.lipR) hiLip = Math.max(hiLip, ringGround(x, z, rr * s, 48).hi);
  const byDoor = door - 0.05, byBury = hi - FLOOR_RULE.bury * s, byLip = hiLip - HUT_KIT.lipY * s;
  const floor = Math.max(byDoor, byBury, byLip);
  return { floor, door, why: floor === byDoor ? 'door' : floor === byBury ? 'bury' : 'lip' };
}

/**
 * THE TERRACES, so no hut stands on a stone drum (Dec 6 check w5: "hut 1 and hut 3 still read as stone towers" from the
 * sea; huts 1-3 stand on the lip of a 55-73 deg slope, and the floor cannot go down: their doors open onto the street).
 * Where the ground round a hut falls more than `drum` under its floor, the hut stands on a TERRACE: a level ledge of
 * turf just under its floor (`under`), reaching `first` m out from its wall, held up by a drystone retaining wall.
 * Where that wall would stand taller than `wall`, the slope is stepped again: a second ledge `next` m wide, `wall`
 * lower, and its own wall, and so on, up to `tiers` ledges. The last wall goes on down to the ground, however far that
 * is (on huts 2 and 3 the cliff is too steep to step all the way; their last wall is rough rock footing).
 * The ledges are built in the town piece (tools/build/recipes/settlements/mistfold/town.mjs), not cut into the island's
 * ground: the drawn ground's grid is 1.94 m, too coarse for a 1 m ledge. So `builtGround` (below) is the ground a
 * hut's stones and things stand on: the island's ground, or a ledge where one is built over it.
 */
export const TERRACE = Object.freeze({ drum: 0.45, under: 0.25, first: 1.0, next: 0.8, wall: 1.25, tiers: 3, batter: 0.1 });

/** The lowest ground on a ring of radius R about (x, z), 96 samples. */
const lowRing = (x, z, R) => { let lo = Infinity; for (let k = 0; k < 96; k++) { const a = (k / 96) * Math.PI * 2; lo = Math.min(lo, heightAt(x + Math.sin(a) * R, z + Math.cos(a) * R)); } return lo; };

/** A hut's ledges, inner first: each { L: its height (world m), R: its retaining wall's outer face (m from the hut's middle), last }. */
export function terracesOf(x, z, s, floor) {
  const r = HUT_KIT.r * s;
  if (floor - lowRing(x, z, r + 0.3) <= TERRACE.drum) return [];
  const out = [];
  let L = floor - TERRACE.under, R = r + TERRACE.first;
  for (let k = 0; k < TERRACE.tiers; k++) {
    const drop = L - lowRing(x, z, R + 0.2);
    const last = !(drop > TERRACE.wall && k < TERRACE.tiers - 1);
    out.push(Object.freeze({ L: R2(L), R: R2(R), last, drop: R2(drop) }));
    if (last) break;
    L -= TERRACE.wall; R += TERRACE.next;
  }
  return out;
}

/**
 * The ground a hut's stones stand on at engine (x, z): the island's, or the hut's ledge where it is built over it (the
 * innermost ledge whose wall the point is inside of). `t` is the hut's terraces (HUT_LOOKS[i].terraces).
 */
export function builtGround(h, x, z) {
  const g = heightAt(x, z), d = Math.hypot(x - h.x, z - h.z);
  for (const T of h.terraces || []) if (d <= T.R) return Math.max(g, T.L);
  return g;
}

export const HUT_LOOKS = Object.freeze(HUTS.map((h, i) => {
  const first = h.id === 'hut-1';
  const s = first ? 1 : R2(0.92 + 0.14 * hash(i, 1));
  // the door: its street's way plus a seeded nudge (up to 3.5 deg), then the turn that keeps the steps lowest
  const base = hutYaw(h) + (first ? 0 : (hash(i, 2) - 0.5) * 0.12);
  let yaw = base, best = Infinity;
  if (!first) {
    for (let d = -FLOOR_RULE.turnMax; d <= FLOOR_RULE.turnMax + 1e-9; d += Math.PI / 72) {
      const f = floorFor(h.x, h.z, s, base + d);
      const cost = Math.max(0, f.floor - f.door) + FLOOR_RULE.turnCost * (d / FLOOR_RULE.turn45) ** 2;
      if (cost < best - 1e-9) { best = cost; yaw = base + d; }
    }
  }
  const roof = ROOF_ORDER[i % ROOF_ORDER.length];
  const r = HUT_KIT.r * s;
  const { floor, door, why } = floorFor(h.x, h.z, s, yaw);
  const { lo, hi } = ringGround(h.x, h.z, r);
  return Object.freeze({
    id: h.id, x: h.x, z: h.z, s, yaw: Math.round(yaw * 1e4) / 1e4, roof, floor: R2(floor), why,
    door: R2(door), lo: R2(lo), hi: R2(hi), terraces: Object.freeze(terracesOf(h.x, h.z, s, R2(floor))),
    // the things by the door: hut-1 has all three (it is the one seen close)
    bench: first || hash(i, 4) < 0.6, jar: first || hash(i, 5) < 0.7, billets: first || hash(i, 6) < 0.5,
  });
}));

/**
 * The four fog-net frames, at the blockout's places. A frame's bars are level, so where the ground falls more than 1 in 4
 * along the frame (net 4, west of huts 7 and 8, on a 28 deg slope) it is turned to lie along the slope's contour, its
 * cloth facing downhill (fix round, Dec 6): built square to the slope, its uphill end stood in the ground.
 */
function netYaw(n) {
  const gx = (heightAt(n.x + 2, n.z) - heightAt(n.x - 2, n.z)) / 4, gz = (heightAt(n.x, n.z + 2) - heightAt(n.x, n.z - 2)) / 4;
  if (Math.abs(gx) <= 0.25) return 0;
  // the contour is square to the fall (gx, gz); the frame's local x lies along it, (cos yaw, -sin yaw)
  let cx = -gz, cz = gx;
  const yaw = Math.atan2(-cz, cx);
  return Math.round((Math.cos(yaw) >= 0 ? yaw : yaw + Math.PI) * 1e4) / 1e4;
}
export const NET_LOOKS = Object.freeze(NETS.map((n, i) => Object.freeze({ id: n.id, x: n.x, z: n.z, w: n.w, y: n.y, yaw: netYaw(n), seed: i + 1 })));

/** The goat fold, at the blockout's place (the street's west end); its gate faces east, to the street. */
export const FOLD_LOOK = Object.freeze({ x: GOAT_FOLD.x, z: GOAT_FOLD.z, r: GOAT_FOLD.r, gate: Math.PI / 2 });

/** Where the town piece (town.glb) is built about: hut-1's spot at the street's height. */
export const TOWN_ORIGIN = Object.freeze({ x: 204, y: 72, z: -266 });
