/**
 * CALIMA · the loadout: which armor variant she wears and what it does (armory W1;
 * bible §4.1, §4.7; plan E43 is the W3 equip panel that drives this).
 *
 *   hero.loadout.equipArmor(id) -> Promise<info>   swaps the outfit, its perk, its pieces
 *   hero.loadout.armorId / .perk                    what is on her
 *   hero.loadout.info()                             { armorId, perk, row, resident[] }
 *   hero.loadout.save() / restore(data)             the shape A65 persists at W3
 *
 * A deferred row is loaded on demand and UNLOADED when she takes it off: the swap
 * disposes merged geometry, materials, every texture slot it owns and the Skeleton
 * (bible §4.1; A-outfit-swap-memory ±0). The sheet a variant shares stays with the
 * sheet's owner (`entry.sharedMaps`).
 *
 * PERKS act only through published hooks, each with apply + clear (R31, §4.7):
 *   Shrug      machines.perception.flagDuration = 3
 *   Ash-step   stimulus noise filter: walk and jog footsteps on ash (the cinder ground), sand and in reed litter are
 *              dropped; a sprint still makes noise (src/hero/ashStep.js, M4 wave 0: rung 4, the Veil)
 *   Brine-wade stimulus noise filter on footsteps in brine (the build-up half needs
 *              combat-kit's Brine build-up filter, W2; `pendingHooks` names it)
 *   Mist-fighter  her own Brine mist builds no Brine on her and does not slow her (src/combat/brineOnHer.js `mistFighter`)
 *
 * THE LATE VARIANTS (M4 area G-a; bible §8.1, §16; src/combat/weapons.js LATE_VARIANTS), made, never bought:
 *   hero.loadout.canMake(id) -> { ok, why, need[] }   the recipe against the satchel, and where it is made
 *   hero.loadout.makeVariant(id) -> { ok, why }        spends the recipe once (MAKE x1), keeps it for good, puts it in
 *                                                     her hand's family (the lance, the gaff, the net)
 *   hero.loadout.equipWeapon(id)                       carry a made one (or the family's first: 'shepherd', 'boat', 'hand')
 *   hero.loadout.made / .weapons                       what she has made; what each family carries now
 * The Counterweight Lance and the Bronze Gaff are made at Oro's forge in Ninewalls (within FORGE_M of his counter); the
 * Wire Net anywhere (the MAKING ledger). One of each: no second making, no level, no slot.
 */
import { ARMOR, DEFAULT_ARMOR } from './variants.js';
import { LATE_VARIANTS } from '../combat/weapons.js';
import { PLACES as NINEWALLS } from '../world/settlements/ninewalls-layout.js';
import { ARMOR_ROWS } from './rows.js';
import { ensureBrine } from '../combat/brineOnHer.js';
import { ashStepFilter } from './ashStep.js';

const WET_SURFACES = new Set(['brine', 'pan', 'flooded', 'water', 'shallow', 'wet', 'salt-pan']);
/** Oro's forge: within this of his counter at the tube mouth (m, level). */
export const FORGE_M = 7;
/** The family's first of each (what a family goes back to). */
const FIRST = Object.freeze({ lance: 'shepherd', gaff: 'boat', net: 'hand' });
const FLAG_DEFAULT = 8;

export const PERKS = {
  /** Brine-wade: wading in brine applies no wet-footstep noise bonus; the build-up half is combat-kit's filter (W2). */
  brineWade: {
    pendingHooks: ['combat.brineFilter (combat-kit W2)'],
    apply(L) {
      L._noiseOff = L._addNoise((ev) => {
        if (ev?.kind === 'footstep' && ev.wet && WET_SURFACES.has(ev.surface)) { ev.strength = ev.dryStrength ?? ev.strength / (ev.wetMul || 1); ev.wet = false; }
        return ev;
      });
    },
    clear(L) { L._noiseOff?.(); L._noiseOff = null; },
  },
  /** Shrug: a Flag on her lasts 3 s instead of 8 s. */
  shrug: {
    apply(L) { const pc = L._perception(); if (pc) { L._flag0 = pc.flagDuration ?? FLAG_DEFAULT; pc.flagDuration = 3; } },
    clear(L) { const pc = L._perception(); if (pc && L._flag0 != null) pc.flagDuration = L._flag0; L._flag0 = null; },
  },
  /** Mist-fighter (M3 G1): no Brine build-up and no slow in her own Brine Pot mist (src/combat/brineOnHer.js). */
  mistFighter: {
    apply(L) { const B = ensureBrine(L.ctx); if (B) B.mistFighter = true; },
    clear(L) { const B = L.ctx.brineOnHer; if (B) B.mistFighter = false; },
  },
  /** Ash-step (rung 4, the Veil): at a walk or a jog, footsteps on ash, sand or reed litter make no noise (a sprint still does). */
  ashStep: {
    apply(L) { L._noiseOff = L._addNoise(ashStepFilter(L.player, L.ctx)); },
    clear(L) { L._noiseOff?.(); L._noiseOff = null; },
  },
};

