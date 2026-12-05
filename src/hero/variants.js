/**
 * CALIMA · armor and weapon variants as data (armory W1; bible §4.1–§4.7, §5.2, §5.3).
 *
 * W1 carries the Pan Whites set and Ash Wraps I; W3 adds the rest (rows and perks are
 * data, nothing else changes). R16: a variant's only behaviour is its verb perk,
 * applied through a published hook (loadout.js `PERKS`); no field here can touch
 * `player.speeds`, dodge, jump or slide length.
 *
 *   row     `ctx.assets.models[row]` (boot row, or deferred in rows.js ARMOR_ROWS)
 *   perk    key in PERKS
 *   armor / resist   the small secondary numbers (bible tables)
 */
// (M3 G1) rung 3's numbers follow the ladder's rule (bible §15: armour and resist rise by at most 5 % a rung): 0.15 and
// 0.25 Brine (were the W1 set's 0.20 and 0.50)
export const ARMOR = {
  'pan-1': { row: 'heroOutfitPan1', set: 'pan', name: "Pan Whites I — Raker's Whites", perk: 'brineWade', armor: 0.05, resist: { brine: 0.20 } },
  'pan-2': { row: 'armorPan2', set: 'pan', name: 'Pan Whites II — Guild Whites', perk: 'shrug', armor: 0.10, resist: {} },
  'pan-3': { row: 'armorPan3', set: 'pan', name: 'Pan Whites III — Brine-Cured', perk: 'mistFighter', armor: 0.15, resist: { brine: 0.25 } },
  // (M4 wave 0) rung 4, Veil: hood, face veil, goggles, long black coat; fitted over the Starter as rungs 2 and 3 are
  'pan-4': { row: 'armorPan4', set: 'pan', name: 'Pan Whites IV — Pit Wraps', perk: 'ashStep', armor: 0.20, resist: {} },
  'ash-1': { row: 'armorAsh1', set: 'ash', name: 'Ash Wraps I — Pit Wraps', perk: 'ashStep', armor: 0.08, resist: { dust: 0.20 } },
};
export const DEFAULT_ARMOR = 'pan-1';

/** Weapon variants present at W1 (the 18 land at W3). */
export const WEAPONS = {
  sabina: { cls: 'bow', row: 'armoryBowSabina', name: 'Sabina Bow', length: 1.45, drawTime: 0.65 },
  shepherd: { cls: 'lance', row: 'armoryLanceShepherd', name: "Shepherd's Lance", length: 1.55 },
};
