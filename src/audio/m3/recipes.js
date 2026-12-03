/**
 * HOUR TWO'S OTHER SOUNDS (Milestone 3, area H, row AU5): the Survey Kite's sailcloth, the line-posts' cloth, the Kiln
 * Yards' wellheads, a shell's impact. These are cloth, air, steam and ground, so they are ordinary recipes and not
 * Instrument voices (the voices are data: ./voices.js). Same contract as ../m2/recipes.js: `(seed) => Float32Array`.
 */
import { rng, len, buf, white, pink, brown, biquad, lp, hp, shape, ad, mixIn, gain, fades, loopify, grains, wander } from '../slice/dsp.js';
import { kit } from '../slice/recipes.js';

const { thump, burst, whoosh, metal, wood } = kit;
const lerp = (a, b, k) => a + (b - a) * k;

/** Cloth snapping: `n` soft slaps over `span` s, each a short band of noise with a low thud under it. */
function slaps(sec, r, { n = 8, span = sec, f = 900, d = 0.05, amp = 1, at = 0, grow = 0 } = {}) {
  const o = buf(sec);
  for (let i = 0; i < n; i++) {
    const t = at + (i + r() * 0.7) / n * span, L = Math.min(sec - t, 0.3);
    if (L < 0.02) continue;
    const g = (0.5 + 0.5 * r()) * lerp(1, 1 + grow, i / n);
    const s = pink(L, r); biquad(s, 'bp', f * (0.75 + 0.5 * r()), 0.9); shape(s, ad(0.003, d * (0.7 + 0.6 * r())));
    mixIn(o, s, t, g * 3);
    const b = brown(L, r); lp(b, 240, 0.7); shape(b, ad(0.004, d)); mixIn(o, b, t, g * 1.2);
  }
  return gain(o, amp);
}

export const KITE = {
  /** The roll comes open: ties slip, cane ribs click out one after another, the two cells fill with a deep snap. */
  open: (seed) => {
    const r = rng(seed), sec = 1.1;
    const o = whoosh(0.5, r, (k) => lerp(500, 1400, k), 0.9, 0.5);
    const out = buf(sec); mixIn(out, o);
    for (let i = 0; i < 6; i++) mixIn(out, wood(0.2, r, 900 + r() * 500, 0.03), 0.08 + i * 0.06, 0.45);
    mixIn(out, slaps(sec, r, { n: 3, span: 0.2, at: 0.05, f: 1400, d: 0.03, amp: 0.6 }));
    const snap = brown(0.5, r); lp(snap, 320, 0.8); shape(snap, ad(0.004, 0.09)); mixIn(out, snap, 0.48, 3.4);
    const cr = pink(0.4, r); biquad(cr, 'bp', 1100, 0.7); shape(cr, ad(0.002, 0.06)); mixIn(out, cr, 0.48, 3);
    mixIn(out, slaps(sec, r, { n: 4, span: 0.45, at: 0.6, f: 800, amp: 0.5 }));
    return fades(out, 0.001, 0.12);
  },
  /** Folded: the cells spill, the cloth runs down the canes, the bundle is gathered. */
  fold: (seed) => {
    const r = rng(seed), sec = 0.9, o = buf(sec);
    mixIn(o, slaps(sec, r, { n: 7, span: 0.55, f: 1000, d: 0.04 }));
    mixIn(o, whoosh(0.6, r, (k) => lerp(1200, 400, k), 0.9, 0.6));
    for (let i = 0; i < 5; i++) mixIn(o, wood(0.2, r, 800 + r() * 400, 0.03), 0.25 + i * 0.07, 0.4);
    return fades(o, 0.001, 0.1);
  },
  /** Landed: two feet, then the frame settles. */
  land: (seed) => {
    const r = rng(seed), sec = 0.9, o = thump(sec, r, 100, 52, 0.07, 1);
    mixIn(o, thump(0.5, r, 92, 52, 0.06, 0.8), 0.13);
    mixIn(o, grains(sec, r, { count: 70, span: 0.25, f: 3200, spread: 0.6, decay: 0.002, amp: 0.4 }));
    for (let i = 0; i < 4; i++) mixIn(o, wood(0.25, r, 620 + r() * 400, 0.04), 0.08 + i * 0.07, 0.4);
    mixIn(o, slaps(sec, r, { n: 4, span: 0.5, at: 0.1, f: 850, amp: 0.7 }));
    return fades(o, 0.001, 0.12);
  },
  /** The sail in flight (loop): taut cloth drumming its edge. Its level and speed follow the air over it. */
  luff: (seed) => {
    const r = rng(seed), sec = 4, ext = 4.4, o = buf(ext), w = wander(ext, r, 1.2);
    for (let t = 0; t < ext - 0.1; t += 0.075 + 0.05 * r()) {
      const s = pink(0.16, r); biquad(s, 'bp', 520 + 520 * w(t), 1); shape(s, ad(0.004, 0.03)); mixIn(o, s, t, 1.6 * (0.35 + 0.65 * w(t)));
    }
    const hum = brown(ext, r); biquad(hum, 'bp', 150, 1.6); mixIn(o, hum, 0, 1.6);
    return loopify(o, sec, 0.4);
  },
  /** The air past her (loop). */
  air: (seed) => {
    const r = rng(seed), sec = 6, ext = 6.6, w = wander(ext, r, 0.5);
    const n = pink(ext, r); biquad(n, 'bp', (k) => 420 + 500 * w(k * ext), 0.6); shape(n, (t) => 0.6 + 0.4 * w(t));
    const h = white(ext, r); hp(h, 2600, 0.7); lp(h, 7000, 0.7); mixIn(n, h, 0, 0.07);
    return loopify(gain(n, 1.4), sec, 0.6);
  },
};

