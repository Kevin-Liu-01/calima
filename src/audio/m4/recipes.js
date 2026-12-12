/**
 * THE NORTH'S SOUNDS (Milestone 4, area H; M4-BRIEFS §11 AU7): the squall's rain and gusts, the Cloudline's drip, the
 * Fog Harp's five cables and an untuned cable's beat, and her steps on the new ground (laurel leaf litter, and the splash
 * a step makes on wet rock or sand). Synthesized here from noise, resonances and partials: no recording, no third-party
 * audio. Same contract as ../m3/recipes.js: `(seed) => Float32Array` (mono) or `[L, R]` (stereo beds).
 */
import { rng, buf, pink, brown, white, biquad, lp, hp, shape, ad, mixIn, gain, fades, loopify, grains, wander, SR } from '../slice/dsp.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;

/* ------------------------------------------------------------------------------------------------------------------ */
/* the weather                                                                                                         */
/* ------------------------------------------------------------------------------------------------------------------ */

/** One channel of rain: the wash (a broad hiss that breathes with the gusts), a carpet of drops on leaves and rock, and
 *  the low drum of heavy water on the ground. `sec` long plus a tail for the loop's crossfade. */
function rainChannel(sec, r) {
  const ext = sec + 0.6, o = buf(ext), w = wander(ext, r, 0.25);
  // the wash: pink noise, its top lifted, breathing with a slow gust curve
  const wash = pink(ext, r); hp(wash, 380, 0.6); biquad(wash, 'highshelf', 5200, 0.7, 4);
  for (let i = 0; i < wash.length; i++) wash[i] *= 0.55 + 0.45 * w(i / SR);
  mixIn(o, wash, 0, 0.55);
  // drops: thousands of tiny resonant ticks (leaves high, rock lower), denser in the gusts
  for (const [f, n, d, a] of [[5200, 2600, 0.0012, 0.16], [2600, 1400, 0.002, 0.14], [1200, 500, 0.003, 0.12]]) {
    const g = grains(ext, r, { count: Math.round(n * ext / 8), span: ext, f, spread: 0.45, decay: d, amp: a, env: (u) => 0.45 + 0.55 * w(u * ext) });
    mixIn(o, g);
  }
  // the ground's drum: brown noise, low, slow
  const low = brown(ext, r); lp(low, 220, 0.7);
  for (let i = 0; i < low.length; i++) low[i] *= 0.6 + 0.4 * w(i / SR + 1.7);
  mixIn(o, low, 0, 0.5);
  return loopify(o, sec, 0.5);
}

/** The squall's rain (stereo loop, 8 s): the wash, the drops, the ground's drum; the two sides decorrelated. */
const rain = (seed) => { const sec = 8; return [rainChannel(sec, rng(seed)), rainChannel(sec, rng(seed ^ 0x5bd1e995))]; };

/** One channel of drip: the canopy letting go of the water after rain and in the fog bank. Sparse, each drop a small
 *  pitched plink (a falling bubble's chirp up) or a soft tap on a leaf, a few landing in a pool. */
function dripChannel(sec, r) {
  const ext = sec + 0.5, o = buf(ext);
  const n = Math.round(ext * 5.5);
  for (let i = 0; i < n; i++) {
    const t = r() * (ext - 0.3), kind = r();
    if (kind < 0.45) {
      // the plink: a sine whose pitch climbs fast (a drop into water), short
      const f0 = 900 + r() * 1300, f1 = f0 * (1.6 + r() * 0.6), L = 0.06 + r() * 0.05, s = buf(L);
      let ph = 0;
      for (let k = 0; k < s.length; k++) { const u = k / s.length; ph += TAU * lerp(f0, f1, Math.sqrt(u)) / SR; s[k] = Math.sin(ph) * Math.exp(-u * 5); }
      mixIn(o, s, t, (0.2 + 0.4 * r()) * (r() < 0.25 ? 1.6 : 1));
    } else {
      // the tap: a drop on a laurel leaf, a brief bright click
      const s = grains(0.05, r, { count: 1 + (r() * 3) | 0, span: 0.01, f: 2800 + r() * 2400, spread: 0.3, decay: 0.0015, amp: 0.5 });
      mixIn(o, s, t, 0.5 + 0.5 * r());
    }
  }
  // the bank's own hush under it: very soft, high
  const air = white(ext, r); hp(air, 3000, 0.5); lp(air, 9000, 0.5); mixIn(o, air, 0, 0.012);
  return loopify(o, sec, 0.4);
}

