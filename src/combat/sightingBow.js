/**
 * THE SIGHTING BOW, as she earns and carries it (M4 area G-b; bible §8.1 "reward for three triangles", §16 "the
 * Sighting Bow hand-in [is] at the Saltrow guild house"). Its numbers are weapons.js `SIGHTING`; its held model is
 * tools/build/recipes/weapons/bow-sighting.mjs under the Sabina's contract (bow.js `glbBow`).
 *
 *   earn     every triangle she closes ('triangle-closed' {id}) is counted once; at SIGHTING.triangles the bow WAITS at
 *            the guild house's datum stud (an 'sighting-bow-waits' event and one field note)
 *   hand-in  within SIGHTING.handInM of the stud (level) it is hers: 'sighting-bow-granted', and it is the bow she
 *            carries from then on (key 1 readies `bowId`)
 *   carry    `carry('sabina-bow' | 'sighting-bow')`: which bow key 1 readies (the other waits, no slot, no level)
 *   save     the save field 'sightingBow': { tri: [ids], owned, carried }
 *   model    loaded on demand when it is hers (never a boot cost): the GLB row, the atlas's held material, the rig's
 *            bow solve; it replaces combat's stand-in in place, so the hand's node and the fade clone see one group
 *
 * Nothing here draws anything over the world. Every word is plain and from this file's WORDS (the HUD's toast).
 */
import { SIGHTING } from './weapons.js';
import { GUILD_STUD } from '../world/settlements/saltrow-layout.js';
import { heldMaterial } from '../hero/weaponAtlas.js';
import { saveFieldsOf } from '../game/save/fields.js';

export const WORDS = Object.freeze({
  waits: 'THREE TRIANGLES RULED — THE SIGHTING BOW WAITS AT THE GUILD HOUSE',
  granted: 'SIGHTING BOW — TWICE THE VIEW, A LONGER BREATH',
});

export class SightingBowKeeper {
  constructor(ctx, combat) {
    this.ctx = ctx;
    this.combat = combat;
    this.tri = new Set();
    this.owned = false;
    this.carried = false;
    this.model = null;
    this._loading = null;
    this.errors = 0;
    const ev = ctx.events;
    if (ev?.on) this._off = ev.on('triangle-closed', (e) => this.countTriangle(e?.id ?? null));
    try {
      saveFieldsOf(ctx).register('sightingBow', {
        get: () => ({ tri: [...this.tri], owned: this.owned, carried: this.carried }),
        set: (v) => this.restore(v),
      });
    } catch (err) { this.errors++; console.warn('[sighting] save field:', err?.message || err); }
  }

  /** Has she ruled enough triangles for the guild to give it? */
  get earned() { return this.tri.size >= SIGHTING.triangles; }
  /** Earned and not yet collected: it waits at the guild house. */
  get waiting() { return this.earned && !this.owned; }
  /** The bow key 1 readies. */
  get bowId() { return this.owned && this.carried ? SIGHTING.id : 'sabina-bow'; }

  countTriangle(id) {
    const before = this.earned;
    this.tri.add(id == null ? `t${this.tri.size + 1}` : String(id));
    if (!before && this.earned && !this.owned) {
      this.combat?.feedback?.toast?.(WORDS.waits);
      this.ctx.events?.emit?.('sighting-bow-waits', { at: { ...GUILD_STUD }, triangles: this.tri.size });
    }
  }

  /** Per frame (cheap): the hand-in at the stud. */
  update() {
    if (!this.waiting) return;
    const p = this.ctx.player?.position;
    if (!p) return;
    if (Math.hypot(p.x - GUILD_STUD.x, p.z - GUILD_STUD.z) <= SIGHTING.handInM) this.grant();
  }

  /** It is hers (the hand-in, or a fixture): carried from now on. Resolves once its model is in her hand's node. */
  grant({ carry = true, silent = false } = {}) {
    if (!this.owned) {
      this.owned = true;
      if (!silent) {
        this.combat?.feedback?.toast?.(WORDS.granted);
        this.ctx.events?.emit?.('sighting-bow-granted', { triangles: this.tri.size });
      }
    }
    if (carry) this.carry(SIGHTING.id);
    return this.load();
  }

  /** Which bow she carries; if the other one is in her hand now, the swap is the same as key 1's. */
  carry(id) {
    const want = id === SIGHTING.id && this.owned;
    if (want === this.carried) return;
    this.carried = want;
    const c = this.combat;
    const held = c?.activeWeapon?.id;
    if (held === 'sabina-bow' || held === SIGHTING.id) c.setWeapon(this.bowId);
  }

  restore(v) {
    this.tri = new Set(Array.isArray(v?.tri) ? v.tri.map(String) : []);
    this.owned = !!v?.owned;
    this.carried = this.owned && v?.carried !== false;
    if (this.owned) this.load();
    else if (this.combat?.activeWeapon?.id === SIGHTING.id) this.combat.setWeapon('sabina-bow');
  }

  /** The held model, once (a deferred row: no boot cost). */
  load() {
    if (this.model) return Promise.resolve(this.model);
    if (this._loading) return this._loading;
    const ctx = this.ctx, A = ctx.assets;
    this._loading = (async () => {
      try {
        if (!A?.models?.[SIGHTING.row]) await A?.loadExtra?.({ [SIGHTING.row]: { url: SIGHTING.url, targetHeight: 1.56, yaw: 0 } });
        const entry = A?.models?.[SIGHTING.row];
        const mat = entry ? heldMaterial('MI_Sighting_Held') : null;
        if (!entry || !mat) return null;
        const solve = ctx.player?.model?.userData?.rigProfile?.bow ?? null;
        const { glbBow } = await import('./bow.js');   // (already loaded in the game; kept lazy so Node rows can import this file)
        const m = glbBow(entry, mat, SIGHTING.id, solve);
        this._install(m);
        this.model = m;
        return m;
      } catch (err) {
        this.errors++;
        console.warn('[sighting] model:', err?.message || err);
        return null;
      } finally { this._loading = null; }
    })();
    return this._loading;
  }

  /** Put the new model where combat's stand-in hangs (the left hand's node), and drop the stand-in. */
  _install(m) {
    const c = this.combat;
    if (!c?._models) return;
    const old = c._models[SIGHTING.id];
    const node = old?.group?.parent ?? c._bowNode ?? null;
    m.group.visible = false;
    if (node) node.add(m.group);
    c._models[SIGHTING.id] = m;
    if (old && old !== m) {
      old.group.removeFromParent();
      old.dispose?.();
    }
    if (c.activeWeapon?.id === SIGHTING.id) c._applyWeaponModel();
    this.ctx.player?._collectMaterials?.();
  }

  dispose() {
    this._off?.();
    this._off = null;
  }
}
