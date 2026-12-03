/**
 * THE SIX VOICE GENERATORS (Milestone 3, area H, row AU1). Every Instrument voice is built from these six sounds and
 * nothing else:
 *
 *   chime        a struck bell or bar that rings
 *   ratchet      pawl teeth: clicks that speed up or slow down
 *   escapement   a clock's tick and tock
 *   whine        a spinning gyro, motor or pump
 *   clink        small hard plates knocking together (enamel, ceramic, brass)
 *   rattle       many loose small parts shaking
 *
 * A voice is DATA (./voices.js): a length and a list of parts `[generator, options]`. `renderVoice` is the only thing
 * that turns the data into sound, and it knows only the six names above. So "which generators does this voice use?" is
 * answered by reading the list (tools/gates/audio/m3-audio.test.mjs does exactly that).
 *
 * Options every part takes:
 *   at, dur   start and length in seconds (default: 0 and the rest of the voice)
 *   g         level
 *   env       the level over the part: a list of [0..1, level] points (default: flat with a short fade at each end)
 * A "curve" option (f, rate, trem ...) is a number, or a list of [0..1, value] points.
 */
import { SR, rng, len, buf, pink, biquad, modal, mixIn, fades, loopify, grains } from '../slice/dsp.js';

const TAU = Math.PI * 2;

/** A curve: a number, or [[k, v], ...] points joined by straight lines. Returns k (0..1) -> value. */
export function curve(c, dflt = 1) {
  if (c == null) return () => dflt;
  if (typeof c === 'number') return () => c;
  return (k) => {
    if (k <= c[0][0]) return c[0][1];
    for (let i = 1; i < c.length; i++) if (k <= c[i][0]) { const [a, va] = c[i - 1], [b, vb] = c[i]; return va + (vb - va) * (k - a) / Math.max(1e-9, b - a); }
    return c[c.length - 1][1];
  };
}

/** Partial ratios (what the struck thing is made of). */
export const BODY = Object.freeze({
  bell: [[0.5, 1.1, 0.4], [1, 1, 1], [1.19, 0.75, 0.55], [1.5, 0.6, 0.4], [2, 0.5, 0.8], [2.51, 0.35, 0.4], [3, 0.25, 0.35], [4.07, 0.18, 0.25]],
  bar: [[1, 1, 1], [2.756, 0.5, 0.5], [5.404, 0.28, 0.28], [8.93, 0.16, 0.14]],
  plate: [[1, 1, 1], [2.32, 0.62, 0.62], [4.25, 0.45, 0.38], [6.63, 0.35, 0.24], [9.38, 0.29, 0.15]],
  glass: [[1, 1, 1], [1.003, 0.95, 0.6], [2.71, 0.5, 0.4], [5.1, 0.2, 0.2]],
  clay: [[1, 1, 1], [1.73, 0.7, 0.6], [3.1, 0.45, 0.35], [4.9, 0.3, 0.2]],
});

function struck(sec, r, f, body, decay, bright = 1, strike = 0.25) {
  const modes = BODY[body].map(([k, d, a], i) => [f * k * (1 + (r() - 0.5) * 0.008), Math.max(0.002, decay * d), a * (i ? bright : 1)]);
  return modal(sec, modes, r, strike);
}

/** One or more struck notes that ring. f: Hz or a list of notes; gap: seconds between them. */
function chime(sec, r, { f = 880, gap = 0.16, body = 'bell', decay = 1.2, bright = 1, strike = 0.15, fall = 0.85 }) {
  const o = buf(sec), notes = Array.isArray(f) ? f : [f];
  let g = 1;
  notes.forEach((hz, i) => {
    const at = i * gap;
    if (at < sec) mixIn(o, struck(sec - at, r, hz, body, decay, bright, strike), at, g);
    g *= fall;
  });
  return o;
}

/** Clicks at `rate` (Hz, a curve), each a short struck tooth with a lower knock under it. */
function ratchet(sec, r, { rate = 20, f = 2000, decay = 0.009, body = 'bar', low = 0.35, jitter = 0.04, level = 1, rise = 0 }) {
  const o = buf(sec), R = curve(rate), G = curve(level);
  let t = 0, i = 0;
  while (t < sec - 0.01) {
    const k = t / sec, hz = f * (1 + rise * k) * (1 + (r() - 0.5) * jitter);
    mixIn(o, struck(0.06, r, hz, body, decay, 0.5, 0.35), t, G(k) * (0.8 + 0.2 * r()));
    if (low) mixIn(o, struck(0.08, r, hz * 0.31, 'bar', decay * 2.2, 0.4, 0.1), t, G(k) * low);
    t += Math.max(0.008, (1 + (r() - 0.5) * jitter) / Math.max(0.5, R(k)));
    if (++i > 4000) break;
  }
  return o;
}

