/**
 * CALIMA · the long coat's swing (armour rung 4, the Veil; M4 wave 0, debt D2).
 *
 * The coat's skirt (tools/build/recipes/armor/pan-4.mjs) is four panels below the seat: two side panels that move with
 * her thighs as her trousers do, and two BACK panels, each hung from one joint at the hip joint on its side
 * (`r5Outfit.coat.joints`), and that joint's STEP joints at the same pivot, which turn a share of its hang (the seat band
 * blends through them, so the coat bends there over a hand's width and does not stretch). Every frame this turns each back panel by two angles: `p` back (about her left-right axis)
 * and `q` out to her side (about her front-back axis). Each angle is
 *   - PUSHED by her thigh: when the thigh swings back (or out) further than at bind, the panel turns back (out) by as
 *     much, times PUSH. That is a hard floor: the panel never lies further in than the thigh has pushed it, so a stride
 *     or a kick cannot put a leg through it;
 *   - and above that floor a damped pendulum, as cloth: it hangs plumb when she leans (gravity, read in the pelvis's
 *     frame), the pelvis's own acceleration throws it (she starts running: the back swings out behind her), the air of
 *     her own run lifts it (DRAG per m/s), and when the thigh swings forward again the panel falls back after it at its
 *     own pace, not with the leg.
 * It never swings in toward her past its plain hang (0) or out past A_MAX. A panel turns as one plate, so it never
 * stretches; the vents (one at each side, one at the back centre) let the four panels part.
 *
 * THE KIT (M4 w0d, ruling R-M4-3). The stowed kit hangs just behind the back panels: the lance's butt at her left hip, the
 * bow's lower limb and the quiver's foot at her right. Each is a short chain of capsules (built once from the kit's own
 * vertices, KIT_SLICE m long, as thick as the piece is there), carried by the piece's joint. After the swing, a back
 * panel that comes nearer a capsule than KIT_GAP is turned back out of it by the smallest change of its two angles
 * (a few Newton steps on the nearest point; never under the thigh's floor). The panel then rests on the kit, as cloth
 * does, and its speed into the kit is dropped. A piece that is out of the kit (in her hand) has no capsules.
 *
 * `coverUnder` hides the Starter's pieces the coat closes over (its back sash panel and the sash's tails): their
 * triangles go to the end of the shared index and the draw range stops before them, as the body's hide mask does
 * (parts.js HideMask); `restore()` puts the authored order back when the coat comes off.
 *
 * Per frame nothing allocates (module scratch only).
 */
import * as THREE from 'three';

/** PUSH: the panel's turn per radian of the thigh's swing past bind. DRAG: the back's lift per m/s of her run (rad), at
 *  most DRAG_MAX. OMEGA2 / DAMP: the pendulum (a long wool coat swings slower than the sash's tails, outfit.js SW). GAIN:
 *  the share of the pelvis's acceleration that throws it (per g), low-passed over LP s. GRAV: the share of plumb it
 *  hangs at when she leans, at most G_MAX (rad; lying back in a slide it would hang through the ground under her).
 *  A_MAX: back, Q_MAX: out, the most it ever stands out (rad). */
/** KIT_GAP: the room a back panel keeps from the stowed kit's capsules (m; the stow row's bar is 0.004 to the kit's own
 *  vertices, which lie inside the capsules). KIT_SLICE: a capsule's length along its piece (m). KIT_ITER: Newton steps.
 *  Q_COST: how much dearer a turn out is than a turn back. Q_OVER: how much further out than Q_MAX the kit may turn a
 *  panel (rad): with her right thigh swung back as she draws the lance, the thigh holds the panel back and Q_MAX held it
 *  in, onto the stowed bow's lower tip (2.9 mm). FLOOR: the share of the thigh's floors the kit hold keeps. The floors are
 *  set past the thigh's own swing (PUSH 1.1, PUSH_FOOT 1.25 times it), so the kit may take back some of that margin: as she
 *  draws the lance her right thigh swings back and its floor held the panel on the bow's tip (the stow row's C1 reads
 *  whether a leg then goes into the coat). FAR: how far from a capsule a vertex is looked at (m). SKIP, DRIFT: once a panel
 *  is clear of the kit by more than FAR, the next frames only add up how far the kit and the panel could have closed in
 *  (the capsules' own moves, the panel's turn times its reach, DRIFT m a frame for the blended seat), and read it again
 *  when that could have used up the room, or after SKIP frames. TURN: the most the hold turns a panel in one frame, each
 *  angle (rad): in a climb, with the quiver's foot 4 cm into its capsule, one step threw the panel out 0.67 rad and
 *  stretched the cloth at the seat 1.49 times (the bar is 1.46). Deeper than that is the kit's to clear (kitClear.js). */
export const COAT_KIT = { KIT_GAP: 0.007, KIT_SLICE: 0.1, KIT_ITER: 4, Q_COST: 2.5, Q_OVER: 0.3, FLOOR: 0.85, FAR: 0.04, SKIP: 6, DRIFT: 0.01, TURN: 0.1 };
/** (M4 w20, rung 4 C1) LEGS: her legs are four more capsules the back panels are held off, after the kit (the same
 *  hold, _kitHold): each thigh from its hip joint to its knee, each shin from the knee to the ankle, as thick as the
 *  rung 4 row reads them (row.mjs `legInner`: the skin's 20th percentile less 5 mm, THIGH and SHIN m), less a little
 *  at each end (T0, T1 of the way along: the panel hangs from the hip joint itself). The thigh's floors keep a panel out
 *  of the thigh it hangs over as it swings, but not out of the thigh as it bends at the seat (the step joints take a
 *  third and two thirds of the hang): in a jump's tuck her right thigh went 15 mm into the right back panel's seat band
 *  (Node, every step), and a crossed leg was read by no floor at all. */
/*  (M4 w23 fix round: THIGH 0.062 -> 0.068. With the back panels' hems on, the hold reads fewer of a panel's own points
 *  (the hem holds its own), and on the jit1 clock the jump's landing left the right panel's seat band (coat_r_s1 0.81)
 *  4.8 mm in her right thigh at step 19 (rung 4 C1, bar 3 mm); at 0.065 still 4.8 mm, at 0.068 none.) */
export const COAT_LEGS = { on: true, THIGH: 0.068, SHIN: 0.023, T0: 0.06, T1: 0.96, LEG_SOFT: 0.03, LEG_TURN: 2 };
/** (M4 w20, rung 4 C2) RIDE: standing, the back panels ride their thighs. In the idle's weight shift the thighs turn a
 *  few degrees on her hips and the panels hung on from her hips: the hem moved 0.07 m/s on average against the thighs it
 *  hangs over (rung4/row.mjs C2, bar 0.05). Now, while she stands (her hips slower than V0 m/s; none of it from V1 m/s or
 *  in a roll), each back panel is turned with its thigh by as much as that thigh has turned on her hips since she came
 *  to stand (the thigh's turn is followed while she moves and held as she stops), and its floors are the ones of that
 *  moment; all of it under A0 rad of turn, none past A1 (a crouch or a sit from standing swings the panel as before).
 *  LP: the low-pass on her hips' speed (s). */
export const COAT_RIDE = { V0: 0.25, V1: 0.7, A0: 0.15, A1: 0.35, LP: 0.15 };
/** (M4 w23, rung 4 C1, the blind judge's FIX LIST 2: the side panels give way to her legs.) The coat's two side panels
 *  were skinned to her thighs and moved with them as her trousers do, so nothing kept them out of her OTHER leg or her own
 *  shin: in the roll her right shin went 12-20 mm into the left side panel's hem (k 0.26-0.29, the right foot pushing
 *  under her) and 15-18 mm into the right side panel (k 0.37-0.41, its knee folded), and on film the panels stood out
 *  as stiff boards across her shin (rung4/row.mjs C1, rung4/c1-roll.mjs). Now each side panel hangs on its own joint
 *  (`coat_side_l` / `coat_side_r`, made here: a child of the thigh at the hip joint), which takes the thigh's share of
 *  the panel's skin by how far down the thigh a point is (none above SEAT[0] of the way from hip to knee, all below
 *  SEAT[1]: the seat band stays on the thigh). It rides the thigh, and each frame it turns about the hip joint, by the
 *  least turn, out of the other leg's thigh and shin and its own shin (capsules GAP m wider than COAT_LEGS reads them),
 *  never into its own thigh, nor while she rolls into the ground, as cloth pushed by a leg does: every point inside asks
 *  for its depth, the asks are met together (ITER rounds a frame), at most MAX rad off the thigh. Free of them, it falls
 *  back onto the thigh at RELAX per second, not in one snap (at 5 the right panel, pushed out 0.9 rad at k 0.39, still
 *  stood out across her front at k 0.44 on film, F49-rollfoursidef). A point the joint carries less than MAIN of is not read.
 *  The panel is read at all only when one of the other leg's capsules or its own shin is within its reach. */
export const COAT_SIDE = { on: true, GAP: 0.007, ITER: 6, RELAX: 12, MAX: 0.9, MAIN: 0.15, SHIN: 0.023, THIGH: 0.062, SEAT: [-0.05, 0.2] };
/** (M4 w23, the side panels swing as heavy cloth, not as boards.) Each side panel's lower part, from T of the way down
 *  her thigh (blended over BAND of the thigh's length), hangs on its own joint (`coat_side_<s>_hem`, made at equip, at the
 *  panel's middle there) and swings on it as a heavy pendulum: carried with the panel above it less LAG of its own turn
 *  each frame (it lags the panel's swing; standing still it rides the panel all the way), SPRING (per s^2) back toward
 *  that panel's line, DAMP (per s) on its swing against that line, GRAV (per s^2) toward plumb (a panel lifted off the
 *  vertical folds down at its middle: on her side in a roll, sitting, crouching), INERT of the throw of its hinge's own
 *  acceleration (low-passed over LP s; she starts, stops, kicks: the hem lags and swings after). At most MAX rad off the
 *  panel above out from her leg, FOLD_IN in toward it (a rigid hem folded in goes into her own thigh) and IN_MAX ahead or
 *  back (in the panel's own plane, where a turn shears its front and back edges across the blend: rung 4 C3). Standing
 *  still (her hips slower than COAT_RIDE.V0) it settles onto the panel's line at STILL per second. It is kept out of her
 *  legs (both thighs and shins, the capsules COAT_SIDE reads) and, on her feet or in a roll, out of the ground under her:
 *  every point inside asks for its depth (ITER rounds a frame) and the swing into what it met is dropped. What its own
 *  turn cannot clear (a shin across the blend, near the hinge: the roll's push) lays the hem straight again and the whole
 *  panel turns out of it about her hip as one, as before the hem had a joint. */
/** (M4 w23, R-M4-83 round 2: the hem DRAPES.) IN_MAX 0.2 -> 0.8, GRAV 18 -> 26, SPRING 28 -> 22: with her thigh lifted
 *  ahead (the roll's rise, a crouch) the hem fell only 0.2 rad off the panel's line, so the panel lay along her thigh as
 *  one flat board to the knee; now it bends down there toward plumb. A turn across the panel's own plane bends about the
 *  edge it swings away from (EDGE, _hemWrite: that edge keeps its length, the other gathers), not about the middle, where
 *  one edge stretched (rung 4 C3). */
/*  (M4 w23 fix round: STILL 6 -> 12. With the drape above, standing, the side hems took longer to settle onto their
 *  panels and rung 4 C2's median went 0.0151 -> 0.0257 m/s (bar 0.05); at 12 it reads 0.0184 / 0.0133 / 0.0138.) */
export const COAT_HEM = { on: true, T: 0.6, BAND: 0.6, SPRING: 22, DAMP: 5, GRAV: 26, INERT: 0.6, LP: 0.08, LAG: 0.5, MAX: 0.45, FOLD_IN: 0.05, IN_MAX: 0.8, STILL: 12, ITER: 4, A_MAX: 60, EDGE: 1, HALVE: 4 };
/** (M4 w23, rung 4 skirtHands: the coat holds her free hands out of it.) Standing with her hands at her sides (the idle,
 *  the alidade's free left hand) her hand and forearm hung 1-2.6 cm inside the coat's side panels at the hip (rung4/row.mjs
 *  skirtHands, fixed run 157 steps against the Starter's own side pieces' 149: idle 53 / 36, alidade 24 / 0): the arm
 *  is posed for her trousers alone. A turn of the panel cannot move cloth that close
 *  to the hip joint, so the cloth pushes the ARM: a hand that holds nothing (no weapon in either hand or on its way, no
 *  aim, not the alidade's hand), hanging no higher than LO m over her hip joints, whose hand (HAND m round the line from
 *  the wrist to the middle knuckle, as the row reads it) or forearm (ARM m) is more than KEEP m inside a side panel's
 *  points, has its upper arm turned out at the shoulder by the least turn that leaves KEEP, at most MAX rad (about 3 deg
 *  moves the hand 1.5 cm). Only on her feet (not in a mantle, climb, slide, roll, ride or fall). Eased: on at RISE, off at
 *  FALL per second (off at RISE when the hand is wanted). */
/** (M4 w23, R-M4-83: the BACK panels hang as heavy cloth.) On film the roll's flat boards were the back panels
 *  (F49-rollfoursidee, the right back panel lying out level at her hip; from behind, rollfourbackd-i, both standing out
 *  to her side): each was one plate turned about her hip, pushed back by her thigh and held there. Now each back panel's
 *  lower part, from T of the way down the panel (blended over BAND of its length), hangs on a joint of its own
 *  (`coat_l_hem` / `coat_r_hem`, made at equip, a child of the panel's joint at the panel's middle there) and swings as
 *  the side panels' hems do (COAT_HEM: carried with the panel less LAG of its turn, SPRING back to the panel's line, DAMP,
 *  GRAV toward plumb, INERT of its hinge's throw), and the air of her own move pushes it back (AIR per m/s). A panel her
 *  thigh lifts out behind her folds down over the back of her leg at that joint, the way a heavy coat drapes. Its fold is
 *  across the panel (a crease along the hinge, which keeps every edge its length): at most IN rad in toward her legs,
 *  OUT away from them, SIDE across the panel's own plane. It is kept out of both legs (COAT_SIDE's capsules) and the
 *  stowed kit (KIT_GAP off its capsules), and on her feet or in a roll out of the ground; what it cannot clear lays it
 *  back along its panel. */
/*  (was OFF at 3935568c's follow-up: with it on, the band where a back panel's skin passes onto its hem stretched 1.6-9.2
 *  times its length (rung 4 C3, bar 1.46: crouch 8.05, slide 9.22, jump 7.13 with the push of her legs unbounded; still
 *  1.48-1.90 in the slide and the jump with the push held to the bounds and IN 0.9 / OUT 0.5 / SIDE 0.1 / BAND 0.6), and
 *  on film the right back panel's hem flipped up behind her as she set off into the roll (F49-rollfoursidea/b). Kept for
 *  the next round: the band needs its skin spread along the fold, not a wider swing.) */
/*  (ON again, M4 w23 fix round. Logged frame by frame (the slide, 3935568c's numbers), the hem was not stretched by its
 *  blend but flung: it went bound to bound and back to the panel's line every frame or two (fold -1.3, 0, +0.7, -1.3 rad),
 *  because (a) its hinge's throw and the air were divided by the hem's own length, 0.1 m, so a start or stop threw it at
 *  hundreds of rad/s^2, and (b) a hem that met a leg or the kit was laid straight at once and swung out again the next
 *  frame. The panel's own skin (at least half on its joint) spans only 0.15 m, so T 0.45 / BAND 0.35 put the hinge 0.07 m
 *  above the panel's foot and changed the hem's share by 0.55 over one 2.4 cm row of the mesh. Now:
 *    T 0.15, BAND 0.65, LIN: the hinge higher (0.12 m of hem below it) and its share changes evenly over 0.1 m;
 *    LEN 0.3: the throw and the air act as on a 0.3 m hem at least;
 *    RATE 8: its own swing turns it on the panel at most 8 rad/s (what it meets may still push it further);
 *    HALVE 4: what it cannot clear has its fold halved back toward the panel's line, up to 4 times, before it is laid
 *    along the panel;
 *    IN 0.9, OUT 0.5, SIDE 0.25: the bounds.
 *  Node rung4/row.mjs, the dev tree: C3 per clock 1.4548 / 1.4736 / 1.5017 (head 1.4548 / 1.4737 / 1.5018), C1 0 frames
 *  each, the back hems' fold in the roll up to 0.9 rad (mean 0.14-0.2) where the panels were flat.) */
/*  (step 2, on film at 4a599629 (F49-rollfoursideb, rollfourbackb): the right panel stood straight up behind her at k 0.2.
 *  Logged (hero-sweep/roll-kit.mjs, the stand roll): the hem drooped toward the ground in the dive and the panel's own
 *  hold, which read the hem's points too, turned the whole panel up off the ground (its line 0.8 up at k 0.2; 0.31 with
 *  the hem stiff), and the air of her dive threw the hem back over it. Now OWN 0.5: a point the hem carries more than
 *  half of is the hem's alone to hold (_kitInit); AIR 0; RATE 16 (at 8 a hem folded down while the panel rose stayed
 *  folded the same way after she turned over, pointing up); and what it cannot clear keeps the least deep of its folds
 *  (_hemDepth: laid straight where the panel lay on the ground it went 0.07-0.09 m under it at k 0.39).) */
