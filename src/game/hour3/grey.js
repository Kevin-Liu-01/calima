/**
 * Hour three's leg 7 on the grey blockout, in the game (Milestone 4; systems). Loaded only with the dev flag
 * `?blockout=1` (src/main.js), like the blockout itself: the Cloudline is not open to players yet.
 *
 * Each frame in play it reads where she is and the sky's phase, and:
 *   - puts the environment's `fogbank` weather on near the Cloudline at dawn or dusk, and back to what it was after
 *     (a stand-in for the sky lane's bank; see ./plan.js);
 *   - emits `fog:entered` { sight, y, depth, hour, phase } once when she goes into the bank (`fog:left` when she leaves).
 *     `sight` is the environment's own perceptionScale at that moment;
 *   - emits `site-reached` { site: 'mistfold' } once when she reaches Mistfold's street.
 * `ctx.hour3` = { grey: true, bank: { on, inside, entered }, mistfold: { reached } } for the runner's probes.
 */
import { BANK, inBank, bankWeatherWanted, mistfoldReached } from './plan.js';

export function installHour3Grey(ctx) {
  if (ctx.hour3) return ctx.hour3;
  const S = (ctx.hour3 = { grey: true, bank: { on: false, inside: false, entered: null, was: null }, mistfold: { reached: null } });
  const system = {
    name: 'hour3-grey',
    update() {
      if (ctx.state !== 'playing') return;
      const P = ctx.player?.position, env = ctx.environment, map = ctx.engine?.regions?.map;
      if (!P || !env || !map) return;
      const depth = map.depth(BANK.region, P.x, P.z), phase = env.phase;
      const want = bankWeatherWanted({ depth, phase, on: S.bank.on });
      if (want && !S.bank.on) { S.bank.was = env.weather; S.bank.on = true; env.setWeather('fogbank', BANK.fadeS); }
      else if (!want && S.bank.on) { S.bank.on = false; env.setWeather(S.bank.was || 'trade', BANK.fadeS); }
      const inside = S.bank.on && env.weather === 'fogbank' && inBank({ depth, y: P.y, phase, weight: env.w?.fogbank ?? 1 });
      if (inside !== S.bank.inside) {
        S.bank.inside = inside;
        const e = { sight: +env.perceptionScale.toFixed(3), y: +P.y.toFixed(1), cameraY: +(ctx.camera?.position?.y ?? NaN).toFixed(1), depth: +depth.toFixed(1), hour: +env.time.toFixed(2), phase };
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
