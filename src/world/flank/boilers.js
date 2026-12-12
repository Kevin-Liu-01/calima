/**
 * THE BOILERS (Milestone 4, area D: DF5; BIBLE §3.4 "sea caves where swell booms"; F84). The look over the grey
 * blockout's cave boxes and round stand-in rocks. The places are data in src/world/blockout/places.js (BOILERS: the two
 * wet mouths at the waterline under the rise's west face, the dry cave above the swell; B10 on the rise's top); this
 * file builds the headland they are cut into, the sea working at its foot, and the spray each swell blows out of it.
 *
 *   buildBoilers(ctx, tex)  ->  { group, caves, system, stats, update(), dispose() }
 *
 * THE HEADLAND (one sheet of rock, four draws: one per scanned rock, the wall's own strata material ./strata.js). Along
 * the rise's west shore, z 40-104, a sea cliff stands 2 m inside the 1.1 m line (the wet mouths' own rule) and rises
 * 13.5-17.5 m: dark columnar basalt from the sea to 7 m with a wave-cut notch at its foot, a thin red scoria parting,
 * pale tuff (the dry cave is cut in it, above a shelf the swell cannot reach), weathered ash on top. Its top runs back
 * east as a broken rock cap until it sinks under the rise's own ground, so the cliff reads as the front of the rise, not
 * a wall stood in front of it; at both ends it comes down to the beach over 10 m. Each mouth is an arch cut into the
 * face: the face is pushed into the rock inside the arch's outline as a funnel (its walls lean in), as deep as the
 * ground inside allows (the rise climbs; the cave's floor IS the island's ground, so she walks on what nav reads), and
 * darkened by its depth. The wet mouths sit in coves the sea has cut round them. Over the back of mouth-1 a blowhole
 * opens in the cap. North of the dry cave the top comes down in a gully to the shelf: the way down to the cave. Nothing
 * is emissive.
 *
 * SOLID (DF9): each rock draw is a collider of the kind she stands on (`ctx.collision`, kind 'landmark'): the face blocks,
 * the cap, the gully's floor and the shelf are floors, the caves are entered between their walls. From B10 she walks
 * down the rise, down the gully, south along the shelf and into the dry cave (tools/world/flank-rows.mjs DF9-boilers).
 *
 * THE RISE'S GROUND (./ground.js, a window of the bench's own ground): black grit and scree laid on the island's grid
 * over the beach and the rise, dark and wet inside the caves and under the notch (`shade`).
 *
 * THE SWELL (one draw): a sheet of water and foam over the shore that rises and drains on the swell's period
 * (SWELL.period s). It arrives from the west, piles up against the face, and in each wet mouth's cove it surges up the
 * cave's floor; the two mouths take it half a period apart, so one of them is always white. Foam rides the surge, lines
 * the swash's edge on the ground, and churns at the foot of the face all the time. The sheet is drawn where it stands
 * above the ground (the island's own ground hides it elsewhere), so the water floods up the cave and drains again. It is
 * a look only: no water volume she can enter (the game's sea is unchanged).
 *
 * THE BOOM (one draw of 74 soft puffs, all moved on the GPU from the clock): when a mouth's surge peaks, the air it
 * traps blows spray out of the mouth and up the blowhole; a thin salt haze hangs at the cliff's foot. `system.update`
 * (a game system; built into the region's) emits `boilers:boom` { mouth, t } on the game's events at each peak, on the
 * same clock the sheet and the spray read, so the boom cue (the audio lane's, BACKLOG) fires with the swell to the frame.
 *
 * The clock: the environment's frozen hour when the clock is frozen (a gate frame: one fixed instant), else the engine's
 * simulation seconds. Pure functions (`swellPhase`, `boomTimes`) give the same numbers in Node.
 */
import * as THREE from 'three';
import { heightAt, CURRENT_DEPTH, SEA_LEVEL } from '../island/recipe.js';
import { BOILERS } from '../blockout/places.js';
import { strataMaterial } from './strata.js';
import { buildBenchGround } from './ground.js';

/** The headland's numbers (m). */
export const HEADLAND = Object.freeze({
  z: Object.freeze([40, 104]), dz: 0.4,
  /**
   * the face's foot stands this far east of the 1.1 m line (-: west of it, in the shallows, so the swell breaks on the
   * rock). The data's mouths stand 2 m east of the line (places.js); each opening is cut from the face to them and on.
   */
  faceOff: -1.0,
  /** the cliff's top, by a slow noise along the shore, and the length over which it comes down at each end */
  top: Object.freeze([12.5, 16.5]), endM: 10,
  /** the face leans back this much a metre up */
  batter: 0.1,
  /** the wave-cut notch over the beach: its height and how far it is cut into the foot */
  notch: Object.freeze({ h: 2.4, d: 1.2 }),
  /** each wet mouth's cove: how far the face round it is cut back, and over what half-length along the shore */
  cove: Object.freeze({ d: 2.4, r: 6.5 }),
  /** columnar jointing in the basalt: the columns' relief, their widths and the height the basalt reaches */
  columns: Object.freeze({ a: 0.3, p: Object.freeze([0.9, 1.6]), top: 7.0 }),
  /** buttresses along the face (relief, spacing), and the face's own roughness */
  buttress: Object.freeze({ a: 1.1, p: 11 }), rough: 0.5,
  /** the shelf in front of the dry cave (its height is the dry cave's floor; its depth is what it takes to reach the cave) */
  shelf: Object.freeze({ half: 9 }),
  /**
   * THE WAY DOWN TO THE DRY CAVE (DF9): a gully north of it, where the headland's top comes down to the shelf, so she
   * walks off the rise down the gully onto the shelf and south along it into the cave. Its middle (z) and half-width.
   */
  gully: Object.freeze({ z: 92.5, flat: 1.6, half: 4.8 }),
  /** rows of the profile: lower face, shelf, upper face, cap */
  rows: Object.freeze([30, 3, 22, 14]),
  /** the cap: how fast it climbs east, how deep its back is buried, its longest run */
  cap: Object.freeze({ rise: 0.05, bury: 1.0, maxL: 40 }),
  /** the bands (m up, before their dip): basalt under `scoria`, scoria to `tuff`, tuff to `ash`, ash above */
  bands: Object.freeze({ scoria: 7.0, tuff: 8.4, ash: 12.6, dip: 0.03 }),
  /** each wet cave's mouth reaches under the sea (its floor) and this much over the data's height; the deepest a cave goes */
  cave: Object.freeze({ wetFloor: -1.2, wetOver: 0.6, dryOver: 1.0, wetMaxD: 9, dryMaxD: 6, headroom: 0.8 }),
  /** the blowhole over the back of mouth-1: its radius and depth */
  blowhole: Object.freeze({ r: 1.5, d: 1.4 }),
});