/** The forest's drip (stereo loop, 8 s). */
const drip = (seed) => { const sec = 8; return [dripChannel(sec, rng(seed)), dripChannel(sec, rng(seed ^ 0x2f6b1e37))]; };

/** A squall's gust (mono, 4.5 s): the wind rising through the laurels and the Harp's frame, a whistle on top, falling
 *  away; the rain hissing harder under it. */
const gust = (seed) => {
  const r = rng(seed), sec = 4.5, o = buf(sec), w = wander(sec, r, 1.2);
  const env = (t) => { const u = t / sec; return Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 1.6); };
  const roar = pink(sec, r);
  // a band that climbs with the gust and falls back (the filter re-solved along the sound: one filter, no seams)
  biquad(roar, 'bp', (u) => 380 + 900 * env(u * sec) + 200 * w(u * sec), 0.8);
  for (let i = 0; i < roar.length; i++) roar[i] *= env(i / SR) * (0.8 + 0.2 * w(i / SR));
  mixIn(o, roar, 0, 1.4);
  const low = brown(sec, r); lp(low, 160, 0.7);
  for (let i = 0; i < low.length; i++) low[i] *= env(i / SR);
  mixIn(o, low, 0, 1.0);
  // the whistle: a thin resonance in the cables and the frame, gliding
  const wh = white(sec, r);
  biquad(wh, 'bp', (u) => 1500 + 700 * env(u * sec) + 300 * w(u * sec + 2), 14);
  for (let i = 0; i < wh.length; i++) wh[i] *= Math.pow(env(i / SR), 2.2);
  mixIn(o, wh, 0, 0.5);
  return fades(o, 0.05, 0.4);
};

/* ------------------------------------------------------------------------------------------------------------------ */
/* the Fog Harp                                                                                                        */
/* ------------------------------------------------------------------------------------------------------------------ */

/** The Harp's base: the lowest cable tuned (A2). Its five cables are tuned to 0, 200, 400, 700 and 900 cents over it
 *  (src/world/sites/fogharp-layout.js WINCHES target): A, B, C sharp, E, F sharp, a pentatonic the Fogcatchers whistle. */
export const HARP_BASE_HZ = 110;
export const HARP_CENTS = Object.freeze([0, 200, 400, 700, 900]);

/** A bronze cable humming in the fog wind (mono loop, 6 s) at `f`: a fundamental and its overtones, each swelling on
 *  its own as the wind's eddies catch it (an aeolian cable sings its upper partials more than its root), a breath of
 *  air along it, and a slow shimmer between two near copies (the cable's two planes of swing). */
function cable(f, seed, sec = 6) {
  const r = rng(seed), ext = sec + 0.8, o = buf(ext);
  const parts = [[1, 0.55], [2, 0.8], [3, 0.6], [4, 0.42], [5, 0.3], [6, 0.18], [8, 0.08]];
  for (const [h, a] of parts) {
    const w = wander(ext, r, 0.35 + 0.15 * h), fr = f * h * (1 + (r() - 0.5) * 0.0015);
    for (const det of [0, 0.35 + r() * 0.3]) {
      let ph = r() * TAU;
      for (let i = 0; i < o.length; i++) {
        ph += TAU * (fr + det) / SR;
        o[i] += Math.sin(ph) * a * 0.5 * Math.pow(w(i / SR), 1.5);
      }
    }
  }
  const air = pink(ext, r); biquad(air, 'bp', f * 4, 3); mixIn(o, air, 0, 0.05);
  return loopify(o, sec, 0.8);
}

