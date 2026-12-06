/**
 * MISTFOLD'S FILES (Milestone 4 wave 2 "look", settlements; M4-BRIEFS §5 MF11): what the finished Mistfold kit and the
 * Fog Harp fetch, never at boot (0 Cloudline bytes in the first load). Pure data: Node reads it (Tier 0's shipped
 * ledger takes MISTFOLD_FILES as a deferred set, tools/tier0/budgets.json) and so does the page
 * (./mistfold-look.js). Paths are relative to public/.
 *
 *   MISTFOLD_LOOK    the three kit files: the hut (its body and three roofs, copied to the twelve spots), the town
 *                    piece (the huts' foundations and steps, the things by the doors, four net frames, the goat fold),
 *                    the Harp (frame, cables, winches)
 *   MISTFOLD_FILES   every file above (the deferred set)
 */
export const MISTFOLD_LOOK = Object.freeze({
  hut: 'models/settlements/mistfold/hut.glb',
  town: 'models/settlements/mistfold/town.glb',
  harp: 'models/settlements/mistfold/harp.glb',
});

export const MISTFOLD_FILES = Object.freeze(Object.values(MISTFOLD_LOOK));