/** The rock's colours (sRGB; the wall's own band shades: src/world/blockout/index.js SHADES), by scan layer. */
const ROCK = Object.freeze({ basalt: 0x3d3f42, ash: 0x9e988a, scoria: 0x5a4a46, tuff: 0x7f7a70 });
/** scan layers (./materials.js STRATA_SCANS.ids order) */
const LAYER = Object.freeze({ basalt: 0, ash: 1, scoria: 2, tuff: 3 });
/**
 * THE SEA-WET BAND (M4 build-out round 2, the director's row 11: "the cave rocks are grey blobs"). The swell wets the
 * basalt from the waterline to the splash's reach: `over` m over the face's foot, `cove` m more in a wet mouth's cove,
 * a ragged top (`rag` m), drying over its top `fade` m. Wet rock is darker (`dark` of its colour) and glossy (roughness
 * `rough`, so the sky's light lies on it as a sheen). A vertex attribute (aFlWet), read by ./strata.js `wet`.
 */
// (the colour's own wet darkening, 0.5 below c.gF + 1.4 + the cove, with the pale salt line over it, is kept; this band
// lies over it, a little higher and ragged, darker again and glossy)
export const WET_BAND = Object.freeze({ over: 1.7, cove: 1.3, rag: 0.6, fade: 0.5, dark: 0.78, rough: 0.3 });

/** THE SWELL (s, m). Two mouths half a period apart; the surge's shape over its period; its heights. */
export const SWELL = Object.freeze({
  period: 12,
  /** each wet mouth's offset in the period (mouth-1, mouth-2) */
  offsets: Object.freeze({ 'mouth-1': 0, 'mouth-2': 0.5 }),
  /** the surge rises over [0, rise] of the period and drains by `drain`; the boom is at its peak */
  rise: 0.18, drain: 0.62,
  /** metres of travel a period (the swell arrives from the west: a point x m nearer the sea is reached x / wave earlier) */
  wave: 30,
  /** how high it stands over the still sea: far out, at the face, and up a cave's floor (added) */
  // (face 1.5, cave 2.4 at 17b6f251: the surge stood as a 4 m cone in front of mouth-1)
  amp: Object.freeze({ sea: 0.25, face: 0.9, cave: 1.1 }),   // (cave 1.5 at d1c6dff6: still a pale cone at mouth-1 in F84)
  /** the still sea's height under the sheet (the game's sea is drawn at SEA_LEVEL + 0.34: src/world/water.js) */
  base: SEA_LEVEL + 0.36,
});
/** The spray: puffs per wet mouth, from the blowhole, hanging at the foot; each puff's life (s). */
// (fix round, the blind judge's fix 5: "the spray is grey and looks like smoke": brighter, a little denser in its core,
// smaller and finer-torn puffs, and lit through from behind: SPRAY_LIGHT)
export const SPRAY = Object.freeze({ mouth: 18, jet: 22, haze: 16, life: Object.freeze([2.4, 2.8]), opacity: Object.freeze([0.62, 0.6, 0.1]), size: 0.75 });   // (0.85, 0.8, 0.16 at 17b6f251: opaque cotton puffs)

/** The spray's light through it: a wrap (share of the sun's light it scatters whichever way it is seen) and a forward lobe. */
export const SPRAY_LIGHT = Object.freeze({ wrap: 0.15, forward: 2.2 });   // (wrap 0.3 at d8dc9d85: noon puffs too white)
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); };
const vnoise2 = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const h = (a, b) => hash(a * 57.0 + b * 113.0);
  return lerp(lerp(h(i, j), h(i + 1, j), su), lerp(h(i, j + 1), h(i + 1, j + 1), su), sv);
};
const R = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/* ------------------------------------------------------------------------------------- the swell's clock ---- */
/** The phase (0-1) of the swell at a wet mouth at time t (s); 0 is the surge's start, SWELL.rise its peak. */
export function swellPhase(t, mouthId) {
  const p = t / SWELL.period - (SWELL.offsets[mouthId] ?? 0);
  return p - Math.floor(p);
}
/** The surge's height (0-1) at a phase. */
export function surgeAt(ph) { return smooth(0, SWELL.rise, ph) * (1 - smooth(SWELL.rise, SWELL.drain, ph)); }
/** Every boom (a wet mouth's surge at its peak) in (t0, t1]: [{ mouth, t }], in time order. */
export function boomTimes(t0, t1) {
  const out = [];
  for (const id of Object.keys(SWELL.offsets)) {
    const P = SWELL.period, o = (SWELL.offsets[id] + SWELL.rise) * P;
    for (let k = Math.ceil((t0 - o) / P); o + k * P <= t1; k++) { const t = o + k * P; if (t > t0) out.push({ mouth: id, t }); }
  }
  return out.sort((a, b) => a.t - b.t);
}

/* ---------------------------------------------------------------------------------------- the shore ---- */
function shoreRaw(z) {
  for (let x = -400; x > -520; x -= 0.25) if (heightAt(x, z) < CURRENT_DEPTH) return x;
  return -460;
}
/** The 1.1 m line along the rise's shore, smoothed over 3 m each way (engine x at z). */
const SHORE = (() => {
  const zs = [], xs = [];
  for (let z = HEADLAND.z[0] - 4; z <= HEADLAND.z[1] + 4; z += 0.5) { zs.push(z); xs.push(shoreRaw(z)); }
  const sm = xs.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 6); j <= Math.min(xs.length - 1, i + 6); j++) { s += xs[j]; n++; } return s / n; });
  return { z0: zs[0], step: 0.5, x: sm };
})();
export function shoreAt(z) {
  const t = (z - SHORE.z0) / SHORE.step, i = Math.max(0, Math.min(SHORE.x.length - 2, Math.floor(t))), u = Math.min(1, Math.max(0, t - i));
  return lerp(SHORE.x[i], SHORE.x[i + 1], u);
}
/** The face's foot line (engine x at z), before its relief. */
export const faceFoot = (z) => shoreAt(z) + HEADLAND.faceOff;

/* ---------------------------------------------------------------------------------------- the caves ---- */
/** Each mouth as a cave: its arch on the face (floor, top, half-width) and how deep it is cut (D). */
export const CAVES = Object.freeze(BOILERS.mouths.map((m) => {
  const C = HEADLAND.cave;
  const floor = m.wet ? C.wetFloor : m.y, top = m.y + m.h + (m.wet ? C.wetOver : C.dryOver), half = m.w / 2 + (m.wet ? 0.4 : 0.1);
  const maxD = m.wet ? C.wetMaxD : C.dryMaxD;
  // the face's foot at the mouth (a wet mouth's opening is cut from there); the deepest the ground inside allows
  // (the dry cave is cut in the upper face, which the shelf brings to the data's own x)
  const fx = m.wet ? faceFoot(m.z) : m.x;
  let D = Math.max(1.5, m.x - fx);
  for (let d = D; d <= maxD + Math.max(0, m.x - fx); d += 0.25) { if (heightAt(fx + d, m.z) > top - C.headroom) break; D = d; }
  return Object.freeze({ id: m.id, x: m.x, z: m.z, y: m.y, wet: m.wet, floor, top, half, D, fx: R(fx) });
}));
const WET = CAVES.filter((c) => c.wet), DRY = CAVES.find((c) => !c.wet);

