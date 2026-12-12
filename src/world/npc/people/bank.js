import * as THREE from 'three';
import { disposeObjectTree } from '../../../core/assets.js';
import { installCloth } from '../../../hero/clothShader.js';
import { applySkinLook } from '../../../hero/skinLook.js';
import { installFaceGeometry, installJawFollow } from './face.js';
import { PEOPLE_DIRS } from './ids.js';
import { clothPatternGLSL, CLOTH_PATTERN_HEAD } from './cloth-patterns.js';

/** (M4 build-out 2) the woven and embroidered cloth of a calling (./cloth-patterns.js), built once */
const PATTERN_GLSL = clothPatternGLSL();

/** (M4 w15) the people whose beard follows the jaw (installJawFollow): only they pay for the morph on hair and outfit */
const JAW_FOLLOW = new Set(['tavo']);

/**
 * CALIMA · the NPC bank (settlements; R56; plan §4.1, §4.4, gates A-npc-atlas-resident, A-npc-dispose).
 *
 * What people share, loaded on demand, reference counted, disposed at zero:
 *   the clip pack             public/models/npc/npc-clips.glb (kept while the system lives)
 *   an archetype              public/models/npc/<id>.glb  (geometry for every tier + its own skin maps)
 *   a faction atlas           public/models/npc/atlas-<faction>.glb (<= 4 resident)
 *   the hair + wrap atlas     public/models/npc/atlas-hair.glb, or a people's own (M4 w7: the Fogcatchers' shared people
 *                             atlas, models/people/fogcatchers/atlas-hair-fogcatchers.glb, named by the person's `hairAtlas`)
 *
 * Every shared material here is one program: the tier cross-fade's dither and the hero fill's vertex
 * tint are compiled in once, so a tier change never compiles anything. A fade is a material swap from
 * a small pool of quantised levels (FADE_LEVELS in, FADE_LEVELS out): no per-frame allocation, and a
 * MeshStandardMaterial cannot take a per-draw uniform.
 */
export const FADE_LEVELS = 8;
// (M4 wave 2) a person whose GLB lives with its own people (./ids.js PEOPLE_DIRS: the Fogcatchers) loads from there
const NPC_URL = (f) => `/models/${PEOPLE_DIRS[f] || 'npc'}/${f}.glb`;
/** Noon's ambient (hemisphere intensity x colour luminance): the fill is full from here up (R59 c; same number as src/hero). */
const FILL_AMBIENT_REF = 0.155;

/**
 * `pre` (M1.5b): a dress on a sheet of its own carries Brea's cloth shading (src/hero/clothShader.js: the weave, grain and
 * brass detail tiled at her size, the cloth rim), run before the fade and fill; it is its own program.
 */
function patch(mat, fadeU, pre = null, key = null) {
  mat.onBeforeCompile = (shader) => {
    if (pre) pre(shader);
    shader.uniforms.uNpcFade = fadeU;
    shader.fragmentShader = `uniform float uNpcFade;\n${CLOTH_PATTERN_HEAD}\n${shader.fragmentShader}`
      // (M4 build-out 2) a woven or embroidered piece (COLOR_0 alpha < 1 on an opaque piece) lays its pattern on its dye
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 npcPat = vec3( 1.0 );
${PATTERN_GLSL}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#if defined( USE_COLOR_ALPHA )
  totalEmissiveRadiance *= vColor.rgb * npcPat;
#elif defined( USE_COLOR )
  totalEmissiveRadiance *= vColor;
#endif`)
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  if (uNpcFade < 0.999) {
    float npcD = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (uNpcFade >= 0.0 ? npcD >= uNpcFade : npcD < -uNpcFade) discard;
  }`);
  };
  mat.customProgramCacheKey = key ? () => key : pre ? () => 'npc-people-1-cloth' : () => 'npc-people-1';
  return mat;
}

/**
 * (M4 w8) A people's own strand atlas (the Fogcatchers' beards, brows and sheepskin edge: fine single hairs cut by alpha). Two
 * changes before the alpha cut, so the hair ends look soft instead of like hard white points:
 *   - far away, the smaller mip levels average a thin hair's alpha below the cut and it vanishes, leaving only the thick middle
 *     of each lock (a row of points). The alpha is raised by the mip level the pixel reads, so thin hairs stay.
 *   - the cut itself is dithered over a narrow band, so a hair's end thins out over a few pixels instead of stopping hard.
 */
/*
 * (M4 w20 fix round, the judge at cf3e8ebb: up close Elder Tavo's beard cards still read as chips and painted streaks: "give
 * the hair cards soft (dithered) edges instead of a hard cutout, and add a shine that runs along the strands".)
 *   - the cut: the alpha's own change across one screen pixel (fwidth) or 0.36, whichever is wider, is the band the cut is
 *     dithered over (a hair's edge goes from kept to dropped over a pixel or two, never on one hard line), and a card's own
 *     fade (its vertex alpha) thins its hairs out through the same band;
 *   - the shine: a hair is a thin cylinder, so it shines in a band across its length (Kajiya-Kay), not as a spot. The hair's
 *     direction is the card's V (each card runs root to tip along V), found from the screen derivatives; two lobes, a narrow
 *     pale one and a broad one in the hair's own colour shifted toward the root. It takes the light that reached the hair
 *     (the direct diffuse over its albedo: the sun's colour, its shadow and the card's facing), so a hair in shadow or turned
 *     from the sun does not shine. Strength about a third of the hair's diffuse at its peak.
 * Same program key ('npc-people-1-strands'), so the boot's warm-up stand-in (jawFollowWarmMeshes) links this same program.
 */
function strandAlpha(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `#if defined( USE_MAP ) && defined( USE_ALPHATEST )
  {
    vec2 npcTs = vec2( textureSize( map, 0 ) );
    vec2 npcDx = dFdx( vMapUv * npcTs ), npcDy = dFdy( vMapUv * npcTs );
    float npcLod = max( 0.0, 0.5 * log2( max( dot( npcDx, npcDx ), dot( npcDy, npcDy ) ) ) );
    diffuseColor.a *= 1.0 + 0.3 * npcLod;
    float npcN = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + vec2( 7.0, 3.0 ), vec2( 0.06711056, 0.00583715 ) ) ) );
    float npcBand = max( fwidth( diffuseColor.a ), 0.36 );
    float npcKeep = clamp( ( diffuseColor.a - alphaTest ) / npcBand + 0.5, 0.0, 1.0 );
    diffuseColor.a = npcKeep > npcN ? 1.0 : 0.0;
  }
