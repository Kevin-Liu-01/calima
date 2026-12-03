/**
 * M3 wave 4, area C: the Davit follows its Kiln at 20 m, in Node, on the game's own modules (the Yards' encounter, the
 * wellheads seam, the Davit's brain and its way round the apron).   node --test tools/gates/instruments/m3/follow.test.mjs
 *
 * The encounter runs its whole turn (two heads quenched, the Davit in, the third and fourth after it) six times, the
 * third head quenched 60-100 s after the second and the fourth 60 s or more after that. Once the Davit has reached its
 * Kiln's ring (within followTolM of 20 m) it is measured on every step.
 *   bar   at least 95 % of the steps within 20 +-3 m of its Kiln, and the median within 19-21 m
 *         0 steps inside a wellhead or a rack's post, 0 steps off the apron; at the ring within 45 s of coming in
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { YardsEncounter } from '../../../../src/game/hour2/kiln-yards-plan.js';
import * as seam from '../../../../src/world/sites/kilnyards-layout.js';
import { DavitBrain, DAVIT_RULES } from '../../../../src/instruments/kinds/davit/rules.js';
import { yardFollow, DAVIT_UV } from '../../../../src/instruments/kinds/davit/follow.js';
import { ISLAND_SCALE as S } from '../../../../src/world/island/extent.js';

const DT = 1 / 30, POSTS = seam.rackPosts(), TOP = 620;

export function followRun(waitS) {
  seam.resetWellheads();
  const Y = new YardsEncounter(seam).standUp();
  const F = yardFollow(seam);
  let B = null, inAt = 0, ringAt = null, n = 0, ok = 0, wall = 0, off = 0, quenchedAt = 0, calls = 0, ms = 0;
  const d = [], behind = [], minOther = [];
  for (let t = 0; t < TOP; t += DT) {
    Y.step(DT, null);
    const q = seam.quenchedCount(), plugged = Y.kilns.find((k) => k.role === 'plugged');
    if (plugged && q < 4 && t - quenchedAt > (q < 2 ? 3 : waitS)) { seam.setQuenched(plugged.brain.well.id); quenchedAt = t; }
    if (!B && q >= 2) {
      const lead = Y.kilns.find((k) => k.role === 'awake' || k.role === 'going') || Y.kilns[0];
      const ends = [[-21, 12.5], [21, 12.5]].map(([u, v]) => { const p = seam.apronPoint(u, v); return { x: p.e * S, z: -p.n * S }; });
      const clear = (p) => Math.min(...Y.kilns.map((k) => Math.hypot(k.brain.x - p.x, k.brain.z - p.z)));
      const at = clear(ends[0]) >= clear(ends[1]) ? ends[0] : ends[1];
      B = new DavitBrain({ ...at, heading: 0 }); B.leadId = lead.brain.id; inAt = t;
    }
    if (B) {
      const list = Y.kilns.map((k) => ({ id: k.brain.id, x: k.brain.x, z: k.brain.z, heading: k.brain.heading, large: true, alive: true, parts: {} }));
      B.step(DT, { instruments: list, way: (a, lead) => {
        const t0 = performance.now();
        const w = F.way(a, lead, list.filter((k) => k.id !== lead.id).map((k) => ({ x: k.x, z: k.z, r: 5 })).concat([{ x: Y.spindle.x, z: Y.spindle.z, r: 2.6 }]), DAVIT_RULES.followM, DAVIT_RULES.followTolM);
        ms += performance.now() - t0; calls++; if (w) behind.push(w.behindDeg);
        return w;
      } });
      const m = Math.hypot(B.lead.x - B.x, B.lead.z - B.z);
      if (ringAt === null && Math.abs(m - DAVIT_RULES.followM) <= DAVIT_RULES.followTolM) ringAt = t - inAt;
      if (ringAt !== null) { n++; d.push(m); if (Math.abs(m - DAVIT_RULES.followM) <= DAVIT_RULES.followTolM) ok++; }
      for (const w of seam.WELLHEADS) if (Math.hypot(w.x - B.x, w.z - B.z) < w.r + 1.0) { wall++; break; }
      for (const p of POSTS) if (Math.hypot(p.x - B.x, p.z - B.z) < 1.2) { wall++; break; }
      const uv = seam.apronUV(B.x / S, -B.z / S, { u: 0, v: 0 });
      if (uv.u < DAVIT_UV.u[0] - 0.1 || uv.u > DAVIT_UV.u[1] + 0.1 || uv.v < DAVIT_UV.v[0] - 0.1 || uv.v > DAVIT_UV.v[1] + 0.1) off++;
      minOther.push(Math.min(...Y.kilns.map((k) => Math.hypot(k.brain.x - B.x, k.brain.z - B.z))));
    }
    if (Y.quiet) { if (t - quenchedAt > 60) break; }
  }
  const s = d.slice().sort((a, b) => a - b), q = (f) => (s.length ? +s[Math.min(s.length - 1, Math.floor(f * s.length))].toFixed(2) : null);
  return { waitS, ringAfterS: ringAt === null ? null : +ringAt.toFixed(1), steps: n, inBand: n ? +(ok / n).toFixed(4) : 0, median: q(0.5), p1: q(0.01), p99: q(0.99), min: q(0), max: q(1), wall, off, nearestKilnM: +Math.min(...minOther).toFixed(2), behindMedianDeg: +(behind.slice().sort((a, b) => a - b)[behind.length >> 1] ?? NaN).toFixed(0), wayMs: +(ms / Math.max(1, calls)).toFixed(3) };
}

test('the Davit keeps 20 m from its Kiln through the Yards\' turn', () => {
  const rows = [];
  for (let i = 0; i < 6; i++) rows.push(followRun(60 + i * 8));
  for (const r of rows) console.log(JSON.stringify(r));
  seam.resetWellheads();
  for (const r of rows) {
    assert.ok(r.ringAfterS !== null && r.ringAfterS <= 45, `ring after ${r.ringAfterS}`);
    assert.ok(r.inBand >= 0.95, `in the band ${r.inBand}`);
    assert.ok(r.median >= 19 && r.median <= 21, `median ${r.median}`);
    assert.equal(r.wall, 0, 'a wellhead or post');
    assert.equal(r.off, 0, 'off the apron');
  }
});
