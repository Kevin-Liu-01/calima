// Saltrow's main street ground (./saltrow-street.js): the draped grid is whole, lines the house fronts and frays only
// where the street is open. Node, no three.
import test from 'node:test';
import assert from 'node:assert/strict';
import { saltrowStreetGrid, frontAt, STREET_GROUND } from './saltrow-street.js';
import { heightAt } from '../island/recipe.js';

const ground = (x, z) => heightAt(x, -z);
const g = saltrowStreetGrid(ground);

test('the grid is whole: finite, lifted over the ground, about 6,600 triangles at most', () => {
  assert.ok(g.pos.every(Number.isFinite) && g.nrm.every(Number.isFinite) && g.st.every(Number.isFinite));
  for (let i = 0; i < g.pos.length; i += 3) {
    const y = ground(g.pos[i], g.pos[i + 2]);
    assert.ok(Math.abs(g.pos[i + 1] - y - STREET_GROUND.lift) < 1e-6);
  }
  assert.ok(g.idx.length / 3 <= 6600, `${g.idx.length / 3} triangles`);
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
