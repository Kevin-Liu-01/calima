/**
 * THE JAMEO POOL'S PLACE (area H; BIBLE §3.5: the blind crabs' pool). The Jameo's pit is not carved in the ground yet
 * (holds/blockout.js: "the pit and its pool are the site's art"), and the hillside there falls about 1 in 2.5, so the pool
 * is a stand-in: a small rock basin 1.1 m across, set 2 m up the slope from the site's centre, its rim level with the ground
 * above it. Pure; the mesh is ./pool.js.
 */
import { siteById } from '../island/sites.js';

const J = siteById('jameo');
export const POOL = Object.freeze({ x: J.x - 2, z: J.z - 1.2, r: 1.1, water: 0.62, lip: 0.1 });
/** The pool's water level: its rim sits at the ground's height on its uphill side. */
export function poolLevel(height) {
  let hi = -1e9;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; hi = Math.max(hi, height(POOL.x + Math.cos(a) * POOL.r * 0.85, POOL.z + Math.sin(a) * POOL.r * 0.85)); }
  return hi + 0.02;
}
/** Where each crab sits: round the water's edge, facing in. */
export const CRABS = Object.freeze(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + ((i * 7919) % 10) * 0.04, r = 0.56 + ((i * 37) % 11) * 0.027; return Object.freeze({ x: POOL.x + Math.cos(a) * r, z: POOL.z + Math.sin(a) * r, r, heading: Math.atan2(-Math.cos(a), -Math.sin(a)) + (((i * 13) % 7) - 3) * 0.35 }); }));
const fr = (v) => v - Math.floor(v), hash = (i, j) => fr(Math.sin(i * 127.1 + j * 311.7) * 43758.5453), ease = (t) => t * t * (3 - 2 * t);
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = ease(x - i), v = ease(z - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v - 0.5; };
/** The rock's lumps: the mesh and the crabs' feet read the same ones (dx, dz from the pool's centre). */
export const lump = (dx, dz) => { const r = Math.hypot(dx, dz), k = Math.min(1, r / 0.6); return k * (0.07 * noise(dx * 3.1 + 9, dz * 3.1 - 4) + 0.03 * noise(dx * 8.3 - 2, dz * 8.3 + 5)); };
/** The rock's top over the pool's level at a point round it (inside its lip). */
export const rockTop = (dx, dz) => basin(Math.hypot(dx, dz)) + lump(dx, dz);
/** How a crab stands there: its height over the pool's level (never under water by more than its feet), its pitch and roll. */
export function crabStand(x, z, heading) {
  const dx = x - POOL.x, dz = z - POOL.z, h = 0.07, s = Math.sin(heading), c = Math.cos(heading), T = (a, b) => Math.max(-0.03, rockTop(dx + a, dz + b));
  const f = T(s * h, c * h), b = T(-s * h, -c * h), l = T(c * h, -s * h), q = T(-c * h, s * h);
  return { y: (f + b + l + q) / 4, pitch: -Math.atan2(f - b, 2 * h), roll: Math.atan2(l - q, 2 * h) };
}
/** The basin's floor over the pool level at r metres from its centre: a shallow bowl with a lip. */
export const basin = (r) => (r < 0.35 ? -0.1 : r < 0.85 ? -0.1 + 0.16 * ((r - 0.35) / 0.5) : 0.06);
