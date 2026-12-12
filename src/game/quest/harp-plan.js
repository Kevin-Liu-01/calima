/**
 * "THE HARP" (Elder Tavo with the Fog-Netters; Mistfold), THE PLAN (Milestone 4, area F; BUILD M4.2, the brief's HR2).
 * Pure data and rules: no THREE, no DOM, no ctx, so Node walks it (tools/gates/systems/harp.test.mjs). The live quest is
 * src/game/hour3/harp.js; every word is src/game/text/quests/the-harp.json (W4).
 *
 * The stages are hour three's beats with quest 'the-harp' (tools/gates/systems/hour-three.mjs BEATS), in the run's
 * order, so the runner reads `ctx.quests['the-harp'].report().reached` by the beat's own id:
 *   tavo-harp       Tavo's scene 'harp' (TALK at Tavo), given only with the Fog-Netters present (HR2)
 *   nesra           Nesra's scene 'nesra' at the net frames: she whistles the pattern
 *   winch-1 .. -5   each on the game's own 'winch:tuned' { id } and nothing else (HR2: a winch is tuned when its pitch
 *                   holds within 10 cents of its target for 1.0 s: the winches seam, src/world/sites/fogharp-layout.js)
 *   sonde-fog       (runs beside winch-2, never blocks) the Sonde in the fog passed unseen or its tether cut ('sonde-fog')
 *   water-returns   'harp:water': the five cables hold still and the fog runs down them into the trough
 *   mistfold-grows  Tavo's scene 'harp-done'; the reward is Mistfold's growth and the baskets running, nothing else
 *
 * THE PATTERN. The five targets are the seam's own (0, 200, 400, 700, 900 cents: a five-note scale, whole tones and
 * more apart, MF6), one note to a winch, west to east. The field note carries five ticks, one per winch, lit when it
 * is tuned: with the sound off the ticks and the cable's own wave carry the quest (HR2's sound-off row).
 *
 * THE STAND-IN BAR (until the winch verb and her hands on the bar land: area B's MF3 through hero-anim's worldHands).
 * The quest works a winch through the seam's own `turn()`, never by writing its pitch. Hold E at the current winch: the
 * bar turns toward the note it was off by when E went down (fast while far, one pawl notch at a time within NEAR_C), and
 * keeps that way while E is held, so she can turn past the note; let go on the note and the pawl holds it there.
 * `crankStep` is that law, pure, so the page and Node run the same steps.
 */
import { WINCHES, TUNE_CENTS, TUNE_HOLD_S, TURN_CENTS_S, turn, winchNow, winchById } from '../../world/sites/fogharp-layout.js';

export const HARP_ID = 'the-harp';

/** The winches in the pattern's order (west to east), as the seam lists them. */
export const WINCH_IDS = Object.freeze(WINCHES.map((w) => w.id));

/** What the quest pays: Mistfold grows and the baskets run. No item, no rung (HR2, HR9). */
export const HARP_REWARD = Object.freeze({ items: Object.freeze([]), growth: 'mistfold', baskets: 'running' });

/** The stages (QuestSpine's shape; each a checkpoint). `anchor` names a place in `harpAnchors()`. */
export const HARP_STAGES = Object.freeze([
  { id: 'tavo-harp', type: 'talk', npc: 'tavo', scene: 'harp', anchor: 'tavo' },
  { id: 'nesra', type: 'talk', npc: 'nesra', scene: 'nesra', anchor: 'nesra' },
  { id: 'winch-1', type: 'event', event: 'winch:tuned', where: { id: 'winch-1' }, anchor: 'winch-1', turns: { start: 'winch-start', done: 'tuned-1' } },
  { id: 'sonde-fog', type: 'event', event: 'sonde-fog', optional: true, anchor: 'harp' },
  { id: 'winch-2', type: 'event', event: 'winch:tuned', where: { id: 'winch-2' }, anchor: 'winch-2', with: 'sonde-fog', turns: { done: 'tuned-2' } },
  { id: 'winch-3', type: 'event', event: 'winch:tuned', where: { id: 'winch-3' }, anchor: 'winch-3', turns: { done: 'tuned-3' } },
  { id: 'winch-4', type: 'event', event: 'winch:tuned', where: { id: 'winch-4' }, anchor: 'winch-4', turns: { done: 'tuned-4' } },
  { id: 'winch-5', type: 'event', event: 'winch:tuned', where: { id: 'winch-5' }, anchor: 'winch-5', turns: { done: 'tuned-5' } },
  { id: 'water-returns', type: 'event', event: 'harp:water', anchor: 'trough', turns: { done: 'water' } },
  { id: 'mistfold-grows', type: 'talk', npc: 'tavo', scene: 'harp-done', anchor: 'tavo' },
].map((s) => Object.freeze({ checkpoint: true, ...s })));