#endif
#include <alphatest_fragment>`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if defined( USE_MAP ) && ( NUM_DIR_LIGHTS > 0 )
  {
    vec3 npcPx = dFdx( vViewPosition ), npcPy = dFdy( vViewPosition );
    vec2 npcUx = dFdx( vMapUv ), npcUy = dFdy( vMapUv );
    vec3 npcT = npcPy * npcUx.x - npcPx * npcUy.x;
    float npcTl = length( npcT );
    if ( npcTl > 1e-10 ) {
      npcT /= npcTl;
      vec3 npcL = directionalLights[ 0 ].direction, npcV = normalize( vViewPosition ), npcH = normalize( npcL + npcV );
      vec3 npcNr = normalize( normal );
      vec3 npcT2 = normalize( npcT + 0.12 * npcNr );
      float npcA = dot( npcT, npcH ), npcB = dot( npcT2, npcH );
      float npcS1 = pow( max( 0.0, 1.0 - npcA * npcA ), 40.0 ), npcS2 = pow( max( 0.0, 1.0 - npcB * npcB ), 8.0 );
      vec3 npcIrr = reflectedLight.directDiffuse / max( material.diffuseContribution, vec3( 0.03 ) ) * PI;
      reflectedLight.directSpecular += npcIrr * ( 0.05 * npcS1 + 0.09 * npcS2 * material.diffuseContribution );
    }
  }
#endif`);
}

/*
 * (M4 build-out 2, the director's change 16: "the faces read waxy and evenly lit: no specular breakup, eyes without wetness".)
 * The people's own face light, after Brea's skin look (which they share, TECH §6) and never on her:
 *   - PORE-SCALE SPECULAR BREAKUP: the skin look's pore tile is read a second time at a quarter of its frequency on the face
 *     (the zone's x) and turns the roughness up and down by up to 14 % round the painted value, so the sheen breaks into the
 *     oily and the matte of real skin instead of one even wax; mip-filtered, it settles to the painted roughness far away;
 *   - the fine pores themselves (the skin look's normal tile) stay in view to 5 m (Brea's fade from 1.5 to 3 m is for her own
 *     close lenses): the people are seen at 2-4 m, where their faces had none;
 *   - THE WET EYE: a small catch-light on the cornea (the zone's y) from a fixed eye light above and right of the viewer, so
 *     every person's eye has its wet point in any lens, not only where the sun's window lines up (the skin look's sky lobe).
 *     In the sky's own hue and level (gone at night), added before the skin look's eye cap (1.6), so it can never stack into
 *     the milky ball of R-M4-80.
 */
/*
 * (fix round, the blind judge on people2 at 637b75e1: "on film the skin is still redder than Brea's, and the sheets now say the
 * cause is the light on the skin, not the paint": the people's sheets sit 4-5 deg yellower than hers, their films 1.6-3.3 deg
 * redder; and Elder Tavo's forehead "carries a hard red-orange horizontal band" just under his wrap.) Two causes in the shared
 * scattering, both answered here for the people alone:
 *   - THE BAND: the scattering's width follows the surface's curvature, read off the screen (the normal's change over the
 *     position's). Under a wrap's hem the kit tucks the skin in (tuckUnderCloth), a crease a few millimetres across that reads
 *     as the curvature of a fingertip, and the table's tightest ring scatters red right through it: a lit band of sunburn along
 *     the hem. The people's curvature is capped at a nose's (NPC_CURV_MAX), so no crease scatters more than the nose does;
 *   - THE CAST: the table's light is red-shifted everywhere the falloff is (Brea's own tuning, made on her lens and her sheet).
 *     On the people's faces, seen at 1-10 m in the low sun, it reads as a red cast; its colour split is taken to NPC_PRE_CHROMA of
 *     itself at the same brightness, so the falloff keeps its softness and loses half its red.
 *   - THE PORES: Brea's pore normal at 1.5 x for the people (their sheets carry fewer texels a millimetre than hers), the oily /
 *     matte breakup up to 20 %.
 */
