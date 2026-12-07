/**
 * THE SEEP: A SMALL STREAM AND WATERFALL IN THE LAUREL FOREST (Milestone 4 wave 2 look; eye round, Dec 7: F70's written
 * target asks for "a small waterfall and wet rock", and at 780d831c there was none). Original work, made in code. Pure:
 * no THREE, no DOM, so Node and the page lay the same stream.
 *
 * A cloud forest's slopes are threaded with small streams fed by the fog the trees comb out of the air. This is one of
 * them: it rises at a spring on the slope south-east of the patch (SEEP.spring) and runs straight down the fall line,
 * stepping round any trunk in its way. Halfway down it drops over a lip of rock (SEEP.fall: the step nearest that point)
 * about a metre into a small pool, then runs on. Its place was chosen so that F70 (the frame inside the forest) sees the
 * fall about 14 m off; it is part of the world, not of the frame.
 *
 *   seepPath()   the stream's centre line, a point every SEEP.step m: [{ x, z, w (half width, m), fall (1 on the lip) }]
 *   seepRocks()  the wet rocks along it: the lip boulder under the fall, a boulder each side of it, stones on both banks
 *                ({ x, z, kind, len, ... } as ./dressing.js rockPlaces, with `wet` 1)
 *   seepWetAt(x, z)  how wet the ground is at (x, z), 0-1 (the dark bank either side of the water)
 */
import { trunkNear } from './forest.js';
import { heightAt } from '../island/recipe.js';

export const SEEP = Object.freeze({
  spring: Object.freeze({ x: 237.5, z: -235.6 }),
  /** the lip: the path's point nearest this one */
  fall: Object.freeze({ x: 243.4, z: -242.4 }),
  /** how far the stream runs (m) and its step (m) */
  length: 30, step: 0.5,
  /** half width of the water (m), narrow at the spring */
  // (step 4) 0.3-0.55 m (0.16-0.34): narrower, it read as a white line, like a wire, in F96 and F72-laurel
  halfWidth: Object.freeze([0.3, 0.55]),
  /** the fall's height (m): the lip stands this far over the pool */
  drop: 1.15,
  /** the dark wet bank either side of the water (m past its edge) */
  bank: 0.7,
  /** how far a trunk pushes the stream aside (m) */
  trunkKeep: 1.1,
});

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function downhill(x, z) {
  const e = 1.2, gx = heightAt(x + e, z) - heightAt(x - e, z), gz = heightAt(x, z + e) - heightAt(x, z - e);
  const l = Math.hypot(gx, gz) || 1;
  return [-gx / l, -gz / l];
}

let _path = null;
/** The stream's centre line, from the spring down. */
export function seepPath() {
  if (_path) return _path;
  const R = rng(9203);
  const pts = [];
  let x = SEEP.spring.x, z = SEEP.spring.z, wob = 0;
  const n = Math.round(SEEP.length / SEEP.step);
  for (let i = 0; i <= n; i++) {
    pts.push({ x, z });
    const [dx, dz] = downhill(x, z);
    // a slow wander, and a push away from any trunk close by
    wob += (R() - 0.5) * 0.5; wob *= 0.85;
    let mx = dx + -dz * wob * 0.35, mz = dz + dx * wob * 0.35;
    const t = trunkNear({ x, z }, SEEP.trunkKeep + 0.6);
    if (t) {
      const ax = x - t.x, az = z - t.z, l = Math.hypot(ax, az) || 1;
      const k = 1.6 * (1 - Math.min(1, l / (SEEP.trunkKeep + 0.6)));
      mx += (ax / l) * k; mz += (az / l) * k;
    }
    const l = Math.hypot(mx, mz) || 1;
    x += (mx / l) * SEEP.step; z += (mz / l) * SEEP.step;
  }
  // the lip: the point nearest SEEP.fall
  let fi = 0, fd = Infinity;
  pts.forEach((p, i) => { const d = Math.hypot(p.x - SEEP.fall.x, p.z - SEEP.fall.z); if (d < fd) { fd = d; fi = i; } });
  _path = Object.freeze(pts.map((p, i) => Object.freeze({
    x: +p.x.toFixed(3), z: +p.z.toFixed(3),
    w: +(SEEP.halfWidth[0] + (SEEP.halfWidth[1] - SEEP.halfWidth[0]) * Math.min(1, i / (n * 0.4))).toFixed(3),
    fall: i === fi ? 1 : 0,
  })));
  return _path;
}

