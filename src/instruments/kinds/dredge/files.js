/**
 * THE DREDGE'S FILES (Milestone 4 wave 2, area E; brief §8 DR12: fetched with the Flank, never at boot). One list for the
 * game (./art.js reads its url here), the region's file list (src/core/regions.js 'flank') and the shipped-size ledger
 * (tools/tier0/budgets.json shipped.deferred). Imports nothing, so Node reads it.
 */
export const DREDGE_URL = '/models/instruments/dredge.glb';
/** Paths under public/ (the ledger's `under`). */
export const DREDGE_FILES = Object.freeze([DREDGE_URL.replace(/^\//, '')]);
