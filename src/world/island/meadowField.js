/**
 * THE MEADOW'S FIELD (M4 build-out 2, the director's row 17: "the golden meadow is an even orange carpet: same height,
 * same value, no clumps or gaps"). One smooth field over the island that the blades (island/meadow.js, in the vertex
 * shader) and the ground under and past them (island/groundShader.js, the golden meadow term) both read, so a clump, a
 * gap, a flower drift and a gust are the same place in the grass and in the ground's tone at 80 m and past it.
 *
 *   x  clump      0 a thin, short, dark gap between the tussocks ... 1 a tall, rich clump. 1.6-10 m features
 *   y  drift      0 no flowers ... 1 the core of a viborina drift. Drifts are 8-12 m across and 25-35 m long, laid down
 *                 the wind (from 045), so the violet comes in long swathes, never as salt and pepper
 *   z  gust       0 ... 1 a gust band: a bowed, broken front every 70 m running down-wind at 4.5 m/s, a sharp leading
 *                 edge and a 18 m tail, under which the grass lies over and shows its pale backs
 *
 * Every term is a read of the ground's periodic noise (terrain.js: tField layer 0, four octaves R 8, G 16, B 32, A 64
 * cells a 128-texel tile), turned and offset so no two reads share a period. Nothing per blade: the field is smooth over
 * a metre and more, so neighbouring blades share their tone and the walk's crawl (a moving edge between blades of
 * different tone) gains nothing from it. The JS mirror (meadowFieldAt) is the CPU stats' read.
 *
 * The wind is the flora's, fixed from 045 (vegetation.js windDir (-0.7071, 0.7071)); the ground, which has no wind
 * uniform, uses that constant.
 */

/** GLSL: needs `tField` (sampler2DArray) declared. Define CAL_MF_TEX(uv) before it to read with mips (fragment). */
export const MEADOW_FIELD_GLSL = /* glsl */ `
#ifndef CAL_MF_TEX
#define CAL_MF_TEX(uv) textureLod(tField, vec3((uv) * 0.25, 0.0), 0.0)
#endif
/* clump, drift (x, y) at a point; see island/meadowField.js */
vec2 calMeadowField(vec2 xz) {
  vec2 r1 = vec2(dot(xz, vec2(0.8, 0.6)), dot(xz, vec2(-0.6, 0.8)));
  vec2 r2 = vec2(dot(xz, vec2(0.276, 0.961)), dot(xz, vec2(-0.961, 0.276)));
  float a = CAL_MF_TEX(r1 * 0.0104 + vec2(0.17, 0.53)).b;     // 3.0 m blots
  float b = CAL_MF_TEX(r2 * 0.0098 + vec2(0.41, 0.07)).a;     // 1.6 m
  float c = CAL_MF_TEX(xz * 0.0061 + vec2(0.73, 0.29)).g;     // 10 m swells
  float clump = clamp((a * 0.5 + b * 0.22 + c * 0.28 - 0.5) * 2.9 + 0.5, 0.0, 1.0);
  // drifts, long down the wind (the wind runs toward (-0.7071, 0.7071): along it, and across it)
  vec2 wv = vec2(dot(xz, vec2(-0.7071, 0.7071)), dot(xz, vec2(0.7071, 0.7071)));
  vec4 d4 = CAL_MF_TEX(vec2(wv.x * 0.0041, wv.y * 0.0118) + vec2(0.61, 0.23));
  float dr = d4.r * 0.72 + d4.b * 0.28;
  float drift = smoothstep(0.6, 0.74, dr);
  return vec2(clump, drift);
}
/* the gust band at a point (0..1): wind a unit vector toward where the wind goes, t seconds, n a 0..1 break-up */
float calMeadowGust(vec2 xz, vec2 wind, float t, float n) {
  float along = dot(xz, wind), across = dot(xz, vec2(-wind.y, wind.x));
  float s = fract((along - t * 4.5 + 7.0 * sin(across * 0.027 + 1.3) + 9.0 * n) / 70.0);
  float band = smoothstep(0.0, 0.26, s) * (1.0 - smoothstep(0.26, 0.34, s));
  return band * (0.4 + 0.6 * smoothstep(0.3, 0.7, n));
}
`;

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * The CPU mirror of calMeadowField (bilinear, repeat, as the GPU reads mip 0): data is the noise's RGBA bytes, N its side.
 * Returns [clump, drift].
 */
export function meadowFieldAt(data, N, x, z) {
  const at = (u, v, c) => {
    const fx = u * 0.25 * 4 * N - 0.5, fy = v * 0.25 * 4 * N - 0.5;   // tField layer 0 is the tile 4 x 4 at uv / 4
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const p = (i, j) => data[((((j % N) + N) % N) * N + (((i % N) + N) % N)) * 4 + c] / 255;
    const a = p(ix, iy) + (p(ix + 1, iy) - p(ix, iy)) * tx, b = p(ix, iy + 1) + (p(ix + 1, iy + 1) - p(ix, iy + 1)) * tx;
    return a + (b - a) * ty;
  };
  const r1x = x * 0.8 + z * 0.6, r1z = -x * 0.6 + z * 0.8;
  const r2x = x * 0.276 + z * 0.961, r2z = -x * 0.961 + z * 0.276;
  const a = at(r1x * 0.0104 + 0.17, r1z * 0.0104 + 0.53, 2);
  const b = at(r2x * 0.0098 + 0.41, r2z * 0.0098 + 0.07, 3);
  const c = at(x * 0.0061 + 0.73, z * 0.0061 + 0.29, 1);
  const clump = Math.min(1, Math.max(0, (a * 0.5 + b * 0.22 + c * 0.28 - 0.5) * 2.9 + 0.5));
  const wx = -x * 0.7071 + z * 0.7071, wz = x * 0.7071 + z * 0.7071;
  const du = wx * 0.0041 + 0.61, dv = wz * 0.0118 + 0.23;
  const drift = ss(0.6, 0.74, at(du, dv, 0) * 0.72 + at(du, dv, 2) * 0.28);
  return [clump, drift];
}

/** How much of the meadow's density a place keeps: the gaps between clumps are thinned (shader: mGapKeep). */
export const gapKeep = (clump) => 0.45 + 0.55 * ss(0.1, 0.4, clump);
