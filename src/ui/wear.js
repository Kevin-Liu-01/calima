/**
 * WEAR: the rung customization (M4 area G-b; bible §8.4 "Variants within a rung are customization only (wrap style, a
 * half-cape, trim, colour scheme; the wrap's violet is locked)", §18 Character "customization | WEAR").
 *
 * Trims and schemes are PALETTE ROWS, not new atlases (brief AV10): each is one tint per rung, put on her outfit's own
 * material by a small fragment step on the material she already wears (her fade clone), so a choice is a uniform write:
 * no texture, no geometry, no new program after the first.
 *   COLOUR SCHEME   multiplies every texel of the set's sheet OUTSIDE the trim strip (the linen, the canvas, the wool)
 *   TRIM            multiplies every texel INSIDE the trim strip (the sheet's bottom TRIM_ROWS of 1024: belts, straps,
 *                   bindings, the sash band; the Pan set's `panTrim`, tools/build/recipes/outfit-pan-1.mjs TRIM_H 214)
 *   THE VIOLET      no choice touches a violet texel: a texel whose hue is in the orchil band (VIOLET_HUE, saturation
 *                   over VIOLET_SAT) keeps its colour on every row. Her head wrap is its own mesh and material
 *                   (Brea_HairWrap) and is never touched at all: its albedo's hue is the Starter's on every choice (AV7)
 * WRAP STYLE and the HALF-CAPE are geometry and cloth (her wrap, a new cloth panel): not cut in this build; the rows say
 * so in plain words and offer nothing.
 *
 *   wearRows(rungId)            -> { schemes: [...], trims: [...] } (each { id, name, tint: [r, g, b] }) or null
 *   applyWear(player, choice)   -> { meshes, materials } the choice on every outfit mesh she wears now
 *   wearState(player)           -> what is on her: { scheme, trim, meshes, wrapTouched }
 */

import { Color } from 'three';

/** Patched materials -> their uniforms (a WeakMap, not userData: a material's clone deep-copies its userData). */
const PATCHED = new WeakMap();
/** player -> what is on her */
const STATE = new WeakMap();

/** The sheet's trim strip: v (glTF, top-left origin) from 810 / 1024 down to the bottom (outfit-pan-1.mjs TRIM_H 214). */
export const TRIM_V0 = (1024 - 214) / 1024;
/** The orchil band, in degrees of hue, and the saturation a texel needs to count as dyed violet. */
// (the dyed orchil of the Pan sets sits at 288-310 deg; the plum leathers of belts and straps at 313-331 take the trim)
export const VIOLET_HUE = Object.freeze([268, 311]);
/** the band's soft edge, degrees */
export const VIOLET_FEATHER = 3;
export const VIOLET_SAT = 0.16;

const ONE = Object.freeze([1, 1, 1]);
/** Plain words, a smart high schooler's: what the cloth looks like, not a rarity. The first of each is the set as made. */
const SCHEMES = Object.freeze([
  Object.freeze({ id: 'salt', name: 'SALT WHITE', tint: ONE }),
  Object.freeze({ id: 'dune', name: 'DUNE', tint: Object.freeze([1.0, 0.9, 0.74]) }),
  Object.freeze({ id: 'ash', name: 'ASH GREY', tint: Object.freeze([0.8, 0.8, 0.8]) }),
]);
const TRIMS = Object.freeze([
  Object.freeze({ id: 'plum', name: 'PLUM LEATHER', tint: ONE }),
  Object.freeze({ id: 'oxblood', name: 'OXBLOOD', tint: Object.freeze([1.22, 0.78, 0.72]) }),
  Object.freeze({ id: 'tar', name: 'TAR BLACK', tint: Object.freeze([0.62, 0.6, 0.6]) }),
]);
/** Per wearable rung (character.js ARMOR_OF): rows cut. Rungs not listed have none yet. */
export const WEAR_ROWS = Object.freeze({
  starter: Object.freeze({ schemes: SCHEMES, trims: TRIMS }),
  scout: Object.freeze({ schemes: SCHEMES, trims: TRIMS }),
  reckoner: Object.freeze({ schemes: SCHEMES, trims: TRIMS }),
});
export const wearRows = (rungId) => WEAR_ROWS[rungId] ?? null;

