// M3 wave 7, area E: leg 6's Scar-foot approach (./approach.js) on the game's own flight law, island height and lift
// (tools/gates/kite/world.mjs), from the Scar road's on-foot launch (roads.js SCAR_LAUNCH), along the seven posts, then
// out past the field and back into the wind. It lands on the Scar-foot field with no orbit.
//   node --test src/game/hour2/approach.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCAR_LAUNCH, SCAR_FIELD, WIND_ROADS, POST_PASS_M, landedNear } from '../kite/roads.js';
import { KITE, canOpen, createFlightBody, openAt, stepFlight } from '../kite/flight.js';
import { alongPosts, bankToward } from '../kite/pilot.js';
import { approachField } from './approach.js';
import { heightAt, islandWorld, steadyWind } from '../../../tools/gates/kite/world.mjs';
import { trialWind } from '../../../tools/gates/kite/glides.mjs';

const V0 = Math.sqrt(2 * KITE.gravity * KITE.jumpPeakM);
/** the run off SCAR_LAUNCH at a sprint, the jump, Space at 0.42 s airborne and every 0.1 s after (scar-road.test.mjs's) */
function sprintOpen() {
  const { x, z, bearing } = SCAR_LAUNCH, r = bearing * Math.PI / 180, dx = Math.sin(r), dz = -Math.cos(r), g0 = heightAt(x, z);
  for (let k = 0; k < 12; k++) {
    const t = 0.42 + 0.1 * k, v = 6.8, px = x + dx * v * t, pz = z + dz * v * t, y = g0 + V0 * t - 0.5 * KITE.gravity * t * t;
    if (canOpen({ airborneS: t, clearM: y - heightAt(px, pz) }).ok) return { x: px, y, z: pz };
  }
  throw new Error('no open off SCAR_LAUNCH');
}

/** One flight at 60 Hz: the posts in turn, then the approach. The bar rolls in over 0.25 s as on the page. */
function flyHome(windAt, onT = null) {
  const world = islandWorld({ windAt }), posts = WIND_ROADS.scar, o = sprintOpen(), f = createFlightBody();
  let st = openAt(f, { ...o, headingDeg: SCAR_LAUNCH.bearing, groundY: heightAt(o.x, o.z) }), t = 0, bank = 0, i = 0, lastPostS = null, turned = 0;
  const S = {}, phases = { out: 0, final: 0 };
  let swept = 0, prevH = null;
  while (t < 240 && st !== 'none' && st !== 'landing') {
    if (i < posts.length && alongPosts(f, posts, i, POST_PASS_M).passed) { i++; if (i === posts.length) lastPostS = t; }
    let want;
    if (i < posts.length) want = alongPosts(f, posts, i, POST_PASS_M).want;
    else {
      const h = approachField(f, SCAR_FIELD, S);
      phases[h.phase] += 1 / 60; want = h.want;
      // how far she turns after the last post, in all: an orbit adds a full turn every lap
      if (prevH != null) { let dh = f.heading - prevH; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; swept += dh; turned += Math.abs(dh); }
      prevH = f.heading;
    }
    bank += Math.max(-4 / 60, Math.min(4 / 60, bankToward(f, want) - bank));
    onT?.(t);
    st = stepFlight(st, f, { bank }, world, 1 / 60); t += 1 / 60;
  }
  return { state: st, t: +t.toFixed(1), lastPostS: lastPostS && +lastPostS.toFixed(1), near: st === 'landing' ? landedNear(f.x, f.z) : null,
    fromCentreM: +Math.hypot(f.x - SCAR_FIELD.x, f.z - SCAR_FIELD.z).toFixed(1), vs: +f.landVs.toFixed(2), damage: f.landDamage,
    phases: { out: +phases.out.toFixed(1), final: +phases.final.toFixed(1) }, turnAt: S.turnAt, netTurnDeg: Math.round(swept * 180 / Math.PI), turnedDeg: Math.round(turned * 180 / Math.PI) };
}

test('the Scar-foot approach: 10 of 10 trial winds and 7 steady winds land on the field at the safe sink, 0 damage, with no orbit', () => {
  const runs = [];
  for (let k = 0; k < 10; k++) { const W = trialWind(k); runs.push({ wind: `trial ${k}`, ...flyHome(W.windAt, (t) => { W.env._t = W.t0 + t; }) }); }
  for (const [ms, from] of [[2, 45], [3, 45], [4, 45], [5.5, 45], [6.5, 45], [5.5, 30], [5.5, 60]]) runs.push({ wind: `steady ${ms} m/s from ${from}`, ...flyHome(steadyWind(ms * 0.85, from)) });
  for (const r of runs) {
    console.log(`  ${r.wind}: down at ${r.t} s (last post ${r.lastPostS} s), ${r.near ?? 'OFF the field'} ${r.fromCentreM} m from the centre, ${r.vs} m/s; out ${r.phases.out} s, final ${r.phases.final} s; turned ${r.turnedDeg} deg in all, net ${r.netTurnDeg} deg`);
    assert.equal(r.state, 'landing', r.wind);
    assert.equal(r.near, 'scar-foot', `${r.wind}: ${r.fromCentreM} m from the centre`);
    assert.ok(r.vs <= KITE.safeLandVs && r.damage === 0, `${r.wind}: ${r.vs} m/s`);
    // no orbit: after the last post she turns through less than one and a half full turns in all (one 180 at the end of
    // the out leg, the S-turns' swings), and her net turn is under one lap (an orbit of 16 m adds 360 deg every 13 s)
    assert.ok(Math.abs(r.netTurnDeg) < 300, `${r.wind}: net turn ${r.netTurnDeg} deg`);
    assert.ok(r.t <= 110, `${r.wind}: ${r.t} s from the open (the ruling's 110)`);
  }
});