const NPC_CURV_MAX = '0.6';
const NPC_PRE_CHROMA = '0.5';
/*
 * (M4 side run, the people's eyes) THE EYES' PROBE HOOK, shared by every person's skin program (one uniform object, so a probe
 * page sets it once for all of them). x: 0 the game's own frame; 1 the probe's mask frame (the eye's white drawn pure green,
 * the cornea pure blue, the rest of the skin black, after the frame's own shading; at 1.0, as the grade's tone curve turns a
 * brighter pure colour toward white), which the sclera probe reads to find the
 * whites on screen exactly (tools/build/recipes/people/sclera-probe-page.mjs). y: the whites' own specular, 1 in the game, 0
 * in the probe's no-specular frame (the specular's share of a white is read from the two). Nothing in the game sets it.
 */
export const NPC_EYE_PROBE = { value: new THREE.Vector2(0, 1) };
/*
 * (M4 side run, the people's eyes; the wave 23 final on Matron Ansel: "the whites still read tan/brass, with a metallic sheen";
 * the director's row 16: wet eyes.) Three things made a white read as polished brass, all in the shared skin look, which the
 * people take as Brea's: the white's painted gloss (roughness 0.1) mirrored the world sharply on a small ball (the bright sky
 * over the horizon a streak across it, the dark ground under it), the skin's sun-rim (calRim: the sun's own warm colour at a
 * grazing view, 0.55 of it) ran on the ball's sides too, and the paint's warm tan (hue 30, saturation 0.13) under a golden
 * sun. For the people alone, never on her:
 *   - THE WHITE'S COLOUR: NPC_W_DESAT of the way to a soft off-white (NPC_W_TINT), at the paint's own value taken NPC_W_FLAT of
 *     the way to NPC_W_VAL (linear): the people's paint falls to the skin's own brown from a fifth of the way to each corner (the
 *     profile's 'pale wedge' fix), so most of a white was painted skin, and under the brow's shade it filmed red-brown; the
 *     lids' painted shade still darkens it, half as much;
 *   - ITS SHEEN: the white's roughness at least NPC_W_ROUGH (a wet sheen, not a mirror), its specular x NPC_W_DSPEC from the
 *     sun and x NPC_W_ISPEC from the sky (the socket, the brow and the lids hide most of the sky from a white), and no sun-rim
 *     on any eye;
 *   - THE WET POINT stays on the cornea alone (the skin look's sun glint and window, and the eye light below), the window a
 *     third its size (NPC_WIN: a small bright point, not a pale smear over the iris), and the sky's own mirror on the cornea
 *     x NPC_C_ISPEC (the brow and the upper lid hide the sky over the eye: unshaded it laid a pale patch over the iris' top),
 *     and the skin look's sky band on the cornea x NPC_C_BAND (filmed at 36bd2c1a it drew a pale line across the iris under
 *     the upper lid and lifted the whole iris: the iris L 30 with it, 18 without, in F20-eyegold).
 */
/*
 * (fix round, the blind eye judge at 046a2cf4: "the whites are now flat, bright, grey-white shapes with no shading, two to five
 * times brighter than the skin right under the eye ... at golden hour the shaded half turns lavender or mauve ... no shadow from
 * the upper lid on the eyeball and no pink inner corner"; Brea's whites "warmer and darker", "shaded by the lid".)
 *   - THE WHITE'S SHADE (face.js eyeShade, per ball vertex: its place in the opening): the upper lid's shadow over the top of the
 *     ball (to NPC_OCC_UP of the light at the lid's edge, gone 15 deg under it), the lower lid's softer one, and the fall-off into
 *     both corners (NPC_OCC_LAT at the corner, gone 3.2 mm in), on the white's albedo and its specular; the iris under the upper
 *     lid in the same shade, and the cornea's sky band under it too (the lid hides that sky);
 *   - THE WHITE'S VALUE x NPC_W_GAIN and a warm ivory NPC_W_TINT (was a near-neutral 1.0/0.98/0.955 at x 1): the judge's 1.3-1.8 x
 *     the lids' skin beside it, not a paper sticker;
 *   - THE SHADED HALF warm: the white's sky light (the hemisphere's blue) taken to its own luminance in NPC_W_BOUNCE (the socket
 *     sees the skin round it more than the sky), which had read lavender under the golden grade;
 *   - THE INNER CORNER (the caruncle) the paint's own skin colour, rosier (NPC_CAR), over the inner 0.5-2.6 mm;
 *   - THE IRIS x NPC_IRIS (a darker disc, so the white can be dimmer and the iris still read at 3 m);
 *   - THE WET POINT's eye light lower (NPC_SPOT_DIR: was 0.32/0.42/1.0, on Elder Tavo's heavy upper lid at noon) and its cone wider.
 */