/** How far into the rock cave c is cut at (z, y), 0..c.D, and its outline's weight (0-1). */
function caveCut(c, z, y) {
  const v = (y - c.floor) / (c.top - c.floor);
  if (v < 0 || v > 1.1) return 0;
  let w = v < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.5) / 0.6) ** 2));
  w *= 1 + 0.12 * (vnoise(y * 1.7 + c.z * 3.1) - 0.5) + 0.06 * (vnoise(y * 4.3 + c.z) - 0.5);
  const r = Math.abs(z - c.z) / c.half / Math.max(w, 1e-3);
  const k = 1 - smooth(0.6, 1.0, r);
  return c.D * Math.pow(k, 0.7);
}

/* ------------------------------------------------------------------------------------ the headland ---- */
/** The blowhole: over the back of mouth-1, on the cap. */
export const BLOWHOLE = (() => { const c = WET[0]; return Object.freeze({ x: c.fx + Math.max(4, c.D - 1.5), z: c.z + 0.6 }); })();

/** One column of the headland's profile at z: its face's numbers. */
function column(z, ground) {
  const H = HEADLAND;
  const xf = faceFoot(z), gF = ground(xf, z);
  const kEnd = smooth(0, H.endM, z - H.z[0]) * smooth(0, H.endM, H.z[1] - z);
  const topRaw = lerp(H.top[0], H.top[1], vnoise(z * 0.06 + 3) * 0.7 + vnoise(z * 0.21) * 0.3);
  let yTop = gF + 0.4 + Math.max(0, topRaw - gF - 0.4) * kEnd;
  // the gully: the top comes down to just over the shelf
  const gk = smooth(H.gully.flat, H.gully.half, Math.abs(z - H.gully.z));
  yTop = lerp(Math.min(yTop, DRY.y + 0.3), yTop, gk);
  // the coves round the wet mouths and the buttresses between them
  let cove = 0;
  for (const c of WET) cove = Math.max(cove, H.cove.d * Math.exp(-(((z - c.z) / H.cove.r) ** 2)));
  const butt = H.buttress.a * (Math.sin((z / H.buttress.p) * Math.PI * 2 + 0.7) * 0.7 + Math.sin(z * 0.23 + 2.1) * 0.3) * (1 - cove / H.cove.d);
  return { z, xf, gF, kEnd, yTop, cove, butt };
}

/** The face's x at height y in a column (no cave). */
function faceX(col, z, y, shelfD = 0) {
  const H = HEADLAND, up = y - col.gF;
  const notch = H.notch.d * smooth(-0.3, 0.6, up) * (1 - smooth(H.notch.h - 0.8, H.notch.h + 0.6, up));
  const colsK = 1 - smooth(H.columns.top - 1, H.columns.top + 0.5, y);
  const p = lerp(H.columns.p[0], H.columns.p[1], vnoise(z * 0.31 + 7));
  const ph = z / p + vnoise(z * 0.11) * 2;
  const flute = H.columns.a * (1 - Math.pow(Math.abs(Math.sin(ph * Math.PI)), 0.6)) * colsK;
  const rough = H.rough * ((vnoise2(z * 0.35, y * 0.3) - 0.5) * 1.4 + (vnoise2(z * 1.1 + 9, y * 0.9) - 0.5) * 0.5);
  // the buttresses stand out (west, -x) and the coves are cut back (east, +x); the face leans back as it rises
  return col.xf + H.batter * Math.max(0, up) + notch - col.butt * smooth(0.5, 3, up) + col.cove * (1 - smooth(6, 12, up)) + flute + rough + shelfD;
}

/**
 * The shelf before the dry cave at z (DF9's walk): from the lower face's top (x0) to the upper face's foot (x1), at
 * height y. Its depth is zero away from the cave.
 */
export function shelfAt(z, ground = heightAt) {
  const c = column(z, ground), d = column(DRY.z, ground);
  const yS = Math.min(DRY.y, c.yTop);
  const max = Math.max(0, DRY.x - faceX(d, DRY.z, Math.min(DRY.y, d.yTop)));
  const x0 = faceX(c, z, yS), depth = max * Math.exp(-(((z - DRY.z) / HEADLAND.shelf.half) ** 2)) * c.kEnd;
  return { x0, x1: x0 + depth, y: yS + 0.06, depth };
}

/** Which scan a point of the headland draws (its band). */
function bandAt(y, z) {
  const B = HEADLAND.bands;
  const yy = y - B.dip * (z - 70) + 0.5 * Math.sin(z * 0.13) + 0.25 * Math.sin(z * 0.41 + 1);
  return yy < B.scoria ? 'basalt' : yy < B.tuff ? 'scoria' : yy < B.ash ? 'tuff' : 'ash';
}

/**
 * Build the headland's geometry (Node and page): positions, normals, colours and an index per scan layer.
 * @param {(x: number, z: number) => number} ground
 */