/** The stage each winch is tuned in (and the winch a stage tunes). */
export const winchOfStage = (stageId) => (/^winch-[1-5]$/.test(stageId ?? '') ? stageId : null);

/**
 * HR2: Tavo gives "The Harp" only with the Fog-Netters present. `netters`: how many Fog-Netters stand within NETTERS_R of
 * him now (the people system's roster); `standIn`: the grey blockout's stand-in (?blockout=1, no netter built yet), which
 * the quest reports so the runner lists it under `grey`.
 */
export const NETTERS_R = 25;
export function givenNow({ netters = 0, standIn = false } = {}) {
  return netters > 0 || !!standIn;
}

/** How long after the fifth winch is tuned the trough fills enough to see (s): the fog has to run down 20-30 m of cable. */
export const WATER_AFTER_S = 2.5;

/** The field note's five ticks: one per winch, lit when tuned. `marks`: the writing's { on, off, gap }. */
export function tickLine(tuned, marks = { on: '|', off: '·', gap: ' ' }) {
  const set = tuned instanceof Set ? tuned : new Set(tuned || []);
  return WINCH_IDS.map((id) => (set.has(id) ? marks.on : marks.off)).join(marks.gap);
}

/* ------------------------------------------------------------------ the stand-in bar */

/** The stand-in bar's law (*): fast (the seam's own rate) while further than NEAR_C off; within it one notch a step. */
export const CRANK = Object.freeze({ nearC: 60, notchC: 8, notchHz: 6 });

/**
 * One frame of the stand-in bar. `s` is the bar's own memory { dir, notchT } (made by the caller, kept between frames);
 * `held`: E is down at the bar; `pitch`, `target`: the seam's now. Returns the seam call to make this frame:
 * { dir: -1|0|1, dt } (turn(id, dir, dt)), and `notch` true when a pawl notch fell. Holding still (dir 0) still passes
 * dt, so the seam counts the hold toward `tuned` (fogharp-layout.js turn: "turning or held").
 */
export function crankStep(s, held, pitch, target, dt) {
  if (!held) { s.dir = 0; s.notchT = 0; return { dir: 0, dt, notch: false }; }
  const off = target - pitch;
  if (!s.dir) { s.dir = Math.abs(off) <= TUNE_CENTS * 0.25 ? 0 : Math.sign(off); s.notchT = 0; }
  if (!s.dir) return { dir: 0, dt, notch: false };
  if (Math.abs(off) > CRANK.nearC && Math.sign(off) === s.dir) return { dir: s.dir, dt, notch: false };
  // within NEAR_C (or turned past the note): one pawl notch every 1/notchHz s, the first at once
  s.notchT -= dt;
  if (s.notchT > 0) return { dir: 0, dt, notch: false };
  s.notchT += 1 / CRANK.notchHz;
  if (s.notchT < 0) s.notchT = 1 / CRANK.notchHz;
  return { dir: s.dir, dt: CRANK.notchC / TURN_CENTS_S, notch: true };
}

/** Where the pitch stands against the note: 'slack' | 'tight' | 'true' (within the seam's TUNE_CENTS). */
export function pitchWord(pitch, target) {
  const off = pitch - target;
  return Math.abs(off) <= TUNE_CENTS ? 'true' : off < 0 ? 'slack' : 'tight';
}

/** She turned past the note this hold (a Brea turn: 'overshot'), once the pitch is a notch past the window. */
export function overshot(dir, pitch, target) {
  return !!dir && (pitch - target) * dir > TUNE_CENTS + CRANK.notchC * 0.5;
}

/**
 * Put winch `id` back at `pitch` through the seam's own turn() (a Continue), so the move itself never counts as a hold
 * toward `tuned`: a pitch outside the tuned window is reached in one move; one inside it from twice the window's width
 * below its target, in 1-cent steps (at most about 0.2 s counted).
 */
export function setPitch(id, pitch) {
  const w = winchById(id);
  if (!w || !winchNow(id)) return;
  const move = (to) => { const d = to - winchNow(id).pitch; if (d) turn(id, Math.sign(d), Math.abs(d) / TURN_CENTS_S); };
  if (Math.abs(pitch - w.target) > TUNE_CENTS) { move(pitch); return; }
  move(w.target - 2 * TUNE_CENTS - 5);
  for (let k = 0; k < 64 && Math.abs(winchNow(id).pitch - pitch) > 0.5; k++) {
    const d = pitch - winchNow(id).pitch;
    turn(id, Math.sign(d), Math.min(1, Math.abs(d)) / TURN_CENTS_S);
  }
}

export { TUNE_CENTS, TUNE_HOLD_S };
