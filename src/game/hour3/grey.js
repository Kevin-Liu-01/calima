/**
 * Hour three's leg 7 in the game (Milestone 4; systems). Loaded only with the dev flag `?blockout=1` (src/main.js),
 * like the blockout itself: the Cloudline is not open to players yet.
 *
 * Each frame in play it reads where she is and:
 *   - emits `fog:entered` { sight, scale, fog, y, depth, hour, phase } once when she goes into the fog bank (`fog:left`
 *     when she leaves). The bank is the environment's own (environment.fogAt, the fog seam): this file never switches
 *     the weather. `sight` is the environment's Instrument sight where she stands (perceptionAt), `scale` the number the
 *     Instruments read today (perceptionScale);
 *   - emits `site-reached` { site: 'mistfold' } once when she reaches Mistfold's street.
 * `ctx.hour3` = { grey: true, bank: { inside, entered }, mistfold: { reached } } for the runner's probes.
 */
import { BANK, inBankEdge, mistfoldReached } from './plan.js';

export function installHour3Grey(ctx) {
  if (ctx.hour3) return ctx.hour3;
  const S = (ctx.hour3 = { grey: true, bank: { inside: false, entered: null }, mistfold: { reached: null } });
  const at = { x: 0, y: 0, z: 0 };
  const system = {
    name: 'hour3-grey',
    update() {
      if (ctx.state !== 'playing') return;
      const P = ctx.player?.position, env = ctx.environment;
      if (!P || !env?.fogAt) return;
      at.x = P.x; at.y = P.y + BANK.readUpM; at.z = P.z;
      const fog = env.fogAt(at.x, at.y, at.z);
      const inside = inBankEdge(fog, S.bank.inside);
      if (inside !== S.bank.inside) {
        S.bank.inside = inside;
        const depth = ctx.engine?.regions?.map?.depth?.(BANK.region, P.x, P.z) ?? NaN;
        const e = { sight: +env.perceptionAt(at).toFixed(3), scale: +env.perceptionScale.toFixed(3), fog: +fog.toFixed(3), y: +P.y.toFixed(1),
          depth: +depth.toFixed(1), hour: +env.time.toFixed(2), phase: env.phase };
        if (inside && !S.bank.entered) S.bank.entered = e;
        ctx.events?.emit?.(inside ? 'fog:entered' : 'fog:left', e);
      }
      if (!S.mistfold.reached && mistfoldReached(P.x, P.z)) {
        S.mistfold.reached = { x: +P.x.toFixed(1), z: +P.z.toFixed(1), hour: +env.time.toFixed(2) };
        ctx.events?.emit?.('site-reached', { site: 'mistfold', ...S.mistfold.reached });
      }
    },
  };
  ctx.game?.systems?.push(system);
  return S;
}
