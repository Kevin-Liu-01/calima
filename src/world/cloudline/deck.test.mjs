/**
 * The cloud deck as cloud (./deck.js), in Node: its sheet lies over the Cloudline's slope between the deck's floor and
 * its heaps, only where there is cloud under it, and is one modest draw.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCloudDeck, deckTop, DECK_LOOK } from './deck.js';
import { heightAt } from '../island/recipe.js';

test('the deck\'s top heaps within its range, and the sheet is drawn only over cloud', () => {
  let lo = Infinity, hi = -Infinity;
  for (let x = -150; x < 390; x += 7) for (let z = -430; z < -60; z += 7) { const t = deckTop(x, z); lo = Math.min(lo, t); hi = Math.max(hi, t); }
  assert.ok(lo >= DECK_LOOK.top - DECK_LOOK.heap - 1e-6 && hi <= DECK_LOOK.top + DECK_LOOK.heap + 1e-6, `${lo} .. ${hi}`);
  assert.ok(hi - lo > DECK_LOOK.heap, `the heaps rise and sink (${(hi - lo).toFixed(1)} m)`);
  const ctx = { terrain: { getHeight: heightAt } };
  const D = buildCloudDeck(ctx);
  const g = D.mesh.geometry, pos = g.attributes.position.array, deck = g.attributes.aDeck.array, idx = g.index.array;
  assert.ok(pos.every(Number.isFinite) && deck.every(Number.isFinite));
  // every drawn triangle has a corner with cloud under it (depth > 0 and the slope's reach > 0)
  for (let i = 0; i < idx.length; i += 3) {
    const any = [idx[i], idx[i + 1], idx[i + 2]].some((k) => deck[k * 2] > 0 || deck[k * 2 + 1] > 0);
    assert.ok(any, `triangle ${i / 3} has no cloud under it`);
  }
  console.log(`# deck: ${D.triangles} triangles, top ${lo.toFixed(1)}-${hi.toFixed(1)} m`);
  assert.ok(D.triangles > 500 && D.triangles < 40000, `${D.triangles} triangles`);
  // a lens under the heaps draws none of it
  D.update({ position: { y: 60 } }); assert.equal(D.mesh.visible, false);
  D.update({ position: { y: 207 } }); assert.equal(D.mesh.visible, true);
  D.dispose();
});