const note = (k) => (seed) => cable(HARP_BASE_HZ * Math.pow(2, HARP_CENTS[k] / 1200), seed);

/** An untuned cable (mono loop, 4 s): the cable a little off its note against its own echo in the frame, so its tone
 *  beats (3.4 Hz, then 5.1 Hz): the sound of "not yet". Played at the cable's place while it is off its target. */
const beat = (seed) => {
  const r = rng(seed), sec = 4, ext = sec + 0.5, o = buf(ext), f = HARP_BASE_HZ * Math.pow(2, 300 / 1200);
  for (const [h, a] of [[1, 0.6], [2, 0.7], [3, 0.4], [4, 0.2]]) {
    let p1 = r() * TAU, p2 = r() * TAU;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR, d = 3.4 + 1.7 * (0.5 - 0.5 * Math.cos(TAU * t / sec));
      p1 += TAU * f * h / SR; p2 += TAU * (f * h + d) / SR;
      o[i] += (Math.sin(p1) + Math.sin(p2)) * a * 0.35;
    }
  }
  return loopify(o, sec, 0.5);
};

/* ------------------------------------------------------------------------------------------------------------------ */
/* her steps on the new ground                                                                                         */
/* ------------------------------------------------------------------------------------------------------------------ */

/** A step in laurel leaf litter: a soft heel into damp leaves, a crisp rustle and a twig's tick on top. */
const leaf = (seed) => {
  const r = rng(seed), sec = 0.42, o = buf(sec);
  const heel = brown(0.12, r); lp(heel, 260, 0.8); shape(heel, ad(0.006, 0.03)); mixIn(o, heel, 0, 1.6);
  const rus = pink(0.32, r); hp(rus, 900, 0.7); biquad(rus, 'bp', 2600 + r() * 900, 0.9); shape(rus, ad(0.01, 0.07)); mixIn(o, rus, 0.01, 1.1);
  mixIn(o, grains(sec, r, { count: 26, span: 0.16, at: 0.01, f: 3400, spread: 0.55, decay: 0.0016, amp: 0.32 }));
  if (r() < 0.6) mixIn(o, grains(0.08, r, { count: 2, span: 0.02, f: 1900 + r() * 700, spread: 0.2, decay: 0.004, amp: 0.5 }), 0.05 + r() * 0.06);
  return fades(o, 0.001, 0.08);
};

/** The splash a step makes on wet rock or sand (layered over the ground's own step): a slap of water and a scatter of
 *  drops. */
const wet = (seed) => {
  const r = rng(seed), sec = 0.45, o = buf(sec);
  const slap = white(0.12, r); biquad(slap, 'bp', 1400 + r() * 600, 0.9); shape(slap, ad(0.002, 0.025)); mixIn(o, slap, 0, 1.2);
  // a falling sweep: water squeezed out from under the sole
  const sw = white(0.2, r);
  biquad(sw, 'bp', (u) => lerp(2400, 700, u), 3);
  shape(sw, ad(0.005, 0.05)); mixIn(o, sw, 0.01, 1.0);
  mixIn(o, grains(sec, r, { count: 14, span: 0.18, at: 0.02, f: 2600, spread: 0.5, decay: 0.002, amp: 0.35 }));
  return fades(o, 0.001, 0.08);
};

export const WEATHER = Object.freeze({ rain, drip, gust });
export const HARP = Object.freeze({ note1: note(0), note2: note(1), note3: note(2), note4: note(3), note5: note(4), beat });
export const FOOT4 = Object.freeze({ leaf, wet });
export const GROUPS = Object.freeze({ WEATHER, HARP, FOOT4 });
