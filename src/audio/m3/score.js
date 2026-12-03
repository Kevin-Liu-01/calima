/**
 * THE SCORE (Milestone 3, area H, row AU2): seven music cues. The Pans theme and the tension layer were built in
 * Milestone 1 (../slice/recipes.js MUSIC: strings + whistle; pedal + ratchet). Here are the other five, one per biome.
 *
 * Each is DATA: a list of parts, and a part names one of five instruments (the bible's list, nothing else):
 *   pluck     plucked strings            whistle   one whistled line          ratchet   an escapement keeping time
 *   clapper   two pieces of cane         drone     a low bowed string
 * `renderTheme` knows only these five names.
 *
 * Every theme is 16 bars of 4/4 at 96 BPM (40 s): twice the Pans theme, so it loops in step with the tension layer.
 * All are rooted on A so that layer's A drone fits under each of them. What changes is the scale and the pace:
 *   holds      dorian, walking: three-three-two plucks and a cane clapper (a village at work)
 *   malpais    phrygian, sparse: one low string, long gaps, a drone that leans on B flat (cold rock)
 *   cloudline  two bowed strings swelling like a net frame in wind, a high whistle, single plucks (fog)
 *   flank      mixolydian, rolling triplets (swell on a lee shore)
 *   caldera    open fifths climbing over an A drone, a ratchet far off (height, and the great instrument)
 */
import { SR, rng, len, buf, pink, biquad, lp, hp, shape, ad, sine, saw, pluck as ks, modal, mixIn, gain, verb } from '../slice/dsp.js';

const TAU = Math.PI * 2;
export const BPM = 96, BARS = 16, BEAT = 60 / BPM, SEC = BARS * 4 * BEAT;     // 40 s
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/* ------------------------------------------------------------------ the five instruments */

/** notes: [beat, midi, level, length in beats]. */
function pluck(L, R, r, p) {
  const { notes, bright = 0.45, damp = 0.9965, decay = 1, pan = 0.3, top = 5200, g = 0.5 } = p;
  notes.forEach(([b, m, lv = 1, d = 3], i) => {
    const s = ks(Math.min(4, d * BEAT + 0.6), hz(m), r, { bright: bright * (0.9 + 0.2 * r()), damp, pickPos: 0.14 + 0.1 * r() });
    shape(s, ad(0.001, decay)); lp(s, top, 0.7);
    const q = pan * (i % 2 ? 1 : -1), t = b * BEAT + r() * 0.01;
    mixIn(L, s, t, g * lv * (1 - q)); mixIn(R, s, t, g * lv * (1 + q));
  });
}
function whistle(L, R, r, p) {
  const { notes, g = 0.2, breath = 0.3, vib = 5.4 } = p;
  let prev = null;
  for (const [b, m, beats, lv = 1] of notes) {
    const d = beats * BEAT * 0.96, f = hz(m), from = prev && Math.abs(prev - f) < f * 0.3 ? prev : f;
    const fr = (t) => (from + (f - from) * Math.min(1, t / 0.07)) * (1 + Math.sin(TAU * vib * t) * (beats >= 2 ? 0.013 : 0.005) * Math.min(1, t / 0.3));
    const o = sine(d, fr, 1); mixIn(o, sine(d, (t) => fr(t) * 2, 0.05));
    const a = pink(d, r); biquad(a, 'bp', (k) => fr(k * d), 9); mixIn(o, a, 0, breath * 3);
    shape(o, (t) => Math.min(1, t / 0.05) * (t > d - 0.09 ? Math.max(0, (d - t) / 0.09) : 1));
    mixIn(L, o, b * BEAT, g * lv * 0.9); mixIn(R, o, b * BEAT, g * lv * 1.05);
    prev = f;
  }
}
/** steps: level per sixteenth, repeated. */
function ratchet(L, R, r, p) {
  const { steps, from = 0, to = BARS, f = 2500, g = 0.2 } = p;
  for (let s = from * 16; s < to * 16; s++) {
    const lv = steps[s % steps.length];
    if (!lv) continue;
    const c = modal(0.06, [[f * (1 + (r() - 0.5) * 0.03), 0.009, 1], [f * 2.7, 0.004, 0.4]], r, 0.3), q = s % 2 ? 0.3 : -0.3;
    mixIn(L, c, s * BEAT / 4, g * lv * (1 - q)); mixIn(R, c, s * BEAT / 4, g * lv * (1 + q));
  }
}
function clapper(L, R, r, p) {
  const { steps, from = 0, to = BARS, f = 1150, g = 0.35 } = p;
  for (let s = from * 16; s < to * 16; s++) {
    const lv = steps[s % steps.length];
    if (!lv) continue;
    const hit = (o) => modal(0.16, [[f * o, 0.02, 1], [f * o * 2.76, 0.01, 0.5], [f * o * 5.4, 0.006, 0.2]], r, 0.4);
    const t = s * BEAT / 4 + r() * 0.006;
    mixIn(L, hit(1), t, g * lv); mixIn(R, hit(1.02), t + 0.009, g * lv * 0.9);
  }
}
/** notes: [beat, midi, beats, level]: a low bowed string that swells and lets go. */
function drone(L, R, r, p) {
  const { notes, g = 0.3, top = 480, grain = 0.12 } = p;
  for (const [b, m, beats, lv = 1] of notes) {
    const d = beats * BEAT, f = hz(m);
    for (const [ch, det] of [[L, 0.9985], [R, 1.0015]]) {
      const o = saw(d, (t) => f * det * (1 + 0.0018 * Math.sin(TAU * (0.23 + 0.05 * det) * t)), 12);
      const bow = pink(d, r); biquad(bow, 'bp', Math.min(1400, f * 6), 1.4); mixIn(o, bow, 0, grain);
      lp(o, (k) => top * (0.55 + 0.45 * Math.sin(Math.PI * k)), 0.8);
      shape(o, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t / d))), 0.7) * (0.85 + 0.15 * Math.sin(TAU * 0.9 * t)));
      mixIn(ch, o, b * BEAT, g * lv);
    }
  }
}
export const INSTRUMENTS = Object.freeze({ pluck, whistle, ratchet, clapper, drone });