export function headlandGeometry(ground = heightAt) {
  const H = HEADLAND, [N1, N2, N3, N4] = H.rows, NR = N1 + N2 + N3 + N4 + 1;
  const zs = [];
  for (let z = H.z[0]; z <= H.z[1] + 1e-6; z += H.dz) zs.push(z);
  const NC = zs.length;
  const pos = new Float32Array(NC * NR * 3), col = new Float32Array(NC * NR * 3), dark = new Float32Array(NC * NR), wet = new Uint8Array(NC * NR);
  // the shelf before the dry cave: deep enough that the upper face's foot stands on the dry mouth's line
  const dryCol = column(DRY.z, ground), dryLower = faceX(dryCol, DRY.z, Math.min(DRY.y, dryCol.yTop));
  const shelfMax = Math.max(0, DRY.x - dryLower);
  const C = {};
  for (const k of Object.keys(ROCK)) C[k] = new THREE.Color(ROCK[k]);
  let v = 0;
  for (let i = 0; i < NC; i++) {
    const z = zs[i], c = column(z, ground);
    const shelfD = shelfMax * Math.exp(-(((z - DRY.z) / H.shelf.half) ** 2)) * c.kEnd;
    const yS = Math.min(DRY.y, c.yTop), yB = Math.min(-3, c.gF - 3);
    const put = (x, y, cut = 0, cutMax = 1) => {
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      // colour: the band, wet and dark at the foot, a pale salt line over it, dark inside a cave and the notch
      const b = bandAt(y, z), cc = C[b];
      let k = 0.92 + 0.16 * vnoise2(z * 0.2, y * 0.25);
      const wetTop = c.gF + 1.4 + 1.3 * c.cove / H.cove.d + 0.6 * vnoise(z * 0.17);
      k *= lerp(0.5, 1, smooth(wetTop - 0.5, wetTop + 0.3, y));
      k *= 1 + 0.16 * smooth(wetTop + 0.2, wetTop + 0.6, y) * (1 - smooth(wetTop + 1.0, wetTop + 1.9, y));
      const deep = cut / Math.max(cutMax, 1e-3);
      k *= 1 - 0.78 * smooth(0.12, 0.8, deep);   // (0.9 at 17b6f251: the arch's inside read as flat black)
      col[v * 3] = cc.r * k; col[v * 3 + 1] = cc.g * k; col[v * 3 + 2] = cc.b * k;
      dark[v] = deep;
      // the sea-wet band (WET_BAND): wet and glossy from the waterline to the splash's reach, its top ragged
      const splashTop = c.gF + WET_BAND.over + WET_BAND.cove * c.cove / H.cove.d + WET_BAND.rag * vnoise(z * 0.31 + 4.0);
      wet[v] = Math.round(255 * (1 - smooth(splashTop - WET_BAND.fade, splashTop, y)));
      v++;
    };
    // the foot, buried
    put(c.xf - 0.8, yB);
    // the lower face (the wet caves are cut here)
    let xLast = 0, yLast = 0;
    for (let r = 1; r <= N1; r++) {
      const y = lerp(yB, yS, r / N1);
      let cut = 0, cmax = 1;
      for (const w of WET) { const d = caveCut(w, z, y); if (d > cut) { cut = d; cmax = w.D; } }
      const x = faceX(c, z, y) + cut;
      put(x, y, cut, cmax);
      if (r === N1) { xLast = faceX(c, z, y); yLast = y; }
    }
    // the shelf (from the lower face's top to the upper face's foot)
    for (let r = 1; r <= N2; r++) put(xLast + shelfD * (r / N2), yLast + 0.12 * (r / N2));
    // the upper face (the dry cave is cut here)
    const yU0 = yLast + 0.12;
    let xTop = 0;
    for (let r = 1; r <= N3; r++) {
      const y = lerp(yU0, Math.max(c.yTop, yU0 + 0.01), r / N3);
      const cut = caveCut(DRY, z, y);
      const xb = faceX(c, z, y, shelfD);
      put(xb + cut, y, cut, DRY.D);
      if (r === N3) xTop = xb;
    }
    // the cap: east, climbing gently, broken, until it is buried under the rise's ground
    const yT = Math.max(c.yTop, yU0 + 0.01);
    let L = 2;
    for (; L < H.cap.maxL; L += 0.5) if (ground(xTop + L, z) > yT + H.cap.rise * L + 0.6) break;
    for (let r = 1; r <= N4; r++) {
      const t = r / N4, x = xTop + (L + 2) * t;
      let y = yT + H.cap.rise * (x - xTop) + 0.45 * (vnoise2(x * 0.3, z * 0.3) - 0.5) - 0.25 * t;
      if (r >= N4 - 1) y = Math.min(y, ground(x, z) - H.cap.bury);
      // the blowhole: a pit in the cap
      const bh = Math.hypot(x - BLOWHOLE.x, z - BLOWHOLE.z);
      const pit = smooth(H.blowhole.r, H.blowhole.r * 0.3, bh);
      y -= H.blowhole.d * pit;
      put(x, y, pit, 1);
    }
  }
  // triangles: each to the scan of its centre's band
  const idx = { basalt: [], ash: [], scoria: [], tuff: [] };
  const tri = (a, b, d) => {
    const y = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[d * 3 + 1]) / 3, z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[d * 3 + 2]) / 3;
    idx[bandAt(y, z)].push(a, b, d);
  };
  for (let i = 0; i < NC - 1; i++) for (let r = 0; r < NR - 1; r++) {
    const a = i * NR + r, b = (i + 1) * NR + r, c = i * NR + r + 1, d = (i + 1) * NR + r + 1;
    tri(a, b, c); tri(b, d, c);
  }
  // normals from the whole sheet
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  all.setIndex([...idx.basalt, ...idx.ash, ...idx.scoria, ...idx.tuff]);
  all.computeVertexNormals();
  const N = all.attributes.normal.array, nn = new Int16Array(N.length), cc = new Uint8Array(col.length);
  for (let i = 0; i < N.length; i++) nn[i] = Math.round(Math.max(-1, Math.min(1, N[i])) * 32767);
  for (let i = 0; i < col.length; i++) cc[i] = Math.round(Math.max(0, Math.min(1, col[i])) * 255);
  all.dispose();
  return { pos, normal: nn, color: cc, dark, wet, idx, columns: NC, rows: NR, vertices: NC * NR, shelfMax };
}

/* ------------------------------------------------------------------------------------- the rise's ground ---- */
/** The window of black grit and scree over the beach and the rise, dark inside the caves. */
export const RISE = Object.freeze({ name: 'flank-boilers-ground', x: [-472, -384], z: [34, 110], lift: 0.03, edge: 12 });
function riseWindow() {
  return {
    ...RISE,
    // (fix round, fix 4: down to the waterline, so the sand strip under the headland is the rise's own dark wet grit and
    // its ragged wet top, not a straight orange line; was 0.45-1.0 m)
    up: (x, z, y) => smooth(-0.2, 0.3, y),
    wetY: SWELL.base + WET_BAND.over,
    scree: (x, z) => { const d = x - faceFoot(Math.max(HEADLAND.z[0], Math.min(HEADLAND.z[1], z))); return (1 - smooth(-1, 6, -d)) * (d > -8 ? 1 : 0) * smooth(HEADLAND.z[0] - 6, HEADLAND.z[0] + 4, z) * smooth(HEADLAND.z[1] + 6, HEADLAND.z[1] - 4, z); },
    shade: (x, z, y) => {
      let s = 0;
      for (const c of CAVES) {
        const into = x - (c.wet ? c.fx : c.x), side = Math.abs(z - c.z) / (c.half + 0.6);
        if (into > -1.5 && side < 1.3 && y < c.top) s = Math.max(s, smooth(-1.5, 2.5, into) * (1 - smooth(0.8, 1.3, side)));
      }
      // under the notch at the foot of the face
      const d = faceFoot(Math.max(HEADLAND.z[0], Math.min(HEADLAND.z[1], z))) - x;
      if (z > HEADLAND.z[0] + 4 && z < HEADLAND.z[1] - 4) s = Math.max(s, 0.3 * (1 - smooth(0, 1.6, Math.abs(d + 0.2))));
      return s;
    },
  };
}

