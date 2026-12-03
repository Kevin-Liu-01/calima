/**
 * "THE WRONG TIDE" (Ansel; rung 3), THE PLAN (Milestone 3 area G1; bible §11.3). Pure data and rules: no THREE, no DOM, no
 * ctx, so Node walks it (./wrong-tide.test.mjs). The live quest is ./index.js; every word is
 * src/game/text/quests/wrong-tide.json. The stages are leg 5's beats of the hour-two run, in its order:
 *   gauge-tide      the Gauge followed out of Sluice 3 on the turn of the tide ('tide-followed')
 *   find-b2         the bronze post in the Glass reached ('benchmark-found' { id: 'b2' })
 *   resurvey-b2     the Alidade held 15 s and three bearings taken at the post ('resurvey-done' { benchmark: 'b2' })
 *   clock-returns   the Gauge back at Sluice 3 on the Pan Houses' clock ('gauge-returned' { pan: true }); it sheds three scutes
 *   rung-3          the Reckoner made at the guild house: salt ×40 and the three scutes ('rung-made' { rung: 'reckoner' })
 * It starts at Ansel (TALK, or walking up to her) once "A Line Over the Glass" is done: scene 'tide'.
 *
 * ROW 0 (the default, M3-BRIEFS §10; M2-BRIEFS D8): THE DEPTH IS RESTATED, the Glass is not dug. The bible says Gauges and
 * she wade to 1.2 m; the Glass is 0.62 m at its deepest and 0.58 m at Benchmark 2 (recipe ground), and it stands in accepted
 * frames. So: "a bronze post standing in 0.6 m of water", and the 1.2 m stays what it always was elsewhere, the limit
 * (gauge.js WADE_MAX, the sea's edge). B2_DEPTH is the number the row reads off the ground. No ground moves and no frame.
 * Reconciled: the bible's B2 is this post, id 'b2'. The code's 'bm-02' is the Jameo's pad (the bible's B4) and 'bm-04' the
 * pad on the Glass's north shore (no bible number); both keep their ids and their place (they stand in accepted ground).
 */
import { PLACES, WRONG_TIDE_ID, GLASS_LINE_ID } from '../hour2/plan.js';

export { WRONG_TIDE_ID, GLASS_LINE_ID };

export const B2 = Object.freeze({ id: 'b2', name: 'Benchmark 2', region: 'pans', x: PLACES.b2.x, z: PLACES.b2.z });
/** The restated depth at the post (m) and the Glass's deepest, each the bible's text now; the row allows 0.05 m. */
export const B2_DEPTH = 0.58;
export const GLASS_DEEPEST = 0.62;

/**
 * How she follows it (M3 wave 4; was 8 s within 32 m, and 18 m of it where it stands if she came late): counted in metres of
 * the Gauge's OWN walk out, made while she is within `nearM` of it. `needM` is 65 % of the 103 m from Sluice 3 by TIDE.via to
 * where it reads. Standing by it, or running ahead to the post, counts nothing. If it gets there first she has lost it, and
 * the cistern's rest offers the next tide.
 */
export const FOLLOW = Object.freeze({ nearM: 26, needM: 67 });
/** The Gauge is at the post, for 'find-b2', within this of it (m): while it is still walking out, the post is not yet its mark. */
export const AT_POST_M = 12;
/** The post is found within this of it (m). */
export const FOUND_M = 9;
/** The re-survey stands within this of the post (she cannot stand on it: it is a post, not a pad). */
export const PAD_R = 4.5;
/** The three marks the Alidade takes from the post, all in plain sight of it (recipe ground: T1 262 m on 133, T6 381 m on 053, the Ring 144 m on 167). */
export const MARKS = Object.freeze(['T1', 'T6', 'sounding-ring']);
/** Where the rung is made: at the guild house, beside its stud (the stud's own prompt is WALK THE LINE's). */
export const MAKE_AT_R = 2.4;
/** A pan, once the Gauge keeps the Pan Houses' clock: salt a rake, what it holds, and it refills when the sluice opens. */
export const PAN = Object.freeze({ perRake: 5, holds: 20 });

export const WRONG_TIDE_STAGES = Object.freeze([
  { id: 'gauge-tide', type: 'event', event: 'tide-followed', anchor: 'gauge', scenes: { start: 'tide' } },
  { id: 'find-b2', type: 'event', event: 'benchmark-found', where: { id: 'b2' }, anchor: 'b2', turns: { done: 'b2-found' } },
  { id: 'resurvey-b2', type: 'hold', benchmark: 'b2', bearings: 3, anchor: 'b2', turns: { done: 'b2-true' } },
  { id: 'clock-returns', type: 'event', event: 'gauge-returned', where: { pan: true }, anchor: 'gauge', turns: { done: 'gauge-back' } },
  { id: 'rung-3', type: 'event', event: 'rung-made', where: { rung: 'reckoner' }, anchor: 'guild-stud', turns: { start: 'scutes' } },
].map((s) => Object.freeze({ checkpoint: true, ...s })));

/** What the quest pays. The scutes are its yield at 'clock-returns'; the rung is made, not given. */
export const WRONG_TIDE_REWARD = Object.freeze({ rung: 'reckoner', items: Object.freeze([]) });
export const SCUTES = Object.freeze({ item: 'gauge-float-scute', n: 3 });

/** Offered once "A Line Over the Glass" is done (the order of M3-BRIEFS §1). */
export const offered = (glassLine) => !!(glassLine && (glassLine.done === true || glassLine.report?.().done === true));

/**
 * Following the Gauge, as a small state: step({ job, d, moved }) -> true the step it is followed. `job` is the keeper's
 * ('toGlass' walking out, 'wade' standing in the Glass), `d` how far she is (m), `moved` what it walked this step (m).
 * `lost` is true from the step it stands in the Glass with too little of its walk followed, until it next sets out.
 */
export class Follow {
  constructor() { this.reset(); }
  reset() { this.m = 0; this.t = 0; this.done = false; this.lost = false; this.why = null; }
  step(dt, { job, d, moved = 0 }) {
    if (this.done) return false;
    if (job === 'toGlass' && d <= FOLLOW.nearM) { this.m += moved; this.t += dt; }
    if (job === 'toGlass' && this.m >= FOLLOW.needM) { this.done = true; this.why = 'followed'; }
    else if (job === 'wade') this.lost = true;
    return this.done;
  }
}

/** Is the post found? She is at it, and the Gauge is not still on its way there (a record continued has it at Sluice 3). */
export const postFound = (dPost, { job = null, gaugeToPost = 0 } = {}) => dPost <= FOUND_M && !(job === 'toGlass' && gaugeToPost > AT_POST_M);

/** Hours the rest passes so the tide's turn is `leadS` of play away when she wakes (the mean clock: 75 s an hour). */
export function tideRestHours(leavesInS, leadS, sPerHour = 75) { return Math.max(0.25, (leavesInS - leadS) / sPerHour); }
