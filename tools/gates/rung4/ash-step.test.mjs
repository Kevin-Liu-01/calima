/**
 * Rung 4's perk, Ash-step, measured the way Shrug was: the game's own stimulus bus and the game's own perk, a listening
 * Instrument 10 m away, one footstep period at a time. BIBLE §8.4: "a jog on ash, sand and reed litter makes no noise".
 *
 *   node --test tools/gates/rung4/ash-step.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { StimulusBus } from '../../../src/entities/machines/ai/stimulus.js';
import { ashStepFilter, ashStepGround } from '../../../src/hero/ashStep.js';
import { ARMOR } from '../../../src/hero/variants.js';

/** One footstep period on `ground` at `speed`, wearing `armour`: how many Instruments heard her. */
function heard(armour, { ground = 'sand', speed = 5, sprint = false, reeds = false, patch = null, crouch = false } = {}) {
  const p = { position: { x: 0, z: 0 }, moveSpeed: speed, sprinting: sprint, crouching: crouch, health: 100, inReedCover: reeds, surfaces: { at: () => patch } };
  const ctx = { player: p, terrain: { materialAt: () => ground, getHeight: () => 0 } };
  let n = 0;
  const m = { alive: true, position: { x: 10, z: 0 }, ai: { perception: { hear: () => { n++; } }, lure() {} } };
  const bus = new StimulusBus({ ctx, list: [m] });
  // (what src/hero/loadout.js PERKS.ashStep.apply does: the filter on the machines' stimulus bus)
  if (ARMOR[armour].perk === 'ashStep') bus.addNoiseFilter(ashStepFilter(p, ctx));
  bus.update(10);
  return n;
}

test('rung 4 wears Ash-step; rung 3 does not', () => {
  assert.equal(ARMOR['pan-4'].perk, 'ashStep');
  assert.notEqual(ARMOR['pan-3'].perk, 'ashStep');
  // armour rises by at most 5 % a rung (BIBLE §15)
  assert.ok(ARMOR['pan-4'].armor - ARMOR['pan-3'].armor <= 0.05 + 1e-9);
});

test('a jog on sand, on ash (the cinder ground) and in reed litter: heard in rung 3, silent in rung 4', () => {
  for (const g of [{ ground: 'sand' }, { ground: 'cinder' }, { ground: 'dirt', reeds: true }, { ground: 'rock', patch: 'cinder' }]) {
    assert.equal(heard('pan-3', g), 1, `rung 3 on ${JSON.stringify(g)}`);
    assert.equal(heard('pan-4', g), 0, `rung 4 on ${JSON.stringify(g)}`);
  }
});

test('Ash-step does not silence other ground, a sprint, or a different armour', () => {
  for (const ground of ['rock', 'grass', 'dirt', 'silt', 'shingle', 'salt', 'scree']) assert.equal(heard('pan-4', { ground }), 1, ground);
  assert.equal(heard('pan-4', { ground: 'sand', speed: 7.5, sprint: true }), 1, 'a sprint on sand is still heard');
  assert.equal(heard('pan-1', { ground: 'cinder' }), 1);
});

test('the ground read: reeds first, then a patch, then the terrain material (not its sound name)', () => {
  const p = (o) => ({ position: { x: 0, z: 0 }, surfaces: { at: () => o.patch ?? null }, inReedCover: !!o.reeds });
  const ctx = (mat) => ({ terrain: { materialAt: () => mat } });
  assert.equal(ashStepGround(p({}), ctx('cinder')), true);
  assert.equal(ashStepGround(p({ patch: 'rock' }), ctx('cinder')), false);
  assert.equal(ashStepGround(p({ reeds: true }), ctx('rock')), true);
  assert.equal(ashStepGround(p({}), ctx('scree')), false);
});
