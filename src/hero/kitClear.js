/**
 * CALIMA · the stowed kit makes room for her clothes (M4 w0c, the kit lane's fix round).
 *
 * The kit file fitted the bow, the lance and the quiver to the Starter standing still. In motion her clothes swing into
 * them: the Starter's back panel and belt as her hips turn under her back, rung 4's coat skirts as her legs kick them
 * back, rung 3's shoulder scute in a roll. The stow row (tools/gates/rung4/row.mjs) read 0.4-2.3 mm against its 4 mm bar.
 *
 * So every frame, after the clothes have moved (HeroRig.update, after the outfit's own swing), this finds the nearest
 * point of her clothes to each stowed piece and moves the piece away until the gap is TARGET again:
 *   - the bow turns about its upper strap (its own joint, `stow_bow`, a child of spine_02), so its lower end swings out;
 *   - the lance turns about its strap point on her upper back (the carry's butt and tip, posed again through the carry);
 *   - the quiver turns about its belt band (its hanger, `stow_quiver`), so its foot swings out.
 * Near its pivot a piece cannot be turned off the cloth: there it shifts straight out (a strap has some slack).
 * A push comes in at once and goes back slowly (RELAX per second), and only as far as keeps the gap. While a hand is on
 * the bow or the lance (a draw or a stow), its push holds still, so the hand finds the piece where it is. The bow also
 * holds still while any weapon is out. A push that leaves a smaller gap than before is taken back.
 *
 * HOW IT STAYS CHEAP. Each piece is rigid on its joint, so the distance to it is a fixed field in the piece's own space,
 * built once (a grid of FIELD cells: the distance from each cell to the nearest point of the piece, and which point).
 * Her clothes near each piece are kept in groups (GROUP cells on their main joint), and the groups in lists by joint. A
 * frame takes each joint's sphere into the piece's space and drops the whole joint if it is far; then each group's centre
 * (moved rigidly with its joint) is looked up in the field; only the points of groups that come near are skinned, and
 * each is one look-up plus a few exact distances. No allocation per frame (typed arrays and module scratch only).
 */
import * as THREE from 'three';
import { KitShell, SHELL } from './kitShell.js';
import { PANEL_STAVE } from '../entities/anim/cloth/rig.js';

/**
 * TARGET: the gap kept between the kit and her clothes (m; the row's bar is 0.004). HYS: a push goes back only while the
 * gap is over TARGET + HYS. RANGE: how far a contact is looked for (m). RELAX: how fast a push goes back (per second).
 * ZONE: the clothes looked at, as far as this from the piece when it is built (m). FIELD: the field's cell (m). GROUP:
 * the cloth group's cell (m). SLACK: how far a blended cloth point can stray from its group's rigid move (m). MAX_TURN:
 * the most the bow or the lance turns (rad). LEVER: the shortest lever a turn
 * is worked out on (m). SHIFT: a contact nearer the pivot than this (m, square to the push) moves the bow or the lance
 * straight out instead of turning it (a strap has some slack), at most MAX_SHIFT (m).
 * BOW, BOW_HYS, BOW_SHIFT: the bow's own TARGET, HYS and SHIFT. The bow is pushed only when cloth is about to touch it,
 * and it slides more than it turns, because its draw is aimed at the bow where it hangs; a bigger push broke the draws
 * from a walk, a jog and a crouch on the handling bench. NEAR: a gap under this (m) has no reliable direction of its
 * own. WATCH: cloth up to this much past TARGET (m) is also kept, so a push may not swing the piece into it.
 */
export const KIT_CLEAR = {
  TARGET: 0.015, BOW: 0.006, HYS: 0.004, BOW_HYS: 0.001, BOW_SHIFT: 1.0, RANGE: 0.035, RELAX: 1.5,
  // (R-M4-37) CAND: how far past the gap's reach a cloth point stays on a piece's list for the frame (m; _nearest)
  CAND: 0.03,
  // (M4 w20, R-M4-73) THE LOOKS' BUDGET, per piece and frame. The frame's first look at a piece is a full one (it makes the
  // list, out to the reach of every look of the frame + CAND); after it at most FULL_MAX more full looks (a try that moved
  // the piece more than CAND off the list's pose: 0.75-3 ms each in Node, against 0.01-0.05 for a look on the list), and
  // LOOKS_MAX looks in all. A look past the budget cannot tell, so it reads 0 (touching): every pass then keeps the piece
  // where it was (a push is taken back, a try is not taken), and goes on next frame. Hour two leg 4 (Node kitclear-walk.mjs,
  // rung 2 sprint): up to 125 looks a frame, up to 24 of them full; with FULL_MAX 2 the step's median CPU time 2.7-3.5 ->
  // 1.6-1.8 ms, p95 5.5-7.9 -> 3.1-3.6, steps over 5 ms 57-188 -> 2-8 of 708 (a busy machine, load 10-18).
  // LOOKS_MAX is off: 48, 64 or 96 with FULL_MAX 1-2 each broke a kit row that sits at its edge (bow-quiver's stave 1-5 mm
  // into the tube at a sprint, stow-roll-jitter's quiver 0.021-0.046 m off her calf; bar 0.05); so did FULL_MAX 3 alone
  // (M4 w22 kit lane: 2 -> 4, with the back panel's stave on (cloth/rig.js PANEL_STAVE): at 2 the bow, riding on the
  //  panel, came 13 mm into the quiver's tube at a sprint (bow-quiver.test.mjs), the back panel off plumb 37.6 deg at a
  //  jog (flap-jog, bar 35) and the tail's tip rippled 0.0158 m in a lance draw (tail-shape, bar 0.016); 3 still left the
  //  stave 2 mm into the tube; 4 passes all three)
  FULL_MAX: 4, LOOKS_MAX: Infinity,
  // (M4 w21, R-M4-81) FULL_MAX's look past the budget read 0 and kept the piece where it was: the stow row went deeper on
  // rungs 2-3 (-66.5 / -66.9 -> -77.9 / -78.0 mm, Node) and margins.mjs's Starter dodge on page 6 from 0.0798 to 0.039
  // (bar 0.05). Now no look is cut short (FULL_BUDGET false: FULL_MAX is read only when it is on, for a comparison).
  // Instead a later full look is cheaper: the frame's first full look of a piece also keeps a WIDE list, every cloth point
  // that could come within its reach + FAR of the piece there; a later full look whose piece moved less than FAR - CAND
  // from that place makes its list from the wide list alone (a point left off it is further than the full look's reach),
  // not from all of her clothes near the kit (5,000-6,000 points). Its answer is the full look's
  // (M4 w22, R-M4-82: the budget is back on (FULL_BUDGET true; the wide list is off with it). The wide list made every
  //  frame's first look of each piece read her clothes out to FAR (Node kitclear-walk, rung 2 sprint: the first looks
  //  1.0 -> 1.7 s of the walk's 2.1 s of looks), and the kit check's median step went 1.45 -> 2.6 ms. What 752ff461 fixed,
  //  the roll's look past the budget reading 0, is fixed where it was: the roll's leg pass (_offLegs in a roll) is not
  //  budgeted (this._free), so its tries read the full look (margins.mjs rung 1 page 6 dodge 0.039 -> 0.083; bar 0.05,
  //  margin 0.075). On her feet the budget holds, as at 23a0b75d)
  FULL_BUDGET: true, FAR: 0.1,
  ZONE: 0.3, FIELD: 0.015, GROUP: 0.05, SLACK: 0.05,
  MAX_TURN: 0.24, LEVER: 0.15, SHIFT: 0.25, MAX_SHIFT: 0.08, NEAR: 0.002, WATCH: 0.012,
  // (M4 w0d) the kit keeps off itself: the lance's line no nearer the bow's line than LANCE_BOW, nor the quiver's than
  // LANCE_QUIVER (m). Row A100's bars are 0.035 and 0.045; these keep 4-5 mm in hand. A push that would break one is
  // scaled back (see _keepApart), and a push that is worked out also has to keep these gaps (see _kitRows).
  LANCE_BOW: 0.039, LANCE_QUIVER: 0.05,
  // (M4 w20 fix round) over a long coat, the lance counts as under the bow (kitClear._lanceUnderBow) once the bow's line
  // passes this far (m) outside the lance's, and as outside it again this far the other way
  UNDER_HYS: 0.005,
  // (M4 w16, R-M4-58) the lance lies on her back UNDER the bow (carry.js STOW_IN): the bow keeps its line LANCE_BOW
  // outside the shaft's, and every point of its stave and string SHAFT_R + SHAFT_GAP from the shaft's axis (m), by
  // turning and sliding out on its own strap (_bowOffLance). SHAFT_N: how many points of the shaft are looked at
  SHAFT_R: 0.0145, SHAFT_GAP: 0.004, SHAFT_N: 24, BOW_STEP: 0.012, BOW_EASE: 0.5,
  // (M4 w16, R-M4-58) THE STRAP HOLDS THE LANCE ON HER BACK (_seatLance): when her clothes, her legs or the climb's
  // search leave the shaft more than SEAT_TO off her clothes, it is drawn in toward her back by the rest, at most
  // SEAT_STEP m a frame and SEAT_MAX in all; it looks SEAT_LOOK far for her clothes. In a roll the seat lets go at
  // SEAT_OUT per second (the roll packs the lance itself, stowkit.js _pressLance)
  // (M4 w19, R-M4-71) SEAT_DEAD: a draw in (or a give-back) under this (m) is not made: the strap holds where it is.
  //  OFF (0): at 0.001 the held bow's crouched draw took its lower limb into her hip (bow-hip.test.mjs bowUnstowCrouch
  //  0.064 m, floor 0.084) and the stave 1 mm into the quiver at a sprint (bow-quiver.test.mjs), at a801f634
  SEAT_DEAD: 0,
  SEAT_TO: 0.02, SEAT_STEP: 0.015, SEAT_STEP_UP: 0.035, SEAT_MAX: 0.16, SEAT_LOOK: 0.2, SEAT_OUT: 6,
  // (M4 w22) the draw stops SEAT_TO short of a cloth point ahead of the shaft within SEAT_AHEAD (m) of its axis (_ahead); 0: off
  SEAT_AHEAD: 0.03,
  // ...nor its shaft nearer her hair's and wrap's tails than SEAT_TAIL (m, less its radius; row A100's bar is 0.06)
  // (M4 w18 fix round, R-M4-64: 0.075 -> 0.1. The seat drew the shaft in until the tails were 0.075 off it, and a push the
  //  lance still carried from the sprint before (her legs', _legsOnFeet) held it there in a crouch: A100 Starter page 8
  //  crouched 0.077 m in Node margins.mjs, 0.128 before 2c4490b6. At 0.1: 0.0963 m at the worst over ten Starter pages,
  //  0.1301 over ten Veil pages, the row's other clauses unchanged)
  SEAT_TAIL: 0.1,
  // (M4 w16, R-M4-58) THE QUIVER'S STRAP (_seatQuiver): drawn in to her hip until SEAT_Q off her clothes, at most
  // SEAT_Q_STEP m a frame and SEAT_Q_MAX in all, never nearer her right arm's or leg's line than Q_LIMB (m, axis to axis)
  SEAT_Q: 0.012, SEAT_Q_STEP: 0.01, SEAT_Q_MAX: 0.12, Q_LIMB: 0.10,
  // (M4 w16 stow fix round, FIX LIST 2) the bow lies over the quiver (_bowOffLance): the tube's radius Q_R (m, the median
  // of its vertices off its axis, as the cloth reads it: 0.031) and the room Q_GAP (m) the bow keeps over it, in at most
  // Q_ROWS rows
  Q_R: 0.031, Q_GAP: 0.012, Q_ROWS: 4,
  // (M4 w0d) the lance's own MAX_TURN (rad): its slide off the bow uses up its strap's slack (MAX_SHIFT), so in a slide on
  // her back the Starter's back panel held it 3.9 mm off at 0.24
  LANCE_TURN: 0.3,
  // (M4 w0d) an outfit change reads her new clothes this many vertices a frame (about 1-2 ms on the page; see _steps)
  STEP: 4000,
  // (M4 w0d fix round) the most a new push moves the lance's far end in one frame (m), unless the cloth would then be
  // nearer than SAFE (m)
  STEP_MAX: 0.01, SAFE: 0.0055,
  // (M4 w0e) the quiver's look-out over her body (m; see the quiver's entry in _kitPart). WEDGE: a quiver left nearer
  // her clothes than this (m) after its pushes is caught between two parts of her (her back and her thigh in a roll's
  // tuck: each push off one brings it onto the other); it then tries short slides (WEDGE_STEP m) and turns (WEDGE_TURN
  // rad) along its hanger's three axes, up to WEDGE_TRIES rounds (half the step after a round that found nothing), and
  // keeps the one that leaves the widest gap
  // (M4 w17, R-M4-61) DENSE: each piece's triangles are sampled this often (m) besides its vertices (see _kitPart), and
  // DENSE_CLOTH her clothes' triangles (see _verts); 0: off. OFF FOR NOW. On (0.01 / 0.012) the stow row on real surfaces
  // (tools/gates/rung4/row.mjs) read far fewer steps with the kit inside her (rung 1: 190 of them, was 3,296; rung 4: 45,
  // was 1,764; standing, none), but it pushed the kit further off her than stow-gap.test.mjs allows (the bow 83-102 mm
  // off her in a climb, bar 70; the lance 60-74 mm in a slide, bar 50), the held bow's limb into her hip in the crouched
  // unstow (bow-hip.test.mjs 0.070, floor 0.084), and the tail's lowest droop in the lance draw to 9.5 deg (bar 12). Each
  // half alone broke stow-gap too. The pushes turn a whole piece about its strap, so clearing her belt by a few mm stands
  // the far end off; that is the next step
  // (M4 w17 fix round: and on it costs too much for 60 fps. Node tools/gates/rung4/kitclear-cost.mjs over the armoury's
  // five outfit changes: the bench's median frame 9.4-22.2 ms on (DENSE_CLOTH alone carries most of it), 2.0-5.2 ms off;
  // the check's own worst frame after setup 23.8-206.8 ms on, 1.7-10.0 off; the kit's half alone 7.9-29.7 ms. The
  // cloth's half samples every triangle of every near garment each frame. Off until it reads a fixed few points)
  DENSE: 0, DENSE_CLOTH: 0,
  QUIVER_ZONE: 0.45, WEDGE: 0.009, WEDGE_STEP: 0.008, WEDGE_TURN: 0.05, WEDGE_TRIES: 6,
  // (M4 w0e) the lance tries the same when it is caught (rung 3's skirt on her left thigh and the Starter's back panel
  // closed on its butt from both sides in the new roll: 3.7 mm), with turns of WEDGE_TURN_LANCE rad (about 1 cm at its
  // far end, as STEP_MAX)
  WEDGE_TURN_LANCE: 0.0125,
  // (M4 w0e fix round) in a roll her legs fold up under the stowed pieces: the bow's lower tip came 0.039 m from her right
  // calf (row A-stow-clearance: each piece's lowest LEG_LOW of height at least 0.05 m off a calf capsule, calf to ankle
  // 0.05 m round, or a heel capsule, ankle to ball 0.04 m). While she rolls, a piece nearer than LEG m is moved off her
  // legs by the short slides and turns a caught piece makes (WEDGE_*, times LEG_STEP: small, so it does not jump), up to
  // LEG_TRIES rounds, never nearer her clothes than it was (or than its own gap to them, if that is more)
  // (M4 w0e fix round) the bow's own short slides and turns when its pushes leave it nearer her clothes than BOW_WEDGE m
  // (see `update`), BOW_WEDGE_K of the quiver's steps
  BOW_WEDGE: 0.0055, BOW_WEDGE_K: 0.1,
  // (M4 w18 fix round, R-M4-64: LEG 0.06 -> 0.09, the roll's own target; A-stow-clearance's dodge on Starter page 6 read
  //  0.0624 m in Node at c73887fd, margin 0.075)
  LEG: 0.09, LEG_LOW: 0.06, LEG_CALF: 0.05, LEG_HEEL: 0.04, LEG_TRIES: 8, LEG_STEP: 0.25,
  // (M4 w22, R-M4-82 item 3) in a roll, the lance's shaft kept this far (m) off her calf and heel capsules too (see
  // _legGap; < 0: off). Node rung4/row.mjs --rung 4 --only roll --three, the shaft at her calves: -46.8 / -43.4 / -35.4 mm ->
  // 3.8 / 2.3 / 8.5 at 0.012 (at 0.005: 0.7 / -35.4 / -22.5, before the shaft through her calf counted as deep)
  SHAFT_LEG: 0.012,
  // (M4 w17 fix round, FIX LIST 5) a piece nearer her legs than LEG_DEEP (m) is caught between her leg and her clothes (the
  // standing roll's first frame on uneven steps: the quiver 0.0199 m from her right calf, Node stow-legs --jitter 0.4, bar
  // 0.05); then the slides and turns are full size (LEG_DEEP_STEP of the WEDGE_* steps), up to LEG_DEEP_TRIES rounds, and
  // may bring her clothes as near as LEG_DEEP_FLOOR (m; the stow row's bar is under it), not only as near as they were
  LEG_DEEP: 0.04, LEG_DEEP_STEP: 1, LEG_DEEP_TRIES: 12, LEG_DEEP_FLOOR: 0.004,
  // (M4 w19 fix round) caught that deep, a piece's slide may reach LEG_DEEP_CAP times MAX_SHIFT (its turn, LEG_DEEP_CAP_TURN
  //  times its cap: kept at 1. At 1.5 for both, the Veil-less rung 2's roll put the quiver 167 mm through the left side
  //  panel at one step (Node rung4/row.mjs, was 32 mm); the slide alone reads 29 mm there. The reading is touchy: slide
  //  1.3 read 112 mm)
  LEG_DEEP_CAP: 1.5, LEG_DEEP_CAP_TURN: 1,
  // (M4 w18, R-M4-64) on her feet (a sprint, a crouch, a crouch walk) the quiver and the lance keep their feet LEG_WALK (m)
  // off her calf and heel capsules (row A-stow-clearance's bar is 0.05; R-M4-64 asks 1.5 times it in Node): _legsOnFeet,
  // by twice a roll's step (LEG_STEP): at 0.08 and a roll's step the crouch walk's worst Starter page was 0.068 (her heel
  // comes up faster than the short slides go), at 0.09 and 0.5 0.071-0.091 over ten pages. (Fix round, not changed: at a
  // sprint the quiver is at its strap's slack, MAX_SHIFT, and its turn near MAX_TURN. 0.1 lifted the sprint's worst over
  // twenty Starter pages from 0.067 to 0.0713 m but put the bow's stave 1 mm into the tube, bow-quiver.test.mjs; 0.11
  // moved the miss to the roll's first frame, 0.0656; full steps left the lance 51 mm off her back, stow-gap, bar 50)
  LEG_WALK: 0.09, LEG_WALK_STEP: 0.5,
  // (M4 w8, R-M4-28) while she rolls, no push takes a piece deeper under the ground than FLOOR (m), or deeper than it
  // was before the push if the pose already put it there. Pushed off her boots, the quiver went 0.048 m further into the
  // ground in one step (rung 3 standing roll: 0.003 m under before the push, 0.051 after; the roll-kit row's bar is 0.05).
  // FLOOR_PTS: about how many of the piece's points are read for it
  // (M4 w19: 0.035 -> 0. The roll now lifts her so the bow and the quiver stay over the ground (locomotionDriver.js
  //  ROLL_KIT_SINK_BOW/_QUIVER); a push may no longer take them back under it: Node margins.mjs dodge, rung 4, the quiver
  //  0.0012-0.0057 m under at 0.035, 0.0001 over at 0)
  FLOOR: 0.0, FLOOR_PTS: 1200,
  // (M4 w0g, R-M4-32) the lance's middle stays within MID_MAX (m) of her upper back (row A100 reads it from spine_03 moved
  // MID_BACK m back, bar 0.30). At a sprint her clothes pushed it out to 0.305 m on one Starter page in six. A push that
  // would take it past MID_MAX is scaled back, as long as her clothes stay at least SAFE away (the stow row's bar is 0.004)
  MID_MAX: 0.27, MID_BACK: 0.13,
  // (R-M4-36) MID_MAX 0.27 (was 0.265): A100's line is now 0.28 m on the page. In Node the Starter's sprint reads at most
  // 0.254 m, so the pull-in never starts there; at 0.265 it started at a sprint, and the bow's and quiver's pushes that
  // made room for it carried into the next roll (rung 1: the quiver 1.3 mm from her clothes, bar 4 mm)
  // off a sprint, the share of the pull-in let go each frame (0.1: about nine tenths gone in 22 frames, 0.37 s)
  MID_BACK_K: 0.1,
  // (M4 w17, A100 "bow-draw: tilt 28.47-28.66 deg" on one Starter page at f40cfa7a, bar 30-60 deg) the stowed lance's line
  // (as A100 reads it: lowest to highest vertex, against her up) is kept TILT_LO..TILT_HI deg from upright, 1 deg inside
  // the row's band, by a turn about its strap point (see _tiltBand)
  TILT_LO: 31, TILT_HI: 59,
  // (M4 w18, R-M4-64) after every other push, her hair's and wrap's tails no nearer the lance's line (as A100 reads it,
  // less SHAFT_R) than TAIL_KEEP (m; A100's bar is 0.06, R-M4-64 asks 1.5 times it in Node): the lance slides off the
  // nearest tail by what is missing, at most TAIL_STEP a frame, within MAX_SHIFT in all, its middle no further off her back
  // than TAIL_MID (A100's bar 0.30), by halves if her clothes, the bow or the quiver would come nearer (see _offTails)
  TAIL_KEEP: 0.095, TAIL_STEP: 0.03, TAIL_MID: 0.28,
};

const ARM_RE = /^(upperarm_|lowerarm_|hand_|thumb_|index_|middle_|ring_|pinky_)/;
/** joints the bow rides (spine_02) or nearly rides: cloth fully on them cannot come at it (the lance moves on its carry) */
const RIDES = { bow: { spine_02: 0.02, spine_03: 0.06, spine_01: 0.08 }, lance: {}, quiver: {} };
/** cloth that swings on its own (the cloth solver's particles, the spring chains): all of it is looked at, near or far */
const FREE_RE = /^(cl_|dyn_|coat_)/;   // (cloth that swings far: the sims' particles and rung 4's back-panel joints)
/**
 * (M4 w0d) cloth on her legs swings far too: standing, rung 3's skirt on her left thigh hangs 0.33 m from the lance (past
 * ZONE), and in a jog it swings back to 2 mm of the lance's butt. Cloth on a leg is looked at out to LEG_ZONE (m).
 */
