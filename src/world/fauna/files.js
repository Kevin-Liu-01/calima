/**
 * THE FAUNA'S FILES (area H, M3.9; FA5). Each species is fetched the first time one of its animals is near her after she
 * has control, never at boot. One list for the game (./live.js) and the shipped-size ledger (tools/tier0/budgets.json
 * shipped.deferred). The goat has no region built yet (FA2): its file ships for the slate and is not fetched in play.
 * Imports nothing, so Node reads it.
 */
export const FAUNA_IDS = Object.freeze(['rabbit', 'giant-lizard', 'gull', 'shearwater', 'blind-crab', 'goat']);
export const faunaFile = (id) => `models/fauna/${id}.glb`;
/** Paths under public/ (the ledger's `under`). */
export const FAUNA_FILES = Object.freeze(FAUNA_IDS.map(faunaFile));
