/**
 * CALIMA · the armour rungs' deferred rows (loaded on demand through `assets.loadExtra`, unloaded on swap by
 * src/hero/loadout.js): never a boot cost. Pure data, Node-safe: src/hero/rows.js re-exports `ARMOR_ROWS`, and Tier 0's
 * shipped-size ledger reads `ARMOR_FILES` (tools/tier0/budgets.json shipped.deferred), so the ledger and the game share
 * one list (M4 wave 0, with rung 4).
 */
export const ARMOR_ROWS = {
  armorPan2: { url: '/models/armory/armor-pan-2.glb', targetHeight: 1.72, yaw: 0 },
  armorPan3: { url: '/models/armory/armor-pan-3.glb', targetHeight: 1.72, yaw: 0 },
  armorPan4: { url: '/models/armory/armor-pan-4.glb', targetHeight: 1.72, yaw: 0 },
  armorAsh1: { url: '/models/armory/armor-ash-1.glb', targetHeight: 1.72, yaw: 0 },
};
/** The rows' files, relative to public/. */
export const ARMOR_FILES = Object.values(ARMOR_ROWS).map((r) => r.url.replace(/^\//, ''));