const LEG_RE = /^(thigh_|calf_)/, LEG_ZONE = 0.6;
/**
 * (M4 w21, R-M4-77) ... and out to LEG_ZONE_COAT under a long coat. Over the Veil's coat the lance hangs outside the bow,
 * and in the roll's tuck her right shin comes up across its shaft: the stow row on rung 4 read the lance 37-51 mm into the
 * Starter's trousers at her right calf in all three runs (roll k 0.2-0.25), points standing 0.6-1.0 m off it that the
 * check never looked at. Rung 4, three runs: -41.8 / -51.2 / -37.4 -> -35.5 / -62.7 / -32.9 mm (median -41.8 -> -35.5).
 * Not without a coat: there rung 1's roll went 39 -> 140 mm deep in one run of three (Node, rung4/row.mjs --three)
 */
const LEG_ZONE_COAT = 1.0;
/**
 * (M4 w0g, R-M4-28) ... and cloth on her feet (her shoes) out to FOOT_ZONE (m): in a roll's tuck her right foot folds up
 * under the quiver, and the Starter's shoe toe came 3.9 mm from it unseen (standing, her shoes are 0.8-0.9 m off it).
 */
const FOOT_RE = /^(foot_|ball_)/, FOOT_ZONE = 1.0;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _r = new THREE.Vector3(), _n = new THREE.Vector3(), _o = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _sp0 = new THREE.Vector3(), _sp1 = new THREE.Vector3();
const _mc = new THREE.Vector3(), _mS = new THREE.Vector3(), _mL = new THREE.Vector3(), _mR = new THREE.Vector3(), _mU = new THREE.Vector3(), _mF = new THREE.Vector3(), _mS0 = new THREE.Vector3(), _mT0 = new THREE.Vector3();
const _fS = new THREE.Vector3(), _fT = new THREE.Vector3(), _fS2 = new THREE.Vector3(), _fT2 = new THREE.Vector3();
const _tD = new THREE.Vector3(), _tU = new THREE.Vector3(), _tA = new THREE.Vector3(), _tS0 = new THREE.Vector3();   // (_tiltBand)
const _tN = new THREE.Vector3();   // (_tailGapW, _offTails)
const _lgS0 = new THREE.Vector3(), _lgT0 = new THREE.Vector3();   // (_legsOnFeet)
const _lgA = new THREE.Vector3(), _lgB = new THREE.Vector3(), _lgC = new THREE.Vector3(), _lgP = new THREE.Vector3();
const _lgS = new THREE.Vector3(), _lgE = new THREE.Vector3(), _lgQ = new THREE.Vector3();   // (_legGap: the shaft)
const _ahA = new THREE.Vector3(), _ahB = new THREE.Vector3(), _ahU = new THREE.Vector3(), _ahN = new THREE.Vector3();   // (_ahead)
/** the distance from p to the segment a-b */
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1e-12;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = p.x - a.x - dx * t, ey = p.y - a.y - dy * t, ez = p.z - a.z - dz * t;
  return Math.sqrt(ex * ex + ey * ey + ez * ez);
}
const _Ki = new THREE.Matrix4(), _KiS = new THREE.Matrix4(), _cM = new THREE.Matrix4(), _mI = new THREE.Matrix4();
// (the cell and its 26 neighbours)
const _NB = [], _NBy = [], _NBz = [];
for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { _NB.push(a); _NBy.push(b); _NBz.push(c); }
/** the contacts under TARGET this pass, at most NC: [gap, kit point x y z (world), cloth point x y z, cloth point index] */
const NC = 10, NK = 2, _C = new Float64Array(NC * 8);
let _nc = 0;
const _st0 = new THREE.Vector3(), _tr0 = new THREE.Vector3();
const _uT = new THREE.Vector3(), _uS = new THREE.Vector3(), _uB = new THREE.Vector3(), _uR = new THREE.Vector3();
/** the push's unknowns (the turn x y z, the shift x y z over SHIFT) and each contact's row of them */
const _X6 = new Float64Array(6), _A6 = new Float64Array((NC + NK) * 6), _S6 = new Float64Array(NC + NK);
// (M4 w0d: the kit's own lines, world: two ends of each, and the nearest points between two of them)
const _la = new THREE.Vector3(), _lb = new THREE.Vector3(), _ma = new THREE.Vector3(), _mb = new THREE.Vector3();
const _sF = new THREE.Vector3(), _tF = new THREE.Vector3(), _eD = new THREE.Vector3(), _eT = new THREE.Vector3(), _eS = new THREE.Vector3(), _eQ = new THREE.Vector3(), _eP = new THREE.Vector3(), _eA = new THREE.Vector3(), _eB = new THREE.Vector3();
const _qa = new THREE.Vector3(), _qb = new THREE.Vector3(), _qm = new THREE.Vector3(), _qn = new THREE.Vector3(), _qw = new THREE.Vector3();
const _trS = new THREE.Vector3(), _trE = new THREE.Vector3(), _pp = new THREE.Vector3(), _pq = new THREE.Vector3(), _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _d3 = new THREE.Vector3();

/**
 * The nearest points of segments AB and CD: into `p` (on AB) and `q` (on CD). Returns the distance between them.
 * (The usual clamp-and-project form; a and b are never both zero-length here.)
 */
export function segSegPts(A, B, C, D, p, q) {
  const d1 = _d1.subVectors(B, A), d2 = _d2.subVectors(D, C), r = _d3.subVectors(A, C);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  let s = den > 1e-12 ? (b * f - c * e) / den : 0;
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  let t = e > 1e-12 ? (b * s + f) / e : 0;
  if (t < 0) { t = 0; s = a > 1e-12 ? -c / a : 0; } else if (t > 1) { t = 1; s = a > 1e-12 ? (b - c) / a : 0; }
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  p.copy(A).addScaledVector(d1, s);
  q.copy(C).addScaledVector(d2, t);
  return p.distanceTo(q);
}

/** out = the turn by the rotation vector (x, y, z) (its length the angle). */
export function quatOfVec(out, x, y, z) {
  const a = Math.sqrt(x * x + y * y + z * z);
  if (a < 1e-9) { out.set(0, 0, 0, 1); return out; }
  const s = Math.sin(a / 2) / a;
  out.set(x * s, y * s, z * s, Math.cos(a / 2));
  return out;
}

/** Bring `o`'s world matrix up to date from its parent chain (bones only), once per stamp. */
function fresh(o, stamp) {
  if (o._r5k === stamp) return;
  const p = o.parent;
  if (p && p.isBone) fresh(p, stamp);
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (p) o.matrixWorld.multiplyMatrices(p.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix);
  o._r5k = stamp;
}

export class KitClear {
  /** (probes: called with each near contact, `(piece, gap, push)`) */
  static debug = null;
  /** (probes: called before a push with each contact it pushes off, `(piece, gap, cloth joint, cloth mesh, cloth point)`) */
  static contacts = null;
  /** (M4 w19, R-M4-72) the pieces keep out of her rigid trunk clothes (kitShell.js); false: off (a probe) */
  static shell = true;

  /** `kit` the HeroStowKit (attached). */
  constructor(kit) {
    this.kit = kit;
    this.stamp = 1;
    this.row = undefined;
    this.ok = false;
    this.pieces = [];
    this.slots = [];
    this._slotKey = new Map();
    this._job = null;
    this.info = { bow: 0, lance: 0, quiver: 0, bowGap: 1, lanceGap: 1, quiverGap: 1 };
  }

  /** A joint of a skinned mesh as a skinning slot in the set `B` (its K matrix: bind space -> world, once a stamp). */
  _slot(mesh, bi, B = this) {
    const key = `${mesh.uuid}:${bi}`;
    let k = B._slotKey.get(key);
    if (k !== undefined) return k;
    k = B.slots.length;
    const bone = mesh.skeleton.bones[bi];
    bone._r5k = 0;
    B.slots.push({ mesh, bone, inv: mesh.skeleton.boneInverses[bi], K: new THREE.Matrix4(), at: 0 });
    B._slotKey.set(key, k);
    return k;
  }

  /** The slot's K this stamp: mesh.matrixWorld x bindMatrixInverse x bone.matrixWorld x boneInverse (elements). */
  _K(k, slots = this.slots) {
    const S = slots[k];
    if (S.at !== this.stamp) {
      fresh(S.bone, this.stamp);
      const m = S.mesh;
      if (m._r5MAt !== this.stamp) { m._r5MAt = this.stamp; m._r5M0.multiplyMatrices(m.matrixWorld, m.bindMatrixInverse); }
      S.K.multiplyMatrices(S.bone.matrixWorld, S.inv).premultiply(m._r5M0);
      S.at = this.stamp;
    }
    return S.K.elements;
  }

  /**
   * Build the fields and the cloth groups for the outfit she wears now, all at once (the first frame, and the probes).
   * An outfit change later runs the same work spread over a few frames instead (see `update`).
   */
  build() {
    const job = this._steps();
    while (!job.next().done);
  }

