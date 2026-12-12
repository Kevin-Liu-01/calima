/**
 * CALIMA · the merged stow kit (hero-body W0b; bible §3.6 "everything stowed is
 * one merged mesh, one draw ... a per-vertex `pieceId` + uniform bitmask
 * collapses the drawn weapon's stowed copy (still one draw)"; plan E9).
 *
 * The kit GLB (tools/build/recipes/weapons/kit-v0.mjs) is ONE skinned mesh
 * whose vertices carry `_piece` (1 lance, 2 bow, 4 quiver + arrows, 8 bracer,
 * 16 alidade, 32 ring charm + cord). The material's vertex stage collapses every vertex whose piece
 * bit is set in `uKitHide` to its bone's origin (degenerate triangles: nothing
 * rasterises), so hiding a piece never adds or removes a draw.
 *
 * The hook is carried on `material.userData` (`vertexHook`, `cacheKey`), which
 * the Player's fade-dither clone composes, so the mask survives the fade.
 */
import * as THREE from 'three';
import { bindPart, releasePart, boneIndex } from './parts.js';
import { LanceCarry } from './carry.js';
import { KitClear } from './kitClear.js';
import { SIDE_ROLL } from '../entities/anim/shoulderRoll.js';
import { setPropCap, clearPropCap, setPropPre, propCaps, STAVE_N, STAVE_SLOTS } from '../entities/anim/cloth/propCaps.js';
/** (M4 w15 fix round) the stowed stave's and string's own radii (m) for the wrap's tail (`_staveCaps`); the tail's
 *  particles keep TAIL_PAD more (and their own offset), its drawn strip TAIL_SKIN more (cloth/rig.js `_vertexPass`) */
const STAVE_R = 0.012, STRING_R = 0.003;
export const TAIL_PAD = 0.01, TAIL_SKIN = 0.002;
/** (M4 w18, R-M4-64) the wrap's tail keeps TAIL_LANCE_ADD (m) more off the stowed lance than the kit's capsule (`_stowCap`,
 *  r 0.11 from its axis): its slot `stowLanceTail` is that much fatter. The kit moves the lance after the cloth by up to a
 *  few cm (its pushes, the pair gaps, the mid cap), and A100 reads the tail's bones 0.06 m off the shaft's surface: with
 *  0.11 the tail came 0.068-0.073 m off it on Starter pages in Node (margins.mjs), 0.093-0.116 with this */
export const TAIL_LANCE_ADD = 0.025;
/** (M4 w18, R-M4-64, A104) in a lance holster the wrap's tail meets the held haft as a capsule HOLSTER_HAFT_R (m) round
 *  it, and from HOLSTER_TAIL_K of its time on the place the lance lands, HOLSTER_TAIL_R round the carry's laid line
 *  (_holsterTailCap; at 0.6 the haft's sweep, still under way, went through the tail on two Starter pages of ten) */
export const HOLSTER_TAIL_K = 0.85, HOLSTER_TAIL_R = 0.11, HOLSTER_HAFT_R = 0.04;
/** (M4 w18 fix round, R-M4-64, A104) once the held haft is within HOLSTER_LANE_D (m, either end) of the place it lands, the
 *  wrap's tail meets one capsule round the middle of the two lines, wide enough to hold both (the haft's radius plus half
 *  the gap between them), up to HOLSTER_LANE_R: the tail is out of the haft's last sweep onto her back before the haft
 *  gets there. Since 4b1f2301 (the guard's fist lower) the haft's tip comes onto her back 0.2-0.4 m a drawn frame there,
 *  and the tail, lying on her back, was caught between it and her back: A104 0.0164 m on Starter page 12 and 0.0241 on
 *  page 9 (Node margins.mjs, bar 0.02, margin 0.03). A fatter or a faster-growing haft (0.03-0.06 m) moved the miss to
 *  other pages. With this lane, 40 pages an outfit: 0.0338 m at the worst (Starter) and 0.0438 (Veil). The cap is tight
 *  both ways: at 0.22 and 0.25 the lane threw the tail up over her face from the head-on lens in a lance stow
 *  (tail-side.test.mjs lanceStowAsk and swap21, 0.265 of her face, bar 0.05); at 0.18 Starter page 22 read 0.012 m.
 *  Keeping the lane away from her head lost the pages it is for. (HOLSTER_LANE_D does not bind under this cap.) */
export const HOLSTER_LANE_D = 0.8, HOLSTER_LANE_R = 0.2;

/** Piece bits of the kit's `_piece` attribute (armory M1a round 2: 32 the ring charm and its neck cord, its own checklist slot). */
export const PIECE = { lance: 1, bow: 2, quiver: 4, bracer: 8, alidade: 16, charm: 32 };
/** The lance's carry socket joint (kit recipe `LANCE_SOCKET`), a child of `spine_02` at the identity. */
export const LANCE_SOCKET = 'stow_lance';
const LANCE_SOCKET_PARENT = 'spine_02';
/**
 * The quiver's hanger (armory W1; hero-body's handover "pin the quiver's tilt to the
 * trunk"): a child of `pelvis` at the identity. Rigid on the pelvis the tube went from
 * 10-12 deg at idle to 39-42 deg at a sprint (bible: 20). A quiver hangs from its belt
 * band, so this bone turns it back toward the bind attitude about that band.
 */
export const QUIVER_SOCKET = 'stow_quiver';
/**
 * M4 w0c fix round: the bow's own joint, a child of spine_02 at the identity. The kit file skins the bow to spine_02; at
 * attach its vertices are moved onto this joint, so the bow can turn out about its upper strap when her clothes swing
 * into its lower end (kitClear.js). The bow grab reads the stowed bow off this joint (carryStow.js `_bowKitInit`).
 */
export const BOW_SOCKET = 'stow_bow';
/**
 * M4 w0g (R-M4-17): THE BOW'S RIDE IN A ROLL. Fix round: she rolls across her back on the diagonal, turning about a line
 * that runs along the lance (her right shoulder to her left hip), so the lance never digs in. The bow crosses the lance
 * in an X; left there, its ends dug in and lifted her. So while she rolls the bow turns about its middle until it lies
 * along the lance: `BOW_ROLL.turn` rad about her back's line (plus: the top end goes to her right), and moves
 * `BOW_ROLL.shift` metres in her frame (x her left, y up, z ahead; 0.03 m back, so it keeps 4 mm off the rung 4 skirt).
 * It rides on its own joint, `stow_bow_ride`, between spine_02 and the bow's joint, set by the roll layer
 * (shoulderRoll.js) through `rollRide`; at 0 it is the identity, so outside a roll nothing changes. The quiver's foot
 * swings toward her left hip by QUIVER_ROLL rad at the same weight (see _solveQuiver), onto the same line.
 */
export const BOW_RIDE = 'stow_bow_ride';
export const BOW_ROLL = { turn: 1.3, shift: [0, -0.06, -0.04] };
export const QUIVER_ROLL = 0.2;
/** (R-M4-20) how far the lance is packed in toward her back while she rolls (m, at the ride's weight; see _pressLance) */
export const LANCE_ROLL_PRESS = 0.09;
/** (R-M4-30) ...and swung about her right shoulder while she rolls (rad, at the ride's weight; minus: its lower end
 *  toward her right). She rolls along her LEFT side, over her left hip; laid from her right shoulder to her left hip,
 *  the lance's lower end stuck out past that hip and held her 0.2-0.4 m off the ground as she came up. Swung, the lance
 *  (and the bow laid along it) hangs straight down the right half of her back, off the side she rolls on. Only with
 *  shoulderRoll.js SIDE_ROLL on (work in progress, off). (R-M4-30 step 2: -0.6 -> -0.2 and LANCE_ROLL_LIFT 0.2 -> 0.1:
 *  at -0.6 the lance stood 0.43-0.54 m off her back; at -0.2, 0.27-0.30 m; Node roll row, rungs 1 and 4) */
export const LANCE_ROLL_SWING = -0.2;
/** (R-M4-30) ...and slid up her back toward her shoulders while she rolls (m, at the ride's weight), so its lower end
 *  stays on her back, not below her seat */
export const LANCE_ROLL_LIFT = 0.1;
/** (R-M4-20) ...and the quiver in toward her hip (m; it hangs 0.08 m off its first seat, QUIVER_SEAT). (M4 w0g, R-M4-28:
 *  0.12 -> 0.1: at 0.12 the Starter's back panel came 3.1 mm from its foot in the roll; at 0.1, 5.7 mm). (M4 w0g,
 *  R-M4-37: 0.1 -> 0.11: at 0.1 the rung 1 rung row's quiver came 3.7 mm from her clothes at roll step 24 (bar 4 mm);
 *  at 0.11, 7.9 mm. Rung 1 in Node: 0.105 gives 6.8 mm, 0.115 gives 4.2 mm, so the gap jumps with this number) */
export const QUIVER_ROLL_PRESS = 0.11;
const QUIVER_SOCKET_PARENT = 'pelvis';
const QUIVER_HOLD = 1.0;              // how much of the pelvis's turn the strap takes out at full speed
const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion(), _qId = new THREE.Quaternion();
const _vA = new THREE.Vector3();
const _qS = new THREE.Quaternion(), _qD = new THREE.Quaternion();
const QUIVER_LANCE_SWING = 0.52;       // radians: the right elbow, lance in hand, pushes the mouth back past upright
const QUIVER_LANCE_ROLL = 0.3;         // ... and its foot, coming forward, out past her thigh (fix round 1: 0.22 -> 0.3, the heavy's stride met it)
const QUIVER_SWING_RATE = 7;           // per second, toward that hold

const _W1 = new Float64Array(1);
/** Fix round 1: the gap the quiver keeps from her right arm and leg (m, axis to axis), and its largest shove (m). */
// (M4 w16, R-M4-58: 0.115 -> 0.10, with the quiver further in behind her hip (QUIVER_SEAT) her arm passes beside it,
//  and kitClear.js's seat keeps it at least this far from her arm and leg too, KIT_CLEAR.Q_LIMB)
const QUIVER_CLEAR = 0.10, QUIVER_SHOVE_MAX = 0.07;
/** (M4 w16) ...over a long coat, as before (its seat there is the old one: the skirt's row C1 was tuned on this) */
const QUIVER_CLEAR_COAT = 0.115;
/** (M4 w17, A-stow-clearance: "sprint: the quiver comes 0.034 m from a calf/heel capsule", Starter page at 47b1a0d2, bar
 *  0.05 m over a 0.05 m calf and a 0.04 m heel.) Her right shin (calf to foot) and heel (foot to ball) keep
 *  QUIVER_LEG_CLEAR (the capsule's 0.05, the bar's 0.05, 0.025 spare) plus the bottom ring's reach from the tube's line,
 *  band to the bottom's middle, read on the pose the solve ends with (kitClear.js's slide, turn
 *  and pull in it), and the tube is moved square to itself by what is short, at most QUIVER_LEG_SHOVE_MAX, at once: see
 *  `_legGuard`. (Eased shoves read before kitClear.js's pass lagged a sprinting stride and read the tube 0.08 m off.) */
const QUIVER_LEG_CLEAR = 0.125, QUIVER_LEG_SHOVE_MAX = 0.12;
/** (M4 w17, A-stow-clearance: "crouchWalk: the quiver is 0.042 m over the terrain", bar 0.05. Crouched, its foot is kept
 *  QUIVER_FLOOR over the ground under it (its lowest bind point, the rim, m) by lifting it on its belt, at most
 *  QUIVER_LIFT_MAX; eased in fast, out slowly) */
