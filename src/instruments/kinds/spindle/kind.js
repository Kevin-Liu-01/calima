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

const Base = liveKindClass({ id: SPINDLE_ID, displayName: 'Spindle', bodyRadius: 0.9, maxHealth: 700 });

export class SpindleLive extends Base {
  constructor(ctx, manager, opts = {}) {
    super(ctx, manager, opts);
    this.ringRules = new SpindleRing();
  }

  /** Dust on it (the status seam: Clouded): the ring stops and the bearing is exposed (IK5). */
  onStatus(id, seconds) { this.ringRules.onStatus(id, seconds); return super.onStatus?.(id, seconds); }

  animateKind(dt) {
    this.ringRules.step(dt);
    this.ringRules.events.length = 0;
    if (this.tools.ring) this.tools.ring.rotation.y = this.ringRules.angle;
  }
}

export const SPINDLE_KIND = Object.freeze({
  id: SPINDLE_ID, Cls: SpindleLive, sizeClass: SPINDLE_ROSTER.cls, height: SPINDLE_ROSTER.H,
  spec: Object.freeze({ url: SPINDLE_URL, targetHeight: SPINDLE_ROSTER.H, yaw: 0 }),
});
export { SPINDLE_RULES };