/* ------------------------------------------------------------------ the themes, as data */

/** Chords (one a bar) played in a pattern of [beat, chord tone, level]; a tone past 2 is the next octave. */
const arp = (chords, pattern, { from = 0, oct = 0, d = 2.5 } = {}) => chords.flatMap((c, bar) => pattern.map(([b, k, lv]) => [(from + bar) * 4 + b, c[((k % c.length) + c.length) % c.length] + 12 * Math.floor(k / c.length) + 12 * oct, lv, d]));
const at = (bar, list) => list.map(([b, ...q]) => [bar * 4 + b, ...q]);
const Am = [57, 60, 64], D = [50, 54, 57], Em = [52, 55, 59], G = [55, 59, 62], C = [48, 52, 55], Bm = [47, 50, 54], A5 = [45, 52, 57], Asus = [45, 50, 52], E5 = [40, 47, 52], Aj = [57, 61, 64];
const r8 = (x) => [...x, ...x];

export const THEMES = {
  holds: {
    about: 'dorian, walking; plucked strings in three-three-two, a cane clapper, a short whistled answer',
    parts: [
      ['pluck', { g: 0.5, notes: arp(r8([Am, Am, D, D, Em, G, Am, Am]), [[0, 0, 1], [0.5, 1, 0.5], [1, 2, 0.55], [1.5, 1, 0.85], [2, 2, 0.5], [2.5, 3, 0.55], [3, 2, 0.8], [3.5, 1, 0.5]], { d: 1.6 }), decay: 0.6, bright: 0.5 }],
      ['pluck', { g: 0.42, pan: 0.1, top: 2200, decay: 1.4, bright: 0.3, notes: r8([45, 45, 50, 50, 40, 43, 45, 45]).flatMap((m, b) => [[b * 4, m, 1, 4], [b * 4 + 2.5, m + 7, 0.6, 2]]) }],
      ['clapper', { g: 0.13, from: 4, to: 16, steps: [1, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0, 0, 0.9, 0, 0.35, 0] }],
      ['whistle', { g: 0.13, notes: [...at(4, [[0, 81, 1.5], [1.5, 79, 0.5], [2, 78, 1], [3, 76, 1]]), ...at(5, [[0, 74, 3]]), ...at(6, [[0.5, 76, 1], [1.5, 78, 0.5], [2, 79, 2]]), ...at(7, [[0, 76, 3.5]]),
        ...at(12, [[0, 83, 1.5], [1.5, 81, 0.5], [2, 79, 1], [3, 78, 1]]), ...at(13, [[0, 76, 1], [1, 74, 2]]), ...at(14, [[0, 72, 1.5], [1.5, 74, 0.5], [2, 71, 2]]), ...at(15, [[0, 69, 3.5]])] }],
    ],
  },
  malpais: {
    about: 'phrygian, sparse; one low string and long gaps, a drone leaning on B flat, three whistled notes a minute',
    parts: [
      ['drone', { g: 0.34, top: 380, notes: [[0, 33, 14], [14, 34, 10, 0.7], [24, 33, 12], [36, 31, 12, 0.8], [48, 33, 16]] }],
      ['pluck', { g: 0.6, pan: 0.15, top: 1900, decay: 2, bright: 0.28, damp: 0.9985, notes: [[0, 45, 1, 6], [3, 46, 0.6, 4], [8, 45, 0.9, 6], [10.5, 52, 0.5, 4], [16, 43, 1, 6], [19, 45, 0.6, 4], [24.5, 46, 0.8, 5], [32, 45, 1, 6], [35, 46, 0.6, 4], [40, 50, 0.7, 4], [41, 48, 0.6, 4], [44, 46, 0.8, 6], [48, 45, 1, 8], [56.5, 41, 0.8, 6], [60, 40, 0.7, 6]] }],
      ['pluck', { g: 0.22, pan: 0.5, top: 6000, decay: 0.5, bright: 0.8, notes: [[6, 76, 1, 1], [13, 77, 0.8, 1], [21.5, 76, 0.9, 1], [29, 72, 0.8, 1], [38, 77, 1, 1], [46, 76, 0.7, 1], [53, 82, 0.6, 1], [58, 81, 0.6, 1]] }],
      ['whistle', { g: 0.09, breath: 0.6, notes: [[26, 77, 2.5], [28.5, 76, 3], [50, 81, 2], [52, 77, 2], [54, 76, 4]] }],
    ],
  },
  cloudline: {
    about: 'two low bowed strings swelling and letting go, a high whistle over them, single plucks (the bible: low bowed drones in the Cloudline)',
    parts: [
      ['drone', { g: 0.42, top: 560, notes: [[0, 45, 12], [8, 40, 12, 0.8], [20, 45, 12], [28, 43, 12, 0.8], [40, 45, 12], [48, 40, 16, 0.9]] }],
      ['drone', { g: 0.2, top: 900, grain: 0.25, notes: [[4, 52, 10], [16, 57, 10, 0.8], [26, 55, 10], [36, 52, 10], [48, 59, 8, 0.7], [54, 57, 10]] }],
      ['whistle', { g: 0.1, breath: 0.5, vib: 4.6, notes: [[10, 88, 3], [13, 86, 1], [14, 83, 5], [30, 81, 2], [32, 83, 2], [34, 86, 5], [50, 88, 2], [52, 91, 3], [55, 88, 6]] }],
      ['pluck', { g: 0.3, pan: 0.45, top: 3800, decay: 1.6, bright: 0.5, notes: [[3, 69, 1, 3], [7.5, 76, 0.6, 3], [18, 71, 0.9, 3], [22.5, 74, 0.6, 3], [27, 67, 0.8, 3], [39, 69, 1, 3], [43.5, 76, 0.6, 3], [47, 74, 0.7, 3], [61, 64, 0.8, 3]] }],
    ],
  },
  flank: {
    about: 'mixolydian, rolling triplets like a swell on a lee shore; a long whistled line, a clapper on the turn',
    parts: [
      ['pluck', { g: 0.46, decay: 0.8, bright: 0.42, notes: arp(r8([Aj, Aj, G, D, Aj, G, D, Aj]), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => [i / 3, [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 1][i], i % 6 === 0 ? 1 : i % 3 === 0 ? 0.7 : 0.4]), { d: 1.4 }) }],
      ['pluck', { g: 0.45, pan: 0.05, top: 1800, decay: 1.8, bright: 0.3, notes: r8([45, 45, 43, 50, 45, 43, 50, 45]).map((m, b) => [b * 4, m, 1, 4]) }],
      ['clapper', { g: 0.1, from: 0, to: 16, steps: [...Array(24).fill(0), 0, 0, 0, 0, 0.8, 0, 0.5, 0] }],
      ['whistle', { g: 0.13, notes: [...at(2, [[0, 81, 2], [2, 79, 2]]), ...at(3, [[0, 78, 3]]), ...at(4, [[0, 76, 1.33], [1.33, 78, 1.33], [2.66, 79, 1.33]]), ...at(5, [[0, 81, 4]]), ...at(6, [[0, 78, 2], [2, 74, 2]]), ...at(7, [[0, 76, 3.5]]),
        ...at(11, [[0, 85, 1.33], [1.33, 83, 1.33], [2.66, 81, 1.33]]), ...at(12, [[0, 83, 2], [2, 79, 2]]), ...at(13, [[0, 78, 4]]), ...at(14, [[0, 81, 2], [2, 78, 1], [3, 76, 1]]), ...at(15, [[0, 76, 3.5]])] }],
    ],
  },
  caldera: {
    about: 'open fifths climbing over an A drone, a ratchet far off; wide and slow',
    parts: [
      ['drone', { g: 0.32, top: 420, notes: [[0, 33, 16], [14, 40, 14, 0.5], [16, 33, 16], [32, 33, 16], [46, 40, 14, 0.5], [48, 33, 16]] }],
      ['pluck', { g: 0.5, decay: 1.4, bright: 0.48, damp: 0.998, pan: 0.35, notes: [A5, A5, Asus, A5, E5, E5, A5, A5].flatMap((c, i) => [0, 1, 2, 3, 4, 5].map((k) => [i * 8 + k * 0.75, c[k % 3] + 12 * Math.floor(k / 3), 1 - k * 0.09, 4])) }],
      ['pluck', { g: 0.24, top: 6500, pan: 0.5, decay: 1, bright: 0.7, notes: [[5.5, 76, 1, 2], [13.5, 78, 0.8, 2], [21.5, 81, 1, 2], [29.5, 83, 0.8, 2], [37.5, 80, 1, 2], [45.5, 76, 0.8, 2], [53.5, 78, 0.9, 2], [60, 81, 0.8, 3]] }],
      ['ratchet', { g: 0.05, from: 4, to: 16, f: 3100, steps: [1, 0, 0, 0, 0.5, 0, 0, 0] }],
      ['whistle', { g: 0.1, notes: [[17, 76, 3], [20, 81, 3], [23, 83, 1], [24, 85, 5], [49, 85, 2], [51, 83, 2], [53, 81, 2], [55, 76, 6]] }],
    ],
  },
};

