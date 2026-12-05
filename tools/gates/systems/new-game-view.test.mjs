// M4 w0c: the New Game's first view is not blocked by a Saltrow worker. At 155f726d (and every commit back to at least
// e1433ad8) the New Game opened on the salt porter's shoulder and basket filling most of the frame: his loading place
// (routines.js places().coneLoad) stood 2.3 m straight behind the spot where she wakes (sites.js REST), on the chase
// camera's line, and his rest spot stood 0.9 m from her.
//
// The New Game keeps the title's camera bearing (title.js sets camYaw; menu.js newGame only moves her to REST). The
// runner's pictures read 197 deg on the compass. This test allows 182-212 deg and a chase boom of 1.5-4.2 m (the
// boom's longest is 4.2 m, brazier-spots.js). For every step of every Saltrow worker's loop (where a worker stands while
// working, and where adoption first puts them), and every fallback waypoint on the way there from the step before
// (routines.js wayOf), the spot must not be in view near the lens: within 6 m of the lens AND within 50 deg of its axis
// (the view's half-width is about 37 deg).
// No spot may stand within 2.5 m of where she wakes.
// Browser-free: node --test tools/gates/systems/new-game-view.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REST } from '../../../src/world/island/sites.js';
import { Routines, wayOf } from '../../../src/world/npc/people/routines.js';

const D2R = Math.PI / 180;
const off = (p, b, d) => ({ x: p.x + Math.sin(b * D2R) * d, z: p.z - Math.cos(b * D2R) * d });
const NEAR_M = 6, HALF_DEG = 50, WAKE_M = 2.5;

/** The worst place for a spot over the allowed lenses: its smallest angle off the axis among lenses it is within NEAR_M of. */
function worstView(q) {
  let worst = null;
  for (let v = 182; v <= 212; v += 1) {
    for (let boom = 1.5; boom <= 4.2 + 1e-9; boom += 0.1) {
      const cam = off(REST, v + 180, boom);
      const d = Math.hypot(q.x - cam.x, q.z - cam.z);
      if (d > NEAR_M) continue;
      const b = Math.atan2(q.x - cam.x, -(q.z - cam.z)) / D2R;
      const a = Math.abs(((b - v) % 360 + 540) % 360 - 180);
      if (!worst || a < worst.deg) worst = { deg: +a.toFixed(1), d: +d.toFixed(2), bearing: v, boom: +boom.toFixed(1) };
    }
  }
  return worst;
}

function spots() {
  const R = new Routines({ ctx: {} });
  R._ensure();
  const out = [];
  for (const [id, loop] of Object.entries(R.L)) {
    for (const part of ['day', 'night']) {
      const list = loop[part] || [];
      for (const [i, st] of list.entries()) {
        out.push({ who: `${id} ${part} ${i} ${st.act}`, at: st.at });
        // the fallback way there (no walk grid, or no path on it): wayOf from the step before, as the routine walks it
        const from = list[(i + list.length - 1) % list.length].at;
        for (const [k, w] of wayOf(from, st).slice(0, -1).entries()) out.push({ who: `${id} ${part} ${i} ${st.act} (fallback waypoint ${k})`, at: w });
      }
    }
  }
  return out;
}

test('no Saltrow worker works within 2.5 m of where she wakes', () => {
  const bad = spots().filter((s) => !/waypoint/.test(s.who)).map((s) => ({ ...s, d: Math.hypot(s.at.x - REST.x, s.at.z - REST.z) })).filter((s) => s.d < WAKE_M);
  assert.deepEqual(bad.map((s) => `${s.who}: ${s.d.toFixed(2)} m`), []);
});

test('no Saltrow worker stands near the lens in the New Game\'s first view (bearing 182-212 deg, boom 1.5-4.2 m)', () => {
  const bad = [];
  for (const s of spots()) {
    const w = worstView(s.at);
    if (w && w.deg < HALF_DEG) bad.push(`${s.who}: ${w.d} m from the lens, ${w.deg} deg off its axis (bearing ${w.bearing}, boom ${w.boom} m)`);
  }
  assert.deepEqual(bad, []);
});

test('the check sees the case it was written for: the porter\'s old loading place was in the middle of the view', () => {
  // the old place: the left cone's street side (bearing STREET + 90 = 126 deg from the cone, its radius + 0.9 m)
  const R = new Routines({ ctx: {} });
  R._ensure();
  const old = off(R.P.coneL, 126, R.P.coneL.r + 0.9);
  const w = worstView(old);
  assert.ok(w && w.deg < 10 && w.d < 2.5, JSON.stringify(w));
  assert.ok(Math.hypot(old.x - REST.x, old.z - REST.z) < WAKE_M + 0.1);
});
