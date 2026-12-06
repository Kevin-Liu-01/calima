/**
 * CALIMA · the people's ids, in a module with no imports, so a Node tool can read them (the shipped ledger,
 * tools/tier0/budgets.mjs: which people's GLBs a New Game fetches before control). ./index.js re-exports them; their
 * meaning is documented there.
 */
export const ARCHETYPE_IDS = ['salt-raker', 'guild-matron', 'salt-porter', 'boat-caulker', 'lantern-keeper', 'pit-farmer', 'tiller-follower', 'cochineal-picker', 'tube-smith'];
export const NAMED_IDS = ['oro'];
export const SLICE_CAST = ['lantern-keeper', 'salt-raker', 'salt-raker-2', 'salt-porter', 'salt-porter-2', 'boat-caulker', 'boat-caulker-2', 'lantern-keeper-2'];
/**
 * (M4 wave 2) The people whose GLBs live with their own people, not under models/npc/: id -> folder under public/models/.
 * The Fogcatchers (src/world/npc/people/fogcatchers.js; built by tools/build/recipes/people/fogcatchers/build.mjs), and (M4 w7)
 * their shared people atlas, the hair draw of every Fogcatcher.
 */
export const PEOPLE_DIRS = Object.freeze({ tavo: 'people/fogcatchers', 'atlas-hair-fogcatchers': 'people/fogcatchers' });
