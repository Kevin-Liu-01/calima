/**
 * CALIMA · woven and embroidered cloth for the people (M4 build-out 2, the people's calling palettes; bible §4 "cream linen
 * and dyed cloth with thin gold-ochre graduated-tick embroidery", §6.1 the nine callings). No imports: the NPC recipes
 * (tools/build/recipes/npc/lib/human.mjs) read the same table in Node.
 *
 * A faction atlas is neutral (its texels carry form, the hue rides in COLOR_0), so one person's dye cannot also say
 * "stripes". A piece that is woven or embroidered says so in COLOR_0's alpha, which an opaque outfit never used (it is
 * 1 on every plain piece):
 *
 *   alpha = (id + ao) / 32        id 1..30 the pattern below; ao 0..0.999 the piece's own baked contact shade
 *
 * The program (bank.js patch) finds the plain colour of the texel (diffuse / vertex colour), lays the pattern's thread
 * over it in the pattern's own colour, at the piece's own contact shade, and the person's dye stays the ground. The
 * pattern runs in the atlas's own pixels: a panel is laid at 625 px/m (lib/outfits panelUV), so a period of 16 px is a
 * thread repeat of about 2.6 cm on a skirt or an apron; an MCO part keeps its own island's scale and turn.
 *
 *   kind  'pin'   thin warp stripes (across u)              P period px, w half width px
 *         'tick'  broad warp stripes, ticking                P, w
 *         'band'  weft bands (across v)                      P, w
 *         'check' warp and weft stripes over each other     P, w (each)
 *         'emb'   the shared gold-ochre graduated tick: a weft line every P px of v, a tick every `t` px along it, every
 *                 fifth tick twice as long (the Survey's graduations, stitched)
 *         'zig'   a zig-zag weft band every P px of v (a Canarian woven border), `z` px a zig
 *
 * Plain words: stripes, checks and embroidered rows on the people's clothes, each in one fixed thread colour, laid on
 * top of the person's own dye so two people of one calling can share a weave and still differ in ground.
 */
export const CLOTH_PATTERNS = Object.freeze([
  null,
  { name: 'pinCream', kind: 'pin', hex: '#E6DCC4', P: 12, w: 1.3 },
  { name: 'pinIndigo', kind: 'pin', hex: '#28324F', P: 12, w: 1.3 },
  { name: 'tickIndigo', kind: 'tick', hex: '#3E4A6E', P: 18, w: 3.0 },   // (filmed at f9ab95bd: at #2B3656, P 22, w 4.6 it read as a bold sailor's stripe)
  { name: 'embOchre', kind: 'emb', hex: '#C99A3E', P: 44, w: 0.9, t: 6 },
  { name: 'checkMadder', kind: 'check', hex: '#8A3A24', P: 20, w: 3.2 },
  { name: 'zigOchre', kind: 'zig', hex: '#C2913A', P: 40, w: 1.6, z: 9 },
  { name: 'broadOchre', kind: 'tick', hex: '#B7883A', P: 30, w: 7.0 },
  { name: 'bandIndigo', kind: 'band', hex: '#28324F', P: 48, w: 5.0 },
  { name: 'pinOchre', kind: 'pin', hex: '#C99A3E', P: 14, w: 1.2 },
  { name: 'bandCream', kind: 'band', hex: '#E2D6BC', P: 40, w: 3.0 },
  { name: 'tickCream', kind: 'tick', hex: '#E2D7BE', P: 26, w: 5.5 },
  { name: 'embCream', kind: 'emb', hex: '#E4D8BC', P: 44, w: 0.9, t: 6 },
  { name: 'zigCream', kind: 'zig', hex: '#E2D6BA', P: 40, w: 1.6, z: 9 },
  { name: 'bandOchre', kind: 'band', hex: '#C2913A', P: 60, w: 4.0 },
  { name: 'embOchreWide', kind: 'emb', hex: '#C99A3E', P: 88, w: 1.0, t: 7 },
]);

/** name -> id (1-based) */
export const PATTERN_ID = Object.freeze(Object.fromEntries(CLOTH_PATTERNS.map((p, i) => [p?.name, i]).filter(([n]) => n)));

/** The COLOR_0 alpha for pattern `id` over a vertex of contact shade `ao` (0..1). */
export const patternAlpha = (id, ao) => (id + Math.max(0, Math.min(0.999, ao))) / 32;

const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const hexLin = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
/** The atlas's neutral value (tools/build/recipes/npc/lib/atlas.mjs NEUTRAL_BYTE 222): a dye is its linear value over it. */
const NEUTRAL = lin(222 / 255);
const f = (x) => (Number.isInteger(x) ? `${x}.0` : `${x}`);

