/**
 * THE LAUREL FOREST'S SCANNED MATERIALS (Milestone 4 wave 2 look, R-M4-22). Pure data: Node reads it (Tier 0's shipped
 * ledger takes CLOUDLINE_FILES as a deferred set, tools/tier0/budgets.json) and so does the page (./patch.js, ./floor.js).
 *
 * Four CC0 photo-scanned materials, each with a row in public/LICENSES.json (source page, SHA-256 of what was downloaded),
 * re-packed by tools/build/recipes/plants/cloudline-materials.mjs into four KTX2 files:
 *   bark_a    the laurel's bark (Japanese camphor bark, a laurel-family tree): RGB colour (sRGB), A height                                     ETC1S, 512 x 1024
 *   bark_n    RG the normal's x and y (+u, +v; z rebuilt), B roughness, A 1                        UASTC
 *   floor_a   the forest floor, an array of three layers (FLOOR_LAYERS.ids): RGB colour, A height  ETC1S, 512 x 512
 *   floor_n   the same three layers: RG normal (+u, +v), B roughness, A 1                          UASTC
 * Textures are made for flipY = false (row 0 is v 0).
 *
 * The files are fetched only when the forest is built (never at boot): CLOUDLINE_FILES is the deferred set.
 */
export const BARK = Object.freeze({
  /** metres of bark one tile covers: across (round the stem) and up. The scan (Japanese camphor bark) is 1.8 m wide in
   * life, and it is drawn at that size: a crack is about 4 cm from the next, so it still reads from 5-10 m (0.55 m with
   * the old smooth scan; at 1.3 m, step 1 of the fix round, the cracks were too fine to read in F70). */
  tile: Object.freeze([1.8, 3.6]),
  files: Object.freeze({ a: 'textures/cloudline/bark_a.ktx2', n: 'textures/cloudline/bark_n.ktx2' }),
});

export const FLOOR_LAYERS = Object.freeze({
  size: 512,
  /** layer order in the arrays */
  ids: Object.freeze(['litter', 'soil', 'moss']),
  /** metres a tile, by layer */
  tile: Object.freeze({ litter: 1.1, soil: 1.6, moss: 0.9 }),
  files: Object.freeze({ a: 'textures/cloudline/floor_a.ktx2', n: 'textures/cloudline/floor_n.ktx2' }),
});

export const CLOUDLINE_FILES = Object.freeze([BARK.files.a, BARK.files.n, FLOOR_LAYERS.files.a, FLOOR_LAYERS.files.n]);
