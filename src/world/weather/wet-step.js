/**
 * WET GROUND IS LOUD (Milestone 4, area H; M4-BRIEFS §11 WN4; the bible's "wet ground is loud"). Owner: sky-look. Pure
 * and Node-safe: the Instruments' stimulus bus runs it as a noise filter (src/entities/machines/ai/stimulus.js
 * addNoiseFilter), the environment installs it once the bus exists, and tools/world/weather-rows.mjs reads the same code.
 *
 * Her footsteps carry WET.noise (x1.5) as far while the ground under her is wet (`environment.wetAt(x, z)` over
 * WET.on): while it rains and for 120 s after (environment.js WET_HOLD_S). On rock and sand: the brief's two grounds;
 * the terrain's names (src/world/terrain.js MATERIALS) for those are rock, sand, shingle, cobble, scree, cinder and shale.
 * On grass, dirt, silt, water, reed litter and the Cloudline's soft floor the step stays as it was.
 *
 *   WET                      the numbers
 *   wetGround(player, ctx)   0 or the wetness (0-1) under her when it makes her loud
 *   wetStepFilter(player, ctx)   the bus filter: a footstep's radius x WET.noise on wet rock and sand (its strength too,
 *                            capped at 1); every other stimulus passes as it came
 *
 * Rung 4's Ash-step (src/hero/ashStep.js) drops a walk's footsteps on ash and sand before they are heard. The brief: "it
 * does not silence wet ground". That rule is the Ash-step's to keep (the hero lane's file); this filter marks each
 * wet footstep `ev.wet = true` so it can.
 */
export const WET = Object.freeze({ noise: 1.5, on: 0.2, grounds: Object.freeze(['rock', 'sand', 'shingle', 'cobble', 'scree', 'cinder', 'shale', 'blacksand', 'black-sand', 'lapilli', 'ash']) });
const GROUND = new Set(WET.grounds);

/** The ground's own material under her (a surface patch first, then the terrain's), as ashStep.js reads it. */
function groundAt(p, ctx) {
  const x = p.position.x, z = p.position.z;
  if (p.inReedCover) return 'reed';
  const patch = p.surfaces?.at?.(x, z);
  if (patch) return patch;
  return ctx?.terrain?.materialAt?.(x, z) ?? p.surfaceAt?.(x, z) ?? null;
}

export function wetGround(p, ctx) {
  const env = ctx?.environment;
  if (!p?.position || typeof env?.wetAt !== 'function') return 0;
  const w = env.wetAt(p.position.x, p.position.z);
  if (!(w > WET.on)) return 0;
  return GROUND.has(groundAt(p, ctx)) ? w : 0;
}

export const wetStepFilter = (p, ctx) => (ev) => {
  if (ev?.kind !== 'footstep' || ev.source) return ev;     // hers only (a machine's step comes with its source)
  const w = wetGround(p || ctx?.player, ctx);
  if (!w) return ev;
  ev.wet = true;
  if (typeof ev.radius === 'number') ev.radius *= WET.noise;
  if (typeof ev.strength === 'number') ev.strength = Math.min(1, ev.strength * WET.noise);
  return ev;
};
