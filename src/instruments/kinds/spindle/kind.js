import { liveKindClass } from '../kiln/live-kind.js';
import { M3_LIVE_URLS } from '../kiln/files.js';
import { SpindleRing, SPINDLE_RULES } from './rules.js';
import { SPINDLE_ROSTER } from './form.js';

/**
 * THE SPINDLE AS A LIVE KIND (Milestone 3 wave 3c, area C; BUILD M3.4, IK5; surfaced in wave 4, once the owner had
 * accepted its form as it is). Its body is the surfaced GLB (gen-m3-art.mjs, public/models/instruments/spindle.glb) on
 * the accepted form; its level ring is the GLB's `ring` node, spinning about the hub (SpindleRing: full speed 1.2 turns a
 * second, stopped while Dust holds it).
 *
 * At the Yards it is the encounter's escort (./../kiln/yards.js puts the encounter's SpindleEscort pose on it: 6-9 m off
 * the awake Kiln, toward her when she is near). Its lamp: wary while it escorts, hostile while it sees her, calm when
 * the Yards are quiet.
 */
export const SPINDLE_ID = 'spindle';
export const SPINDLE_URL = M3_LIVE_URLS.spindle;

/** How far the staff is drawn up before it is levelled (m), and how far it tilts forward from upright (rad). */
const LIFT = 2.2, LEVEL = 1.99;

const Base = liveKindClass({ id: SPINDLE_ID, displayName: 'Spindle', bodyRadius: 0.9, maxHealth: 700 });

export class SpindleLive extends Base {
  constructor(ctx, manager, opts = {}) {
    super(ctx, manager, opts);
    this.ringRules = new SpindleRing();
    /** The staff thrust it draws (the Yards' fight binds its own: ../kiln/yards.js). */
    this.thrustRules = null;
    this._lift = 0; this._level = 0;
  }

  /** Dust on it (the status seam: Clouded): the ring stops and the bearing is exposed (IK5). */
  onStatus(id, seconds) { this.ringRules.onStatus(id, seconds); return super.onStatus?.(id, seconds); }

  animateKind(dt) {
    this.ringRules.step(dt);
    this.ringRules.events.length = 0;
    if (this.tools.ring) this.tools.ring.rotation.y = this.ringRules.angle;
    this._staff(dt);
  }

  /**
   * The thrust, drawn from its phase: in the wind-up the staff is drawn up out of the hub (LIFT m) and levelled toward her
   * (LEVEL rad: its point at chest height 3 m ahead, over the ring); it stays levelled through the dash; in the recovery
   * it stands again and goes home.
   */
  _staff(dt) {
    const T = this.thrustRules, st = this.tools.staff, p = T?.phase ?? null;
    if (!st) return;
    const k = p === 'windup' ? T.t / SPINDLE_RULES.thrustWindupS : 0;
    const wantLift = p === 'dash' ? 1 : p === 'windup' ? Math.min(1, k / 0.55) : p === 'recover' ? 1 : 0;
    const wantLevel = p === 'dash' ? 1 : p === 'windup' ? Math.max(0, Math.min(1, (k - 0.4) / 0.6)) : 0;
    const go = (v, w, r) => v + Math.max(-r * dt, Math.min(r * dt, w - v));
    this._level = go(this._level, wantLevel, p === 'dash' ? 20 : 4);
    this._lift = this._level > 0.2 ? 1 : go(this._lift, wantLift, p ? 5 : 1.6);
    if (!this._y0) this._y0 = st.position.y || 1e-6;
    st.position.y = this._y0 + LIFT * this._lift;
    st.rotation.x = LEVEL * this._level * this._level * (3 - 2 * this._level);
    this.body.rotation.x = p === 'windup' ? -0.05 * Math.min(1, k * 2) : p === 'dash' ? 0.1 : this.body.rotation.x * Math.max(0, 1 - 6 * dt);
  }
}

export const SPINDLE_KIND = Object.freeze({
  id: SPINDLE_ID, Cls: SpindleLive, sizeClass: SPINDLE_ROSTER.cls, height: SPINDLE_ROSTER.H,
  spec: Object.freeze({ url: SPINDLE_URL, targetHeight: SPINDLE_ROSTER.H, yaw: 0 }),
});
export { SPINDLE_RULES };
