/**
 * THE M4 BLOCKOUT'S TRAILS (Milestone 4 wave 1; M4-BRIEFS rule 29: "every pillar is checked for a way up on foot").
 * Pure data and one lookup: no THREE, no DOM, so Node reads it.
 *
 * Round 1's row 0 found 9 walks with no way on foot over the bare ground (winch-1, both basket ends from the Harp, B8,
 * T4's top, the way in from the Cloudline's edge, B9, B10, T5). A trail is a bench cut across the slope: a 3 m wide deck,
 * flat from side to side, that climbs at most TRAIL_GRADE along its line. Each trail was found by
 * src/world/blockout/trails.mjs (a search over the island recipe's ground that only takes steps of that grade or less)
 * and written to ./trails-data.js. Row 0 walks each one on the game's own walk grid with the decks in place.
 *
 * The decks are grey blockout only: the island recipe's ground is not cut yet. Cutting them into the ground (the recipe's
 * Cloudline and Flank rows) is wave 2's work.
 */
import { TRAILS } from './trails-data.js';

export { TRAILS };
/** Half a deck's width (m). */
export const TRAIL_HALF_M = 1.5;
/** The steepest climb along a deck (rise over run; 0.5 is 26.6 deg; the walk grid's limit is 0.75). */
export const TRAIL_GRADE = 0.5;
/** The steepest flight of steps a trail may take where it has no room to zigzag (34 deg; the walk grid's limit is 0.75). */
export const STAIR_GRADE = 0.68;
/** A flat pad at a trail's end (a winch, a basket landing): its radius (m). */
export const PAD_R = 1.9;

/* a hash of segments, 8 m cells */
const HC = 8;
function hashOf(trails) {
  const map = new Map();
  const put = (key, v) => { let arr = map.get(key); if (!arr) map.set(key, (arr = [])); arr.push(v); };
  for (const t of trails) {
    for (let i = 1; i < t.pts.length; i++) {
      const a = t.pts[i - 1], b = t.pts[i], seg = { a, b, trail: t.id };
      const x0 = Math.floor((Math.min(a[0], b[0]) - TRAIL_HALF_M) / HC), x1 = Math.floor((Math.max(a[0], b[0]) + TRAIL_HALF_M) / HC);
      const z0 = Math.floor((Math.min(a[2], b[2]) - TRAIL_HALF_M) / HC), z1 = Math.floor((Math.max(a[2], b[2]) + TRAIL_HALF_M) / HC);
      for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) put(`${k},${j}`, seg);
    }
    for (const p of t.pads ?? []) {
      for (let j = Math.floor((p.z - PAD_R) / HC); j <= Math.floor((p.z + PAD_R) / HC); j++) for (let k = Math.floor((p.x - PAD_R) / HC); k <= Math.floor((p.x + PAD_R) / HC); k++) put(`${k},${j}`, { pad: p, trail: t.id });
    }
  }
  return map;
}

/**
 * The deck lookup for a set of trails: (x, z) -> the deck's height there, or null off every deck. Where two decks
 * overlap (a switchback's two legs, two trails crossing), the one nearest its own centre line wins.
 */
export function makeDeck(trails) {
  const map = hashOf(trails);
  return (x, z) => {
    const arr = map.get(`${Math.floor(x / HC)},${Math.floor(z / HC)}`);
    if (!arr) return null;
    let best = null, bd = Infinity;
    for (const s of arr) {
      if (s.pad) {
        const d = Math.hypot(x - s.pad.x, z - s.pad.z);
        if (d <= PAD_R && d < bd) { bd = d; best = s.pad.y; }
        continue;
      }
      const [ax, ay, az] = s.a, [bx, by, bz] = s.b, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
      let t = L2 > 0 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d <= TRAIL_HALF_M && d < bd) { bd = d; best = ay + (by - ay) * t; }
    }
    return best;
  };
}

let _deck = null;
/**
 * The deck's height at (x, z) on the blockout's trails, or null off every deck.
 * @param {number} x
 * @param {number} z
 * @returns {number | null}
 */
export function trailDeckAt(x, z) { return (_deck ??= makeDeck(TRAILS))(x, z); }

/** The ground with the decks in place: a deck where there is one, else `ground` (`deck` defaults to the blockout's trails). */
export const withTrails = (ground, deck = trailDeckAt) => (x, z) => deck(x, z) ?? ground(x, z);