const FRAG = `
uniform vec3 calWearScheme;
uniform vec3 calWearTrim;
float calWearHue( vec3 c ) {
	float mx = max( c.r, max( c.g, c.b ) ), mn = min( c.r, min( c.g, c.b ) ), d = mx - mn;
	if ( d < 1e-5 ) return 0.0;
	float h = mx == c.r ? mod( ( c.g - c.b ) / d, 6.0 ) : mx == c.g ? ( c.b - c.r ) / d + 2.0 : ( c.r - c.g ) / d + 4.0;
	return h * 60.0;
}`;
const STEP = `
#ifdef USE_MAP
	{
		// (M4 G-b, src/ui/wear.js) the scheme outside the trim strip, the trim inside it; never on a violet texel
		vec3 calWc = pow( max( diffuseColor.rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
		float calWmx = max( calWc.r, max( calWc.g, calWc.b ) ), calWmn = min( calWc.r, min( calWc.g, calWc.b ) );
		float calWsat = ( calWmx - calWmn ) / max( calWmx, 1e-4 );
		float calWh = calWearHue( calWc );
		float calWviolet = smoothstep( ${(VIOLET_SAT - 0.04).toFixed(3)}, ${(VIOLET_SAT + 0.04).toFixed(3)}, calWsat ) * smoothstep( ${(VIOLET_HUE[0] - VIOLET_FEATHER).toFixed(1)}, ${VIOLET_HUE[0].toFixed(1)}, calWh ) * ( 1.0 - smoothstep( ${VIOLET_HUE[1].toFixed(1)}, ${(VIOLET_HUE[1] + VIOLET_FEATHER).toFixed(1)}, calWh ) );
		vec3 calWt = vMapUv.y >= ${TRIM_V0.toFixed(5)} ? calWearTrim : calWearScheme;
		diffuseColor.rgb = mix( diffuseColor.rgb * calWt, diffuseColor.rgb, calWviolet );
	}
#endif`;

/** The step on one material (idempotent): composed after whatever its onBeforeCompile already does. */
function patch(material) {
  if (!material) return null;
  if (PATCHED.has(material)) return PATCHED.get(material);
  if (!material.map) return null;
  const U = { calWearScheme: { value: new Color(1, 1, 1) }, calWearTrim: { value: new Color(1, 1, 1) } };
  const prev = typeof material.onBeforeCompile === 'function' ? material.onBeforeCompile : null;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey.bind(material) : null;
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, U);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG}`)
      .replace('#include <map_fragment>', `#include <map_fragment>${STEP}`);
  };
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|calWear1`;
  PATCHED.set(material, U);
  material.needsUpdate = true;
  return U;
}

/** Every mesh of the outfit she wears now (the set under a fitted rung included); never her skin or her wrap. */
function outfitMeshes(player) {
  const O = player?.hero?.outfit;
  const out = [];
  for (const m of O?.meshes || []) if (m?.isMesh && m.material) out.push(m);
  return out;
}

/** Put a rung's choice on her. `choice` = { rung, scheme, trim } (ids); an unknown id is the row's first. */
export function applyWear(player, choice = {}) {
  const rows = wearRows(choice.rung);
  const sch = rows?.schemes.find((s) => s.id === choice.scheme) ?? rows?.schemes[0] ?? SCHEMES[0];
  const trm = rows?.trims.find((s) => s.id === choice.trim) ?? rows?.trims[0] ?? TRIMS[0];
  const plain = sch.tint === ONE && trm.tint === ONE;
  let meshes = 0, materials = 0;
  const seen = new Set();
  for (const mesh of outfitMeshes(player)) {
    meshes++;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      // the set as made needs no step: a material never patched stays as it was (no program is linked for nothing)
      const U = plain ? (PATCHED.get(mat) ?? null) : patch(mat);
      if (!U) continue;
      U.calWearScheme.value.setRGB(...sch.tint);
      U.calWearTrim.value.setRGB(...trm.tint);
      materials++;
    }
  }
  if (player) STATE.set(player, { rung: choice.rung ?? null, scheme: sch.id, trim: trm.id });
  return { meshes, materials, scheme: sch.id, trim: trm.id };
}

/** What is on her (the page's audit, the rows). `wrapTouched`: true if any wrap material carries the step (never). */
export function wearState(player) {
  let wrapTouched = false;
  player?.model?.traverse?.((o) => {
    if (!o.isMesh || !/HairWrap/i.test(o.name || '')) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && PATCHED.has(m)) wrapTouched = true;
  });
  const s = (player && STATE.get(player)) || {};
  return { rung: s.rung ?? null, scheme: s.scheme ?? null, trim: s.trim ?? null, meshes: outfitMeshes(player).length, wrapTouched };
}