const QUIVER_FLOOR = 0.09, QUIVER_LIFT_MAX = 0.09;
// (M4 w0c fix round 2) the quiver's seat off the recipe's hang, in her frame (m: x to her left, y up, z ahead)
// (M4 w0d) 2 cm in, not 4: at 4 cm its top met the stowed lance's butt at a sprint (row A100: 0.038 m, bar 0.045)
// (M4 w15, R-M4-53) 2 cm further ahead, -0.08 -> -0.06: it hung 0.04-0.05 m off her right hip standing and up to 0.13 m
// off her in a jump and 0.125 m crouched (Node, stow-gap.mjs, her body and clothes only); now 0.035-0.047, 0.099 and
// 0.106. Its line keeps A100's 0.045 m from the lance's (0.092 m and more) and the lance's from the bow's (0.035).
// Further (0.03, 0, -0.05) put the lance's line 0.02 m from the bow's at a run and a sprint
// (M4 w16, R-M4-58) [0.02, 0, -0.06] -> [0.13, -0.12, -0.05]: off to her right it hung in her right arm's swing, and the
// arm's shove held it a hand off her hip (Node: 47 mm standing, 137 at a run). Now it hangs behind her right hip, its
// mouth at her belt, where her arm swings past it, and kitClear.js draws it in against her (_seatQuiver). Its top is
// lower so its line keeps A100's 0.045 m from the lance's (0.05 m and more in Node)
// (M4 w16 stow fix round, the blind judge's FIX LIST 2) [0.13, -0.12, -0.05] -> [0.13, -0.12, 0.02], its hang turned by
// QUIVER_SEAT_TURN: behind her hip it hung foot back, across the stowed bow's lower limb, the stave behind the tube and the
// string in front (filmed at b22ab8b6; Node bow-quiver.mjs, at 8e1eef0f: the tube inside the bow on 82 of 90 standing
// frames). Now it hangs against the side of her right hip, along the bow's lower limb and under it: standing, every
// fifth of it within 9-39 mm of her (its foot was 69 mm off, 176 at a run), the bow's stave 83 mm clear of the tube
const QUIVER_SEAT = [0.13, -0.12, 0.02];
/** (M4 w16 stow fix round) the seat's hang turned about her X and Z (rad, in the pelvis's bind frame as QUIVER_LANCE_SWING
 *  turns it): its foot forward along her thigh and out along the bow's lower limb (see QUIVER_SEAT) */
export const QUIVER_SEAT_TURN = [-0.35, -0.15];
/** (M4 w16) ...and in a roll, the seat it had before (the roll's press, QUIVER_ROLL_PRESS, was tuned on it) */
const QUIVER_ROLL_SEAT = [0.02, 0, -0.06];
const _vCoat = new THREE.Vector3();
/** (M4 w22) the quiver's strap over a long coat (_quiverStrap): its width and thickness (m) and its leather.
 *  (M4 w23, R-M4-82 item 3: 0.028 -> 0.036 wide, and it hangs: filmed from behind the straight 0.028 m box read as a
 *  stick, or not at all. STRAP_SAG: how far its middle hangs below the straight line, band to belt (m; a strap 15 % longer
 *  than the gap); STRAP_TAIL: the free end hanging down from the belt's buckle (m); STRAP_N: segments along it) */
const STRAP_W = 0.036, STRAP_T = 0.006, STRAP_COLOR = 0x4a3220, STRAP_SAG = 0.045, STRAP_TAIL = 0.075, STRAP_N = 10;
const _sA = new THREE.Vector3(), _sB = new THREE.Vector3(), _sD = new THREE.Vector3(), _sY = new THREE.Vector3(0, 1, 0);
const _sG = new THREE.Vector3(), _sK = new THREE.Vector3(), _sW = new THREE.Vector3(), _sN = new THREE.Vector3(), _sP = new THREE.Vector3(), _sT = new THREE.Vector3(), _sM = new THREE.Matrix4();
/** (M4 w23) the strap's strip: rings of 4 corners (a flat box section) along the main run, STRAP_N + 1 of them, then the
 *  tail's 3; the quads between consecutive rings of each run, and an end cap at each end of each run */
function strapGeometry() {
  const runs = [[0, STRAP_N + 1], [STRAP_N + 1, 3]], R = STRAP_N + 4, idx = [];
  for (const [r0, n] of runs) {
    for (let r = r0; r < r0 + n - 1; r++) for (let c = 0; c < 4; c++) { const a = r * 4 + c, b = r * 4 + (c + 1) % 4, d = a + 4, e = b + 4; idx.push(a, d, b, b, d, e); }
    const f = r0 * 4, l = (r0 + n - 1) * 4;
    idx.push(f, f + 1, f + 2, f, f + 2, f + 3, l, l + 2, l + 1, l, l + 3, l + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * 4 * 3), 3));
  g.setIndex(idx);
  return g;
}
const _mL = new THREE.Matrix4();   // (M4 w17: the lance's ends into the frame of the bone it rides, _lanceCap)
/** M4 wave 0 (w0c): the gap the lance's lower part keeps from her legs' lines (m, axis to axis), and its largest kick (m). */
const LANCE_LEG_CLEAR = 0.15, LANCE_KICK_MAX = 0.07;
const _mQ = new THREE.Matrix4();
const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _pC = new THREE.Vector3(), _pT = new THREE.Vector3(), _pF = new THREE.Vector3(), _vB = new THREE.Vector3();
/** the distance from p to the segment a-b (world) */
function segDistW(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 1e-12 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = a.x + abx * t - p.x, dy = a.y + aby * t - p.y, dz = a.z + abz * t - p.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
const _vSeat = new THREE.Vector3(), _pH = new THREE.Vector3(), _pL0 = new THREE.Vector3(), _pL1 = new THREE.Vector3();
/** _QS: [gap, push x, push y, lever, tube point x, y, z, push z] of the worst approach this frame. */
const _QS = new Float64Array(8), _QL = new Float64Array(8);
/**
 * The closest approach of segment [a0,a1] (a limb) to [b0,b1] (the tube from its band), into `QS` when it beats the
 * gap held there: the gap, the unit push (limb -> tube), the lever (band to the tube's point) and the tube's point.
 */
function _segPush(a0, a1, b0, b1, QS) {
  const ux = a1.x - a0.x, uy = a1.y - a0.y, uz = a1.z - a0.z, vx = b1.x - b0.x, vy = b1.y - b0.y, vz = b1.z - b0.z;
  const wx = a0.x - b0.x, wy = a0.y - b0.y, wz = a0.z - b0.z;
  const a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz, D = a * c - b * b;
  let s = 0;
  if (D > 1e-12) { s = (b * e - c * d) / D; if (s < 0) s = 0; else if (s > 1) s = 1; }
  let t = 0;
  if (c > 1e-12) t = (b * s + e) / c;
  if (t < 0) { t = 0; if (a > 1e-12) { s = -d / a; if (s < 0) s = 0; else if (s > 1) s = 1; } } else if (t > 1) { t = 1; if (a > 1e-12) { s = (b - d) / a; if (s < 0) s = 0; else if (s > 1) s = 1; } }
  const qx = b0.x + vx * t, qy = b0.y + vy * t, qz = b0.z + vz * t;
  let dx = qx - (a0.x + ux * s), dy = qy - (a0.y + uy * s), dz = qz - (a0.z + uz * s);
  const g = (dx * dx + dy * dy + dz * dz) ** 0.5;
  if (!(g < QS[0])) return;
  // the push, square to the tube (sliding along it opens nothing)
  const vl = c > 1e-12 ? (dx * vx + dy * vy + dz * vz) / c : 0;
  dx -= vx * vl; dy -= vy * vl; dz -= vz * vl;
  const pl = (dx * dx + dy * dy + dz * dz) ** 0.5;
  if (pl < 1e-6) return;
  QS[0] = g; QS[1] = dx / pl; QS[2] = dy / pl; QS[7] = dz / pl;
  QS[3] = t * (c ** 0.5); QS[4] = qx; QS[5] = qy; QS[6] = qz;
}
/** out = slerp(identity, q, t), into its fields (three.js's Quaternion.slerp from the identity). */
function _slerpFromId(out, q, t) {
  let x = q._x, y = q._y, z = q._z, w = q._w;
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }           // the short way round
  if (t <= 0) { out._x = 0; out._y = 0; out._z = 0; out._w = 1; return; }
  if (t >= 1) { out._x = x; out._y = y; out._z = z; out._w = w; return; }
  if (w >= 1) { out._x = 0; out._y = 0; out._z = 0; out._w = 1; return; }
  const s2 = 1 - w * w;
  if (s2 <= 1e-12) {
    // (near the identity: lerp and renormalise)
    const a = 1 - t, nx = t * x, ny = t * y, nz = t * z, nw = a + t * w;
    const l = (nx * nx + ny * ny + nz * nz + nw * nw) ** 0.5;
    out._x = nx / l; out._y = ny / l; out._z = nz / l; out._w = nw / l;
    return;
  }
  _W1[0] = w;                                  // (through a typed slot: a phi feeding a Math call boxes in V8's mid tier)
  const sinH = s2 ** 0.5, half = Math.acos(_W1[0]);   // = atan2(sinH, w), w in (0, 1)
  const ra = Math.sin((1 - t) * half) / sinH, rb = Math.sin(t * half) / sinH;
  out._x = x * rb; out._y = y * rb; out._z = z * rb; out._w = ra + w * rb;
}
/** out = the turn by `angle` about the unit `axis`, into its fields (Quaternion.setFromAxisAngle). */
function _axisAngle(out, axis, angle) {
  const s = Math.sin(angle / 2);
  out._x = axis.x * s; out._y = axis.y * s; out._z = axis.z * s; out._w = Math.cos(angle / 2);
}

/**
 * M4 wave 0 (w0c): WHERE EACH STOWED PIECE SITS, moved from where the kit file put it. The file fitted the bow, the lance
 * and the quiver to the Starter standing still, with no room for cloth that swings (rung 4's coat, rung 3's satchel, the
 * Starter's own sash and peplum), so in a run they met: 0.4 mm. Each entry moves one piece, in metres, in her frame as she
 * stands at bind (+x her left, +y up, +z forward): `lo` at the piece's lowest point and `hi` at its highest, blended by
 * height between them (so a piece can lean out at one end). The grip points and the carry are read off the moved
 * vertices (carryStow.js `_bowKitInit`, `_initCarry`, `_initQuiver`); the bow grab's planned path is not (see `bow`).
 * All zero today: tools/gates/rung4/row.mjs tries a move with R4FIT before anything ships.
 */
export const STOW_FIT = {
  // (measured, not shipped: the bow's lower limb leaned 5 cm out and its upper 1 cm cleared rung 4's coat in a run, 0.4 ->
  //  8.1 mm, but the bow grab's planned path (carryStow.js) is written for the bow where the file put it, and the grab
  //  bench went from 65 to 90 failing clauses; 1.5-3 cm moves cost 11-13 clauses and cleared nothing. So the bow stays
  //  put until the grab reads its path off the moved bow)
  bow: { lo: [0, 0, 0], hi: [0, 0, 0] },
  lance: { lo: [0, 0, 0], hi: [0, 0, 0] },
  quiver: { lo: [0, 0, 0], hi: [0, 0, 0] },
};

/**
 * Move the kit's pieces by STOW_FIT, once per geometry (it is shared by every mesh bound from the kit's row). Run at the
 * first attach, while her skeleton is still in its bind pose (the Player constructor): each vertex's move in the file's
 * units is solved from its own skinning, so the move is metres in her frame whatever the file's scale or quantising.
 */
function fitPieces(mesh, model) {
  const g = mesh.geometry;
  if (g.userData.r5StowFit) return;
  g.userData.r5StowFit = true;
  const P = g.getAttribute('_piece'), pos = g.getAttribute('position');
  if (!P || !pos) return;
  if (!Object.values(STOW_FIT).some((f) => f && [...f.lo, ...f.hi].some((v) => v !== 0))) return;
  model.updateMatrixWorld(true);
  const toModel = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const ms = model.getWorldScale(new THREE.Vector3()).x || 1;
  const p = new THREE.Vector3(), q = new THREE.Vector3(), w0 = new THREE.Vector3(), J = new THREE.Matrix3(), Ji = new THREE.Matrix3();
  const at = (i, v, out) => { out.copy(v); mesh.applyBoneTransform(i, out); return mesh.localToWorld(out).applyMatrix4(toModel).multiplyScalar(ms); };
  for (const [name, fit] of Object.entries(STOW_FIT)) {
    const bit = PIECE[name];
    if (!fit || ![...fit.lo, ...fit.hi].some((v) => v !== 0)) continue;
    let y0 = Infinity, y1 = -Infinity;
    const idx = [];
    for (let i = 0; i < pos.count; i++) {
      if ((Math.round(P.getX(i)) & bit) === 0) continue;
      idx.push(i);
      at(i, p.fromBufferAttribute(pos, i), q);
      if (q.y < y0) y0 = q.y;
      if (q.y > y1) y1 = q.y;
    }
    for (const i of idx) {
      p.fromBufferAttribute(pos, i);
      at(i, p, w0);
      // the local-to-her-frame turn at this vertex (its own skinning), and its inverse
      const e = [];
      for (let a = 0; a < 3; a++) { q.copy(p); q.setComponent(a, q.getComponent(a) + 1e-3); at(i, q, q); e.push(q.clone().sub(w0).multiplyScalar(1e3)); }
      J.set(e[0].x, e[1].x, e[2].x, e[0].y, e[1].y, e[2].y, e[0].z, e[1].z, e[2].z);
      Ji.copy(J).invert();
      const k = y1 > y0 ? (w0.y - y0) / (y1 - y0) : 0;
      q.set(fit.lo[0] + (fit.hi[0] - fit.lo[0]) * k, fit.lo[1] + (fit.hi[1] - fit.lo[1]) * k, fit.lo[2] + (fit.hi[2] - fit.lo[2]) * k).applyMatrix3(Ji);
      pos.setXYZ(i, p.x + q.x, p.y + q.y, p.z + q.z);
    }
  }
  pos.needsUpdate = true;
  g.boundingBox = null; g.boundingSphere = null;
}

