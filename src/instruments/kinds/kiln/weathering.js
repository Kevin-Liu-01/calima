import * as THREE from 'three';

/**
 * WEATHERED SURFACES (Milestone 3 wave 4, area C). The wave-3 review: the new kinds "read clean and chunky, not
 * weathered". Their hulls are large plates with a vertex only at each corner, so baked vertex colour cannot carry a chip
 * or a run of rust. This adds the wear in the hull's shader, from ONE small tiling texture made in code (256 x 256 RGBA,
 * 0 bytes shipped, 0.35 MB resident, shared by every kind and machine) laid on in the hull's own body frame (triplanar),
 * so it stays on the plate as the machine walks and on the Kiln's door as it swings.
 *
 *   enamel    faded in patches and yellowed; rust-brown run-off down the upright faces; chipped to the dark iron at the
 *             plates' edges (the generator writes how near an edge each vertex is) with a rust rim; scratched
 *   brass     tarnished dark in patches, verdigris in specks
 *   gunmetal  rust bloom and ash
 *   all       the place's dust on what faces up, grime up from the feet
 *
 * THE TWO THINGS THE GLB CARRIES. The palette slot is in uv0.x (slot = floor(u * 8): kit.mjs), sampled NEAREST; WHERE in
 * its slot the u lies is free, so the generator puts the edge field there (0.5 of the slot: no edge, 0.9: on the edge).
 * Nothing else changes: the GLB's materials, textures and vertex attributes are the kit's.
 *
 * COST. Six fetches of one texture on the kinds' own pixels, one program for all four kinds (`customProgramCacheKey`).
 * The texture is made in slices off the frame the kind is asked for (`weatherTexture`), never in one frame.
 *
 *   await weatherTexture()                          the shared texture (made once)
 *   weatherHull(mesh, bodyRoot, { dust })           the mesh gets its own clone of its hull material, patched; the
 *                                                   matrix from the mesh to the body frame is read now (rest pose)
 */
const N = 256;
/** Tiles a metre, near and far. */
export const WEATHER = Object.freeze({ near: 0.86, far: 0.19, size: N });
/** Dust by place (linear): the Malpais' ash, the Pans' salt sand. */
export const DUST = Object.freeze({ ash: Object.freeze([0.085, 0.072, 0.062]), sand: Object.freeze([0.36, 0.27, 0.17]) });

const KEY = 'cal-m3-weather-v1';

function lcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** A periodic value-noise lattice of fx x fy cells over the tile: f(u, v) in 0..1, u and v in 0..1. */
function lattice(fx, fy, rnd) {
  const g = new Float32Array(fx * fy);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (u, v) => {
    const x = u * fx, y = v * fy, ix = Math.floor(x), iy = Math.floor(y);
    let tx = x - ix, ty = y - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const x0 = ix % fx, x1 = (ix + 1) % fx, y0 = iy % fy, y1 = (iy + 1) % fy;
    const a = g[y0 * fx + x0], b = g[y0 * fx + x1], c = g[y1 * fx + x0], d = g[y1 * fx + x1];
    return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
  };
}

/**
 * The tile's pixels, a generator: it yields every 8 rows so a caller can spread it over frames. Every channel is
 * equalised (its values are spread evenly over 0..255), so a threshold t in the shader covers 1 - t of the surface.
 *   R chips    G run-off (stretched down v)    B patches    A specks and scratches
 */
