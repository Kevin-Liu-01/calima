/**
 * CALIMA · the outfit's cloth shading (armory W1; bible §9.2 "grounded stylised
 * PBR"; plan §4.1: one material per set).
 *
 * A set atlas is 1024² over ~1.6 m² of cloth: enough for seams, dye and wear, not
 * for the weave. The ORM atlas's unused R channel says what the texel IS (0 none,
 * 0.33 leather grain, 0.66 wool knit, 1 linen weave); this hook adds, for those
 * texels only:
 *   - a tiling detail normal (one small shared RG/BA tile: weave, grain) that fades
 *     with distance, so a close-up resolves threads and a long shot stays clean
 *   - a little micro-albedo from the same tile (threads catch light)
 *   - a soft cloth rim (fuzz at grazing angles), scaled by the light that is there
 *   - optional per-vertex salt crust (`_salt`, Pan Whites III), broken up by the tile
 *   - optional per-vertex contact shadow (`_ao`, armory W1: baked by the recipe off the layers and the body,
 *     where a strap, the girdle, a fold or the knot lies on cloth): it dims the bounce light fully, the sun
 *     by half
 * and the optional `_piece` mask (the hat's two hidden meshes, Pan Whites II).
 *
 * The hook sits on `material.userData.vertexHook`, which the Player's fade clone
 * composes (src/entities/player.js `_collectMaterials`). One shared detail texture;
 * `disposeClothDetail()` frees it (HeroRig.dispose).
 */
import * as THREE from 'three';

const TILE = 256;
/** Threads per tile, both ways (fix round 1: 32, was 16 — 0.8 mm at the sets' 2.6 cm tile; at 1.6 mm a plain weave read
 * as a basket / screen grid at 0.5 m). */
const THREADS = 32;
let detailTex = null;
let users = 0;

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }

/** RG = weave height slope, BA = grain slope. Deterministic, tiles. */
function buildDetail() {
  const data = new Uint8Array(TILE * TILE * 4);
  const weave = new Float32Array(TILE * TILE), grain = new Float32Array(TILE * TILE);
  // each thread its own thickness, and slubs: stretches of a thread a third thicker, a few crossings long (linen is
  // never a screen: it is the unevenness of its threads that reads, not their grid)
  const thick = (i, k) => 0.8 + 0.4 * hash(i, k);
  const slub = (i, k, a) => {
    const seg = Math.floor(a / 5), f = a / 5 - seg;
    const on = hash(i * 7 + seg, k) > 0.72 ? 1 : 0;
    return 1 + 0.38 * on * Math.sin(Math.PI * f);
  };
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const u = (x / TILE) * THREADS, v = (y / TILE) * THREADS;
    const iu = Math.floor(u), iv = Math.floor(v);
    // the threads wander a little off their line (a twelfth of a pitch), so the crossings are not a lattice
    const fu = u - iu + 0.08 * (hash(iu, Math.floor(v / 3)) - 0.5), fv = v - iv + 0.08 * (hash(Math.floor(u / 3) + 101, iv) - 0.5);
    const warpOver = ((iu + iv) & 1) === 0;
    const tw = thick(iu, 3) * slub(iu, 3, v), tf = thick(iv, 7) * slub(iv, 7, u) * 0.9;
    const warp = Math.sin(Math.min(1, Math.max(0, fu)) * Math.PI) ** (1 / tw), weft = Math.sin(Math.min(1, Math.max(0, fv)) * Math.PI) ** (1 / tf);
    weave[y * TILE + x] = (warpOver ? warp * tw : weft * tf) * (0.6 + 0.4 * (warpOver ? weft : warp));
    // grain: a few octaves of wrapped lattice noise (also the linen's slub texture, sampled 0.21 x: 4-15 mm)
    let g = 0, a = 1, f = 8;
    for (let o = 0; o < 3; o++) {
      const gx = (x / TILE) * f, gy = (y / TILE) * f, ix = Math.floor(gx), iy = Math.floor(gy), rx = gx - ix, ry = gy - iy;
      const sx = rx * rx * (3 - 2 * rx), sy = ry * ry * (3 - 2 * ry);
      const n00 = hash(ix % f, iy % f), n10 = hash((ix + 1) % f, iy % f), n01 = hash(ix % f, (iy + 1) % f), n11 = hash((ix + 1) % f, (iy + 1) % f);
      g += a * ((n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy);
      a *= 0.55; f *= 2;
    }
    grain[y * TILE + x] = g;
  }
  const put = (src, x, y) => src[((y + TILE) % TILE) * TILE + ((x + TILE) % TILE)];
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const o = (y * TILE + x) * 4;
    data[o] = Math.max(0, Math.min(255, 128 + (put(weave, x - 1, y) - put(weave, x + 1, y)) * 110));
    data[o + 1] = Math.max(0, Math.min(255, 128 + (put(weave, x, y - 1) - put(weave, x, y + 1)) * 110));
    data[o + 2] = Math.max(0, Math.min(255, 128 + (put(grain, x - 1, y) - put(grain, x + 1, y)) * 300));
    data[o + 3] = Math.max(0, Math.min(255, 128 + (put(grain, x, y - 1) - put(grain, x, y + 1)) * 300));
  }
  const t = new THREE.DataTexture(data, TILE, TILE, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.name = 'hero-cloth-detail';
  t.needsUpdate = true;
  return t;
}

