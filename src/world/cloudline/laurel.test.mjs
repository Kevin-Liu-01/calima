/**
 * The finished laurel and its patch (M4-BRIEFS §4 CL2, CL10; ./laurel.js, ./patch.js), in Node.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laurelGeometry, mossAt, LAUREL_BUDGET } from './laurel.js';
import { LAUREL } from './forest.js';

const geo = laurelGeometry({ seed: 11 });

test('CL2: the laurel is at most 12,000 triangles, its shadow version at most 1,600, every number real', () => {
  assert.ok(geo.tris <= LAUREL_BUDGET.triangles, `${geo.tris} triangles`);
  assert.ok(geo.low.tris <= LAUREL_BUDGET.lowTriangles, `low ${geo.low.tris} triangles`);
  for (const a of [geo.position, geo.normal, geo.color, geo.low.position]) assert.ok(a.every(Number.isFinite));
  assert.equal(geo.bark.length, geo.position.length / 3);
});

test('the laurel fills the forest data\'s tree: about 10 m tall, its crown about the data\'s radius (the cover counted is the cover drawn)', () => {
  assert.ok(Math.abs(geo.height - LAUREL.height) <= 1, `height ${geo.height.toFixed(2)}`);
  // the crown's reach in plan: 90 % of its vertices within the data's crown radius + 10 %
  const r = [];
  for (let i = 0; i < geo.bark.length; i++) if (geo.bark[i] < 0.5 && geo.position[i * 3 + 1] > 3) r.push(Math.hypot(geo.position[i * 3], geo.position[i * 3 + 2]));
  r.sort((a, b) => a - b);
  const r90 = r[Math.floor(r.length * 0.9)], rMax = r[r.length - 1];
  console.log(`# crown radius: 90 % within ${r90.toFixed(2)} m, widest ${rMax.toFixed(2)} m (data ${LAUREL.crownR} m)`);
  assert.ok(r90 <= LAUREL.crownR * 1.1 && r90 >= LAUREL.crownR * 0.75, `90 % of the crown within ${r90.toFixed(2)} m`);
});

test('CL2 (held for bark): north-facing bark carries at least 3 x the moss of south-facing bark, at every turn of the tree', () => {
  const P = geo.position, N = geo.normal;
  const out = [];
  for (const yaw of [0, 0.7, 1.9, 3.1, 4.4, 5.5]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const rot = (x, z) => [x * c + z * s, -x * s + z * c];   // three's Y rotation
    const acc = { north: [0, 0], south: [0, 0] };
    for (let t = 0; t < P.length / 9; t++) {
      if (geo.bark[t * 3] < 0.5) continue;
      const ax = P[t * 9], ay = P[t * 9 + 1], az = P[t * 9 + 2];
      const e1 = [P[t * 9 + 3] - ax, P[t * 9 + 4] - ay, P[t * 9 + 5] - az], e2 = [P[t * 9 + 6] - ax, P[t * 9 + 7] - ay, P[t * 9 + 8] - az];
      const area = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2;
      const nx0 = (N[t * 9] + N[t * 9 + 3] + N[t * 9 + 6]) / 3, ny = (N[t * 9 + 1] + N[t * 9 + 4] + N[t * 9 + 7]) / 3, nz0 = (N[t * 9 + 2] + N[t * 9 + 5] + N[t * 9 + 8]) / 3;
      const [nx, nz] = rot(nx0, nz0);
      const h = Math.hypot(nx, nz);
      if (h < 0.3) continue;
      // aspect: the way the face looks, in plan; north is engine -z
      const toNorth = Math.acos(Math.max(-1, Math.min(1, -nz / h)));
      const side = toNorth <= Math.PI / 3 ? 'north' : toNorth >= (2 * Math.PI) / 3 ? 'south' : null;
      if (!side) continue;
      const cx = (ax + P[t * 9 + 3] + P[t * 9 + 6]) / 3, cy = (ay + P[t * 9 + 4] + P[t * 9 + 7]) / 3, cz = (az + P[t * 9 + 5] + P[t * 9 + 8]) / 3;
      const [wx, wz] = rot(cx, cz);
      const l = Math.hypot(nx, ny, nz);
      acc[side][0] += area * mossAt(nx / l, ny / l, nz / l, 246 + wx, 80 + cy, -228 + wz, cy);
      acc[side][1] += area;
    }
    const north = acc.north[0] / acc.north[1], south = acc.south[0] / acc.south[1];
    out.push(`${yaw}: north ${(north * 100).toFixed(1)} % south ${(south * 100).toFixed(1)} % (x${(north / Math.max(south, 1e-6)).toFixed(1)})`);
    assert.ok(north >= 3 * south, `turn ${yaw}: north ${north.toFixed(3)} against south ${south.toFixed(3)}`);
    assert.ok(north >= 0.25, `turn ${yaw}: north-facing bark only ${(north * 100).toFixed(1)} % mossed`);
  }
  console.log(`# moss cover on bark by turn: ${out.join('; ')}`);
});
