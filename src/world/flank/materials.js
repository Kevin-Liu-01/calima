/**
 * THE DROWNED FLANK'S SCANNED MATERIALS (Milestone 4 wave 2 look, area D: DF1, DF2, DF11). Pure data: Node reads it
 * (Tier 0's shipped ledger takes FLANK_FILES as a deferred set, tools/tier0/budgets.json; tools/world/flank-rows.mjs)
 * and so does the page (./strata.js, ./ground.js).
 *
 * Six CC0 photo-scanned materials from Poly Haven, each with a row in public/LICENSES.json (its page, the SHA-256 of every
 * file downloaded), packed by tools/build/recipes/flank/flank-materials.mjs into four KTX2 files:
 *   strata_a   the wall's four rocks, an array of four layers (STRATA_SCANS.ids): RGB colour (sRGB), A height   ETC1S
 *   strata_n   the same four: RG the normal's x and y (+u, +v; z rebuilt), B roughness, A 1                     UASTC
 *   ground_a   the bench in front of the wall, two layers (GROUND_SCANS.ids): RGB colour, A height             ETC1S
 *   ground_n   the same two: RG normal, B roughness, A 1                                                         UASTC
 * Textures are made for flipY = false (row 0 is v 0).
 *
 * Which scan is which rock (the bible's four Flank rocks, DF2):
 *   basalt   "Dark Rock": dark, broken into blocks by cracks           bands 1 and 5
 *   ash      "Cliff Side": thin beds, flaking                          bands 2 and 6
 *   scoria   "Red Laterite Soil Stones": red-brown grit and clinker    band 3
 *   tuff     "Rock Face 03": pale, broken face                         band 4 (the anchors' band)
 *   grit     "Rock Ground 02": stony ground with grit                  the bench
 *   scree    "Gray Rocks": loose broken rock                           the scree at the wall's foot
 * Each band's own colour comes from the wall's vertex colour (the blockout's muted band colours); the scan gives the
 * detail: its light and dark around its own mean, and a little of its own hue.
 *
 * The files are fetched only when the Flank's look is built (never at boot): FLANK_FILES is the deferred set.
 */
export const STRATA_SCANS = Object.freeze({
  /** the colour file's size; the normal file is nSize (relief reads from the bench at half the size: DF11's memory) */
  size: 1024,
  nSize: 512,
  /** layer order in the arrays */
  ids: Object.freeze(['basalt', 'ash', 'scoria', 'tuff']),
  /**
   * Metres of wall one tile covers. The scans are 1.8-2.7 m in life; drawn at that size a 25 m face repeats it ten times
   * and reads as wallpaper from the bench. Each rock is drawn twice: at `tile` (the blocks and beds) and at
   * `tile * fine` (grain near the lens), the two mixed so neither repeat lines up.
   */
  // scoria 14 (4.5 at 3ed839b6: its pebbles were too small to read from the bench, a smooth dark-red band; drawn large
  // they read as clinker)
  tile: Object.freeze({ basalt: 7.5, ash: 6.0, scoria: 14, tuff: 8.5 }),
  fine: 0.31,
  files: Object.freeze({ a: 'textures/flank/strata_a.ktx2', n: 'textures/flank/strata_n.ktx2' }),
});

export const GROUND_SCANS = Object.freeze({
  size: 512,
  nSize: 512,
  ids: Object.freeze(['grit', 'scree']),
  tile: Object.freeze({ grit: 3.2, scree: 2.4 }),
  files: Object.freeze({ a: 'textures/flank/ground_a.ktx2', n: 'textures/flank/ground_n.ktx2' }),
});

/** Which scan layer each of the wall's six bands (bottom to top) draws. */
export const BAND_LAYER = Object.freeze([0, 1, 2, 3, 0, 1]);

export const FLANK_FILES = Object.freeze([STRATA_SCANS.files.a, STRATA_SCANS.files.n, GROUND_SCANS.files.a, GROUND_SCANS.files.n]);

/**
 * SHADE AT GOLDEN HOUR (DF7; eye round at 21066b1c: "shade and light are the same rust-brown"). The Flank's rock, ground
 * and wood take the sky's light in their shade through this tint: red kept, green held back, blue lifted, so a face the
 * sun does not reach turns rose and cool while the sunlit faces stay warm. Only the sky's share of the light (three's
 * indirect diffuse) is tinted, so a sunlit face hardly changes. Given as a GLSL line for `#include <lights_fragment_end>`.
 *
 * FIX ROUND after the wave 8 check at 2861b9b0 ("a striped cake in a pink-red haze"; lit rock, shade and bench all sat
 * at one hue, 38-45 deg LCh, C* 22-38, the bench at L* 27): at 18:40 the sky's light was about as strong as the sun's,
 * so every face took the same pink-brown and nothing read as lit or shaded. Now the sun's share is raised and turned
 * toward gold (green up, blue down) and the sky's share is lowered and turned violet-rose (green down most), so sunlit
 * faces read gold and faces away from the sun read darker and rose. FLANK_LIGHT.ground is the same for the bench and the
 * slope, gentler on the sky (the bench is lit mostly by the sky: the full tint turned it pink at d42aaf31).
 */
export const SHADE_TINT = Object.freeze([0.8, 0.62, 0.9]);
export const FLANK_LIGHT = Object.freeze({
  // (1.5, 1.42, 1.0 at 2cdd9456: the pale bands glowed orange, as if lit from inside)
  sun: Object.freeze([1.28, 1.22, 0.96]),
  // (M4 build-out 2 fix round, the blind judge's fix 7: "the bench is uniform violet sky-light; warm its fill". The sky's
  // share on the ground was turned blue-violet (0.74, 0.75, 0.9 at a13932d9); the fill under a golden sky is partly the
  // light thrown back off the sunlit wall and ground: neutral-warm now, blue held lowest so it cannot go pink)
  // (bo3 fix round, the blind judge's fix 7: "a deeper violet-rose in the shadows instead of the lavender-grey murk": the
  // sky's share on the bench a step darker and rose, green held lowest, blue under red so it cannot go lavender; was 0.84, 0.79, 0.74)
  ground: Object.freeze({ sun: Object.freeze([1.4, 1.34, 1.0]), sky: Object.freeze([0.8, 0.68, 0.72]) }),   // (0.8, 0.76, 0.86 at 65b6559f: the bench still read pink)
});
const g3 = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
export const SHADE_TINT_GLSL = `reflectedLight.indirectDiffuse *= ${g3(SHADE_TINT)};
reflectedLight.directDiffuse *= ${g3(FLANK_LIGHT.sun)};`;
export const GROUND_LIGHT_GLSL = `reflectedLight.indirectDiffuse *= ${g3(FLANK_LIGHT.ground.sky)};
reflectedLight.directDiffuse *= ${g3(FLANK_LIGHT.ground.sun)};`;
