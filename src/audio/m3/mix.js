/**
 * HOUR TWO'S MIX RULES (Milestone 3, area H). One table read by the game (./director.js, ../music.js) and by the offline
 * rows (tools/gates/audio/m3-audio.test.mjs, hour2-walk.mjs), so what is measured is what is heard. Pure numbers.
 */
import { placeBeds } from '../m2/mix.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/** The beds an hour-two place is heard over: [set, level] (the Pans' own, else ../m2/mix.js). */
export const bedsOf = (place) => (place === 'pans' ? [['amb/pans', 1], ['amb/trade', 1]] : placeBeds(place));

/** The bed each biome's theme is set 8 dB under. A biome with no bed yet plays the Holds' (../m2/director.js 'other'). */
export const THEME_PLACE = Object.freeze({ pans: 'pans', holds: 'holds', malpais: 'malpais', cloudline: 'holds', flank: 'holds', caldera: 'holds' });

/** A biome theme's level in each music state (the Pans theme's two stems keep theirs: ../music.js MIX). */
export const THEME_MIX = Object.freeze({ calm: 0.9, suspicious: 0.5, combat: 0.235, resolve: 0.75 });
/**
 * The tension layer's level under each theme. The themes are not equally loud in calm (each is 8 dB under its own bed), so
 * one tension level dropped 6.5 dB in the Pans and only 5.3 in the Holds when a lamp turned hostile (the bar is 6).
 */
export const TENSION_K = Object.freeze({ pans: 1, holds: 0.87, malpais: 0.93, cloudline: 0.87, flank: 0.87, caldera: 0.87 });
/** s: a new region must hold this long before its theme is asked for; bars: the crossfade. */
export const THEME_HOLD_S = 6, THEME_XFADE_BARS = 2;

/** The kite's sail and the air past her, from the speed of the air over her (m/s). Gliding in the trade it is about 7.5. */
export function kiteLevels(air) {
  const a = Math.max(0, air);
  return { luff: 0.15 + 0.85 * smooth(2, 12, a), air: smooth(1, 14, a), rate: 0.8 + 0.4 * smooth(3, 13, a) };
}

/** A line-post's cloth from the wind at the post (m/s): silent when it hangs (no wind, or the kite may not fly). */
export function lineLevel(ms, flyable = true) { return flyable ? smooth(0.8, 5.5, ms) : 0; }
/** m: a post's cloth is heard within this; the nearest few play. */
export const LINE_R = 45, LINE_MAX = 3;

/** How far her footsteps carry (m). TECH: 25 m. In the calima a Sonde hunts by sound: half as far again (row AU5). */
export const STEP_RANGE_M = 25, SONDE_CALIMA_K = 1.5;
export function sondeHearsM({ calima = false } = {}) { return STEP_RANGE_M * (calima ? SONDE_CALIMA_K : 1); }

/** s: the whistle file's length. It is played faster or slower so that it ends exactly as its shell lands. */
export const WHISTLE_S = 1.8, WHISTLE_LEAD_MIN_S = 1.2;
export const whistleRate = (leadS) => clamp(WHISTLE_S / Math.max(0.3, leadS), 0.6, 1.8);

/** m: a wellhead hisses within this; s and m: how close together and how far off a kind's voices may be. */
export const WELL_R = 90;
export const VOICE = Object.freeze({ maxM: 120, afterChirpS: 0.3, sameS: 4, kindGapS: 1.1, downS: 0.15 });

/** m of travel per footfall of a live kind (it is moved by its brain, so nothing else reports its steps). */
export const STRIDE = Object.freeze({ kiln: ['mstep/heavy', 1.15], spindle: ['mstep/medium', 1.4], davit: ['mstep/medium', 1.0] });
