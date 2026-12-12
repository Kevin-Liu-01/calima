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
 * The files are fetched only when the forest is built (never at boot): CLOUDLINE_FILES is the deferred set (the rocks too).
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
  // (area A fix round, judge's fix 5) litter 1.1 -> 0.8 m: its leaves read too big near the lens (F70, F96)
  tile: Object.freeze({ litter: 0.8, soil: 1.6, moss: 0.9 }),
  files: Object.freeze({ a: 'textures/cloudline/floor_a.ktx2', n: 'textures/cloudline/floor_n.ktx2' }),
});

/**
 * THE ROCKS (forest floor dressing, wave 2 look): two CC0 photo-scanned boulders (Poly Haven "Namaqualand Boulder 05"
 * and "06", both credited for their photography on the asset's own page), cut down and re-packed by
 * tools/build/recipes/plants/cloudline-rocks.mjs into one mesh file and a two-layer texture array (layer = `layer`):
 *   mesh  each rock at two levels of detail (`lods`, triangles), base at y = 0, footprint centred, metres
 *   a     RGB colour (sRGB), A ambient occlusion        ETC1S, 512 x 512 x 2
 *   n     RG the normal's x and y (+u, +v), B roughness   UASTC, 512 x 512 x 2
 * The page grades the scans' warm desert colour toward wet grey basalt (./dressing.js ROCK_LOOK).
 */
export const ROCKS = Object.freeze([
  Object.freeze({ id: 'boulder-a', layer: 0, lods: Object.freeze([1800, 420]) }),
  Object.freeze({ id: 'boulder-b', layer: 1, lods: Object.freeze([1800, 420]) }),
]);
export const ROCK_FILES = Object.freeze({ mesh: 'models/cloudline/rocks.bin', a: 'textures/cloudline/rock_a.ktx2', n: 'textures/cloudline/rock_n.ktx2' });

export const CLOUDLINE_FILES = Object.freeze([BARK.files.a, BARK.files.n, FLOOR_LAYERS.files.a, FLOOR_LAYERS.files.n, ROCK_FILES.mesh, ROCK_FILES.a, ROCK_FILES.n]);
