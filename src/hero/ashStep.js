/**
 * CALIMA · Ash-step, rung 4's perk (BIBLE §8.4, the Veil: "a jog on ash, sand and reed litter makes no noise"). Pure and
 * Node-safe, so the perk's own test reads the same code the game runs (src/hero/loadout.js PERKS.ashStep applies it
 * through the machines' stimulus bus; tools/gates/rung4/ash-step.test.mjs measures it).
 *
 *   ashStepGround(player, ctx)   is she on ground Ash-step silences?
 *   ashStepFilter(player, ctx)   the stimulus filter: drops her walk and jog footsteps there, keeps a sprint's
 */
export const ASH_GROUND = new Set(['ash', 'lapilli', 'sand', 'cinder', 'blacksand', 'black-sand']);

/**
 * Reed litter is the reed beds' own cover (`player.inReedCover`); a surface patch under her decides next; else the
 * terrain's own MATERIAL (`terrain.materialAt`: 'cinder' is the ash and lapilli ground, 'sand' the black sand). Not the
 * sound name `surfaceAt` reports: it voices cinder as 'scree', so a perk keyed on those names never fired on ash (M4 wave 0).
 */
export function ashStepGround(p, ctx) {
  if (p.inReedCover) return true;
  const x = p.position.x, z = p.position.z;
  const patch = p.surfaces?.at?.(x, z);
  if (patch) return ASH_GROUND.has(patch);
  const mat = ctx?.terrain?.materialAt?.(x, z) ?? p.surfaceAt?.(x, z) ?? null;
  return ASH_GROUND.has(mat);
}

/** The noise filter: `false` drops the event (the bus's contract), anything else passes it on. */
export const ashStepFilter = (p, ctx) => (ev) => {
  if (ev?.kind !== 'footstep') return ev;
  if (p.sprinting || p.isSprinting) return ev;
  return ashStepGround(p, ctx) ? false : ev;
};
