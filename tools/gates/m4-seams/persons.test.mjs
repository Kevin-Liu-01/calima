// The persons seam (M4 §3.2), wave 1 day 0: nobody registered, so nothing is a person; a registered one is never a target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerPerson, unregisterPerson, isPerson, bowLowersOn, dropsDamage } from '../../../src/combat/persons.js';

test('persons seam: unregistered things are not persons; a registered one lowers the bow and drops damage', () => {
  const leveler = { id: 'leveler-1' }, plumb = { id: 'plumb-1', kind: 'plumb' };
  for (const t of [null, undefined, 0, 'leveler-1', plumb, leveler]) assert.equal(isPerson(t), false);
  registerPerson(leveler);
  assert.equal(isPerson(leveler), true);
  assert.equal(bowLowersOn(leveler), true);
  assert.equal(dropsDamage({ target: leveler }), true);
  assert.equal(dropsDamage({ target: plumb }), false);
  assert.equal(dropsDamage(null), false);
  unregisterPerson(leveler);
  assert.equal(isPerson(leveler), false);
});