/*
 * (M4 build-out 2, Brea's look, director row 14) HER ORCHIL VIOLET, `dye: true` (Brea's outfit only; the people's
 * cloth does not take it). The turnaround's violets run from deep plum in the folds to lilac on the lit edges; at
 * golden hour hers read as one flat saturated value, like plastic. For the atlas's violet texels only (`dyeK`: the
 * green the least of the three and the red and blue both well over it, as a share of the brightest; leather, brass,
 * the gold-ochre embroidery, grey trousers and blue never pass):
 *   - the albedo one step darker (the bright violets most, x 0.62 / 0.70 / 0.78 on r / g / b: a little toward the
 *     bible's orchil #6B3F73 from the sash's magenta; the dark top only partly)
 *   - value noise at the weave's scale and above (about 4 mm, 1.7 cm and 7 cm cells, +-26 % at most), each octave faded
 *     where a pixel can no longer see it: dye taken unevenly, never a print (step 2: was +-16 %, unseen at 2.5 m)
 *   - where the direct light does not reach (folds, the shade side), the light it returns turns deep plum
 *   - a sheen lobe at grazing view, driven by the light that is there (the key and the cool rim): lit edges go lilac
 *     (step 2: (1 - N.V)^3 x 0.15, was ^2.4 x 0.22: on the bunched neck scarf at 0.8 m the lobe washed whole folds lilac-grey)
 * ALU only: no texture, attribute or draw added.
 */
const DYE_PARS = `
float calDyeHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float calDyeNoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p ); vec2 u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( calDyeHash( i ), calDyeHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( calDyeHash( i + vec2( 0.0, 1.0 ) ), calDyeHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y );
}
float calDyeOct( vec2 p ) {
  float cpp = max( length( dFdx( p ) ), length( dFdy( p ) ) );
  return ( calDyeNoise( p ) - 0.5 ) * 2.0 * ( 1.0 - smoothstep( 0.3, 0.8, cpp ) );
}`;
const DYE_ALBEDO = `
  {
    vec3 c = diffuseColor.rgb;
    float mx = max( c.r, max( c.g, c.b ) );
    dyeK = smoothstep( 0.12, 0.30, ( min( c.r, c.b ) - c.g ) / max( mx, 1e-3 ) );
    vec2 dUv = vNormalMapUv * uDetailRep;
    float vn = calDyeOct( dUv * 6.0 + vec2( 3.1, 7.7 ) ) * 0.35 + calDyeOct( dUv * 1.5 + vec2( 11.3, 2.9 ) ) * 0.4
      + calDyeOct( dUv * 0.35 + vec2( 5.7, 13.1 ) ) * 0.5;
    vec3 darker = mix( vec3( 1.0 ), vec3( 0.62, 0.70, 0.78 ), smoothstep( 0.04, 0.22, mx ) );
    diffuseColor.rgb = mix( c, c * darker * ( 1.0 + 0.26 * vn ), dyeK );
  }`;
