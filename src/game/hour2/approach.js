// @ts-check
/**
 * M3 wave 7, area E: THE SCAR-FOOT APPROACH, pure (no three, no DOM). Leg 6's 'scar-flight' passes the Scar's seventh post
 * 65-75 m over its ground with the Scar-foot field 70 m on. The law's sink is the same in a turn and in a straight line,
 * so that height takes about 40 s to lose whatever she does. Until wave 6 the pilot's hand (src/game/kite/pilot.js
 * toField) lost it in an orbit of 16 m over the field: 34.9 s of circling on the page at a1645fc.
 *
 * Here she flies it as a pilot lands a wing: one straight leg out past the field with the wind behind her (the OUT
 * leg), one turn, and one straight FINAL back onto the field's centre into the wind (the trade blows from 045, so the
 * final flies 045 and the out leg 225, over the beach). She turns when the height she has is what the final needs, at
 * the ground speed the wind will leave her flying into it, plus the turn's own loss and a margin. No orbit.
 *
 *   approachField(f, field, s, o)   the bearing she wants this step; `s` keeps the phase between steps
 *                                   ({ phase: 'out' | 'final' }); `o.finalDeg` the final's bearing (into the wind)
 * Frame: engine x = E, z = -N; a bearing b (deg, clockwise from north) is the direction (sin b, -cos b) (flight.js).
 */
import { KITE } from '../kite/flight.js';
import { bearingTo } from '../kite/pilot.js';

const dirOf = (/** @type {number} */ deg) => { const r = deg * Math.PI / 180; return { x: Math.sin(r), z: -Math.cos(r) }; };

/** The trade's wind comes from 045 (environment.js); the final flies into it. */
export const SCAR_FINAL_DEG = 45;

/**
 * @param {{ x: number, y: number, z: number, vx: number, vz: number }} f
 * @param {{ x: number, z: number, r: number, g: number }} field
 * @param {{ phase?: 'out' | 'final', turnAt?: object, side?: number }} s
 * @param {{ finalDeg?: number, marginM?: number, spareKeepM?: number }} [o]
 *   finalDeg: the final's bearing (into the wind); marginM: the height over the final's need she turns with (10 of 10
 *   trial winds and 7 steady ones on the field at 8 and 1: ./approach.test.mjs); spareKeepM: on the final, the S-turns
 *   stop with this much height still over the straight glide to the centre
 * @returns {{ want: number, phase: 'out' | 'final', d: number, aglField: number, needM: number, spareM?: number }}
 */
export function approachField(f, field, s, { finalDeg = SCAR_FINAL_DEG, marginM = 8, spareKeepM = 1 } = {}) {
  const d = Math.hypot(field.x - f.x, field.z - f.z), aglField = f.y - field.g;
  const out = dirOf(finalDeg + 180);
  // the ground speed into the wind on the final: the wind's share along the out leg is the same, the other way
  const vg = Math.hypot(f.vx, f.vz);
  const along = Math.max(-3, Math.min(3, vg - KITE.air));
  const ratioUp = Math.max(2.5, (KITE.air - along) / KITE.sink);
  // a half turn at the bar's full rate, in metres of height
  const turnM = (Math.PI / KITE.turnRate) * KITE.sink;
  const needM = d / ratioUp + turnM + marginM;
  if (!s.phase) s.phase = 'out';
  if (s.phase === 'out') {
    // how far past the centre she is, down the out leg (positive once she is past it)
    const past = (f.x - field.x) * out.x + (f.z - field.z) * out.z;
    if (aglField <= needM && (past > 0 || aglField <= d / ratioUp + marginM)) {
      s.phase = 'final';
      s.turnAt = { x: +f.x.toFixed(1), z: +f.z.toFixed(1), aglField: +aglField.toFixed(1), d: +d.toFixed(1), needM: +needM.toFixed(1) };
    }
  }
  if (s.phase === 'out') {
    // onto the line through the centre on the out leg's bearing, 400 m past it: she joins it and holds it
    const aim = { x: field.x + out.x * 400, z: field.z + out.z * 400 };
    return { want: bearingTo(f.x, f.z, aim), phase: 'out', d, aglField, needM };
  }
  // the final, into the wind. She turned with height in hand (the margin: never short of the field), and she spends what
  // is left with S-turns across the final's line, 50 deg either side and at most 12 m off it, a pilot's way of losing
  // height on a final (not a turn back over the field). With none to spare: the track on the centre, then straight on
  const fin = dirOf(finalDeg), right = dirOf(finalDeg + 90);
  const before = (field.x - f.x) * fin.x + (field.z - f.z) * fin.z, lateral = (f.x - field.x) * right.x + (f.z - field.z) * right.z;
  const ratioNow = Math.max(2, vg / KITE.sink);
  const spareM = aglField - Math.max(0, before) / ratioNow - KITE.landAglM;
  if (before > 8 && spareM > spareKeepM) {
    if (!s.side) s.side = lateral > 0 ? -1 : 1;
    if (lateral * s.side > 12) s.side = -s.side;
    return { want: (finalDeg + s.side * 50 + 360) % 360, phase: 'final', d, aglField, needM, spareM };
  }
  return { want: before > 4 ? bearingTo(f.x, f.z, field) : finalDeg, phase: 'final', d, aglField, needM, spareM };
}
