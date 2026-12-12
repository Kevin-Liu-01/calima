/**
 * WHEN AND WHERE IT SQUALLS (Milestone 4, area H; M4-BRIEFS §11 WN2). Owner: sky-look. Pure: no THREE, no DOM, so the
 * Node rows (tools/world/weather-rows.mjs) read the same law the game runs.
 *
 * The bible (§3.2): a squall is "rare, windward side only". The brief's bars: only where the slope faces the trade
 * (its aspect within 60 deg of 045) on the windward side, on at most 1 game day in 8; never at Saltrow (it is on the lee
 * side) and never in an accepted lens at its staged hour (frames and gates set their own weather; this law only runs when
 * the game asks it to, `environment.autoWeather`). The fog bank is not here: it is a place and an hour (environment.js
 * BANK), every dawn and dusk in the Cloudline.
 *
 *   squallOnDay(day, seed)          null, or { day, start, end } (game hours) for that game day
 *   squallDays(from, to, seed)      the days in [from, to) that have one
 *   windwardShare(x, z)             0 (lee) .. 1 (windward), the environment's own axis (SEA_CLOUD.near .. far along 045)
 *   faceAspectDeg(x, z, heightAt)   the way the ground faces at (x, z), degrees from north (the downhill bearing); null
 *                                   on level ground
 *   squallHere(x, z, heightAt)      may a squall fall here? (windward, and the slope faces the trade)
 *   scheduledWeather({ day, hour, x, z, heightAt, seed })   'squall' while one is due here, else null
 */
export const SQUALL = Object.freeze({
  /** one chance in every block of this many game days, on one day of the block */
  every: 8,
  /** the chance the block's day has one at all (so the rate is at most 1 in 8: 0.75 in 8 on average) */
  chance: 0.75,
  /** it starts between these hours and lasts this long (game hours): an afternoon squall over the windward slopes */
  start: Object.freeze([11.0, 16.0]),
  last: Object.freeze([0.6, 1.2]),
  /** where: the trade's bearing, and how far off it the slope may face; the windward share it needs */
  aspect: 45, aspectTol: 60, windward: 0.5,
  /** the slope must fall at least this much (1 in 12) to have an aspect at all, read over this many metres */
  minFall: 1 / 12, spanM: 20,
  /** fades in and out over this many seconds of play */
  fadeS: 25,
});

/** The environment's windward axis (environment.js WIND_FROM, SEA_CLOUD near -60 .. far 140 m). */
const WIND_FROM = Object.freeze({ x: Math.SQRT1_2, z: -Math.SQRT1_2 });
const NEAR = -60, FAR = 140;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A day's own number, 0-1, the same on every machine (no Math.random). */
function hash(n, seed) {
  let h = (Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** The squall on game day `day` (day 1 is the first), or null. */
export function squallOnDay(day, seed = 0) {
  if (!(day >= 1)) return null;
  const block = Math.floor((day - 1) / SQUALL.every);
  if (hash(block * 3 + 1, seed) >= SQUALL.chance) return null;
  const which = Math.floor(hash(block * 3 + 2, seed) * SQUALL.every);
  if ((day - 1) % SQUALL.every !== which) return null;
  const u = hash(day * 7 + 5, seed), v = hash(day * 7 + 6, seed);
  const start = SQUALL.start[0] + (SQUALL.start[1] - SQUALL.start[0]) * u;
  const end = start + SQUALL.last[0] + (SQUALL.last[1] - SQUALL.last[0]) * v;
  return { day, start: Math.round(start * 100) / 100, end: Math.round(end * 100) / 100 };
}

export function squallDays(from, to, seed = 0) {
  const out = [];
  for (let d = from; d < to; d++) { const s = squallOnDay(d, seed); if (s) out.push(s); }
  return out;
}

export function windwardShare(x, z) { return smooth(NEAR, FAR, x * WIND_FROM.x + z * WIND_FROM.z); }

/** The downhill bearing at (x, z), degrees from north (engine z is minus north); null where the ground is near level. */
export function faceAspectDeg(x, z, heightAt) {
  if (!heightAt) return null;
  const s = SQUALL.spanM;
  const gx = (heightAt(x + s, z) - heightAt(x - s, z)) / (2 * s);
  const gz = (heightAt(x, z + s) - heightAt(x, z - s)) / (2 * s);
  if (Math.hypot(gx, gz) < SQUALL.minFall) return null;
  // downhill is -grad; as a bearing: east = +x, north = -z
  const e = -gx, n = gz;
  return ((Math.atan2(e, n) * 180) / Math.PI + 360) % 360;
}

/** May a squall fall at (x, z)? The windward side, on ground that faces the trade (or level ground well windward). */
export function squallHere(x, z, heightAt) {
  const ww = windwardShare(x, z);
  if (ww < SQUALL.windward) return false;
  const a = faceAspectDeg(x, z, heightAt);
  if (a == null) return ww >= 0.95;
  const off = Math.abs(((a - SQUALL.aspect + 540) % 360) - 180);
  return off <= SQUALL.aspectTol;
}

/** The weather the schedule asks for here and now: 'squall' or null (leave the sky as it is). */
export function scheduledWeather({ day, hour, x, z, heightAt = null, seed = 0 }) {
  const s = squallOnDay(day, seed);
  if (!s || hour < s.start || hour >= s.end) return null;
  return squallHere(x, z, heightAt) ? 'squall' : null;
}