const NPC_W_DESAT = '1.0', NPC_W_TINT = 'vec3( 1.0, 0.955, 0.9 )', NPC_W_VAL = '0.5', NPC_W_FLAT = '0.4', NPC_W_GAIN = '0.78';
const NPC_W_ROUGH = '0.34', NPC_W_DSPEC = '0.5', NPC_W_ISPEC = '0.3';
const NPC_WIN = 'smoothstep( 0.965, 0.99, dot( calR, calSun ) )';
const NPC_C_ISPEC = '0.4', NPC_C_BAND = '0.45';
const NPC_OCC_UP = '0.40', NPC_OCC_LO = '0.72', NPC_OCC_LAT = '0.55', NPC_IRIS = '0.8';
const NPC_W_BOUNCE = 'vec3( 1.18, 0.96, 0.74 )', NPC_CAR = 'vec3( 1.25, 0.80, 0.80 )';
// the eye light's wet point (the catch-light below): its cone and its strength (step 4: was 0.9935-0.9985 and 0.9; step 5 1.6)
const NPC_SPOT = '0.986, 0.996', NPC_SPOT_K = '1.6', NPC_SPOT_DIR = 'vec3( 0.30, 0.25, 1.0 )';
function npcFace(shader) {
  shader.uniforms.npcEyeProbe = NPC_EYE_PROBE;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 _npceye;\nvarying vec4 vNpcEye;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvNpcEye = _npceye;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec2 npcEyeProbe;\nvarying vec4 vNpcEye;')
    // the eye's white: the eye (w) outside the cornea (y); its shade by its place in the opening (vNpcEye, face.js eyeShade)
    .replace('#include <map_fragment>', `#include <map_fragment>
  float npcScl = vCalZone.w * ( 1.0 - vCalZone.y );
  float npcUp = smoothstep( 0.0, 0.25, vNpcEye.x );
  float npcOcc = mix( ${NPC_OCC_UP}, 1.0, npcUp ) * mix( ${NPC_OCC_LO}, 1.0, smoothstep( 0.0, 0.12, vNpcEye.y ) )
    * mix( ${NPC_OCC_LAT}, 1.0, smoothstep( 0.0, 0.2, min( vNpcEye.z, vNpcEye.w ) ) );
  {
    vec3 npcPaint = diffuseColor.rgb;
    float npcWl = dot( npcPaint, vec3( 0.2126, 0.7152, 0.0722 ) );
    vec3 npcW = ${NPC_W_TINT} * ( mix( npcWl, ${NPC_W_VAL}, ${NPC_W_FLAT} ) * ${NPC_W_GAIN} * npcOcc );
    npcW = mix( npcW, min( npcPaint * ${NPC_CAR}, vec3( 1.0 ) ) * mix( npcOcc, 1.0, 0.5 ), 0.85 * ( 1.0 - smoothstep( 0.03, 0.16, vNpcEye.z ) ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, npcW, ${NPC_W_DESAT} * npcScl );
    diffuseColor.rgb *= mix( 1.0, ${NPC_IRIS} * mix( 0.5, 1.0, npcUp ), vCalZone.w * vCalZone.y );
  }`)
    .replace('( 0.55 * calSkinK * sh * rimV', '( 0.55 * calSkinK * sh * ( 1.0 - vCalZone.w ) * rimV')
    .replace('smoothstep( 0.90, 0.975, dot( calR, calSun ) )', NPC_WIN)
    .replace('calHue * ( calSkyK * calF * calBand + ', `calHue * ( ${NPC_C_BAND} * mix( 0.3, 1.0, npcUp ) * calSkyK * calF * calBand + `)
    // the probe's mask: the white green, the cornea blue, the rest of the skin red (the lids' skin beside the white)
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  if ( npcEyeProbe.x > 0.5 ) gl_FragColor = vec4( vCalZone.w < 0.5 ? 1.0 : 0.0, npcScl > 0.5 ? 1.0 : 0.0, vCalZone.y > 0.5 ? 1.0 : 0.0, 1.0 );`)
    .replace('float rInv = calCurvMin + calCurv * calCurvK;', `float rInv = calCurvMin + min( calCurv * calCurvK, ${NPC_CURV_MAX} );`)
    .replace('vec3 pre = texture2D( calPreLUT, uvL ).rgb;', `vec3 pre = texture2D( calPreLUT, uvL ).rgb;
			pre = mix( vec3( dot( pre, vec3( 0.2126, 0.7152, 0.0722 ) ) ), pre, ${NPC_PRE_CHROMA} );`)
    .replace('float calDet = calDetailK * vCalZone.x', 'float calDet = 1.5 * calDetailK * vCalZone.x')
    .replace('( 1.0 - smoothstep( 1.5, 3.0, length( vViewPosition ) ) )', '( 1.0 - smoothstep( 2.5, 5.0, length( vViewPosition ) ) )')
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix( roughnessFactor, max( roughnessFactor, ${NPC_W_ROUGH} ), npcScl );
#if defined( USE_NORMALMAP_TANGENTSPACE )
  {
    float npcBk = texture2D( calMicro, vNormalMapUv * 6.0 + vec2( 0.37, 0.11 ) ).a;
    float npcBk2 = texture2D( calMicro, vNormalMapUv * 2.3 + vec2( 0.71, 0.53 ) ).a;
    roughnessFactor = clamp( roughnessFactor * ( 1.0 + 0.2 * vCalZone.x * ( 1.0 - vCalZone.w ) * ( ( npcBk - 0.5 ) * 1.4 + ( npcBk2 - 0.5 ) * 0.8 ) ), 0.04, 1.0 );
  }
#endif`)
    .replace('#include <aomap_fragment>', `
  reflectedLight.directSpecular *= mix( 1.0, ${NPC_W_DSPEC} * npcEyeProbe.y * npcOcc, npcScl );
  reflectedLight.indirectSpecular *= mix( 1.0, ${NPC_W_ISPEC} * npcEyeProbe.y * npcOcc, npcScl );
  reflectedLight.indirectSpecular *= mix( 1.0, ${NPC_C_ISPEC} * mix( 0.35, 1.0, npcUp ), vCalZone.w * vCalZone.y );
  reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, vec3( dot( reflectedLight.indirectDiffuse, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * ${NPC_W_BOUNCE}, npcScl );
#if NUM_HEMI_LIGHTS > 0
  if ( vCalZone.y > 0.01 ) {
    vec3 npcR = reflect( - geometryViewDir, geometryNormal );
    float npcSL = dot( hemisphereLights[ 0 ].skyColor, vec3( 0.2126, 0.7152, 0.0722 ) );
    vec3 npcHue = hemisphereLights[ 0 ].skyColor / max( npcSL, 1e-4 );
    float npcSpot = smoothstep( ${NPC_SPOT}, dot( npcR, normalize( ${NPC_SPOT_DIR} ) ) );
    reflectedLight.indirectSpecular += npcHue * ( ${NPC_SPOT_K} * npcSpot * smoothstep( 0.015, 0.08, npcSL ) * vCalZone.y );
  }
#endif
#include <aomap_fragment>`);
}