/**
 * The GLSL that lays the pattern (in the colour stage, after `color_fragment`), for an opaque piece with a four-channel
 * vertex colour. Declares `npcPat` (the colour's ratio, for the fill's emissive in the same piece).
 */
export function clothPatternGLSL() {
  const cases = CLOTH_PATTERNS.map((p, i) => {
    if (!p) return '';
    const c = hexLin(p.hex).map((v) => Math.min(1, v / NEUTRAL).toFixed(4)).join(', ');
    let m;
    switch (p.kind) {
      case 'pin': case 'tick': m = `npcStripe( npcPx.x, ${f(p.P)}, ${f(p.w)} )`; break;
      case 'band': m = `npcStripe( npcPx.y, ${f(p.P)}, ${f(p.w)} )`; break;
      case 'check': m = `max( npcStripe( npcPx.x, ${f(p.P)}, ${f(p.w)} ), npcStripe( npcPx.y, ${f(p.P)}, ${f(p.w)} ) ) * 0.85 + npcStripe( npcPx.x, ${f(p.P)}, ${f(p.w)} ) * npcStripe( npcPx.y, ${f(p.P)}, ${f(p.w)} ) * 0.15`; break;
      case 'emb': m = `npcEmb( npcPx, ${f(p.P)}, ${f(p.w)}, ${f(p.t)} )`; break;
      case 'zig': m = `npcZig( npcPx, ${f(p.P)}, ${f(p.w)}, ${f(p.z)} )`; break;
      default: m = '0.0';
    }
    return `    ${i === 1 ? '' : 'else '}if ( npcId == ${i} ) { npcM = ${m}; npcC = vec3( ${c} ); }`;
  }).filter(Boolean).join('\n');
  return `
#if defined( USE_COLOR_ALPHA ) && ! defined( USE_ALPHATEST ) && defined( USE_MAP )
  if ( vColor.a < 0.985 ) {
    float npcA = vColor.a * 32.0 + 0.0005;
    int npcId = int( floor( npcA ) );
    float npcAo = clamp( fract( npcA ), 0.0, 1.0 );
    vec2 npcPx = vMapUv * vec2( textureSize( map, 0 ) ) * ( 1024.0 / float( textureSize( map, 0 ).x ) );
    float npcM = 0.0; vec3 npcC = vec3( 1.0 );
${cases}
    vec3 npcTex = diffuseColor.rgb / max( vColor.rgb, vec3( 1e-4 ) );
    vec3 npcOut = mix( diffuseColor.rgb, npcTex * npcC * npcAo, clamp( npcM, 0.0, 1.0 ) );
    npcPat = npcOut / max( diffuseColor.rgb, vec3( 1e-4 ) );
    diffuseColor.rgb = npcOut;
    diffuseColor.a = opacity;
  }
#endif`;
}

/** The helpers the pattern stage calls, ahead of main(). Antialiased by the coordinate's own screen rate, and faded to
 * the pattern's mean cover where a repeat is under about four pixels (no moire on a far person). */
export const CLOTH_PATTERN_HEAD = `
float npcStripe( float x, float P, float w ) {
  float fw = max( fwidth( x ), 1e-4 );
  float d = abs( fract( x / P ) - 0.5 ) * P;
  float m = 1.0 - smoothstep( w - 0.6 * fw, w + 0.6 * fw, d );
  return mix( m, 2.0 * w / P, smoothstep( P * 0.12, P * 0.3, fw ) );
}
float npcEmb( vec2 p, float P, float w, float t ) {
  float line = npcStripe( p.y, P, w );
  float fy = fract( p.y / P ) * P;
  float k = floor( p.x / t );
  float len = mod( k, 5.0 ) < 0.5 ? 7.0 : 3.5;
  float inTick = step( P * 0.5 + w, fy ) * ( 1.0 - step( P * 0.5 + w + len, fy ) );
  float tick = npcStripe( p.x + 0.5 * t, t, 0.55 ) * inTick;
  float fw = max( fwidth( p.y ), 1e-4 );
  return max( line, tick * ( 1.0 - smoothstep( 1.0, 2.5, fw ) ) );
}
float npcZig( vec2 p, float P, float w, float z ) {
  float fy = fract( p.y / P ) * P - P * 0.5;
  float zz = abs( fract( p.x / ( 2.0 * z ) ) - 0.5 ) * 2.0 * z - 0.5 * z;
  float fw = max( fwidth( p.y ), 1e-4 );
  float m = 1.0 - smoothstep( w - 0.6 * fw, w + 0.6 * fw, abs( fy - zz * 0.6 ) );
  float m2 = 1.0 - smoothstep( w - 0.6 * fw, w + 0.6 * fw, abs( fy - zz * 0.6 - 3.5 * w ) );
  return mix( max( m, m2 ), 4.0 * w / P, smoothstep( P * 0.06, P * 0.2, fw ) );
}
`;
