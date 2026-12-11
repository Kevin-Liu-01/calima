/**
 * Guild Matron Ansel's vest band against the vest it is sewn to, posed (people; M4 wave 22 fix round, a probe: it grades nothing).
 *
 *   node tools/build/recipes/people/saltrow/band-air.mjs [--glb <file>] [--json] [--dump <file>]
 *
 * The blind judge at 8054fc86 (F20-face): the orchil piping round her shoulders "floats in the air like a wire" past the
 * sleeve. This reads every band vertex above the belt against the vest's own triangles (vest-probe.mjs's islands and pose):
 * its distance to the nearest point of the vest. A band lies on the vest (the kit lifts it 0.4-2.4 mm, its turned edge a
 * millimetre past the rim), so a band vertex more than AIR (6 mm) off every vest triangle stands in the air. Per clip and
 * time: how many, the farthest, and where (her side, height, front or back). Node only: no browser.
 */
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { rig, pose, CLIPS } from './vest-probe.mjs';

const AIR = 0.006;
/** the split, by each vertex's height in the bind pose: above it the shoulders and armholes (the piping), below it the foot
 * of the V where the fronts meet over the belt (the 5 cm band's end) */
const LOW = 1.16;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };

/** the vest's triangles (every corner on the vest's island) */
function vestTris(R) {
  const idx = R.idx, out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (R.kind[a] === 'vest' && R.kind[b] === 'vest' && R.kind[c] === 'vest') out.push(a, b, c);
  }
  return out;
}

/** each band vertex: its distance to the nearest vest triangle (m) */
export function air(R, P, tris) {
  const T = new THREE.Triangle(), q = new THREE.Vector3(), c = new THREE.Vector3();
  const v = (i, o) => o.set(P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2]);
  const rows = [];
  for (let i = 0; i < R.kind.length; i++) {
    if (R.kind[i] !== 'band') continue;
    v(i, q);
    let best = 1e9;
    for (let t = 0; t < tris.length; t += 3) {
      v(tris[t], T.a); v(tris[t + 1], T.b); v(tris[t + 2], T.c);
      // cheap reject
      const dx = T.a.x - q.x, dy = T.a.y - q.y, dz = T.a.z - q.z;
      if (dx * dx + dy * dy + dz * dz > 0.01) continue;
      T.closestPointToPoint(q, c);
      const d = c.distanceToSquared(q);
      if (d < best) best = d;
    }
    rows.push({ i, d: Math.sqrt(best), p: [q.x, q.y, q.z] });
  }
  return rows;
}

export function summary(rows, bindY = null) {
  const off = rows.filter((r) => r.d > AIR);
  const up = bindY ? off.filter((r) => bindY(r.i) >= LOW).length : null;
  const where = (r) => `${r.p[0] > 0 ? 'L' : 'R'} x ${r.p[0].toFixed(3)} y ${r.p[1].toFixed(3)} z ${r.p[2].toFixed(3)}`;
  const worst = rows.reduce((a, r) => (r.d > a.d ? r : a), { d: 0, p: [0, 0, 0] });
  return { n: rows.length, air: off.length, airUp: up, airLow: up === null ? null : off.length - up, airPct: +(100 * off.length / Math.max(1, rows.length)).toFixed(1), worstMm: +(worst.d * 1000).toFixed(1), worstAt: where(worst) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const glb = arg('--glb', undefined);
  const R = await rig(glb);
  const tris = vestTris(R);
  const out = [];
  const bindY = (i) => R.bind.pos[i * 3 + 1];
  const B = air(R, R.bind, tris);
  out.push({ clip: 'bind', f: 0, ...summary(B, bindY) });
  for (const [clip, fr] of CLIPS) for (const f of fr) out.push({ clip, f, ...summary(air(R, pose(R, clip, f), tris), bindY) });
  if (arg('--dump')) writeFileSync(arg('--dump'), JSON.stringify(B.filter((r) => r.d > AIR)));
  if (process.argv.includes('--json')) console.log(JSON.stringify(out));
  else for (const r of out) console.log(`${r.clip.padEnd(20)} ${r.f.toFixed(2)}  band ${r.air} of ${r.n} (${r.airPct} %) more than ${AIR * 1000} mm off the vest: ${r.airUp} at the shoulders and armholes (bind y >= ${LOW} m), ${r.airLow} at the foot of the V; farthest ${r.worstMm} mm at ${r.worstAt}`);
}