export class NpcBank {
  constructor(ctx) {
    this.ctx = ctx;
    this.entries = new Map();      // id -> { refs, scene, extras, skinMats, promise }
    this.atlases = new Map();      // faction -> { refs, scene, material, promise }
    this.clipPack = null;
    this.clipPromise = null;
    /** Every live material (base + fade pool), for the fill's once-per-tick write. */
    this.liveMats = new Set();
    /** base material -> its own program key, when its hook makes a program of its own (the skin light) */
    this.preKeys = new WeakMap();
    /** base material -> its fade pool; any material -> its fade uniform (userData is JSON-cloned by Material.copy: not there). */
    this.pools = new Map();
    this.fadeU = new WeakMap();
    /** base material -> the cloth hook its program runs first (a dress with its own sheet) */
    this.preHooks = new WeakMap();
    this.casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
    this.casterMat.name = 'npc-caster';
    this._fillT = 0;
    this._fillK = -1;
  }

  /* ------------------------------------------------------------------ materials */

  /** The one patched program + a fade uniform; registered with the sky's cascades and fog. */
  _own(mat, pre = null, key = null) {
    const fadeU = { value: 1 };
    this.fadeU.set(mat, fadeU);
    mat.side = THREE.FrontSide;
    if (pre) this.preHooks.set(mat, pre);
    if (key) this.preKeys.set(mat, key);
    patch(mat, fadeU, pre, key);
    this.ctx.environment?.registerMaterial?.(mat);
    mat.needsUpdate = true;
    this.liveMats.add(mat);
    return mat;
  }