export const COAT_BACK_HEM = { on: true, T: 0.15, BAND: 0.65, LIN: 1, SPRING: 20, DAMP: 5, GRAV: 30, INERT: 0.6, LP: 0.08, LAG: 0.5, IN: 0.9, OUT: 0.5, SIDE: 0.25, STILL: 6, ITER: 4, A_MAX: 60, AIR: 0, EDGE: 1, LEN: 0.3, RATE: 16, HALVE: 4, OWN: 0.5 };
/** (M4 w24, R-M4-96: the roll's back flap.) In the roll's dive (k under ROLL_GROUND's first) a back panel is never turned
 *  back so far that its line rises more than RISE (sin of its angle over the horizon) in the world. The flap that stood
 *  straight up behind her (F49-rollfoursideb, 2 of 4 films at 4fc6f798's code, and from behind and three-quarter) was the
 *  RIGHT back panel: as she dove its hem met the stowed quiver's foot (the kit's lowest capsules) and the kit hold
 *  (_kitHold, ROLL_TURN 8 times the turn a frame in a roll) turned the whole panel back out of it, 0.37 rad in one frame,
 *  to 0.85-1.05 rad off her hips with no thigh pushing it (read live: rung4/roll-flap-page.mjs; in Node, roll-flap.mjs,
 *  the same on 7 of 12 pages at 9603462b, 9903e546 and the head alike: it is older than 9903e546 and comes and goes with
 *  where her legs and the kit are when the roll starts). A heavy coat trails or falls in a dive; it does not stand up.
 *  Now the back angle comes down toward the thigh's floor (never under it) until the line rises no more than RISE (with
 *  her hips themselves up-ended, onto the floor); the back hem is brought toward its panel's line until it rises no more
 *  than HEM or that line. What the panel then meets of the kit is the kit's to clear (kitClear.js reads the coat as free
 *  cloth). Not on the ground (k 0.28 on): there the ground turns the panels and hems up off it (_groundCap, _hemSolve).
 *  (w24 fix round, the blind judge on e41aed31: in half the k 0.2 films the right panel still rose about 30 deg behind her,
 *  and the back hem jumped up to 1.09 (rise) in one frame at k 0.35-0.41.) Now, all through the roll (k under END), not
 *  only the dive: the line is held to RISE 0.1, or to last frame's rise plus RATE a second, its back angle moved at most
 *  STEP rad a frame from where it was drawn last frame (the kit hold's own turn that frame is not a step), never into her
 *  legs or the ground; the back hem turns in the world at most HEM_RATE rad/s in the roll, within its bounds on the
 *  panel. Not done: brought in toward her folded thighs (back angle under 0) it read lower still (dive 0.28 median), but
 *  it stretched the skirt's edges up to 2.02 times (rung4/row.mjs C3, bar 1.46); and laid over her seat onto her back
 *  when her hips are up-ended (k 0.24-0.33) it went into the quiver or, on the ground, the right hem 0.06-0.11 m into the
 *  ground (roll-kit). Between k 0.22 and 0.3 her hips' own down points up, and a panel at its plain hang rises with them. */
export const COAT_ROLL_RISE = { on: true, RISE: 0.1, HEM: 0.1, W0: 0.02, END: 0.55, RATE: 1.5, STEP: 0.35, HEM_RATE: 21, REL: 0.6, HEM_REL: 0.62 };
export const COAT_ARMS = { on: true, HAND: 0.035, ARM: 0.038, KEEP: 0.005, MAX: 0.08, LO: 0.1, RISE: 30, FALL: 6 };
export const COAT_SWING = { PUSH: 1.1, PUSH_FOOT: 1.25, DRAG: 0.05, DRAG_MAX: 0.3, OMEGA2: 45, DAMP: 6.5, GAIN: 0.45, LP: 0.08, GRAV: 0.9, G_MAX: 0.6, A_MAX: 1.4, Q_MAX: 0.5 };

const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qJ = new THREE.Quaternion(), _qR = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _vP = new THREE.Vector3();
const _F = new Float64Array(6);
const _mH = new THREE.Matrix4(), _mHi = new THREE.Matrix4(), _mT = new THREE.Matrix4(), _mL = new THREE.Matrix4(), _vS = new THREE.Vector3(1, 1, 1);
/** (M4 w0e) the ground's capsule radius while she rolls (m): 4 m sags 0.03 m under the flat ground 0.5 m to her side */
const GROUND_R = 4;
/** (M4 w0g fix round) how many times further the kit hold may turn a panel in one frame while she rolls (see _kitHold). At
 *  1, the rung 4 coat's right panel went 0.10-0.14 m into the ground at k 0.39 (roll row, a walk and a run) */
const ROLL_TURN = 8;
/** (M4 w8, the roll lane, R-M4-28: while she lies on the ground in a roll (k ROLL_GROUND: in, full, full, out) the
 *  thigh's floors give way so the ground (the wide capsule, GROUND_R) can turn a panel up off it: the out angle's floor
 *  all of it, the back angle's ROLL_FLOOR_P of it. Held at the floors, rung 4's right panel lay 0.06-0.14 m in the
 *  ground under her seat at k 0.39 (the roll-kit row's bar is 0.05). More of the back angle (0.3) turned it up into the
 *  quiver (2.5 mm; the stow row's bar is 4 mm)) */
const ROLL_GROUND = [0.28, 0.32, 0.42, 0.46], ROLL_FLOOR_P = 0.2;
const groundWin = (k) => {
  const G = ROLL_GROUND;
  if (k <= G[0] || k >= G[3]) return 0;
  const t = k < G[1] ? (k - G[0]) / (G[1] - G[0]) : k > G[2] ? (G[3] - k) / (G[3] - G[2]) : 1;
  return t * t * (3 - 2 * t);
};
/** the kit's capsules in the panel's frame this frame: [ax, ay, az, bx, by, bz, r] each, at most KIT_MAX */
const KIT_MAX = 64, _CAP = new Float64Array(KIT_MAX * 7), _capOn = new Uint8Array(KIT_MAX), _capSave = new Uint8Array(KIT_MAX);
/** the three turns (the hang joint and its two steps' shares): 3x3 each, row-major */
const _R = new Float64Array(27);
/** the nearest contact of the last gap read: [gap, sample x y z, normal x y z] */
const _G = new Float64Array(7);

const _J2 = new Float64Array(2);
/** (COAT_ARMS) an arm's two segments, the forearm and the hand: [ax, ay, az, bx, by, bz] each */
const _AW = new Float64Array(12);
/**
 * A grid of the points `list` (indices into the xyz array `u`): about 12 cells along the longest side. Cells hold their
 * points in one array (`start[c]` to `start[c + 1]` of `item`).
 */