export function* weatherPixels() {
  const rnd = lcg(0x4c1a);
  const mk = (l) => l.map(([fx, fy, w]) => ({ f: lattice(fx, fy, rnd), w }));
  const oct = [
    mk([[9, 9, 0.5], [19, 19, 0.75], [37, 37, 0.6], [71, 71, 0.3]]),
    mk([[46, 3, 0.8], [83, 5, 0.5], [17, 2, 0.6], [119, 11, 0.16]]),
    mk([[3, 3, 1], [7, 7, 0.6], [15, 15, 0.35], [43, 43, 0.14]]),
    mk([[97, 97, 0.7], [128, 128, 0.5], [29, 29, 0.3]]),
  ];
  const ch = oct.map(() => new Float32Array(N * N));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x;
      for (let c = 0; c < 4; c++) { let s = 0; for (const o of oct[c]) s += o.f(u, v) * o.w; ch[c][i] = s; }
    }
    if (y % 8 === 7) yield null;
  }
  // scratches: 40 thin strokes on the specks channel
  for (let k = 0; k < 40; k++) {
    let x = rnd() * N, y = rnd() * N;
    const a = rnd() * Math.PI, n = 14 + rnd() * 46, dx = Math.cos(a), dy = Math.sin(a), w = 0.6 + rnd() * 0.9;
    for (let s = 0; s < n; s++) { const i = (((Math.round(y) % N) + N) % N) * N + (((Math.round(x) % N) + N) % N); ch[3][i] += w * (1 - Math.abs(s / n * 2 - 1)); x += dx; y += dy; }
  }
  yield null;
  const out = new Uint8Array(N * N * 4), BINS = 2048, n = N * N;
  for (let c = 0; c < 4; c++) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { const s = ch[c][i]; if (s < lo) lo = s; if (s > hi) hi = s; }
    const h = new Uint32Array(BINS + 1), k = (BINS - 1) / Math.max(1e-9, hi - lo);
    for (let i = 0; i < n; i++) h[Math.floor((ch[c][i] - lo) * k) + 1]++;
    for (let i = 1; i <= BINS; i++) h[i] += h[i - 1];
    for (let i = 0; i < n; i++) out[i * 4 + c] = Math.round((h[Math.floor((ch[c][i] - lo) * k)] / n) * 255);
    yield null;
  }
  return out;
}