/** The index of the lip in seepPath(). */
export function seepFallIndex() { return seepPath().findIndex((p) => p.fall === 1); }

let _rocks = null;
/** The wet rocks of the seep (rockPlaces records, `wet` 1). */
export function seepRocks() {
  if (_rocks) return _rocks;
  const P = seepPath(), fi = seepFallIndex(), R = rng(4471);
  const out = [];
  const rec = (x, z, kind, len, ys, sink, moss) => Object.freeze({ x: +x.toFixed(2), z: +z.toFixed(2), y: +heightAt(x, z).toFixed(2), kind, len: +len.toFixed(3),
    yStretch: +ys.toFixed(3), xStretch: +(0.85 + 0.3 * R()).toFixed(3), yaw: +(R() * Math.PI * 2).toFixed(3), tiltX: +((R() - 0.5) * 0.3).toFixed(3),
    tiltZ: +((R() - 0.5) * 0.3).toFixed(3), sink: +sink.toFixed(3), moss: +moss.toFixed(3), wet: 1 });
  // the lip: a boulder the water pours over, just uphill of the fall; and one each side of it
  const a = P[Math.max(0, fi - 2)], f = P[fi];
  const ax = f.x - a.x, az = f.z - a.z, al = Math.hypot(ax, az) || 1, sx = -az / al, sz = ax / al;
  // (sizes: a low shelf of rock, 1.5 m, and 1.1-1.2 m rocks each side; at 2.2 / 1.9 / 1.7 m they stood up like a wall
  // across the slope and hid the trunks behind them)
  out.push(rec(f.x - (ax / al) * 0.55, f.z - (az / al) * 0.55, 0, 1.5, 0.85, 0.38, 0.3));
  out.push(rec(f.x + sx * 1.0 - (ax / al) * 0.3, f.z + sz * 1.0 - (az / al) * 0.3, 1, 1.2, 0.9, 0.36, 0.6));
  out.push(rec(f.x - sx * 0.95 - (ax / al) * 0.2, f.z - sz * 0.95 - (az / al) * 0.2, 0, 1.1, 0.85, 0.38, 0.5));
  // stones on the banks, all the way down
  for (let i = 2; i < P.length - 1; i += 2 + Math.floor(R() * 3)) {
    if (Math.abs(i - fi) < 4) continue;
    const p = P[i], q = P[i + 1], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1;
    const side = R() < 0.5 ? -1 : 1, off = p.w + 0.12 + 0.35 * R();
    const x = p.x + (-dz / l) * side * off, z = p.z + (dx / l) * side * off;
    if (trunkNear({ x, z }, 0.9)) continue;
    out.push(rec(x, z, R() < 0.5 ? 0 : 1, 0.25 + 0.5 * R(), 0.7 + 0.4 * R(), 0.3 + 0.15 * R(), 0.2 + 0.5 * R()));
  }
  _rocks = Object.freeze(out);
  return _rocks;
}

/** How wet the ground is at (x, z): 1 at the water's edge, 0 at SEEP.bank past it (a coarse search: Node and setup only). */
export function seepWetAt(x, z) {
  let best = Infinity;
  for (const p of seepPath()) best = Math.min(best, Math.hypot(p.x - x, p.z - z) - p.w);
  return Math.max(0, Math.min(1, 1 - best / SEEP.bank));
}