/* --------------------------------------------------------------------------------------- the swell ---- */
const SURGE_VERT = /* glsl */ `
attribute vec4 aSw;   // ground height, phase offset (0-1), metres east of the face's foot, funnel (0-1: a wet cave)
uniform float uBoT;
varying vec4 vSw;     // ground height, surge (0-1), metres east of the face, funnel
varying float vBoY;
float boSurge(float ph) { return smoothstep(0.0, ${SWELL.rise.toFixed(3)}, ph) * (1.0 - smoothstep(${SWELL.rise.toFixed(3)}, ${SWELL.drain.toFixed(3)}, ph)); }
`;
const SURGE_FRAG = /* glsl */ `
uniform float uBoT;
varying vec4 vSw;
varying float vBoY;
varying vec3 vBoW;
float boH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float boN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(boH(i), boH(i + vec2(1, 0)), q.x), mix(boH(i + vec2(0, 1)), boH(i + vec2(1, 1)), q.x), q.y); }
float boRough;
float boFoamK;
`;

function surgeMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, transparent: true, depthWrite: false });
  m.name = 'flank-boilers-swell';
  m.onBeforeCompile = (s) => {
    s.uniforms.uBoT = U.uBoT;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${SURGE_VERT}\nvarying vec3 vBoW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  // the phase here: the mouth's (or the shore's) offset; a point nearer the sea is reached earlier (into < 0 there)
  float ph = fract(uBoT / ${SWELL.period.toFixed(2)} - aSw.y - aSw.z / ${SWELL.wave.toFixed(1)});
  float s = boSurge(ph);
  float face = smoothstep(-26.0, -1.0, aSw.z);
  float amp = mix(${SWELL.amp.sea.toFixed(2)}, ${SWELL.amp.face.toFixed(2)}, face) + ${SWELL.amp.cave.toFixed(2)} * aSw.w;
  // a low chop that never stops
  float chop = 0.06 * sin(position.x * 0.9 + uBoT * 1.7) * sin(position.z * 0.7 - uBoT * 1.3);
  // (fix round, the blind judge's fix 5: the surge up a cave read as "an opaque white-blue lump, like ice or plastic":
  // the burst is broken water, its top heaving in lumps a metre or so across while it is up)
  float boil = aSw.w * s * 0.32 * sin(position.x * 1.9 + uBoT * 3.1 + position.z * 0.6) * sin(position.z * 2.3 - uBoT * 2.7);
  transformed.y += amp * s + chop + boil;
  vSw = vec4(aSw.x, s, aSw.z, aSw.w);
  vBoY = transformed.y;
  vBoW = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURGE_FRAG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  // (fix round after the film at 17b6f251: the sheet read as an opaque white cone in mouth-1, "a snow pile", and a solid
  // white ribbon ran along the whole foot. Now the water is see-through and sea-tinted, darker and more opaque only at a
  // grazing look; the foam is broken lace in streaks along the shore, never a solid sheet, and grey-white, not paper white)
  vec2 p = vBoW.xz;
  float depth = vBoY - vSw.x;               // water over the ground here (m)
  float s = vSw.y, intoFace = vSw.z, fun = vSw.w;
  float n1 = boN(p * vec2(0.5, 1.4) + vec2(uBoT * 0.21, -uBoT * 0.13)), n2 = boN(p * 2.7 - vec2(uBoT * 0.37, uBoT * 0.29)), n3 = boN(p * 7.0 + uBoT * 0.5);
  float cells = boN(p * vec2(0.9, 0.35) + vec2(-uBoT * 0.05, uBoT * 0.08));
  // foam: a thin churn at the face's foot; the surge's white riding in over the shallows and up the cave; the swash's edge
  float atFace = exp(-max(0.0, -intoFace) / 1.6);
  float churn = 0.42 * atFace + 0.15 * fun;
  // (director's row 11: at the surge's peak mouth-1's sheet read as a pale wedge, "a snow pile": the ride's white is lace
  // on the surge's front only, not over the whole tongue of water)
  // (step 5, after the film at 79c7511a: in F84-gold the riding lace lay 2-14 m out along the whole face, a pale band with a
  // straight outer edge on the darker sea; it rides the last few metres to the rock only)
  // (fix round, fix 5: the swell bursts WHITE at the mouth and drains back: up a wet cave the ride is foam over most of
  // the surge (more the higher it stands), aerated by the finest noise; it thins to lace as the surge falls)
  float burst = fun * smoothstep(0.35, 0.9, s);
  float ride = s * (smoothstep(-7.0, -1.5, intoFace) * 0.35 + fun * 0.42) + burst * 0.75;
  float edge = (1.0 - smoothstep(0.0, 0.22, depth)) * smoothstep(0.05, 0.35, s + atFace * 0.2);
  float lace = n1 * 0.5 + n2 * 0.33 + n3 * 0.17;
  float f = (churn + ride + edge * 0.5) * (0.2 + lace * 1.1);
  float foam = smoothstep(0.4, 0.74, f) * mix(0.45, 1.0, smoothstep(0.32, 0.68, cells)) * mix(0.85, 0.97, burst);
  // (fix round, fix 1 on F84: "broken foam where the swell hits the cave mouths and the headland foot") white water churned
  // against the face's foot, its own term (not put through the lace above): solid at the rock, breaking into blobs 2-5 m out
  // (step 5: the noise at full strength at any distance laid white slabs over the shallows in F84-gold; it now only breaks
  // the churn's own edge, and nothing is drawn past 9 m from the rock)
  float rockC = 1.3 * exp(-max(0.0, -intoFace) / (1.8 + 1.6 * s)) + 0.2 * s;
  float rockW = rockC + ((n1 - 0.5) * 0.7 + (n2 - 0.5) * 0.4) * smoothstep(0.15, 0.6, rockC);
  foam = max(foam, smoothstep(0.5, 0.6, rockW) * (0.75 + 0.2 * s) * (1.0 - smoothstep(6.0, 9.0, -intoFace)));
  // aerated: small dark holes of clear water through the burst's white
  foam *= 1.0 - 0.45 * burst * smoothstep(0.62, 0.8, n3);
  // the body: sea water standing over ground the still sea does not reach (up the cave's floor, over the beach)
  vec3 nV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float fres = pow(1.0 - abs(dot(normalize(vViewPosition), nV)), 3.0);
  // (only over ground the still sea leaves dry or nearly: at c9ad0861 the body stood over the open sea in F84-gold as a
  // pale wedge with the sheet's straight outer edge)
  // (bo3 fix round, fix 5 on F84-gold: "the smooth pale strip along the beach reads like a road". The body stood over ground
  // down to 0.7 m under the swell's base, where the sea itself already lies as a thin sheet: two waters, the upper one
  // mirroring the bright sky as a smooth pale band. Now only over ground the still sea leaves dry (from 0.12 m up), so the
  // sea's own surf and lace show through)
  float body = smoothstep(0.02, 0.4, depth) * smoothstep(0.5, 0.75, vBoY) * smoothstep(0.12, 0.4, vSw.x) * (0.3 + 0.38 * fres);
  float a = foam + body * (1.0 - foam);
  // the sheet fades out well inside its own edges (west and both ends), so no straight edge is ever drawn
  a *= smoothstep(-16.0, -7.0, intoFace) * smoothstep(${(HEADLAND.z[0] - 6).toFixed(1)}, ${(HEADLAND.z[0] + 2).toFixed(1)}, p.y) * smoothstep(${(HEADLAND.z[1] + 6).toFixed(1)}, ${(HEADLAND.z[1] - 2).toFixed(1)}, p.y);
  if (a < 0.02 || depth < 0.0) discard;
  // the body is the sea's own deep blue-green (src/world/water.js), a little paler where it is thin over the sand
  vec3 bodyCol = vec3(0.010, 0.072, 0.082) * (0.8 + 0.4 * n1) + vec3(0.016, 0.04, 0.036) * smoothstep(0.6, 0.0, depth);
  boFoamK = foam / max(a, 1e-3);
  // foam grey-white as it lies on the shallows, near white in the burst (0.52 at a13932d9: the burst read as a grey smudge)
  diffuseColor.rgb = mix(bodyCol, mix(vec3(0.55, 0.58, 0.59), vec3(0.8, 0.82, 0.82), burst) * (0.84 + 0.16 * n3), boFoamK);
  diffuseColor.a = a;
  boRough = mix(0.2, 0.85, boFoamK);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = boRough;')
      // (director's row 11: the flat sheet mirrored the bright sky whole at a grazing look, a pale band along the foot)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= mix(0.32, 0.8, boFoamK);');
  };
  m.customProgramCacheKey = () => 'cal-flank-boilers-swell-9';
  return m;
}