  /**
   * (M4 w15 round 2) THE JAW-FOLLOW PROGRAMS, BEFORE PLAY. A person in JAW_FOLLOW (Tavo) carries one morph target on his near
   * hair draw and near outfit (installJawFollow), and a morph target is a program of its own: three would link the people's
   * strand program and the cloth program in their morph form the first time he is drawn near, at Mistfold, in play (a late
   * program, A-late-programs). His GLB is never fetched at boot, so these are stand-ins made the way his own are: a skinned
   * triangle with one relative position morph and a four-channel vertex colour (as his COLOR_0), a standard material with
   * the same maps in the same slots (base, normal, roughness and metalness from one ORM, emissive from the base; tiny
   * textures, a texture's pixels are not part of a program), the same hooks in the same order (this bank's patch, then the
   * environment's registerMaterial) and the same program keys ('npc-people-1-strands' two-sided with the alpha cut;
   * 'npc-people-1-cloth' with Brea's cloth hook). The boot's warm-up compiles and draws them (engine.addWarmExtra) and they
   * are kept for the session, so their programs stay linked; nothing here is in the world.
   */
  jawFollowWarmMeshes() {
    const px = (v, srgb) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    const base = px([200, 198, 194, 255], true), nrm = px([128, 128, 255, 255], false), orm = px([255, 220, 0, 255], false);
    const mat = (name) => {
      const m = new THREE.MeshStandardMaterial({ map: base, normalMap: nrm, roughnessMap: orm, metalnessMap: orm, emissiveMap: base, emissive: 0x171717, vertexColors: true });
      m.name = name;
      return m;
    };
    // as acquireAtlas makes a people's strand atlas (MASK: the alpha cut at 0.5; two-sided after _own)
    const hair = mat('npc-jaw-warm-strands');
    hair.alphaTest = 0.5;
    this._ownWarm(hair, strandAlpha, 'npc-people-1-strands');
    hair.side = THREE.DoubleSide;
    // as acquire makes a dress on a sheet of its own (Brea's cloth hook; the tile's repeat is a uniform)
    const cloth = mat('npc-jaw-warm-cloth');
    installCloth(cloth, { rep: 100 });
    this._ownWarm(cloth, cloth.userData.vertexHook);
    const mesh = (m, name) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 4));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
      const d = new THREE.Float32BufferAttribute([0, -0.001, 0, 0, 0, 0, 0, 0, 0], 3);
      d.name = 'jawFollow';
      g.morphAttributes.position = [d];
      g.morphTargetsRelative = true;
      const o = new THREE.SkinnedMesh(g, m);
      const bone = new THREE.Bone();
      o.add(bone);
      o.bind(new THREE.Skeleton([bone]));
      o.updateMorphTargets();
      o.name = name;
      // as a person's near draws (person.js): no shadow of their own (the Caster casts), shadows received
      o.castShadow = false; o.receiveShadow = true;
      o.userData.warmNearCamera = true;
      return o;
    };
    return [mesh(hair, 'warm-jaw-follow-hair'), mesh(cloth, 'warm-jaw-follow-outfit')];
  }

  /** _own's program for a stand-in that is never drawn in the world: the same patch and registration, not in the fill's list. */
  _ownWarm(mat, pre = null, key = null) {
    mat.side = THREE.FrontSide;
    patch(mat, { value: 1 }, pre, key);
    this.ctx.environment?.registerMaterial?.(mat);
    mat.needsUpdate = true;
    return mat;
  }

  /** The base material at fade `level` (1..FADE_LEVELS-1, `dir` 1 fading in, -1 fading out). */
  fadeOf(base, level, dir) {
    let pool = this.pools.get(base);
    if (!pool) { pool = new Array(FADE_LEVELS * 2).fill(null); this.pools.set(base, pool); }
    const k = (dir > 0 ? 0 : FADE_LEVELS) + level;
    let m = pool[k];
    if (m) return m;
    // C5 (engine lane, the smallest change here: the first hour's hitches): cloned with its userData held aside and given
    // back as a shallow copy. Material.copy deep-copies userData through JSON, and a skin's userData.calSkinU holds the
    // skin look's DataTextures (src/hero/skinLook.js), whose toJSON writes out their pixels: 161 ms of the first 30 s of
    // first-hour leg 2 at 865e8c6 went to that (run hh-c5-865e8c6), a frame at a time as people changed tier. Nothing
    // reads a fade's own copy (its program takes its uniforms from the hooks below).
    const ud = base.userData;
    base.userData = {};
    try { m = base.clone(); } finally { base.userData = ud; }
    m.userData = { ...ud };
    m.name = `${base.name}-fade`;
    // fading in shows the first `level / N` of the dither; fading out hides the same share (the two never overlap)
    const u = { value: dir > 0 ? level / FADE_LEVELS : -(level / FADE_LEVELS) };
    this.fadeU.set(m, u);
    patch(m, u, this.preHooks.get(base) || null, this.preKeys.get(base) || null);
    this.ctx.environment?.registerMaterial?.(m);
    m.needsUpdate = true;
    pool[k] = m;
    this.liveMats.add(m);
    return m;
  }

  _disposeMat(mat) {
    const pool = this.pools.get(mat);
    if (pool) for (const m of pool) if (m) { this.liveMats.delete(m); m.dispose(); }
    this.pools.delete(mat);
    this.liveMats.delete(mat);
    mat.dispose();
  }

  /** R59 c: the fill follows the scene's ambient, so it is gone at night. A few times a second, no allocation. */
  tickFill(dt) {
    this._fillT -= dt;
    if (this._fillT > 0) return;
    this._fillT = 0.3;
    const hemi = this.ctx.environment?.hemi;
    if (!hemi) return;
    const k = Math.min(1, hemi.intensity * (0.2126 * hemi.color.r + 0.7152 * hemi.color.g + 0.0722 * hemi.color.b) / FILL_AMBIENT_REF);
    if (Math.abs(k - this._fillK) < 0.01) return;
    this._fillK = k;
    for (const m of this.liveMats) m.emissiveIntensity = k;
  }

  /* -------------------------------------------------------------------- clips */

  /** The clip pack: name -> AnimationClip; native clips are copied once per body with the pelvis scaled. */
  loadClips() {
    if (this.clipPack) return Promise.resolve(this.clipPack);
    if (this.clipPromise) return this.clipPromise;
    this.clipPromise = this.ctx.assets.loader.loadAsync(NPC_URL('npc-clips')).then((gltf) => {
      const ex = gltf.parser?.json?.asset?.extras?.r5Clips || {};
      const byName = new Map();
      for (const c of gltf.animations) byName.set(c.name, c);
      const pelvis = ex.pelvisScale || { F: 1, M: 1 };
      const of = (sex, name) => {
        const key = `${sex}|${name}`;
        let c = byName.get(key);
        if (c) return c;
        const base = byName.get(name);
        if (!base) return null;
        c = base.clone();
        c.name = key;
        for (const tr of c.tracks) if (tr.name === 'pelvis.position') for (let i = 0; i < tr.values.length; i++) tr.values[i] *= pelvis[sex] || 1;
        byName.set(key, c);
        return c;
      };
      this.clipPack = { of, gaits: ex.gaits || {}, names: [...byName.keys()] };
      disposeObjectTree(gltf.scene);
      return this.clipPack;
    });
    return this.clipPromise;
  }

  /** A clip's mean upper-arm pose (the walk style's arm-swing gain slerps toward it). Computed once, kept with the pack. */
  armMean(sex, name) {
    const key = `${sex}|${name}`;
    this._armMeans ||= new Map();
    if (this._armMeans.has(key)) return this._armMeans.get(key);
    const clip = this.clipPack.of(sex, name);
    const mean = (bone) => {
      const tr = clip.tracks.find((t) => t.name === `${bone}.quaternion`);
      if (!tr) return new THREE.Quaternion();
      const v = tr.values, q = new THREE.Vector4();
      for (let i = 0; i < v.length; i += 4) { const s = v[i] * v[0] + v[i + 1] * v[1] + v[i + 2] * v[2] + v[i + 3] * v[3] < 0 ? -1 : 1; q.x += s * v[i]; q.y += s * v[i + 1]; q.z += s * v[i + 2]; q.w += s * v[i + 3]; }
      q.normalize();
      return new THREE.Quaternion(q.x, q.y, q.z, q.w);
    };
    const m = { l: mean('upperarm_l'), r: mean('upperarm_r') };
    this._armMeans.set(key, m);
    return m;
  }

  /* ------------------------------------------------------------------- atlases */

  acquireAtlas(key) {
    let a = this.atlases.get(key);
    if (a) { a.refs++; return a.promise; }
    a = { refs: 1, key, scene: null, material: null, promise: null };
    a.promise = this.ctx.assets.loader.loadAsync(NPC_URL(`atlas-${key}`)).then((gltf) => {
      a.scene = gltf.scene;
      let mat = null;
      gltf.scene.traverse((o) => { if (o.isMesh && !mat) mat = o.material; });
      mat.name = `npc-atlas-${key}`;
      mat.vertexColors = true;
      // (M4 w8) a people's own strand atlas: soft hair ends, and two-sided, so a hair card seen from behind as the head turns
      // does not vanish (the shared 'hair' atlas is unchanged)
      if (key !== 'hair') {
        a.material = this._own(mat, strandAlpha, 'npc-people-1-strands');
        mat.side = THREE.DoubleSide;
      } else a.material = this._own(mat);
      return a;
    });
    this.atlases.set(key, a);
    return a.promise;
  }

  releaseAtlas(key) {
    const a = this.atlases.get(key);
    if (!a) return;
    if (--a.refs > 0) return;
    this.atlases.delete(key);
    if (a.material) this._disposeMat(a.material);
    if (a.scene) disposeObjectTree(a.scene);
  }

  /** The faction atlases resident now (the hair atlas is its own row). */
  residentAtlases() { return [...this.atlases.keys()].filter((k) => !/^hair/.test(k)); }

  /* ----------------------------------------------------------------- archetypes */

  acquire(id) {
    let e = this.entries.get(id);
    if (e) { e.refs++; return e.promise; }
    e = { id, refs: 1, scene: null, extras: null, npc: null, skinMat: null, outfitMat: null, ownOutfit: false, faction: null, promise: null };
    e.promise = (async () => {
      const gltf = await this.ctx.assets.loader.loadAsync(NPC_URL(id));
      const ex = gltf.parser?.json?.asset?.extras || {};
      e.extras = ex;
      e.npc = ex.r5Npc;
      e.faction = ex.r5Npc?.faction;
      e.scene = gltf.scene;
      // M1.5f: the face rig on the near skin, once per archetype (every person of it shares the geometry)
      gltf.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Skin_L0') installFaceGeometry(o, ex.r5Paint?.layout?.eyePatch); });
      // (M4 w15) a beard follows the jaw: its mass on the near outfit and its strand cards on the near hair draw
      if (JAW_FOLLOW.has(id)) {
        let rec = null;
        gltf.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Skin_L0') rec = o.geometry.userData.faceRig || null; });
        if (rec) gltf.scene.traverse((o) => { if (o.isSkinnedMesh && (o.name === 'Hair_L0' || o.name === 'Outfit_L0')) installJawFollow(o, rec); });
      }
      gltf.scene.traverse((o) => {
        if (o.isSkinnedMesh && /^Skin_/.test(o.name) && !e.skinMat) e.skinMat = o.material;
        if (o.isSkinnedMesh && o.name === 'Outfit_L0' && !e.outfitMat) e.outfitMat = o.material;
      });
      e.skinMat.name = `npc-skin-${id}`;
      // M1.5b round 2 (TECH §6: every shader written for Brea applies to NPCs unchanged): Brea's skin light (pre-integrated
      // scattering, the dual lobe, the pores, the ears' transmission, the wet cornea) on every person's skin. The near tier carries the
      // recipe's baked _CALTHIN / _CALZONE (lib/human: bakeThinness, bakeZones); a far tier, or a person built before them, gets
      // zeros (no pore detail, no transmission, skin everywhere), so a tier change keeps the same light
      const tier = this.ctx.engine?.quality || 'high';
      gltf.scene.traverse((o) => {
        if (!o.isSkinnedMesh || !/^Skin_/.test(o.name)) return;
        const g = o.geometry, n = g.getAttribute('position').count;
        if (!g.getAttribute('_calzone')) g.setAttribute('_calzone', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true));
        if (!g.getAttribute('_calthin')) g.setAttribute('_calthin', new THREE.BufferAttribute(new Uint8Array(n), 1, true));
        // (M4 side run, the people's eyes) the white's shade place (npcFace): the face rig's per-vertex eyeShade on the near
        // skin, 1 (no shade) on any other tier or a skin without a rig
        if (!g.getAttribute('_npceye')) {
          const sh = g.userData.faceRig?.eyeShade;
          g.setAttribute('_npceye', new THREE.BufferAttribute(sh && sh.length === n * 4 ? sh : new Int8Array(n * 4).fill(127), 4, true));
        }
      });
      applySkinLook(e.skinMat, { tier });
      const skinHook = e.skinMat.onBeforeCompile, skinMat = e.skinMat;
      // (M4 build-out 2) and the people's own face light over it (npcFace above)
      this._own(e.skinMat, (shader) => { skinHook.call(skinMat, shader); if (tier !== 'low') npcFace(shader); }, `npc-people-1-skin${tier === 'low' ? 'l' : ''}`);
      // M1.5b: a dress on a sheet of its own (Ansel) keeps its own material, with Brea's cloth shading; any other person
      // wears the faction atlas, resolved here
      const own = e.npc?.outfitAtlas?.own && e.outfitMat?.map ? e.npc.outfitAtlas : null;
      if (own) {
        const m = e.outfitMat;
        m.name = `npc-outfit-${id}`;
        m.vertexColors = true;
        installCloth(m, { rep: own.detailRep ?? 100 });
        this._own(m, m.userData.vertexHook);
        e.ownOutfit = true;
      } else e.outfitMat = null;
      // the atlases are held for as long as the archetype is
      e.hairKey = e.npc?.hairAtlas || 'hair';
      await Promise.all([...(e.ownOutfit ? [] : [this.acquireAtlas(e.faction)]), this.acquireAtlas(e.hairKey)]);
      return e;
    })();
    this.entries.set(id, e);
    return e.promise;
  }

  release(id) {
    const e = this.entries.get(id);
    if (!e) return;
    if (--e.refs > 0) return;
    this.entries.delete(id);
    if (e.skinMat) this._disposeMat(e.skinMat);
    if (e.outfitMat) this._disposeMat(e.outfitMat);
    if (e.scene) disposeObjectTree(e.scene);
    if (e.faction && !e.ownOutfit) this.releaseAtlas(e.faction);
    this.releaseAtlas(e.hairKey || 'hair');
  }

  dispose() {
    for (const id of [...this.entries.keys()]) { const e = this.entries.get(id); e.refs = 1; this.release(id); }
    for (const k of [...this.atlases.keys()]) { const a = this.atlases.get(k); a.refs = 1; this.releaseAtlas(k); }
    this.casterMat.dispose();
    this.clipPack = null; this.clipPromise = null;
  }
}
