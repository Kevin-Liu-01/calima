import { liveKindClass } from '../kiln/live-kind.js';
import { DavitBrain, DAVIT_RULES } from './rules.js';
import { DAVIT_ROSTER } from './form.js';
import { M3_LIVE_URLS } from '../kiln/files.js';

/**
 * THE DAVIT AS A LIVE KIND (Milestone 3 wave 3c, area C; BUILD M3.4, IK6). Its body is the surfaced GLB
 * (gen-m3-art.mjs, public/models/instruments/davit.glb: wave 3c's cab lantern upright on the roof's right-front corner,
 * no round lamp on the cab's face); its brain is a `DavitBrain` (./rules.js), stepped by whoever stands it (the Yards:
 * ../kiln/yards.js, with the Yards' Kilns as `world.instruments`). Drawn from the brain: its pose; one rack plate taken
 * off the rack per repair or per plate shot off (the plates are the GLB's own `plate1..3` nodes, the highest number
 * first); the lamp calm while it follows or idles, wary while it walks to a repair or re-seats one, dark when spent.
 */
export const DAVIT_ID = 'davit';
export const DAVIT_URL = M3_LIVE_URLS.davit;

/** The hook's bearing off the hull's nose (rad, to its right), its cable's length at rest and how far it is let down (m). */
const BOOM = Math.atan2(0.75, 1.90), CABLE_M = 1.09, HOOK_DROP = 1.35;

const Base = liveKindClass({ id: DAVIT_ID, displayName: 'Davit', bodyRadius: 1.3, maxHealth: 800 });

export class DavitLive extends Base {
  constructor(ctx, manager, opts = {}) {
    super(ctx, manager, opts);
    this.brain = opts.brain || new DavitBrain({ x: this.position.x, z: this.position.z, heading: this.heading });
    /** The Hook Swing it draws (the Yards' fight binds its own: ../kiln/yards.js). */
    this.hookRules = null;
  }

  drive(dt = 0) {
    const B = this.brain;
    this.pose.x = B.x; this.pose.z = B.z;
    const H = this.hookRules;
    if (H?.busy) {
      // the Hook Swing: the hull turns so that the hook (BOOM rad right of its nose) is wound back and swept through her
      const want = H.bearing + H.yaw() - BOOM, q = Math.atan2(Math.sin(want - this.pose.heading), Math.cos(want - this.pose.heading)), r = H.phase === 'windup' ? 2.6 : 9;
      this.pose.heading += Math.max(-r * dt, Math.min(r * dt, q));
      super.drive(dt);
      return;
    }
    // it turns to its way at 1.2 rad/s at most (the brain's heading is the way it walks, which can swing at once)
    const e = Math.atan2(Math.sin(B.heading - this.pose.heading), Math.cos(B.heading - this.pose.heading));
    this.pose.heading += Math.max(-1.2 * dt, Math.min(1.2 * dt, e));
    super.drive(dt);
  }

  animateKind() {
    const B = this.brain, H = this.hookRules, hk = this.tools.hook, cb = this.tools.cable;
    if (hk && cb) {
      // the hook is let down HOOK_DROP m on its cable and swings out from the sheave
      const dn = H ? H.drop() * HOOK_DROP : 0, o = H ? H.out() * 0.5 : 0;
      if (this._hy === undefined) this._hy = hk.position.y;
      cb.scale.y = (CABLE_M + dn) / CABLE_M;
      cb.rotation.x = -o; hk.rotation.x = -o;
      hk.position.y = this._hy - dn * Math.cos(o); hk.position.z = (this._hz ?? (this._hz = hk.position.z)) + dn * Math.sin(o);
    }
    // the rack shows what is left: plate3 goes first, then plate2, then plate1
    for (let i = 1; i <= DAVIT_RULES.plates; i++) { const p = this.tools[`plate${i}`]; if (p) p.visible = i <= B.plates; }
    this.lampWant = B.state === 'spent' ? 'dark' : (B.state === 'to-repair' || B.state === 'reseating') ? 'wary' : H?.busy ? 'hostile' : 'calm';
    this.awake = B.state !== 'idle' && B.state !== 'spent';
  }
}

export const DAVIT_KIND = Object.freeze({
  id: DAVIT_ID, Cls: DavitLive, sizeClass: DAVIT_ROSTER.cls, height: DAVIT_ROSTER.H,
  // the GLB's own height (its r5Size: 4.1775 m, the sheave's top under the roster's 4.2) so the normaliser scales by 1
  spec: Object.freeze({ url: DAVIT_URL, targetHeight: 4.1775, yaw: 0 }),
});