/** The instruments a theme uses (what the row reads). */
export const instrumentsOf = (t) => [...new Set(t.parts.map((p) => p[0]))];

/**
 * The seven cues, what each is played by. Pans and tension are Milestone 1's recipes; their instruments are written out
 * here so one list answers "what plays?" for the whole score.
 */
export const SCORE = Object.freeze([
  { cue: 'pans', biome: 'pans', sets: ['music/strings', 'music/whistle'], instruments: ['pluck', 'whistle'] },
  ...Object.keys(THEMES).map((id) => ({ cue: id, biome: id, sets: [`music/${id}`], instruments: instrumentsOf(THEMES[id]) })),
  { cue: 'tension', biome: null, sets: ['music/pedal', 'music/ratchet'], instruments: ['drone', 'ratchet'] },
]);

/** Render one theme: 40 s of stereo whose tail is folded onto its head, so it loops with no seam. */
export function renderTheme(id, seed) {
  const T = THEMES[id], r = rng(seed), tail = 4;
  const L = buf(SEC + tail), R = buf(SEC + tail);
  for (const [name, opt] of T.parts) {
    const I = INSTRUMENTS[name];
    if (!I) throw new Error(`theme '${id}' names '${name}', which is not one of ${Object.keys(INSTRUMENTS).join(', ')}`);
    I(L, R, r, opt);
  }
  const out = [[L, 1.07], [R, 1.13]].map(([x, size]) => {
    const w = verb(hp(x, 40, 0.7), { size, wet: 0.22, damp: 0.5, tail: 0 }), n = len(SEC), o = w.slice(0, n);
    for (let i = n; i < w.length; i++) o[i - n] += w[i];
    return gain(o, 1);
  });
  return out;
}
export { SR };
export const GROUPS = Object.freeze({ THEME: Object.fromEntries(Object.keys(THEMES).map((id) => [id, (seed) => renderTheme(id, seed)])) });