function buildSwell(ground, U) {
  const x0 = -474, x1 = -428, z0 = HEADLAND.z[0] - 6, z1 = HEADLAND.z[1] + 6, step = 1.0;
  const NX = Math.round((x1 - x0) / step) + 1, NZ = Math.round((z1 - z0) / step) + 1;
  const pos = new Float32Array(NX * NZ * 3), sw = new Float32Array(NX * NZ * 4);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const q = j * NX + i, x = x0 + i * step, z = z0 + j * step;
    pos[q * 3] = x; pos[q * 3 + 1] = SWELL.base; pos[q * 3 + 2] = z;
    const into = x - faceFoot(Math.max(HEADLAND.z[0], Math.min(HEADLAND.z[1], z)));
    // the phase offset: each wet mouth's near it (weighted), elsewhere a slow drift along the shore
    let wsum = 0.05, off = 0.05 * ((z * 0.013) % 1);
    let fun = 0;
    for (const c of WET) {
      const w = Math.exp(-(((z - c.z) / 7) ** 2));
      off += w * SWELL.offsets[c.id]; wsum += w;
      const side = Math.abs(z - c.z) / (c.half + 0.5);
      // only inside the mouth, between the cave's walls (at 17b6f251 it began 6 m out on the beach: a cone on the sand)
      if (into > -2) fun = Math.max(fun, (1 - smooth(0.6, 1.1, side)) * smooth(-1.5, 1.5, into) * (1 - smooth(c.D - 1, c.D + 1, into)));
    }
    sw[q * 4] = ground(x, z); sw[q * 4 + 1] = off / wsum; sw[q * 4 + 2] = into; sw[q * 4 + 3] = fun;
  }
  const idx = [];
  const reach = (q) => sw[q * 4] < SWELL.base + SWELL.amp.face + SWELL.amp.cave * sw[q * 4 + 3] + 0.3 && (sw[q * 4 + 2] < 0.5 || sw[q * 4 + 3] > 0.02);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i, b = (j + 1) * NX + i, c = (j + 1) * NX + i + 1, d = j * NX + i + 1;
    // only where the swell can reach, and not under the sea far out (the sea's own surface is there)
    if (!(reach(a) || reach(b) || reach(c) || reach(d))) continue;
    if (Math.max(sw[a * 4 + 2], sw[c * 4 + 2]) < -40) continue;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nrm = new Float32Array(NX * NZ * 3); for (let q = 0; q < NX * NZ; q++) nrm[q * 3 + 1] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aSw', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 5;
  const mat = surgeMaterial(U);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'flank-boilers-swell';
  mesh.renderOrder = 2; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return { mesh, bytes: pos.byteLength + sw.byteLength + nrm.byteLength + idx.length * 4, triangles: idx.length / 3 };
}