/** A clock: tick, tock, at `rate` (Hz, a curve). `lift` is the tock's pitch over the tick's. */
function escapement(sec, r, { rate = 4, f = 2600, lift = 1.19, decay = 0.012, body = 'bar', level = 1, swing = 0 }) {
  const o = buf(sec), R = curve(rate), G = curve(level);
  const tick = struck(Math.min(0.25, decay * 9 + 0.02), r, f, body, decay, 0.5, 0.3), tock = struck(Math.min(0.25, decay * 9 + 0.02), r, f * lift, body, decay, 0.5, 0.3);
  let t = 0, n = 0;
  while (t < sec - 0.005) {
    const k = t / sec;
    mixIn(o, n % 2 ? tock : tick, t, G(k) * (n % 2 ? 0.75 : 1));
    t += (1 + (n % 2 ? -swing : swing)) / Math.max(0.2, R(k));
    n++;
  }
  return o;
}

/** A spinning part. f: Hz (a curve). h: levels of partials 1, 2, 3... beat: Hz of a second, detuned rotor. air: bearing hiss. */
function whine(sec, r, { f = 400, h = [1, 0.25, 0.1], beat = 0, air = 0.2, trem = 0, tremHz = 6, glideJit = 0 }) {
  const o = buf(sec), F = curve(f), T = curve(trem, 0), n = o.length;
  let p1 = 0, p2 = 0, j = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    if ((i & 1023) === 0 && glideJit) j = (r() - 0.5) * glideJit;
    const hz = F(k) * (1 + j);
    p1 += TAU * hz / SR; p2 += TAU * (hz + beat) / SR;
    let s = 0;
    for (let q = 0; q < h.length; q++) { if (hz * (q + 1) > 20000) break; s += h[q] * Math.sin(p1 * (q + 1)); if (beat) s += 0.7 * h[q] * Math.sin(p2 * (q + 1)); }
    const tr = T(k);
    o[i] = s * 0.5 * (tr ? 1 - tr * (0.5 + 0.5 * Math.sin(TAU * tremHz * i / SR)) : 1);
  }
  if (air) { const a = pink(sec, r); biquad(a, 'bp', (k) => Math.min(15000, F(k) * 3.2), 1.6); mixIn(o, a, 0, air * 3); }
  return o;
}

/** `n` small hard plates knocking, spread over `span` s (`bias` > 1 bunches them at the start). */
function clink(sec, r, { f = 2400, n = 1, span = 0.2, body = 'plate', decay = 0.08, bright = 0.7, spread = 0.12, bias = 1, fall = 0.5, strike = 0.4 }) {
  const o = buf(sec);
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? Math.pow(i / (n - 1 || 1), bias) : 0, at = n > 1 ? Math.min(span, u * span + (i ? (r() - 0.5) * span / n * 0.6 : 0)) : 0;
    if (at >= sec) continue;
    mixIn(o, struck(Math.min(sec - at, decay * 7 + 0.03), r, f * (1 + (i ? (r() * 2 - 1) : 0) * spread), body, decay, bright, strike), Math.max(0, at), 1 - fall * u);
  }
  return o;
}

/** Loose parts shaking: short grains near `f`. `shake` (Hz) makes it come and go. env01: density over the span. */
function rattle(sec, r, { f = 2600, density = 120, span = null, spread = 0.5, decay = 0.004, shake = 0, dens = null }) {
  const s = span ?? sec, D = dens ? curve(dens) : null;
  const o = grains(sec, r, { count: Math.round(density * s), span: s, f, spread, decay, amp: 0.5, env: D || null });
  if (shake) for (let i = 0; i < o.length; i++) o[i] *= 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * shake * i / SR), 2);
  return o;
}

/** The only generators a voice may name. */
export const GENERATORS = Object.freeze({ chime, ratchet, escapement, whine, clink, rattle });
export const ALLOWED = Object.freeze(Object.keys(GENERATORS));

/** The generators a voice names (what the row reads). */
export const generatorsOf = (v) => [...new Set(v.parts.map((p) => p[0]))];

/** Render one voice `{ sec, loop?, parts }` with `seed`. A loop is rendered a little long and its tail folded over its head. */
export function renderVoice(v, seed) {
  const r = rng(seed), xf = v.loop ? Math.min(0.4, v.sec * 0.2) : 0, total = v.sec + xf;
  const o = buf(total);
  for (const [name, opt = {}] of v.parts) {
    const G = GENERATORS[name];
    if (!G) throw new Error(`a voice names '${name}', which is not one of ${ALLOWED.join(', ')}`);
    const at = opt.at ?? 0, dur = Math.min(opt.dur ?? total - at, total - at);
    if (!(dur > 0.002)) continue;
    const x = G(dur, r, opt);
    if (opt.env) { const E = curve(opt.env); for (let i = 0; i < x.length; i++) x[i] *= E(i / x.length); }
    mixIn(o, v.loop ? x : fades(x, 0.0006, Math.min(0.03, dur * 0.2)), at, opt.g ?? 1);
  }
  if (v.loop) return loopify(o, v.sec, xf);
  return fades(o.subarray(0, len(v.sec)).slice(), 0.0004, Math.min(0.08, v.sec * 0.15));
}