  /**
   * (M4 w0d) The kit's own part of the setup, once per kit (it does not change with her clothes): each piece's points,
   * its line, its distance field, its points binned by cell, and a coarse copy of its points (5 cm cells) for the quick
   * "is this cloth near?" test. Building the field took most of an outfit change's 150-270 ms (Node).
   */
  _kitPart(km) {
    const C = this._kitCache;
    if (C && C.geo === km.geometry) return C;
    const kit = this.kit, P = km.geometry.getAttribute('_piece'), kpos = km.geometry.getAttribute('position');
    const out = { geo: km.geometry, pieces: {} };
    this._kitCache = out;
    if (!P) return out;
    const defs = [
      // (M4 w0d: the bow goes in under a panel that swung over it too, as the quiver does: it lies under the lance, so out
      //  through the panel is toward the lance; the Starter's back panel held it 2.5-3.8 mm off in a slide)
      { name: 'bow', bit: 2, sock: kit.bowSocket, low: 0.6, under: true },
      { name: 'lance', bit: 1, sock: kit.socket, low: 1 },
      // (M4 w0e: the quiver looks further over her body, QUIVER_ZONE: in a roll's tuck her lower back comes onto its foot
      //  from 0.3-0.45 m away, unseen, and the row read 2.2 mm)
      { name: 'quiver', bit: 4, sock: kit.quiverSocket, low: 1, under: true, zone: KIT_CLEAR.QUIVER_ZONE },
    ];
    for (const D of defs) {
      if (!D.sock) continue;
      const sockIdx = km.skeleton.bones.indexOf(D.sock);
      if (sockIdx < 0) continue;
      const Ks = new THREE.Matrix4().multiplyMatrices(D.sock.matrixWorld, km.skeleton.boneInverses[sockIdx]).premultiply(new THREE.Matrix4().multiplyMatrices(km.matrixWorld, km.bindMatrixInverse));
      const sc = new THREE.Vector3().setFromMatrixColumn(Ks, 0).length() || 1;     // metres per unit of the piece's space
      // the piece's lower part: bind-space points, and world points now
      const all = [];
      for (let i = 0; i < kpos.count; i++) if (Math.round(P.getX(i)) & D.bit) all.push(i);
      if (all.length < 8) continue;
      const bp = all.map((i) => new THREE.Vector3().fromBufferAttribute(kpos, i).applyMatrix4(km.bindMatrix));
      // (M4 w0d) the piece's line, as row A100 reads it: its lowest and its highest vertex in the kit file
      let iLo = all[0], iHi = all[0];
      for (const i of all) { if (kpos.getY(i) < kpos.getY(iLo)) iLo = i; if (kpos.getY(i) > kpos.getY(iHi)) iHi = i; }
      const line = [new THREE.Vector3().fromBufferAttribute(kpos, iLo).applyMatrix4(km.bindMatrix), new THREE.Vector3().fromBufferAttribute(kpos, iHi).applyMatrix4(km.bindMatrix)];
      const wp = bp.map((v) => v.clone().applyMatrix4(Ks));
      let y0 = Infinity, y1 = -Infinity;
      for (const q of wp) { if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y; }
      const pick = [];
      wp.forEach((q, k) => { if (q.y <= y0 + (y1 - y0) * D.low + 1e-6) pick.push(k); });
      // (M4 w17, R-M4-61: the piece's SURFACE, not only its vertices. The lance's shaft is long triangles between rings
      //  and the bow's stave long strips, so her clothes' points found the nearest vertex 5-15 cm off where the surface
      //  was 1 cm off, and her belt and the Starter's back panel passed through the lance's butt and the bow's lower limb:
      //  the stow row on real surfaces (tools/gates/rung4/row.mjs, stow-pen.mjs) read the lance 26-33 mm and the bow 16-31
      //  mm into them standing, rung 1. Every triangle of the piece's part is sampled every DENSE m as well)
      const pj = new Map(); pick.forEach((k, j) => pj.set(all[k], j));
      const extra = [];
      { const ix = km.geometry.index, sp = KIT_CLEAR.DENSE / sc;
        if (ix && sp > 0) for (let t = 0; t < ix.count; t += 3) {
          const a = pj.get(ix.getX(t)), b = pj.get(ix.getX(t + 1)), c = pj.get(ix.getX(t + 2));
          if (a === undefined || b === undefined || c === undefined) continue;
          const A = bp[pick[a]], Bv = bp[pick[b]], Cv = bp[pick[c]];
          const n = Math.min(64, Math.ceil(Math.max(A.distanceTo(Bv), Bv.distanceTo(Cv), Cv.distanceTo(A)) / sp));
          if (n < 2) continue;
          for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
            if ((i === 0 && j === 0) || (i === n) || (j === n)) continue;   // (the corners are the vertices)
            const u = i / n, v = j / n, w = 1 - u - v;
            extra.push(A.x * w + Bv.x * u + Cv.x * v, A.y * w + Bv.y * u + Cv.y * v, A.z * w + Bv.z * u + Cv.z * v);
          }
        } }
      // (a sample within DENSE / 2 of one already kept is dropped: shared edges are sampled from both sides)
      const keepX = [];
      { const h = new Set(), q = KIT_CLEAR.DENSE * 0.5 / sc;
        for (const k of pick) h.add(`${Math.round(bp[k].x / q)},${Math.round(bp[k].y / q)},${Math.round(bp[k].z / q)}`);
        for (let e = 0; e < extra.length; e += 3) { const key = `${Math.round(extra[e] / q)},${Math.round(extra[e + 1] / q)},${Math.round(extra[e + 2] / q)}`; if (h.has(key)) continue; h.add(key); keepX.push(extra[e], extra[e + 1], extra[e + 2]); } }
      const nk = pick.length + keepX.length / 3, kV = new Float32Array(nk * 3);
      pick.forEach((k, j) => { kV[j * 3] = bp[k].x; kV[j * 3 + 1] = bp[k].y; kV[j * 3 + 2] = bp[k].z; });
      kV.set(keepX, pick.length * 3);
      // the field, in the piece's space: cells of FIELD m out to RANGE + a cell past the piece
      const cell = KIT_CLEAR.FIELD / sc, mar = (KIT_CLEAR.RANGE + 2 * KIT_CLEAR.FIELD) / sc;
      const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
      for (const k of pick) { lo.min(bp[k]); hi.max(bp[k]); }
      lo.subScalar(mar); hi.addScalar(mar);
      const nx = Math.ceil((hi.x - lo.x) / cell) + 1, ny = Math.ceil((hi.y - lo.y) / cell) + 1, nz = Math.ceil((hi.z - lo.z) / cell) + 1;
      const fD = new Float32Array(nx * ny * nz).fill(Infinity), fI = new Int32Array(nx * ny * nz).fill(-1);
      const reach = Math.ceil(mar / cell);
      for (let j = 0; j < nk; j++) {
        const x = kV[j * 3], y = kV[j * 3 + 1], z = kV[j * 3 + 2];
        const cx = Math.round((x - lo.x) / cell), cy = Math.round((y - lo.y) / cell), cz = Math.round((z - lo.z) / cell);
        for (let a = Math.max(0, cx - reach); a <= Math.min(nx - 1, cx + reach); a++) {
          for (let b = Math.max(0, cy - reach); b <= Math.min(ny - 1, cy + reach); b++) {
            for (let c = Math.max(0, cz - reach); c <= Math.min(nz - 1, cz + reach); c++) {
              const dx = lo.x + a * cell - x, dy = lo.y + b * cell - y, dz = lo.z + c * cell - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * sc;
              const id = a + nx * (b + ny * c);
              if (d < fD[id]) { fD[id] = d; fI[id] = j; }
            }
          }
        }
      }
      // the kit points binned by cell (floor), so a lookup of a cell and its 26 neighbours finds every kit point within
      // one cell (FIELD m) of a cloth point: the exact gap, not the nearest point of a neighbour's centre
      const ncell = nx * ny * nz, bS = new Int32Array(ncell + 1), bK = new Int32Array(nk), bC = new Int32Array(nk);
      for (let j = 0; j < nk; j++) {
        const a = Math.floor((kV[j * 3] - lo.x) / cell), b = Math.floor((kV[j * 3 + 1] - lo.y) / cell), c = Math.floor((kV[j * 3 + 2] - lo.z) / cell);
        bC[j] = a + nx * (b + ny * c); bS[bC[j] + 1]++;
      }
      for (let i = 0; i < ncell; i++) bS[i + 1] += bS[i];
      { const fill = bS.slice(0, ncell); for (let j = 0; j < nk; j++) bK[fill[bC[j]]++] = j; }
      // the coarse copy: the piece's points by 5 cm cell, each cell's centre and how far its points reach from it
      const cc = new Map(), CC = 0.05 / sc;
      for (let j = 0; j < nk; j++) {
        const x = kV[j * 3], y = kV[j * 3 + 1], z = kV[j * 3 + 2], key = `${Math.floor(x / CC)},${Math.floor(y / CC)},${Math.floor(z / CC)}`;
        let e = cc.get(key); if (!e) cc.set(key, (e = [])); e.push(j);
      }
      const nc = cc.size, cP = new Float32Array(nc * 3), cR = new Float32Array(nc);
      let ci = 0;
      for (const js of cc.values()) {
        let x = 0, y = 0, z = 0;
        for (const j of js) { x += kV[j * 3]; y += kV[j * 3 + 1]; z += kV[j * 3 + 2]; }
        x /= js.length; y /= js.length; z /= js.length;
        let r = 0;
        for (const j of js) r = Math.max(r, Math.hypot(kV[j * 3] - x, kV[j * 3 + 1] - y, kV[j * 3 + 2] - z));
        cP[ci * 3] = x; cP[ci * 3 + 1] = y; cP[ci * 3 + 2] = z; cR[ci] = r * sc + 1e-4; ci++;
      }
      // (M4 w0e) the piece's foot: its lowest LEG_LOW of height in the kit file (as row A-stow-clearance picks it), bind space
      let fy0 = Infinity, fy1 = -Infinity;
      for (const i of all) { const y = kpos.getY(i); if (y < fy0) fy0 = y; if (y > fy1) fy1 = y; }
      const fIx = all.filter((i) => kpos.getY(i) <= fy0 + (fy1 - fy0) * KIT_CLEAR.LEG_LOW);
      const foot = new Float32Array(fIx.length * 3);
      fIx.forEach((i, j) => { _v.fromBufferAttribute(kpos, i).applyMatrix4(km.bindMatrix); foot[j * 3] = _v.x; foot[j * 3 + 1] = _v.y; foot[j * 3 + 2] = _v.z; });
      out.pieces[D.name] = { D, sockIdx, sc, kV, nk, line, lo, cell, nx, ny, nz, fD, fI, bS, bK, cP, cR, nc, maxR: Math.max(...cR), foot };
    }
    // the bow's upper strap (its turn's pivot), in spine_02's frame: 85 % of the way up the stave
    if (out.pieces.bow) {
      let lo = null, hi = null;
      const v = new THREE.Vector3();
      for (let i = 0; i < kpos.count; i++) {
        if (!(Math.round(P.getX(i)) & 2)) continue;
        v.fromBufferAttribute(kpos, i); km.applyBoneTransform(i, v); km.localToWorld(v);
        if (!lo || v.y < lo.y) lo = v.clone();
        if (!hi || v.y > hi.y) hi = v.clone();
      }
      out.pieces.bow.pivotL = kit.bowSocket.parent.worldToLocal(lo.lerp(hi, 0.85));
    }
    return out;
  }

  /**
   * (M4 w0d) A cloth mesh's vertices as plain arrays, kept per geometry (they do not change): bind points `vb`, bind
   * normals `nb`, joints `si` and weights `sw` (4 a vertex).
   * (M4 w17, R-M4-61) ...and points on its triangles between them, every DENSE_CLOTH m (`count` counts them; the first
   * `n0` are the vertices, each later one has its triangle's corners in `corner`). Her belt's and the Starter's back
   * panel's vertices lie 3-5 cm apart, and the bow's stave and the lance's butt passed through the cloth between them
   * (the stow row on real surfaces read them 16-45 mm in). A point's joints are its corners' (by its barycentric share),
   * the four heaviest kept.
   */
  _verts(m) {
    const g = m.geometry, c = g.userData._r5kv;
    if (c && c.bind === m.bindMatrix.elements.join()) return c;
    const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, nrm = g.attributes.normal;
    if (!pos || !si || !sw) return null;
    const n0 = pos.count, v = new THREE.Vector3();
    const b0 = new Float32Array(n0 * 3), m0 = new Float32Array(n0 * 3);
    for (let i = 0; i < n0; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.bindMatrix); b0[i * 3] = v.x; b0[i * 3 + 1] = v.y; b0[i * 3 + 2] = v.z;
      if (nrm) { v.fromBufferAttribute(nrm, i).transformDirection(m.bindMatrix); m0[i * 3] = v.x; m0[i * 3 + 1] = v.y; m0[i * 3 + 2] = v.z; }
    }
    // the samples: barycentric (u, v) on triangle (a, b, c), every DENSE_CLOTH along its longest edge, corners excluded
    const S = [], ix = g.index, sp = KIT_CLEAR.DENSE_CLOTH;
    if (ix && sp > 0) {
      const seen = new Set(), q = sp * 0.5;
      for (let t = 0; t + 2 < ix.count; t += 3) {
        const a = ix.getX(t), b = ix.getX(t + 1), cc = ix.getX(t + 2);
        const L = Math.max(Math.hypot(b0[a * 3] - b0[b * 3], b0[a * 3 + 1] - b0[b * 3 + 1], b0[a * 3 + 2] - b0[b * 3 + 2]),
          Math.hypot(b0[b * 3] - b0[cc * 3], b0[b * 3 + 1] - b0[cc * 3 + 1], b0[b * 3 + 2] - b0[cc * 3 + 2]),
          Math.hypot(b0[cc * 3] - b0[a * 3], b0[cc * 3 + 1] - b0[a * 3 + 1], b0[cc * 3 + 2] - b0[a * 3 + 2]));
        const n = Math.min(16, Math.ceil(L / sp));
        if (n < 2) continue;
        for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
          if ((i === 0 && j === 0) || i === n || j === n) continue;
          const u = i / n, w = j / n, z = 1 - u - w;
          const x = b0[a * 3] * z + b0[b * 3] * u + b0[cc * 3] * w, y = b0[a * 3 + 1] * z + b0[b * 3 + 1] * u + b0[cc * 3 + 1] * w, zz = b0[a * 3 + 2] * z + b0[b * 3 + 2] * u + b0[cc * 3 + 2] * w;
          const key = `${Math.round(x / q)},${Math.round(y / q)},${Math.round(zz / q)}`;
          if (seen.has(key)) continue; seen.add(key);
          S.push(a, b, cc, z, u, w);
        }
      }
    }
    const ns = S.length / 6, n = n0 + ns, vb = new Float32Array(n * 3), nb = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), corner = new Int32Array(ns * 3);
    vb.set(b0); nb.set(m0);
    for (let i = 0; i < n0; i++) {
      I[i * 4] = si.getX(i); I[i * 4 + 1] = si.getY(i); I[i * 4 + 2] = si.getZ(i); I[i * 4 + 3] = si.getW(i);
      W[i * 4] = sw.getX(i); W[i * 4 + 1] = sw.getY(i); W[i * 4 + 2] = sw.getZ(i); W[i * 4 + 3] = sw.getW(i);
    }
    const jw = new Map();
    for (let k = 0; k < ns; k++) {
      const o = k * 6, i = n0 + k, cs = [S[o], S[o + 1], S[o + 2]], bw = [S[o + 3], S[o + 4], S[o + 5]];
      corner[k * 3] = cs[0]; corner[k * 3 + 1] = cs[1]; corner[k * 3 + 2] = cs[2];
      let nx = 0, ny = 0, nz = 0;
      jw.clear();
      for (let e = 0; e < 3; e++) {
        const vi = cs[e], f = bw[e];
        vb[i * 3] += b0[vi * 3] * f; vb[i * 3 + 1] += b0[vi * 3 + 1] * f; vb[i * 3 + 2] += b0[vi * 3 + 2] * f;
        nx += m0[vi * 3] * f; ny += m0[vi * 3 + 1] * f; nz += m0[vi * 3 + 2] * f;
        for (let q = 0; q < 4; q++) { const wq = sw.getComponent(vi, q) * f; if (wq > 0) { const jq = si.getComponent(vi, q); jw.set(jq, (jw.get(jq) || 0) + wq); } }
      }
      const nl = Math.hypot(nx, ny, nz) || 1; nb[i * 3] = nx / nl; nb[i * 3 + 1] = ny / nl; nb[i * 3 + 2] = nz / nl;
      const top = [...jw].sort((x, y) => y[1] - x[1]).slice(0, 4); let tw = 0; for (const [, w] of top) tw += w;
      top.forEach(([j, w], q) => { I[i * 4 + q] = j; W[i * 4 + q] = w / (tw || 1); });
    }
    return (g.userData._r5kv = { bind: m.bindMatrix.elements.join(), vb, nb, si: I, sw: W, count: n, n0, corner });
  }

  /** Which of a mesh's vertices a drawn triangle uses now (a covered piece's are not drawn: coatSwing.js coverUnder). */
  _used(m, V = null) {
    const g = m.geometry, ix = g.index, n0 = g.attributes.position.count, n = V ? V.count : n0, used = new Uint8Array(n);
    if (!ix) used.fill(1); else { const e = Math.min(ix.count, g.drawRange.start + g.drawRange.count), a = ix.array; for (let t = g.drawRange.start; t < e; t++) used[a[t]] = 1; }
    // (M4 w17: a point on a triangle is drawn when its three corners are)
    if (V && V.corner) { const C = V.corner; for (let k = 0; k < n - V.n0; k++) used[V.n0 + k] = (used[C[k * 3]] && used[C[k * 3 + 1]] && used[C[k * 3 + 2]]) ? 1 : 0; }
    return used;
  }

  /**
   * (M4 w0d) The setup as a job of small steps (a generator: each `next()` does one step). An outfit change used to do it
   * all in the frame the new clothes went on: 141-143 ms frames on the page (hour two leg 5, the first hour's quest end),
   * 150-270 ms in Node (tools/gates/rung4/kitclear-cost.mjs). Now the kit's own part is built once and kept; her clothes
   * are read STEP vertices at a time, each against the pieces where they are that frame; and the new set takes over only
   * when it is whole. Until then the pieces hold the pushes they had.
   */
  *_steps() {
    const kit = this.kit, model = kit.player.model, outfit = kit.player.hero?.outfit;
    const row = outfit?.row ?? null;
    const km = kit.meshes[0];
    if (!km) return;
    model.updateMatrixWorld(true);
    const KP = this._kitPart(km);
    const B = { slots: [], _slotKey: new Map() };
    const cloth = [];
    model.traverse((o) => { if (o.isSkinnedMesh && o.visible && /^outfit:/.test(o.userData?.heroPart || '') && o.name !== 'Caster') cloth.push(o); });
    for (const m of [km, ...cloth]) { if (!m._r5M0) m._r5M0 = new THREE.Matrix4(); m._r5MAt = 0; }
    const names = ['bow', 'lance', 'quiver'].filter((n) => KP.pieces[n]);
    const T = names.map((n) => {
      const K = KP.pieces[n];
      return { K, near: [], sockSlot: this._slot(km, K.sockIdx, B), cw: new Float32Array(K.nc * 3), box: new Float32Array(6), wp: null, rides: RIDES[n] || {} };
    });
    const STEP = KIT_CLEAR.STEP;
    // each piece where it is now: its coarse cells in the world, their box, and (only if needed) all its points
    const placePieces = () => {
      this.stamp = (this.stamp + 1) & 0x3fffffff;
      for (const t of T) {
        const E = this._K(t.sockSlot, B.slots), cP = t.K.cP, cw = t.cw, bx = t.box;
        bx[0] = bx[1] = bx[2] = Infinity; bx[3] = bx[4] = bx[5] = -Infinity;
        for (let c = 0; c < t.K.nc; c++) {
          const x = cP[c * 3], y = cP[c * 3 + 1], z = cP[c * 3 + 2], r = t.K.cR[c];
          const wx = E[0] * x + E[4] * y + E[8] * z + E[12], wy = E[1] * x + E[5] * y + E[9] * z + E[13], wz = E[2] * x + E[6] * y + E[10] * z + E[14];
          cw[c * 3] = wx; cw[c * 3 + 1] = wy; cw[c * 3 + 2] = wz;
          if (wx - r < bx[0]) bx[0] = wx - r; if (wy - r < bx[1]) bx[1] = wy - r; if (wz - r < bx[2]) bx[2] = wz - r;
          if (wx + r > bx[3]) bx[3] = wx + r; if (wy + r > bx[4]) bx[4] = wy + r; if (wz + r > bx[5]) bx[5] = wz + r;
        }
        t.wp = null;
      }
    };
    // is the cloth point (px, py, pz) within r of piece t? (quick: by the coarse cells; exact only where they cannot tell)
    const within = (t, r, px, py, pz) => {
      const bx = t.box;
      if (px < bx[0] - r || py < bx[1] - r || pz < bx[2] - r || px > bx[3] + r || py > bx[4] + r || pz > bx[5] + r) return false;
      const cw = t.cw, cR = t.K.cR, mR = t.K.maxR;
      let m2 = Infinity;
      for (let c = 0; c < t.K.nc; c++) {
        const dx = cw[c * 3] - px, dy = cw[c * 3 + 1] - py, dz = cw[c * 3 + 2] - pz, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < m2) { m2 = d2; if (d2 < (r - cR[c]) * (r - cR[c]) && r > cR[c]) return true; }
      }
      if (Math.sqrt(m2) - mR >= r) return false;
      if (!t.wp) {
        const E = this._K(t.sockSlot, B.slots), kV = t.K.kV, n = t.K.nk, w = (t.wp = new Float32Array(n * 3));
        for (let j = 0; j < n; j++) {
          const x = kV[j * 3], y = kV[j * 3 + 1], z = kV[j * 3 + 2];
          w[j * 3] = E[0] * x + E[4] * y + E[8] * z + E[12]; w[j * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; w[j * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
        }
      }
      const w = t.wp, r2 = r * r;
      for (let j = 0; j < t.K.nk; j++) { const dx = w[j * 3] - px, dy = w[j * 3 + 1] - py, dz = w[j * 3 + 2] - pz; if (dx * dx + dy * dy + dz * dz < r2) return true; }
      return false;
    };
    // her clothes, STEP vertices a step (not what rides her arms): each vertex kept by every piece it is near. A kept
    // vertex is noted as [mesh index, vertex, main joint's slot, its place now (x y z), its place in that joint's frame]
    placePieces();
    const rec = [];          // flat: 9 numbers a kept vertex
    const ud = this.kit.player?.model?.userData, legZone = ud && (ud.quiverOut > 0 || ud.clothPad > 0) ? LEG_ZONE_COAT : LEG_ZONE;
    const stave = PANEL_STAVE.length ? new RegExp(`^cl_(${PANEL_STAVE.map((x) => x.replace(/^dyn_/, '')).join('|')})_`) : null, staveRec = new Set();
    const kept = T.map(() => []);
    const inv = new Map();   // slot -> that joint's frame from the world, this step
    let n = 0, stampInv = -1;
    const bslots = [];       // a mesh's joints' slots, by joint index (-1: none yet)
    meshes: for (let mi = 0; mi < cloth.length; mi++) {
      const m = cloth[mi], V = this._verts(m);
      if (!V) continue;
      const { vb, si, sw, count } = V, used = this._used(m, V);
      const bn = m.skeleton.bones, isArm = bn.map((x) => ARM_RE.test(x?.name || '')), isFree = bn.map((x) => FREE_RE.test(x?.name || '')), isLeg = bn.map((x) => LEG_RE.test(x?.name || '')), isFoot = bn.map((x) => FOOT_RE.test(x?.name || ''));
      const bslot = bslots[mi] = new Int32Array(bn.length).fill(-1);
      for (let i = 0; i < count; i++) {
        // (M4 w0g) the job runs over frames: if this cloth mesh lost its parent or its skeleton changed while it waited,
        // this set is stale, so the job ends (the next frame starts it again). Before, a skin index past the old joint
        // table gave slot undefined and _K threw ("Player.update threw ... reading 'at'", wave 12 and w0g, Veil pages)
        if (++n % STEP === 0) { yield; if (m.parent === null || m.skeleton?.bones !== bn || bn.length !== bslot.length) return; placePieces(); }
        if (!used[i]) continue;
        let wa = 0, wb = -1, bb = 0;
        for (let c = 0; c < 4; c++) { const w = sw[i * 4 + c], x = si[i * 4 + c]; if (isArm[x]) wa += w; if (w > wb) { wb = w; bb = x; } }
        if (wa > 0.5) continue;
        // its place now: the four joints' K on its bind point
        const vx = vb[i * 3], vy = vb[i * 3 + 1], vz = vb[i * 3 + 2];
        let px = 0, py = 0, pz = 0;
        for (let c = 0; c < 4; c++) {
          const w = sw[i * 4 + c];
          if (!(w > 0)) continue;
          const x = si[i * 4 + c];
          let k = bslot[x]; if (k < 0) k = bslot[x] = this._slot(m, x, B);
          if (k === undefined) continue meshes;   // (M4 w0g) a joint its skeleton does not have: the mesh is skipped, not thrown on
          const E = this._K(k, B.slots);
          px += w * (E[0] * vx + E[4] * vy + E[8] * vz + E[12]); py += w * (E[1] * vx + E[5] * vy + E[9] * vz + E[13]); pz += w * (E[2] * vx + E[6] * vy + E[10] * vz + E[14]);
        }
        let at = -1;
        // (M4 w21: a panel that keeps out of the stowed bow itself (cloth/rig.js PANEL_STAVE: its particles and its drawn
        //  sheet off the stave's and the string's capsules) is not the bow's to keep off as well (the bow's list skips its
        //  points, _nearest). With both, the bow was pushed off the panel the cloth already held inside it, out onto the
        //  quiver (bow-quiver.test.mjs: its string 2 mm into the tube at a sprint), and the lance draw's tail lost its
        //  ripple (tail-shape.test.mjs, 0.0149 m, bar 0.016). One owner)
        const onStave = !!stave && stave.test(bn[bb]?.name || '');
        for (let ti = 0; ti < T.length; ti++) {
          const t = T[ti];
          let keep;
          if (isFree[bb]) keep = true;
          else if (isLeg[bb]) keep = within(t, legZone, px, py, pz);
          else if (isFoot[bb]) keep = within(t, FOOT_ZONE, px, py, pz);
          else { const r = t.rides[bn[bb]?.name || '']; keep = within(t, r !== undefined && wb >= 0.95 ? r : (t.K.D.zone ?? KIT_CLEAR.ZONE), px, py, pz); }
          if (!keep) continue;
          if (at < 0) {
            // its place in its main joint's own frame now (where its group is kept)
            let k = bslot[bb]; if (k < 0) k = bslot[bb] = this._slot(m, bb, B);
            if (stampInv !== this.stamp) { inv.clear(); stampInv = this.stamp; }
            let I = inv.get(k);
            if (!I) { _KiS.fromArray(this._K(k, B.slots)).invert(); I = Float64Array.from(_KiS.elements); inv.set(k, I); }
            at = rec.length;
            if (onStave) staveRec.add(at);
            rec.push(mi, i, k, px, py, pz, I[0] * px + I[4] * py + I[8] * pz + I[12], I[1] * px + I[5] * py + I[9] * pz + I[13], I[2] * px + I[6] * py + I[10] * pz + I[14]);
          }
          kept[ti].push(at);
        }
      }
    }
    yield;
    // each piece's cloth in groups (main joint, GROUP cell) and the groups in lists by joint, a piece a step
    const pieces = [];
    for (let ti = 0; ti < T.length; ti++) {
      const t = T[ti], K = t.K, name = names[ti], near = kept[ti];
      const groups = new Map(), G = KIT_CLEAR.GROUP;
      for (const r of near) {
        const key = ((rec[r + 2] * 2048 + (Math.floor(rec[r + 3] / G) & 2047)) * 2048 + (Math.floor(rec[r + 4] / G) & 2047)) * 2048 + (Math.floor(rec[r + 5] / G) & 2047);
        let g = groups.get(key); if (!g) groups.set(key, (g = [])); g.push(r);
      }
      const bySlot = new Map();
      for (const list of groups.values()) { const sl = rec[list[0] + 2]; let L = bySlot.get(sl); if (!L) bySlot.set(sl, (L = [])); L.push(list); }
      const nm = near.length, ng = groups.size, nj = bySlot.size;
      const mV = new Float32Array(nm * 3), mN = new Float32Array(nm * 3), mM = new Int32Array(nm), mB = new Int32Array(nm * 4), mW = new Float32Array(nm * 4);
      // (M4 w20, R-M4-73: each point's number in the whole set (rec), shared by the pieces: a point near the lance and the
      //  bow is placed once a frame, not once for each)
      const mG = new Int32Array(nm);
      // (M4 w21: 1 for a point of a panel that keeps out of the stowed bow itself, on the bow's list only)
      const mS = name === 'bow' && staveRec.size ? new Uint8Array(nm) : null;
      const gS = new Int32Array(ng + 1), gC = new Float32Array(ng * 3), gR = new Float32Array(ng);
      const jSlot = new Int32Array(nj), jS = new Int32Array(nj + 1), jC = new Float32Array(nj * 3), jR = new Float32Array(nj);
      let mi = 0, gi = 0, ji = 0;
      const sphere = (lists, out, o) => {
        let x = 0, y = 0, z = 0, cnt = 0;
        for (const list of lists) for (const r of list) { x += rec[r + 6]; y += rec[r + 7]; z += rec[r + 8]; cnt++; }
        x /= cnt; y /= cnt; z /= cnt;
        let d = 0;
        for (const list of lists) for (const r of list) { const dx = rec[r + 6] - x, dy = rec[r + 7] - y, dz = rec[r + 8] - z, e = dx * dx + dy * dy + dz * dz; if (e > d) d = e; }
        out[o * 3] = x; out[o * 3 + 1] = y; out[o * 3 + 2] = z;
        return Math.sqrt(d);
      };
      for (const [slot, lists] of bySlot) {
        // (the joint's own frame is in its bind units: its scale into metres)
        const ks = _w.setFromMatrixColumn(B.slots[slot].K, 0).length() || 1;
        jSlot[ji] = slot; jS[ji] = gi;
        jR[ji] = sphere(lists, jC, ji) * ks;
        for (const list of lists) {
          gS[gi] = mi;
          gR[gi] = sphere([list], gC, gi) * ks;
          for (const r of list) {
            const m = cloth[rec[r]], i = rec[r + 1], V = this._verts(m);
            mV[mi * 3] = V.vb[i * 3]; mV[mi * 3 + 1] = V.vb[i * 3 + 1]; mV[mi * 3 + 2] = V.vb[i * 3 + 2];
            mN[mi * 3] = V.nb[i * 3]; mN[mi * 3 + 1] = V.nb[i * 3 + 1]; mN[mi * 3 + 2] = V.nb[i * 3 + 2]; mM[mi] = slot; mG[mi] = r / 9; if (mS && staveRec.has(r)) mS[mi] = 1;
            const bs = bslots[rec[r]];
            for (let k = 0; k < 4; k++) {
              const w = V.sw[i * 4 + k], x = V.si[i * 4 + k];
              mW[mi * 4 + k] = w;
              mB[mi * 4 + k] = w > 0 ? (bs[x] >= 0 ? bs[x] : (bs[x] = this._slot(m, x, B))) : -1;
            }
            mi++;
          }
          gi++;
        }
        ji++;
      }
      gS[ng] = mi; jS[nj] = gi;
      const D = K.D;
      pieces.push({
        ...D, target: name === 'bow' ? KIT_CLEAR.BOW : KIT_CLEAR.TARGET, hys: name === 'bow' ? KIT_CLEAR.BOW_HYS : KIT_CLEAR.HYS, shiftW: name === 'bow' ? KIT_CLEAR.BOW_SHIFT : KIT_CLEAR.SHIFT,
        sockSlot: t.sockSlot, sc: K.sc, kV: K.kV, nk: K.nk, lo: K.lo, cell: K.cell, nx: K.nx, ny: K.ny, nz: K.nz, fD: K.fD, fI: K.fI, bS: K.bS, bK: K.bK,
        mV, mN, mM, mB, mW, mG, mS, gS, gC, gR, ng, nm, jSlot, jS, jC, jR, nj, line: K.line, pivotL: K.pivotL, foot: K.foot,
        // the push: the bow's and the lance's turn (rad, in spine_02's frame), the quiver's slide (its parent's units)
        st: new THREE.Vector3(), tr: new THREE.Vector3(), gap: 1,
      });
      yield;
    }
    // the new set takes over, holding the pushes the pieces have now
    for (const X of pieces) {
      const O = this.pieces.find((o) => o.name === X.name);
      if (!O) continue;
      X.st.copy(O.st); X.tr.copy(O.tr); X.gap = O.gap;
      if (O.applied) { X.applied = O.applied; X.appliedT = O.appliedT; }
    }
    this.slots = B.slots; this._slotKey = B._slotKey; this.pieces = pieces; this._kA = null;
    this._gN = rec.length / 9; this._gSt = null;
    this.row = row;
    this.ok = pieces.length > 0;
    // (M4 w0d) the pairs of pieces that keep apart: [one, other, gap (m)]
    const by = (nm) => this.pieces.find((x) => x.name === nm) || null;
    const L = by('lance');
    this.pairs = [];
    // (M4 w16, R-M4-58: not the bow any more. The lance lies under it, on her back, and the BOW makes the room: it rests
    //  on the shaft, _bowOffLance. Held as the lance's pair, the shaft was pinched between her back panel and the bow's
    //  line, and a sprint's panel pushed it out through the string, where the pair then kept it, 70-105 mm off her)
    this.bowLance = L && by('bow') ? [L, by('bow')] : null;
    if (L && by('quiver')) this.pairs.push([L, by('quiver'), KIT_CLEAR.LANCE_QUIVER]);
    // (...except over a long coat, where the lance still hangs outside the bow, carry.js STOW_IN: there the bow stays
    //  the lance's pair, as before)
    this._pairsBack = this.pairs;
    this._pairsCoat = this.bowLance ? [[L, by('bow'), KIT_CLEAR.LANCE_BOW], ...this.pairs] : this.pairs;
  }

  /** Piece X's line now (world, metres): its two ends into `a` and `b`. */
  _lineW(X, a, b) {
    const K = this._K(X.sockSlot), A = X.line[0], B = X.line[1];
    a.set(K[0] * A.x + K[4] * A.y + K[8] * A.z + K[12], K[1] * A.x + K[5] * A.y + K[9] * A.z + K[13], K[2] * A.x + K[6] * A.y + K[10] * A.z + K[14]);
    b.set(K[0] * B.x + K[4] * B.y + K[8] * B.z + K[12], K[1] * B.x + K[5] * B.y + K[9] * B.z + K[13], K[2] * B.x + K[6] * B.y + K[10] * B.z + K[14]);
  }

  /** The gap between two pieces' lines now (metres, in her own frame's units: row A100 reads it there). */
  _pairGap(X, Y) {
    this._lineW(X, _la, _lb); this._lineW(Y, _ma, _mb);
    return segSegPts(_la, _lb, _ma, _mb, _pp, _pq) / this._ms;
  }

  /**
   * (M4 w0d) The kit keeps off itself. kitClear's pushes moved the bow and the lance into each other at a walk, a jog and
   * a sprint (row A100: the lance's line 0.011-0.028 m from the bow's, bar 0.035). After this frame's pushes, if a pair is
   * nearer than its gap, the pushes of all three pieces are scaled back together (a piece in her hand keeps its own), by
   * halves, to the largest share that keeps every pair at its gap (or, where even no push leaves a pair nearer, no nearer
   * than it is with no push). All three together, because the lance's push can hold it off the bow while it moves it
   * toward the quiver. With no push at all the pieces hang apart (0.054 m and more at a walk, a jog and a sprint).
   */
  _keepApart(busy) {
    const P = this.pairs, gp = this._gp || (this._gp = new Float64Array(P.length)), g0 = this._g0 || (this._g0 = new Float64Array(P.length));
    let bad = false;
    for (let i = 0; i < P.length; i++) { gp[i] = this._pairGap(P[i][0], P[i][1]); if (gp[i] < P[i][2]) bad = true; }
    if (!bad) return;
    // first the lance steps out: on her back it lies OUTSIDE the bow and the quiver (further from her), so when her clothes
    // push the bow or the quiver out toward it, it makes the room by sliding straight out from the nearer one by what is
    // missing (a strap has some slack, up to MAX_SHIFT), unless that brings it nearer her clothes than they allow
    const L = this.pieces.find((x) => x.bit === 1), li = this.pieces.indexOf(L);
    if (L && !busy[li] && this.kit.socket?.parent && this.kit.carry) {
      let worst = -1, wd = Infinity;
      for (let i = 0; i < P.length; i++) if ((P[i][0] === L || P[i][1] === L) && gp[i] - P[i][2] < wd) { wd = gp[i] - P[i][2]; worst = i; }
      if (worst >= 0 && wd < 0) {
        const [A, B, gap] = P[worst], Y = A === L ? B : A;
        this._lineW(L, _la, _lb); this._lineW(Y, _ma, _mb);
        const d = segSegPts(_la, _lb, _ma, _mb, _pp, _pq);
        if (d > 1e-6) {
          _trS.copy(L.tr); const lg0 = L.gap;
          this.kit.socket.parent.getWorldQuaternion(_q).invert();
          _w.subVectors(_pp, _pq).multiplyScalar((gap * this._ms - d + 0.001) / d).applyQuaternion(_q);
          L.tr.add(_w);
          const lt = L.tr.length();
          if (lt > KIT_CLEAR.MAX_SHIFT) L.tr.multiplyScalar(KIT_CLEAR.MAX_SHIFT / lt);
          this._apply(L);
          let lg = this._nearest(L, KIT_CLEAR.RANGE, true);
          if (lg < 0) lg = KIT_CLEAR.RANGE;
          if (lg < L.target && lg < lg0) {
            // (M4 w16 stow fix round: as much of the step as her clothes allow, not none. On her back at a sprint her
            //  back panel took the whole step back and the quiver's line stayed 0.041 m off the lance's, Node
            //  rung4/a100.mjs sprint, bar 0.045)
            _trE.copy(L.tr); let lo = 0, hi = 1;
            for (let k = 0; k < 5; k++) {
              const m = (lo + hi) / 2;
              L.tr.copy(_trS).lerp(_trE, m); this._apply(L);
              let g = this._nearest(L, KIT_CLEAR.RANGE, true); if (g < 0) g = KIT_CLEAR.RANGE;
              if (g >= Math.min(L.target, lg0)) lo = m; else hi = m;
            }
            L.tr.copy(_trS).lerp(_trE, lo); this._apply(L);
            if (lo === 0) L.gap = lg0;
          }
          bad = false;
          for (let i = 0; i < P.length; i++) { gp[i] = this._pairGap(P[i][0], P[i][1]); if (gp[i] < P[i][2]) bad = true; }
          if (!bad) return;
        }
      }
    }
    const N = this.pieces.length, S0 = this._ks0 || (this._ks0 = this.pieces.map(() => [new THREE.Vector3(), new THREE.Vector3()]));
    for (let k = 0; k < N; k++) { S0[k][0].copy(this.pieces[k].st); S0[k][1].copy(this.pieces[k].tr); }
    // (M4 w16 stow fix round: ...and the quiver's strap's pull to her hip, _seatQuiver. Its pull is not a push, so this
    //  never let it go: with the lance against her back panel at a sprint (its step out taken back) the quiver's line
    //  stayed 0.030 m off the lance's, Node rung4/a100.mjs sprint f161, bar 0.045)
    const Q = this.pieces.find((x) => x.bit === 4), qi = this.pieces.indexOf(Q), Pl = this.kit._qPull;
    const qOn = !!(Q && Pl && !busy[qi] && Pl.lengthSq() > 1e-14);
    if (qOn) (this._kq0 || (this._kq0 = new THREE.Vector3())).copy(Pl);
    const at = (f) => {
      for (let k = 0; k < N; k++) {
        if (busy[k] || k === li) continue;          // (the lance's own push already keeps the gaps: _push's rows)
        const X = this.pieces[k];
        X.st.copy(S0[k][0]).multiplyScalar(f); X.tr.copy(S0[k][1]).multiplyScalar(f); this._apply(X);
      }
      if (qOn) { Pl.copy(this._kq0).multiplyScalar(f); this.kit._solveQuiver(0); this._dirty(Q); }
    };
    at(0);
    for (let i = 0; i < P.length; i++) g0[i] = Math.min(P[i][2], this._pairGap(P[i][0], P[i][1]));
    const ok = (f) => { at(f); for (let i = 0; i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < g0[i]) return false; return true; };
    let lo = 0, hi = 1;
    for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
    at(lo);
    if (KitClear.debug) KitClear.debug('apart', +Math.min(...gp).toFixed(4), lo);
  }

  /** The field at a point (x, y, z) of piece X's space: its distance (m), and the nearest kit point into `this._fi`. */
  _field(X, x, y, z) {
    const a = Math.round((x - X.lo.x) / X.cell), b = Math.round((y - X.lo.y) / X.cell), c = Math.round((z - X.lo.z) / X.cell);
    if (a < 0 || b < 0 || c < 0 || a >= X.nx || b >= X.ny || c >= X.nz) { this._fi = -1; return Infinity; }
    const id = a + X.nx * (b + X.ny * c);
    this._fi = X.fI[id];
    return X.fD[id];
  }

  /**
   * How far any point of piece X has moved (m) from where it was when its frame was `Iref` (the inverse of its socket's
   * K then) to now (`KiS`, its socket's K now). (M4 w19 fix round, FIX LIST 3: bounded by the 8 corners of the points'
   * box, not read at every point (up to 1,500 a look, and a caught piece makes 70-130 looks a frame: most of a 10 ms frame
   * in Node). How far a point moves under the change is convex in the point, so no point in the box moves further than
   * the farthest corner: the bound is never short)
   */
  _moved(X, Iref, KiS) {
    _cM.fromArray(Iref).multiply(KiS);
    const M = _cM.elements, kV = X.kV;
    let D = 0, bb = X._kbb;
    if (!bb || X._kbbV !== kV) {
      bb = X._kbb = new Float64Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]); X._kbbV = kV;
      for (let k = 0; k < X.nk; k++) for (let a = 0; a < 3; a++) { const v = kV[k * 3 + a]; if (v < bb[a]) bb[a] = v; if (v > bb[a + 3]) bb[a + 3] = v; }
    }
    for (let k = 0; k < 8; k++) {
      const x = bb[(k & 1) ? 3 : 0], y = bb[(k & 2) ? 4 : 1], z = bb[(k & 4) ? 5 : 2];
      const dx = M[0] * x + M[4] * y + M[8] * z + M[12] - x, dy = M[1] * x + M[5] * y + M[9] * z + M[13] - y, dz = M[2] * x + M[6] * y + M[10] * z + M[14] - z, e = dx * dx + dy * dy + dz * dz;
      if (e > D) D = e;
    }
    return Math.sqrt(D) * X.sc;
  }

  /**
   * The nearest cloth point to piece X this stamp, within `range` (m): the kit point and the cloth point (world) into
   * `_r` and `_o`. Returns the gap, or -1 if nothing is that near.
   */
  _nearest(X, range, gapOnly = false) {
    // (M4 w20, R-M4-73: the looks' budget, FULL_MAX / LOOKS_MAX)
    const first = X._cSt !== this.stamp;
    if (X._bSt !== this.stamp) { X._bSt = this.stamp; X._nL = 0; X._nF = 0; }
    if (KIT_CLEAR.FULL_BUDGET && !first && ++X._nL > KIT_CLEAR.LOOKS_MAX) { this.info.over = (this.info.over | 0) + 1; return 0; }
    const Ks = this._K(X.sockSlot);
    _KiS.fromArray(Ks); _Ki.copy(_KiS).invert();
    const I = _Ki.elements, sc = X.sc, half = X.cell * sc * 0.87;
    let best = range, found = false, bk = -1;
    _nc = 0;
    const jC = X.jC, jR = X.jR, gC = X.gC, gR = X.gR, mV = X.mV, mB = X.mB, mW = X.mW, kV = X.kV, fD = X.fD, bS = X.bS, bK = X.bK;
    // (M4 w20: where each cloth point is this frame, kept once for all the pieces: wS[g] the frame it was placed, wP its place)
    if (!this._gSt || this._gSt.length < this._gN) { this._gSt = new Int32Array(this._gN).fill(-1); this._gP = new Float64Array(this._gN * 3); }
    const st = this.stamp, wS = this._gSt, wP = this._gP, mG = X.mG;
    // (M4 w19 fix round, FIX LIST 3: a full look makes its list out to the piece's longest look of a frame, X.reach, so
    //  the strap's look (_seatLance) reads the same list)
    const tw = X.target + KIT_CLEAR.WATCH, L = range > tw ? range : tw, Lr = L > (X.reach || 0) ? L : X.reach;
    // (R-M4-37) gapOnly: a look that wants only the gap (a try, not a push: the contacts are not read after it), so a
    // point is read exactly only if it can come nearer than the gap found so far, not every point within TARGET + WATCH
    const tp = gapOnly ? 0 : tw;
    if (!this._kA || this._kA.length < this.slots.length) { this._kA = new Int32Array(this.slots.length + 64).fill(-1); this._kE = new Float64Array((this.slots.length + 64) * 16); }
    const kA = this._kA, kE = this._kE;
    // (M4 w22 fix round, FIX LIST 1, R-M4-82 cost: the piece's field's size and the constants read into locals once a
    //  look, not off the piece for every cloth point; the same numbers in the same sums. With the test below that skips
    //  the cell's rounding for a point well outside the field's box, the check gives the same answers, every push and
    //  slide the same to the last bit (Node kitclear-walk, a hash of every piece's turn and slide each step), for less work)
    const cell = X.cell, nx = X.nx, ny = X.ny, nz = X.nz, gS = X.gS, jS = X.jS;
    const SLACK = KIT_CLEAR.SLACK, RANGE = KIT_CLEAR.RANGE, FIELD = KIT_CLEAR.FIELD;
    const bx0 = X.lo.x, by0 = X.lo.y, bz0 = X.lo.z, bx1 = bx0 + (nx - 1) * cell, by1 = by0 + (ny - 1) * cell, bz1 = bz0 + (nz - 1) * cell;
    const bxL = bx0 - cell, byL = by0 - cell, bzL = bz0 - cell, bxH = bx1 + cell, byH = by1 + cell, bzH = bz1 + cell;
    // (R-M4-37) The list of cloth points that may matter. Each look used to go through all of her clothes near the piece
    // (5,000-6,000 points for the bow and the lance), and a frame makes up to 100 looks per piece (the pushes, the tries
    // in _unwedge and _offLegs), so the check took 15-78 ms in some frames on the page. Now the first look in a frame
    // keeps a list of every cloth point that could come within L + CAND of the piece (a sure lower bound on its distance,
    // from the field), and a later look whose piece moved less than CAND since then (the most any of its points moved)
    // goes through that list only, in the same order. A point left off the list is at
    // least L away, so it could not change the answer: the result is the same as the full look.
    let cand = false, Dm = 0;
    // (M4 w19 fix round, FIX LIST 3: a list made for a longer reach serves a shorter one too: a point left off it is at
    //  least that reach away. Before, a look at another reach (the strap's SEAT_LOOK, the pushes' RANGE) made the list
    //  again: three to seven full looks a frame standing, 2-3 ms of the check's 2.1 in Node)
    if (X._cSt === st && X._cL >= L) {
      Dm = this._moved(X, X._cI, _KiS);
      cand = Dm < KIT_CLEAR.CAND - 1e-6;
    }
    let cl = null, clb = null, cn = 0;
    if (KIT_CLEAR.FULL_BUDGET && !this._free && !cand && !first && ++X._nF > KIT_CLEAR.FULL_MAX) { this.info.over = (this.info.over | 0) + 1; return 0; }
    // (M4 w21, R-M4-81: a later full look from the frame's wide list, if the piece is still within FAR - CAND of its place)
    let wide = false, wl = null, wn = 0;
    const far = !KIT_CLEAR.FULL_BUDGET && KIT_CLEAR.FAR > KIT_CLEAR.CAND;
    if (!cand && !first && far && X._wSt === st && X._wL >= Lr) wide = this._moved(X, X._wI, _KiS) < KIT_CLEAR.FAR - KIT_CLEAR.CAND - 1e-6;
    if (!cand) {
      // (a full look: the list is made again at this place)
      cl = X._cl || (X._cl = new Int32Array(X.nm)); clb = X._clb || (X._clb = new Float64Array(X.nm));
      X._cSt = st; X._cL = Lr; X._cI = X._cI || new Float64Array(16); X._cI.set(I);
      // (the frame's first full look also makes the wide list, here)
      if (first && far) { wl = X._wl || (X._wl = new Int32Array(X.nm)); X._wSt = st; X._wL = Lr; X._wI = X._wI || new Float64Array(16); X._wI.set(I); }
    }
    const LM = Lr + KIT_CLEAR.CAND, LW = Lr + KIT_CLEAR.FAR;
    // (a point's distance to the centre of cell (a, b, c) of the field, metres)
    const cd = (ux, uy, uz, a, b, c) => { const dx = ux - bx0 - a * cell, dy = uy - by0 - b * cell, dz = uz - bz0 - c * cell; return Math.sqrt(dx * dx + dy * dy + dz * dz) * sc; };
    // the point m: where it is now (kept a frame: the looks move only the kit, never her clothes), and its gap
    // (M4 w21: the points of a panel that keeps out of the stowed bow itself are not the bow's; see _steps. Tried: the bow
    //  keeping off them again in a roll, the kit packed for it (stowkit.js BOW_ROLL): every roll's number the same to 0.1 mm)
    const sk = X.mS;
    const look = (m, list, ev) => {
      if (sk && sk[m]) return;
      let px, py, pz;
      const gm = mG[m];
      if (wS[gm] === st) { px = wP[gm * 3]; py = wP[gm * 3 + 1]; pz = wP[gm * 3 + 2]; }
      else {
        const vx = mV[m * 3], vy = mV[m * 3 + 1], vz = mV[m * 3 + 2];
        px = 0; py = 0; pz = 0;
        for (let q = 0; q < 4; q++) {
          const s = mB[m * 4 + q];
          if (s < 0) continue;
          // (the joint's K, copied once a frame into one flat array: no call per point)
          if (kA[s] !== st) { const E = this._K(s); for (let e = 0; e < 16; e++) kE[s * 16 + e] = E[e]; kA[s] = st; }
          const w = mW[m * 4 + q], o = s * 16;
          px += w * (kE[o] * vx + kE[o + 4] * vy + kE[o + 8] * vz + kE[o + 12]);
          py += w * (kE[o + 1] * vx + kE[o + 5] * vy + kE[o + 9] * vz + kE[o + 13]);
          pz += w * (kE[o + 2] * vx + kE[o + 6] * vy + kE[o + 10] * vz + kE[o + 14]);
        }
        wS[gm] = st; wP[gm * 3] = px; wP[gm * 3 + 1] = py; wP[gm * 3 + 2] = pz;
      }
      const ux = I[0] * px + I[4] * py + I[8] * pz + I[12], uy = I[1] * px + I[5] * py + I[9] * pz + I[13], uz = I[2] * px + I[6] * py + I[10] * pz + I[14];
      // (M4 w22 fix round: a point more than a cell outside the field's box is outside it, read without the cell's
      //  rounding: the same answer. Most points a full look reads are out there, and only its list reads them)
      let a0 = -1, b0 = -1, c0 = -1, out = true;
      if (!(ux < bxL || ux > bxH || uy < byL || uy > byH || uz < bzL || uz > bzH)) {
        a0 = Math.round((ux - bx0) / cell); b0 = Math.round((uy - by0) / cell); c0 = Math.round((uz - bz0) / cell);
        out = a0 < 0 || b0 < 0 || c0 < 0 || a0 >= nx || b0 >= ny || c0 >= nz;
      }
      if (list) {
        // its sure lower bound: outside the field's box, the box's margin (no kit point is nearer its faces) and how far
        // outside; inside, the field at the nearest cell centre less half a cell's diagonal (no field there: the margin)
        let lb;
        if (out) lb = (Math.max(bx0 - ux, ux - bx1, by0 - uy, uy - by1, bz0 - uz, uz - bz1, 0)) * sc + RANGE + 2 * FIELD;
        else { const f = fD[a0 + nx * (b0 + ny * c0)]; lb = f === Infinity ? RANGE + 2 * FIELD : f - cd(ux, uy, uz, a0, b0, c0); }
        if (lb < LM) { clb[cn] = lb; cl[cn++] = m; }
        if (wl && lb < LW) wl[wn++] = m;
      }
      if (out || !ev) return;
      // (M4 w19 fix round, FIX LIST 3: the field is the distance at the cell's centre, so at the point it is at least that
      //  less the point's own distance to the centre (not half the cell's diagonal, 13 mm: most points read past this test
      //  went on to the 27 cells' exact look for nothing))
      if (fD[a0 + nx * (b0 + ny * c0)] - cd(ux, uy, uz, a0, b0, c0) > (best > tp ? best : tp)) return;
      // exact: every kit point binned in this cell and its 26 neighbours' (all those within one cell of the cloth)
      const a1 = Math.floor((ux - bx0) / cell), b1 = Math.floor((uy - by0) / cell), c1 = Math.floor((uz - bz0) / cell);
      // (the least square first, its root once: the root and the scale keep the order, so the least gap is the same)
      let d2m = Infinity, km = -1;
      for (let e = 0; e < 27; e++) {
        const a = a1 + _NB[e], b = b1 + _NBy[e], c = c1 + _NBz[e];
        if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) continue;
        const id = a + nx * (b + ny * c);
        for (let t = bS[id], t1 = bS[id + 1]; t < t1; t++) {
          const k = bK[t];
          const dx = kV[k * 3] - ux, dy = kV[k * 3 + 1] - uy, dz = kV[k * 3 + 2] - uz, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < d2m) { d2m = d2; km = k; }
        }
      }
      if (km < 0) return;
      const dm = Math.sqrt(d2m) * sc;
      if (dm < best) { best = dm; found = true; bk = km; this._bm = m; _o.set(px, py, pz); }
      // (cloth a little past TARGET goes in too: the push may not bring the piece nearer it than TARGET)
      if (!gapOnly && dm < tw) this._add(X, Ks, dm, km, m, px, py, pz);
    };
    if (cand) {
      // (a point whose lower bound, less the most the piece moved, is past the gap found so far cannot change it)
      const cl2 = X._cl, lb2 = X._clb, n = X._cn;
      // (M4 w19 fix round, FIX LIST 3: a look that wants only the gap starts at the point that was nearest last time, so
      //  the gap found so far is near the answer from the first point and the lower bounds skip the rest. The answer is
      //  the same: the least of the same points)
      if (gapOnly && X._bmP >= 0 && X._bmP < X.nm) look(X._bmP, false, true);
      for (let i = 0; i < n; i++) if (lb2[i] - Dm < (best > tp ? best : tp)) look(cl2[i], false, true);
    } else if (wide) {
      // (M4 w21: the full look over the wide list only, in its order; every point that could come within LM is on it)
      const W = X._wl, n = X._wn;
      for (let i = 0; i < n; i++) look(W[i], true, true);
      X._cn = cn;
    } else {
      for (let j = 0; j < X.nj; j++) {
        const K = this._K(X.jSlot[j]);
        // the joint's sphere into the piece's space: far from the piece's box, the joint's groups are all skipped
        let x = jC[j * 3], y = jC[j * 3 + 1], z = jC[j * 3 + 2];
        let wx = K[0] * x + K[4] * y + K[8] * z + K[12], wy = K[1] * x + K[5] * y + K[9] * z + K[13], wz = K[2] * x + K[6] * y + K[10] * z + K[14];
        let ux = I[0] * wx + I[4] * wy + I[8] * wz + I[12], uy = I[1] * wx + I[5] * wy + I[9] * wz + I[13], uz = I[2] * wx + I[6] * wy + I[10] * wz + I[14];
        // (the list reaches L + CAND: a joint or group is skipped only past that; the gap is still read only within lim)
        const jm = (jR[j] + SLACK + (wl ? LW : LM)) / sc;
        if (ux < bx0 - jm || uy < by0 - jm || uz < bz0 - jm || ux > bx1 + jm || uy > by1 + jm || uz > bz1 + jm) continue;
        const lim0 = best > tw ? best : tw, jm0 = (jR[j] + SLACK + lim0) / sc;
        const jIn = !(ux < bx0 - jm0 || uy < by0 - jm0 || uz < bz0 - jm0 || ux > bx1 + jm0 || uy > by1 + jm0 || uz > bz1 + jm0);
        for (let g = jS[j], g1 = jS[j + 1]; g < g1; g++) {
          x = gC[g * 3]; y = gC[g * 3 + 1]; z = gC[g * 3 + 2];
          wx = K[0] * x + K[4] * y + K[8] * z + K[12]; wy = K[1] * x + K[5] * y + K[9] * z + K[13]; wz = K[2] * x + K[6] * y + K[10] * z + K[14];
          ux = I[0] * wx + I[4] * wy + I[8] * wz + I[12]; uy = I[1] * wx + I[5] * wy + I[9] * wz + I[13]; uz = I[2] * wx + I[6] * wy + I[10] * wz + I[14];
          // (the field at the group's centre: _field, inline)
          let d0;
          if (ux < bxL || ux > bxH || uy < byL || uy > byH || uz < bzL || uz > bzH) d0 = Infinity;
          else { const a = Math.round((ux - bx0) / cell), b = Math.round((uy - by0) / cell), c = Math.round((uz - bz0) / cell);
            d0 = a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz ? Infinity : fD[a + nx * (b + ny * c)]; }
          // (M4 w0d) a group whose centre lies outside the field may still have points near the piece (the field reaches
          // RANGE + 2 cells past the piece; a group reaches gR + SLACK past its centre): it was skipped. Now its centre's
          // distance outside the field's box, plus that reach, bounds it from below. (Rung 3's skirt on her left thigh came
          // within 2 mm of the lance's butt unseen.)
          if (d0 === Infinity) {
            const ox = Math.max(bx0 - ux, ux - bx1, 0), oy = Math.max(by0 - uy, uy - by1, 0), oz = Math.max(bz0 - uz, uz - bz1, 0);
            d0 = (Math.max(ox, oy, oz) + cell * 0.5) * sc + RANGE + FIELD;
          }
          if (d0 > gR[g] + SLACK + (wl ? LW : LM) + half) continue;
          // (read now only if the full look would have read it: the same tests, at the gap found so far)
          const lim = best > tw ? best : tw, ev = jIn && !(d0 > gR[g] + SLACK + lim + half);
          for (let m = gS[g], m1 = gS[g + 1]; m < m1; m++) look(m, true, ev);
        }
      }
      X._cn = cn;
      if (wl) X._wn = wn;
    }
    X.gap = best;
    X._bmP = found ? this._bm : -1;
    if (!found) return -1;
    const ax = kV[bk * 3], ay = kV[bk * 3 + 1], az = kV[bk * 3 + 2];
    _r.set(Ks[0] * ax + Ks[4] * ay + Ks[8] * az + Ks[12], Ks[1] * ax + Ks[5] * ay + Ks[9] * az + Ks[13], Ks[2] * ax + Ks[6] * ay + Ks[10] * az + Ks[14]);
    return best;
  }

  /**
   * Keep a contact (a cloth point under TARGET of the kit): the NC nearest, and only one in each 2 cm of cloth (the next
   * points of the same patch of cloth say nothing new).
   */
  _add(X, Ks, d, k, m, px, py, pz) {
    let at = -1;
    for (let i = 0; i < _nc; i++) {
      const o = i * 8, dx = _C[o + 4] - px, dy = _C[o + 5] - py, dz = _C[o + 6] - pz;
      if (dx * dx + dy * dy + dz * dz < 0.0004) { if (d >= _C[o]) return; at = i; break; }
    }
    if (at < 0) {
      if (_nc < NC) at = _nc++;
      else { let w = 0; for (let i = 1; i < NC; i++) if (_C[i * 8] > _C[w * 8]) w = i; if (d >= _C[w * 8]) return; at = w; }
    }
    const o = at * 8, kV = X.kV, ax = kV[k * 3], ay = kV[k * 3 + 1], az = kV[k * 3 + 2];
    _C[o] = d;
    _C[o + 1] = Ks[0] * ax + Ks[4] * ay + Ks[8] * az + Ks[12];
    _C[o + 2] = Ks[1] * ax + Ks[5] * ay + Ks[9] * az + Ks[13];
    _C[o + 3] = Ks[2] * ax + Ks[6] * ay + Ks[10] * az + Ks[14];
    _C[o + 4] = px; _C[o + 5] = py; _C[o + 6] = pz; _C[o + 7] = m;
  }

  /**
   * Per frame, after the clothes moved (HeroRig.update). `an` the animator, `dt` seconds.
   */
  update(an, dt) {
    const kit = this.kit;
    if (!kit.attached || !kit.meshes[0]) return;
    const row = kit.player.hero?.outfit?.row ?? null;
    // the first time all at once; after an outfit change a step a frame, the old set holding its pushes until then
    if (!this.ok) { this._job = null; this.build(); if (!this.ok) return; }
    else if (row !== this.row || this._job) {
      if (!this._job || this._jobRow !== row) { this._job = this._steps(); this._jobRow = row; }
      if (this._job.next().done) this._job = null;
      if (this._job || !this.ok) { this._hold(); return; }
    }
    if (!(dt > 0)) dt = 0;
    this.stamp = (this.stamp + 1) & 0x3fffffff;
    this._free = false;
    // her spine's line (world): a contact with no direction of its own pushes away from it
    const b = an?.b;
    if (b?.pelvis && b?.neck1) { fresh(b.neck1.bone, this.stamp); fresh(b.pelvis.bone, this.stamp); _sp0.setFromMatrixPosition(b.pelvis.bone.matrixWorld); _sp1.setFromMatrixPosition(b.neck1.bone.matrixWorld); }
    this._ms = kit.player.model.getWorldScale(_w).x || 1;
    const busyL = this._busy || (this._busy = []);
    // (FIX LIST 3: each piece's longest look of the frame, for its first full look's list: the lance's strap look)
    //  (only when the strap will look: not over a long coat, nor in a roll, nor while her hand is on the lance)
    { const ud0 = kit.player.model.userData, seatLooks = !(ud0.quiverOut > 0 || ud0.clothPad > 0) && !(kit.player?.dodging || (an?._srW ?? 0) > 0.02) && !an?.melee?._rd;
      for (let i = 0; i < this.pieces.length; i++) { const X = this.pieces[i]; X.reach = X.bit === 1 && seatLooks ? KIT_CLEAR.SEAT_TO + Math.max(KIT_CLEAR.SEAT_STEP, KIT_CLEAR.SEAT_STEP_UP) : 0; } }
    // (M4 w0e) in a roll: the pieces also keep off her calves and heels (see LEG)
    const rolling = !!(kit.player?.dodging || (an?._srW ?? 0) > 0.02) && !!(b?.calfL && b?.calfR && b?.footL && b?.footR);
    this._rolling = rolling;
    const coatNow = (kit.player.model.userData.quiverOut > 0 || kit.player.model.userData.clothPad > 0);
    for (let i = 0; i < this.pieces.length; i++) {
      const X = this.pieces[i];
      // a hand on it (a draw or a stow), or out of the kit in her hand: its push holds still. (Not back to nothing: the
      // bow's draw and stow paths read the stowed bow's joint all the way, and a reset at the grip jumped the bow 1.5 cm)
      // The bow also holds still while any weapon is out or on its way (the lance, the gaff): a swap ends at the bow, and
      // its draw reads the stowed bow from the swap's start (the handling bench: it may not move 0.1 mm before the grip)
      const gf = an?._gf, armed = (kit.hidden & 3) !== 0 || !!an?.melee?._lc?.on || (!!gf && (gf.mode !== 0 || gf.owner === 'handR'));
      const busy = (kit.hidden & X.bit) !== 0 || (X.bit === 2 ? armed || (an?._bp?.mode ?? 0) !== 0 : X.bit === 1 ? !!an?.melee?._lc?.on : false);
      busyL[i] = busy;
      this._apply(X);
      // (M4 w8: in a roll, how deep the piece is before this frame's pushes, and the push it had; see FLOOR)
      const d0 = rolling && !busy ? this._sink(X, an) : 0;
      if (rolling && !busy) { _fS.copy(X.st); _fT.copy(X.tr); }
      if (busy) { this._report(X, 1); continue; }
      let g = this._nearest(X, KIT_CLEAR.RANGE);
      if (g >= 0 && g < X.target) {
        // (the push as it stood at the start of this frame: a new push may move the piece only so far in one frame)
        _sF.copy(X.st); _tF.copy(X.tr);
        // up to three pushes (each move can bring other cloth near); a push that leaves a smaller gap than before it
        // (it swung the piece into cloth it could not see) is taken back, and the pushing stops
        for (let it = 0; it < 3; it++) {
          _st0.copy(X.st); _tr0.copy(X.tr);
          this._push(X);
          let g2 = this._nearest(X, KIT_CLEAR.RANGE);
          if (g2 < 0) g2 = KIT_CLEAR.RANGE;
          if (g2 < g) {
            // (once: half the step; then back to where it was)
            X.st.copy(_st0); X.tr.copy(_tr0); this._apply(X);
            this._push(X, 0.5);
            g2 = this._nearest(X, KIT_CLEAR.RANGE);
            if (g2 < 0) g2 = KIT_CLEAR.RANGE;
            if (g2 < g) { X.st.copy(_st0); X.tr.copy(_tr0); this._apply(X); }
            else g = g2;
            break;
          }
          g = g2;
          if (g >= X.target) break;
        }
        if (X.bit === 1) g = this._ease(X, g);
        if (X.bit !== 2 && g < KIT_CLEAR.WEDGE) g = this._unwedge(X, g);
        // (M4 w0e) the bow too, when its pushes leave it nearer than BOW_WEDGE (a run in the Starter: 4.2 mm), in steps of
        // BOW_WEDGE_K of the quiver's (under 1 mm at its tip), so it does not jump
        else if (X.bit === 2 && g < KIT_CLEAR.BOW_WEDGE) g = this._unwedge(X, g, KIT_CLEAR.BOW_WEDGE_K);
        if (KitClear.debug) KitClear.debug(X.name, +g.toFixed(4), +X.st.length().toFixed(4));
      } else if (X.bit === 2 && coatNow && this.bowLance) this._relaxBow(X, dt, g < 0 ? KIT_CLEAR.RANGE : g, busyL);
      else this._relax(X, dt, g < 0 ? KIT_CLEAR.RANGE : g);
      // (M4 w22: the roll's leg pass is not budgeted: see FULL_BUDGET)
      if (rolling && X.foot?.length) { this._free = true; const g3 = this._offLegs(X, b, g < 0 ? KIT_CLEAR.RANGE : g); this._free = false; if (g3 != null) g = g3; }
      if (rolling) { const g4 = this._floor(X, an, d0); if (g4 != null) g = g4; }
      this._report(X, g < 0 ? KIT_CLEAR.RANGE : g);
    }
    // (not over a long coat: carry.js STOW_IN is off there too, and the quiver drawn in against the coat's skirt pressed
    //  the skirt into her legs, rung 4 row C1)
    const ud = kit.player.model.userData, coat = ud.quiverOut > 0 || ud.clothPad > 0;
    // (M4 w20 fix round, R-M4-76) over a long coat the lance hangs outside the bow; when it lies UNDER it instead (between
    // the bow and her coat: a sprint's shell push can put it there, as on 4 of 5 Veil pages at 31ed274b), the lance cannot
    // slide off the bow (each step takes it into her coat, until its strap's slack is spent) and the bow came on into it
    // crouched (A100: 0.026-0.029 m, bar 0.035). Then the kit keeps the Starter's way: the bow rests on the lance and makes
    // the room (_bowOffLance), and the lance keeps only its quiver gap
    // (not in a roll: the roll packs the kit itself, stowkit.js BOW_ROLL; there the side is kept as it was and the pairs
    //  as over a coat, else the Veil's roll read the quiver 57 mm into the Starter, Node rung4/row.mjs, was 25)
    // (and while the bow is off her back, drawn or in her hand, the lance keeps off nothing there: it kept off the stowed
    //  bow's empty place, its line where the bow would hang, and slid on its strap into her coat, the lance's middle
    //  0.311 m off her upper back at full draw on one Veil page at ff85599e, bar 0.30)
    const under = coat && (rolling ? !!this._under : this._lanceUnderBow(busyL));
    const pw = coat && !under && !(kit.hidden & 2) ? this._pairsCoat : this._pairsBack;
    if (pw && this.pairs !== pw) { this.pairs = pw; this._gp = this._g0 = null; }
    // (M4 w19, R-M4-72) her rigid trunk clothes as surfaces (kitShell.js): built here, before the strap's draw reads them
    const shOn = KitClear.shell && !rolling && (!SHELL.COAT_ONLY || coat);
    if (shOn) (this.shell || (this.shell = new KitShell(this, KIT_CLEAR))).tick(row);
    this._shellOn = shOn && !!this.shell?.grids.length;
    if (!coat) this._seatLance(busyL, an, dt); else this._seat?.set(0, 0, 0);
    if (!coat) this._seatQuiver(busyL, an, dt); else kit._qPull?.set(0, 0, 0);
    if (this.pairs?.length) this._keepApart(busyL);
    this._midCap(b, busyL, an);
    if (!coat) this._tiltBand(busyL);
    this._offTails(busyL, b);
    if (!rolling) this._legsOnFeet(busyL, b);
    // (M4 w19, R-M4-72) her rigid trunk clothes (the belt, the waist, a coat's back) read as surfaces: no piece passes into
    // them (kitShell.js). After the other passes, so none of them draws a piece back in
    // (not while she rolls: the roll packs the kit itself and lifts her over it (locomotionDriver.js ROLL_KIT_SINK_*), and a
    //  push out of her belt then took the bow 0.012 m under the ground on rung 4, Node margins.mjs dodge)
    if (this._shellOn) for (let i = 0; i < this.pieces.length; i++) if (!busyL[i]) this.shell.solve(this.pieces[i], coat);
    // (M4 w20, R-M4-76: over a long coat the shell moves the bow and the lance out of her coat's back one by one, and
    //  nothing then kept the lance off the bow (its pair, _pairsCoat; _bowOffLance is not run over a coat): A100 on the
    //  Veil read the shaft 0.028 m off the stowed bow crouched and 0.0056 at a run on the page from c9c7430a, bar 0.035.
    //  The pairs are kept again after it: the lance, the outer piece there, slides off the bow, away from her coat)
    if (this._shellOn && coat && this.pairs?.length) this._keepApart(busyL);
    // (last: whatever moved the lance this frame, the bow makes its room)
    if (this.bowLance && (!coat || (under && !rolling))) this._bowOffLance(busyL, dt);
    this._finite();
  }

  /**
   * (M4 w20) A push that is not a number is let go. One NaN kept in a piece's turn or slide stays there for good (every
   * later push adds to it, every cap's test is false for it): the kit's lines read NaN on the page (A100, Veil pages at
   * c9c7430a and 855df4ff) and every look of the check is a full one (hour two leg 4 from e7431982: clearCloth 22-39 ms a
   * frame). The shell's no-area triangles were the source (kitShell.js Grid.step); this is the backstop.
   */
  _finite() {
    const ok = (v) => !v || (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z));
    let bad = 0;
    for (const X of this.pieces) {
      if (ok(X.st) && ok(X.tr)) continue;
      bad++; X.st.set(0, 0, 0); X.tr.set(0, 0, 0);
      if (X.bit === 1) { X.applied?.set(0, 0, 0); X.appliedT?.set(0, 0, 0); this.kit._carryFresh = true; }
      this._apply(X);
    }
    if (!ok(this._seat)) { this._seat.set(0, 0, 0); bad++; }
    if (!ok(this.kit._qPull)) { this.kit._qPull.set(0, 0, 0); bad++; }
    if (bad) this.info.nan = (this.info.nan | 0) + 1;
  }

  /**
   * (M4 w16, R-M4-58) THE STRAP HOLDS THE LANCE ON HER BACK. Her clothes' pushes (a sprint's back panel), her legs' kick
   * (stowkit.js _kickLance: a jump, a crouch) and the climb's search (carry.js) each move the lance off her back, and it
   * stood up to 164 mm off her clothes (Node, stow-gap.mjs, at c7fd98e2). A strap would draw it back. So after its pushes,
   * if the shaft is more than SEAT_TO off her clothes it is drawn straight in toward her back (square to the shaft, toward
   * her spine's line from its middle) by what is over, at most SEAT_STEP a frame (no pop) and SEAT_MAX in all, and never
   * so far that her clothes come nearer than TARGET or the quiver's line nearer than its pair gap (halves, then nothing).
   * The draw is kept (`_seat`, her frame) and laid on the carry's fresh pose every frame. Held still while her right hand
   * reaches for the lance (the reach aims at it where it is); let go at SEAT_OUT per second while she rolls.
   */
  _seatLance(busy, an, dt) {
    const L = this.pieces.find((x) => x.bit === 1), li = this.pieces.indexOf(L), c = this.kit.carry;
    const S = this._seat || (this._seat = new THREE.Vector3());
    if (!L || !c || busy[li] || (this.kit.hidden & 1)) { S.set(0, 0, 0); return; }
    const pl = this.kit.player, model = pl.model;
    const rolling = !!(pl.dodging || (an?._srW ?? 0) > 0.02);
    const hold = !!an?.melee?._rd;
    const ms = this._ms;
    // the draw it had, on the carry's pose of this frame
    if (rolling) { let k = dt * KIT_CLEAR.SEAT_OUT; if (k > 1) k = 1; S.multiplyScalar(1 - k); }
    if (S.lengthSq() > 1e-12) { c.butt.add(S); c.tip.add(S); c._pose(); }
    if (rolling || hold) return;
    const climb = !!(pl.mantling || pl.climbing);
    // (M4 w19 fix round, FIX LIST 3: the draw is at most SEAT_STEP_UP a frame, so a gap past SEAT_TO + SEAT_STEP_UP draws
    //  the same as any further one: the look reaches that far (L.reach), not SEAT_LOOK, and reads the frame's list)
    const lk = KIT_CLEAR.SEAT_TO + Math.max(KIT_CLEAR.SEAT_STEP, KIT_CLEAR.SEAT_STEP_UP);
    let g = this._nearest(L, Math.min(lk, KIT_CLEAR.SEAT_LOOK), true);
    if (g < 0) g = KIT_CLEAR.SEAT_LOOK;
    let want = g - KIT_CLEAR.SEAT_TO;
    // (a draw that now leaves her tails nearer than SEAT_TAIL (they swing) is given back first)
    const tight = c.tailGapNow() < KIT_CLEAR.SEAT_TAIL;
    if (tight) want = -KIT_CLEAR.SEAT_STEP;
    // (nearer than SEAT_TO: only give back what was drawn in, never push out: that is her clothes' pushes' job)
    if (want < 0 && S.lengthSq() < 1e-12) return;

    // (R-M4-71: within SEAT_DEAD of where it would draw to, it holds: the tries below are three more looks at her clothes)
    if (!tight && Math.abs(want) < KIT_CLEAR.SEAT_DEAD) return;
    // (for BOW_EASE s after a climb, SEAT_STEP_UP a frame: she stands up out of the climb faster than SEAT_STEP draws, and
    //  her clothes' pushes from the climb still hold the shaft out: 53 mm off her two frames after it, Node climb f51)
    const st = this._bowEase > 0 ? KIT_CLEAR.SEAT_STEP_UP : KIT_CLEAR.SEAT_STEP;
    if (want > st) want = st; else if (want < -KIT_CLEAR.SEAT_STEP) want = -KIT_CLEAR.SEAT_STEP;
    // the way in, her frame: from the shaft's middle toward her spine's line, square to the shaft
    _mI.copy(model.matrixWorld).invert();
    _o.copy(_sp0).applyMatrix4(_mI); _w.copy(_sp1).applyMatrix4(_mI).sub(_o);
    _v.addVectors(c.butt, c.tip).multiplyScalar(0.5);
    let t = _n.subVectors(_v, _o).dot(_w) / Math.max(1e-9, _w.lengthSq());
    if (t < 0) t = 0; else if (t > 1) t = 1;
    _n.copy(_o).addScaledVector(_w, t).sub(_v);
    _w.subVectors(c.tip, c.butt).normalize();
    _n.addScaledVector(_w, -_n.dot(_w));
    if (_n.lengthSq() < 1e-12) return;
    _n.normalize();
    // (M4 w22, R-M4-82: the draw goes no further than the nearest cloth point AHEAD of the shaft, on its way in (within
    //  SEAT_AHEAD of its axis, square to the way), less SEAT_TO: her clothes' points are 3-12 cm apart, and a draw that went
    //  between them read no nearer gap after it. In a climb the seat drew the shaft through the Starter's back panel, which
    //  hangs off her folded back between the two: rung 2's climb 146 / 80 mm through it, Node rung4/row.mjs)
    if (want > 0 && KIT_CLEAR.SEAT_AHEAD > 0) { const a = this._ahead(L, _n); if (a < want) want = a; if (want <= 1e-5) return; }
    // (a give-back goes back along what was drawn, not out from her middle)
    if (want < 0) { const sl = S.length(); if (sl < 1e-9) return; _n.copy(S).multiplyScalar(1 / sl); want = Math.max(want, -sl); want = -want; _n.negate(); }
    const P = this.pairs || [], g0 = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
    let gl = this._nearest(L, KIT_CLEAR.RANGE, true); if (gl < 0) gl = KIT_CLEAR.RANGE;
    const tl0 = Math.min(KIT_CLEAR.SEAT_TAIL, c.tailGapNow());
    // (M4 w19 fix round, FIX LIST 1) ...nor into her belt: the draw is read against her rigid trunk clothes as surfaces
    //  (kitShell.js), and takes the shaft no further into them than it is (its vertices are 3-5 cm apart, and the shaft
    //  went between them: the seat alone drew it 10 mm into her belt standing, Node rung 1)
    const sh = this._shellOn ? this.shell : null, sl0 = sh ? Math.max(0, sh.lackOf(L)) : 0;
    if (tight) gl = 0;   // (giving back: her clothes are not the limit)
    _sF.copy(S);
    for (let k = 1, tries = 0; tries < 3; tries++, k *= 0.5) {
      _eD.copy(_n).multiplyScalar(want * k / ms);
      _eT.copy(_sF).add(_eD);
      if (_eT.length() > KIT_CLEAR.SEAT_MAX / ms) _eT.multiplyScalar(KIT_CLEAR.SEAT_MAX / ms / _eT.length());
      _eD.subVectors(_eT, S);
      c.butt.add(_eD); c.tip.add(_eD); c._pose(); this._dirty(L);
      let g2 = this._nearest(L, KIT_CLEAR.RANGE, true); if (g2 < 0) g2 = KIT_CLEAR.RANGE;
      let ok = g2 >= Math.min(L.target, gl) - 1e-4 && c.tailGapNow() >= tl0 - 1e-4;
      if (ok && sh && want > 0 && sh.lackOf(L) > sl0 + 1e-4) ok = false;
      for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < g0[i] - 1e-4) ok = false;
      if (ok) { S.copy(_eT); return; }
      c.butt.sub(_eD); c.tip.sub(_eD); c._pose(); this._dirty(L);
    }
  }

  /**
   * (M4 w22) How far (m) the lance L may be drawn along `n` (her frame, unit) before its shaft (r SHAFT_R) comes within
   * SEAT_TO of a cloth point ahead of it: the frame's list of cloth points near it (_nearest's), each read square to the
   * shaft, kept if it is ahead (along n) and within SEAT_AHEAD of the axis across the way. Infinity if none.
   */
  _ahead(L, n) {
    const st = this.stamp, wS = this._gSt, wP = this._gP, cl = L._cl, mG = L.mG, ms = this._ms || 1;
    if (!cl || L._cSt !== st || !wS) return Infinity;
    this._lineW(L, _ahA, _ahB);
    _ahN.copy(n).transformDirection(this.kit.player.model.matrixWorld);
    _ahU.subVectors(_ahB, _ahA); const l2 = Math.max(1e-12, _ahU.lengthSq());
    const R = (KIT_CLEAR.SHAFT_R + KIT_CLEAR.SEAT_AHEAD) * ms, sk = L.mS;
    let best = Infinity;
    for (let i = 0, n0 = L._cn; i < n0; i++) {
      const m = cl[i]; if (sk && sk[m]) continue;
      const g = mG[m]; if (wS[g] !== st) continue;
      const px = wP[g * 3] - _ahA.x, py = wP[g * 3 + 1] - _ahA.y, pz = wP[g * 3 + 2] - _ahA.z;
      let t = (px * _ahU.x + py * _ahU.y + pz * _ahU.z) / l2; if (t < 0) t = 0; else if (t > 1) t = 1;
      const dx = px - _ahU.x * t, dy = py - _ahU.y * t, dz = pz - _ahU.z * t, f = dx * _ahN.x + dy * _ahN.y + dz * _ahN.z;
      if (f <= 0) continue;
      const lx = dx - _ahN.x * f, ly = dy - _ahN.y * f, lz = dz - _ahN.z * f;
      if (lx * lx + ly * ly + lz * lz > R * R) continue;
      const a = f / ms - KIT_CLEAR.SHAFT_R - KIT_CLEAR.SHAFT_GAP;
      if (a < best) best = a;
    }
    return best;
  }

  /**
   * (M4 w16, R-M4-58) THE QUIVER'S STRAP HOLDS IT TO HER HIP. Her right arm and leg shove the quiver out on its belt
   * (stowkit.js _pushQuiver) and it hangs from its band while her hip turns under it, so it stood a hand off her right
   * hip (Node, stow-gap.mjs: 47 mm standing, 137 at a run, 158 in a climb, at c7fd98e2). After its pushes it is drawn in
   * toward her pelvis (square to the tube, from its middle) until SEAT_Q off her clothes, at most SEAT_Q_STEP a frame
   * and SEAT_Q_MAX in all; a draw that brings her clothes nearer than TARGET, her arm's or leg's line nearer than
   * Q_LIMB, or the lance's line nearer than its pair gap is halved, then dropped. Kept as the hanger's pull
   * (stowkit.js `_qPull`, the pelvis's frame). Let go while she rolls (the roll packs it, QUIVER_ROLL_PRESS).
   */
  _seatQuiver(busy, an, dt) {
    const X = this.pieces.find((x) => x.bit === 4), xi = this.pieces.indexOf(X), kit = this.kit, Pl = kit._qPull;
    if (!X || !Pl || !kit.quiverSocket) return;
    const pl = kit.player;
    if (busy[xi] || pl.dodging || (an?._srW ?? 0) > 0.02 || !an?.b?.pelvis) {
      if (Pl.lengthSq() > 1e-14) { let k = dt * KIT_CLEAR.SEAT_OUT; if (k > 1) k = 1; Pl.multiplyScalar(1 - k); kit._solveQuiver(0); this._dirty(X); }
      return;
    }
    const sock = X.sock, par = sock.parent;
    const ps = par.getWorldScale(_w).x || 1;
    // (M4 w19 fix round, FIX LIST 3: at most SEAT_Q_STEP a frame, so the look reaches SEAT_Q + SEAT_Q_STEP, not SEAT_LOOK)
    let g = this._nearest(X, Math.min(Math.max(KIT_CLEAR.RANGE, KIT_CLEAR.SEAT_Q + KIT_CLEAR.SEAT_Q_STEP), KIT_CLEAR.SEAT_LOOK), true);
    if (g < 0) g = KIT_CLEAR.SEAT_LOOK;
    let want = g - KIT_CLEAR.SEAT_Q;
    // (a pull that now leaves the lance's line or her arm's or leg's nearer than they may be is given back first)
    const P = this.pairs || [];
    let tight = kit.quiverLimbGap(an) < KIT_CLEAR.Q_LIMB;
    for (let i = 0; !tight && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < P[i][2]) tight = true;
    if (tight) want = -KIT_CLEAR.SEAT_Q_STEP;
    if (want < 0 && Pl.lengthSq() < 1e-14) return;
    if (!tight && Math.abs(want) < KIT_CLEAR.SEAT_DEAD) return;
    if (want > KIT_CLEAR.SEAT_Q_STEP) want = KIT_CLEAR.SEAT_Q_STEP; else if (want < -KIT_CLEAR.SEAT_Q_STEP) want = -KIT_CLEAR.SEAT_Q_STEP;
    // the way in, the pelvis's frame: from the tube's middle toward the pelvis's origin, square to the tube
    const qt = kit._quiverTop, qf = kit._quiverFoot;
    _o.copy(qt).applyQuaternion(sock.quaternion).add(sock.position);
    _v.copy(qf).applyQuaternion(sock.quaternion).add(sock.position);
    _w.subVectors(_o, _v);
    _n.addVectors(_o, _v).multiplyScalar(-0.5);            // middle -> the pelvis's origin (0, 0, 0)
    const wl = _w.lengthSq();
    if (wl < 1e-12) return;
    _n.addScaledVector(_w, -_n.dot(_w) / wl);
    if (_n.lengthSq() < 1e-12) return;
    _n.normalize();
    if (want < 0) { const pl2 = Pl.length(); _n.copy(Pl).multiplyScalar(-1 / pl2); want = Math.min(-want, pl2); }
    let gl = this._nearest(X, KIT_CLEAR.RANGE, true); if (gl < 0) gl = KIT_CLEAR.RANGE;
    const g0 = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
    const lg0 = Math.min(KIT_CLEAR.Q_LIMB, kit.quiverLimbGap(an));
    if (tight) gl = 0;   // (giving back: her clothes are not the limit)
    // (M4 w19 fix round) ...nor into her belt and waist as surfaces (kitShell.js; as _seatLance)
    const sh = this._shellOn && want > 0 ? this.shell : null, sl0 = sh ? Math.max(0, sh.lackOf(X)) : 0;
    _sF.copy(Pl);
    for (let k = 1, tries = 0; tries < 3; tries++, k *= 0.5) {
      Pl.copy(_sF).addScaledVector(_n, want * k / ps);
      if (Pl.length() > KIT_CLEAR.SEAT_Q_MAX / ps) Pl.multiplyScalar(KIT_CLEAR.SEAT_Q_MAX / ps / Pl.length());
      kit._solveQuiver(0); this._dirty(X);
      let g2 = this._nearest(X, KIT_CLEAR.RANGE, true); if (g2 < 0) g2 = KIT_CLEAR.RANGE;
      let ok = g2 >= Math.min(X.target, gl) - 1e-4 && kit.quiverLimbGap(an) >= lg0 - 1e-4;
      for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < g0[i] - 1e-4) ok = false;
      if (ok && sh && sh.lackOf(X) > sl0 + 1e-4) ok = false;
      if (ok) return;
    }
    Pl.copy(_sF); kit._solveQuiver(0); this._dirty(X);
  }

  /** (the lance moved outside `_apply`: its joint's world matrix and its slot's K are stale now) */
  _dirty(X) {
    X.sock._r5k = 0;
    const S = this.slots[X.sockSlot];
    if (S) S.at = 0;
  }

  /**
   * (M4 w16, R-M4-58) THE BOW RESTS ON THE LANCE. The stowed lance lies on her back under the bow (carry.js STOW_IN), so
   * the bow, not the lance, makes the room where they cross: its line (the one row A100 reads, lowest to highest vertex)
   * stays LANCE_BOW outside the shaft's line, away from her spine, and no point of its stave or string comes nearer the
   * shaft's axis than SHAFT_R + SHAFT_GAP. What is missing is one push on the bow, a turn about its upper strap plus a
   * slide, solved as `_push` solves her clothes' contacts, and kept in its push (the next frames' `_relax` lets it back as
   * far as her clothes allow, and this takes up what the shaft still asks). Not while a hand is on either piece, or either
   * is in her hand. The points: SHAFT_N along the shaft, each the nearest point of the bow to it (the bow's own field).
   */
  _bowOffLance(busy, dt) {
    const [L, X] = this.bowLance, li = this.pieces.indexOf(L), bi = this.pieces.indexOf(X);
    if (this.kit.player?.mantling) this._bowEase = KIT_CLEAR.BOW_EASE; else if (this._bowEase > 0) this._bowEase -= dt;
    if (li < 0 || bi < 0 || busy[li] || busy[bi] || (this.kit.hidden & 3) || !this.kit.carry) return;
    // (in a roll the roll lays the bow along the pressed-in lance, stowkit.js BOW_ROLL, LANCE_ROLL_PRESS; moved off the
    //  shaft as well, outward is into the ground: the bow went 0.058-0.068 m under it, Node roll-kit, bar 0.05. Its
    //  move off the shaft is let go at SEAT_OUT per second instead)
    const pl = this.kit.player, an = pl?.animator;
    if (pl?.dodging || (an?._srW ?? 0) > 0.02) {
      let k = dt * KIT_CLEAR.SEAT_OUT; if (k > 1) k = 1;
      _st0.copy(X.st); _tr0.copy(X.tr);
      X.st.multiplyScalar(1 - k); X.tr.multiplyScalar(1 - k); this._apply(X);
      // (not back into her clothes: the roll row's 4 mm, Node rung 1 roll: 0.6 mm)
      const g = this._nearest(X, KIT_CLEAR.RANGE);
      if (g >= 0 && g < X.target) { X.st.copy(_st0); X.tr.copy(_tr0); this._apply(X); }
      return;
    }
    const par = X.sock.parent;
    if (!par || !this._pivotW(X, _eP)) return;
    const ms = this._ms, A = _A6, S = _S6;
    let nr = 0;
    // (outward at a point: away from her spine's line, as a contact with no direction of its own pushes, _dirOf)
    const out = (q) => {
      _w.subVectors(_sp1, _sp0);
      let t = _v.subVectors(q, _sp0).dot(_w) / Math.max(1e-6, _w.lengthSq());
      if (t < 0) t = 0; else if (t > 1) t = 1;
      _n.subVectors(q, _v.copy(_sp0).addScaledVector(_w, t));
      const l = _n.length();
      if (l < 1e-6) return false;
      _n.multiplyScalar(1 / l);
      return true;
    };
    const row = (r, s, turn = true) => {
      if (nr >= NC + NK) return;
      if (turn) _v.subVectors(r, _eP).cross(_n); else _v.set(0, 0, 0);
      const k = nr * 6;
      A[k] = _v.x; A[k + 1] = _v.y; A[k + 2] = _v.z;
      A[k + 3] = _n.x * X.shiftW; A[k + 4] = _n.y * X.shiftW; A[k + 5] = _n.z * X.shiftW;
      S[nr++] = s;
    };
    // the bow's line over the shaft's (not in a climb: row A100 does not read one, and round her folded back the climb's
    // search puts the shaft where the bow's line could only clear it 50-75 mm off her, Node steps)
    this._lineW(L, _la, _lb); this._lineW(X, _ma, _mb);
    segSegPts(_la, _lb, _ma, _mb, _pp, _pq);
    if (!this.kit.player?.mantling && out(_pq)) {
      const need = KIT_CLEAR.LANCE_BOW * ms - _v.subVectors(_pq, _pp).dot(_n);
      if (need > 0) row(_pq, need);
    }
    // the stave and the string over the shaft
    const Ks = this._K(X.sockSlot);
    _KiS.fromArray(Ks); _Ki.copy(_KiS).invert();
    const I = _Ki.elements, kV = X.kV, R = (KIT_CLEAR.SHAFT_R + KIT_CLEAR.SHAFT_GAP) * ms, N = KIT_CLEAR.SHAFT_N;
    let worst = 0, wk = -1;
    for (let j = 0; j <= N; j++) {
      _o.copy(_la).lerp(_lb, j / N);
      const x = _o.x, y = _o.y, z = _o.z;
      const f = this._field(X, I[0] * x + I[4] * y + I[8] * z + I[12], I[1] * x + I[5] * y + I[9] * z + I[13], I[2] * x + I[6] * y + I[10] * z + I[14]);
      if (!(f * X.sc < R + X.cell * X.sc) || this._fi < 0) continue;
      const k = this._fi, ax = kV[k * 3], ay = kV[k * 3 + 1], az = kV[k * 3 + 2];
      _r.set(Ks[0] * ax + Ks[4] * ay + Ks[8] * az + Ks[12], Ks[1] * ax + Ks[5] * ay + Ks[9] * az + Ks[13], Ks[2] * ax + Ks[6] * ay + Ks[10] * az + Ks[14]);
      // (the bow's point against the shaft's axis, not this one sample of it)
      _w.subVectors(_lb, _la);
      let t = _v.subVectors(_r, _la).dot(_w) / Math.max(1e-9, _w.lengthSq());
      if (t < 0) t = 0; else if (t > 1) t = 1;
      _o.copy(_la).addScaledVector(_w, t);
      const d = _r.distanceTo(_o);
      if (d >= R) continue;
      if (!out(_r)) continue;
      const h = _v.subVectors(_r, _o).dot(_n), lat2 = d * d - h * h, need = Math.sqrt(Math.max(0, R * R - lat2)) - h;
      if (need > worst) { worst = need; wk = k; }
      // (a shift, not a turn: the bow's draw and stow read its joint from the grip on, and a turn here carried the held
      //  bow's lower limb 0.062 m from her thigh's line in the crouched unstow, bow-hip.test.mjs, floor 0.084)
      if (need > 0) row(_r, need, false);
    }
    // (M4 w16 stow fix round, the blind judge's FIX LIST 2) THE BOW LIES OVER THE QUIVER. With the quiver against her
    // hip (_seatQuiver) the bow's lower limb crossed it: its stave behind the tube and its string in front, the quiver
    // inside the bow (filmed at b22ab8b6, hBowGrab3qb f108 and f131, hClickJogBack f0 and f24; Node bow-quiver.mjs: the
    // tube's axis in the bow's D on 82 of 90 standing frames, the stave 0.012-0.031 m into the tube). Over the tube's
    // footprint (a bow point within its radius of the tube's axis, seen from outside her), every point of the bow lies
    // outside it, Q_R + Q_GAP out from the axis (away from her spine's line), unless the whole bow there lies clear under
    // it. At most Q_ROWS rows, the bow's deepest points; a slide only (a turn here stays in the bow as her hand takes it:
    // the held bow's lower limb came 0.073-0.079 m from her hip in the unstows, bow-hip.test.mjs, floor 0.08; and lifting
    // the lower limb over a quiver behind her hip stood the bow 144 mm off her at a run, stow-gap bar 70). The quiver's own
    // seat (stowkit.js QUIVER_SEAT, QUIVER_SEAT_TURN) keeps it beside the limb; this takes up the few mm left (sprint)
    {
      const Q = this.pieces.find((x) => x.bit === 4), qi = this.pieces.indexOf(Q);
      if (Q && qi >= 0 && !busy[qi] && !(this.kit.hidden & 4) && nr < NC + NK) {
        this._lineW(Q, _qa, _qb);
        _qm.addVectors(_qa, _qb).multiplyScalar(0.5);
        if (out(_qm)) {
          _qn.copy(_n);
          const RQ = (KIT_CLEAR.Q_R + KIT_CLEAR.Q_GAP) * ms, kVb = X.kV, nk = X.nk;
          _qw.subVectors(_qb, _qa);
          const wl2 = Math.max(1e-12, _qw.lengthSq());
          let hmin = Infinity, hmax = -Infinity, np = 0;
          const QP = this._qPts || (this._qPts = new Float64Array(KIT_CLEAR.Q_ROWS * 4));
          for (let j = 0; j < nk; j += 2) {
            const ax = kVb[j * 3], ay = kVb[j * 3 + 1], az = kVb[j * 3 + 2];
            _r.set(Ks[0] * ax + Ks[4] * ay + Ks[8] * az + Ks[12], Ks[1] * ax + Ks[5] * ay + Ks[9] * az + Ks[13], Ks[2] * ax + Ks[6] * ay + Ks[10] * az + Ks[14]);
            const t = _v.subVectors(_r, _qa).dot(_qw) / wl2;
            if (t <= 0 || t >= 1) continue;
            _v.copy(_qa).addScaledVector(_qw, t);
            _v.subVectors(_r, _v);
            const h = _v.dot(_qn), lat2 = _v.lengthSq() - h * h;
            if (lat2 >= RQ * RQ) continue;
            if (h < hmin) hmin = h;
            if (h > hmax) hmax = h;
            const need = RQ - h;
            if (need <= 0) continue;
            // (keep the Q_ROWS deepest)
            let slot = -1;
            if (np < KIT_CLEAR.Q_ROWS) slot = np++;
            else { let m = Infinity; for (let i = 0; i < np; i++) if (QP[i * 4 + 3] < m) { m = QP[i * 4 + 3]; slot = i; } if (need <= m) slot = -1; }
            if (slot >= 0) { QP[slot * 4] = _r.x; QP[slot * 4 + 1] = _r.y; QP[slot * 4 + 2] = _r.z; QP[slot * 4 + 3] = need; }
          }
          // (through it, or round it, string out and stave in: lift it over; wholly under it with room: leave it)
          if (np && hmin < RQ && hmax > -RQ) {
            for (let i = 0; i < np && nr < NC + NK; i++) {
              _r.set(QP[i * 4], QP[i * 4 + 1], QP[i * 4 + 2]);
              _n.copy(_qn);
              row(_r, QP[i * 4 + 3], false);
            }
            this.info.bowQuiver = hmin / ms;
          } else this.info.bowQuiver = np ? hmin / ms : NaN;
        }
      }
    }
    if (!nr) return;
    const x6 = _X6;
    x6[0] = x6[1] = x6[2] = x6[3] = x6[4] = x6[5] = 0;
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < nr; i++) {
        const k = i * 6;
        const lack = S[i] - (A[k] * x6[0] + A[k + 1] * x6[1] + A[k + 2] * x6[2] + A[k + 3] * x6[3] + A[k + 4] * x6[4] + A[k + 5] * x6[5]);
        if (lack <= 0) continue;
        const n2 = A[k] * A[k] + A[k + 1] * A[k + 1] + A[k + 2] * A[k + 2] + A[k + 3] * A[k + 3] + A[k + 4] * A[k + 4] + A[k + 5] * A[k + 5];
        if (n2 < 1e-12) continue;
        const f = lack / n2;
        for (let c = 0; c < 6; c++) x6[c] += f * A[k + c];
      }
    }
    // (for BOW_EASE s after a climb, at most BOW_STEP m at any of its points a frame: the chord's row comes back on as the
    //  climb ends, and the bow then eases out, not jumps. Not otherwise: at a sprint the shaft swings faster than that)
    let mv = 0;
    for (let i = 0; i < nr; i++) { const k = i * 6, m = A[k] * x6[0] + A[k + 1] * x6[1] + A[k + 2] * x6[2] + A[k + 3] * x6[3] + A[k + 4] * x6[4] + A[k + 5] * x6[5]; if (m > mv) mv = m; }
    if (this._bowEase > 0 && mv > KIT_CLEAR.BOW_STEP * ms) { const f = KIT_CLEAR.BOW_STEP * ms / mv; for (let c = 0; c < 6; c++) x6[c] *= f; }
    par.getWorldQuaternion(_q2); _q.copy(_q2).invert();
    // the shift first: its strap's slack (MAX_SHIFT) may already be spent on her clothes' pushes...
    _r.copy(X.tr);
    _w.set(x6[3], x6[4], x6[5]).multiplyScalar(X.shiftW).applyQuaternion(_q);
    X.tr.add(_w);
    const lt = X.tr.length();
    if (lt > KIT_CLEAR.MAX_SHIFT) X.tr.multiplyScalar(KIT_CLEAR.MAX_SHIFT / lt);
    if (lt > KIT_CLEAR.MAX_SHIFT && !this.kit.player?.mantling) {
      // ...and then what the shift could not give, the turn gives (a turn-only pass on what is left: as she set off into
      // a run or a sprint the capped shift left the chord 0.026-0.030 m off the shaft's line, Node, bar 0.035. Not in a
      // climb: there the chord's row is off, and the turn stood the bow 86 mm off her, Node steps)
      _w.subVectors(X.tr, _r).applyQuaternion(_q2).multiplyScalar(1 / X.shiftW);
      x6[3] = _w.x; x6[4] = _w.y; x6[5] = _w.z;
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < nr; i++) {
          const k = i * 6;
          const lack = S[i] - (A[k] * x6[0] + A[k + 1] * x6[1] + A[k + 2] * x6[2] + A[k + 3] * x6[3] + A[k + 4] * x6[4] + A[k + 5] * x6[5]);
          if (lack <= 0) continue;
          const n2 = A[k] * A[k] + A[k + 1] * A[k + 1] + A[k + 2] * A[k + 2];
          if (n2 < 1e-12) continue;
          const f = lack / n2;
          for (let c = 0; c < 3; c++) x6[c] += f * A[k + c];
        }
      }
    }
    _v.set(x6[0], x6[1], x6[2]).applyQuaternion(_q);
    X.st.add(_v);
    const l = X.st.length();
    if (l > KIT_CLEAR.MAX_TURN) X.st.multiplyScalar(KIT_CLEAR.MAX_TURN / l);
    this._apply(X);
    this.info.bow = X.st.length();
    if (KitClear.debug) KitClear.debug('bowOnLance', nr, +worst.toFixed(4), wk);
  }

  /** (M4 w0g, R-M4-32) How far the lance's middle is from her upper back (m, her own frame's units, as row A100 reads it). */
  _midToBack(L, b) {
    this._lineW(L, _la, _lb);
    _mc.addVectors(_la, _lb).multiplyScalar(0.5);
    _mS.setFromMatrixPosition(b.spine3.bone.matrixWorld);
    _mL.setFromMatrixPosition(b.upArmL.bone.matrixWorld).sub(_mR.setFromMatrixPosition(b.upArmR.bone.matrixWorld));
    _mL.y = 0; _mL.normalize();
    _mU.subVectors(_sp1, _sp0).normalize();
    _mF.crossVectors(_mL, _mU).normalize();
    _mS.addScaledVector(_mF, -KIT_CLEAR.MID_BACK * this._ms);
    return _mc.distanceTo(_mS) / this._ms;
  }

  /**
   * (M4 w0g, R-M4-32) The lance's middle no more than MID_MAX from her upper back. At a sprint she leans into the run and
   * the lance, even with no push at all, hangs up to 0.28 m off (Node, the Starter); her clothes' pushes took it to 0.305 m
   * on a page. Past MID_MAX the lance slides straight in toward her back by what is over (its strap's slack, within
   * MAX_SHIFT in all), and by less (halves) if her clothes would then be nearer than SAFE, or the bow or the quiver nearer
   * than its pair gap (or than it already is).
   */
  _midCap(b, busy, an) {
    const L = this.pieces.find((x) => x.bit === 1), li = this.pieces.indexOf(L);
    this.midF = 0;
    if (L && busy[li]) this._midAcc?.set(0, 0, 0);   // (in her hand or on its way: its pushes start again when it is back)
    if (!L || busy[li] || !b?.spine3 || !b?.upArmL || !b?.upArmR || !b?.pelvis || !b?.neck1 || !this.kit.socket?.parent) return;
    // (M4 w0g, R-M4-36) only at a sprint on her feet, where A100 failed: in a climb over a ledge the pull-in brought the
    // lance 1.4 mm from her coat (bar 4 mm) and the coat's hem 6.8 mm into her leg (bar 3 mm), and in a roll it tipped her
    // trunk past 120 deg (rung 4). Off a sprint the lance hangs where its own pushes put it, as before cd4dcabd
    // Off a sprint, the pull-in it still carries is let go a little each frame (MID_BACK_K of it, less if her clothes or
    // the bow or quiver would come nearer): left in place, the lance pulled in at a sprint stayed in for the next roll and
    // crowded the quiver to 1.3 mm from her clothes (rung 1, bar 4 mm)
    const pl = this.kit.player, acc = this._midAcc || (this._midAcc = new THREE.Vector3());
    if (!pl?.sprinting || pl.dodging || pl.mantling || pl.sliding || pl.grounded === false || pl.crouching || (an?._srW ?? 0) > 0.02) {
      if (acc.lengthSq() > 1e-10) this._midLetGo(L, acc);
      return;
    }
    fresh(b.spine3.bone, this.stamp); fresh(b.upArmL.bone, this.stamp); fresh(b.upArmR.bone, this.stamp);
    const over = (this.mid = this._midToBack(L, b)) - KIT_CLEAR.MID_MAX;
    if (over <= 0) return;
    _mT0.copy(L.tr);
    const P = this.pairs || [], g0 = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
    let g00 = this._nearest(L, KIT_CLEAR.RANGE, true); if (g00 < 0) g00 = KIT_CLEAR.RANGE;
    // (the way in, from the middle to the point on her back, in the socket's parent's frame)
    this._midToBack(L, b);
    this.kit.socket.parent.getWorldQuaternion(_q).invert();
    _mU.subVectors(_mS, _mc).normalize().applyQuaternion(_q);
    let k = 1;
    for (let t = 0; t < 4; t++, k *= 0.5) {
      L.tr.copy(_mT0).addScaledVector(_mU, (over + 0.002) * k * this._ms);
      const lt = L.tr.length();
      if (lt > KIT_CLEAR.MAX_SHIFT) L.tr.multiplyScalar(KIT_CLEAR.MAX_SHIFT / lt);
      this._apply(L);
      let g = this._nearest(L, KIT_CLEAR.RANGE, true); if (g < 0) g = KIT_CLEAR.RANGE;
      let ok = g >= Math.min(KIT_CLEAR.SAFE, g00);
      for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < g0[i] - 1e-4) ok = false;
      if (ok) { this.midF = k; this.mid = this._midToBack(L, b); acc.add(_mT0.sub(L.tr).negate()); return; }
    }
    L.tr.copy(_mT0); this._apply(L);
  }

  /**
   * (M4 w17, A100 "bow-draw: tilt 28.47-28.66 deg", Starter page 3 of 3 at f40cfa7a; 32.7-35.4 on the others, and a flat
   * 33.3 at c7fd98e2, before the lance lay on her back.) The lance's line, as row A100 reads it (its lowest to its highest
   * vertex in the kit file, against her up), is kept TILT_LO..TILT_HI deg from upright: past it, the lance is turned about
   * its strap point (square to her up and to the line) by what is over, at most LANCE_TURN in all, by halves if her
   * clothes would come nearer than they are now (and than SAFE) or the bow or the quiver nearer their lines' gaps. Its own
   * pushes, her clothes' and the climb's, turned it up to 0.06 rad (3.4 deg) here (Node, A100's page sequence), and what
   * was left of that turn into the bow draw set its tilt there. Not while it is in her hand or on its way.
   */
  _tiltBand(busy) {
    const L = this.pieces.find((x) => x.bit === 1), li = this.pieces.indexOf(L);
    if (!L || busy[li] || !this.kit.socket?.parent || !this.kit.carry) return;
    // (only on her feet, as A100 reads it: in a climb, a mantle, a slide, a roll or the air the lance goes where the climb's
    //  search and the roll lay it, and held in this band there the bow stood 89 mm off her on the steps, stow-gap.test.mjs)
    const pl = this.kit.player;
    if (pl.mantling || pl.climbing || pl.sliding || pl.dodging || pl.grounded === false || pl.riding) return;
    if ((pl.animator?._srW ?? 0) > 0.02) return;
    this._lineW(L, _la, _lb);
    _tD.subVectors(_lb, _la);
    const len = _tD.length();
    if (!(len > 1e-6)) return;
    _tD.multiplyScalar(1 / len);
    // (her up: her model's, in the world)
    _tU.set(0, 1, 0).transformDirection(this.kit.player.model.matrixWorld);
    let c = _tD.dot(_tU);
    const sg = c < 0 ? -1 : 1; c *= sg;
    const tilt = Math.acos(c > 1 ? 1 : c) * 180 / Math.PI;
    let need = 0;
    if (tilt < KIT_CLEAR.TILT_LO) need = (KIT_CLEAR.TILT_LO - tilt) * Math.PI / 180;
    else if (tilt > KIT_CLEAR.TILT_HI) need = (KIT_CLEAR.TILT_HI - tilt) * Math.PI / 180;
    if (need === 0) return;
    // (the turn that takes the line away from her up: about up x line; a minus angle takes it toward her up)
    _tA.crossVectors(_tU, _tD).multiplyScalar(sg);
    const al = _tA.length();
    if (!(al > 1e-6)) return;
    _tA.multiplyScalar(1 / al);
    this.kit.socket.parent.getWorldQuaternion(_q).invert();
    _tA.applyQuaternion(_q);
    _tS0.copy(L.st);
    const P = this.pairs || [], g0 = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
    let g00 = this._nearest(L, KIT_CLEAR.RANGE, true); if (g00 < 0) g00 = KIT_CLEAR.RANGE;
    let k = 1;
    for (let t = 0; t < 4; t++, k *= 0.5) {
      L.st.copy(_tS0).addScaledVector(_tA, need * k);
      const l = L.st.length();
      if (l > KIT_CLEAR.LANCE_TURN) L.st.multiplyScalar(KIT_CLEAR.LANCE_TURN / l);
      this._apply(L);
      let g = this._nearest(L, KIT_CLEAR.RANGE, true); if (g < 0) g = KIT_CLEAR.RANGE;
      let ok = g >= Math.min(KIT_CLEAR.SAFE, g00);
      for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < g0[i] - 1e-4) ok = false;
      if (ok) { this.tiltF = k; return; }
    }
    L.st.copy(_tS0); this._apply(L);
    this.tiltF = 0;
  }

  /**
   * (M4 w18, R-M4-64) Her hair's and wrap's tails' nearest segment to the lance's line now (A100's line, world), less
   * SHAFT_R, in metres; the way from the tail's point to the shaft's into `_tN` (world, unit). 9 with no tails.
   */
  _tailGapW(L) {
    const c = this.kit.carry, T = c?._tailPts, nT = c?._nTail | 0;
    if (!T || !(nT > 0)) return 9;
    this._lineW(L, _la, _lb);
    const M = this.kit.player.model.matrixWorld;
    let bd = Infinity;
    for (let i = 0; i < nT; i++) {
      const k = i * 6;
      _ma.set(T[k], T[k + 1], T[k + 2]).applyMatrix4(M); _mb.set(T[k + 3], T[k + 4], T[k + 5]).applyMatrix4(M);
      const d = segSegPts(_la, _lb, _ma, _mb, _o, _r);
      if (d < bd) { bd = d; _tN.subVectors(_o, _r); }
    }
    if (bd > 1e-9) _tN.multiplyScalar(1 / bd); else _tN.set(0, 0, 0);
    return bd / this._ms - KIT_CLEAR.SHAFT_R;
  }

  /**
   * (M4 w18, R-M4-64) THE TAILS KEEP OFF THE LANCE. A100 "sprint: wrap/knot tail 0.0567 m from the shaft" on one Veil page
   * of five at 90887dfa and "dodge: 0.0582" on the rung 4 weapon page (bar 0.06). The cloth keeps the wrap's tail off the
   * lance's capsule, but the kit moves the lance after the cloth (the carry's solve, her clothes' pushes, the pair gaps
   * and the mid cap: Node margins.mjs --stages, rung 4, _keepApart 0.0663 -> 0.0629, _midCap 0.0761 -> 0.0648), and in a
   * crouch the tail lies on her back under the lance, between it and her back (0.0635 before any of them). Which pages
   * meet it is the wind's gusts, her heading to the wind and the page's frame rate. So last, if the tails are nearer the
   * lance's line than TAIL_KEEP, the lance slides straight off the nearest one (its strap's slack, in its push `tr`, which
   * goes back as the other pushes do) by what is missing, at most TAIL_STEP a frame; by halves if her clothes would come
   * nearer than they are (and than SAFE, as _midCap and _tiltBand), the bow or the quiver nearer their lines' gaps, its middle further off
   * her back than TAIL_MID (or than now), or the tails no further. Not while it is in her hand or on its way.
   */
  _offTails(busy, b) {
    const L = this.pieces.find((x) => x.bit === 1), li = this.pieces.indexOf(L);
    if (!L || busy[li] || (this.kit.hidden & 1) || !this.kit.socket?.parent || !b?.spine3 || !b?.upArmL || !b?.upArmR) return;
    const g0 = this._tailGapW(L);
    if (!(g0 < KIT_CLEAR.TAIL_KEEP)) return;
    let need = KIT_CLEAR.TAIL_KEEP - g0 + 0.002;
    if (need > KIT_CLEAR.TAIL_STEP) need = KIT_CLEAR.TAIL_STEP;
    if (_tN.lengthSq() < 0.5) return;
    fresh(b.spine3.bone, this.stamp); fresh(b.upArmL.bone, this.stamp); fresh(b.upArmR.bone, this.stamp);
    const mid0 = this._midToBack(L, b), midMax = Math.max(KIT_CLEAR.TAIL_MID, mid0);
    this.kit.socket.parent.getWorldQuaternion(_q).invert();
    _tA.copy(_tN).applyQuaternion(_q);
    _mT0.copy(L.tr);
    const P = this.pairs || [], gq = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
    let gc0 = this._nearest(L, KIT_CLEAR.RANGE, true); if (gc0 < 0) gc0 = KIT_CLEAR.RANGE;
    let k = 1;
    for (let t = 0; t < 4; t++, k *= 0.5) {
      L.tr.copy(_mT0).addScaledVector(_tA, need * k * this._ms);
      const lt = L.tr.length();
      if (lt > KIT_CLEAR.MAX_SHIFT) L.tr.multiplyScalar(KIT_CLEAR.MAX_SHIFT / lt);
      this._apply(L);
      let g = this._nearest(L, KIT_CLEAR.RANGE, true); if (g < 0) g = KIT_CLEAR.RANGE;
      let ok = g >= Math.min(KIT_CLEAR.SAFE, gc0) - 1e-4 && this._tailGapW(L) > g0 + 1e-4 && this._midToBack(L, b) <= midMax + 1e-4;
      for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < gq[i] - 1e-4) ok = false;
      if (ok) { this.tailF = k; return; }
    }
    L.tr.copy(_mT0); this._apply(L);
    this.tailF = 0;
  }

  /** (M4 w0g, R-M4-36) Let go of part of the pull-in `acc` still carries (see _midCap), by halves if that brings her clothes,
   * the bow or the quiver nearer than they are now (and than SAFE). */
  _midLetGo(L, acc) {
    _mT0.copy(L.tr);
    const P = this.pairs || [], g0 = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
    let g00 = this._nearest(L, KIT_CLEAR.RANGE, true); if (g00 < 0) g00 = KIT_CLEAR.RANGE;
    let k = KIT_CLEAR.MID_BACK_K;
    for (let t = 0; t < 3; t++, k *= 0.5) {
      L.tr.copy(_mT0).addScaledVector(acc, -k);
      this._apply(L);
      let g = this._nearest(L, KIT_CLEAR.RANGE, true); if (g < 0) g = KIT_CLEAR.RANGE;
      let ok = g >= Math.min(KIT_CLEAR.SAFE, g00);
      for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < g0[i] - 1e-4) ok = false;
      if (ok) { acc.multiplyScalar(1 - k); if (acc.lengthSq() < 1e-10) acc.set(0, 0, 0); return; }
    }
    L.tr.copy(_mT0); this._apply(L);
  }

  /**
   * (M4 w0d fix round) A push may move the lance's far end at most STEP_MAX m in one frame (it came in at once: at a walk
   * in rung 4's coat the lance turned 0.12 rad in one frame, its butt jumping 10 cm). The rest of the push comes on the
   * next frames. Unless the cloth would then be nearer than SAFE m: then the whole push goes on at once (the stow row's bar
   * is 4 mm). (Not the quiver: eased, its foot met the cloth at 1.7 mm in a roll, and its pushes are short)
   * Returns the gap the piece is left with.
   */
  _ease(X, g) {
    _eD.subVectors(X.st, _sF); _eT.subVectors(X.tr, _tF);
    const turn = _eD.length(), shift = _eT.length();
    if (turn < 1e-7 && shift < 1e-6) return g;
    if (!this._pivotW(X, _eP)) return g;
    this._lineW(X, _eA, _eB);
    const lever = Math.max(_eA.distanceTo(_eP), _eB.distanceTo(_eP)), move = turn * lever + shift;
    if (move <= KIT_CLEAR.STEP_MAX) return g;
    _eS.copy(X.st); _eQ.copy(X.tr);
    const k = KIT_CLEAR.STEP_MAX / move;
    X.st.copy(_sF).addScaledVector(_eD, k); X.tr.copy(_tF).addScaledVector(_eT, k);
    this._apply(X);
    let g2 = this._nearest(X, KIT_CLEAR.RANGE, true);
    if (g2 < 0) g2 = KIT_CLEAR.RANGE;
    if (g2 >= KIT_CLEAR.SAFE) return g2;
    X.st.copy(_eS); X.tr.copy(_eQ);
    this._apply(X);
    return g;
  }

  /**
   * (M4 w0e) The quiver (or the lance) caught between two parts of her (see WEDGE): short slides (WEDGE_STEP m) and short turns about the
   * band (WEDGE_TURN rad) along its hanger's parent's three axes, each way; the best is kept while it widens the gap, up to
   * WEDGE_TRIES rounds (a round that finds nothing halves the step). The slide and the turn stay inside MAX_SHIFT and MAX_TURN. Returns the gap it is left with. Only in
   * such frames (a roll's tuck): at most 12 x WEDGE_TRIES looks.
   */
  _unwedge(X, g, k = 1) {
    // (the slide is kept in metres along the hanger's parent's own axes, the turn as a rotation vector in that frame: _apply)
    _uT.copy(X.tr); _uS.copy(X.st);
    for (let round = 0; round < KIT_CLEAR.WEDGE_TRIES && g < X.target; round++) {
      if (KIT_CLEAR.FULL_BUDGET && X._bSt === this.stamp && X._nL >= KIT_CLEAR.LOOKS_MAX) break;   // (M4 w20: the frame's looks are spent)
      let best = g, bi = -1;
      for (let d = 0; d < 12; d++) {
        const turn = d >= 6, ax = (d % 6) >> 1, sg = d & 1 ? -1 : 1;
        X.tr.copy(_uT); X.st.copy(_uS);
        if (turn) { X.st.setComponent(ax, X.st.getComponent(ax) + sg * k * (X.bit === 1 ? KIT_CLEAR.WEDGE_TURN_LANCE : KIT_CLEAR.WEDGE_TURN)); if (X.st.length() > (X.bit === 1 ? KIT_CLEAR.LANCE_TURN : KIT_CLEAR.MAX_TURN)) continue; }
        else { X.tr.setComponent(ax, X.tr.getComponent(ax) + sg * k * KIT_CLEAR.WEDGE_STEP); if (X.tr.length() > KIT_CLEAR.MAX_SHIFT) continue; }
        this._apply(X);
        let g2 = this._nearest(X, KIT_CLEAR.RANGE, true);
        if (g2 < 0) g2 = KIT_CLEAR.RANGE;
        if (KitClear.debug) KitClear.debug('wedge', d, +g2.toFixed(4));
        if (g2 > best + 1e-4) { best = g2; bi = d; _uB.copy(X.tr); _uR.copy(X.st); }
      }
      // (nothing widens it: the next round tries half the step)
      if (bi < 0) { k *= 0.5; continue; }
      _uT.copy(_uB); _uS.copy(_uR); g = best;
    }
    X.tr.copy(_uT); X.st.copy(_uS);
    this._apply(X);
    return g;
  }

  /**
   * (M4 w0e) How near piece X's foot (its lowest LEG_LOW, `X.foot`) is to her calf and heel capsules now (m, her frame's
   * units; < 0 inside one). `b` the animator's bones.
   */
  _legGap(X, b) {
    const K = this._K(X.sockSlot), F = X.foot, ms = this._ms || 1;
    let m = Infinity;
    // (M4 w22, R-M4-82 item 3: in a roll the lance's whole shaft too, not only its foot: in rung 4's roll tuck her right shin
    //  came up across the shaft's middle, 35-47 mm into her calf's capsule (Node rung4/row.mjs shaftLeg), unread here. The
    //  shaft's term is its surface's gap to the capsule less SHAFT_LEG plus LEG, so the pass's bar LEG is met when the shaft
    //  is SHAFT_LEG clear)
    const shaft = X.bit === 1 && this._rolling && KIT_CLEAR.SHAFT_LEG >= 0;
    if (shaft) this._lineW(X, _lgS, _lgE);
    // (the shaft through her calf's capsule counts as caught deep, as a foot nearer than LEG_DEEP: _offLegs)
    this._lgDeep = false;
    for (let s = 0; s < 2; s++) {
      const ca = s ? b.calfR : b.calfL, fo = s ? b.footR : b.footL, ba = s ? b.ballR : b.ballL;
      fresh(ca.bone, this.stamp); fresh(fo.bone, this.stamp);
      _lgA.setFromMatrixPosition(ca.bone.matrixWorld); _lgB.setFromMatrixPosition(fo.bone.matrixWorld);
      const heel = !!ba; if (heel) { fresh(ba.bone, this.stamp); _lgC.setFromMatrixPosition(ba.bone.matrixWorld); }
      if (shaft) {
        let d = segSegPts(_lgS, _lgE, _lgA, _lgB, _lgP, _lgQ) / ms - KIT_CLEAR.LEG_CALF;
        if (heel) d = Math.min(d, segSegPts(_lgS, _lgE, _lgB, _lgC, _lgP, _lgQ) / ms - KIT_CLEAR.LEG_HEEL);
        if (d < KIT_CLEAR.SHAFT_R) this._lgDeep = true;
        d += KIT_CLEAR.LEG - KIT_CLEAR.SHAFT_R - KIT_CLEAR.SHAFT_LEG;
        if (d < m) m = d;
      }
      for (let j = 0; j < F.length; j += 3) {
        const x = F[j], y = F[j + 1], z = F[j + 2];
        _lgP.set(K[0] * x + K[4] * y + K[8] * z + K[12], K[1] * x + K[5] * y + K[9] * z + K[13], K[2] * x + K[6] * y + K[10] * z + K[14]);
        let d = segDist(_lgP, _lgA, _lgB) / ms - KIT_CLEAR.LEG_CALF;
        if (heel) d = Math.min(d, segDist(_lgP, _lgB, _lgC) / ms - KIT_CLEAR.LEG_HEEL);
        if (d < m) m = d;
      }
    }
    return m;
  }

  /**
   * (M4 w18, R-M4-64) ON HER FEET TOO, the quiver and the lance keep their feet LEG_WALK off her calves and heels (row
   * A-stow-clearance's sprint, crouch and crouch walk legs, bar 0.05 m: the quiver 0.045 m in a Starter crouch walk at
   * 90887dfa; Node margins.mjs over ten Starter pages, the quiver at a sprint 0.055-0.084 and the lance's butt in the crouch
   * walk 0.063-0.072, as her heel kicks up behind her hip and her left calf passes under the butt). After every other push
   * of the frame, the same short slides and turns as in a roll (_offLegs), kept only if her clothes come no nearer than
   * they are (or than the piece's TARGET), the kit's own pairs (the lance's line off the bow's and the quiver's) stay at
   * their gaps or as far as they are (the lance slides out of the quiver's way if it can, _lanceGiveWay), and the lance's
   * tails no nearer than TAIL_KEEP (or than they are). Not in a roll (the roll's own pass), not while a piece is in her hand or on its way.
   */
  _legsOnFeet(busy, b) {
    if (!(b?.calfL && b?.calfR && b?.footL && b?.footR)) return;
    const pl = this.kit.player;
    if (pl.mantling || pl.climbing || pl.riding) return;
    const P = this.pairs || [];
    for (let i = 0; i < this.pieces.length; i++) {
      const X = this.pieces[i];
      if (X.bit === 2 || busy[i] || (this.kit.hidden & X.bit) || !X.foot?.length) continue;
      if (this._legGap(X, b) >= KIT_CLEAR.LEG_WALK) continue;
      const gq = P.map((x) => Math.min(x[2], this._pairGap(x[0], x[1])));
      _uT.copy(X.tr); _uS.copy(X.st);
      _lgS0.copy(X.tr); _lgT0.copy(X.st);
      let gc = this._nearest(X, KIT_CLEAR.RANGE, true); if (gc < 0) gc = KIT_CLEAR.RANGE;
      const tl0 = X.bit === 1 ? Math.min(KIT_CLEAR.TAIL_KEEP, this._tailGapW(X)) : 0;
      if (this._offLegs(X, b, gc, KIT_CLEAR.LEG_WALK, KIT_CLEAR.LEG_WALK_STEP) == null) continue;
      let ok = X.bit !== 1 || this._tailGapW(X) >= tl0 - 1e-4;
      for (let j = 0; ok && j < P.length; j++) if (this._pairGap(P[j][0], P[j][1]) < gq[j] - 1e-4) ok = false;
      // (the quiver moved off her leg toward the lance: the lance, the outer piece, slides out of its way, as far as her
      //  clothes (SAFE), its tails (TAIL_KEEP or as near as they are) and its other pair allow)
      if (!ok && X.bit === 4) ok = this._lanceGiveWay(X, P, gq, busy);
      if (!ok) { X.tr.copy(_lgS0); X.st.copy(_lgT0); this._apply(X); }
    }
  }

  /** (M4 w18) After the quiver Q moved, the lance slides straight off Q's line until every pair is back at its gap `gq`. */
  _lanceGiveWay(Q, P, gq, busy) {
    const L = this.pieces.find((x) => x.bit === 1), li = this.pieces.indexOf(L);
    if (!L || busy[li] || (this.kit.hidden & 1) || !this.kit.socket?.parent) return false;
    const j = P.findIndex((x) => (x[0] === L && x[1] === Q) || (x[0] === Q && x[1] === L));
    if (j < 0) return false;
    const d = this._pairGap(L, Q), need = gq[j] - d;
    if (!(need > 0)) return true;
    if (need > KIT_CLEAR.TAIL_STEP) return false;
    // (the way: from the quiver's line's nearest point to the lance's, _pq -> _pp, left by _pairGap)
    _tA.subVectors(_pp, _pq); const l = _tA.length(); if (l < 1e-9) return false;
    _tA.multiplyScalar(1 / l);
    this.kit.socket.parent.getWorldQuaternion(_q).invert();
    _tA.applyQuaternion(_q);
    _mT0.copy(L.tr);
    let gc0 = this._nearest(L, KIT_CLEAR.RANGE, true); if (gc0 < 0) gc0 = KIT_CLEAR.RANGE;
    const tl0 = Math.min(KIT_CLEAR.TAIL_KEEP, this._tailGapW(L));
    L.tr.addScaledVector(_tA, (need + 0.001) * this._ms);
    if (L.tr.length() > KIT_CLEAR.MAX_SHIFT) { L.tr.copy(_mT0); return false; }
    this._apply(L);
    let g = this._nearest(L, KIT_CLEAR.RANGE, true); if (g < 0) g = KIT_CLEAR.RANGE;
    let ok = g >= Math.min(KIT_CLEAR.SAFE, gc0) - 1e-4 && this._tailGapW(L) >= tl0 - 1e-4;
    for (let i = 0; ok && i < P.length; i++) if (this._pairGap(P[i][0], P[i][1]) < gq[i] - 1e-4) ok = false;
    if (!ok) { L.tr.copy(_mT0); this._apply(L); }
    return ok;
  }

  /**
   * (M4 w0e) While she rolls: piece X moved off her calves and heels until its foot is LEG m off them (see LEG), by short
   * slides and turns along its hanger's three axes (as `_unwedge`), each kept only if it widens the gap to her legs and
   * leaves her clothes no nearer than min(gC, X.target) (`gC` its gap to her clothes now). Returns its gap to her
   * clothes after, or null if it did not move. Only in a roll's frames with a leg that near: at most 12 x LEG_TRIES looks.
   */
  _offLegs(X, b, gC, bar = KIT_CLEAR.LEG, step = KIT_CLEAR.LEG_STEP) {
    let gl = this._legGap(X, b);
    if (gl >= bar) return null;
    const deep = gl < KIT_CLEAR.LEG_DEEP || !!this._lgDeep;
    const floor = deep ? Math.min(gC, KIT_CLEAR.LEG_DEEP_FLOOR) : Math.min(gC, X.target);
    _uT.copy(X.tr); _uS.copy(X.st);
    let k = deep ? KIT_CLEAR.LEG_DEEP_STEP : step, moved = false, gc = gC;
    // (M4 w19 fix round: caught DEEP, the strap's slack may stretch to LEG_DEEP_CAP of its cap (the turn: LEG_DEEP_CAP_TURN). From a crouch
    //  walk the quiver came into the roll at both caps (MAX_SHIFT, MAX_TURN) 6 mm off her right calf, and its tries
    //  found 21 mm (A-stow-clearance's dodge, bar 0.05; Node margins.mjs Starter page 6 since c08418f6's back panel))
    const mT = (X.bit === 1 ? KIT_CLEAR.LANCE_TURN : KIT_CLEAR.MAX_TURN) * (deep ? KIT_CLEAR.LEG_DEEP_CAP_TURN : 1), mS = KIT_CLEAR.MAX_SHIFT * (deep ? KIT_CLEAR.LEG_DEEP_CAP : 1);
    for (let round = 0, nR = deep ? KIT_CLEAR.LEG_DEEP_TRIES : KIT_CLEAR.LEG_TRIES; round < nR && gl < bar; round++) {
      if (KIT_CLEAR.FULL_BUDGET && X._bSt === this.stamp && X._nL >= KIT_CLEAR.LOOKS_MAX) break;   // (M4 w20: the frame's looks are spent)
      let best = gl, bi = -1, bc = gc;
      for (let d = 0; d < 12; d++) {
        const turn = d >= 6, ax = (d % 6) >> 1, sg = d & 1 ? -1 : 1;
        X.tr.copy(_uT); X.st.copy(_uS);
        if (turn) { X.st.setComponent(ax, X.st.getComponent(ax) + sg * k * (X.bit === 1 ? KIT_CLEAR.WEDGE_TURN_LANCE : KIT_CLEAR.WEDGE_TURN)); if (X.st.length() > mT) continue; }
        else { X.tr.setComponent(ax, X.tr.getComponent(ax) + sg * k * KIT_CLEAR.WEDGE_STEP); if (X.tr.length() > mS) continue; }
        this._apply(X);
        const g2 = this._legGap(X, b);
        if (!(g2 > best + 1e-4)) continue;
        let c2 = this._nearest(X, KIT_CLEAR.RANGE, true);
        if (c2 < 0) c2 = KIT_CLEAR.RANGE;
        if (c2 < floor) continue;
        best = g2; bi = d; bc = c2; _uB.copy(X.tr); _uR.copy(X.st);
      }
      if (bi < 0) { k *= 0.5; if (k < 0.05) break; continue; }
      _uT.copy(_uB); _uS.copy(_uR); gl = best; gc = bc; moved = true;
    }
    X.tr.copy(_uT); X.st.copy(_uS);
    this._apply(X);
    if (KitClear.debug) KitClear.debug('legs', X.name, +gl.toFixed(4), +gc.toFixed(4));
    return moved ? gc : null;
  }

  /**
   * (M4 w8, R-M4-28) How far piece X's lowest point is under the ground (m; minus: over it), read at about FLOOR_PTS of its
   * points. The ground is the terrain's height under each point, or flat at her feet without a terrain (as the roll's
   * ground pass reads it).
   */
  _sink(X, an) {
    const K = this._K(X.sockSlot), V = X.kV, n = X.nk, p = this.kit.player, T = an?.ctx?.terrain;
    const st = Math.max(1, Math.floor(n / KIT_CLEAR.FLOOR_PTS)) * 3, gy0 = p.position.y;
    let worst = -Infinity;
    for (let j = 0; j < n * 3; j += st) {
      const x = V[j], y = V[j + 1], z = V[j + 2];
      const wx = K[0] * x + K[4] * y + K[8] * z + K[12], wy = K[1] * x + K[5] * y + K[9] * z + K[13], wz = K[2] * x + K[6] * y + K[10] * z + K[14];
      const d = (T?.getHeight ? T.getHeight(wx, wz) : gy0) - wy;
      if (d > worst) worst = d;
    }
    return worst;
  }

  /**
   * (M4 w8, R-M4-28) In a roll: if this frame's pushes took piece X deeper under the ground than FLOOR (and deeper than
   * `d0`, where it was before them), the push is taken back toward the one it had (_fS, _fT) just as far as keeps it
   * there (halving, 6 times). Returns its gap to her clothes after, or null if nothing changed.
   */
  _floor(X, an, d0) {
    const lim = Math.max(KIT_CLEAR.FLOOR, d0 + 1e-4);
    if (this._sink(X, an) <= lim) return null;
    _fS2.copy(X.st); _fT2.copy(X.tr);
    let lo = 0, hi = 1;
    for (let it = 0; it < 6; it++) {
      const t = (lo + hi) / 2;
      X.st.copy(_fS).lerp(_fS2, t); X.tr.copy(_fT).lerp(_fT2, t); this._apply(X);
      if (this._sink(X, an) <= lim) lo = t; else hi = t;
    }
    X.st.copy(_fS).lerp(_fS2, lo); X.tr.copy(_fT).lerp(_fT2, lo); this._apply(X);
    const g = this._nearest(X, KIT_CLEAR.RANGE, true);
    if (KitClear.debug) KitClear.debug('floor', X.name, +lo.toFixed(3));
    return g < 0 ? KIT_CLEAR.RANGE : g;
  }

  /** (M4 w0d) While the new set is built: every piece holds the push it has (posed again on her this frame). */
  _hold() {
    for (const X of this.pieces) this._apply(X);
  }

  _report(X, g) {
    const I = this.info;
    if (X.bit === 2) { I.bow = X.st.length(); I.bowGap = g; } else if (X.bit === 1) { I.lance = X.st.length(); I.lanceGap = g; } else { I.quiver = X.st.length(); I.quiverGap = g; }
  }

  /**
   * The push at contact i: the cloth's own normal there (its main joint's turn), turned to point away from her spine's
   * line (the kit is on the outside of her clothes), into `_n`; its kit point into `_r`. Returns how far the push must
   * move the kit point along it (m): to TARGET off the cloth point, or off the cloth's plane if that asks more (a kit
   * point through the cloth comes out on the outer side), at most TARGET + 3 cm.
   */
  _dirOf(X, i) {
    const o = i * 8, m = _C[o + 7], E = this._K(X.mM[m]);
    _r.set(_C[o + 1], _C[o + 2], _C[o + 3]);
    _o.set(_C[o + 4], _C[o + 5], _C[o + 6]);
    const nx = X.mN[m * 3], ny = X.mN[m * 3 + 1], nz = X.mN[m * 3 + 2];
    _n.set(E[0] * nx + E[4] * ny + E[8] * nz, E[1] * nx + E[5] * ny + E[9] * nz, E[2] * nx + E[6] * ny + E[10] * nz);
    _w.subVectors(_sp1, _sp0);
    let t = _v.subVectors(_o, _sp0).dot(_w) / Math.max(1e-6, _w.lengthSq());
    if (t < 0) t = 0; else if (t > 1) t = 1;
    _v.copy(_sp0).addScaledVector(_w, t);
    _w.subVectors(_o, _v).normalize();
    if (_n.lengthSq() < 1e-12) _n.copy(_w); else { _n.normalize(); if (_n.dot(_w) < 0) _n.negate(); }
    let s = X.target - _C[o];
    _v.subVectors(_r, _o);
    const dp = _v.dot(_n), g = _C[o];
    // a cloth point already past TARGET: only kept from coming nearer, straight along the gap (s <= 0)
    if (s <= 0) { _n.copy(_v).multiplyScalar(1 / g); return s; }
    // the quiver or the bow under a panel that swung over it (on the cloth's inner side, still clear of it): it goes in
    // under the panel, straight away from the cloth point, not out through it. (Not the lance: it is the outer piece)
    if (X.under && dp < 0 && g > KIT_CLEAR.NEAR) { _n.copy(_v).multiplyScalar(1 / g); return s; }
    if (X.target - dp > s) s = Math.min(X.target - dp, X.target + 0.03);
    return s;
  }

  /**
   * Move piece X off every contact it has this pass at once. Each contact asks the kit point to move `s` along its
   * push; the move is a turn about the pivot plus a straight shift (the bow and the lance) or a slide (the quiver), and
   * the smallest move that gives every contact its `s` is found by turns (each contact in turn takes what it still
   * lacks, a few rounds). A shift costs as much as a turn with a lever of SHIFT, so far from the pivot it turns.
   */
  _push(X, step = 1) {
    if (!_nc) return;
    if (KitClear.contacts) for (let i = 0; i < _nc; i++) { const o = i * 8, S = this.slots[X.mM[_C[o + 7]]]; KitClear.contacts(X.name, +_C[o].toFixed(4), S?.bone?.name, S?.mesh?.name, [_C[o + 4], _C[o + 5], _C[o + 6]].map((v) => +v.toFixed(3))); }
    const par = X.bit === 1 ? this.kit.socket?.parent : X.sock.parent;
    if (!par || (X.bit === 1 && !this.kit.carry)) return;
    for (let i = 0; i < _nc; i++) {
      const s = this._dirOf(X, i);
      const a = _A6, k = i * 6;
      if (!this._pivotW(X, _v)) return;
      _v.subVectors(_r, _v).cross(_n);          // r x n: the turn's row
      a[k] = _v.x; a[k + 1] = _v.y; a[k + 2] = _v.z;
      a[k + 3] = _n.x * X.shiftW; a[k + 4] = _n.y * X.shiftW; a[k + 5] = _n.z * X.shiftW;
      _S6[i] = s;
    }
    // (M4 w0d) the lance, the outer piece on her back: its push may not bring its line nearer the bow's or the quiver's
    // than their gap. (Not the bow or the quiver: they lie under the lance, so their push out goes toward it; the lance
    // then steps out of their way, _keepApart)
    let nr = _nc;
    if (this.pairs && X.bit === 1) {
      for (const [A, B, gap] of this.pairs) {
        if (nr >= NC + NK || (A !== X && B !== X)) continue;
        const Y = A === X ? B : A;
        this._lineW(X, _la, _lb); this._lineW(Y, _ma, _mb);
        const d = segSegPts(_la, _lb, _ma, _mb, _pp, _pq), gw = gap * this._ms;
        if (d > gw + KIT_CLEAR.WATCH || d < 1e-6) continue;
        _n.subVectors(_pp, _pq).multiplyScalar(1 / d);
        if (!this._pivotW(X, _v)) break;
        _v.subVectors(_pp, _v).cross(_n);
        const a = _A6, k = nr * 6;
        a[k] = _v.x; a[k + 1] = _v.y; a[k + 2] = _v.z;
        a[k + 3] = _n.x * X.shiftW; a[k + 4] = _n.y * X.shiftW; a[k + 5] = _n.z * X.shiftW;
        _S6[nr++] = gw - d;
      }
    }
    // (M4 w16, R-M4-58) ...nor its shaft nearer her hair's and wrap's tails than SEAT_TAIL. On her back the shaft lies
    // under the wrap's tail's swing, and her clothes' push turned it into the tail at a run and a sprint (row A100's
    // tails clause, Node: 0.046-0.053 m, bar 0.06)
    if (X.bit === 1 && nr < NC + NK) {
      const c = this.kit.carry, T = c?._tailPts, nT = c?._nTail | 0;
      if (T && nT > 0) {
        this._lineW(X, _la, _lb);
        const M = this.kit.player.model.matrixWorld;
        let bd = Infinity;
        for (let i = 0; i < nT; i++) {
          const k = i * 6;
          _ma.set(T[k], T[k + 1], T[k + 2]).applyMatrix4(M); _mb.set(T[k + 3], T[k + 4], T[k + 5]).applyMatrix4(M);
          const d = segSegPts(_la, _lb, _ma, _mb, _o, _r);
          if (d < bd) { bd = d; _d1.copy(_o); _v.copy(_r); }
        }
        const gw = (KIT_CLEAR.SEAT_TAIL + KIT_CLEAR.SHAFT_R) * this._ms;
        if (bd < gw + KIT_CLEAR.WATCH && bd > 1e-6) {
          _n.subVectors(_d1, _v).multiplyScalar(1 / bd);
          if (this._pivotW(X, _v)) {
            _v.subVectors(_d1, _v).cross(_n);
            const a = _A6, k = nr * 6;
            a[k] = _v.x; a[k + 1] = _v.y; a[k + 2] = _v.z;
            a[k + 3] = _n.x * X.shiftW; a[k + 4] = _n.y * X.shiftW; a[k + 5] = _n.z * X.shiftW;
            _S6[nr++] = gw - bd;
          }
        }
      }
    }
    const x = _X6;
    x[0] = x[1] = x[2] = x[3] = x[4] = x[5] = 0;
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < nr; i++) {
        const k = i * 6, a = _A6;
        const ax = a[k] * x[0] + a[k + 1] * x[1] + a[k + 2] * x[2] + a[k + 3] * x[3] + a[k + 4] * x[4] + a[k + 5] * x[5];
        const lack = _S6[i] - ax;
        if (lack <= 0) continue;
        const n2 = a[k] * a[k] + a[k + 1] * a[k + 1] + a[k + 2] * a[k + 2] + a[k + 3] * a[k + 3] + a[k + 4] * a[k + 4] + a[k + 5] * a[k + 5];
        if (n2 < 1e-12) continue;
        const f = lack / n2;
        for (let c = 0; c < 6; c++) x[c] += f * a[k + c];
      }
    }
    // into the frame the push is kept in (the turn of the piece's parent: spine_02, or the pelvis for the quiver)
    par.getWorldQuaternion(_q).invert();
    _v.set(x[0] * step, x[1] * step, x[2] * step).applyQuaternion(_q);
    X.st.add(_v);
    const l = X.st.length();
    const mT = X.bit === 1 ? KIT_CLEAR.LANCE_TURN : KIT_CLEAR.MAX_TURN, mS = KIT_CLEAR.MAX_SHIFT;
    if (l > mT) X.st.multiplyScalar(mT / l);
    _w.set(x[3], x[4], x[5]).multiplyScalar(X.shiftW * step).applyQuaternion(_q);
    X.tr.add(_w);
    const lt = X.tr.length();
    if (lt > mS) X.tr.multiplyScalar(mS / lt);
    this._apply(X);
  }

  /** Let piece X's push go back, as far as the gap `g` allows. */
  /**
   * (M4 w20 fix round, R-M4-76) Over a long coat: does the lance lie under the stowed bow (nearer her spine's line where
   * their lines pass closest)? With a hysteresis of UNDER_HYS m either way, so a pair side by side does not flicker.
   */
  _lanceUnderBow(busy) {
    const bl = this.bowLance;
    if (!bl) return (this._under = false);
    const [L, X] = bl, li = this.pieces.indexOf(L), bi = this.pieces.indexOf(X);
    // (a hand on either, or either out of the kit: the side is kept as it was, to be read again when both hang there)
    if (li < 0 || bi < 0 || busy[li] || busy[bi] || (this.kit.hidden & 3) || !this.kit.carry) return !!this._under;
    this._lineW(L, _la, _lb); this._lineW(X, _ma, _mb);
    segSegPts(_la, _lb, _ma, _mb, _pp, _pq);
    _w.subVectors(_sp1, _sp0);
    let t = _v.subVectors(_pp, _sp0).dot(_w) / Math.max(1e-6, _w.lengthSq());
    if (t < 0) t = 0; else if (t > 1) t = 1;
    _n.subVectors(_pp, _v.copy(_sp0).addScaledVector(_w, t));
    const l = _n.length();
    if (l < 1e-6) return !!this._under;
    const h = _v.subVectors(_pq, _pp).dot(_n) / l / (this._ms || 1);   // (the bow's line out past the lance's, m)
    const H = KIT_CLEAR.UNDER_HYS;
    if (h > H) this._under = true; else if (h < -H) this._under = false;
    return !!this._under;
  }

  /**
   * (M4 w20 fix round, R-M4-76) Over a long coat the stowed bow lets its push go only as far as the lance allows. There the
   * lance hangs outside the bow and keeps the pair's gap by sliding off it (_keepApart), on its strap's slack (MAX_SHIFT).
   * The bow, letting go of its move out of her coat (_relax), followed the lance across her back: each frame the bow came
   * in a millimetre, the lance slid off it a millimetre more, until the strap's slack was used up (8 cm) and the bow came on
   * into the shaft (A100 on the Veil, crouched: 0.026-0.029 m on the page, bar 0.035; Node a100.mjs --page --force). Now a
   * relax that takes the bow's line nearer the lance's than LANCE_BOW (and nearer than it was) is cut back, by halves, to
   * the share that keeps the gap; with no share, the bow holds where it is.
   */
  _relaxBow(X, dt, g, busy) {
    const L = this.bowLance[0], li = this.pieces.indexOf(L);
    if (li < 0 || busy[li] || (this.kit.hidden & 1) || !this.kit.carry) { this._relax(X, dt, g); return; }
    const bar = KIT_CLEAR.LANCE_BOW, g0 = this._pairGap(L, X);
    _st0.copy(X.st); _tr0.copy(X.tr);
    this._relax(X, dt, g);
    const g1 = this._pairGap(L, X);
    if (g1 >= bar || g1 >= g0) return;
    _sF.copy(X.st); _tF.copy(X.tr);
    let lo = 0, hi = 1;
    for (let k = 0; k < 4; k++) {
      const m = (lo + hi) / 2;
      X.st.copy(_st0).lerp(_sF, m); X.tr.copy(_tr0).lerp(_tF, m); this._apply(X);
      const gm = this._pairGap(L, X);
      if (gm >= bar || gm >= g0) lo = m; else hi = m;
    }
    X.st.copy(_st0).lerp(_sF, lo); X.tr.copy(_tr0).lerp(_tF, lo); this._apply(X);
  }

  _relax(X, dt, g) {
    const l = X.st.length(), lt = X.tr.length();
    if (l < 1e-7 && lt < 1e-6) { if (l > 0 || lt > 0) { X.st.set(0, 0, 0); X.tr.set(0, 0, 0); this._apply(X); } return; }
    let f = KIT_CLEAR.RELAX * dt;
    if (f > 1) f = 1;
    // (never back into the cloth: the room over TARGET + HYS, at the piece's longest lever, bounds the step)
    const room = g - X.target - X.hys;
    if (room <= 0) return;
    const reach = l * 1.2 + lt;
    if (f * reach > room) f = room / reach;
    X.st.multiplyScalar(1 - f);
    X.tr.multiplyScalar(1 - f);
    this._apply(X);
  }

  /** Piece X's pivot, world, into `out` (the bow's upper strap; the lance's strap point; the quiver's belt band). */
  _pivotW(X, out) {
    if (X.bit === 2) { fresh(X.sock.parent, this.stamp); return out.copy(X.pivotL).applyMatrix4(X.sock.parent.matrixWorld); }
    if (X.bit === 4) { const h = this.kit._quiverHang; if (!h) return null; fresh(X.sock.parent, this.stamp); return out.copy(h).applyQuaternion(X.sock.quaternion).add(X.sock.position).applyMatrix4(X.sock.parent.matrixWorld); }   // (the band where it sits now: seat and shoves included)
    const c = this.kit.carry;
    if (!c) return null;
    const s = c.strapS > 0 ? c.strapS : 0.6;
    return out.copy(c.tip).sub(c.butt).multiplyScalar(s).add(c.butt).applyMatrix4(this.kit.player.model.matrixWorld);
  }

  /** Pose piece X with its push as it stands (the bow's joint; the lance's carry; the quiver's hanger). */
  _apply(X) {
    const kit = this.kit, st = X.st;
    if (X.bit === 2) {
      const sock = X.sock, P = X.pivotL;
      quatOfVec(sock.quaternion, st.x, st.y, st.z);
      if (P) sock.position.copy(P).sub(_w.copy(P).applyQuaternion(sock.quaternion)); else sock.position.set(0, 0, 0);
      // (the shift: metres in spine_02's turn, into its units)
      if (X.tr.lengthSq() > 0) { const ps = sock.parent.getWorldScale(_w).x || 1; sock.position.addScaledVector(X.tr, 1 / ps); }
      sock.updateMatrix();
    } else if (X.bit === 1) {
      const c = kit.carry;
      if (!c || (kit.hidden & 1)) return;
      // the turn is kept in spine_02's frame; the carry's butt and tip are in her frame (the model's). The carry places
      // them afresh each time the kit solves it (kit._carryFresh): then the whole turn goes on; else only what changed
      const prev = X.applied || (X.applied = new THREE.Vector3()), prevT = X.appliedT || (X.appliedT = new THREE.Vector3());
      _v.copy(st); _n.copy(X.tr);
      if (!kit._carryFresh) { _v.sub(prev); _n.sub(prevT); }
      kit._carryFresh = false;
      prev.copy(st); prevT.copy(X.tr);
      if (_v.lengthSq() < 1e-14 && _n.lengthSq() < 1e-12) return;
      const model = kit.player.model, par = kit.socket.parent;
      par.getWorldQuaternion(_q);
      model.getWorldQuaternion(_q2).invert();
      _q.premultiply(_q2);                         // spine_02 in her frame
      _v.applyQuaternion(_q);
      const ms = model.getWorldScale(_w).x || 1;
      _n.applyQuaternion(_q).multiplyScalar(1 / ms);   // the shift, in her frame's units
      quatOfVec(_q2, _v.x, _v.y, _v.z);
      const s = c.strapS > 0 ? c.strapS : 0.6;
      _o.copy(c.tip).sub(c.butt).multiplyScalar(s).add(c.butt);   // the strap point, her frame
      c.butt.sub(_o).applyQuaternion(_q2).add(_o).add(_n);
      c.tip.sub(_o).applyQuaternion(_q2).add(_o).add(_n);
      c._pose();
    } else {
      // the quiver: its hanger's turn about the band and its slide (stowkit.js _solveQuiver adds both); posed again now
      if (!kit._qCloth || !kit._qTurn) return;
      const ps = X.sock.parent.getWorldScale(_w).x || 1;
      kit._qTurn.copy(st);
      kit._qCloth.copy(X.tr).multiplyScalar(1 / ps);
      kit._solveQuiver(0);
    }
    // (its world matrix and its slot's K are stale now: made again at the next read)
    X.sock._r5k = 0;
    const S = this.slots[X.sockSlot];
    if (S) S.at = 0;
  }
}