/* --------------------------------------------------------------------------------------- the spray ---- */
function sprayMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false });
  m.name = 'flank-boilers-spray';
  m.onBeforeCompile = (s) => {
    s.uniforms.uBoT = U.uBoT;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 iO;   // origin (x, y, z), kind (0 mouth, 1 blowhole, 2 haze)
attribute vec4 iV;   // velocity (x, y, z), seed
attribute vec4 iP;   // the mouth's offset in the period, delay (s), life (s), size (m)
uniform float uBoT;
varying vec3 vSp;    // corner (-1..1, -1..1), opacity
float boSurge(float ph) { return smoothstep(0.0, ${SWELL.rise.toFixed(3)}, ph) * (1.0 - smoothstep(${SWELL.rise.toFixed(3)}, ${SWELL.drain.toFixed(3)}, ph)); }`)
      .replace('#include <project_vertex>', `
float P = ${SWELL.period.toFixed(2)};
float age;
if (iO.w > 1.5) age = fract(uBoT / iP.z + iV.w) * iP.z;                           // the haze: always there, each puff on its own cycle
else age = (fract(uBoT / P - iP.x - ${SWELL.rise.toFixed(3)} + 1.0) * P) - iP.y;    // after the boom
float life = iP.z, t = clamp(age / life, 0.0, 1.0);
float alive = step(0.0, age) * step(age, life);
vec3 v = iV.xyz;
// drag and gravity on the spray; the haze only drifts
float dragT = iO.w > 1.5 ? age : (1.0 - exp(-1.4 * age)) / 1.4;
vec3 c = iO.xyz + v * dragT + vec3(0.0, iO.w > 1.5 ? 0.0 : -2.2 * age * age, 0.0);
float size = iP.w * mix(0.45, 1.0, sqrt(t)) * alive;
float op = iO.w > 1.5 ? ${SPRAY.opacity[2].toFixed(2)} * sin(t * 3.14159) : (iO.w > 0.5 ? ${SPRAY.opacity[1].toFixed(2)} : ${SPRAY.opacity[0].toFixed(2)}) * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.35, 1.0, t));
vec4 mvPosition = viewMatrix * vec4(c, 1.0);
mvPosition.xy += position.xy * size;
vSp = vec3(position.xy * 2.0, op * alive);
gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSp;
float spH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float spN(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q);
  return mix(mix(spH(i), spH(i + vec2(1, 0)), q.x), mix(spH(i + vec2(0, 1)), spH(i + vec2(1, 1)), q.x), q.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float r2 = dot(vSp.xy, vSp.xy);
  float torn = spN(vSp.xy * 2.3) * 0.6 + spN(vSp.xy * 5.1 + 3.0) * 0.4;
  // wisps torn at the edge, thin in the middle (not a cotton ball). (After the film at d8dc9d85: torn into hard holes, the
  // white puffs showed dark speckles like faces; the tearing now thins the edge softly and never punches the core)
  float a = vSp.z * pow(max(0.0, 1.0 - r2), 2.0) * mix(smoothstep(0.35, 0.85, torn + (1.0 - r2) * 0.25), 1.0, smoothstep(0.55, 0.05, r2) * 0.7);
  if (a < 0.01) discard;
  diffuseColor.rgb = vec3(0.93, 0.95, 0.96);
  diffuseColor.a = a;
}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize(vec3(vSp.xy * 0.35, 1.0));`)
      // spray is water in droplets: it lets the sun through, brightest looking toward the sun (a forward lobe), and some of
      // the sun's light scatters out of it whichever way it is seen (a wrap), so it is never a grey cloud in shade
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = directionalLights[0].direction;
  float fwd = pow(max(0.0, dot(normalize(-vViewPosition), sunV)), 5.0);
  reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * (${SPRAY_LIGHT.wrap.toFixed(2)} + ${SPRAY_LIGHT.forward.toFixed(2)} * fwd) * RECIPROCAL_PI;
}
#endif`);
  };
  m.customProgramCacheKey = () => 'cal-flank-boilers-spray-4';
  return m;
}

function buildSpray(ground, U) {
  const list = [];
  let seed = 1;
  const rnd = () => hash(seed++ * 1.618);
  for (const c of WET) {
    for (let i = 0; i < SPRAY.mouth; i++) {
      const y = Math.max(c.y, 0.5) + rnd() * 3.2, z = c.z + (rnd() - 0.5) * c.half * 1.4;
      list.push([c.fx - 0.6, y, z, 0, -(3.5 + rnd() * 6), 2.5 + rnd() * 6, (rnd() - 0.5) * 4, rnd(), SWELL.offsets[c.id], rnd() * 0.3, SPRAY.life[0] * (0.7 + 0.5 * rnd()), (2.4 + rnd() * 2.6) * SPRAY.size]);
    }
  }
  const bh = { x: BLOWHOLE.x, z: BLOWHOLE.z };
  for (let i = 0; i < SPRAY.jet; i++) {
    list.push([bh.x + (rnd() - 0.5) * 0.8, 0, bh.z + (rnd() - 0.5) * 0.8, 1, (rnd() - 0.5) * 2.4, 8 + rnd() * 8, (rnd() - 0.5) * 2.4, rnd(), SWELL.offsets[WET[0].id], 0.15 + rnd() * 0.3, SPRAY.life[1] * (0.7 + 0.5 * rnd()), (1.6 + rnd() * 2.4) * SPRAY.size]);
  }
  for (let i = 0; i < SPRAY.haze; i++) {
    const z = HEADLAND.z[0] + 8 + rnd() * (HEADLAND.z[1] - HEADLAND.z[0] - 16), x = faceFoot(z) - 1 - rnd() * 6;
    list.push([x, Math.max(ground(x, z), SWELL.base) + 0.8 + rnd() * 1.5, z, 2, -0.3 - rnd() * 0.5, 0.15 + rnd() * 0.3, (rnd() - 0.5) * 0.4, rnd(), 0, 0, 7 + rnd() * 6, 5 + rnd() * 4]);
  }
  const n = list.length;
  const iO = new Float32Array(n * 4), iV = new Float32Array(n * 4), iP = new Float32Array(n * 4);
  list.forEach((p, k) => { iO.set(p.slice(0, 4), k * 4); iV.set(p.slice(4, 8), k * 4); iP.set(p.slice(8, 12), k * 4); });
  return { iO, iV, iP, n };
}

/* --------------------------------------------------------------------------- the island's reef stones ---- */
/**
 * The island's own reef boulders (src/world/vegetation.js 'rocks-basalt', one instanced draw) were scattered before the
 * headland stood here: at 17b6f251 grey round stones sat inside mouth-2 and against the face (F84). Those standing on or
 * inside the headland's foot are hidden (scale 0) while the look is up; the reef out in the surf stays.
 * @returns {{ hidden: number, undo: () => void }}
 */
export function hideReefStones(scene) {
  const meshes = [];
  scene?.traverse?.((o) => { if (o.isInstancedMesh && o.name === 'rocks-basalt') meshes.push(o); });
  const m4 = new THREE.Matrix4(), w = new THREE.Matrix4(), p = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const keep = [];
  let hidden = 0;
  for (const mesh of meshes) {
    mesh.updateMatrixWorld(true);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m4);
      p.setFromMatrixPosition(w.multiplyMatrices(mesh.matrixWorld, m4));
      if (p.z < HEADLAND.z[0] - 3 || p.z > HEADLAND.z[1] + 3 || p.x > -400) continue;
      if (p.x < faceFoot(Math.max(HEADLAND.z[0], Math.min(HEADLAND.z[1], p.z))) - 2.5) continue;
      keep.push([mesh, i, m4.clone()]);
      mesh.setMatrixAt(i, zero); hidden++;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    hidden,
    undo() { for (const [mesh, i, m] of keep) { mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; } keep.length = 0; },
  };
}

/* ------------------------------------------------------------------------------------------ the build ---- */
/** The clock the swell reads (s): the frozen hour (a gate frame), else the engine's simulation time. */
export function boilersClock(ctx) {
  const env = ctx?.environment;
  if (!env || env.timeFrozen || !Number.isFinite(ctx?.engine?.simTime)) return (Number(env?.time) || 0) * ((env?.dayLengthSeconds || 1800) / 24);
  return ctx.engine.simTime;
}

/**
 * @param {object} ctx  the game's context (scene, terrain, environment, engine, events, game)
 * @param {{ strataA: THREE.Texture, strataN: THREE.Texture, groundA: THREE.Texture, groundN: THREE.Texture }} tex
 */