export class HeroLoadout {
  constructor(hero) {
    this.hero = hero;
    this.player = hero.player;
    this.ctx = hero.ctx;
    this.armorId = hero.outfit?.row ? DEFAULT_ARMOR : null;
    this.perk = null;
    this._pieceBits = -1;
    this._swapping = null;
    this._applyPerk(this.armorId);
    /** (M4 area G-a) the late variants she has made, and what each family carries */
    this.made = new Set();
    this.weapons = { lance: FIRST.lance, gaff: FIRST.gaff, net: null };
  }

  /* ------------------------------------------------------------------ the late variants (M4 area G-a) */

  /** Is she at Oro's forge (within FORGE_M of his counter)? */
  atForge() {
    const P = this.player?.position, c = NINEWALLS?.counter;
    return !!(P && c && Math.hypot(P.x - c.x, P.z - c.z) <= FORGE_M);
  }

  /** The recipe against the satchel: { ok, why: null | 'made' | 'forge' | 'short', need: [{ id, n, have }] }. */
  canMake(id) {
    const V = LATE_VARIANTS[id];
    if (!V) return { ok: false, why: 'none', need: [] };
    const inv = this.ctx.inventory;
    const need = V.recipe.map(([m, n]) => ({ id: m, n, have: inv?.count?.(m) ?? 0 }));
    const why = this.made.has(id) ? 'made' : V.giver === 'oro' && !this.atForge() ? 'forge' : need.some((r) => r.have < r.n) ? 'short' : null;
    return { ok: !why, why, need };
  }

  /** MAKE x1: spend the recipe once and carry it. */
  makeVariant(id) {
    const c = this.canMake(id);
    if (!c.ok) return { ok: false, why: c.why };
    const inv = this.ctx.inventory;
    for (const r of c.need) inv.take(r.id, r.n);
    this.made.add(id);
    this.ctx.events?.emit?.('variant-made', { id, family: LATE_VARIANTS[id].family });
    this.equipWeapon(id);
    return { ok: true, why: null };
  }

  /** Carry `id` in its family: a made late variant, or the family's first. Returns the family's promise (or null). */
  equipWeapon(id) {
    const V = LATE_VARIANTS[id];
    const fam = V ? V.family : Object.keys(FIRST).find((f) => FIRST[f] === id);
    if (!fam || (V && !this.made.has(id))) return null;
    const cmb = this.ctx.combat;
    this.weapons[fam] = id;
    if (fam === 'lance') return cmb?.melee?.lance?.setVariant?.(id) ?? null;
    if (fam === 'gaff') return cmb?.gaff?.setVariant?.(id) ?? null;
    if (fam === 'net') { const N = cmb?.net; if (N) { N.setKind(id); N.grant(id); } return null; }
    return null;
  }

  _perception() { return this.ctx.machines?.perception ?? null; }

  _addNoise(fn) {
    const st = this.ctx.machines?.stimulus;
    if (!st?.addNoiseFilter) { this._pendingNoise = fn; return () => { this._pendingNoise = null; }; }
    return st.addNoiseFilter(fn);
  }

  _applyPerk(id) {
    const key = id ? ARMOR[id]?.perk : null;
    if (this.perk) PERKS[this.perk]?.clear(this);
    this.perk = key || null;
    this._perkArmed = false;
  }

  /** The machines may be constructed after the player: arm the perk on the first frame they exist. */
  _armPerk() {
    if (this._perkArmed || !this.perk) return;
    if (!this.ctx.machines) return;
    PERKS[this.perk]?.apply(this);
    this._perkArmed = true;
    const B = ensureBrine(this.ctx);
    if (B) B.resist = ARMOR[this.armorId]?.resist?.brine ?? 0;
  }

