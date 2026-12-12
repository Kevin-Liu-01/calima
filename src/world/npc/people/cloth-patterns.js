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
 *         'slub'  hand-spun weft: in each weft row (P px) short thicker runs of thread, about L px long, at random
 *
 * Plain words: stripes, checks and embroidered rows on the people's clothes, each in one fixed thread colour, laid on
 * top of the person's own dye so two people of one calling can share a weave and still differ in ground.
 */
export const CLOTH_PATTERNS = Object.freeze([
  null,
  { name: 'pinCream', kind: 'pin', hex: '#E6DCC4', P: 12, w: 1.3 },
  // (fix round, the blind judge on F21 at 637b75e1: "the Trader's fine indigo pinstripe reads as a bold marinière stripe ...
  //  about 3 cm a repeat, printed on". At #28324F, P 12, w 1.3 it was. Now a true pinstripe: a 5 px repeat (under 1 cm on the
  //  body), a one-texel thread in a faded indigo, broken by the weave's slubs and the wear below)
  { name: 'pinIndigo', kind: 'pin', hex: '#4E5878', P: 5, w: 0.5 },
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
  // (fix round) a SLUB weave: the uneven thread of hand-spun cloth, short thicker runs in the weft, a little paler (or darker)
  // than the ground. A plain cloth carries it so it reads woven, not a flat dyed card (the Sailor's faded shirt, the Healer's
  // shawl ends)
  // (filmed at 554ba1b3 in #CFC4AC the Sailor's slubs read as white rain streaks on his shirt: a thread a step paler than the
  //  orchil-grey ground now, not cream)
  { name: 'slubPale', kind: 'slub', hex: '#8E869C', P: 4, w: 0.6, L: 7 },
  { name: 'slubDark', kind: 'slub', hex: '#3A3446', P: 4, w: 0.6, L: 7 },
  // (fix round) a woven zig-zag border in ochre with the shared graduated tick above it, at the Healer's shawl ends
  { name: 'zigOchreFine', kind: 'zig', hex: '#C49438', P: 26, w: 1.1, z: 6 },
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
/** (fix round) the dust's colour over the atlas's neutral: a pale ash-brown, the island's ground in the sun */
const DUST = hexLin('#B3A68C').map((v) => Math.min(1, v / NEUTRAL).toFixed(4)).join(', ');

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
      case 'slub': m = `npcSlub( npcPx, ${f(p.P)}, ${f(p.w)}, ${f(p.L)} )`; break;
      default: m = '0.0';
    }
    const mean = { pin: 2 * p.w / p.P, tick: 2 * p.w / p.P, band: 2 * p.w / p.P, check: 4 * p.w / p.P, emb: 2.6 * p.w / p.P, zig: 4 * p.w / p.P, slub: 0.35 * 2 * p.w / p.P }[p.kind] ?? 0;
    return `    ${i === 1 ? '' : 'else '}if ( npcId == ${i} ) { npcM = ${m}; npcC = vec3( ${c} ); npcMean = ${Math.min(1, mean).toFixed(4)}; }`;
  }).filter(Boolean).join('\n');
  return `
#if defined( USE_COLOR_ALPHA ) && ! defined( USE_ALPHATEST ) && defined( USE_MAP )
  if ( vColor.a < 0.985 ) {
    float npcA = vColor.a * 32.0 + 0.0005;
    int npcId = int( floor( npcA ) );
    float npcAo = clamp( fract( npcA ), 0.0, 1.0 );
    vec2 npcPx = vMapUv * vec2( textureSize( map, 0 ) ) * ( 1024.0 / float( textureSize( map, 0 ).x ) );
    float npcM = 0.0, npcMean = 0.0; vec3 npcC = vec3( 1.0 );
${cases}
    // (fix round, the blind judge on F21: "no dirt, fray or fold break-up ... looks printed on") the thread is a worn one:
    //   - SLUBS: the thread thickens and thins along its run (a noise stretched along the cloth, about 9 x 14 px), 55-100 %;
    //   - WEAR: broad patches where the dye has washed and rubbed out (about 80 px across), 60-100 %;
    //   - FOLDS: the thread sinks into a fold's shade with the cloth (the piece's own contact shade), down to 55 % in the deepest;
    //   - DISTANCE: a pattern settles to a paler share of its own mean cover from 1.5 to 3 m, so past 2 m a fine pinstripe reads
    //     as the cream it is woven on (a far person is the calling's colour, not a busy texture);
    //   - DUST: the island's pale ash-brown dust over the cloth in soft drifts (4-16 %), heaviest where the wear is.
    float npcSl = 0.55 + 0.45 * npcVN( npcPx * vec2( 0.11, 0.072 ) + 1.7 );
    float npcWr = npcVN( npcPx * 0.0125 + 3.1 );
    float npcFo = mix( 0.55, 1.0, smoothstep( 0.3, 0.85, npcAo ) );
    npcM = clamp( npcM, 0.0, 1.0 ) * npcSl * mix( 0.6, 1.0, npcWr ) * npcFo;
    npcM = mix( npcM, npcMean * 0.6, smoothstep( 1.5, 3.0, length( vViewPosition ) ) );
    vec3 npcTex = diffuseColor.rgb / max( vColor.rgb, vec3( 1e-4 ) );
    vec3 npcOut = mix( diffuseColor.rgb, npcTex * npcC * npcAo, clamp( npcM, 0.0, 1.0 ) );
    float npcDu = 0.04 + 0.12 * smoothstep( 0.45, 0.95, npcVN( npcPx * 0.006 + 7.7 ) ) * ( 1.3 - 0.6 * npcWr );
    npcOut = mix( npcOut, npcTex * vec3( ${DUST} ) * mix( 0.85, 1.0, npcAo ), npcDu );
    npcPat = npcOut / max( diffuseColor.rgb, vec3( 1e-4 ) );
    diffuseColor.rgb = npcOut;
    diffuseColor.a = opacity;
  }
#endif`;
}

/** The helpers the pattern stage calls, ahead of main(). Antialiased by the coordinate's own screen rate, and faded to
 * the pattern's mean cover where a repeat is under about four pixels (no moire on a far person). */
export const CLOTH_PATTERN_HEAD = `
float npcH21( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float npcVN( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( npcH21( i ), npcH21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( npcH21( i + vec2( 0.0, 1.0 ) ), npcH21( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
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
float npcSlub( vec2 p, float P, float w, float L ) {
  float row = floor( p.y / P );
  float n = npcVN( vec2( p.x / L, row * 7.31 ) );
  float run = smoothstep( 0.58, 0.72, n );
  float m = npcStripe( p.y, P, w * ( 0.7 + 0.9 * run ) ) * run;
  float fw = max( fwidth( p.y ), 1e-4 );
  return mix( m, 0.35 * 2.0 * w / P, smoothstep( P * 0.12, P * 0.3, fw ) );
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
