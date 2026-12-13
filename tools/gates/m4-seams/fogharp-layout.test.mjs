// The winches seam (M4 §3.2). Day 0: typed and empty. Wave 1 blockout: five winches; an unknown one turns nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WINCHES, TUNE_CENTS, TUNE_HOLD_S, winchById, turn, resetWinches } from '../../../src/world/sites/fogharp-layout.js';

test('winches seam: five winches; turning an unknown one turns nothing', () => {
  assert.equal(WINCHES.length, 5);
  assert.ok(Object.isFrozen(WINCHES));
  assert.equal(TUNE_CENTS, 10);
  assert.equal(TUNE_HOLD_S, 1.0);
  assert.equal(winchById('winch-1')?.id, 'winch-1');
  assert.equal(winchById('winch-6'), null);
  assert.equal(turn('winch-6', 1, 0.5), null);
  assert.equal(turn('winch-1', 1, 0.5)?.id, 'winch-1');
  resetWinches();
});

// (M4 build-out 4, behaviour; MF3) the bar she works: a pump lever drawn at the cable's pitch, her hands on its grips
test('MF3: the lever follows the pitch alone; the bar rides between her hip and her chest; she stands on the pad behind it', async () => {
  const { LEVER, leverAngle, barFrames, standOf, winchAxes } = await import('../../../src/world/sites/fogharp-layout.js');
  // the same pitch draws the same lever (a frozen frame); one stroke every LEVER.centsPerStroke
  assert.equal(leverAngle(130), leverAngle(130));
  assert.ok(Math.abs(leverAngle(37) - leverAngle(37 + LEVER.centsPerStroke)) < 1e-9);
  let lo = 9, hi = -9;
  for (const w of WINCHES) {
    for (let p = -400; p <= 1200; p += 3) {
      const f = barFrames(w, p), y = f.mid.y - w.y;
      lo = Math.min(lo, y); hi = Math.max(hi, y);
      // her two palm frames: on the felt grips, LEVER.grip either side of the middle, on her own sides (left = the axle's +)
      const dl = Math.hypot(f.left.pos.x - f.mid.x, f.left.pos.z - f.mid.z), dr = Math.hypot(f.right.pos.x - f.mid.x, f.right.pos.z - f.mid.z);
      assert.ok(Math.abs(dl - LEVER.grip) < 0.05 && Math.abs(dr - LEVER.grip) < 0.05, `${w.id} grips ${dl.toFixed(3)} ${dr.toFixed(3)}`);
      // each palm sits the grip's radius off the bar's line, and its normal points into the bar
      for (const g of [f.left, f.right]) {
        const ox = g.pos.x - f.mid.x - f.axis.x * ((g.pos.x - f.mid.x) * f.axis.x + (g.pos.z - f.mid.z) * f.axis.z);
        const oz = g.pos.z - f.mid.z - f.axis.z * ((g.pos.x - f.mid.x) * f.axis.x + (g.pos.z - f.mid.z) * f.axis.z);
        const off = Math.hypot(ox, g.pos.y - f.mid.y, oz);
        assert.ok(Math.abs(off - LEVER.gripR) < 1e-6, `palm ${off}`);
        assert.ok(Math.abs(Math.hypot(g.normal.x, g.normal.y, g.normal.z) - 1) < 1e-6);
        assert.ok(g.normal.y < -0.5, 'the palm faces down onto the bar');
      }
    }
    const s = standOf(w), { f } = winchAxes(w);
    // she stands on the pad (2.8 m square about the winch), behind the bar, facing the drum
    assert.ok(Math.abs((s.x - w.x) * f.z - (s.z - w.z) * f.x) < 1e-6, 'on the winch\'s own line');
    const back = -((s.x - w.x) * f.x + (s.z - w.z) * f.z);
    assert.ok(back > LEVER.arm && back < 1.4, `${w.id} stands ${back.toFixed(2)} m behind the axle`);
    assert.equal(s.y, w.y);
  }
  // F74's bar: between hip (0.95 m) and chest (1.25 m) less a hand; never near her shoulders (1.4 m)
  assert.ok(lo >= 0.95 && hi <= 1.2, `bar ${lo.toFixed(3)}..${hi.toFixed(3)} m over the pad`);
});