  /** Swap the outfit. Deferred rows load here; the row she takes off is unloaded. */
  async equipArmor(id) {
    const def = ARMOR[id];
    if (!def) throw new Error(`[loadout] no armor variant "${id}"`);
    if (id === this.armorId) return this.info();
    if (this._swapping) await this._swapping;
    const assets = this.ctx.assets;
    const job = (async () => {
      if (!assets.models[def.row]) {
        const spec = ARMOR_ROWS[def.row];
        if (!spec) throw new Error(`[loadout] row ${def.row} has no spec`);
        await assets.loadExtra({ [def.row]: { ...spec } });
        if (!assets.models[def.row]) throw new Error(`[loadout] row ${def.row} did not load`);
      }
      const old = this.hero.outfit.row;
      if (this.perk && this._perkArmed) PERKS[this.perk]?.clear(this);
      this.perk = null;
      this.hero.outfit.equip(def.row);
      this._unloadIfDeferred(old, def.row);
      this.armorId = id;
      this._applyPerk(id);
      this._pieceBits = -1;
      this.player._collectMaterials?.();
    })();
    this._swapping = job;
    try { await job; } finally { this._swapping = null; }
    return this.info();
  }

  /** Take everything off (dev / gates): the body shows, the row is unloaded. */
  async unequipArmor() {
    if (this._swapping) await this._swapping;
    const old = this.hero.outfit.row;
    if (this.perk && this._perkArmed) PERKS[this.perk]?.clear(this);
    this.perk = null;
    this.hero.outfit.unequip();
    this._unloadIfDeferred(old, null);
    this.armorId = null;
    return this.info();
  }

  _unloadIfDeferred(row, keep) {
    if (!row || row === keep || !ARMOR_ROWS[row]) return;
    const assets = this.ctx.assets;
    const entry = assets.models[row];
    if (!entry) return;
    if (entry.sharedMaps) {
      // the sheet stays with its owner: detach its maps so unload frees geometry + material only
      entry.root.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const m = o.material;
        m.map = null; m.normalMap = null; m.roughnessMap = null; m.metalnessMap = null;
      });
    }
    entry.root.traverse((o) => { if (o.isSkinnedMesh && o.material?.userData?.clothU) o.material.userData.clothU = null; });
    assets.unload(row);
  }

  /** Per frame, no allocation: the hat's two hidden meshes, and arming a late perk. */
  update(dt, lanceOut, bowOut) {
    if (!this._perkArmed) this._armPerk();
    const O = this.hero.outfit;
    if (!O?.hasPieces) return;
    // Guild Whites: on her head at rest, on her back the moment a weapon is out (no draw changes). The bits are the
    // copies HIDDEN: 32 on her head, 64 on her back over the stowed bow (the lance out), 128 on her back close in
    // (the bow in her hand: nothing stowed under it)
    const aiming = this.player.aiming;
    const combat = lanceOut || bowOut || aiming;
    const bits = !combat ? (64 | 128) : (lanceOut && !bowOut && !aiming) ? (32 | 128) : (32 | 64);
    if (bits !== this._pieceBits) { this._pieceBits = bits; O.setPieces(bits); }
  }

  info() {
    return {
      armorId: this.armorId, perk: this.perk, row: this.hero.outfit?.row ?? null,
      pendingHooks: this.perk ? (PERKS[this.perk]?.pendingHooks ?? []) : [],
      resident: Object.keys(ARMOR_ROWS).filter((r) => this.ctx.assets?.models?.[r]),
    };
  }

  /** What A65 persists (wired to save.js by progression at W3); M4 area G-a adds the made variants and what is carried. */
  save() { return { armor: this.armorId, made: [...this.made], weapons: { ...this.weapons } }; }
  async restore(data) {
    if (data?.armor && ARMOR[data.armor]) await this.equipArmor(data.armor);
    for (const id of data?.made || []) if (LATE_VARIANTS[id]) this.made.add(id);
    for (const id of Object.values(data?.weapons || {})) if (id) this.equipWeapon(id);
  }

  dispose() {
    if (this.perk && this._perkArmed) PERKS[this.perk]?.clear(this);
    this.perk = null;
  }
}