function gridOf(u, list) {
  if (!list.length) return null;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const i of list) { const x = u[i * 3], y = u[i * 3 + 1], z = u[i * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const cs = Math.max(x1 - x0, y1 - y0, z1 - z0, 1e-6) / 12, nx = Math.floor((x1 - x0) / cs) + 1, ny = Math.floor((y1 - y0) / cs) + 1, nz = Math.floor((z1 - z0) / cs) + 1;
  const cell = (i) => Math.floor((u[i * 3] - x0) / cs) + nx * (Math.floor((u[i * 3 + 1] - y0) / cs) + ny * Math.floor((u[i * 3 + 2] - z0) / cs));
  const start = new Int32Array(nx * ny * nz + 1), item = new Int32Array(list.length);
  for (const i of list) start[cell(i) + 1]++;
  for (let c = 0; c < nx * ny * nz; c++) start[c + 1] += start[c];
  const fill = start.slice(0, -1);
  for (const i of list) item[fill[cell(i)]++] = i;
  return { x0, y0, z0, cs, nx, ny, nz, start, item };
}
/** Bring bone `b`'s world matrix up to date from `top` down (`top`'s own is fresh); any other bone the whole way up. */
function freshBelow(b, top) {
  if (!b || b === top) return;
  let p = b.parent, under = false;
  for (; p; p = p.parent) if (p === top) { under = true; break; }
  if (!under) { b.updateWorldMatrix(true, false); return; }
  if (b.parent !== top) freshBelow(b.parent, top);
  b.updateWorldMatrix(false, false);
}

/** The distance from the frame's origin (the pivot) to capsule o's segment in `A`. */
function segPt0(A, o) {
  const ax = A[o], ay = A[o + 1], az = A[o + 2], dx = A[o + 3] - ax, dy = A[o + 4] - ay, dz = A[o + 5] - az, l2 = dx * dx + dy * dy + dz * dz || 1e-12;
  let t = -(ax * dx + ay * dy + az * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.sqrt((ax + dx * t) ** 2 + (ay + dy * t) ** 2 + (az + dz * t) ** 2);
}

/** (COAT_SIDE) the distance from (x, y, z) to the segment at `o` in `A` ([ax, ay, az, bx, by, bz, ...]); its nearest
 *  point is left in _SP */
const _SP = new Float64Array(3);
/** (COAT_SIDE) the asks of one pass: [ax, ay, az, depth] each, at most SIDE_ASK */
const SIDE_ASK = 512, _SA = new Float64Array(SIDE_ASK * 4);
function segPt(A, o, x, y, z) {
  const dx = A[o + 3] - A[o], dy = A[o + 4] - A[o + 1], dz = A[o + 5] - A[o + 2], l2 = dx * dx + dy * dy + dz * dz;
  let t = l2 > 1e-12 ? ((x - A[o]) * dx + (y - A[o + 1]) * dy + (z - A[o + 2]) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  _SP[0] = A[o] + dx * t; _SP[1] = A[o + 1] + dy * t; _SP[2] = A[o + 2] + dz * t;
  return Math.hypot(x - _SP[0], y - _SP[1], z - _SP[2]);
}
function smooth01(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

function asinC(x) { return Math.asin(x < -1 ? -1 : x > 1 ? 1 : x); }

/** One angle's step: spring-damper toward `target`, never under `floor` or 0, never over `max`. Writes s[0], s[1]. */
function swing(s, target, floor, max, h, n, C) {
  let a = s[0], v = s[1];
  for (let i = 0; i < n; i++) {
    v += (-C.OMEGA2 * (a - target) - C.DAMP * v) * h;
    a += v * h;
    if (a < floor) { a = floor; if (v < 0) v = 0; }
    if (a < 0) { a = 0; if (v < 0) v = 0; } else if (a > max) { a = max; if (v > 0) v = 0; }
  }
  if (!Number.isFinite(a)) { a = floor; v = 0; }
  s[0] = a; s[1] = v;
}

export class CoatSwing {
  /** (probes: called at each step of the kit hold) */
  static debug = null;
  /** `entry` the coat's asset (its skeleton holds the joints at bind), `spec` its `r5Outfit.coat`. */
  constructor(player, entry, spec) {
    this.player = player;
    const hero = new Map();
    player.model.traverse((o) => { if (o.isBone && !hero.has(o.name)) hero.set(o.name, o); });
    let src = null;
    entry.root.traverse((o) => { if (!src && o.isSkinnedMesh) src = o; });
    entry.root.updateMatrixWorld(true);
    const sb = (n) => src?.skeleton.bones.find((b) => b.name === n) || null;
    this.joints = [];
    for (const J of spec?.joints || []) {
      const bone = hero.get(J.name), s = sb(J.name), th = hero.get(J.thigh), ca = hero.get(J.calf), ft = hero.get(J.foot), sT = sb(J.thigh), sC = sb(J.calf), sF = sb(J.foot);
      if (!bone || !s || !th || !ca || !ft || !sT || !sC || !sF || !bone.parent) continue;
      const side = J.side > 0 ? 1 : -1;
      // the thigh's direction at bind in the joint's own frame (the bind space: x her left, y up, z ahead)
      const fr = s.getWorldQuaternion(new THREE.Quaternion()).invert();
      const t0 = new THREE.Vector3().setFromMatrixPosition(sC.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(sT.matrixWorld)).applyQuaternion(fr).normalize();
      // and the line from the hip to the ankle (a bent knee swings the shin and foot back under the panel: a jump's tuck)
      const f0 = new THREE.Vector3().setFromMatrixPosition(sF.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(sT.matrixWorld)).applyQuaternion(fr).normalize();
      this.joints.push({
        bone, thigh: th, calf: ca, foot: ft, pelvis: bone.parent, side,
        bindPos: s.position.clone(), bindQ: s.quaternion.clone(),
        // back: turning about +x takes the hang toward -z (behind her); out: about -side z takes it toward +side x
        axP: new THREE.Vector3(1, 0, 0), axQ: new THREE.Vector3(0, 0, side),
        p0: asinC(-t0.z), q0: asinC(side * t0.x), pf0: asinC(-f0.z), qf0: asinC(side * f0.x),
        P: new Float64Array(2), Q: new Float64Array(2), fP: 0, fQ: 0, pushP: 0, pushQ: 0,
        // (COAT_RIDE) the thigh's turn on the pelvis as she came to stand and the floors then (followed while she moves);
        //  this frame's ride weight, and the ride turn in the joint's own frame for each share (the joint 1, its steps 1/3
        //  and 2/3, as they share the hang): as quaternions (rideJ) and 3x3 row-major (rideM)
        qRef: null, refP: 0, refQ: 0, rideW: 0, rideJ: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], rideM: new Float64Array(27),
        // the step joints at the same pivot, each turned its share `k` of the hang (the seat band blends through them)
        steps: (J.steps || []).map((S) => ({ bone: hero.get(S.name), k: S.k })).filter((S) => S.bone && S.bone.parent === bone.parent),
      });
    }
    this.primed = false;
    this._vLP = 0;
    this.ok = this.joints.length > 0;
    this._backHemInit(entry, hero);
    this._kitInit();
    this._sideInit(entry, hero);
  }

  /**
   * (COAT_BACK_HEM) each back panel's hem on a joint of its own, once per coat asset: a `<panel joint>_hem` joint under
   * the panel's joint at the panel's middle T of the way down, and the panel joint's skin moved onto it over BAND of the
   * panel's length (in the asset's geometry, as COAT_SIDE does); then the hero gets the same joints and this coat is bound
   * again. Before the kit's read of the panels (_kitInit), so it reads the hem's share as the hem's.
   */
  _backHemInit(entry, hero) {
    this.backs = []; this.hems = [];
    const BH = COAT_BACK_HEM, j0 = this.joints[0]?.bone;
    if (!BH.on || !j0) return;
    let own = null, src = null;
    this.player.model.traverse((o) => { if (!own && o.isSkinnedMesh && o.name !== 'Caster' && o.skeleton?.bones.includes(j0)) own = o; });
    entry.root.traverse((o) => { if (!src && o.isSkinnedMesh) src = o; });
    if (!own || !src || src.geometry !== own.geometry) return;
    const g = own.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, ud = g.userData;
    const pv = new THREE.Vector3(), dn = new THREE.Vector3();
    const wOn = (i, b) => { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === b) w += sw.getComponent(i, k); return w; };
    if (!ud.coatBackHem) {
      const sb = src.skeleton.bones, add = {};
      for (const J of this.joints) {
        const nm = J.bone.name, ji = sb.findIndex((b) => b.name === nm);
        if (ji < 0) continue;
        const IJ = src.skeleton.boneInverses[ji];
        // (down the panel in its joint's frame: plumb at bind; the panel's top and foot along it)
        dn.set(0, -1, 0).transformDirection(IJ);
        let t0 = Infinity, t1 = -Infinity;
        for (let i = 0; i < si.count; i++) { if (wOn(i, ji) < 0.5) continue; const t = pv.fromBufferAttribute(pos, i).applyMatrix4(src.bindMatrix).applyMatrix4(IJ).dot(dn); if (t < t0) t0 = t; if (t > t1) t1 = t; }
        if (!(t1 > t0 + 0.05)) continue;
        const L = t1 - t0, tH = t0 + BH.T * L, piv = new THREE.Vector3();
        let m = 0;
        for (let i = 0; i < si.count; i++) { if (wOn(i, ji) < 0.5) continue; pv.fromBufferAttribute(pos, i).applyMatrix4(src.bindMatrix).applyMatrix4(IJ); if (Math.abs(pv.dot(dn) - tH) < 0.03) { piv.add(pv); m++; } }
        if (!m) continue;
        piv.multiplyScalar(1 / m);
        const hb = new THREE.Bone(); hb.name = `${nm}_hem`; hb.position.copy(piv);
        sb[ji].add(hb);
        sb.push(hb); src.skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z).multiply(IJ));
        const hi = sb.length - 1;
        add[nm] = [ji, hi, piv.toArray()];
        for (let i = 0; i < si.count; i++) {
          let k0 = -1, free = -1;
          for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (si.getComponent(i, k) === ji && w > 0) k0 = k; else if (!(w > 0)) free = k; }
          if (k0 < 0) continue;
          const t = pv.fromBufferAttribute(pos, i).applyMatrix4(src.bindMatrix).applyMatrix4(IJ).dot(dn);
          const x = (t - (tH - BH.BAND * L / 2)) / (BH.BAND * L), f = BH.LIN ? Math.min(1, Math.max(0, x)) : smooth01(x);
          if (f > 0.999 || (free < 0 && f >= 0.5)) si.setComponent(i, k0, hi);
          else if (f > 0.001 && free >= 0) { const w = sw.getComponent(i, k0); sw.setComponent(i, k0, w * (1 - f)); si.setComponent(i, free, hi); sw.setComponent(i, free, w * f); }
        }
      }
      src.skeleton.boneMatrices = null; src.skeleton.init?.();
      si.needsUpdate = true; sw.needsUpdate = true;
      ud.coatBackHem = add;
    }
    // (the hero: the same joints under the panels' joints; this coat bound again with them)
    const bones = own.skeleton.bones.slice(), inv = own.skeleton.boneInverses.slice(0, bones.length);
    for (const J of this.joints) {
      const A = ud.coatBackHem[J.bone.name];
      if (!A) continue;
      const [ji, hi, pa] = A, nm = `${J.bone.name}_hem`;
      let hh = hero.get(nm);
      if (!hh) { hh = new THREE.Bone(); hh.name = nm; hh.position.fromArray(pa); J.bone.add(hh); hero.set(nm, hh); }
      while (bones.length <= hi) { bones.push(bones[ji]); inv.push(inv[ji].clone()); }
      bones[hi] = hh; inv[hi] = src.skeleton.boneInverses[hi].clone();
    }
    if (bones.length !== own.skeleton.bones.length || bones.some((b, i) => b !== own.skeleton.bones[i])) {
      const old = own.skeleton;
      own.bind(new THREE.Skeleton(bones, inv), own.bindMatrix);
      old.dispose();
    }
    // (each hem's points in its joint's frame, its line down the panel, its width across it, the side away from her legs)
    const v = new THREE.Vector3();
    for (const J of this.joints) {
      const A = ud.coatBackHem[J.bone.name];
      if (!A) continue;
      const hi = A[1], hb = own.skeleton.bones[hi], invH = own.skeleton.boneInverses[hi], U = [], F = [];
      for (let i = 0; i < pos.count; i++) {
        const w = wOn(i, hi);
        if (w <= COAT_SIDE.MAIN) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(own.bindMatrix).applyMatrix4(invH);
        U.push(v.x, v.y, v.z); F.push(Math.min(1, w));
      }
      if (!U.length) continue;
      const u = new Float64Array(U), c = new THREE.Vector3();
      for (let i = 0; i < u.length; i += 3) c.x += u[i], c.y += u[i + 1], c.z += u[i + 2];
      c.multiplyScalar(3 / u.length);
      let r = 0;
      for (let i = 0; i < u.length; i += 3) r = Math.max(r, Math.hypot(u[i] - c.x, u[i + 1] - c.y, u[i + 2] - c.z));
      const ax = c.clone().normalize(), IJ = own.skeleton.boneInverses[A[0]];
      // (away from her legs: behind her at bind, square to the line; across: square to both)
      const n = new THREE.Vector3(0, 0, -1).transformDirection(IJ);
      n.addScaledVector(ax, -n.dot(ax)).normalize();
      const w = new THREE.Vector3().crossVectors(ax, n).normalize();
      let wMin = 0, wMax = 0;
      for (let i = 0; i < u.length; i += 3) { v.set(u[i], u[i + 1], u[i + 2]); if (Math.abs(v.dot(ax)) > 0.04) continue; const e = v.dot(w); if (e < wMin) wMin = e; if (e > wMax) wMax = e; }
      const S = { s: J.side > 0 ? 0 : 1, back: true, H: BH, bone: J.bone, nCap: 0, nIn: 0, capW: new Float64Array(KIT_MAX * 7) };
      S.hem = { bone: hb, u, f: new Float64Array(F), c, r, ax, w, n, wMin, wMax, p0b: hb.position.clone(), len: c.length() + r * 0.5,
        d: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(), r0: new THREE.Vector3(), p0: new THREE.Vector3(), pv: new THREE.Vector3(), init: false, turn: 0, pushes: 0, straight: 0 };
      const leg = (x) => hero.get(x);
      S.legs = [[leg('thigh_l'), leg('calf_l'), COAT_SIDE.THIGH], [leg('calf_l'), leg('foot_l'), COAT_SIDE.SHIN], [leg('thigh_r'), leg('calf_r'), COAT_SIDE.THIGH], [leg('calf_r'), leg('foot_r'), COAT_SIDE.SHIN]].filter((x) => x[0] && x[1]);
      this.backs.push(S);
    }
    this.hems = this.backs.slice();
  }

  /** (COAT_BACK_HEM) a back hem's capsules this frame (world, into S.capW): both legs, GAP wider, and the stowed kit's
   *  capsules (this frame's, _kitFrame), KIT_GAP wider */
  _backCaps(S) {
    const C = COAT_SIDE, L = COAT_LEGS, W = S.capW;
    let n = 0;
    for (const [a, b, r] of S.legs) {
      b.updateWorldMatrix(true, false);
      _v1.setFromMatrixPosition(a.matrixWorld); _v2.setFromMatrixPosition(b.matrixWorld).sub(_v1);
      const o = n * 7;
      W[o] = _v1.x + _v2.x * L.T0; W[o + 1] = _v1.y + _v2.y * L.T0; W[o + 2] = _v1.z + _v2.z * L.T0;
      W[o + 3] = _v1.x + _v2.x * L.T1; W[o + 4] = _v1.y + _v2.y * L.T1; W[o + 5] = _v1.z + _v2.z * L.T1; W[o + 6] = r + C.GAP;
      n++;
    }
    const K = this._capW, nk = K ? this._nKitP | 0 : 0;
    for (let c = 0; c < nk && n < KIT_MAX; c++, n++) { const o = n * 7, q = c * 7; for (let k = 0; k < 6; k++) W[o + k] = K[q + k]; W[o + 6] = K[q + 6] + COAT_KIT.KIT_GAP }
    S.nCap = n; S.nIn = n;
  }

  /**
   * (COAT_SIDE) the side panels' joints: once per coat asset, a `coat_side_<s>` joint is added under each thigh of the
   * asset's own skeleton (at the hip joint, no turn: it changes nothing at bind) and the coat's skin weight on that
   * thigh is moved onto it (in the asset's geometry, so every later bind of it skins the same). Then the hero gets the
   * same joints under her thighs and this bound coat is bound again with them. Each panel's points (the ones that joint
   * carries more than MAIN of) are held in its own frame.
   */
  _sideInit(entry, hero) {
    this.sides = [];
    const own = this.own;
    if (!COAT_SIDE.on || !own) return;
    let src = null;
    entry.root.traverse((o) => { if (!src && o.isSkinnedMesh) src = o; });
    if (!src || src.geometry !== own.geometry) return;
    const g = own.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position;
    const names = ['thigh_l', 'thigh_r'];
    // (the asset: its joints and its skin, once)
    const ud = g.userData;
    if (!ud.coatSide) {
      const sb = src.skeleton.bones, add = {};
      for (const n of names) {
        const ti = sb.findIndex((b) => b.name === n);
        if (ti < 0) return;
        const nb = new THREE.Bone(); nb.name = `coat_side_${n.slice(-1)}`;
        sb[ti].add(nb);
        sb.push(nb); src.skeleton.boneInverses.push(src.skeleton.boneInverses[ti].clone());
        add[n] = [ti, sb.length - 1];
      }
      src.skeleton.boneMatrices = null; src.skeleton.init?.();
      /* (the thigh's weight goes onto the panel's joint by how far down the thigh the vertex is, `t` (0 at the hip joint,
       *  1 at the knee): none above SEAT[0], all below SEAT[1]. The seat band, which blends the pelvis with the thighs,
       *  stays on the thigh: moved with the panel, it went 4 mm into the thigh in the roll) */
      const pv = new THREE.Vector3(), ax = new THREE.Vector3();
      for (const n of names) {
        const [ti, ni] = add[n], tb = sb[ti], cb = tb.children.find((c) => /^calf_/.test(c.name));
        if (!cb) continue;
        ax.copy(cb.position); const len = ax.length(); ax.normalize();
        for (let i = 0; i < si.count; i++) {
          let k0 = -1, free = -1;
          for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (si.getComponent(i, k) === ti && w > 0) k0 = k; else if (!(w > 0)) free = k; }
          if (k0 < 0) continue;
          pv.fromBufferAttribute(pos, i).applyMatrix4(src.bindMatrix).applyMatrix4(src.skeleton.boneInverses[ti]);
          const t = pv.dot(ax) / len, f = smooth01((t - COAT_SIDE.SEAT[0]) / (COAT_SIDE.SEAT[1] - COAT_SIDE.SEAT[0]));
          if (f > 0.999 || (free < 0 && f >= 0.5)) si.setComponent(i, k0, ni);
          else if (f > 0.001 && free >= 0) { const w = sw.getComponent(i, k0); sw.setComponent(i, k0, w * (1 - f)); si.setComponent(i, free, ni); sw.setComponent(i, free, w * f); }
        }
      }
      si.needsUpdate = true; sw.needsUpdate = true;
      ud.coatSide = add;
    }
    /* (COAT_HEM) each side panel's hem on a joint of its own, `coat_side_<s>_hem`, a child of the panel's joint at the
     *  panel's middle (the mean place of its points HEM.T of the way down the thigh), once per asset: the panel's joint's
     *  weight goes onto it by how far down the thigh a point is, none above HEM.T - HEM.BAND / 2, all below HEM.T + HEM.BAND / 2 */
    if (COAT_HEM.on && !ud.coatHem) {
      const sb = src.skeleton.bones, H = COAT_HEM, addH = {}, pv = new THREE.Vector3(), ax = new THREE.Vector3(), piv = new THREE.Vector3();
      for (const n of names) {
        const [ti, ni] = ud.coatSide[n], cb = sb[ti].children.find((c) => /^calf_/.test(c.name));
        if (!cb) continue;
        ax.copy(cb.position); const len = ax.length(); ax.normalize();
        const IJ = src.skeleton.boneInverses[ni], wOn = (i) => { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === ni) w += sw.getComponent(i, k); return w; };
        piv.set(0, 0, 0); let m = 0;
        for (let i = 0; i < si.count; i++) {
          if (wOn(i) < 0.5) continue;
          pv.fromBufferAttribute(pos, i).applyMatrix4(src.bindMatrix).applyMatrix4(IJ);
          if (Math.abs(pv.dot(ax) / len - H.T) < 0.04) { piv.add(pv); m++; }
        }
        if (!m) continue;
        piv.multiplyScalar(1 / m);
        const hb = new THREE.Bone(); hb.name = `coat_side_${n.slice(-1)}_hem`; hb.position.copy(piv);
        sb[ni].add(hb);
        sb.push(hb); src.skeleton.boneInverses.push(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z).multiply(IJ));
        const hi = sb.length - 1;
        addH[n] = [ni, hi, piv.toArray()];
        for (let i = 0; i < si.count; i++) {
          let k0 = -1, free = -1;
          for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (si.getComponent(i, k) === ni && w > 0) k0 = k; else if (!(w > 0)) free = k; }
          if (k0 < 0) continue;
          pv.fromBufferAttribute(pos, i).applyMatrix4(src.bindMatrix).applyMatrix4(IJ);
          const f = smooth01((pv.dot(ax) / len - (H.T - H.BAND / 2)) / H.BAND);
          if (f > 0.999 || (free < 0 && f >= 0.5)) si.setComponent(i, k0, hi);
          else if (f > 0.001 && free >= 0) { const w = sw.getComponent(i, k0); sw.setComponent(i, k0, w * (1 - f)); si.setComponent(i, free, hi); sw.setComponent(i, free, w * f); }
        }
      }
      src.skeleton.boneMatrices = null; src.skeleton.init?.();
      si.needsUpdate = true; sw.needsUpdate = true;
      ud.coatHem = addH;
    }
    // (the hero: the same joints under her thighs; this coat bound again with them)
    // (the bound skeleton shares the asset's inverse list (parts.js bindPart), which may already hold the new joints')
    const bones = own.skeleton.bones.slice(), inv = own.skeleton.boneInverses.slice(0, bones.length);
    for (const n of names) {
      const [ti, ni] = ud.coatSide[n];
      const th = hero.get(n);
      if (!th) return;
      let hb = hero.get(`coat_side_${n.slice(-1)}`);
      if (!hb) { hb = new THREE.Bone(); hb.name = `coat_side_${n.slice(-1)}`; th.add(hb); hero.set(hb.name, hb); }
      while (bones.length <= ni) { bones.push(bones[ti]); inv.push(inv[ti].clone()); }
      bones[ni] = hb; inv[ni] = inv[ti].clone();
      // (COAT_HEM: and its hem's joint under it, at the same place, with the asset's own inverse)
      const HM = ud.coatHem?.[n];
      if (HM) {
        const [, hi, pv] = HM, nm = `coat_side_${n.slice(-1)}_hem`;
        let hh = hero.get(nm);
        if (!hh) { hh = new THREE.Bone(); hh.name = nm; hh.position.fromArray(pv); hb.add(hh); hero.set(nm, hh); }
        while (bones.length <= hi) { bones.push(bones[ti]); inv.push(inv[ti].clone()); }
        bones[hi] = hh; inv[hi] = src.skeleton.boneInverses[hi].clone();
      }
    }
    if (bones.length !== own.skeleton.bones.length || bones.some((b, i) => b !== own.skeleton.bones[i])) {
      const old = own.skeleton;
      own.bind(new THREE.Skeleton(bones, inv), own.bindMatrix);
      old.dispose();
    }
    // (each panel's points in its joint's frame, and the sphere they lie in)
    const v = new THREE.Vector3();
    for (let s = 0; s < 2; s++) {
      const n = names[s], ni = ud.coatSide[n][1], jb = own.skeleton.bones[ni], invJ = own.skeleton.boneInverses[ni];
      const U = [], F = [];
      // (COAT_HEM: a point its hem's joint carries more of is the hem's to hold)
      const hi = ud.coatHem?.[n]?.[1] ?? -1;
      for (let i = 0; i < pos.count; i++) {
        let w = 0, wh = 0;
        for (let k = 0; k < 4; k++) { const b = si.getComponent(i, k); if (b === ni) w += sw.getComponent(i, k); else if (b === hi) wh += sw.getComponent(i, k); }
        if (w <= COAT_SIDE.MAIN || wh > w) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(own.bindMatrix).applyMatrix4(invJ);
        U.push(v.x, v.y, v.z); F.push(Math.min(1, w));
      }
      if (!U.length) continue;
      const u = new Float64Array(U), c = new THREE.Vector3();
      for (let i = 0; i < u.length; i += 3) c.x += u[i], c.y += u[i + 1], c.z += u[i + 2];
      c.multiplyScalar(3 / u.length);
      let r = 0;
      for (let i = 0; i < u.length; i += 3) r = Math.max(r, Math.hypot(u[i] - c.x, u[i + 1] - c.y, u[i + 2] - c.z));
      this.sides.push({ s, bone: jb, thigh: jb.parent, u, f: new Float64Array(F), c, r, q: new THREE.Quaternion(), turn: 0, pushes: 0 });
    }
    // (COAT_HEM) each hem's points in its joint's frame, its line down the thigh and its swing
    for (const S of this.sides) {
      const HM = ud.coatHem?.[names[S.s]];
      if (!HM) continue;
      const hi = HM[1], hb = own.skeleton.bones[hi], invH = own.skeleton.boneInverses[hi], U = [], F = [];
      for (let i = 0; i < pos.count; i++) {
        let w = 0;
        for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) w += sw.getComponent(i, k);
        if (w <= COAT_SIDE.MAIN) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(own.bindMatrix).applyMatrix4(invH);
        U.push(v.x, v.y, v.z); F.push(Math.min(1, w));
      }
      if (!U.length) continue;
      const u = new Float64Array(U), c = new THREE.Vector3();
      for (let i = 0; i < u.length; i += 3) c.x += u[i], c.y += u[i + 1], c.z += u[i + 2];
      c.multiplyScalar(3 / u.length);
      let r = 0;
      for (let i = 0; i < u.length; i += 3) r = Math.max(r, Math.hypot(u[i] - c.x, u[i + 1] - c.y, u[i + 2] - c.z));
      const cb = S.thigh.children.find((x) => /^calf_/.test(x.name));
      const ax = (cb ? cb.position.clone() : new THREE.Vector3(0, 1, 0)).normalize();
      /* (COAT_HEM.EDGE) the hem's width across the panel (the points' widest spread square to the line down the thigh,
       *  by a few power steps on their spread) and the panel's front and back edges at the hinge along it */
      const w = new THREE.Vector3(1, 0.3, 0.2), cv = new Float64Array(9), t = new THREE.Vector3(), w2 = new THREE.Vector3();
      for (let i = 0; i < u.length; i += 3) { t.set(u[i], u[i + 1], u[i + 2]); t.addScaledVector(ax, -t.dot(ax)); const a = [t.x, t.y, t.z]; for (let k = 0; k < 9; k++) cv[k] += a[(k / 3) | 0] * a[k % 3]; }
      for (let it = 0; it < 24; it++) { w2.set(cv[0] * w.x + cv[1] * w.y + cv[2] * w.z, cv[3] * w.x + cv[4] * w.y + cv[5] * w.z, cv[6] * w.x + cv[7] * w.y + cv[8] * w.z); w2.addScaledVector(ax, -w2.dot(ax)); if (w2.lengthSq() < 1e-20) break; w.copy(w2).normalize(); }
      let wMin = 0, wMax = 0;
      for (let i = 0; i < u.length; i += 3) { t.set(u[i], u[i + 1], u[i + 2]); if (Math.abs(t.dot(ax)) > 0.04) continue; const e = t.dot(w); if (e < wMin) wMin = e; if (e > wMax) wMax = e; }
      S.hem = { bone: hb, u, f: new Float64Array(F), c, r, ax, w, wMin, wMax, p0b: hb.position.clone(), len: c.length() + r * 0.5,
        d: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(), r0: new THREE.Vector3(), p0: new THREE.Vector3(), pv: new THREE.Vector3(), init: false, turn: 0, pushes: 0, straight: 0 };
    }
    // (the legs: [from, to, r] for each panel, the other thigh, the other shin and its own shin)
    const leg = (n) => hero.get(n);
    for (const S of this.sides) {
      const me = S.s ? 'r' : 'l', ot = S.s ? 'l' : 'r';
      S.caps = [[leg(`thigh_${ot}`), leg(`calf_${ot}`), COAT_SIDE.THIGH], [leg(`calf_${ot}`), leg(`foot_${ot}`), COAT_SIDE.SHIN], [leg(`calf_${me}`), leg(`foot_${me}`), COAT_SIDE.SHIN],
        [leg(`thigh_${me}`), leg(`calf_${me}`), COAT_SIDE.THIGH]].filter((c) => c[0] && c[1]);
      S.nCap = S.caps.length; S.nIn = S.caps.length - 1;
    }
    // (COAT_ARMS) her arms: [upper arm, forearm, hand, middle knuckle, the hip joint on that side], and each one's eased turn
    this.arms = ['l', 'r'].map((x) => ({ s: x, U: leg(`upperarm_${x}`), E: leg(`lowerarm_${x}`), H: leg(`hand_${x}`), M: leg(`middle_01_${x}`), T: leg(`thigh_${x}`), w: new THREE.Vector3(), push: 0 }))
      .filter((A) => A.U && A.E && A.H && A.M && A.T);
    // (every hem the frame swings: the side panels' and the back panels')
    this.hems = [...this.sides.filter((S) => S.hem), ...(this.backs || [])];
  }

  /** (COAT_SIDE) turn side panel S about its hip joint out of its capsules (S.capW) and, while `gy` > -Infinity, the ground:
   *  the points `u` (its joint's frame; `f` each one's share on it), in the sphere `c0`, `r0`; at most `iters` rounds; `ground`: read even when only the ground is near. */
  _sideSolve(S, u, f, c0, r0, gy, iters = COAT_SIDE.ITER, ground = false) {
    const C = COAT_SIDE, caps = S.capW;
    for (let it = 0; it < iters; it++) {
      _mT.multiplyMatrices(_mL, S.bone.matrixWorld);
      const E = _mT.elements, sc = _mT.getMaxScaleOnAxis();
      // (the panel's sphere against each capsule first; its own thigh, which it lies along, only holds it out of it)
      _v3.copy(c0).applyMatrix4(_mT);
      let any = ground && _v3.y - r0 * sc < gy;
      for (let c = 0; c < S.caps.length - 1 && !any; c++) {
        const o = c * 7;
        if (segPt(caps, o, _v3.x, _v3.y, _v3.z) < r0 * sc + caps[o + 6]) any = true;
      }
      if (!any) break;
      // (every point inside a capsule asks the turn w for (w x r) . n >= its depth, r its place off the hip joint and n
      //  the capsule's outward line there: a few passes over those asks, each moving w the least that meets it. A point
      //  whose outward line runs along r (|r x n| small) no turn about the hip can move; it is left)
      _v1.setFromMatrixPosition(S.bone.matrixWorld);
      let wx = 0, wy = 0, wz = 0, n = 0;
      const A = _SA;
      for (let i = 0; i < u.length && n < SIDE_ASK; i += 3) {
        const x = E[0] * u[i] + E[4] * u[i + 1] + E[8] * u[i + 2] + E[12], y = E[1] * u[i] + E[5] * u[i + 1] + E[9] * u[i + 2] + E[13], z = E[2] * u[i] + E[6] * u[i + 1] + E[10] * u[i + 2] + E[14];
        for (let c = 0; c < S.caps.length; c++) {
          const o = c * 7, dist = segPt(caps, o, x, y, z), d = caps[o + 6] - dist;
          if (!(d > 1e-4) || dist < 1e-6) continue;
          const nx = (x - _SP[0]) / dist, ny = (y - _SP[1]) / dist, nz = (z - _SP[2]) / dist;
          const rx = x - _v1.x, ry = y - _v1.y, rz = z - _v1.z, rl = Math.hypot(rx, ry, rz);
          // (a point the joint carries a share `f` of moves that share of the turn: its ask's lever is that much shorter)
          const fi = f[i / 3], ax = (ry * nz - rz * ny) * fi, ay = (rz * nx - rx * nz) * fi, az = (rx * ny - ry * nx) * fi, al = Math.hypot(ax, ay, az);
          if (al < 0.3 * rl * fi) continue;
          const q = n * 4; A[q] = ax; A[q + 1] = ay; A[q + 2] = az; A[q + 3] = d * 1.05; n++;
        }
        // (...and, while she rolls, the ground: the panel pushed off her shin is not pushed into it (the roll row's body
        //  bar is 0.05 m under; the left panel, out 0.4 rad as she lay on her left side, went 0.067 m under))
        const dg = gy - y;
        if (dg > 1e-4 && n < SIDE_ASK) {
          const rx = x - _v1.x, rz = z - _v1.z, fi = f[i / 3], ax = -rz * fi, az = rx * fi;
          if (Math.hypot(ax, az) >= 0.3 * Math.hypot(rx, y - _v1.y, rz) * fi) { const q = n * 4; A[q] = ax; A[q + 1] = 0; A[q + 2] = az; A[q + 3] = dg * 1.05; n++; }
        }
      }
      if (!n) break;
      for (let pass = 0; pass < 4; pass++) {
        for (let k = 0; k < n; k++) {
          const q = k * 4, ax = A[q], ay = A[q + 1], az = A[q + 2], need = A[q + 3] - (ax * wx + ay * wy + az * wz);
          if (need <= 0) continue;
          const f = need / (ax * ax + ay * ay + az * az);
          wx += ax * f; wy += ay * f; wz += az * f;
        }
      }
      _v2.set(wx, wy, wz);
      const ang = _v2.length();
      if (ang < 1e-6) break;
      _v2.multiplyScalar(1 / ang);
      _q1.setFromAxisAngle(_v2, ang);
      // (into the thigh's frame: the joint's turn on it)
      S.thigh.getWorldQuaternion(_q2);
      _q3.copy(_q2).invert().multiply(_q1).multiply(_q2);
      S.q.premultiply(_q3).normalize();
      S.pushes++;
      S.bone.quaternion.copy(S.q);
      S.bone.updateWorldMatrix(true, false);
    }
  }

  /**
   * (COAT_SIDE) each side panel this frame: eased back toward its thigh, then turned about the hip joint out of the legs.
   * After the animator has posed her (outfit.update).
   */
  _sideHold(dt) {
    const C = COAT_SIDE, own = this.own;
    if (!this.sides?.length || !own) return;
    own.updateWorldMatrix(true, false);
    _mL.copy(own.matrixWorld).multiply(own.bindMatrixInverse);
    const relax = 1 - Math.exp(-C.RELAX * dt), L = COAT_LEGS;
    for (const S of this.sides) {
      S.q.slerp(_qR.identity(), relax);
      S.bone.quaternion.copy(S.q);
      S.bone.updateWorldMatrix(true, false);
      // (the legs' capsules, world, trimmed at their ends as COAT_LEGS trims them)
      const caps = S.capW || (S.capW = new Float64Array(S.caps.length * 7));
      for (let c = 0; c < S.caps.length; c++) {
        const [a, b, r] = S.caps[c], o = c * 7;
        b.updateWorldMatrix(true, false);
        _v1.setFromMatrixPosition(a.matrixWorld); _v2.setFromMatrixPosition(b.matrixWorld).sub(_v1);
        caps[o] = _v1.x + _v2.x * L.T0; caps[o + 1] = _v1.y + _v2.y * L.T0; caps[o + 2] = _v1.z + _v2.z * L.T0;
        caps[o + 3] = _v1.x + _v2.x * L.T1; caps[o + 4] = _v1.y + _v2.y * L.T1; caps[o + 5] = _v1.z + _v2.z * L.T1; caps[o + 6] = r + C.GAP;
      }
      // (the ground under her while she rolls, as coatSwing's own ground capsule (_groundCap) reads it: her feet's level)
      const pl = this.player, gy = pl.animator?._srW > 0.02 && pl.position ? pl.position.y + C.GAP : -Infinity;
      this._sideSolve(S, S.u, S.f, S.c, S.r, gy);
      // (never further off the thigh than MAX)
      const t = 2 * Math.acos(Math.min(1, Math.abs(S.q.w)));
      if (t > C.MAX) { S.q.slerp(_qR.identity(), 1 - C.MAX / t); S.bone.quaternion.copy(S.q); S.bone.updateWorldMatrix(true, false); }
      S.turn = Math.min(t, C.MAX);
    }
  }

  /**
   * The back panels' own vertices, for the kit's capsules: every vertex the coat draws that one of a panel's hang joints
   * carries at all, held as its place in that joint's frame at no swing (`u`), its share on the joint and on each step,
   * and the rest of its skin (pelvis, thigh, spine) as bone index + weight, read again each frame.
   */
  _kitInit() {
    this.kitOk = false;
    let own = null;
    const j0 = this.joints[0]?.bone;
    if (!j0) return;
    this.player.model.traverse((o) => { if (!own && o.isSkinnedMesh && o.name !== 'Caster' && o.skeleton?.bones.includes(j0)) own = o; });
    if (!own?.geometry?.index) return;
    this.own = own;
    const g = own.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = own.skeleton.bones;
    const used = new Uint8Array(pos.count), ix = g.index;
    for (let t = 0; t < ix.count; t++) used[ix.getX(t)] = 1;
    const v = new THREE.Vector3();
    for (const J of this.joints) {
      const shareOf = new Map([[J.bone, 0]]);
      J.steps.forEach((S) => { shareOf.set(S.bone, Math.abs(S.k - 1 / 3) < 0.05 ? 1 : Math.abs(S.k - 2 / 3) < 0.05 ? 2 : -1); });
      J.kShares = [1, 1 / 3, 2 / 3];
      const jb = bones.indexOf(J.bone);
      if (jb < 0) continue;
      const inv = own.skeleton.boneInverses[jb];
      const U = [], W = [], OB = [], OW = [], BV = [];
      const others = new Map();
      for (let i = 0; i < pos.count; i++) {
        if (!used[i]) continue;
        let wh = 0, wHem = 0;
        const w3 = [0, 0, 0], ob = [], ow = [];
        for (let k = 0; k < 4; k++) {
          const w = sw.getComponent(i, k);
          if (!(w > 0)) continue;
          const b = bones[si.getComponent(i, k)], sh = shareOf.get(b);
          if (sh != null && sh >= 0) { w3[sh] += w; wh += w; } else { if (b.parent === J.bone && /_hem$/.test(b.name)) wHem += w; if (!others.has(b)) others.set(b, others.size); ob.push(others.get(b)); ow.push(w); }
        }
        if (wh < 0.02) continue;
        /* (COAT_BACK_HEM.OWN: a point the panel's hem carries more of than HOLD is the hem's to hold (its own hold keeps it
         *  off her legs, the kit and the ground). Read by the panel's hold too, a hem that drooped toward the ground in
         *  the roll's dive turned the whole panel up off it: the right panel stood up at k 0.2, not 0.27) */
        if (wHem > (COAT_BACK_HEM.OWN ?? 2)) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(own.bindMatrix);
        BV.push(v.x, v.y, v.z);
        v.applyMatrix4(inv);
        U.push(v.x, v.y, v.z); W.push(...w3);
        for (let k = 0; k < 3; k++) { OB.push(k < ob.length ? ob[k] : -1); OW.push(k < ow.length ? ow[k] : 0); }
      }
      const n = U.length / 3;
      J.kit = {
        n, u: new Float64Array(U), w: new Float64Array(W), ob: new Int16Array(OB), ow: new Float64Array(OW), bv: new Float64Array(BV),
        bones: [...others.keys()], boneIx: [...others.keys()].map((b) => bones.indexOf(b)), M: [...others.keys()].map(() => new THREE.Matrix4()),
        o: new Float64Array(n * 3), L0: new THREE.Matrix4(),
        gap: 1, moved: 0, skips: 0, reads: 0,
      };
      // (a vertex that one hang joint carries alone turns rigidly with it: it is found through a grid in that joint's frame
      //  (one grid per share: the joint and its two steps). Only the blended ones are posed every frame)
      const K = J.kit, blend = [], lv = [[], [], []];
      let rmax = 0;
      for (let i = 0; i < n; i++) {
        let k1 = -1;
        for (let k = 0; k < 3; k++) if (K.w[i * 3 + k] > 0.999) k1 = k;
        if (k1 >= 0) { lv[k1].push(i); rmax = Math.max(rmax, Math.hypot(K.u[i * 3], K.u[i * 3 + 1], K.u[i * 3 + 2])); } else blend.push(i);
      }
      K.blend = Int32Array.from(blend); K.rmax = rmax; K.bp = new Float64Array(blend.length * 3);
      K.grids = lv.map((L) => gridOf(K.u, L));
    }
    this.kitOk = this.joints.every((J) => J.kit);
  }

  /**
   * The kit's capsules, built once from the kit's own mesh (each piece rigid on its socket joint): each piece cut along
   * its line (its lowest to its highest vertex in the file) into KIT_SLICE m lengths, each a segment through the middle
   * of that length's vertices, as thick as the farthest of them. Held in the socket joint's frame.
   */
  _kitCaps(kit) {
    const m = kit?.meshes?.[0];
    if (!m || this._capMesh === m) return this._caps;
    this._capMesh = m; this._caps = null;
    const g = m.geometry, PI = g.getAttribute('_piece'), pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!PI || !si) return null;
    const caps = [], v = new THREE.Vector3(), a = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
    for (const bit of [1, 2, 4]) {
      let lo = -1, hi = -1, jb = -1;
      for (let i = 0; i < pos.count; i++) {
        if ((Math.round(PI.getX(i)) & bit) === 0) continue;
        if (lo < 0 || pos.getY(i) < pos.getY(lo)) lo = i;
        if (hi < 0 || pos.getY(i) > pos.getY(hi)) hi = i;
        if (jb < 0) { let k0 = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k; jb = si.getComponent(i, k0); }
      }
      if (lo < 0 || jb < 0) continue;
      const bone = m.skeleton.bones[jb], inv = m.skeleton.boneInverses[jb];
      // (a vertex in its joint's frame; the kit's metres per unit of that frame, from the mesh's bind)
      const loc = (i, out) => out.fromBufferAttribute(pos, i).applyMatrix4(m.bindMatrix).applyMatrix4(inv);
      loc(lo, a); loc(hi, d); d.sub(a);
      const L = d.length();
      if (!(L > 1e-6)) continue;
      d.multiplyScalar(1 / L);
      // (a slice's length in the joint's frame: KIT_SLICE m over that frame's scale in the world now)
      m.updateMatrixWorld(true);
      _mT.copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(bone.matrixWorld);
      const sl = COAT_KIT.KIT_SLICE / Math.max(1e-6, _mT.getMaxScaleOnAxis()), ns = Math.max(1, Math.ceil(L / sl));
      const acc = Array.from({ length: ns }, () => ({ n: 0, c: new THREE.Vector3(), idx: [] }));
      for (let i = 0; i < pos.count; i++) {
        if ((Math.round(PI.getX(i)) & bit) === 0) continue;
        loc(i, v);
        const t = v.clone().sub(a).dot(d), k = Math.min(ns - 1, Math.max(0, Math.floor(t / (L / ns))));
        // (the middle of the length's vertices, off the line)
        acc[k].c.add(q.copy(v).sub(a).addScaledVector(d, -t)); acc[k].n++; acc[k].idx.push(i);
      }
      // (the piece's own extent along its line: a capsule's round end may not reach past the piece's end, or the coat is
      //  held off kit that is not there: the quiver's foot read 2.6 cm into its capsule's end and 2.7 mm off the tube)
      let t0 = Infinity, t1 = -Infinity;
      for (let i = 0; i < pos.count; i++) { if ((Math.round(PI.getX(i)) & bit) === 0) continue; const t = loc(i, v).sub(a).dot(d); if (t < t0) t0 = t; if (t > t1) t1 = t; }
      for (let k = 0; k < ns; k++) {
        const A = acc[k];
        if (!A.n) continue;
        A.c.multiplyScalar(1 / A.n);
        let ta = (L / ns) * k, tb = (L / ns) * (k + 1);
        const p0 = a.clone().addScaledVector(d, ta).add(A.c), p1 = a.clone().addScaledVector(d, tb).add(A.c);
        let r = 0;
        const s = p1.clone().sub(p0), s2 = s.lengthSq();
        // (the radius: square to the line, the farthest vertex of this length)
        for (const i of A.idx) { loc(i, v); let t = v.clone().sub(p0).dot(s) / s2; t = t < 0 ? 0 : t > 1 ? 1 : t; r = Math.max(r, c.copy(p0).addScaledVector(s, t).distanceTo(v)); }
        // (then the ends pulled in so the round ends stay inside the piece's own length)
        const lo = t0 + r, hi = t1 - r;
        ta = Math.max(ta, Math.min(lo, (ta + tb) / 2)); tb = Math.min(tb, Math.max(hi, (ta + tb) / 2));
        if (tb < ta) tb = ta;
        caps.push({ bit, bone, a: a.clone().addScaledVector(d, ta).add(A.c), b: a.clone().addScaledVector(d, tb).add(A.c), r });
      }
    }
    this._caps = caps.slice(0, KIT_MAX);
    return this._caps;
  }

  update(dt) {
    if (!this.ok || !(dt > 0)) return;
    if (dt > 0.05) dt = 0.05;
    const C = COAT_SWING, P0 = this.joints[0].pelvis;
    P0.updateWorldMatrix(true, false);
    // the pelvis's velocity and acceleration (world); a teleport or a hitch is not a swing
    const pe = P0.matrixWorld.elements, F = _F;
    if (!this.primed) { F[0] = pe[12]; F[1] = pe[13]; F[2] = pe[14]; F[3] = 0; F[4] = 0; F[5] = 0; this.primed = true; }
    const vx = (pe[12] - F[0]) / dt, vy = (pe[13] - F[1]) / dt, vz = (pe[14] - F[2]) / dt;
    let ax = (vx - F[3]) / dt, ay = (vy - F[4]) / dt, az = (vz - F[5]) / dt;
    F[0] = pe[12]; F[1] = pe[13]; F[2] = pe[14]; F[3] = vx; F[4] = vy; F[5] = vz;
    const tele = vx * vx + vy * vy + vz * vz > 400 || ax * ax + ay * ay + az * az > 900;
    if (tele) { ax = 0; ay = 0; az = 0; }
    const n = dt > 1 / 120 ? 2 : 1, h = dt / n, lp = dt / (dt + C.LP);
    const nCap = COAT_KIT.KIT_ITER > 0 ? this._kitFrame() : 0;
    // (COAT_RIDE) how still she stands: her hips' speed over the ground, low-passed; none of it in a roll
    const CR = COAT_RIDE;
    this._vLP += ((tele ? this._vLP : Math.hypot(vx, vz)) - this._vLP) * (dt / (dt + CR.LP));
    let rollW = this.player.animator?._srW; if (!(rollW > 0)) rollW = 0; else if (rollW > 1) rollW = 1;
    const still = (1 - smooth01((this._vLP - CR.V0) / (CR.V1 - CR.V0))) * (1 - rollW);
    for (const J of this.joints) {
      // the joint's frame now (the pelvis's turn on its bind frame); world vectors into it
      J.pelvis.getWorldQuaternion(_q1);
      _qJ.copy(_q1).multiply(J.bindQ).invert();
      J.calf.updateWorldMatrix(true, false);
      _v1.setFromMatrixPosition(J.calf.matrixWorld).sub(_v2.setFromMatrixPosition(J.thigh.matrixWorld)).applyQuaternion(_qJ).normalize();
      // the floors: how far the thigh, or the line from the hip to the ankle, has swung back, and out, since bind
      let pushP = (asinC(-_v1.z) - J.p0) * C.PUSH, pushQ = (asinC(J.side * _v1.x) - J.q0) * C.PUSH;
      J.foot.updateWorldMatrix(true, false);
      _v1.setFromMatrixPosition(J.foot.matrixWorld).sub(_v2.setFromMatrixPosition(J.thigh.matrixWorld)).applyQuaternion(_qJ).normalize();
      const fP = (asinC(-_v1.z) - J.pf0) * C.PUSH_FOOT, fQ = (asinC(J.side * _v1.x) - J.qf0) * C.PUSH_FOOT;
      if (fP > pushP) pushP = fP;
      if (fQ > pushQ) pushQ = fQ;
      if (!(pushP > 0)) pushP = 0;
      if (!(pushQ > 0)) pushQ = 0;
      // (COAT_RIDE) the thigh's turn on her hips since she came to stand, and how much of it the panel takes; a panel that
      //  rides its thigh is turned with it already, so its floors are the ones of that moment
      this._rideOf(J, still, pushP, pushQ);
      pushP += (J.refP - pushP) * J.rideW; pushQ += (J.refQ - pushQ) * J.rideW;
      J.pushP = pushP; J.pushQ = pushQ;
      // plumb: where down is in this frame
      _v2.set(0, -1, 0).applyQuaternion(_qJ);
      /* (M4 w0e, the roll (src/entities/anim/shoulderRoll.js, its weight `_srW`): the panels do not hang plumb and are not
       *  thrown while she rolls, or on her side they hung 0.07-0.1 m into the ground under her; they ride her thighs) */
      let roll = this.player.animator?._srW; if (!(roll > 0)) roll = 0; else if (roll > 1) roll = 1;
      let gP = asinC(-_v2.z) * C.GRAV * (1 - roll), gQ = asinC(J.side * _v2.x) * C.GRAV * (1 - roll);
      if (gP > C.G_MAX) gP = C.G_MAX;
      if (gQ > C.G_MAX) gQ = C.G_MAX;
      // her run's air (her velocity forward lifts the back) and the pelvis's throw
      _v3.set(tele ? 0 : vx, 0, tele ? 0 : vz).applyQuaternion(_qJ);
      let drag = _v3.z * C.DRAG;
      if (!(drag > 0)) drag = 0; else if (drag > C.DRAG_MAX) drag = C.DRAG_MAX;
      _v3.set(ax, ay, az).applyQuaternion(_qJ);
      J.fP += (_v3.z / 9.81 * C.GAIN * (1 - roll) - J.fP) * lp;
      J.fQ += (-J.side * _v3.x / 9.81 * C.GAIN * (1 - roll) - J.fQ) * lp;
      swing(J.P, gP + drag + J.fP, pushP, C.A_MAX, h, n, C);
      swing(J.Q, gQ + J.fQ, pushQ, C.Q_MAX, h, n, C);
      // (M4 w0d, R-M4-3) off the stowed kit
      if (nCap) this._kitHold(J, nCap, C);
      // (M4 w24, COAT_ROLL_RISE) never stood up by the hold in a roll, nor pointing up with her up-ended hips
      if (roll > COAT_ROLL_RISE.W0 && COAT_ROLL_RISE.on && this._rolling()) this._rollRise(J, nCap, dt); else { J.rr = null; J.rp = null; }
      // write the joint (its bind place, its bind turn, then the hang) and its steps (their share of the hang)
      this._write(J, J.bone, 1);
      for (const S of J.steps) this._write(J, S.bone, S.k);
    }
    this._still = still;
    this._sideHold(dt);
    this._hemHold(dt);
    this._armHold(dt);
  }

  /** (COAT_HEM) each side panel's hem this frame: its swing, then held out of her legs and the ground. After _sideHold. */
  _hemHold(dt) {
    const own = this.own;
    if (!this.hems?.length || !own) return;
    _mL.copy(own.matrixWorld).multiply(own.bindMatrixInverse);
    const pl = this.player, still = this._still || 0, roll = pl.animator?._srW > 0.02;
    const gy = pl.position && (roll || pl.grounded !== false) ? pl.position.y + COAT_SIDE.GAP : -Infinity, gy0 = roll && pl.position ? gy : -Infinity;
    for (const S of this.hems) {
      const M = S.hem, H = S.H || COAT_HEM;
      if (!M || !H.on) continue;
      // (COAT_BACK_HEM: its legs and the kit this frame)
      if (S.back) this._backCaps(S);
      // (the line of the panel above it, world, and the hinge's place)
      S.bone.getWorldQuaternion(_q1);
      _v1.copy(M.ax).applyQuaternion(_q1);
      this._hemRest(M);
      _v2.setFromMatrixPosition(M.bone.matrixWorld);
      if (!M.init || dt > 0.1) { M.d.copy(_v1); M.v.set(0, 0, 0); M.r0.copy(_v1); M.p0.copy(_v2); M.pv.set(0, 0, 0); M.a.set(0, 0, 0); M.dl = null; M.init = true; }
      // (the hinge's acceleration: a teleport or a hitch is not a throw)
      _v3.copy(_v2).sub(M.p0).multiplyScalar(1 / dt);
      // (low-passed over LP s, as the back panels' throw: one step's pop in her hips is not a throw)
      const ax0 = (_v3.x - M.pv.x) / dt, ay0 = (_v3.y - M.pv.y) / dt, az0 = (_v3.z - M.pv.z) / dt, lp = dt / (dt + H.LP);
      if (Math.hypot(ax0, ay0, az0) <= H.A_MAX) M.a.x += (ax0 - M.a.x) * lp, M.a.y += (ay0 - M.a.y) * lp, M.a.z += (az0 - M.a.z) * lp;
      const ak = H.INERT / Math.max(H.LEN || 0.1, M.len), ax = M.a.x, ay = M.a.y, az = M.a.z;
      M.pv.copy(_v3); M.p0.copy(_v2);
      // (the line's own swing this frame: the hem is damped against it, not against the world)
      const rvx = (_v1.x - M.r0.x) / dt, rvy = (_v1.y - M.r0.y) / dt, rvz = (_v1.z - M.r0.z) / dt;
      M.r0.copy(_v1);
      const n = dt > 1 / 120 ? 2 : 1, h = dt / n, d = M.d, vv = M.v;
      // (carried with the panel since last frame (it rides it), less LAG of it held where it hung (it lags its swing);
      //  standing still it rides the panel all the way)
      if (M.dl) { _v3.copy(M.dl).applyQuaternion(_q1); d.lerp(_v3, 1 - H.LAG * (1 - still)).normalize(); }
      // (COAT_BACK_HEM.AIR: the air of her own move, against the hinge's way)
      const air = (H.AIR || 0) / Math.max(H.LEN || 0.1, M.len), wx = -M.pv.x * air, wy = -M.pv.y * air, wz = -M.pv.z * air;
      for (let k = 0; k < n; k++) {
        let fx = H.SPRING * (_v1.x - d.x) - H.DAMP * (vv.x - rvx) - ax * ak + wx, fy = H.SPRING * (_v1.y - d.y) - H.DAMP * (vv.y - rvy) - H.GRAV - ay * ak + wy, fz = H.SPRING * (_v1.z - d.z) - H.DAMP * (vv.z - rvz) - az * ak + wz;
        const fd = fx * d.x + fy * d.y + fz * d.z; fx -= fd * d.x; fy -= fd * d.y; fz -= fd * d.z;
        vv.x += fx * h; vv.y += fy * h; vv.z += fz * h;
        d.x += vv.x * h; d.y += vv.y * h; d.z += vv.z * h;
        d.normalize();
        const vd = vv.dot(d); vv.addScaledVector(d, -vd);
      }
      // (standing still: settled onto the line)
      if (still > 0) { d.lerp(_v1, 1 - Math.exp(-H.STILL * still * dt)).normalize(); vv.multiplyScalar(Math.exp(-H.STILL * still * dt)); }
      // (never further off the line than MAX out or in, nor IN_MAX ahead or back: the panel's own plane, where the turn
      //  shears its front and back edges across the blend)
      this._hemClamp(S, _q1);
      // (COAT_BACK_HEM.RATE: its fold on the panel changes at most RATE rad/s by its own swing (a short hem's throw
      //  flung it bound to bound frame to frame); what it meets may still push it further)
      if (H.RATE && M.dl) {
        _v3.copy(M.dl).applyQuaternion(_q1);
        const a = d.angleTo(_v3), m = H.RATE * dt;
        if (a > m) { _vP.copy(_v3); _q2.setFromUnitVectors(_vP, d); _q3.identity().slerp(_q2, m / a); d.copy(_vP).applyQuaternion(_q3).normalize(); vv.multiplyScalar(m / a); }
      }
      this._hemWrite(S, _q1);
      this._hemSolve(S, gy, _q1);
      // (a back hem: the legs' and the kit's push never takes it past its bounds either)
      if (S.back) {
        this._hemClamp(S, _q1); this._hemWrite(S, _q1);
        /* (COAT_BACK_HEM.HALVE: what it cannot clear has its fold halved back toward the panel's line, at most HALVE times,
         *  then laid along the panel; of those, the one least deep in her legs, the kit or the ground is kept (laid straight
         *  at once, it snapped bound to line to bound frame to frame; and in the roll, laid straight where the panel
         *  itself lies on the ground, it went 0.07-0.09 m under it: hero-sweep/roll-kit.mjs, jog and crouch, k 0.39)) */
        if (this._hemIn(S, gy0)) {
          let best = this._hemDepth(S, gy0), bd = (M.bd || (M.bd = new THREE.Vector3())).copy(d), bk = 0;
          for (let k = 1; k <= (H.HALVE | 0) + 1 && best > 0; k++) {
            if (k > (H.HALVE | 0)) d.copy(_v1); else d.lerp(_v1, 0.5).normalize();
            this._hemWrite(S, _q1);
            const e = this._hemDepth(S, gy0);
            if (e < best - 1e-4) { best = e; bd.copy(d); bk = k; }
          }
          d.copy(bd); vv.multiplyScalar(0.5 ** bk); this._hemWrite(S, _q1);
        }
      }
      /* (a side hem the drape has folded into its OWN thigh, which the push cannot always clear in its rounds (the roll,
       *  her knee folded to 44 deg: the left hem 12 mm into the left thigh at k 0.27, rung 4 C1 on the jit2 clock): its
       *  fold is halved back toward the panel's line until it is out, at most HALVE times) */
      else for (let k = 0; k < COAT_HEM.HALVE && this._hemOwn(S); k++) { d.lerp(_v1, 0.5).normalize(); vv.multiplyScalar(0.5); this._hemWrite(S, _q1); }
      /* (what the hem's own turn cannot clear, near its hinge (a shin across the blend: in the roll's push her right shin
       *  went 12-21 mm into the left hem there): the hem is laid straight again, and the whole panel turns out of it about
       *  her hip as one, as before the hem had a joint (the panel's own points with it, so it is not turned into its own
       *  thigh). Its swing starts again from there) */
      const hin = this._hemIn(S, gy0);
      if (CoatSwing.debug) CoatSwing.debug('hem', S.back ? 'back' : 'side', S.s, 'in', hin, 'turn', +d.angleTo(_v1).toFixed(3), 'pushes', M.pushes);
      // (a back hem that cannot clear keeps the least deep of its folds, above)
      if (hin && S.back) M.straight++;
      else if (hin) {
        this._hemRest(M);
        d.copy(_v1); vv.set(0, 0, 0);
        if (!M.u2) {
          const nU = S.u.length, P = M.bone.position;
          M.u2 = new Float64Array(nU + M.u.length); M.f2 = new Float64Array((nU + M.u.length) / 3);
          M.u2.set(S.u); M.f2.set(S.f); M.f2.set(M.f, nU / 3);
          for (let i = 0; i < M.u.length; i += 3) { M.u2[nU + i] = M.u[i] + P.x; M.u2[nU + i + 1] = M.u[i + 1] + P.y; M.u2[nU + i + 2] = M.u[i + 2] + P.z; }
          const c2 = M.c.clone().add(P);
          M.r2 = Math.max(S.r, c2.distanceTo(S.c) + M.r);
        }
        this._sideSolve(S, M.u2, M.f2, S.c, M.r2, gy0, COAT_SIDE.ITER * 2, true);
        S.q.copy(S.bone.quaternion);
        const t = 2 * Math.acos(Math.min(1, Math.abs(S.q.w)));
        if (t > COAT_SIDE.MAX) { S.q.slerp(_qR.identity(), 1 - COAT_SIDE.MAX / t); S.bone.quaternion.copy(S.q); S.bone.updateWorldMatrix(true, false); }
        S.turn = Math.min(t, COAT_SIDE.MAX);
        M.bone.updateWorldMatrix(false, false);
        S.bone.getWorldQuaternion(_q1);
        _v1.copy(M.ax).applyQuaternion(_q1);
        d.copy(_v1);
        // (and the hem turned off the ground about its own hinge, from there: the panel's turn about her hip cannot lift a
        //  hem she lies on)
        this._hemSolve(S, gy, _q1);
        M.straight++;
        if (CoatSwing.debug) CoatSwing.debug('hem', S.s, 'straight: side turn', +S.turn.toFixed(3), 'still in', this._hemIn(S, gy0));
      }
      // (M4 w24, COAT_ROLL_RISE.HEM: in a roll a back hem is not folded up over its panel: while the panel's own line
      //  rises no more than HEM, the hem's rises no more than HEM or the panel's line, the higher; it is brought back toward
      //  the panel's line until it does)
      const RR = COAT_ROLL_RISE, hy = Math.max(RR.HEM, _v1.y);
      if (S.back && roll && RR.on && d.y > hy && this._diving()) {
        _vP.copy(d);
        let a = 0, b = 1;
        for (let i = 0; i < 10; i++) { const m = (a + b) / 2; d.copy(_vP).lerp(_v1, m).normalize(); if (d.y > hy) a = m; else b = m; }
        d.copy(_vP).lerp(_v1, b).normalize(); vv.multiplyScalar(1 - b);
        this._hemWrite(S, _q1);
      }
      // (M4 w24 fix round, COAT_ROLL_RISE.HEM_RATE: in the roll a back hem's line turns in the world at most HEM_RATE rad/s
      //  (what it met laid it straight or halved its fold in one frame: e41aed31 read it rising 1.09 in a frame at k 0.41),
      //  never past its bounds on the panel (_hemClamp): where the panel itself turns fast the hem turns with it
      if (S.back && roll && RR.on && RR.HEM_RATE > 0 && M.dw && this._rolling() && dt <= 0.1) {
        const a = d.angleTo(M.dw), m = RR.HEM_RATE * dt;
        if (a > m) { _vP.copy(d); _q2.setFromUnitVectors(M.dw, _vP); _q3.identity().slerp(_q2, m / a); d.copy(M.dw).applyQuaternion(_q3).normalize(); vv.multiplyScalar(m / a); this._hemClamp(S, _q1); this._hemWrite(S, _q1); }
      }
      // (M4 w25, COAT_ROLL_RISE.HEM_REL, R-M4-103: in the roll a back hem's line is no more than HEM_REL off her hips' own
      //  down (or than its panel's line, the more): past that, folded back or out, the panel's tip stands off her body;
      //  it is brought back toward the panel's line until it is not)
      if (S.back && roll && RR.on && RR.HEM_REL > 0 && this._rolling()) {
        const J = S.J || (S.J = this.joints.find((x) => x.bone === S.bone));
        if (J) {
          J.pelvis.getWorldQuaternion(_q2); _q2.multiply(J.bindQ); _vP.set(0, -1, 0).applyQuaternion(_q2);
          const lim = Math.max(RR.HEM_REL, _v1.angleTo(_vP));
          if (d.angleTo(_vP) > lim + 1e-4) {
            _v3.copy(d);
            let a = 0, b = 1;
            for (let i = 0; i < 10; i++) { const m = (a + b) / 2; d.copy(_v3).lerp(_v1, m).normalize(); if (d.angleTo(_vP) > lim) a = m; else b = m; }
            d.copy(_v3).lerp(_v1, b).normalize(); vv.multiplyScalar(1 - b);
            this._hemWrite(S, _q1);
          }
        }
      }
      (M.dw || (M.dw = new THREE.Vector3())).copy(d);
      M.turn = d.angleTo(_v1);
      (M.dl || (M.dl = new THREE.Vector3())).copy(d).applyQuaternion(_q3.copy(_q1).invert());
    }
  }

  /** (COAT_HEM) M.d held within MAX of the panel's line across her leg and IN_MAX along it (the joint's own frame: x out
   *  to her side, z back); the swing past a bound is dropped. `qP` the panel joint's world turn. */
  _hemClamp(S, qP) {
    const H = COAT_HEM, M = S.hem;
    _q3.copy(qP).invert();
    _v3.copy(M.d).applyQuaternion(_q3);
    const ax = M.ax, along = _v3.dot(ax);
    if (S.back) {
      // (COAT_BACK_HEM: away from her legs (M.n) at most OUT, toward them IN, across its own plane (M.w) SIDE)
      const B = S.H, o = _v3.dot(M.n), w = _v3.dot(M.w);
      if (along <= 0.05) { M.d.copy(ax).applyQuaternion(qP); M.v.set(0, 0, 0); return; }
      const lb = (c, m) => { const a = Math.atan2(c, along); return Math.abs(a) > m ? Math.tan(m) * along * Math.sign(c) : c; };
      const o2 = o >= 0 ? lb(o, B.OUT) : lb(o, B.IN), w2 = lb(w, B.SIDE);
      if (o2 === o && w2 === w) return;
      _v3.copy(ax).multiplyScalar(along).addScaledVector(M.n, o2).addScaledVector(M.w, w2).normalize().applyQuaternion(qP);
      M.d.copy(_v3);
      M.v.set(0, 0, 0);
      return;
    }
    // (the line's frame: ax down the thigh; x and z the joint's own, less their share along ax)
    let x = _v3.x - ax.x * along, z = _v3.z - ax.z * along;
    const lim = (c, m) => { const a = Math.atan2(c, Math.max(1e-6, along)); return Math.abs(a) > m ? Math.tan(m) * Math.max(1e-6, along) * Math.sign(c) : c; };
    if (along <= 0.05) { M.d.copy(ax).applyQuaternion(qP); M.v.set(0, 0, 0); return; }
    // (out: away from her leg, +x on her left; in toward it at most FOLD_IN, where the rigid hem goes into her own thigh)
    const out = S.s ? -1 : 1, x2 = x * out >= 0 ? lim(x, H.MAX) : lim(x, H.FOLD_IN), z2 = lim(z, H.IN_MAX);
    if (x2 === x && z2 === z) return;
    _v3.set(ax.x * along + x2, ax.y * along, ax.z * along + z2).normalize().applyQuaternion(qP);
    M.d.copy(_v3);
    M.v.set(0, 0, 0);
  }

  /** (COAT_HEM) S's hem turned about its hinge out of her legs and, while `gy` > -Infinity, the ground: the same asks as
   *  _sideSolve; the swing into what it met is dropped. `qP` the panel joint's world turn. */
  _hemSolve(S, gy, qP) {
    const H = COAT_HEM, M = S.hem, d = M.d, vv = M.v, caps = S.capW, u = M.u, A = _SA;
    for (let it = 0; it < H.ITER; it++) {
      _mT.multiplyMatrices(_mL, M.bone.matrixWorld);
      const E = _mT.elements, sc = _mT.getMaxScaleOnAxis();
      _v3.copy(M.c).applyMatrix4(_mT);
      let any = _v3.y - M.r * sc < gy;
      for (let c = 0; c < S.nCap && !any; c++) if (segPt(caps, c * 7, _v3.x, _v3.y, _v3.z) < M.r * sc + caps[c * 7 + 6]) any = true;
      if (!any) break;
      _v2.setFromMatrixPosition(M.bone.matrixWorld);
      let wx = 0, wy = 0, wz = 0, m = 0;
      for (let i = 0; i < u.length && m < SIDE_ASK; i += 3) {
        const x = E[0] * u[i] + E[4] * u[i + 1] + E[8] * u[i + 2] + E[12], y = E[1] * u[i] + E[5] * u[i + 1] + E[9] * u[i + 2] + E[13], z = E[2] * u[i] + E[6] * u[i + 1] + E[10] * u[i + 2] + E[14];
        const rx = x - _v2.x, ry = y - _v2.y, rz = z - _v2.z, rl = Math.hypot(rx, ry, rz), fi = M.f[i / 3];
        for (let c = 0; c < S.nCap && m < SIDE_ASK; c++) {
          const o = c * 7, dist = segPt(caps, o, x, y, z), dd = caps[o + 6] - dist;
          if (!(dd > 1e-4) || dist < 1e-6) continue;
          const nx = (x - _SP[0]) / dist, ny = (y - _SP[1]) / dist, nz = (z - _SP[2]) / dist;
          const qx = (ry * nz - rz * ny) * fi, qy = (rz * nx - rx * nz) * fi, qz = (rx * ny - ry * nx) * fi;
          if (Math.hypot(qx, qy, qz) < 0.3 * rl * fi) continue;
          const q = m * 4; A[q] = qx; A[q + 1] = qy; A[q + 2] = qz; A[q + 3] = dd * 1.05; m++;
        }
        const dg = gy - y;
        if (dg > 1e-4 && m < SIDE_ASK) {
          const qx = -rz * fi, qz = rx * fi;
          if (Math.hypot(qx, qz) >= 0.3 * rl * fi) { const q = m * 4; A[q] = qx; A[q + 1] = 0; A[q + 2] = qz; A[q + 3] = dg * 1.05; m++; }
        }
      }
      if (!m) break;
      for (let pass = 0; pass < 4; pass++) {
        for (let k = 0; k < m; k++) {
          const q = k * 4, qx = A[q], qy = A[q + 1], qz = A[q + 2], need = A[q + 3] - (qx * wx + qy * wy + qz * wz);
          if (need <= 0) continue;
          const f = need / (qx * qx + qy * qy + qz * qz);
          wx += qx * f; wy += qy * f; wz += qz * f;
        }
      }
      _v3.set(wx, wy, wz);
      const ang = _v3.length();
      if (ang < 1e-6) break;
      // (the hem's line turned by it; the swing into what it met is dropped)
      _q2.setFromAxisAngle(_v3.multiplyScalar(1 / ang), ang);
      _v2.copy(d); d.applyQuaternion(_q2).normalize();
      _v2.sub(d).multiplyScalar(-1);
      const vin = vv.dot(_v2) / Math.max(1e-9, _v2.lengthSq());
      if (vin < 0) vv.addScaledVector(_v2, -vin);
      M.pushes++;
      this._hemWrite(S, qP);
    }
  }

  /** (COAT_HEM) is a point of S's hem still inside one of its capsules (less its own thigh) or, while `gy` > -Infinity,
   *  under the ground? */
  _hemIn(S, gy) {
    const M = S.hem, caps = S.capW, u = M.u;
    _mT.multiplyMatrices(_mL, M.bone.matrixWorld);
    const E = _mT.elements, sc = _mT.getMaxScaleOnAxis();
    _v3.copy(M.c).applyMatrix4(_mT);
    let near = false;
    for (let c = 0; c < S.nIn && !near; c++) if (segPt(caps, c * 7, _v3.x, _v3.y, _v3.z) < M.r * sc + caps[c * 7 + 6]) near = true;
    if (!near && !(_v3.y - M.r * sc < gy)) return false;
    for (let i = 0; i < u.length; i += 3) {
      const x = E[0] * u[i] + E[4] * u[i + 1] + E[8] * u[i + 2] + E[12], y = E[1] * u[i] + E[5] * u[i + 1] + E[9] * u[i + 2] + E[13], z = E[2] * u[i] + E[6] * u[i + 1] + E[10] * u[i + 2] + E[14];
      if (gy - y > 1e-3) return true;
      for (let c = 0; c < S.nIn; c++) if (caps[c * 7 + 6] - segPt(caps, c * 7, x, y, z) > COAT_SIDE.GAP) return true;
    }
    return false;
  }

  /** (COAT_BACK_HEM) how deep S's hem is at most: under the ground `gy` or inside one of its capsules past GAP (m, 0 clear) */
  _hemDepth(S, gy) {
    const M = S.hem, caps = S.capW, u = M.u;
    _mT.multiplyMatrices(_mL, M.bone.matrixWorld);
    const E = _mT.elements;
    let m = 0;
    for (let i = 0; i < u.length; i += 3) {
      const x = E[0] * u[i] + E[4] * u[i + 1] + E[8] * u[i + 2] + E[12], y = E[1] * u[i] + E[5] * u[i + 1] + E[9] * u[i + 2] + E[13], z = E[2] * u[i] + E[6] * u[i + 1] + E[10] * u[i + 2] + E[14];
      if (gy - y > m) m = gy - y;
      for (let c = 0; c < S.nIn; c++) { const e = caps[c * 7 + 6] - COAT_SIDE.GAP - segPt(caps, c * 7, x, y, z); if (e > m) m = e; }
    }
    return m;
  }

  /** (COAT_HEM) is a point of side hem S more than GAP inside its own thigh's capsule (the last of S.caps)? */
  _hemOwn(S) {
    const M = S.hem, caps = S.capW, u = M.u, c = (S.caps.length - 1) * 7;
    if (c < 0) return false;
    _mT.multiplyMatrices(_mL, M.bone.matrixWorld);
    const E = _mT.elements;
    for (let i = 0; i < u.length; i += 3) {
      const x = E[0] * u[i] + E[4] * u[i + 1] + E[8] * u[i + 2] + E[12], y = E[1] * u[i] + E[5] * u[i + 1] + E[9] * u[i + 2] + E[13], z = E[2] * u[i] + E[6] * u[i + 1] + E[10] * u[i + 2] + E[14];
      if (caps[c + 6] - segPt(caps, c, x, y, z) > COAT_SIDE.GAP) return true;
    }
    return false;
  }

  /** (COAT_HEM) the hem's joint at its bind place and turn (its hinge where the panel holds it) */
  _hemRest(M) {
    M.bone.quaternion.identity(); M.bone.position.copy(M.p0b); M.bone.updateWorldMatrix(false, false);
  }

  /** (COAT_HEM) the hem's joint turned so its line runs along M.d (world); `qP` the panel joint's world turn. */
  _hemWrite(S, qP) {
    const M = S.hem;
    _v3.copy(M.d).applyQuaternion(_q3.copy(qP).invert());
    M.bone.quaternion.setFromUnitVectors(M.ax, _v3.normalize());
    /* (COAT_HEM.EDGE: a turn across the panel's own plane bends the hem about the edge it swings away from, so that edge
     *  keeps its length and the cloth on the other side gathers (a turn about the middle stretched one edge: rung 4 C3);
     *  a turn out of the plane is about the hinge's line, which runs through both) */
    const e = (S.H || COAT_HEM).EDGE * (_v3.dot(M.w) > 0 ? M.wMin : M.wMax);
    _vP.copy(M.w).multiplyScalar(e);
    M.bone.position.copy(M.p0b).add(_vP).sub(_vP.applyQuaternion(M.bone.quaternion));
    M.bone.updateWorldMatrix(false, false);
  }

  /** (COAT_ARMS) a free hand that hangs inside a side panel is turned out of it at the shoulder. After _sideHold. */
  _armHold(dt) {
    const C = COAT_ARMS, own = this.own;
    if (!C.on || !this.arms?.length || !this.sides?.length || !own) return;
    const pl = this.player, an = pl.animator, hi = an?.handlingInfo ? an.handlingInfo() : null, ml = an?.melee;
    const busy = !!(pl.aiming || pl.mantling || pl.sliding || pl.dodging || pl.riding || pl.grounded === false || (an?._srW ?? 0) > 0.02 || pl.ctx?.combat?.weaponDrawn || ml?._lc?.on || ml?._rd || (hi && (hi.bow.owner !== 'carry' || hi.bow.mode || hi.lance.owner !== 'carry' || hi.gaff.owner !== 'carry' || hi.gaff.mode)));
    _mL.copy(own.matrixWorld).multiply(own.bindMatrixInverse);
    for (const A of this.arms) {
      const free = !busy && !(A.s === 'r' && (an?._ali?.w ?? 0) > 0.01);
      // (the target: the turn out of the panels on this pose, or none)
      _v3.set(0, 0, 0);
      if (free) {
        A.H.updateWorldMatrix(true, false); A.M.updateWorldMatrix(false, false); A.T.updateWorldMatrix(true, false);
        const W = _AW;
        _v1.setFromMatrixPosition(A.E.matrixWorld); W[0] = _v1.x; W[1] = _v1.y; W[2] = _v1.z;
        _v1.setFromMatrixPosition(A.H.matrixWorld); W[3] = _v1.x; W[4] = _v1.y; W[5] = _v1.z; W[6] = _v1.x; W[7] = _v1.y; W[8] = _v1.z;
        _v1.setFromMatrixPosition(A.M.matrixWorld); W[9] = _v1.x; W[10] = _v1.y; W[11] = _v1.z;
        _v2.setFromMatrixPosition(A.T.matrixWorld);
        if (W[4] < _v2.y + C.LO) {
          let deep = C.KEEP, px = 0, py = 0, pz = 0, cx = 0, cy = 0, cz = 0;
          for (const S of this.sides) {
            _mT.multiplyMatrices(_mL, S.bone.matrixWorld);
            const E = _mT.elements, u = S.u;
            for (let i = 0; i < u.length; i += 3) {
              const x = E[0] * u[i] + E[4] * u[i + 1] + E[8] * u[i + 2] + E[12], y = E[1] * u[i] + E[5] * u[i + 1] + E[9] * u[i + 2] + E[13], z = E[2] * u[i] + E[6] * u[i + 1] + E[10] * u[i + 2] + E[14];
              for (let k = 0; k < 2; k++) {
                const d = (k ? C.HAND : C.ARM) - segPt(W, k * 6, x, y, z);
                if (d > deep) { deep = d; px = x; py = y; pz = z; cx = _SP[0]; cy = _SP[1]; cz = _SP[2]; }
              }
            }
          }
          if (deep > C.KEEP) {
            // (out: from the panel's point to the arm's line; the lever: from the shoulder to there)
            let nx = cx - px, ny = cy - py, nz = cz - pz;
            const nl = Math.hypot(nx, ny, nz);
            if (nl > 1e-6) {
              nx /= nl; ny /= nl; nz /= nl;
              _v1.setFromMatrixPosition(A.U.matrixWorld);
              const rx = cx - _v1.x, ry = cy - _v1.y, rz = cz - _v1.z;
              const ax = ry * nz - rz * ny, ay = rz * nx - rx * nz, az = rx * ny - ry * nx, al = Math.hypot(ax, ay, az);
              if (al > 0.05) { const ang = Math.min(C.MAX, (deep - C.KEEP) / al); _v3.set(ax / al * ang, ay / al * ang, az / al * ang); }
            }
          }
        }
      }
      // (eased toward it)
      const rate = !free ? C.RISE : _v3.lengthSq() > A.w.lengthSq() ? C.RISE : C.FALL;
      A.w.lerp(_v3, 1 - Math.exp(-rate * dt));
      const ang = A.w.length();
      A.push = ang;
      if (ang < 1e-5) continue;
      // (the turn, world, onto the upper arm: local = P^-1 q P local)
      _q1.setFromAxisAngle(_v2.copy(A.w).multiplyScalar(1 / ang), ang);
      A.U.parent.getWorldQuaternion(_q2);
      _q3.copy(_q2).invert().multiply(_q1).multiply(_q2);
      A.U.quaternion.premultiply(_q3);
      A.U.updateWorldMatrix(false, true);
    }
  }

  /**
   * This frame's kit capsules (world: each one's two ends and its radius, held in `this._capW`); the pieces out of the kit
   * (in her hand: the kit's hidden bits) have none. Returns how many.
   */
  _kitFrame() {
    this._nKitP = 0;
    if (!this.kitOk) return 0;
    if (!this._capW) this._capW = new Float64Array(KIT_MAX * 7);
    const kit = this.player.hero?.kit, caps = kit?.attached ? this._kitCaps(kit) : null;
    const n = caps?.length ? this._kitPieces(kit, caps) : 0;
    this._nKitP = n;
    this._nLeg0 = this._groundCap(n);
    return this._legCaps(this._nLeg0);
  }

  /** (COAT_LEGS) her thighs and shins as capsules after the `n` already in `this._capW`; returns the new count. */
  _legCaps(n) {
    const L = COAT_LEGS, W = this._capW;
    if (!L.on) return n;
    for (const J of this.joints) {
      for (let s = 0; s < 2 && n < KIT_MAX; s++) {
        const a = s ? J.calf : J.thigh, b = s ? J.foot : J.calf, r = s ? L.SHIN : L.THIGH;
        b.updateWorldMatrix(true, false);
        _v1.setFromMatrixPosition(a.matrixWorld); _v2.setFromMatrixPosition(b.matrixWorld).sub(_v1);
        const o = n * 7;
        W[o] = _v1.x + _v2.x * L.T0; W[o + 1] = _v1.y + _v2.y * L.T0; W[o + 2] = _v1.z + _v2.z * L.T0;
        W[o + 3] = _v1.x + _v2.x * L.T1; W[o + 4] = _v1.y + _v2.y * L.T1; W[o + 5] = _v1.z + _v2.z * L.T1; W[o + 6] = r;
        n++;
      }
    }
    return n;
  }

  /** The kit pieces' capsules (world) into `this._capW`; returns how many. */
  _kitPieces(kit, caps) {
    const m = this._capMesh, hid = kit.hidden | 0, pel = this.joints[0].pelvis;
    if (!this._capW) this._capW = new Float64Array(KIT_MAX * 7);
    const W = this._capW;
    m.updateWorldMatrix(true, false);
    _mL.copy(m.matrixWorld).multiply(m.bindMatrixInverse);
    let n = 0, last = null;
    for (const c of caps) {
      if (hid & c.bit) continue;
      if (c.bone !== last) { freshBelow(c.bone, pel); _mT.multiplyMatrices(_mL, c.bone.matrixWorld); last = c.bone; }
      _v1.copy(c.a).applyMatrix4(_mT); _v2.copy(c.b).applyMatrix4(_mT);
      const o = n * 7;
      W[o] = _v1.x; W[o + 1] = _v1.y; W[o + 2] = _v1.z; W[o + 3] = _v2.x; W[o + 4] = _v2.y; W[o + 5] = _v2.z; W[o + 6] = c.r * _mT.getMaxScaleOnAxis();
      n++;
    }
    return n;
  }

  /** (M4 w0e) the ground's capsule after the `n` already in `this._capW` while she rolls; returns the new count. */
  _groundCap(n) {
    const W = this._capW;
    /* (M4 w0e, the roll: while she rolls the ground is one more capsule, a wide one (GROUND_R) lying under her along her
     *  heading, its top on the ground under her feet, so a panel on the ground side turns up off it instead of hanging
     *  0.07 m into the ground as she sits on her hip) */
    const pl = this.player, roll = pl.animator?._srW;
    if (roll > 0.02 && n < KIT_MAX && pl.position) {
      const o = n * 7, R = GROUND_R, sx = Math.sin(pl.heading || 0) * 2, sz = Math.cos(pl.heading || 0) * 2, y = pl.position.y - R;
      W[o] = pl.position.x - sx; W[o + 1] = y; W[o + 2] = pl.position.z - sz; W[o + 3] = pl.position.x + sx; W[o + 4] = y; W[o + 5] = pl.position.z + sz; W[o + 6] = R;
      n++;
    }
    return n;
  }

  /**
   * Turn back panel J out of the kit's capsules: if any of its vertices is nearer one than KIT_GAP, a few Newton steps on
   * the nearest (both angles, the out angle costing Q_COST times more), never under the thigh's floors or past the most.
   */
  _kitHold(J, nCap, C) {
    const K = J.kit, own = this.own;
    // the panel's frame at no swing (world): H = (mesh) * pelvis * (the joint's bind place and turn)
    K.L0.compose(J.bindPos, J.bindQ, J.bone.scale);
    _mL.copy(own.matrixWorld).multiply(own.bindMatrixInverse);
    _mH.multiplyMatrices(_mL, J.pelvis.matrixWorld).multiply(K.L0);
    _mHi.copy(_mH).invert();
    const sH = _mH.getMaxScaleOnAxis(), gap0 = COAT_KIT.KIT_GAP / sH;
    K.gap0 = gap0;
    // the capsules into that frame
    const W = this._capW, E = _mHi.elements;
    for (let c = 0; c < nCap; c++) {
      const o = c * 7;
      for (let e = 0; e < 6; e += 3) {
        const x = W[o + e], y = W[o + e + 1], z = W[o + e + 2];
        _CAP[o + e] = E[0] * x + E[4] * y + E[8] * z + E[12]; _CAP[o + e + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; _CAP[o + e + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
      }
      _CAP[o + 6] = W[o + 6] / sH;
    }
    // (still far from the kit since the last full read: skip it, at most SKIP frames, while the room left can't be used up)
    // (COAT_ROLL_RISE: never skipped in the roll, where _rollRise reads the gap of this frame's full read)
    if (K.ref && K.refN === nCap && K.skip < COAT_KIT.SKIP && !(COAT_ROLL_RISE.on && this.player.animator?._srW > COAT_ROLL_RISE.W0 && this._rolling())) {
      let mv = 0;
      const RF = K.ref;
      for (let e = 0; e < nCap * 7; e++) { const d = Math.abs(_CAP[e] - RF[e]); if (d > mv) mv = d; }
      // (COAT_RIDE: and the ride's own turn since then)
      const dR = 2 * Math.acos(Math.min(1, Math.abs(J.rideJ[0].dot(K.refR))));
      const close = mv * 1.75 + (Math.abs(J.P[0] - K.refP) + Math.abs(J.Q[0] - K.refQ) + dR) * (K.rmax + 0.1 / sH) + (K.skip + 1) * COAT_KIT.DRIFT / sH;
      if (K.refGap - close > 2 * gap0) { K.skip++; K.skips++; K.moved = 0; return; }
    }
    K.reads++;
    // the rest of each blended vertex's skin (pelvis, thigh, spine), in that frame; and how far from the pivot the panel
    // reaches (the pelvis is fresh: update() brought it up to date; its children need only their own step)
    for (let b = 0; b < K.bones.length; b++) { if (K.bones[b] !== J.pelvis) K.bones[b].updateWorldMatrix(K.bones[b].parent !== J.pelvis, false); K.M[b].multiplyMatrices(_mHi, _mL).multiply(K.bones[b].matrixWorld).multiply(own.skeleton.boneInverses[K.boneIx[b]]); }
    const u = K.u, w = K.w, ob = K.ob, ow = K.ow, bv = K.bv, O = K.o, BL = K.blend;
    let reach = K.rmax;
    for (let j = 0; j < BL.length; j++) {
      const i = BL[j];
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const b = ob[i * 3 + k];
        if (b < 0) continue;
        const M = K.M[b].elements, wt = ow[i * 3 + k], X = bv[i * 3], Y = bv[i * 3 + 1], Z = bv[i * 3 + 2];
        x += wt * (M[0] * X + M[4] * Y + M[8] * Z + M[12]); y += wt * (M[1] * X + M[5] * Y + M[9] * Z + M[13]); z += wt * (M[2] * X + M[6] * Y + M[10] * Z + M[14]);
      }
      O[i * 3] = x; O[i * 3 + 1] = y; O[i * 3 + 2] = z;
      const wh = w[i * 3] + w[i * 3 + 1] + w[i * 3 + 2], r = wh * Math.sqrt(u[i * 3] ** 2 + u[i * 3 + 1] ** 2 + u[i * 3 + 2] ** 2) + Math.sqrt(x * x + y * y + z * z);
      if (r > reach) reach = r;
    }
    // (no capsule within the panel's reach of the pivot: nothing to do)
    let any = 0;
    for (let c = 0; c < nCap; c++) { const o = c * 7; _capOn[c] = segPt0(_CAP, o) - _CAP[o + 6] < reach + gap0 + 0.05 / sH ? 1 : 0; any |= _capOn[c]; }
    if (!any) { K.gap = 1; K.moved = 0; this._kitRef(K, nCap, COAT_KIT.FAR / sH, J); return; }
    const p0 = J.P[0], q0 = J.Q[0];
    // (M4 w8: in a roll, on the ground, the floors give way to it; see ROLL_GROUND)
    const an = this.player.animator, rk = an?._srK, rg = an?._srW > 0 && rk != null ? Math.min(1, an._srW) * groundWin(rk) : 0;
    const pLo = Math.min(p0, Math.max(0, J.pushP * COAT_KIT.FLOOR * (1 - ROLL_FLOOR_P * rg))), qLo = Math.min(q0, Math.max(0, J.pushQ * COAT_KIT.FLOOR * (1 - rg))), QC2 = COAT_KIT.Q_COST * COAT_KIT.Q_COST, qHi = C.Q_MAX + COAT_KIT.Q_OVER;
    // (M4 w8 / w0g: while she rolls a panel may turn ROLL_TURN times as far a frame: her thigh swings it fast there)
    let rw = an?._srW; if (!(rw > 0)) rw = 0; else if (rw > 1) rw = 1;
    const T0 = COAT_KIT.TURN * (1 + (ROLL_TURN - 1) * rw);
    let bestG, bp, bq, bestC;
    const solve = (T) => {
      let p = p0, q = q0, g = this._kitGap(J, p, q, nCap, gap0);
      bestG = g; bp = p; bq = q; bestC = _G[5];
      for (let it = 0; it < COAT_KIT.KIT_ITER && g < gap0; it++) {
        // the nearest contact's rate of change with each angle: n . (d pos / d angle), from its vertex's own shares
        const jac = this._kitJac(J, p, q);
        const need = gap0 * 1.15 - g, den = jac[0] * jac[0] + jac[1] * jac[1] / QC2;
        if (CoatSwing.debug) CoatSwing.debug(J.bone.name, 'cap', _G[5], 'of', nCap, 'soft', this._soft, it, +(g * sH).toFixed(4), +jac[0].toFixed(4), +jac[1].toFixed(4), +p.toFixed(3), +q.toFixed(3), +pLo.toFixed(3), +qLo.toFixed(3));
        if (!(den > 1e-10)) break;
        let dp = need * jac[0] / den, dq = need * jac[1] / QC2 / den;
        // (a step at most 0.25 rad: the nearest point changes as it turns)
        const st = Math.max(Math.abs(dp), Math.abs(dq));
        if (st > 0.25) { dp *= 0.25 / st; dq *= 0.25 / st; }
        let np = Math.min(C.A_MAX, Math.max(pLo, p + dp)), nq = Math.min(qHi, Math.max(qLo, q + dq));
        // (an angle held at its bound: the other takes what is left)
        if (np !== p + dp && Math.abs(jac[1]) > 1e-5) nq = Math.min(qHi, Math.max(qLo, q + (need - jac[0] * (np - p)) / jac[1]));
        else if (nq !== q + dq && Math.abs(jac[0]) > 1e-5) np = Math.min(C.A_MAX, Math.max(pLo, p + (need - jac[1] * (nq - q)) / jac[0]));
        // (never more than T from where the swing left it this frame)
        np = Math.min(p0 + T, Math.max(p0 - T, np)); nq = Math.min(q0 + T, Math.max(q0 - T, nq));
        np = Math.min(C.A_MAX, Math.max(Math.min(pLo, p0), np)); nq = Math.min(qHi, Math.max(Math.min(qLo, q0), nq));
        if (np === p && nq === q) break;
        p = np; q = nq;
        g = this._kitGap(J, p, q, nCap, gap0);
        if (g > bestG) { bestG = g; bp = p; bq = q; bestC = _G[5]; }
      }
    };
    this._soft = 0;
    solve(T0);
    /* (M4 w23, rung 4 C1: her legs before the kit) a panel left INSIDE one of her legs (the kit's capsules held it there:
     *  in a jump's landing her left thigh swung 0.8 rad back into the left back panel's seat band, with the stowed lance's
     *  butt right behind it, and the hold, weighing both alike, stopped 10 mm inside the thigh) is solved again with the
     *  kit's capsules LEG_SOFT m thinner and LEG_TURN times the turn a frame: cloth pushed by a leg gives way to it and
     *  presses on the kit, which the kit check then clears (kitClear.js reads the coat as free cloth) */
    if (bestG < 0 && bestC >= this._nLeg0 && COAT_LEGS.LEG_SOFT > 0) {
      this._soft = COAT_LEGS.LEG_SOFT;
      solve(T0 * COAT_LEGS.LEG_TURN);
      this._soft = 0;
      if (bp !== p0 || bq !== q0) bestG = this._kitGap(J, bp, bq, nCap, gap0);
    }
    K.gap = bestG * sH;
    K.moved = Math.abs(bp - p0) + Math.abs(bq - q0);
    // (a full read: what the next frames measure their skip against. Nothing nearer than FAR reads as FAR)
    this._kitRef(K, nCap, Math.min(bestG, COAT_KIT.FAR / sH), J, bp, bq);
    if (bp !== p0) { J.P[0] = bp; if ((bp < p0 && J.P[1] > 0) || (bp > p0 && J.P[1] < 0)) J.P[1] = 0; }
    if (bq !== q0) { J.Q[0] = bq; if ((bq < q0 && J.Q[1] > 0) || (bq > q0 && J.Q[1] < 0)) J.Q[1] = 0; }
  }

  /** Keep this frame's capsules, the panel's angles and the room it has, for the next frames' skip. */
  _kitRef(K, nCap, gap, J, p = J.P[0], q = J.Q[0]) {
    if (!K.ref) K.ref = new Float64Array(KIT_MAX * 7);
    K.ref.set(_CAP.subarray(0, nCap * 7)); K.refN = nCap; K.refGap = gap; K.refP = p; K.refQ = q; K.skip = 0;
    (K.refR || (K.refR = new THREE.Quaternion())).copy(J.rideJ[0]);
  }

  /** The three turns (the joint's whole hang, and its steps' thirds) for angles p, q, into _R. */
  _kitRot(J, p, q) {
    const sd = J.side;
    for (let k = 0; k < 3; k++) {
      const f = k === 0 ? 1 : k === 1 ? 1 / 3 : 2 / 3, a = p * f, b = q * f, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b) * sd;
      // Rq (about z by sd*b) times Rp (about x by a)
      const o = k * 9;
      const r0 = cb, r1 = -sb * ca, r2 = sb * sa, r3 = sb, r4 = cb * ca, r5 = -cb * sa, r6 = 0, r7 = sa, r8 = ca;
      // (COAT_RIDE) the share's ride before it: R = M Rq Rp
      const M = J.rideM;
      for (let i = 0; i < 3; i++) {
        const m0 = M[o + i * 3], m1 = M[o + i * 3 + 1], m2 = M[o + i * 3 + 2];
        _R[o + i * 3] = m0 * r0 + m1 * r3 + m2 * r6; _R[o + i * 3 + 1] = m0 * r1 + m1 * r4 + m2 * r7; _R[o + i * 3 + 2] = m0 * r2 + m1 * r5 + m2 * r8;
      }
    }
  }

  /** The panel's nearest approach to the capsules at angles p, q (panel frame units); the contact into _G. */
  _kitGap(J, p, q, nCap, gap0) {
    const K = J.kit, u = K.u, w = K.w, O = K.o, BL = K.blend, far = gap0 * COAT_KIT.FAR / COAT_KIT.KIT_GAP, soft = gap0 * (this._soft || 0) / COAT_KIT.KIT_GAP;
    this._kitRot(J, p, q);
    let best = Infinity;
    _G[0] = Infinity;
    // the blended vertices, posed once (into K.bp), and their box
    const BP = K.bp, nb = BL.length;
    let bx0 = Infinity, by0 = Infinity, bz0 = Infinity, bx1 = -Infinity, by1 = -Infinity, bz1 = -Infinity;
    for (let j = 0; j < nb; j++) {
      const i = BL[j], X = u[i * 3], Y = u[i * 3 + 1], Z = u[i * 3 + 2];
      let x = O[i * 3], y = O[i * 3 + 1], z = O[i * 3 + 2];
      for (let k = 0; k < 3; k++) {
        const wt = w[i * 3 + k];
        if (!wt) continue;
        const m = k * 9;
        x += wt * (_R[m] * X + _R[m + 1] * Y + _R[m + 2] * Z); y += wt * (_R[m + 3] * X + _R[m + 4] * Y + _R[m + 5] * Z); z += wt * (_R[m + 6] * X + _R[m + 7] * Y + _R[m + 8] * Z);
      }
      BP[j * 3] = x; BP[j * 3 + 1] = y; BP[j * 3 + 2] = z;
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z;
    }
    for (let c = 0; c < nCap; c++) {
      if (!_capOn[c]) continue;
      const o = c * 7, r = _CAP[o + 6] - (c < this._nLeg0 ? soft : 0), R2 = r + far;
      // the blended vertices
      {
        const ax = _CAP[o], ay = _CAP[o + 1], az = _CAP[o + 2], dx = _CAP[o + 3] - ax, dy = _CAP[o + 4] - ay, dz = _CAP[o + 5] - az, l2 = dx * dx + dy * dy + dz * dz || 1e-12;
        const cx0 = Math.min(ax, ax + dx) - R2, cx1 = Math.max(ax, ax + dx) + R2, cy0 = Math.min(ay, ay + dy) - R2, cy1 = Math.max(ay, ay + dy) + R2, cz0 = Math.min(az, az + dz) - R2, cz1 = Math.max(az, az + dz) + R2;
        if (!(cx1 < bx0 || cx0 > bx1 || cy1 < by0 || cy0 > by1 || cz1 < bz0 || cz0 > bz1)) for (let j = 0; j < nb; j++) {
          const i = BL[j], x = BP[j * 3], y = BP[j * 3 + 1], z = BP[j * 3 + 2];
          if (x < cx0 || x > cx1 || y < cy0 || y > cy1 || z < cz0 || z > cz1) continue;
          let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = x - ax - dx * t, ey = y - ay - dy * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez), gg = d - r;
          if (gg < best) { best = gg; _G[0] = gg; _G[1] = i; _G[5] = c; _G[2] = d > 1e-9 ? ex / d : 0; _G[3] = d > 1e-9 ? ey / d : 0; _G[4] = d > 1e-9 ? ez / d : 1; }
        }
      }
      // the rigid ones: the capsule taken back through each share's turn into the grid's frame (a turn keeps distances)
      for (let k = 0; k < 3; k++) {
        const G = K.grids[k];
        if (!G) continue;
        const m = k * 9;
        // R^T a, R^T b
        const A0 = _CAP[o], A1 = _CAP[o + 1], A2 = _CAP[o + 2], B0 = _CAP[o + 3], B1 = _CAP[o + 4], B2 = _CAP[o + 5];
        const ax = _R[m] * A0 + _R[m + 3] * A1 + _R[m + 6] * A2, ay = _R[m + 1] * A0 + _R[m + 4] * A1 + _R[m + 7] * A2, az = _R[m + 2] * A0 + _R[m + 5] * A1 + _R[m + 8] * A2;
        const bx = _R[m] * B0 + _R[m + 3] * B1 + _R[m + 6] * B2, by = _R[m + 1] * B0 + _R[m + 4] * B1 + _R[m + 7] * B2, bz = _R[m + 2] * B0 + _R[m + 5] * B1 + _R[m + 8] * B2;
        const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R2 - G.x0) / G.cs)), i1 = Math.min(G.nx - 1, Math.floor((Math.max(ax, bx) + R2 - G.x0) / G.cs));
        const j0 = Math.max(0, Math.floor((Math.min(ay, by) - R2 - G.y0) / G.cs)), j1 = Math.min(G.ny - 1, Math.floor((Math.max(ay, by) + R2 - G.y0) / G.cs));
        const k0 = Math.max(0, Math.floor((Math.min(az, bz) - R2 - G.z0) / G.cs)), k1 = Math.min(G.nz - 1, Math.floor((Math.max(az, bz) + R2 - G.z0) / G.cs));
        if (i0 > i1 || j0 > j1 || k0 > k1) continue;
        const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1e-12;
        for (let kk = k0; kk <= k1; kk++) for (let jj = j0; jj <= j1; jj++) {
          const row = G.nx * (jj + G.ny * kk);
          for (let t0 = G.start[row + i0], t1 = G.start[row + i1 + 1], e = t0; e < t1; e++) {
            const i = G.item[e], x = u[i * 3], y = u[i * 3 + 1], z = u[i * 3 + 2];
            let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const ex = x - ax - dx * t, ey = y - ay - dy * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez), gg = d - r;
            if (gg < best) {
              best = gg; _G[0] = gg; _G[1] = i; _G[5] = c;
              // (the normal back out into the panel's frame: R n)
              const nx = d > 1e-9 ? ex / d : 0, ny = d > 1e-9 ? ey / d : 0, nz = d > 1e-9 ? ez / d : 1;
              _G[2] = _R[m] * nx + _R[m + 1] * ny + _R[m + 2] * nz; _G[3] = _R[m + 3] * nx + _R[m + 4] * ny + _R[m + 5] * nz; _G[4] = _R[m + 6] * nx + _R[m + 7] * ny + _R[m + 8] * nz;
            }
          }
        }
      }
    }
    return best;
  }

  /** At the contact in _G: how its gap changes with p and with q (n . d pos / d angle), from the turns in _R. */
  _kitJac(J, p, q) {
    const K = J.kit, i = _G[1], u = K.u, w = K.w, nx = _G[2], ny = _G[3], nz = _G[4], sd = J.side;
    const X = u[i * 3], Y = u[i * 3 + 1], Z = u[i * 3 + 2];
    let jp = 0, jq = 0;
    for (let k = 0; k < 3; k++) {
      const wt = w[i * 3 + k];
      if (!wt) continue;
      const f = k === 0 ? 1 : k === 1 ? 1 / 3 : 2 / 3, o = k * 9;
      const rx = _R[o] * X + _R[o + 1] * Y + _R[o + 2] * Z, ry = _R[o + 3] * X + _R[o + 4] * Y + _R[o + 5] * Z, rz = _R[o + 6] * X + _R[o + 7] * Y + _R[o + 8] * Z;
      // d/dp: about R's x axis (its first column); d/dq: about the ride's z (its third column; z with no ride) by sd
      const ax = _R[o], ay = _R[o + 3], az = _R[o + 6];
      const tx = ay * rz - az * ry, ty = az * rx - ax * rz, tz = ax * ry - ay * rx;
      jp += wt * f * (nx * tx + ny * ty + nz * tz);
      const M = J.rideM, zx = M[o + 2], zy = M[o + 5], zz = M[o + 8];
      jq += wt * f * sd * (nx * (zy * rz - zz * ry) + ny * (zz * rx - zx * rz) + nz * (zx * ry - zy * rx));
    }
    _J2[0] = jp; _J2[1] = jq;
    return _J2;
  }

  /** (COAT_RIDE) the thigh's turn on the pelvis since the reference (J.qRef, followed by 1 - `still` a frame, as the
   *  floors J.refP, J.refQ), times its weight J.rideW (`still`, less as that turn grows from A0 to A1 rad), taken into
   *  the joint's own bind frame, and each share's part of it (J.rideJ, J.rideM: the joint all of it, its steps 1/3 and
   *  2/3, as they share the hang, so the seat band between them and her pelvis bends and does not stretch). */
  _rideOf(J, still, pushP, pushQ) {
    J.thigh.getWorldQuaternion(_q2); J.pelvis.getWorldQuaternion(_q3);
    _q2.premultiply(_q3.invert());
    const f = 1 - still;
    if (!J.qRef) { J.qRef = _q2.clone(); J.refP = pushP; J.refQ = pushQ; }
    else if (f > 0) { J.qRef.slerp(_q2, f); J.refP += (pushP - J.refP) * f; J.refQ += (pushQ - J.refQ) * f; }
    _q3.copy(J.qRef).invert();
    _q2.multiply(_q3);
    if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
    const ang = 2 * Math.acos(Math.min(1, _q2.w)), C = COAT_RIDE;
    const w = still > 0 ? still * (1 - smooth01((ang - C.A0) / (C.A1 - C.A0))) : 0;
    J.rideW = w;
    // (in the joint's frame: bindQ^-1 D bindQ, so bindQ * that = D * bindQ)
    _q3.identity().slerp(_q2, w);
    _qR.copy(J.bindQ).invert().multiply(_q3).multiply(J.bindQ);
    for (let k = 0; k < 3; k++) {
      const q = J.rideJ[k].identity().slerp(_qR, J.kShares ? J.kShares[k] : k === 0 ? 1 : k === 1 ? 1 / 3 : 2 / 3);
      const x = q.x, y = q.y, z = q.z, ww = q.w, M = J.rideM, o = k * 9;
      M[o] = 1 - 2 * (y * y + z * z); M[o + 1] = 2 * (x * y - z * ww); M[o + 2] = 2 * (x * z + y * ww);
      M[o + 3] = 2 * (x * y + z * ww); M[o + 4] = 1 - 2 * (x * x + z * z); M[o + 5] = 2 * (y * z - x * ww);
      M[o + 6] = 2 * (x * z - y * ww); M[o + 7] = 2 * (y * z + x * ww); M[o + 8] = 1 - 2 * (x * x + y * y);
    }
  }

  /** (COAT_ROLL_RISE) is she in the roll's dive, before she is on the ground (its k under ROLL_GROUND's first)? On the
   *  ground the panels and hems turn up off it (_groundCap, _hemSolve) and are not brought down */
  _diving() { const k = this.player.animator?._srK; return k != null && k < ROLL_GROUND[0]; }

  /** (COAT_ROLL_RISE) the rise in the world (y of the unit line) of panel J's line at angles p, q */
  _riseAt(J, p, q) {
    this._kitRot(J, p, q);
    // (the joint's line down, (0, -1, 0) in its frame, turned by the hang; then into the world by the pelvis and bindQ)
    _v3.set(-_R[1], -_R[4], -_R[7]);
    return _v3.applyQuaternion(_qR.copy(this._qPel).multiply(J.bindQ)).y;
  }

  /** (COAT_ROLL_RISE) is she in the roll, before she is up again (its k under END)? */
  _rolling() { const k = this.player.animator?._srK; return k != null && k < COAT_ROLL_RISE.END; }

  /** (COAT_ROLL_RISE) panel J in the roll: a heavy panel is not turned up by the kit hold, nor swung up faster than her
   *  hips carry it. Its line's rise in the world is held to RISE, or to what it rose last frame plus RATE a second: its
   *  back angle moved to the nearest one, at most STEP rad a frame from where it was drawn last frame, from its plain hang
   *  (0) to the most back, whose line rises no more (else the one of the lowest line in reach), never into her legs or
   *  the ground (its gap to them no less than it was, or KIT_GAP). The kit's own capsules are left out: what the panel
   *  meets of the stowed kit is the kit's to clear (kitClear.js reads the coat as free cloth), as e41aed31's dive. */
  _rollRise(J, nCap, dt) {
    const RR = COAT_ROLL_RISE, p0 = J.P[0], q0 = J.Q[0], A = COAT_SWING.A_MAX;
    (this._qPel || (this._qPel = new THREE.Quaternion()));
    J.pelvis.getWorldQuaternion(this._qPel);
    // (the panel's own line for REL: from its pivot to its hem's hinge, in the joint's frame (7-9 deg off the joint's line
    //  down on rung 4's back panels); without a back hem, the joint's line down)
    if (!J.g) { const hb = this.backs?.find((S) => S.bone === J.bone)?.hem?.p0b; J.g = hb && hb.lengthSq() > 1e-12 ? hb.clone().normalize() : new THREE.Vector3(0, -1, 0); }
    const r0 = this._riseAt(J, p0, q0), e0 = this._relNow(J);
    const R = Math.max(RR.RISE, J.rr == null ? r0 : J.rr + RR.RATE * dt), E = RR.REL > 0 ? RR.REL : 9;
    // (M4 w25, R-M4-103: and its line no more than REL off her hips' own down: past that, pointing back or out, it
    //  stands off her body however her hips are turned. Over either, how far over (the rise, or the angle in rad))
    const over = (r, e) => Math.max(r - R, e - E);
    if (over(r0, e0) <= 0) { J.rr = r0; J.rp = p0; return; }
    // (the steps are from where it was drawn last frame: the kit hold's turn this frame (ROLL_TURN) is not one of them)
    const pr = J.rp ?? p0;
    const K = J.kit, nk = this._nKitP | 0, gOk = nCap > nk && K?.gap0 > 0 && K.o;
    let g0 = 0;
    if (gOk) { _capSave.set(_capOn.subarray(0, nk)); _capOn.fill(0, 0, nk); g0 = Math.min(K.gap0, this._kitGap(J, p0, q0, nCap, K.gap0)); }
    // (outward from last frame's angle both ways, every SD rad: the nearest whose line rises no more than R; else the
    //  lowest line seen)
    const SD = 0.05, n = Math.ceil(RR.STEP / SD);
    let bp = p0, bestR = r0, bestE = e0, bestO = over(r0, e0);
    for (let i = 1; i <= n; i++) {
      for (const sg of [1, -1]) {
        const p = pr + sg * Math.min(i * SD, RR.STEP);
        if (p > A || p < 0 || Math.abs(p - p0) < 1e-4) continue;
        const r = this._riseAt(J, p, q0), e = this._relNow(J), o = over(r, e);
        if (o >= bestO - 1e-3 || (gOk && this._kitGap(J, p, q0, nCap, K.gap0) < g0)) continue;
        bp = p; bestR = r; bestE = e; bestO = o;
        if (o <= 0) { i = n + 1; break; }
      }
    }
    // (M4 w25: still over REL at the back angle found (its out angle alone turns it that far: the kit hold off the quiver,
    //  up to 0.8 rad), the out angle comes in, at most STEP a frame, never under the thigh's floor nor into her legs or
    //  the ground, nor so its line rises more. Only for REL, and only once the back angle has met RISE: brought in for
    //  the rise as well (her hips up-ended, k 0.22-0.3) it stretched the skirts' edges in the roll (rung4/row.mjs C3,
    //  jitter seeds 1 and 2: 12 and 15 steps over 1.46, was 2 and 3), and brought in for REL while the rise was still
    //  over, the fixed-step roll put a skirt 41 mm into her leg (C1, 2 frames) and stretched an edge 1.82 times (C3))
    let bq = q0;
    if (bestE > E && bestR <= R) {
      const q1 = Math.max(0, J.pushQ), rMax = Math.max(R, bestR) + 1e-3;
      for (let i = 1; i <= n; i++) {
        const q = q0 - Math.min(i * SD, RR.STEP);
        if (q < q1) break;
        const r = this._riseAt(J, bp, q), e = this._relNow(J);
        if (e >= bestE - 1e-3 || r > rMax || (gOk && this._kitGap(J, bp, q, nCap, K.gap0) < g0)) continue;
        bq = q; bestR = r; bestE = e;
        if (e <= E) break;
      }
      bestO = over(bestR, bestE);
    }
    if (gOk) _capOn.set(_capSave.subarray(0, nk));
    if (CoatSwing.debug) CoatSwing.debug('rise', J.side, 'p0', +p0.toFixed(3), 'q0', +q0.toFixed(3), 'r0', +r0.toFixed(3), 'rel0', +e0.toFixed(3), 'R', +R.toFixed(3), 'p', +bp.toFixed(3), 'q', +bq.toFixed(3), 'r', +bestR.toFixed(3), 'over', +bestO.toFixed(3));
    J.rr = bestR; J.rp = bp;
    if (bp !== p0) { J.P[0] = bp; if ((bp > p0 && J.P[1] < 0) || (bp < p0 && J.P[1] > 0)) J.P[1] = 0; }
    if (bq !== q0) { J.Q[0] = bq; if (J.Q[1] > 0) J.Q[1] = 0; }
  }

  /** (COAT_ROLL_RISE.REL) the angle (rad) of panel J's own line (J.g, turned as the last _riseAt / _kitRot drew it) off
   *  her hips' own down (in the joint's bind frame, (0, -1, 0)) */
  _relNow(J) { const g = J.g; return Math.acos(Math.max(-1, Math.min(1, -(_R[3] * g.x + _R[4] * g.y + _R[5] * g.z)))); }

  _write(J, b, k) {
    const p = J.P[0] * k, q = J.Q[0] * k, sp = Math.sin(p * 0.5), sq = Math.sin(q * 0.5);
    _q2.set(J.axP.x * sp, J.axP.y * sp, J.axP.z * sp, Math.cos(p * 0.5));
    _q3.set(J.axQ.x * sq, J.axQ.y * sq, J.axQ.z * sq, Math.cos(q * 0.5));
    b.position.copy(J.bindPos);
    // (COAT_RIDE: the share's ride first, in the joint's bind frame)
    const ks = Math.abs(k - 1 / 3) < 0.05 ? 1 : Math.abs(k - 2 / 3) < 0.05 ? 2 : 0;
    b.quaternion.copy(J.bindQ).multiply(J.rideJ[ks]).multiply(_q3).multiply(_q2);
    b.updateMatrix();
    b.matrixWorld.multiplyMatrices(J.pelvis.matrixWorld, b.matrix);
  }

  /** Each panel's hang now (rad: back, out) and the thigh's floors under it, for rows and probes. */
  info() { return this.joints.map((J) => ({ name: J.bone.name, p: +J.P[0].toFixed(4), q: +J.Q[0].toFixed(4), pushP: +J.pushP.toFixed(4), pushQ: +J.pushQ.toFixed(4), kitGap: J.kit ? +J.kit.gap.toFixed(4) : null, kitMoved: J.kit ? +J.kit.moved.toFixed(4) : null, kitReads: J.kit?.reads ?? 0, kitSkips: J.kit?.skips ?? 0 })); }
}