function textureOf(px) {
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.name = 'm3-weather';
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

let pending = null, made = null;
/** The shared texture, made once, a slice (about 1 ms) a turn of the event loop. */
export function weatherTexture() {
  if (pending) return pending;
  pending = new Promise((done) => {
    const it = weatherPixels();
    const step = () => { const r = it.next(); if (r.done) { made = textureOf(r.value); done(made); } else setTimeout(step, 0); };
    step();
  });
  return pending;
}

const GLSL_PARS = `
uniform sampler2D uWeather;
uniform vec3 uDust;
varying vec3 vWxP;
varying vec3 vWxN;
// each side of the body takes its own part of the tile, so left and right (front and back) never wear alike
vec4 wxTri(vec3 p, vec3 w, vec3 n, float s, vec2 o) {
  vec3 k = step(0.0, n);
  return texture2D(uWeather, p.zy * s + o + k.x * vec2(0.43, 0.17)) * w.x + texture2D(uWeather, p.xz * s + o + k.y * vec2(0.29, 0.61)) * w.y + texture2D(uWeather, p.xy * s + o + k.z * vec2(0.71, 0.53)) * w.z;
}`;

const GLSL_WEAR = `
{
  float wxU = vMetalnessMapUv.x * 8.0;
  int wxSlot = int(floor(wxU));
  float wxE = clamp((fract(wxU) - 0.5) / 0.4, 0.0, 1.0);          // how near a plate's edge (the generator's)
  vec3 wxN = normalize(vWxN);
  vec3 wxW = wxN * wxN; wxW *= wxW; wxW /= (wxW.x + wxW.y + wxW.z);
  vec4 wa = wxTri(vWxP, wxW, wxN, ${WEATHER.near.toFixed(3)}, vec2(0.0));
  vec4 wb = wxTri(vWxP, wxW, wxN, ${WEATHER.far.toFixed(3)}, vec2(0.37, 0.11));
  vec3 wc = diffuseColor.rgb;
  float wxUp = smoothstep(0.35, 0.95, wxN.y);
  float wxFoot = 1.0 - smoothstep(0.0, 1.25, vWxP.y);
  if (wxSlot == 0) {
    // enamel: faded in patches, yellowed, run-off down the upright faces, scratched, chipped to the iron at the edges
    float wxPale = step(0.22, dot(wc, vec3(0.333)));              // ink and oxblood keep their own colour
    wc *= mix(0.60, 0.97, wb.b);
    wc = mix(wc, wc * vec3(0.95, 0.83, 0.62), 0.75 * smoothstep(0.35, 0.95, wa.b) * wxPale);
    float wxRun = smoothstep(0.50, 0.97, wa.g) * smoothstep(0.22, 0.70, wb.b * 0.5 + wb.r * 0.5) * (1.0 - abs(wxN.y));
    wc = mix(wc, wc * vec3(0.40, 0.27, 0.17), 0.85 * wxRun);
    wc = mix(wc, wc * 0.55, 0.5 * smoothstep(0.90, 1.0, wa.a));
    wc = mix(wc, uDust * 1.6, 0.55 * wxUp * smoothstep(0.1, 0.8, wa.b));
    wc = mix(wc, uDust, wxFoot * (0.25 + 0.5 * wa.b));
    float wxCov = 0.004 + 0.03 * smoothstep(0.78, 1.0, wb.b) + 0.40 * wxE * wxE;
    float wxF = wa.r * 0.84 + wa.a * 0.16;                        // the flake's outline is broken by the specks
    float wxT = 1.0 - wxCov;
    float wxChip = smoothstep(wxT, wxT + 0.03, wxF);
    float wxRim = smoothstep(wxT - 0.13, wxT, wxF) * (1.0 - wxChip);
    wc = mix(wc, vec3(0.155, 0.066, 0.026), 0.62 * wxRim * smoothstep(0.0, 0.05, wxCov));
    wc = mix(wc, mix(vec3(0.030, 0.028, 0.028), vec3(0.100, 0.044, 0.020), smoothstep(0.45, 0.8, wa.b)), wxChip);
    roughnessFactor = mix(roughnessFactor + 0.16 + 0.24 * wa.b, 0.82, max(wxChip, max(wxRun * 0.7, wxUp * 0.6)));
    metalnessFactor = mix(metalnessFactor, 0.35, wxChip);
  } else if (wxSlot == 3 || wxSlot == 2) {
    // brass: tarnished in patches, verdigris specks
    float wxTar = smoothstep(0.30, 0.85, wb.b * 0.45 + wa.b * 0.55);
    wc = mix(wc, wc * vec3(0.30, 0.25, 0.20), 0.86 * wxTar);
    float wxVer = smoothstep(0.86, 0.96, wa.r * 0.7 + wb.r * 0.3);
    wc = mix(wc, vec3(0.085, 0.165, 0.135), 0.55 * wxVer);
    wc = mix(wc, uDust, 0.45 * wxUp * wa.b + 0.5 * wxFoot * wa.b);
    roughnessFactor = mix(roughnessFactor, 0.74, max(wxTar * 0.75, wxVer));
    metalnessFactor = mix(metalnessFactor, 0.25, wxVer);
  } else if (wxSlot == 4 || wxSlot == 5) {
    // gunmetal and rubber: rust bloom, ash, bare bright scratches on the metal
    float wxRust = smoothstep(0.70, 0.97, wa.b * 0.5 + wa.r * 0.5) * (wxSlot == 4 ? 1.0 : 0.25);
    wc = mix(wc, vec3(0.105, 0.046, 0.021), 0.60 * wxRust);
    wc = mix(wc, vec3(0.20, 0.19, 0.175), 0.35 * smoothstep(0.93, 1.0, wa.a) * (wxSlot == 4 ? 1.0 : 0.0));
    wc = mix(wc, uDust, 0.5 * wxUp * wa.b + 0.6 * wxFoot * (0.3 + 0.7 * wa.b));
    roughnessFactor = mix(roughnessFactor, 0.85, max(wxRust, 0.5 * wxUp));
    metalnessFactor *= 1.0 - 0.7 * wxRust;
  } else {
    wc = mix(wc, uDust, 0.35 * wxUp * wa.b);
    wc *= mix(0.75, 1.0, wb.b);
  }
  diffuseColor.rgb = wc;
}`;

/** The shader patch on its own (a probe or a test compiles it without a machine). */
export function patchWeather(shader, u) {
  shader.uniforms.uWeather = u.uWeather;
  shader.uniforms.uDust = u.uDust;
  shader.uniforms.uWxBody = u.uWxBody;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform mat4 uWxBody;\nvarying vec3 vWxP;\nvarying vec3 vWxN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWxP = (uWxBody * vec4(position, 1.0)).xyz;\nvWxN = mat3(uWxBody) * normal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${GLSL_PARS}`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${GLSL_WEAR}`);
}

const _m = new THREE.Matrix4();
/**
 * Wear one hull mesh. Its material becomes its own clone (a tool node's matrix to the body frame is not the hull's); the
 * hull's own patch (lib/hull.js: the rim, the flash), if it has one, runs first. Returns the material.
 */
