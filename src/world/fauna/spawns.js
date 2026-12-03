/**
 * WHERE ANIMALS LIVE (area H, M3.9; FA1, FA3, FA4). `spawnsFor(regionId)` is the region's homes, the same every time: a
 * jittered grid at the species' density, kept to the region's own ground, dry, under 35 deg, out of every dwelling ring
 * and out of every accepted lens at that frame's hour (rule 19). The walk grid is asked again when an animal is stood
 * (./mover.js). Pure: the island recipe and the regions map, no THREE.
 */
import { heightAt, ensureMacro } from '../island/recipe.js';
import { RegionMap } from '../../core/regions.js';
import { REST_SITE, siteById } from '../island/sites.js';
import { STREET, streetPoint } from '../settlements/saltrow-layout.js';
import { CENTRE, OUTER_R } from '../settlements/ninewalls-layout.js';
import { SPECIES } from './species.js';
import { LENSES } from './lenses.js';
import { CRABS } from './jameo.js';

const mid = streetPoint(STREET.length / 2, 0), yards = siteById('kiln-yards'), tube = siteById('hornito-field');
/** Dwelling rings (FA3) and the fight's apron: no animal's home, path or rest is inside one. Engine x, z, metres. */
export const RINGS = Object.freeze([
  { id: 'saltrow', x: mid.x, z: mid.z, r: STREET.length / 2 + 22 }, { id: 'cistern', x: REST_SITE.x, z: REST_SITE.z, r: REST_SITE.r },
  { id: 'ninewalls', x: CENTRE.x, z: CENTRE.z, r: OUTER_R + 3 }, { id: 'kiln-yards', x: yards.x, z: yards.z, r: 42 },
].map(Object.freeze));
void tube;
export const inRing = (x, z, pad = 0) => RINGS.some((r) => (x - r.x) ** 2 + (z - r.z) ** 2 < (r.r + pad) ** 2);

/** Lenses a species could be seen by at its hours (FA4): not the studio ones. */
const HOUR = 0.01;
export const lensesFor = (sp) => LENSES.filter((l) => !l.studio && (!sp.hours || (l.hour >= sp.hours[0] - HOUR && l.hour <= sp.hours[1] + HOUR)));
/** Is a sphere (x, y, z, r) inside a lens's view within `far` metres? (16:9, 3 deg of margin) */
export function inLens(l, x, y, z, r, far) {
  const dx = x - l.p[0], dy = y - l.p[1], dz = z - l.p[2], d = Math.hypot(dx, dy, dz);
  if (d > far + r) return false;
  if (d < r) return true;
  const fh = Math.hypot(l.f[0], l.f[2]) || 1, fx = l.f[0] / fh, fz = l.f[2] / fh;
  const fwd = dx * l.f[0] + dy * l.f[1] + dz * l.f[2], side = dx * -fz + dz * fx, up = dy * fh - (dx * fx + dz * fz) * l.f[1];
  const tv = Math.tan(((l.fov / 2 + 3) * Math.PI) / 180), th = Math.tan(Math.atan(Math.tan((l.fov * Math.PI) / 360) * (16 / 9)) + (3 * Math.PI) / 180);
  if (fwd < -r) return false;
  return Math.abs(side) < Math.max(0, fwd) * th + r * Math.sqrt(1 + th * th) && Math.abs(up) < Math.max(0, fwd) * tv + r * Math.sqrt(1 + tv * tv);
}
/** The sphere that holds everything a home's animal ever does (its swept volume). */
export function sweptOf(sp, x, z, y) {
  if (sp.moves === 'ambient') return { x, y, z, r: 0.5 };
  if (sp.moves === 'walk') return { x, y, z, r: sp.homeM + sp.fleeM[1] };
  const r = sp.circle[1] + 8; return { x, y: y + sp.height[1] / 2, z, r };
}

const rand = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const seedOf = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;

let _map = null;
const cache = new Map();
/** A region's homes: [{ id, species, region, x, z, hour? }]. `map`: the game's RegionMap (else one is built). */
export function spawnsFor(regionId, { map = null } = {}) {
  if (cache.has(regionId)) return cache.get(regionId);
  const list = SPECIES.filter((s) => !s.slateOnly && s.regions.includes(regionId));
  const out = [];
  if (list.length) {
    ensureMacro?.();
    const M = map || _map || (_map = new RegionMap().build());
    for (const sp of list) {
      if (sp.moves === 'ambient') { for (const [i, c] of CRABS.entries()) out.push(Object.freeze({ id: `${sp.id}-${i}`, species: sp.id, region: regionId, x: c.x, z: c.z, heading: c.heading })); continue; }
      const step = Math.sqrt(1e4 / sp.density), R = rand(seedOf(`${regionId}/${sp.id}`)), H = M.half, lens = lensesFor(sp);
      let n = 0;
      for (let z = -H; z < H; z += step) for (let x = -H; x < H; x += step) {
        const a = R(), b = R(), px = x + (0.15 + 0.7 * a) * step, pz = z + (0.15 + 0.7 * b) * step;
        if (M.regionAt(px, pz) !== regionId) continue;
        const y = heightAt(px, pz);
        if (y < (sp.moves === 'fly' ? -6 : 1.2)) continue;   // (sea birds live over the shallows too)
        const gx = (heightAt(px + 1, pz) - heightAt(px - 1, pz)) / 2, gz = (heightAt(px, pz + 1) - heightAt(px, pz - 1)) / 2;
        if (sp.moves === 'walk' && Math.hypot(gx, gz) > 0.7) continue;
        if (inRing(px, pz, sp.moves === 'fly' ? 4 : sp.homeM)) continue;
        const s = sweptOf(sp, px, pz, y);
        if (lens.some((l) => inLens(l, s.x, s.y, s.z, s.r, sp.drawM))) continue;
        out.push(Object.freeze({ id: `${regionId}-${sp.id}-${n++}`, species: sp.id, region: regionId, x: +px.toFixed(2), z: +pz.toFixed(2), ...(sp.hours ? { hour: sp.hours[0] } : {}) }));
      }
    }
  }
  const f = Object.freeze(out);
  cache.set(regionId, f);
  return f;
}