/**
 * Hide the triangles of `meshes` (the set the coat is worn over) with any corner carried mostly (> 0.5) by joints
 * whose names start with one of `names`. Returns `{ restore(), hidden }` (`hidden`: triangles hidden, the shadow proxy's too).
 */
export function coverUnder(meshes, names) {
  const re = new RegExp(`^(${names.join('|')})`);
  const done = [];
  let hidden = 0;
  for (const m of meshes) {
    const g = m.geometry, idx = g?.index;
    if (!idx || !m.skeleton || !g.attributes.skinIndex) continue;
    // (the shadow proxy, `Caster`, draws its whole index in the shadow pass (outfit.js _bindCaster resets its draw range
    //  every frame): there a covered triangle is folded to a point instead, so a hidden panel casts no shadow either)
    const caster = m.name === 'Caster';
    const bones = m.skeleton.bones, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, hit = new Uint8Array(si.count);
    const isCov = bones.map((b) => re.test(b?.name || ''));
    for (let i = 0; i < si.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (isCov[si.getComponent(i, k)]) w += sw.getComponent(i, k);
      hit[i] = w > 0.5 ? 1 : 0;
    }
    const arr = idx.array, full = arr.slice(), tail = [];
    let a = 0;
    for (let t = 0; t + 2 < full.length; t += 3) {
      const i0 = full[t], i1 = full[t + 1], i2 = full[t + 2];
      // (any corner: a triangle with one corner on a covered joint stretched from the belt to that corner, up to 0.7 m
      //  out from her in a crouch, once the rest of its piece was hidden)
      if (hit[i0] || hit[i1] || hit[i2]) { if (caster) { arr[a++] = i0; arr[a++] = i0; arr[a++] = i0; hidden++; } else tail.push(i0, i1, i2); }
      else { arr[a++] = i0; arr[a++] = i1; arr[a++] = i2; }
    }
    if (caster) { if (a === full.length && !full.every((v, k) => v === arr[k])) { idx.needsUpdate = true; done.push({ g, full, start: g.drawRange.start, count: g.drawRange.count, caster: true }); } continue; }
    if (!tail.length) continue;
    const kept = a;
    for (let k = 0; k < tail.length; k++) arr[a++] = tail[k];
    idx.needsUpdate = true;
    done.push({ g, full, start: g.drawRange.start, count: g.drawRange.count });
    g.drawRange.start = 0; g.drawRange.count = kept;
    hidden += tail.length / 3;
  }
  return {
    hidden,
    restore() {
      for (const d of done) { d.g.index.array.set(d.full); d.g.index.needsUpdate = true; if (!d.caster) { d.g.drawRange.start = d.start; d.g.drawRange.count = d.count; } }
      done.length = 0;
    },
  };
}