export function weatherHull(mesh, bodyRoot, { dust = DUST.ash, tex = made, clean = 0, lift = 0, chip = 0 } = {}) {
  if (!mesh?.isMesh || !mesh.material || Array.isArray(mesh.material) || !tex) return null;
  bodyRoot.updateWorldMatrix(true, false); mesh.updateWorldMatrix(true, false);
  const src = mesh.material, prev = Object.prototype.hasOwnProperty.call(src, 'onBeforeCompile') ? src.onBeforeCompile : null;
  const prevKey = Object.prototype.hasOwnProperty.call(src, 'customProgramCacheKey') ? src.customProgramCacheKey.call(src) : '';
  const keep = src.userData;
  src.userData = {};                                    // Material.copy copies userData through JSON: not the uniforms
  const mat = src.clone();
  src.userData = keep;
  mat.userData = { ...keep };                           // the hull look's uniforms stay shared, never copied
  const u = { uWeather: { value: tex }, uDust: { value: new THREE.Vector3(...dust) }, uWxBody: { value: new THREE.Matrix4().copy(_m.copy(bodyRoot.matrixWorld).invert()).multiply(mesh.matrixWorld) } };
  if (lift) u.uWxBody.value.premultiply(_m.makeTranslation(0, lift, 0));
  mat.userData.weatherU = u;
  // (M4 build-out 2) `clean`: the share of the enamel's wear taken back off between the chips (the Dredge's own patch,
  // dredge/art.js, as an option): the M3 wear is tuned for the Malpais' 3 m kinds and yellows a white hull to salmon
  // under the golden grade; the chips at the seams stay. `lift` (m) raises the wear's body frame (its foot grime)
  const uClean = clean > 0 ? { value: clean } : null;
  if (uClean) u.uWxClean = uClean;
  // (M4 build-out 2 fix round) `chip` (0..1): precision survey enamel, not an old boiler (the blind judge on F38: "rust-
  // brown blobs strung along every seam"): the chips' cover that share of the M3 wear's and held to the plates' very
  // edges and corners (the edge field cubed, not squared), their rim a dark gunmetal edge (no rust rim), the bare
  // metal dark iron (no rust), the rust run-off down the uprights a faint grey streak
  const uChip = chip > 0 ? { value: chip } : null;
  if (uChip) u.uWxChip = uChip;
  mat.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(mat, shader, renderer);
    patchWeather(shader, u);
    if (uChip) {
      shader.uniforms.uWxChip = uChip;
      const fs0 = shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWxChip;')
        .replace('wc = mix(wc, wc * vec3(0.40, 0.27, 0.17), 0.85 * wxRun);', 'wc = mix(wc, wc * vec3(0.62, 0.60, 0.57), 0.5 * wxRun);')
        .replace('float wxCov = 0.004 + 0.03 * smoothstep(0.78, 1.0, wb.b) + 0.40 * wxE * wxE;', 'float wxCov = uWxChip * (0.002 + 0.012 * smoothstep(0.84, 1.0, wb.b) + 0.40 * wxE * wxE * wxE);')
        .replace('wc = mix(wc, vec3(0.155, 0.066, 0.026), 0.62 * wxRim', 'wc = mix(wc, vec3(0.075, 0.074, 0.078), 0.5 * wxRim')
        .replace('mix(vec3(0.030, 0.028, 0.028), vec3(0.100, 0.044, 0.020), smoothstep(0.45, 0.8, wa.b))', 'vec3(0.040, 0.041, 0.045)');
      if (shader.fragmentShader.split('uWxChip').length < 3 || fs0 === shader.fragmentShader) console.warn('weatherHull: chip patch did not apply');
    }
    if (uClean) {
      shader.uniforms.uWxClean = uClean;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWxClean;')
        .replace('vec3 wc = diffuseColor.rgb;', 'vec3 wc = diffuseColor.rgb;\n  vec3 wxBase = wc;')
        .replace('metalnessFactor = mix(metalnessFactor, 0.35, wxChip);', 'metalnessFactor = mix(metalnessFactor, 0.35, wxChip);\n    wc = mix(wc, wxBase, uWxClean * (1.0 - wxChip));\n    roughnessFactor = mix(roughnessFactor, 0.34, uWxClean * (1.0 - wxChip));');
    }
  };
  mat.customProgramCacheKey = () => `${KEY}|${prevKey}${uClean ? '|clean' : ''}${uChip ? '|chip' : ''}`;
  mat.needsUpdate = true;
  mesh.material = mat;
  return mat;
}