/** Install the piece mask on a (source) material, once. Returns the shared uniform. */
export function installPieceMask(material) {
  if (material.userData.kitHide) return material.userData.kitHide;
  const u = { value: 0 };
  material.userData.kitHide = u;
  material.userData.cacheKey = 'hero-kit-piece';
  material.userData.vertexHook = (shader) => {
    shader.uniforms.uKitHide = u;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _piece;\nuniform float uKitHide;')
      // (cloth lane, the drawn sheets: collapsed AFTER skinning, as clothShader.js: before it each hidden vertex was moved
      //  by its own bones and the stowed bow or lance opened into a flat sheet in any pose away from the bind)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
  if ( ( int( _piece + 0.5 ) & int( uKitHide + 0.5 ) ) != 0 ) transformed = vec3( 0.0 );`);
  };
  material.onBeforeCompile = material.userData.vertexHook;
  material.customProgramCacheKey = () => 'hero-kit-piece';
  material.needsUpdate = true;
  return u;
}

export class HeroStowKit {
  /**
   * @param {object} player   the live Player (model, ctx)
   * @param {object} entry    `ctx.assets.models.heroStowKit`
   */
  constructor(player, entry) {
    this.player = player;
    this.entry = entry;
    this.meshes = [];
    this.hidden = 0;
    this._quiverSwing = 0;
    this.u = null;
    this.attached = false;
    this.socket = null;
    this.carry = null;
    this._lKick = new THREE.Vector3();
    this.bowSocket = null;
    this._qCloth = new THREE.Vector3(); this._qSeat = new THREE.Vector3(QUIVER_SEAT[0], QUIVER_SEAT[1], QUIVER_SEAT[2]); this._qSeatTurn = [QUIVER_SEAT_TURN[0], QUIVER_SEAT_TURN[1]];      // the quiver's slide off her clothes (kitClear.js), its hanger's parent frame
    this._qTurn = new THREE.Vector3();       // ...and its turn about the band (a rotation vector, the pelvis's frame)
    this._qPull = new THREE.Vector3(); this._qRollW = 0; this._qLift = 0;       // (M4 w16) ...and its strap's pull in to her hip (kitClear.js _seatQuiver; the pelvis's frame, its units)
    this._carryFresh = false;                // the carry placed the lance afresh this frame (kitClear.js)
    this.clear = null;
  }

  /** The bow's joint (BOW_SOCKET): created once under its roll ride (BOW_RIDE, under spine_02), both at the identity,
   *  kept across detach / attach. */
  _ensureBowSocket() {
    if (this.bowSocket) return this.bowSocket;
    const bones = boneIndex(this.player.model);
    let sock = bones.get(BOW_SOCKET) || null, ride = bones.get(BOW_RIDE) || null;
    if (!ride) {
      const par = bones.get('spine_02');
      if (!par) return null;
      ride = new THREE.Bone();
      ride.name = BOW_RIDE;
      par.add(ride);
    }
    if (!sock) {
      sock = new THREE.Bone();
      sock.name = BOW_SOCKET;
    }
    if (sock.parent !== ride) ride.add(sock);
    this.bowSocket = sock;
    this.bowRide = ride;
    return sock;
  }

  /**
   * (M4 w0g) The ride's frame, once, at the first attach (bind pose): spine_02's turn in her frame, its scale, and the
   * bow's middle in spine_02's frame (the ride turns about it).
   */
  _initBowRide() {
    const ride = this.bowRide, m = this.meshes[0];
    if (!ride || !m || this._rideQ) return;
    const P = m.geometry.getAttribute('_piece'), pos = m.geometry.getAttribute('position');
    if (!P || !pos) return;
    const model = this.player.model, par = ride.parent;
    model.updateMatrixWorld(true);
    let lo = null, hi = null;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      if ((Math.round(P.getX(i)) & PIECE.bow) === 0) continue;
      m.getVertexPosition(i, v); m.localToWorld(v);
      if (!lo || v.y < lo.y) lo = v.clone();
      if (!hi || v.y > hi.y) hi = v.clone();
    }
    if (!lo) return;
    this._rideQ = par.getWorldQuaternion(new THREE.Quaternion()).premultiply(model.getWorldQuaternion(new THREE.Quaternion()).invert());
    this._rideS = par.getWorldScale(new THREE.Vector3()).x / (model.getWorldScale(new THREE.Vector3()).x || 1) || 1;
    // (R-M4-20: the bow's line in her frame as it stands, bind pose: rollRide lays it parallel to the lance)
    this._rideBowDir = hi.clone().sub(lo).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    this._rideC = par.worldToLocal(lo.lerp(hi, 0.5));
    this._rideW = 0;
  }

  /**
   * (M4 w0g) Set the bow's roll ride at weight w (0..1; see BOW_ROLL). Called by the roll layer every step, before the
   * roll's ground pass reads the kit. No allocation.
   */
  rollRide(w) {
    const ride = this.bowRide, Q = this._rideQ;
    if (!ride || !Q) return;
    if (!(w > 1e-4)) w = 0; else if (w > 1) w = 1;
    if (w === 0 && this._rideW === 0) return;
    this._rideW = w;
    // the turn about her back's line (her frame's z), taken into spine_02's frame: q_l = Q^-1 q Q
    // (R-M4-20: by as much as lays the bow parallel to the lance where the carry last put it, so both lie on the roll's
    //  level axle, shoulderRoll.js _srAxle; turned the fixed BOW_ROLL.turn, the bow stood 10 deg off it and its end dug in)
    //  The turn is the least one from the bow's line onto the lance's, in 3D: the bow's two ends stand at different depths
    //  off her back, so a turn about her back's line alone left one end 0.23 m nearer the ground)
    const an = this.player.animator, c = this.carry, bd = this._rideBowDir;
    _vA.set(0, 0, 1);
    if (an?._srQ2ok && c?.butt && bd && !(this.hidden & PIECE.lance)) {
      _vB.subVectors(c.tip, c.butt).applyQuaternion(_qA.copy(an._srQ2).invert()).applyQuaternion(Q).normalize();
      if (_vB.dot(bd) < 0) _vB.negate();
      _qS.setFromUnitVectors(bd, _vB);
      _slerpFromId(_qS, _qS, w);
    } else _axisAngle(_qS, _vA, BOW_ROLL.turn * w);
    _qD.copy(Q).invert();
    ride.quaternion.copy(_qD).multiply(_qS).multiply(Q);
    // about the bow's middle, then the slide (her frame's metres, into spine_02's units)
    const C = this._rideC;
    _vA.copy(C).applyQuaternion(ride.quaternion);
    ride.position.copy(C).sub(_vA);
    _vA.set(BOW_ROLL.shift[0] * w, BOW_ROLL.shift[1] * w, BOW_ROLL.shift[2] * w).applyQuaternion(_qD).multiplyScalar(1 / this._rideS);
    ride.position.add(_vA);
    ride.updateMatrixWorld(true);
  }

  /**
   * Put the bound kit mesh's bow on the bow's joint: its skeleton gets the joint at the end (its bind inverse is
   * spine_02's: the joint sits at the identity under it), and the geometry's bow vertices (piece 2) that ride spine_02 are
   * moved onto it, once per geometry (every later binding of it appends the joint at the same place).
   */
  _bindBowSocket(m) {
    const sock = this.bowSocket, sk = m.skeleton, g = m.geometry;
    if (!sock || !sk || sk.bones.includes(sock)) return;
    const sp = sk.bones.findIndex((b) => b.name === 'spine_02');
    if (sp < 0) return;
    const n0 = sk.bones.length;
    if (g.userData.r5BowBone !== undefined && g.userData.r5BowBone !== n0) return;
    m.bind(new THREE.Skeleton([...sk.bones, sock], [...sk.boneInverses, sk.boneInverses[sp].clone()]), m.bindMatrix);
    sk.dispose();
    if (g.userData.r5BowBone === undefined) {
      const P = g.getAttribute('_piece'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
      if (P && si && sw) {
        for (let i = 0; i < si.count; i++) {
          if ((Math.round(P.getX(i)) & PIECE.bow) === 0) continue;
          for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === sp && sw.getComponent(i, c) > 0) si.setComponent(i, c, n0);
        }
        si.needsUpdate = true;
      }
      g.userData.r5BowBone = n0;
    }
  }

  /**
   * The lance's carry socket on the hero skeleton: created once (a Bone under
   * spine_02 at the identity, so its bind equals the kit joint's) and kept
   * across detach / attach; removed by `dispose()`.
   */
  _ensureSocket() {
    if (this.socket) return this.socket;
    const bones = boneIndex(this.player.model);
    let sock = bones.get(LANCE_SOCKET) || null;
    if (!sock) {
      const par = bones.get(LANCE_SOCKET_PARENT);
      if (!par) return null;
      sock = new THREE.Bone();
      sock.name = LANCE_SOCKET;
      par.add(sock);
    }
    this.socket = sock;
    return sock;
  }

  /** The quiver's hanger, as the lance's socket: created once, kept across detach / attach. */
  _ensureQuiverSocket() {
    if (this.quiverSocket) return this.quiverSocket;
    const bones = boneIndex(this.player.model);
    let sock = bones.get(QUIVER_SOCKET) || null;
    if (!sock) {
      const par = bones.get(QUIVER_SOCKET_PARENT);
      if (!par) return null;
      sock = new THREE.Bone();
      sock.name = QUIVER_SOCKET;
      par.add(sock);
    }
    this.quiverSocket = sock;
    return sock;
  }

  /** The hang point in the pelvis's frame and the pelvis's bind attitude (Player constructor: still in bind). */
  _initQuiver() {
    const sock = this.quiverSocket, m = this.meshes[0];
    if (!sock || !m || this._quiverHang) return;
    const P = m.geometry.getAttribute('_piece'), pos = m.geometry.getAttribute('position');
    if (!P) return;
    // the tube's foot and the arrows' top, off the skinned kit: the recipe says how far up that span its band sits
    let lo = -1, hi = -1;
    for (let i = 0; i < pos.count; i++) {
      if ((Math.round(P.getX(i)) & PIECE.quiver) === 0) continue;
      if (lo < 0 || pos.getY(i) < pos.getY(lo)) lo = i;
      if (hi < 0 || pos.getY(i) > pos.getY(hi)) hi = i;
    }
    if (lo < 0) return;
    const model = this.player.model, par = sock.parent;
    model.updateMatrixWorld(true);
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    m.getVertexPosition(lo, a); m.localToWorld(a);
    m.getVertexPosition(hi, b); m.localToWorld(b);
    this._quiverFoot = par.worldToLocal(a.clone());
    this._quiverTop = par.worldToLocal(b.clone());
    this._qOff = new THREE.Vector3();
    this._quiverHang = par.worldToLocal(a.lerp(b, this.entry?.extras?.r5StowKit?.stow?.quiver?.hangK ?? 0.65));
    // (M4 w17, _legGuard: the tube's bottom, the middle of its lowest 6 % (its bind height), and how far that ring
    //  reaches from it, m: the foot above is one rim point, 0.06 m off the side her shin comes from)
    {
      const y0 = pos.getY(lo), cut = y0 + (pos.getY(hi) - y0) * 0.06, c = new THREE.Vector3(), q = new THREE.Vector3(), ring = [];
      for (let i = 0; i < pos.count; i++) {
        if ((Math.round(P.getX(i)) & PIECE.quiver) === 0 || pos.getY(i) > cut) continue;
        m.getVertexPosition(i, q); m.localToWorld(q); ring.push(q.clone()); c.add(q);
      }
      c.multiplyScalar(1 / ring.length);
      let r = 0;
      for (const v of ring) r = Math.max(r, v.distanceTo(c));
      this._quiverFootC = par.worldToLocal(c);
      this._quiverFootR = r;
    }
    const Qm = model.getWorldQuaternion(new THREE.Quaternion()).invert();
    this._pelvisBindQ = par.getWorldQuaternion(new THREE.Quaternion()).premultiply(Qm);
  }

  /**
   * Per frame, no allocation: turn the hanger back by QUIVER_HOLD of what the pelvis turned, about the band.
   * (A-alloc-rate: three.js is called only with objects; the slerp and the axis turns are written into the
   * quaternions' own fields, because a double handed to a call boxes in V8's mid tier. A bone's Euler `rotation`
   * is not re-derived: nothing reads it.)
   */
  _solveQuiver(dt = 0) {
    const sock = this.quiverSocket, h = this._quiverHang, bind = this._pelvisBindQ;
    if (!sock || !h || !bind) return;
    const par = sock.parent, model = this.player.model;
    par.getWorldQuaternion(_qA);                       // pelvis, world
    model.getWorldQuaternion(_qB).invert();
    _qA.premultiply(_qB);                              // pelvis, character space
    // the turn from bind, seen in the pelvis's frame: P = B * D  ->  D = B^-1 * P
    _qC.copy(bind).invert().multiply(_qA);
    _qB.copy(_qC).invert();                            // undo it
    // crouched, the pelvis's tilt is what lifts the foot off the ground: let her fold over it
    const an = this.player.animator;
    let crouch = 0;
    // (M4 w0e, the roll: the quiver rides her hip through the roll (shoulderRoll.js's weight, `_srW`), not held upright,
    //  which on her back hung it 0.55 m under her hip and lifted her off the ground)
    if (an) { crouch = an._crouchW; const sr = an._srW; if (sr > crouch) crouch = sr; if (!(crouch > 0)) crouch = 0; else if (crouch > 1) crouch = 1; }
    let hold = this.quiverHold;
    if (!(hold >= 0)) hold = QUIVER_HOLD;
    _slerpFromId(sock.quaternion, _qB, hold * (1 - crouch));
    // lance in hand she leads with that hip, and the elbow would stand in the arrows: it shoves the mouth back
    const swingTo = (this.hidden & PIECE.lance) ? 1 : 0;
    let k = dt * QUIVER_SWING_RATE;
    if (!(k > 0)) k = 0; else if (k > 1) k = 1;
    this._quiverSwing += (swingTo - this._quiverSwing) * k;
    if (this._quiverSwing > 0.001) {
      _vA.set(1, 0, 0).applyQuaternion(_qD.copy(bind).invert());   // character X, in the pelvis's bind frame
      _axisAngle(_qS, _vA, -QUIVER_LANCE_SWING * this._quiverSwing);
      sock.quaternion.multiply(_qS);
      _vA.set(0, 0, 1).applyQuaternion(_qD);                        // character Z, likewise
      _axisAngle(_qS, _vA, -QUIVER_LANCE_ROLL * this._quiverSwing);
      sock.quaternion.multiply(_qS);
    }
    // (M4 w0g fix round: in a roll its foot swings over toward her left hip, QUIVER_ROLL rad at the bow's ride weight, so
    //  it lies along her lance and the line she rolls about, not across it; see BOW_ROLL)
    if (this._rideW > 0.001) {
      _vA.set(0, 0, 1).applyQuaternion(_qD.copy(bind).invert());
      _axisAngle(_qS, _vA, QUIVER_ROLL * this._rideW);
      sock.quaternion.multiply(_qS);
    }
    // (M4 w16 stow fix round, FIX LIST 2: the seat's own hang, turned about her X and Z by QUIVER_SEAT_TURN; not in a
    //  roll or over a long coat)
    {
      const ud = this.player.model.userData, coat = ud.quiverOut > 0 || ud.clothPad > 0;
      // (nor with the lance in her hand: there its own swing (QUIVER_LANCE_SWING, QUIVER_LANCE_ROLL) puts the mouth back
      //  from her elbow, and on top of this turn it swung the quiver out behind her like a tail, filmed at 9ca80f5d,
      //  hClickJogBack f56-f96 and hClickBack f24-f60)
      const T = this._qSeatTurn, w = coat ? 0 : (1 - Math.max(this._rideW, an?._srW ?? 0, this._qRollW)) * (1 - this._quiverSwing);
      if (w > 0.001 && (T[0] || T[1])) {
        if (T[0]) { _vA.set(1, 0, 0).applyQuaternion(_qD.copy(bind).invert()); _axisAngle(_qS, _vA, T[0] * w); sock.quaternion.multiply(_qS); }
        if (T[1]) { _vA.set(0, 0, 1).applyQuaternion(_qD.copy(bind).invert()); _axisAngle(_qS, _vA, T[1] * w); sock.quaternion.multiply(_qS); }
      }
    }
    // FIX ROUND 1 (judges: "the quiver into the right sleeve at a sprint, into the shin in the heavy"): her right arm
    // and leg shove the quiver sideways on its belt where they come within QUIVER_CLEAR of it (_pushQuiver)
    // the seat (M4 w0c fix round 2: x to her left, z ahead, metres) and the coat's quiverOut, into the pelvis's frame;
    // the arm's and leg's push reads the tube where it sits with them
    {
      const ud = this.player.model.userData, out = ud.quiverOut, coat = out > 0 || ud.clothPad > 0;
      // (M4 w16: over a long coat, the seat it had before, QUIVER_ROLL_SEAT: kitClear.js does not draw it in there)
      const seat = coat ? _vCoat.set(QUIVER_ROLL_SEAT[0] + this._qSeat.x - QUIVER_SEAT[0], QUIVER_ROLL_SEAT[1] + this._qSeat.y - QUIVER_SEAT[1], QUIVER_ROLL_SEAT[2] + this._qSeat.z - QUIVER_SEAT[2]) : this._qSeat;
      const pe = par.matrixWorld.elements, sc = (pe[0] * pe[0] + pe[1] * pe[1] + pe[2] * pe[2]) ** 0.5 || 1;
      // (R-M4-20: while she rolls it is packed in toward her hip, QUIVER_ROLL_PRESS m at the ride's weight)
      // (M4 w16, R-M4-58: and from the seat behind her hip back out to the roll's own, QUIVER_ROLL_SEAT, at the roll's
      //  weight: behind her hip and low, her calves and heels came 0.016-0.039 m from it and it went 0.075 m into the
      //  ground, Node roll row; the roll's press was tuned on that seat)
      // (its own weight too, up in 1/12 s as the dodge starts and down in 1/4 s after: the ride's comes in late)
      this._qRollW = this.player.dodging ? Math.min(1, this._qRollW + dt * 12) : Math.max(0, this._qRollW - dt * 4);
      let rw = coat ? 0 : Math.max(this._rideW, an?._srW ?? 0, this._qRollW);   // (over a coat it sits on the roll's seat already)
      const sx = seat.x + (QUIVER_ROLL_SEAT[0] - QUIVER_SEAT[0]) * rw, sy = seat.y + (QUIVER_ROLL_SEAT[1] - QUIVER_SEAT[1]) * rw, sz = seat.z + (QUIVER_ROLL_SEAT[2] - QUIVER_SEAT[2]) * rw;
      _vSeat.set(sx - (out > 0 ? out : 0), sy, sz + QUIVER_ROLL_PRESS * this._rideW).applyQuaternion(_qD.copy(bind).invert()).multiplyScalar(1 / sc);
    }
    if (an?.b?.loArmR && this._quiverTop) this._pushQuiver(an, sock, h, dt);
    // (M4 w0c fix round: her clothes turn the tube about its band, kitClear.js; a rotation vector in the pelvis's frame)
    const T = this._qTurn, ta = T.x * T.x + T.y * T.y + T.z * T.z;
    if (ta > 1e-14) {
      const a = Math.sqrt(ta), s = Math.sin(a / 2) / a;
      _qS._x = T.x * s; _qS._y = T.y * s; _qS._z = T.z * s; _qS._w = Math.cos(a / 2);
      sock.quaternion.premultiply(_qS);
    }
    // about the band: p' = q p + t, with t = h - q h (plus the shove, pelvis frame)
    _vA.copy(h).applyQuaternion(sock.quaternion);
    sock.position.copy(h).sub(_vA);
    if (this._qOff) sock.position.add(this._qOff);
    sock.position.add(this._qCloth);        // (M4 w0c fix round: off her clothes, kitClear.js)
    sock.position.add(this._qPull);         // (M4 w16, R-M4-58: in to her hip, kitClear.js _seatQuiver)
    // (M4 wave 0, D2) over a long coat the quiver hangs this much further out to her right on its belt (metres; the
    // outfit sets model.userData.quiverOut: the coat's side lies where the Starter's legs-only hang left room)
    // (M4 wave 0, D2) over a long coat the quiver hangs quiverOut further out to her right on its belt (the outfit sets
    // model.userData.quiverOut: the coat's side lies where the Starter's legs-only hang left room); (M4 w0c fix round 2)
    // the seat puts the tube in against her hip and behind her arm, not out in the air beside it
    sock.position.add(_vSeat);
    // (M4 w17, A-stow-clearance) crouched, the foot kept QUIVER_FLOOR over the ground: lifted on its belt, straight up;
    // and her right shin and heel kept off the tube, on the pose as it ends
    this._liftQuiver(an, sock, par, crouch, dt);
    this._legGuard(an, sock, par);
    sock.updateWorldMatrix(false, false);
    this._quiverStrap(sock, par, bind);
  }

  /**
   * (M4 w22, kit lane) THE QUIVER'S STRAP, seen. Over a long coat the quiver hangs out on its belt past the coat's side
   * (quiverOut and the roll's seat, above), a hand off her hip, and from behind nothing held it: it looked as if it floated
   * (filmed: kVeilWalkBack, kVeilCrouchBack). A leather strap is drawn from the tube's band (the hanger's pivot, as posed
   * now) in to her belt (where the band sits on the Starter's seat, QUIVER_SEAT, under the coat's side): STRAP_W wide,
   * STRAP_T thick. Only over a long coat (on the Starter the tube hangs against her hip). A child of the hanger's parent
   * (the pelvis), set in its frame each frame; one draw, no shadow.
   * (M4 w23, R-M4-82 item 3) it HANGS: filmed from behind, the straight box read as a stick. Now a strip of leather with a
   * flat section (STRAP_W by STRAP_T) whose middle drops STRAP_SAG below the line (down, square to it), its broad face
   * turned toward her back, and the strap's free end hanging STRAP_TAIL straight down from the buckle at her belt. Its
   * corners are written in the pelvis's frame each frame (no allocation; 56 vertices).
   */
  _quiverStrap(sock, par, bind) {
    const ud = this.player.model.userData, coat = ud.quiverOut > 0 || ud.clothPad > 0;
    let S = this._qStrap;
    const on = coat && this.attached && !!this._quiverHang;
    if (!on) { if (S) S.visible = false; return; }
    if (!S) {
      S = this._qStrap = new THREE.Mesh(strapGeometry(), new THREE.MeshStandardMaterial({ color: STRAP_COLOR, roughness: 0.8, metalness: 0 }));
      S.name = 'quiverStrap'; S.castShadow = false; S.receiveShadow = true; S.frustumCulled = false; S.matrixAutoUpdate = true;
      S.userData.heroPart = 'stowkit:strap';
    }
    if (S.parent !== par) par.add(S);
    S.visible = true;
    S.position.set(0, 0, 0); S.quaternion.identity(); S.scale.set(1, 1, 1);
    const pe = par.matrixWorld.elements, sc = (pe[0] * pe[0] + pe[1] * pe[1] + pe[2] * pe[2]) ** 0.5 || 1;
    // the band now (the pelvis's frame): the hanger's pivot as posed
    _sA.copy(this._quiverHang).applyQuaternion(sock.quaternion).add(sock.position);
    // her belt: the band on the Starter's seat, turned as the hanger's bind
    _sB.set(QUIVER_SEAT[0], QUIVER_SEAT[1], QUIVER_SEAT[2]).applyQuaternion(_qD.copy(bind).invert()).multiplyScalar(1 / sc).add(this._quiverHang);
    _sD.subVectors(_sA, _sB);
    const L = _sD.length();
    if (L < 1e-6) { S.visible = false; return; }
    _sD.multiplyScalar(1 / L);
    // the world's down and her back, in the pelvis's frame (unit)
    _sM.copy(par.matrixWorld).invert();
    _sG.set(0, -1, 0).transformDirection(_sM);
    const me = this.player.model.matrixWorld.elements;
    _sK.set(-me[8], -me[9], -me[10]).transformDirection(_sM);
    // the sag: down, square to the line (a strap hung from both ends drops its middle; none if the line is plumb)
    _sN.copy(_sG).addScaledVector(_sD, -_sG.dot(_sD));
    const sagL = _sN.length();
    if (sagL > 1e-4) _sN.multiplyScalar(1 / sagL);
    const sag = STRAP_SAG / sc * Math.min(1, sagL * 1.5);
    const w = STRAP_W / sc / 2, t = STRAP_T / sc / 2;
    const pos = S.geometry.getAttribute('position'), a = pos.array;
    // its broad face toward her back (the lens behind her), square to the strip; the width across it
    const ring = (r, P, T) => {
      _sN.copy(_sK).addScaledVector(T, -_sK.dot(T));
      if (_sN.lengthSq() < 1e-8) _sN.copy(_sG).addScaledVector(T, -_sG.dot(T));
      _sN.normalize(); _sW.crossVectors(T, _sN).normalize();
      for (let c = 0; c < 4; c++) {
        const sw = c === 0 || c === 3 ? -w : w, sn = c < 2 ? -t : t, q = (r * 4 + c) * 3;
        a[q] = P.x + _sW.x * sw + _sN.x * sn; a[q + 1] = P.y + _sW.y * sw + _sN.y * sn; a[q + 2] = P.z + _sW.z * sw + _sN.z * sn;
      }
    };
    // the run, belt to band: the straight line dropped by sag * 4u(1-u) (a parabola); its tangent by the same
    const nSag = _sP.copy(_sG).addScaledVector(_sD, -_sG.dot(_sD)); if (nSag.lengthSq() > 1e-8) nSag.normalize();
    const nx = nSag.x, ny = nSag.y, nz = nSag.z;
    for (let r = 0; r <= STRAP_N; r++) {
      const u = r / STRAP_N, h = sag * 4 * u * (1 - u), dh = sag * 4 * (1 - 2 * u) / L;
      _sA.set(_sB.x + _sD.x * L * u + nx * h, _sB.y + _sD.y * L * u + ny * h, _sB.z + _sD.z * L * u + nz * h);
      _sT.set(_sD.x + nx * dh, _sD.y + ny * dh, _sD.z + nz * dh).normalize();
      ring(r, _sA, _sT);
    }
    // the free end from the buckle at her belt, straight down
    _sT.copy(_sG);
    for (let r = 0; r < 3; r++) { _sA.copy(_sB).addScaledVector(_sG, STRAP_TAIL / sc * r / 2).addScaledVector(_sK, STRAP_T / sc); ring(STRAP_N + 1 + r, _sA, _sT); }
    pos.needsUpdate = true;
    S.geometry.computeVertexNormals();
    S.geometry.computeBoundingSphere();
  }

  /**
   * (M4 w17, A-stow-clearance) The tube's line (band to foot, as posed now) against her right shin and heel: under
   * QUIVER_LEG_CLEAR, the hanger moves square to the tube, away from the bone, by the shortfall (at most
   * QUIVER_LEG_SHOVE_MAX). Not eased: it holds on every pose the solve ends with, kitClear.js's re-solves included, and the
   * shin moves smoothly so it does. Not over a long coat (its seat and pad are tuned there), not in a roll (the roll's
   * press packs it). No allocation.
   */
  _legGuard(an, sock, par) {
    const b = an?.b, ud = this.player.model.userData;
    if (!b?.calfR || !b.footR || !this._quiverFootC || ud.quiverOut > 0 || ud.clothPad > 0) return;
    if (this._rideW > 0.02 || (an._srW ?? 0) > 0.02) return;
    // (only on the ground at a sprint or crouched, where her shin swings in under and behind the tube: everywhere, it
    //  moved the quiver in a jump into the stowed bow, 17 mm, bow-quiver.test.mjs, and on the steps. Not in a roll: on
    //  the Starter page at f40cfa7a it held the quiver through the roll's first frames, before the ride weighs in, and
    //  her folding calf came 0.006 m from it (A-stow-clearance dodge, bar 0.05; 0.082 at 47b1a0d2))
    const pl = this.player;
    if (pl.grounded === false || pl.dodging || pl.mantling || pl.sliding || pl.climbing || !(pl.sprinting || pl.crouching)) return;
    _mQ.copy(par.matrixWorld).invert();
    const pe = par.matrixWorld.elements, sc = (pe[0] * pe[0] + pe[1] * pe[1] + pe[2] * pe[2]) ** 0.5 || 1;
    (b.ballR || b.footR).bone.updateWorldMatrix(true, false);
    _pL0.copy(this._quiverHang).applyQuaternion(sock.quaternion).add(sock.position);   // the band (the hanger's pivot)
    _pL1.copy(this._quiverFootC).applyQuaternion(sock.quaternion).add(sock.position);   // the bottom's middle
    _pB.setFromMatrixPosition(b.calfR.bone.matrixWorld).applyMatrix4(_mQ);
    _pC.setFromMatrixPosition(b.footR.bone.matrixWorld).applyMatrix4(_mQ);
    const QS = _QL;
    QS[0] = 9;
    _segPush(_pB, _pC, _pL0, _pL1, QS);
    if (b.ballR) { _pA.setFromMatrixPosition(b.ballR.bone.matrixWorld).applyMatrix4(_mQ); _segPush(_pC, _pA, _pL0, _pL1, QS); }
    const clear = (QUIVER_LEG_CLEAR + this._quiverFootR) / sc;
    if (!(QS[0] < clear)) return;
    const cap = QUIVER_LEG_SHOVE_MAX / sc;
    let cw = an._crouchW;
    if (!(cw > 0)) cw = 0;
    if (cw < 0.5) {
      let m = clear - QS[0];
      if (m > cap) m = cap;
      sock.position.x += QS[1] * m; sock.position.y += QS[2] * m; sock.position.z += QS[7] * m;
      return;
    }
    // (crouched, her trailing shin lies near level UNDER the tube's foot (Node crouch walk: the foot 0.03 m over it, axis to
    //  bone), and the square push went sideways 0.12 m and short: the tube rides up its belt instead, straight up, as far as
    //  opens the gap, found by halving)
    _vA.set(0, 1, 0).transformDirection(_mQ);
    let lo = 0, hi = cap;
    if (this._legGap(_vA, hi, b) >= clear) for (let i = 0; i < 7; i++) { const u = (lo + hi) / 2; if (this._legGap(_vA, u, b) < clear) lo = u; else hi = u; }
    sock.position.addScaledVector(_vA, hi);
  }

  /** (_legGuard) The gap of the tube's line (in _pL0, _pL1), moved `u` along `d`, to her right shin and heel (in _pB, _pC, _pA). */
  _legGap(d, u, b) {
    const QS = _QS;
    QS[0] = 9;
    _pT.copy(_pL0).addScaledVector(d, u); _pF.copy(_pL1).addScaledVector(d, u);
    _segPush(_pB, _pC, _pT, _pF, QS);
    if (b.ballR) _segPush(_pC, _pA, _pT, _pF, QS);
    return QS[0];
  }

  /**
   * (M4 w17, A-stow-clearance: the crouch walk's quiver foot 0.042 m over the terrain on the Starter page at 47b1a0d2, bar
   * 0.05 m crouched; Node stow-legs.mjs --legs read 0.014 m on flat ground.) Crouched (the weight `cw`), the quiver's
   * lowest bind point, posed, against the ground under it (the terrain's height there, or her feet's without one): a
   * shortfall under QUIVER_FLOOR lifts the whole quiver straight up (world up, taken into the pelvis's frame), at most
   * QUIVER_LIFT_MAX, eased in fast and out slowly, so it rides up its belt rather than dragging. No allocation.
   */
  _liftQuiver(an, sock, par, cw, dt) {
    let want = 0;
    const pl = this.player;
    // (crouched on her feet: not in a slide, a roll, a climb or the air)
    if (cw > 0.01 && this._quiverFoot && pl.crouching && !pl.dodging && !pl.sliding && !pl.mantling && pl.grounded !== false) {
      const e = par.matrixWorld.elements, sc = (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) ** 0.5 || 1;
      _pF.copy(this._quiverFoot).applyQuaternion(sock.quaternion).add(sock.position);
      // (this frame's lift is not in it yet: take the last one back out)
      if (this._qLift > 0) { _vA.set(0, 1, 0).transformDirection(_mQ.copy(par.matrixWorld).invert()); _pF.addScaledVector(_vA, -this._qLift / sc); }
      _pF.applyMatrix4(par.matrixWorld);
      const T = an?.ctx?.terrain, gy = T?.getHeight ? T.getHeight(_pF.x, _pF.z) : this.player.position.y;
      const d = QUIVER_FLOOR - (_pF.y - gy);
      if (d > 0) want = (d < QUIVER_LIFT_MAX ? d : QUIVER_LIFT_MAX) * (cw > 1 ? 1 : cw);
    }
    let k = dt * (want > this._qLift ? 24 : 10);
    if (!(k > 0)) k = 0; else if (k > 1) k = 1;
    this._qLift += (want - this._qLift) * k;
    // (none of it carried into a roll: the roll's seat and press were tuned without it, and a crouch walk's lift
    //  still in it put her calf 0.026 m from the tube, Node stow-legs.mjs --legs --jitter 0.1)
    if (pl.dodging) this._qLift = 0;
    if (!(this._qLift > 1e-5)) { this._qLift = 0; return; }
    const e = par.matrixWorld.elements, sc = (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) ** 0.5 || 1;
    _vA.set(0, 1, 0).transformDirection(_mQ.copy(par.matrixWorld).invert());
    sock.position.addScaledVector(_vA, this._qLift / sc);
  }

  /**
   * (M4 w16, R-M4-58) The quiver's tube where it hangs now (its hanger as posed) against her right arm's and leg's lines:
   * the closest approach, axis to axis (m), as `_pushQuiver` reads them. kitClear.js's seat may not pull the tube nearer
   * them than KIT_CLEAR.Q_LIMB (or than they already are).
   */
  quiverLimbGap(an) {
    const sock = this.quiverSocket, b = an?.b;
    if (!sock || !this._quiverTop || !b?.loArmR || !b?.handR) return 9;
    const par = sock.parent;
    par.updateWorldMatrix(true, false);
    _mQ.copy(par.matrixWorld).invert();
    const pe = par.matrixWorld.elements, sc = (pe[0] * pe[0] + pe[1] * pe[1] + pe[2] * pe[2]) ** 0.5 || 1;
    _pT.copy(this._quiverTop).applyQuaternion(sock.quaternion).add(sock.position);
    _pF.copy(this._quiverFoot).applyQuaternion(sock.quaternion).add(sock.position);
    const QS = _QS;
    QS[0] = 9;
    b.handR.bone.updateWorldMatrix(true, false);
    _pA.setFromMatrixPosition(b.upArmR.bone.matrixWorld).applyMatrix4(_mQ);
    _pB.setFromMatrixPosition(b.loArmR.bone.matrixWorld).applyMatrix4(_mQ);
    _pC.setFromMatrixPosition(b.handR.bone.matrixWorld).applyMatrix4(_mQ);
    _segPush(_pA, _pB, _pF, _pT, QS);
    _segPush(_pB, _pC, _pF, _pT, QS);
    if (b.calfR && b.footR && b.thighR) {
      b.footR.bone.updateWorldMatrix(true, false);
      _pA.setFromMatrixPosition(b.thighR.bone.matrixWorld).applyMatrix4(_mQ);
      _pB.setFromMatrixPosition(b.calfR.bone.matrixWorld).applyMatrix4(_mQ);
      _pC.setFromMatrixPosition(b.footR.bone.matrixWorld).applyMatrix4(_mQ);
      _segPush(_pA, _pB, _pF, _pT, QS);
      _segPush(_pB, _pC, _pF, _pT, QS);
    }
    return QS[0] * sc;
  }

  /**
   * The arm's and the leg's push on the quiver (fix round 1), in the pelvis's frame: the closest approach of the right
   * upper arm + forearm to the tube from the band up, and of the right thigh + shin to the tube from the band down.
   * A gap under QUIVER_CLEAR SHOVES the tube sideways on its belt, square to itself, by what opens the gap (capped at
   * QUIVER_SHOVE_MAX), eased in fast and out slowly. (A turn about the band was tried first and measured: knocking the
   * arrows out swings the foot in, 18 cm at the cap, and the first run put the foot 3.7-5 cm into the skirt at idle and
   * 3 mm from the calf. Her arm and her leg are both inside the quiver, so a shove outward clears both.)
   * No allocation: module scratch and typed slots only.
   */
  _pushQuiver(an, sock, h, dt) {
    const par = sock.parent;
    _mQ.copy(par.matrixWorld).invert();
    // (the pelvis's frame may carry the armature's scale: the clearance is metres, taken into its units)
    const pe = par.matrixWorld.elements, sc = (pe[0] * pe[0] + pe[1] * pe[1] + pe[2] * pe[2]) ** 0.5 || 1;
    const ud = this.player.model.userData, clearL = (ud.quiverOut > 0 || ud.clothPad > 0 ? QUIVER_CLEAR_COAT : QUIVER_CLEAR) / sc;
    const b = an.b;
    b.handR.bone.updateWorldMatrix(true, false);       // (the arm's chain, posed this frame)
    _pA.setFromMatrixPosition(b.upArmR.bone.matrixWorld).applyMatrix4(_mQ);
    _pB.setFromMatrixPosition(b.loArmR.bone.matrixWorld).applyMatrix4(_mQ);
    _pC.setFromMatrixPosition(b.handR.bone.matrixWorld).applyMatrix4(_mQ);
    // the tube's top and foot now (the hold already in sock.quaternion), about the band, before this frame's shove
    _pT.copy(this._quiverTop).sub(h).applyQuaternion(sock.quaternion).add(h).add(_vSeat);
    _pF.copy(this._quiverFoot).sub(h).applyQuaternion(sock.quaternion).add(h).add(_vSeat);
    const hs = _pH.copy(h).add(_vSeat);
    const QS = _QS;
    QS[0] = 9; QS[3] = 0;
    _segPush(_pA, _pB, hs, _pT, QS);
    _segPush(_pB, _pC, hs, _pT, QS);
    if (b.calfR && b.footR && b.thighR) {
      b.footR.bone.updateWorldMatrix(true, false);
      _pA.setFromMatrixPosition(b.thighR.bone.matrixWorld).applyMatrix4(_mQ);
      _pB.setFromMatrixPosition(b.calfR.bone.matrixWorld).applyMatrix4(_mQ);
      _pC.setFromMatrixPosition(b.footR.bone.matrixWorld).applyMatrix4(_mQ);
      _segPush(_pA, _pB, hs, _pF, QS);
      _segPush(_pB, _pC, hs, _pF, QS);
    }
    const O = this._qOff, T = _vB;
    T.x = 0; T.y = 0; T.z = 0;
    if (QS[0] < clearL) {
      let m = clearL - QS[0];
      const cap = QUIVER_SHOVE_MAX / sc;
      if (m > cap) m = cap;
      T.x = QS[1] * m; T.y = QS[2] * m; T.z = QS[7] * m;
    }
    // in fast toward a larger shove, out slowly
    const grow = T.x * T.x + T.y * T.y + T.z * T.z > O.x * O.x + O.y * O.y + O.z * O.z;
    let k = dt * (grow ? 24 : 5);
    if (!(k > 0)) k = 0; else if (k > 1) k = 1;
    O.x += (T.x - O.x) * k; O.y += (T.y - O.y) * k; O.z += (T.z - O.z) * k;
  }

  /**
   * M4 wave 0 (w0c): HER LEGS KICK THE LANCE'S BUTT BACK. The lance hangs on its strap with its butt low at her left hip,
   * where her thighs swing (and a long coat's skirts ride them): in a sprint, a jump, a crouch and a draw they came within
   * 0.4-0.8 mm of it. Where a leg's line comes within LANCE_LEG_CLEAR of the lance's lower part (plus the coat's own pad,
   * `model.userData.clothPad`), the butt is pushed away from that leg by the shortfall (never in toward her middle, never
   * up or down), and the lance turns about its strap point on her upper back, so the strap stays put and the blade moves
   * the other way by much less. Eased in fast and out slowly, capped at LANCE_KICK_MAX. Runs after the carry's own solve
   * and re-poses the socket through it (`carry._pose`), so the gates' butt and tip are the kicked ones. No allocation.
   */
  _kickLance(an, dt) {
    const c = this.carry, model = this.player.model;
    const me = model.matrixWorld.elements, sc = (me[0] * me[0] + me[1] * me[1] + me[2] * me[2]) ** 0.5 || 1;
    _mQ.copy(model.matrixWorld).invert();           // world -> her frame (the carry's butt and tip are in it)
    const b = an.b, bt = c.butt, tp = c.tip;
    // the lance's lower part: the butt to 45 % of the way up
    _pT.copy(bt); _pF.copy(tp).sub(bt).multiplyScalar(0.45).add(bt);
    const QS = _QS;
    QS[0] = 9;
    b.footL.bone.updateWorldMatrix(true, false); b.footR.bone.updateWorldMatrix(true, false);
    for (let side = 0; side < 2; side++) {
      const th = side ? b.thighR : b.thighL, ca = side ? b.calfR : b.calfL, ft = side ? b.footR : b.footL;
      _pA.setFromMatrixPosition(th.bone.matrixWorld).applyMatrix4(_mQ);
      _pB.setFromMatrixPosition(ca.bone.matrixWorld).applyMatrix4(_mQ);
      _pC.setFromMatrixPosition(ft.bone.matrixWorld).applyMatrix4(_mQ);
      _segPush(_pA, _pB, _pT, _pF, QS);
      _segPush(_pB, _pC, _pT, _pF, QS);
    }
    let pad = model.userData.clothPad;
    if (!(pad > 0)) pad = 0;
    const clear = (LANCE_LEG_CLEAR + pad) / sc;
    const O = this._lKick, T = _vB;
    T.x = 0; T.y = 0; T.z = 0;
    // (M4 w17, A-stow-clearance: "crouchWalk: the lance comes 0.020 m from a calf/heel capsule", Starter page at
    //  47b1a0d2, bar 0.05; Node stow-legs.mjs --legs --jitter 0.25 read 0.021 at her left calf. Crouched, her trailing
    //  calf comes in UNDER the butt, which leans out behind her, and a level push could not open it: crouched, the push
    //  may lift the butt too, at the crouch's weight (never press it down))
    // (crouched on her feet only: in a slide the lift took the butt up into her belt, rung row stow, slide -0.083 -> -0.139 m)
    const pl = this.player;
    let cw = pl.crouching && !pl.sliding && pl.grounded !== false ? an._crouchW : 0;
    if (!(cw > 0)) cw = 0; else if (cw > 1) cw = 1;
    if (QS[0] < clear) {
      // the push, level (never up or down), and never in toward her middle (the butt is out at her left hip)
      let px = QS[1], pz = QS[7], py = QS[2] > 0 ? QS[2] * cw : 0;
      if (px * bt.x < 0) px = 0;
      const pl = (px * px + py * py + pz * pz) ** 0.5;
      if (pl > 1e-3) {
        let m = (clear - QS[0]) / pl;
        const cap = LANCE_KICK_MAX / sc;
        if (m > cap) m = cap;
        T.x = px * m; T.y = py * m; T.z = pz * m;
      }
    }
    // (R-M4-20: not while she rolls: her knees come up to her chest, and the kick turned the lance's butt out off her back)
    if (this._rideW > 0) { T.x *= 1 - this._rideW; T.y *= 1 - this._rideW; T.z *= 1 - this._rideW; }
    const grow = T.x * T.x + T.y * T.y + T.z * T.z > O.x * O.x + O.y * O.y + O.z * O.z;
    let k = dt * (grow ? 24 : 5);
    if (!(k > 0)) k = 0; else if (k > 1) k = 1;
    O.x += (T.x - O.x) * k; O.y += (T.y - O.y) * k; O.z += (T.z - O.z) * k;
    if (this.player.dodging) O.y = 0;   // (the crouch's lift is not carried into a roll, as the quiver's: _liftQuiver)
    if (O.x * O.x + O.y * O.y + O.z * O.z < 1e-10) return;
    // turn about the strap point: the butt moves by O, the lance keeps its length and still passes the strap
    const s = c.strapS > 0 ? c.strapS : 0.6, len = c.len;
    _pA.copy(tp).sub(bt).multiplyScalar(s).add(bt);    // the strap point
    bt.x += O.x; bt.y += O.y; bt.z += O.z;
    _pB.copy(_pA).sub(bt);
    const l = (_pB.x * _pB.x + _pB.y * _pB.y + _pB.z * _pB.z) ** 0.5 || 1;
    _pB.multiplyScalar(len / l);
    tp.copy(bt).add(_pB);
    c._pose();
  }

  /**
   * (R-M4-20) While she rolls, the lance is packed in to her back: moved LANCE_ROLL_PRESS m (at the ride's weight) straight
   * in toward her chest, along spine_02's own forward line. Standing, the lance lies 0.09-0.23 m off her clothes over her
   * back (it crosses outside the bow); in the roll the bow is laid beside it (BOW_ROLL), so there is room, and her back,
   * not the lance, meets the ground. kitClear.js still keeps it off her clothes afterwards.
   */
  _pressLance(an) {
    const c = this.carry, e = an.b?.spine2;
    if (!c || !e?.W) return;
    const me = this.player.model.matrixWorld.elements, sc = (me[0] * me[0] + me[1] * me[1] + me[2] * me[2]) ** 0.5 || 1;
    an._liveW(e.bone, _qA);
    _vA.set(0, 0, 1).applyQuaternion(_qB.copy(e.W).invert()).applyQuaternion(_qA);
    // (R-M4-30: the swing about her back's own forward line, the lower end (butt) about the upper (tip))
    if (SIDE_ROLL) { _qS.setFromAxisAngle(_vA, LANCE_ROLL_SWING * this._rideW); c.butt.sub(c.tip).applyQuaternion(_qS).add(c.tip); }
    _vA.multiplyScalar(LANCE_ROLL_PRESS * this._rideW / sc);
    c.butt.add(_vA); c.tip.add(_vA);
    if (SIDE_ROLL) { _vA.set(0, 1, 0).applyQuaternion(_qB).applyQuaternion(_qA).multiplyScalar(LANCE_ROLL_LIFT * this._rideW / sc); c.butt.add(_vA); c.tip.add(_vA); }
    c._pose();
  }

  attach() {
    if (this.attached || !this.entry) return this;
    const needsQuiverSocket = (() => { let n = false; this.entry.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton.bones.some((b) => b.name === QUIVER_SOCKET)) n = true; }); return n; })();
    if (needsQuiverSocket) this._ensureQuiverSocket();
    const needsSocket = (() => { let n = false; this.entry.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton.bones.some((b) => b.name === LANCE_SOCKET)) n = true; }); return n; })();
    if (needsSocket) this._ensureSocket();
    this._ensureBowSocket();
    this.meshes = bindPart(this.player.model, this.entry.root, 'stowkit', { castShadow: false });
    if (this.bowRide) { this.bowRide.position.set(0, 0, 0); this.bowRide.quaternion.identity(); this._rideW = 0; this.bowRide.updateMatrixWorld(true); }
    if (this.bowSocket) { this.bowSocket.position.set(0, 0, 0); this.bowSocket.quaternion.identity(); for (const m of this.meshes) this._bindBowSocket(m); }
    if (this.meshes[0]) fitPieces(this.meshes[0], this.player.model);
    for (const m of this.meshes) {
      this.u = installPieceMask(m.material);
      m.userData.orbitGear = true;        // the camera's body-clearance proxy samples it (player.js)
    }
    this.attached = true;
    this.setHidden(this.hidden);
    if (needsSocket && !this.carry) this._initCarry();
    if (needsQuiverSocket) this._initQuiver();
    this._initBowRide();
    return this;
  }

  /**
   * The carry solve's bind data, once, at the FIRST attach (Player
   * constructor: the skeleton is still in its bind pose — the animator does
   * not exist yet): the lance's butt and tip are the lowest / highest lance
   * vertices of the skinned kit.
   */
  _initCarry() {
    const m = this.meshes[0];
    if (!m || !this.socket) return;
    const g = m.geometry, P = g.getAttribute('_piece'), pos = g.getAttribute('position');
    if (!P) return;
    let lo = -1, hi = -1;
    for (let i = 0; i < pos.count; i++) {
      if ((Math.round(P.getX(i)) & PIECE.lance) === 0) continue;
      if (lo < 0 || pos.getY(i) < pos.getY(lo)) lo = i;
      if (hi < 0 || pos.getY(i) > pos.getY(hi)) hi = i;
    }
    if (lo < 0) return;
    this.player.model.updateMatrixWorld(true);
    const bw = new THREE.Vector3(), tw = new THREE.Vector3();
    m.getVertexPosition(lo, bw); m.localToWorld(bw);
    m.getVertexPosition(hi, tw); m.localToWorld(tw);
    const B = boneIndex(this.player.model);
    this.carry = new LanceCarry(this.player, this.socket, bw, tw, {
      pelvis: B.get('pelvis'), neck: B.get('neck_01'), spine2: B.get('spine_02'), spine3: B.get('spine_03'),
    });
  }

  /**
   * Per frame (HeroRig.update, after the animator): pose the lance socket by
   * the carry solve. Off while the stowed lance is collapsed (drawn).
   */
  solve(an, dt) {
    /* M1a weapons step 1: the bow's OWNER (the animator's handling, carryStow.js) decides which Sabina is drawn this step,
     * the kit's on her back or combat's in her hand. hero/index.js set the bits from combat's bow as it was LAST step
     * (combat runs after the player), so the grab drew both bows for a frame and the release neither */
    const own = an?.bowInHand ? an.bowInHand() : null;
    if (own !== null && this.attached) {
      const want = own ? (this.hidden | PIECE.bow) : (this.hidden & ~PIECE.bow);
      if (want !== this.hidden) this.setHidden(want);
    }
    const SC = an?._stowCap;
    if (SC) SC.on = false;
    // fix round 1: the first frame warms the per-frame solves so V8 optimizes them before play (carry.js `warm`)
    if (!this._warmed && an?.skull && this.attached) this._warm(an);
    if (this.attached && this.quiverSocket) this._solveQuiver(dt);
    if (!this.carry || !this.attached || !an?.skull) return;
    /* (M2 wave 0, D2 W2: not while the lance layer's carried line reads the carry (a draw's reach, a stow's seat:
     *  meleeLayer `_liveSocket`): the reset dropped the eased pose the kit's lance had been drawn at, and the fresh search
     *  stood the haft 0.10-0.21 m off it at a jog (the draw's first step, and the take, lanceDrawJog at 1d2de89)) */
    // (R-M4-19: ...nor while the right hand's draw reaches for it, meleeLayer `_rd`)
    if (this.hidden & PIECE.lance) { if (this.carry.out.active && !an.melee?._lc?.on && !an.melee?._rd) this.carry.reset(); this._lKick.set(0, 0, 0); return; }
    const aimW = an.aimWeight ?? 0;
    // (the camera off the root ctx once: see carry.js on loads through it)
    if (!this._cam) this._cam = this.player.ctx?.camera || null;
    this.carry.update(an, aimW, aimW > 0.05, dt, this._cam);
    if (an.b?.thighL && an.b?.calfL) this._kickLance(an, dt);
    if (this._rideW > 0.001) this._pressLance(an);
    this._carryFresh = true;
    // fix round 5: hand the solved shaft to the spring solver (world), so no
    // dyn_ chain — the wrap tail, the knot tail — passes through the lance
    if (SC) {
      const m = this.player.model.matrixWorld;
      SC.a.copy(this.carry.butt).applyMatrix4(m);
      SC.b.copy(this.carry.tip).applyMatrix4(m);
      SC.on = true;
    }
  }

  /**
   * Once, at the first frame the animator exists (fix round 1; see carry.js `warm` for why): the quiver's hang and push
   * run themselves on her real pose, with and without the lance's hold, then their eased state is put back.
   */
  _warm(an) {
    this._warmed = true;
    if (this.quiverSocket && this._quiverHang) {
      const s0 = this._quiverSwing, h0 = this.hidden;
      for (let i = 0; i < 1600; i++) { this.hidden = (i & 1) ? (h0 | PIECE.lance) : (h0 & ~PIECE.lance); this._solveQuiver(1 / 60); }
      this.hidden = h0; this._quiverSwing = s0; this._qOff.set(0, 0, 0);
      this._solveQuiver(0);
    }
    this.carry?.warm(an, this.player.ctx?.camera || null);
    this._lKick.set(0, 0, 0);
  }

  /**
   * M4 w0c fix round: per frame, AFTER her clothes moved this frame (HeroRig.update, after the outfit's swing): the bow,
   * the lance and the quiver move out of her clothes' way (kitClear.js). Then the lance's capsule for the cloth is the
   * moved one.
   */
  clearCloth(an, dt) {
    if (!this.attached || !an?.b) return;
    if (!this.clear) this.clear = new KitClear(this);
    this.clear.update(an, dt);
    const SC = an._stowCap;
    if (SC?.on && this.carry) {
      const m = this.player.model.matrixWorld;
      SC.a.copy(this.carry.butt).applyMatrix4(m);
      SC.b.copy(this.carry.tip).applyMatrix4(m);
    }
    this._lanceCap(an);
    this._staveCaps(an);
  }

  /**
   * (M4 w16 stow fix round, the blind judge's FIX LIST 1) The stowed lance for the cloth, where she stands THIS frame.
   * The cloth runs inside the animator, before the kit, and read `_stowCap` as the last frame left it, in world metres:
   * at a sprint (6.8 m/s) she has run 0.11 m on by then, so the wrap's tail was kept off a lance a hand behind the real
   * one and lay 0.047-0.06 m from the real shaft (Node rung4/a100.mjs sprint tails 0.0576 at acdb3a7a, bar 0.06; the
   * cloth kept it 0.17 m off the old one). So just before the cloth reads its capsules (propCaps.js setPropPre, the
   * `stowLance` slot) the moved lance is carried along by how far her model has moved since (its world position only;
   * the spring chains read `_stowCap`, kept the same). Only the move: standing still the capsule is the one the cloth met
   * before, to the bit (carried in spine_02's or her model's frame, the bench's turn to F16's heading after its reset
   * turned the first frame's capsule with her, and the tail in the lance draw at F16 went another way, into 0.063 of her
   * face from the side lens at 0.25 s, tail-side.test.mjs, bar 0.05; at acdb3a7a 0.021). Not in a roll (see below).
   */
  _lanceCap(an) {
    const SC = an._stowCap;
    if (!SC) return;
    if (this._lcAn !== an) {
      this._lcAn = an;
      this._lcP = new THREE.Vector3(); this._lcD = new THREE.Vector3(); this._lcOn = false;
      this._lcA = new THREE.Vector3(); this._lcB = new THREE.Vector3(); this._lcL0 = new THREE.Vector3(); this._lcL1 = new THREE.Vector3(); this._lcRB = null;
      setPropPre(an, 'stowLance', () => this._lanceCapNow(an));
      this._lcTA = new THREE.Vector3(); this._lcTB = new THREE.Vector3();
    }
    const model = this.player.model;
    if (!SC.on || !model) { if (this._lcOn) { this._lcOn = false; clearPropCap(an, 'stowLance'); clearPropCap(an, 'stowLanceTail'); } return; }
    this._lcP.setFromMatrixPosition(model.matrixWorld);
    this._lcOn = true;
    // (M4 w17, A100 dodge: ...and its ends in the frame of the bone the lance rides, for a roll, see _lanceCapNow)
    const rb = this.socket?.parent;
    this._lcRB = rb || null;
    if (rb) { _mL.copy(rb.matrixWorld).invert(); this._lcL0.copy(SC.a).applyMatrix4(_mL); this._lcL1.copy(SC.b).applyMatrix4(_mL); }
    setPropCap(an, 'stowLance', SC.a, SC.b, SC.r);
    setPropCap(an, 'stowLanceTail', SC.a, SC.b, SC.r + TAIL_LANCE_ADD);
  }

  /**
   * (M4 w18, R-M4-64) The wrap's tail's own copy of the stowed lance (propCaps.js `stowLanceTail`): the `stowLance` slot as
   * it was just set, or over a long coat, where that slot stays where the kit last laid the lance, the lance where it is
   * this frame: carried by the bone it rides in a roll, by her model's move otherwise (as `stowLance` is off a coat). Over
   * the coat the tail was kept off a lance a frame behind: A100 "sprint: wrap/knot tail 0.0567 m from the shaft" on one
   * Veil page of five and "dodge: 0.0582" on the rung 4 weapon page at 90887dfa (bar 0.06); Node margins.mjs --rung 4 over
   * six pages (other step patterns, gust phases and headings): the dodge -0.008 m, the sprint 0.055 m, 0.092 at the worst
   * with this copy. Not for the skirt: carried, it pressed the coat's skirt 5.9 mm into her legs (rung 4 row C1, bar 3).
   */
  _lanceTailCap(an, coat, rolling) {
    const SC = an._stowCap, model = this.player.model;
    if (!coat) { setPropCap(an, 'stowLanceTail', SC.a, SC.b, SC.r + TAIL_LANCE_ADD); return; }
    if (rolling && this._lcRB) {
      this._lcRB.updateWorldMatrix(true, false);
      this._lcTA.copy(this._lcL0).applyMatrix4(this._lcRB.matrixWorld); this._lcTB.copy(this._lcL1).applyMatrix4(this._lcRB.matrixWorld);
    } else {
      model.updateWorldMatrix(true, false);
      this._lcD.setFromMatrixPosition(model.matrixWorld).sub(this._lcP);
      this._lcTA.copy(SC.a).add(this._lcD); this._lcTB.copy(SC.b).add(this._lcD);
    }
    setPropCap(an, 'stowLanceTail', this._lcTA, this._lcTB, SC.r + TAIL_LANCE_ADD);
  }

  /**
   * (M4 w18, R-M4-64) True in the last part of a lance holster (from HOLSTER_TAIL_K of its time on). A104 "holster: the
   * haft within 0.010 m of the ponytail" on a Starter page at 90887dfa (bar 0.02): as the haft comes down onto her back
   * the wrap's tail lay where it lands, between the haft and her back, and the held haft's thin capsule (0.03 m) only
   * pressed it onto her back, the body winning; Node margins.mjs, A104 alone, ten Starter pages: 0.014-0.018 m on two,
   * the tail's last bones under the haft for the last four frames of the holster. So from then the tail is kept off the
   * place the lance lands (the carry's last laid line, as on the frame the holster ends), and is out of the way before
   * the haft gets there. With `k0` 0: any part of the holster.
   */
  _holsterLate(k0 = HOLSTER_TAIL_K) {
    const C = this.player.ctx?.combat?.melee;
    if (!C || C.stance !== 'holster') return false;
    return C._drawT / (C._holsterDur || 1) >= k0;
  }

  /**
   * (M4 w18, R-M4-64, A104) In a lance holster the wrap's tail alone (`stowLanceTail`; the skirt and the hair keep the
   * `stowLance` slot) meets the held haft fatter, HOLSTER_HAFT_R: it sweeps across her back several cm a frame, and with
   * the haft's own 0.03 m the tail's end went through it for a frame (Node margins.mjs, A104 alone, two Starter pages of
   * ten: 0.018 m, bar 0.02; 0.034-0.079 m over fifteen Starter and fifteen Veil pages with 0.04 m, while 0.05 and 0.07
   * left one page each at 0.023 and 0.019). From HOLSTER_TAIL_K of the holster on, it meets the place the lance lands
   * instead (see _holsterLate), once that capsule holds the haft whole; before that, within HOLSTER_LANE_D of it, one
   * capsule round both (the fix round). Not in the draw: a fatter haft there threw the tail up level (tail-shape.test.mjs
   * lanceDraw 9.7 deg under level, bar 12).
   */
  _holsterTailCap(an, model) {
    if (!this._holsterLate(0)) return;
    const H = propCaps(an).heldLance;
    H.pre?.();
    const rH = Math.max(HOLSTER_HAFT_R, H.r || 0), C = this.carry, laid = !!C && C.butt.lengthSq() > 1e-8;
    if (laid) {
      model.updateWorldMatrix(true, false);
      this._lcTA.copy(C.butt).applyMatrix4(model.matrixWorld);
      this._lcTB.copy(C.tip).applyMatrix4(model.matrixWorld);
    }
    // (the place the lance lands: late in the holster, and only once that capsule holds the held haft whole, so no frame
    //  lets the tail meet the moving haft thinner than it did the frame before)
    const hold = HOLSTER_TAIL_R - rH;
    if (laid && this._holsterLate() && (!H.on || (segDistW(_pH.set(H.a.x, H.a.y, H.a.z), this._lcTA, this._lcTB) <= hold
      && segDistW(_pH.set(H.b.x, H.b.y, H.b.z), this._lcTA, this._lcTB) <= hold))) {
      setPropCap(an, 'stowLanceTail', this._lcTA, this._lcTB, HOLSTER_TAIL_R);
      return;
    }
    if (!H.on) return;
    // (M4 w18 fix round, A104: the corridor from the haft to the place it lands, see HOLSTER_LANE_D)
    if (laid) {
      const da = _pH.set(H.a.x, H.a.y, H.a.z).distanceTo(this._lcTA);
      _pL0.copy(_pH).add(this._lcTA).multiplyScalar(0.5);
      const db = _pH.set(H.b.x, H.b.y, H.b.z).distanceTo(this._lcTB);
      _pL1.copy(_pH).add(this._lcTB).multiplyScalar(0.5);
      const d = Math.max(da, db), rc = rH + 0.5 * d;
      if (d < HOLSTER_LANE_D && rc <= HOLSTER_LANE_R) { setPropCap(an, 'stowLanceTail', _pL0, _pL1, rc); return; }
    }
    this._lcTA.set(H.a.x, H.a.y, H.a.z); this._lcTB.set(H.b.x, H.b.y, H.b.z);
    setPropCap(an, 'stowLanceTail', this._lcTA, this._lcTB, rH);
  }

  /** (the cloth's call, before it reads the slots: last frame's lance, moved as far as her model has moved since) */
  _lanceCapNow(an) {
    const SC = an._stowCap, model = this.player.model;
    // (M4 w17, R-M4-60: with the lance NOT on her back the slot is what the cloth read before 8e1eef0f, `_stowCap` as it
    //  stands now: the HELD haft, written there by the melee layer (meleeLayer.js "The held haft is a capsule in the
    //  spring solver"), or nothing. Once this slot had been set the cloth stopped reading `_stowCap` (cloth/rig.js), so
    //  in the guard the wrap's tail was no longer kept off the held haft by it, drifted in, and the haft's hair guard
    //  (hairClear 0.07) turned the haft up off the tail: Node lance-rows-bench guard after a sprint, the tip 0.054-1.134 m
    //  over the next 1.5 s at 47b1a0d2 (0.488-0.502 at 19ec5b7f); A101 ready-guard tip 0.563-0.834 m on 3 of 10 pages)
    if (!this._lcOn) {
      if (SC && SC.on) { setPropCap(an, 'stowLance', SC.a, SC.b, SC.r); setPropCap(an, 'stowLanceTail', SC.a, SC.b, SC.r + TAIL_LANCE_ADD); }
      // (M4 w17, A104 "holster: the haft came within 0.008 m of the ponytail", rung 4 page at 47b1a0d2: on the one frame
      //  the holster ends the lance is in neither place, out of her hand and not yet laid on her back (the kit lays it
      //  after the cloth), so the cloth met nothing and the wrap's tail stood where the lance lands; Node lance-rows-bench
      //  run 3, holster aim: the tail's end 0.007-0.015 m from the haft on that frame, 0.11 m and more the frame after.
      //  On that frame the cloth meets the lance where the carry last laid it, in her model's frame)
      else if (model && this.carry && this.player.ctx?.combat?.melee?.stance === 'holstered' && this.carry.butt.lengthSq() > 1e-8) {
        model.updateWorldMatrix(true, false);
        this._lcA.copy(this.carry.butt).applyMatrix4(model.matrixWorld);
        this._lcB.copy(this.carry.tip).applyMatrix4(model.matrixWorld);
        setPropCap(an, 'stowLance', this._lcA, this._lcB, SC?.r || 0.11);
        setPropCap(an, 'stowLanceTail', this._lcA, this._lcB, (SC?.r || 0.11) + TAIL_LANCE_ADD);
      } else { clearPropCap(an, 'stowLance'); clearPropCap(an, 'stowLanceTail'); }
      if (model) this._holsterTailCap(an, model);
      return;
    }
    if (!SC || !SC.on || !model) return;
    const ud = model.userData, coat = ud.quiverOut > 0 || ud.clothPad > 0;
    // (not in a roll: there her trunk turns over about her shoulder and the lance goes round with it, not along her
    //  root's travel; carried by the root it pressed the long coat's skirt into her legs, rung 4 row C1 roll 5.9 mm, bar 3,
    //  and the quiver 0.6 mm from her clothes, bar 4. In a roll the cloth meets it as before)
    // (M4 w17, A100 "dodge: wrap/knot tail 0.042-0.049 m from the shaft" on 2 of 11 Starter pages at 47b1a0d2, bar 0.06:
    //  in a roll the cloth met the lance where it lay LAST frame, and her trunk turns fast there. Now it meets it carried
    //  by the bone the lance rides (its strap's, spine_02), as that bone stands this frame; not over a long coat, below)
    if (this.player.dodging || (an._srW ?? 0) > 0.02) {
      const rb = this._lcRB;
      if (!rb || coat) { this._lanceTailCap(an, coat, true); return; }
      rb.updateWorldMatrix(true, false);
      SC.a.copy(this._lcL0).applyMatrix4(rb.matrixWorld); SC.b.copy(this._lcL1).applyMatrix4(rb.matrixWorld);
      setPropCap(an, 'stowLance', SC.a, SC.b, SC.r);
      this._lanceTailCap(an, false, true);
      return;
    }
    // (nor over a long coat: there the old layout stays (carry.js STOW_IN off), its skirt's rows were tuned on the capsule
    //  the cloth met before, and the tails keep off that lance at a sprint (Node rung4/a100.mjs --rung 4 at 1910ac23:
    //  sprint tails 0.0746). Carried, the roll that followed a run pressed the skirt 5.9 mm into her legs, rung 4 row C1)
    if (coat) { this._lanceTailCap(an, true, false); return; }
    model.updateWorldMatrix(true, false);
    const d = this._lcD.setFromMatrixPosition(model.matrixWorld).sub(this._lcP);
    if (d.lengthSq() < 1e-16) return;
    this._lcP.add(d);
    SC.a.add(d); SC.b.add(d);
    setPropCap(an, 'stowLance', SC.a, SC.b, SC.r);
    setPropCap(an, 'stowLanceTail', SC.a, SC.b, SC.r + TAIL_LANCE_ADD);
  }

  /**
   * (M4 w15 fix round, the blind judge's FIX LIST 3) The stowed bow for the wrap's tail (cloth/propCaps.js; cloth/rig.js
   * gives these to the tail only): its curved stave as STAVE_N capsules through STAVE_N + 1 cross-sections, and its string
   * tip to tip, read off the kit as drawn, after kitClear has moved it. In hLanceGrab3qb f36-f56 at f4cbbb85 the tail lay
   * through the stave: the straight `stowBow` capsule (carryStow.js) lies inside the bow's bend and follows the bow path's
   * estimate of the kit, 0.06-0.14 m off the stave as drawn while the lance is drawn (Node, lanceDraw). Each section is
   * the middle of the stave's vertices (not the string's: within 8 mm of the tip-to-tip line) within 3 % of its place
   * along the bow, found once in the kit file; each frame they are skinned (at most 12 a section). Off while the bow is
   * not on her back. The cloth reads them next frame (as `_stowCap`).
   */
  _staveCaps(an) {
    // (the cloth runs inside the animator, before this: it calls this again just before it reads the slots, propCaps.js
    //  setPropPre, so it meets the stave where this frame's spine has it, not a frame behind)
    if (this._stavePreAn !== an) { this._stavePreAn = an; setPropPre(an, STAVE_SLOTS[0], () => this._staveCaps(an)); }
    const m = this.meshes[0];
    // (M4 w22 kit lane: off in a roll. With the stave on the back panel (cloth/rig.js PANEL_STAVE), the tuck folds the
    //  panel over the bow's limbs and the stave's capsules shoved its points through to her side: rung 2's roll three
    //  runs -67.3 mm median with them, -60.8 without)
    const rolling = !!(this.player?.dodging || (an?._srW ?? 0) > 0.02);
    const on = this.attached && m && !(this.hidden & PIECE.bow) && !rolling;
    let S = this._stave;
    if (!on) { if (S?.on) { for (const k of STAVE_SLOTS) clearPropCap(an, k); clearPropCap(an, 'stowString'); S.on = false; } return; }
    if (!S || S.geo !== m.geometry) {
      const g = m.geometry, P = g.getAttribute('_piece'), pos = g.getAttribute('position');
      if (!P) return;
      const idx = []; for (let i = 0; i < pos.count; i++) if (Math.round(P.getX(i)) & PIECE.bow) idx.push(i);
      if (idx.length < 16) return;
      const v = (i) => new THREE.Vector3().fromBufferAttribute(pos, i);
      let lo = idx[0], hi = idx[0]; for (const i of idx) { if (pos.getY(i) < pos.getY(lo)) lo = i; if (pos.getY(i) > pos.getY(hi)) hi = i; }
      const A = v(lo), u = v(hi).sub(A), L = u.length(); u.normalize();
      // (the file's units to metres: the mesh's own scale at bind, times her model's)
      const sc = new THREE.Vector3().setFromMatrixScale(m.matrixWorld).x || 1;
      const tOf = idx.map((i) => { const q = v(i).sub(A), t = q.dot(u); return [i, t / L, q.addScaledVector(u, -t).length() * sc]; });
      const nodes = [];
      for (let k = 0; k <= STAVE_N; k++) {
        const c = k / STAVE_N, end = k === 0 || k === STAVE_N;
        let near = tOf.filter(([, t, perp]) => Math.abs(t - c) < 0.03 && (end || perp > 0.008)).map(([i]) => i);
        if (!near.length) near = [k === 0 ? lo : hi];
        const st = Math.max(1, Math.ceil(near.length / 12));
        nodes.push(near.filter((_, j) => j % st === 0));
      }
      S = this._stave = { geo: g, nodes, lo, hi, p: nodes.map(() => new THREE.Vector3()), v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), on: false };
    }
    // (its bones' world matrices now: the bow's socket and its parents; the lance's and the quiver's are not read)
    if (this.bowSocket) this.bowSocket.updateWorldMatrix(true, false);
    m.updateMatrixWorld();
    for (let k = 0; k < S.nodes.length; k++) {
      const out = S.p[k].set(0, 0, 0), N = S.nodes[k];
      for (const i of N) out.add(m.getVertexPosition(i, S.v));
      out.multiplyScalar(1 / N.length).applyMatrix4(m.matrixWorld);
    }
    for (let k = 0; k < STAVE_N; k++) setPropCap(an, STAVE_SLOTS[k], S.p[k], S.p[k + 1], STAVE_R + TAIL_PAD, STAVE_R + TAIL_SKIN);
    setPropCap(an, 'stowString', m.getVertexPosition(S.lo, S.a).applyMatrix4(m.matrixWorld), m.getVertexPosition(S.hi, S.b).applyMatrix4(m.matrixWorld), STRING_R + TAIL_PAD, STRING_R + TAIL_SKIN);
    S.on = true;
  }

  /** The carry solve's last report (gate A-lance-stow), or null. */
  carryInfo() {
    if (!this.carry) return null;
    const c = this.carry, o = c.out;
    const nul = (v) => (v === v ? v : null);      // (the solve writes NaN for "not measured this frame")
    return { ...o, armGap: nul(o.armGap), camGap: nul(o.camGap), tailGap: nul(o.tailGap), butt: c.butt.toArray(), tip: c.tip.toArray(), len: c.len, alpha0: c.alpha0 * 180 / Math.PI };
  }

  /** Remove the socket bone too (HeroRig.dispose). */
  dispose() {
    const r = this.detach();
    if (this.socket) { this.socket.removeFromParent(); this.socket = null; }
    if (this.quiverSocket) { this.quiverSocket.removeFromParent(); this.quiverSocket = null; }
    if (this.bowSocket) { this.bowSocket.removeFromParent(); this.bowSocket = null; }
    if (this.bowRide) { this.bowRide.removeFromParent(); this.bowRide = null; }
    if (this._qStrap) { this._qStrap.removeFromParent(); this._qStrap.geometry.dispose(); this._qStrap.material.dispose(); this._qStrap = null; }
    this.clear = null;
    this._quiverHang = null; this._pelvisBindQ = null; this._quiverTop = null; this._quiverFoot = null; this._quiverFootC = null;
    this.carry = null;
    return r;
  }

  /** Bitmask of pieces to collapse (PIECE.*). */
  setHidden(bits) {
    this.hidden = bits | 0;
    if (this.u) this.u.value = this.hidden;
  }

  detach() {
    const SC = this.player?.animator?._stowCap;
    if (SC) SC.on = false;                    // fix round 5: no stale lance capsule in the spring solver
    if (this._qStrap) this._qStrap.visible = false;
    if (!this.attached) return { skeletons: 0 };
    const r = releasePart(this.meshes, this.player);
    this.meshes = [];
    this.attached = false;
    return r;
  }

  info() {
    let tris = 0;
    for (const m of this.meshes) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    return { attached: this.attached, meshes: this.meshes.length, tris, hidden: this.hidden, extras: this.entry?.extras?.r5StowKit ?? null };
  }
}