const DYE_LIGHT = `
    if ( dyeK > 0.0 ) {
      const vec3 LW = vec3( 0.2126, 0.7152, 0.0722 );
      float lumD = dot( reflectedLight.directDiffuse, LW ), lumI = dot( reflectedLight.indirectDiffuse, LW );
      float alb = max( dot( diffuseColor.rgb, LW ), 0.01 );
      float litK = lumD / ( lumD + lumI + 1e-5 );
      // folds and the shade side deep plum (the light it returns loses green and some blue)
      outgoingLight *= mix( vec3( 1.0 ), vec3( 0.86, 0.64, 0.80 ), dyeK * ( 1.0 - smoothstep( 0.12, 0.55, litK ) ) );
      // the sheen: the light on it (back out of the dye) at grazing view, lilac
      float sh = pow( 1.0 - nv, 3.0 );
      outgoingLight += vec3( 0.66, 0.54, 0.86 ) * ( lumD + 0.35 * lumI ) / alb * sh * 0.15 * dyeK;
    }`;

/** Install the hook on an outfit's (source) material, once. `rep`: tiles per atlas uv. Returns the piece uniform. */
export function installCloth(material, { rep = 48, pieces = false, salt = false, ao = false, dye = false } = {}) {
  if (material.userData.clothU) return material.userData.clothU;
  if (!detailTex) detailTex = buildDetail();
  users++;
  const U = {
    uDetail: { value: detailTex }, uDetailRep: { value: rep }, uSalt: { value: new THREE.Color(0xedeae2) },
    uHidePiece: { value: 0 },
  };
  // not enumerable: Material.clone() JSON-copies userData, and this holds a Texture
  Object.defineProperty(material.userData, 'clothU', { value: U, enumerable: false, writable: true, configurable: true });
  const key = `hero-cloth${pieces ? '-p' : ''}${salt ? '-s' : ''}${ao ? '-a' : ''}${dye ? '-d' : ''}`;
  material.userData.cacheKey = key;
  material.userData.vertexHook = (shader) => {
    Object.assign(shader.uniforms, U);
    let v = shader.vertexShader;
    let head = '#include <common>\nvarying vec3 vClothView;';
    if (salt) head += '\nattribute float _salt;\nvarying float vSaltV;';
    if (pieces) head += '\nattribute float _piece;\nuniform float uHidePiece;';
    if (ao) head += '\nattribute float _ao;\nvarying float vAoV;';
    v = v.replace('#include <common>', head);
    let begin = '#include <begin_vertex>';
    if (salt) begin += '\n  vSaltV = _salt;';
    if (ao) begin += '\n  vAoV = _ao;';
    v = v.replace('#include <begin_vertex>', begin);
    // (cloth lane, the drawn sheets: the hidden copy is collapsed AFTER skinning, to the mesh's own origin, so all of its
    //  vertices meet at one point. Collapsed before it (at the bind-space origin), each vertex was then moved by its own
    //  bones: in any pose away from the bind the hat's two hidden copies opened into flat sheets a metre across, drawn
    //  where no CPU read puts a vertex (A-cloth-fitted-set's sheet clause))
    if (pieces) v = v.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  if ( ( int( _piece + 0.5 ) & int( uHidePiece + 0.5 ) ) != 0 ) transformed = vec3( 0.0 );');
    v = v.replace('#include <project_vertex>', '#include <project_vertex>\n  vClothView = -mvPosition.xyz;');
    shader.vertexShader = v;
    let f = shader.fragmentShader;
    f = f.replace('#include <common>', `#include <common>
uniform sampler2D uDetail; uniform float uDetailRep; uniform vec3 uSalt;
varying vec3 vClothView;${salt ? '\nvarying float vSaltV;' : ''}${ao ? '\nvarying float vAoV;' : ''}
float clothK = 0.0; float clothCav = 0.0; float saltK = 0.0; float dyeK = 0.0;${dye ? DYE_PARS : ''}`);
    // what the texel is (ORM.r), the tile, and the normal
    f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float cls = texture2D( roughnessMap, vRoughnessMapUv ).r;
    // the threads only exist where a pixel can see one: past that the tile beats against the
    // pixel grid in rings, and the atlas's own thread streaks carry the cloth instead
    vec2 tileUv = vNormalMapUv * uDetailRep;
    float threadsPerPixel = max( length( dFdx( tileUv ) ), length( dFdy( tileUv ) ) ) * ${THREADS.toFixed(1)};
    float fadeD = 1.0 - smoothstep( 0.2, 0.5, threadsPerPixel );
    vec4 tile = texture2D( uDetail, tileUv );
    vec4 tileG = texture2D( uDetail, tileUv * 0.61 );
    // (fix round 1) linen's slubs at 4-15 mm: what carries the cloth between the threads' range and the atlas's
    vec4 tileS = texture2D( uDetail, tileUv * 0.21 + vec2( 0.37, 0.11 ) );
    // (W1 exit, judges: "the smock reads as smooth dyed cloth at 0.8-1.1 m in the engine frame: no visible weave"):
    // where a pixel can no longer see a 0.8 mm thread (0.8-1.5 m), the same weave at half the frequency takes over at
    // a lower relief, the hand-woven unevenness a camera sees on linen at a metre; it fades itself before it beats
    vec4 tileC = texture2D( uDetail, tileUv * 0.5 + vec2( 0.19, 0.53 ) );
    float fadeC = ( 1.0 - fadeD ) * ( 1.0 - smoothstep( 0.25, 0.55, threadsPerPixel * 0.5 ) );
    float weaveW = smoothstep( 0.45, 0.8, cls );
    float grainW = smoothstep( 0.12, 0.3, cls ) * ( 1.0 - weaveW );
    float far = 1.0 - smoothstep( 2.2, 7.5, length( vClothView ) );
    vec2 d = ( tile.rg - 0.5 ) * 2.0 * weaveW * 0.95 * fadeD + ( tileG.ba - 0.5 ) * 2.0 * grainW * 0.09 * far
      + ( tileS.ba - 0.5 ) * 2.0 * weaveW * 0.24 * far
      + ( tileC.rg - 0.5 ) * 2.0 * weaveW * 0.5 * fadeC;
    clothCav = ( d.x + d.y ) * 0.5;
    clothK = max( weaveW, grainW * 0.35 ) ;
    normal = normalize( normal + tbn[ 0 ] * d.x + tbn[ 1 ] * d.y );${salt ? `
    float noiseS = tileG.b * 0.6 + tile.a * 0.4;
    saltK = smoothstep( 0.46, 0.60, vSaltV + ( noiseS - 0.5 ) * 0.42 );
    normal = normalize( normal + ( tbn[ 0 ] * ( tileG.b - 0.5 ) + tbn[ 1 ] * ( tileG.a - 0.5 ) ) * saltK * 1.6 );` : ''}
  }`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  // (the threads' crowns a little smoother than their valleys, so the weave reads in the highlight too)
  roughnessFactor = clamp( roughnessFactor * ( 1.0 - 0.18 * clothCav * clothK ), 0.0, 1.0 );
  roughnessFactor = mix( roughnessFactor, 0.97, saltK );`);
    // threads catch the light, salt dries white; applied where the albedo is final
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  diffuseColor.rgb *= 1.0 + clothCav * 0.8;
  diffuseColor.rgb = mix( diffuseColor.rgb, uSalt, saltK * 0.92 );${dye ? DYE_ALBEDO : ''}`);
    // the contact shadow: all of the bounce light, half of the sun
    if (ao) f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= vAoV;
  reflectedLight.indirectSpecular *= vAoV;
  reflectedLight.directDiffuse *= 0.5 + 0.5 * vAoV;`);
    // the rim: cloth is fuzz at grazing angles, as bright as the light on it
    f = f.replace('#include <opaque_fragment>', `{
    float nv = saturate( dot( normal, normalize( vClothView ) ) );
    float rim = pow( 1.0 - nv, 3.2 ) * clothK;
    vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    outgoingLight += lit * rim * 0.55;${dye ? DYE_LIGHT : ''}
  }
#include <opaque_fragment>`);
    shader.fragmentShader = f;
  };
  material.onBeforeCompile = material.userData.vertexHook;
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
  return U;
}

/** Free the tile (HeroRig.dispose: nothing on her uses it any more). */
export function disposeClothDetail() {
  if (detailTex) { detailTex.dispose(); detailTex = null; }
  users = 0;
}