export function buildBoilers(ctx, tex) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : heightAt;
  const group = new THREE.Group(); group.name = 'flank-boilers';
  const U = { uBoT: { value: boilersClock(ctx) } };
  const own = [];
  // the headland: one vertex set, an index per scan
  const G = headlandGeometry(ground);
  const aPos = new THREE.BufferAttribute(G.pos, 3), aNrm = new THREE.BufferAttribute(G.normal, 3, true), aCol = new THREE.BufferAttribute(G.color, 3, true);
  const aWet = new THREE.BufferAttribute(G.wet, 1, true);
  const rock = [];
  let rockTris = 0;
  for (const b of ['basalt', 'scoria', 'tuff', 'ash']) {
    if (!G.idx[b].length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', aPos); g.setAttribute('normal', aNrm); g.setAttribute('color', aCol); g.setAttribute('aFlWet', aWet);
    g.setIndex(new THREE.BufferAttribute(G.vertices < 65536 ? Uint16Array.from(G.idx[b]) : Uint32Array.from(G.idx[b]), 1));
    g.computeBoundingSphere();
    const m = strataMaterial(tex, LAYER[b], { capDark: false, wet: WET_BAND });
    m.name = `flank-boilers-${b}`;
    const mesh = new THREE.Mesh(g, m);
    mesh.name = `flank-boilers-${b}`; mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); rock.push(mesh); own.push(g, m);
    rockTris += G.idx[b].length / 3;
  }
  const idxBytes = rock.reduce((s, m) => s + m.geometry.index.array.byteLength, 0);
  // DF9: the headland is solid. Each rock draw is a collider of the kind she stands on ('landmark': the face blocks her,
  // the cap and the shelf are floors she walks), so the caves are entered between their walls and the dry cave is
  // reached down the gully and along the shelf
  const colliders = [];
  if (ctx.collision?.register) for (const m of rock) { m.updateMatrixWorld(true); const id = ctx.collision.register({ kind: 'landmark', object: m, blocking: true, occluder: true }); if (id >= 0) colliders.push(id); }
  // the rise's ground
  const rise = buildBenchGround(ctx, tex, { win: riseWindow() });
  group.add(rise.mesh);
  // the swell
  const sw = buildSwell(ground, U);
  group.add(sw.mesh); own.push(sw.mesh.geometry, sw.mesh.material);
  // the spray (the blowhole's puffs start on the cap's pit)
  const sp = buildSpray(ground, U);
  const capY = (() => {
    // the pit's floor: the lowest headland point within 0.5 m of the blowhole
    let lo = Infinity;
    for (let q = 0; q < G.vertices; q++) { const dx = G.pos[q * 3] - BLOWHOLE.x, dz = G.pos[q * 3 + 2] - BLOWHOLE.z; if (dx * dx + dz * dz < 0.36) lo = Math.min(lo, G.pos[q * 3 + 1]); }
    return Number.isFinite(lo) ? lo : 14;
  })();
  for (let k = 0; k < sp.n; k++) if (sp.iO[k * 4 + 3] > 0.5 && sp.iO[k * 4 + 3] < 1.5) sp.iO[k * 4 + 1] = capY + 0.2;
  const quad = new THREE.PlaneGeometry(1, 1);
  const ig = new THREE.InstancedBufferGeometry();
  ig.index = quad.index; ig.setAttribute('position', quad.attributes.position); ig.setAttribute('normal', quad.attributes.normal); ig.setAttribute('uv', quad.attributes.uv);
  ig.setAttribute('iO', new THREE.InstancedBufferAttribute(sp.iO, 4));
  ig.setAttribute('iV', new THREE.InstancedBufferAttribute(sp.iV, 4));
  ig.setAttribute('iP', new THREE.InstancedBufferAttribute(sp.iP, 4));
  ig.instanceCount = sp.n;
  ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(-448, 10, 72), 45);
  const spMat = sprayMaterial(U);
  const spray = new THREE.Mesh(ig, spMat);
  spray.name = 'flank-boilers-spray'; spray.frustumCulled = true; spray.renderOrder = 3; spray.castShadow = false; spray.receiveShadow = false;
  spray.raycast = () => {};
  group.add(spray); own.push(ig, quad, spMat);
  // the clock: set before each draw that needs it (no per-frame work when nothing of it is drawn)
  const tick = () => { U.uBoT.value = boilersClock(ctx); };
  sw.mesh.onBeforeRender = tick;
  spray.onBeforeRender = tick;
  // the boom: a game system, on the same clock
  let last = null;
  const system = {
    name: 'flank-boilers',
    update() {
      const t = boilersClock(ctx);
      if (last != null && t > last && t - last < 5) for (const b of boomTimes(last, t)) ctx.events?.emit?.('boilers:boom', { mouth: b.mouth, t: b.t });
      last = t;
    },
  };
  ctx.game?.systems?.push(system);
  const reef = hideReefStones(ctx.scene);
  // the sea's own white water against the headland's foot (water.js ROCK SURF; M4 build-out 3 fix round, fix 1 on F84):
  // over the headland's length (its west edge far out to sea, so the surf is bounded by its own distance from the shore and
  // no box edge is drawn across the water: step 5, a seam 12 m west of F84-gold's lens), cleared when the look is taken down
  const water = ctx.terrain?.water ?? ctx.water;
  const unSurf = water?.setRockSurf?.(-560, HEADLAND.z[0] + 2, -436, HEADLAND.z[1] + 2) ?? (() => {});
  const bytes = G.pos.byteLength + G.normal.byteLength + G.color.byteLength + G.wet.byteLength + idxBytes + rise.stats.bytes + sw.bytes + sp.iO.byteLength * 3 + quad.attributes.position.array.byteLength * 3;
  return {
    group, caves: CAVES, system, rock, rise, swell: sw.mesh, spray,
    materials: [...rock.map((m) => m.material), rise.material, sw.mesh.material, spMat],
    stats: { vertices: G.vertices, triangles: rockTris + rise.stats.triangles + sw.triangles + sp.n * 2, rockTriangles: rockTris, draws: rock.length + 3, puffs: sp.n, reefHidden: reef.hidden, shelfM: R(G.shelfMax), caveDepthM: CAVES.map((c) => R(c.D)), bytes },
    update: tick,
    colliders,
    dispose() {
      if (ctx.game?.systems) { const i = ctx.game.systems.indexOf(system); if (i >= 0) ctx.game.systems.splice(i, 1); }
      for (const id of colliders) ctx.collision?.unregister?.(id);
      reef.undo();
      unSurf();
      group.removeFromParent();
      rise.dispose();
      for (const o of own) o.dispose();
    },
  };
}
