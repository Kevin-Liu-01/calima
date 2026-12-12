// Saltrow's main street ground (./saltrow-street.js): the draped grid is whole, lines the house fronts and frays only
// where the street is open. Node, no three.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saltrowStreetGrid, frontAt, drawnHeightFn, STREET_GROUND } from './saltrow-street.js';
import { saltrowStreetDressing, DRESSING } from './saltrow-street-dressing.js';
import { heightAt } from '../island/recipe.js';
import { GRID } from '../island/bake.js';

// the terrain as the game bakes and draws it (bake.js bakeHeights: heightAt on the grid's nodes; terrain.js splits
// each quad along one diagonal)
const memo = new Map();
const node = (ix, iz) => { const k = iz * GRID.side + ix; let h = memo.get(k); if (h === undefined) { h = heightAt(ix * GRID.step - GRID.half, iz * GRID.step - GRID.half); memo.set(k, h); } return h; };
const drawn = drawnHeightFn({ step: GRID.step, half: GRID.half, node });
const ground = (x, z) => heightAt(x, z);
const g = saltrowStreetGrid(ground, drawn);

test('the grid is whole: finite, about 6,600 triangles at most', () => {
  assert.ok(g.pos.every(Number.isFinite) && g.nrm.every(Number.isFinite) && g.st.every(Number.isFinite));
  assert.ok(g.idx.length / 3 <= 6600, `${g.idx.length / 3} triangles`);
});

test('it lies ON the drawn ground (fix round 2, F20: it covered the soles of every foot): never under it, 2 cm over it at most', () => {
  let under = 0, n = 0, sum = 0, max = -1, min = 1;
  for (let k = 0; k < g.idx.length; k += 3) {
    const [A, B, C] = [g.idx[k], g.idx[k + 1], g.idx[k + 2]].map((i) => i * 3);
    for (let a = 0; a <= 5; a++) for (let b = 0; a + b <= 5; b++) {
      const u = a / 5, v = b / 5, w = 1 - u - v;
      const x = g.pos[A] * w + g.pos[B] * u + g.pos[C] * v, z = g.pos[A + 2] * w + g.pos[B + 2] * u + g.pos[C + 2] * v;
      const y = g.pos[A + 1] * w + g.pos[B + 1] * u + g.pos[C + 1] * v;
      const over = y - drawn(x, z);
      if (over < 0.002) under++;
      sum += over; n++; max = Math.max(max, over); min = Math.min(min, over);
    }
  }
  assert.equal(under, 0, `${under} of ${n} samples within 2 mm of the ground or under it (min ${min.toFixed(4)} m)`);
  assert.ok(sum / n < 0.012, `mean float ${(sum / n * 100).toFixed(2)} cm`);
  assert.ok(max < 0.03, `max float ${(max * 100).toFixed(2)} cm`);
});

test('between the terraces the street is solid to the house fronts and runs under them', () => {
  // s 20 (l2 on the left at set 3.2, r2 on the right at set 3.6)
  const f = frontAt(20, 0);
  assert.ok(Math.abs(f.d - 3.2) < 1e-6, `centre to the nearest front ${f.d}`);
  const row = Math.round((20 - STREET_GROUND.s0) / STREET_GROUND.step);
  const cols = STREET_GROUND.cols;
  for (let c = 0; c < cols; c++) {
    const k = row * cols + c;
    assert.equal(g.op[k * 2], 1, `alpha at column ${c}`);
    assert.equal(g.op[k * 2 + 1], 0, 'not an open side');
  }
  assert.ok(g.st[(row * cols) * 4 + 2] < 0, 'the left edge is under the house');
  assert.ok(g.st[(row * cols + cols - 1) * 4 + 2] < 0, 'the right edge is under the house');
});

test('the open foot frays out: alpha 0 at the first row, 1 by the second metre', () => {
  const cols = STREET_GROUND.cols;
  for (let c = 0; c < cols; c++) assert.equal(g.op[c * 2], 0);
  const row = Math.round((-1 - STREET_GROUND.s0) / STREET_GROUND.step);
  const mid = row * cols + (cols >> 1);
  assert.equal(g.op[mid * 2], 1);
});

test('every triangle faces up (front-facing from above: the material draws front faces only)', () => {
  let down = 0;
  for (let k = 0; k < g.idx.length; k += 3) {
    const [a, b, c] = [g.idx[k], g.idx[k + 1], g.idx[k + 2]].map((i) => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const ny = u[2] * v[0] - u[0] * v[2];
    if (ny <= 0) down++;
  }
  assert.equal(down, 0, `${down} triangles face down`);
});

test('the loose things: kerb blocks along the fronts, stones, straw and salt spills, all faces out, under 12,000 triangles', () => {
  const d = saltrowStreetDressing(ground);
  assert.ok(d.counts.kerbs >= 100, `${d.counts.kerbs} kerb blocks`);
  assert.equal(d.counts.stones, DRESSING.stones);
  assert.equal(d.counts.straw, DRESSING.straw);
  assert.ok(d.counts.spills >= 15, `${d.counts.spills} spills`);
  assert.ok(d.pos.every(Number.isFinite) && d.nrm.every(Number.isFinite) && d.col.every(Number.isFinite));
  assert.ok(d.idx.length / 3 < 12000, `${d.idx.length / 3} triangles`);
  // every stored normal agrees with its triangle's winding (front faces only are drawn)
  let bad = 0;
  for (let k = 0; k < d.idx.length; k += 3) {
    const [a, b, c] = [d.idx[k], d.idx[k + 1], d.idx[k + 2]].map((i) => [d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const i = d.idx[k] * 3;
    if (n[0] * d.nrm[i] + n[1] * d.nrm[i + 1] + n[2] * d.nrm[i + 2] < 0) bad++;
  }
  assert.equal(bad, 0, `${bad} triangles wound against their normal`);
  // nothing taller than a fist: every vertex within 0.2 m of the ground
  let tall = 0;
  for (let i = 0; i < d.pos.length; i += 3) if (d.pos[i + 1] - ground(d.pos[i], d.pos[i + 2]) > 0.2) tall++;
  assert.equal(tall, 0, `${tall} vertices over 0.2 m`);
});
