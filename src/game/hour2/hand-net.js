import { buildFishingHut, hutFrame, hutToWorld } from '../../world/sites/fishing-hut.js';
import { PLACES, WRONG_TIDE_ID } from './plan.js';

/**
 * THE FISHING HUT AND ITS HAND NET, LIVE (Milestone 3, leg 5's 'hand-net'; bible §3 "a fishing hut (the first net)", §8.1
 * "Hand Net (fishing hut, hour 2)"). Owned by hour two's hub (./index.js): ctx.hour2.fishingHut.
 *
 *   the place    R8's point (plan.js PLACES.fishingHut, the Glass's shore 40 m from B2 toward the stud) is where she stands
 *                to take the net (the hut's FRONT). The hut stands north of the B2-stud line with its door to the line,
 *                so the walk from the stud meets the net's post first and leg 6's walk to B2 passes in front of it.
 *   the seam     ctx.world.sites['fishing-hut'] = { id, x, z, front, net, built, taken } (the runner's 'site:fishing-hut')
 *   the net      an E prompt at the hung net (hold 0.5 s): the satchel gets 'hand-net' (the loot convention, its toast and
 *                popup); src/combat/net.js puts it in the pouch from there (ensureNet's step). Once she holds it, or the
 *                pouch has it, the hung net is not drawn and the prompt is gone.
 *   when         the hut is built when hour two's leg 5 is in play ("The Wrong Tide" started or done, or the net already
 *                hers) and she is within BUILD_M of it; never in a staged frame (?shot) unless a staging asks
 *                (`ctx.hour2.fishingHut.force()`). So no accepted frame and no first-hour row holds it, as Benchmark 2.
 */
const BUILD_M = 260;
const PROMPT_R = 2.6;
/** The longest the hut waits off the scene for its shader to link (ms). */
const READY_WAIT_MS = 8000;
/** The reeds cut round the hut: lanes along local x at these local z, CLEAR_W wide (m). */
const CLEAR_X = [-6.6, 2.8], CLEAR_Z = [-1.2, 1.2, 3.6], CLEAR_W = 2.4;

/** The hut's frame: FRONT on R8's point, the door toward the B2-stud line from its north side. */
export function hutPlace() {
  const b2 = PLACES.b2, st = PLACES.guildStud;
  const ux = st.x - b2.x, uz = st.z - b2.z, L = Math.hypot(ux, uz);
  // the door faces the line's south-going normal (+z), so the hut itself stands on the north side of the line
  const toward = { x: -uz / L, z: ux / L };
  return { ...hutFrame({ front: PLACES.fishingHut, toward }), front: PLACES.fishingHut };
}

export class FishingHut {
  constructor(ctx) {
    this.ctx = ctx;
    this.place = hutPlace();
    this.site = null;
    this.entry = null;
    this._cols = [];
    this._forced = false;
    this._t = 0;
    this.record = { id: 'fishing-hut', x: +this.place.x.toFixed(2), z: +this.place.z.toFixed(2), yaw: +this.place.yaw.toFixed(4), front: { ...this.place.front }, net: null, built: false, taken: false };
    ctx.world = ctx.world || {};
    ctx.world.sites = { ...(ctx.world.sites || {}), 'fishing-hut': this.record };
  }

  /** Hers already: in the satchel, or the pouch owns one (cast, lying, or carried). */
  taken() {
    const c = this.ctx;
    return (c.inventory?.count?.('hand-net') ?? 0) > 0 || !!c.combat?.net?.owned;
  }

  force(on = true) { this._forced = !!on; this._t = 1; this.update(0); return this.record; }

  _want() {
    if (this._forced) return true;
    if (this.ctx.params?.has?.('shot')) return false;
    const w = this.ctx.quests?.[WRONG_TIDE_ID];   // the quest's spine (src/game/quest/spine.js)
    return !!(w?.started || w?.done) || this.taken();
  }