export const LINE = {
  /** A line-post's cloth streaming (loop): one strip of sailcloth, 1.25 m, cracking on its cane. */
  cloth: (seed) => {
    const r = rng(seed), sec = 4, ext = 4.4, o = buf(ext), w = wander(ext, r, 1);
    for (let t = 0; t < ext - 0.12; t += 0.11 + 0.12 * r()) {
      const s = pink(0.2, r); biquad(s, 'bp', 1300 + 900 * w(t), 1.1); shape(s, ad(0.002, 0.022)); mixIn(o, s, t, 2 * (0.3 + 0.7 * w(t)));
    }
    for (let i = 0; i < 3; i++) mixIn(o, wood(0.2, r, 420 + r() * 140, 0.04), 0.4 + i * 1.25 + r() * 0.3, 0.12);
    return loopify(o, sec, 0.4);
  },
};

export const YARDS = {
  /** A hot wellhead (loop): steam through a rusted valve. */
  well: (seed) => {
    const r = rng(seed), sec = 5, ext = 5.5, w = wander(ext, r, 0.8);
    const n = white(ext, r); biquad(n, 'bp', (k) => 3400 + 900 * w(k * ext), 0.7); shape(n, (t) => 0.7 + 0.3 * w(t));
    const low = brown(ext, r); biquad(low, 'bp', 190, 1); mixIn(n, low, 0, 1.8);
    for (let t = 0.2; t < ext - 0.2; t += 0.7 + r() * 0.9) mixIn(n, metal(0.3, r, 1400 + r() * 900, { decay: 0.05, bright: 0.5 }), t, 0.18);
    return loopify(gain(n, 0.7), sec, 0.5);
  },
  /** Brine on a wellhead: the hiss flares, chokes and dies; the pipe ticks as it cools. */
  quench: (seed) => {
    const r = rng(seed), sec = 3.4;
    const n = white(sec, r); biquad(n, 'bp', (k) => lerp(5200, 900, Math.min(1, k * 1.6)), 0.8);
    shape(n, (t) => (t < 0.04 ? t / 0.04 : Math.exp(-(t - 0.04) / 0.75)));
    const o = gain(n, 1.3);
    mixIn(o, thump(0.8, r, 70, 40, 0.15, 0.7));
    mixIn(o, grains(sec, r, { count: 260, span: 1.2, f: 2400, spread: 0.7, decay: 0.003, amp: 0.4, env: (u) => Math.exp(-u * 2) }));
    for (let i = 0; i < 9; i++) mixIn(o, metal(0.3, r, 900 + r() * 1400, { decay: 0.05, bright: 0.4 }), 0.9 + Math.pow(i / 9, 1.4) * 2.2, 0.3 * (1 - i / 14));
    return fades(o, 0.001, 0.3);
  },
  /** A mortar shell bursts on the ground: cinder and grit, no fire roar. */
  shell: (seed) => {
    const r = rng(seed), sec = 1.9, o = thump(sec, r, 78, 34, 0.2, 1.4);
    mixIn(o, burst(sec, r, 'bp', 700, 0.6, ad(0.002, 0.12), 1.6, 'pink'));
    for (let i = 0; i < 9; i++) mixIn(o, metal(0.25, r, 700 + r() * 1500, { decay: 0.04, bright: 0.3, ratios: [1, 1.73, 3.1] }), 0.03 + r() * 0.5, 0.35);
    mixIn(o, grains(sec, r, { count: 420, span: 1.3, at: 0.02, f: 2500, spread: 0.7, decay: 0.002, amp: 0.5, env: (u) => Math.exp(-u * 2.6) }));
    return fades(o, 0.0005, 0.25);
  },
};

export const GROUPS = Object.freeze({ KITE, LINE, YARDS });
export { len };