  _build() {
    const ctx = this.ctx, T = ctx.terrain;
    const site = buildFishingHut({ x: this.place.x, z: this.place.z, yaw: this.place.yaw, heightAt: (x, z) => T?.getHeight?.(x, z) ?? 0 });
    this.site = site;
    // Its shader is built here, while she is still far off, and the hut joins the scene once that shader is ready.
    // At cc2c1c6 it was built on first draw: one 49.7 ms frame at the hut (40.9 ms waiting in getProgramInfoLog).
    // renderer.compile walks visible objects only, so it runs on the group before the group is in the scene.
    const R = ctx.renderer;
    this._readyBy = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + READY_WAIT_MS;
    // (M4 wave 0, late shaders; the engine lane's smallest change here) built as the scene pass draws it (engine.compileAsDrawn:
    // the scene's target bound). With no target bound three built the screen's variant instead, a shader nothing draws:
    // two such builds were listed in A-late-programs at e1433ad8 (hour two's legs 5 and 6, at the hut)
    const E = ctx.engine;
    try { if (E?.compileAsDrawn) E.compileAsDrawn(site.group, ctx.camera, ctx.scene); else R?.compile?.(site.group, ctx.camera, ctx.scene); this.record.compiled = true; } catch (err) { this.lastError = String(err?.message || err); }
    if (this._forced || !R) this._show();
    this._clearReeds();
    const C = ctx.collision;
    if (C?.register) {
      for (const c of site.colliders) {
        try { this._cols.push(C.register({ kind: c.kind, ref: site.group, camera: c.id === 'fishing-hut', shape: c.shape })); } catch (err) { this.lastError = String(err?.message || err); }
      }
    }
    this.record.net = { x: +site.netAt.x.toFixed(2), y: +site.netAt.y.toFixed(2), z: +site.netAt.z.toFixed(2) };
    this.record.built = true;
  }

  /** Every program the renderer holds has finished linking (the parallel compile's own flag), or the wait is over. */
  _ready() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now >= this._readyBy) return true;
    for (const p of this.ctx.renderer?.info?.programs || []) {
      try { if (p && typeof p.isReady === 'function' && !p.isReady()) return false; } catch { /* released */ }
    }
    return true;
  }

  _show() {
    if (!this.site || this.site.group.parent) return;
    this.ctx.scene.add(this.site.group);
    this.record.shown = true;
  }

  /**
   * The ground round the hut is kept clear of reeds: the shore's carrizo bed stood through its walls and its shade at
   * cc2c1c6 (F65-net). Cut through the reeds' own contract (terrain.cutCover, the cut a Peg makes; cuts only ever grow),
   * three 2.4 m lanes along the hut from the drying frame to past the net's post.
   */
  _clearReeds() {
    const cut = this.ctx.terrain?.cutCover;
    if (typeof cut !== 'function') return;
    for (const lz of CLEAR_Z) {
      const a = hutToWorld(this.place, CLEAR_X[0], lz), b = hutToWorld(this.place, CLEAR_X[1], lz);
      try { cut([a.x, a.z, b.x, b.z], CLEAR_W); } catch (err) { this.lastError = String(err?.message || err); }
    }
  }

  _prompt() {
    const I = this.ctx.interactables, s = this.site;
    if (!I?.register || !s || this.entry) return;
    const V = this.ctx.camera?.position?.constructor;
    const p = s.netAt, pos = V ? new V(p.x, p.y, p.z) : { ...p };
    this.entry = I.register({
      position: pos, radius: PROMPT_R, hold: 0.5, label: 'TAKE THE HAND NET', sourceName: 'Fishing hut', once: true,
      loot: [{ id: 'hand-net', n: 1 }],
      onInteract: () => { this.ctx.events?.emit?.('item-taken', { item: 'hand-net', at: 'fishing-hut' }); this._sync(); },
    });
  }

  _sync() {
    const t = this.taken();
    this.record.taken = t;
    if (this.site) this.site.net.visible = !t;
    if (t && this.entry) { this.ctx.interactables?.unregister?.(this.entry); this.entry = null; }
    if (!t && this.site?.group.parent && !this.entry) this._prompt();
  }

  update(dt) {
    this._t += dt;
    if (this._t < 0.5) return;
    this._t = 0;
    const ctx = this.ctx;
    if (!this.site) {
      if (!this._want() || !ctx.scene || !ctx.terrain) return;
      const p = ctx.player?.position;
      if (!this._forced && p && Math.hypot(p.x - this.place.x, p.z - this.place.z) > BUILD_M) return;
      this._build();
    }
    if (!this.site.group.parent && this._ready()) this._show();
    this._sync();
  }

  report() { return { ...this.record, tris: this.site?.tris ?? 0, prompt: !!this.entry, lastError: this.lastError ?? null }; }

  dispose() {
    if (this.entry) this.ctx.interactables?.unregister?.(this.entry);
    for (const id of this._cols) { try { this.ctx.collision?.unregister?.(id); } catch { /* gone */ } }
    this.site?.dispose();
    this.site = null; this.entry = null; this._cols = [];
  }
}
