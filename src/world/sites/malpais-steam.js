import * as THREE from 'three';
import { AERIAL_DOME } from '../island/aerial.js';

/**
 * THE MALPAIS' STEAM (Milestone 3, area A; M3 briefs MP4: ">= 3 steam sources in F56 and >= 3 in F58; each is fumarole
 * white, 0 emissive, and costs <= 0.15 ms* GPU in frame"; BIBLE §3.3 "fumarole steam", the hornito field "steaming"). The
 * sources are data (./malpais-layout.js STEAM: the steaming hornitos, the vents in the flow, two of the Yards' stacks).
 *
 * (M3 wave 4) A PLUME IS ONE RIBBON, not a cloud of puffs. Waves 2b-3 drew 16-32 soft puffs a plume in a lit standard
 * material: up to 1.62 ms for one plume (F57's stack-4, 4c14e00) and, over F57's sky, round smudges that read as cloud. Now
 * each plume is one strip that follows its axis (up from the mouth, slowing, then bent over and carried downwind by the
 * wind seam), turned about that axis to face the lens, so every pixel of it is shaded once. Its torn, rolling body is drawn
 * in the fragment from two reads of the sky's own noise (CAL.skyNoise, already on the GPU), carried along the axis with the
 * steam's age. Its light is worked out per vertex from the environment's shared uniforms (the sky's horizon and zenith,
 * the sun's colour and direction, the air between it and the lens) and shaded round the column: a lit flank, a grey heart
 * and underside, a bright thin edge toward the sun. Albedo only: nothing is emissive.
 *
 * One draw a group (the Yards' stacks; the hornito field and the flow's vents), no per-frame upload but three uniforms, no
 * shadow, no depth write. The time is the environment's own clock in seconds, so a frozen clock freezes the steam.
 *
 *   const st = buildSteam(STEAM, ground)   st.group (one mesh a group) · st.materials · st.update(env) · st.dispose()
 *   st.counts                              { sources, draws, triangles }
 *   st.solo(id)                            (MP4's cost per source) that one plume's mesh, hidden until asked
 */
export const STEAM_LOOK = Object.freeze({
  /** fumarole white (sRGB) */
  color: 0xe4e8e8,
  /**
   * by kind: opacity the most it covers; solid 0 (a breath, torn to wisps) to 1 (a dense column); shade how grey its own
   * heart is; life (s) from the mouth to the end; grow how many times its first half-width it swells to; the reach (m) the
   * wind carries its end: base + per m/s of wind, at most max
   */
  hornito: Object.freeze({ opacity: 0.62, solid: 0.35, shade: 0.4, life: 9, grow: 2.6, reach: Object.freeze([0.8, 1.1, 6]) }),
  vent: Object.freeze({ opacity: 0.5, solid: 0.15, shade: 0.25, life: 7, grow: 2.0, reach: Object.freeze([0.5, 1.2, 7]) }),
  stack: Object.freeze({ opacity: 0.95, solid: 1, shade: 0.28, life: 11, grow: 2.2, reach: Object.freeze([9, 4.5, 30]) }),
  /** strip segments along a plume */
  segs: 18,
});

const VERT = /* glsl */ `
attribute vec2 aStrip;     // t 0 (the mouth) to 1 (the end), side -1 or 1
attribute vec4 iSrc;       // the mouth (engine x, y, z), a seed 0..1
attribute vec4 iPar;       // the rise (m), the half-width at the mouth (m), the life (s), the swell
attribute vec3 iReach;     // how far the wind carries the end (m): base, per m/s, most
attribute vec3 iLook;      // opacity, solid, shade
uniform float uSteamT;
uniform vec2 uSteamWind;   // the wind at the plumes, m/s (x, z)
uniform float uSteamEnv;   // the scene's environment intensity
// the environment's shared air and light (bound by registerMaterial)
uniform vec4 calFogA, calFogB, calFogC, calFogG;
uniform vec3 calFogExt, calFogHorizon, calFogZenith, calFogSun, calSunDir, calSunCol, calCamPos;
varying vec4 vS;   // side, t, the steam's age coordinate, seed
varying vec4 vL;   // the axis frame against the sun: side, to the lens, forward glow; how side-on the strip is seen
varying vec2 vUp;  // the frame's up: side, to the lens
varying vec3 vLook;
varying vec3 vAmb, vSun, vAir;
varying float vTr;
float stAvg(float k, float ref, float dy) { float b = exp(-(calCamPos.y - ref) * k), e = dy * k; return abs(e) < 0.002 ? b : b * (1.0 - exp(-e)) / e; }
float stHG(float g, float c) { return (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5); }
void main() {
  float t = aStrip.x, sd = iSrc.w;
  float spd = length(uSteamWind);
  vec2 wd = spd > 1e-3 ? uSteamWind / spd : vec2(0.0);
  float reach = min(iReach.x + iReach.y * spd, iReach.z) * smoothstep(0.0, 0.5, spd);
  // up fast from the mouth and slowing; downwind slowly, then at the wind's pace
  float rise = iPar.x * (1.0 - pow(1.0 - t, 2.4));
  float carry = reach * t * t * (1.6 - 0.6 * t);
  float ph = sd * 6.2832;
  float wob = t * (0.25 + 0.5 * iPar.y);
  vec2 sway = vec2(sin(t * 7.0 + ph - uSteamT * 0.55), cos(t * 6.0 + ph * 1.7 - uSteamT * 0.43)) * wob;
  vec3 P = iSrc.xyz + vec3(wd.x * carry + sway.x, rise + 0.35 * wob * sin(t * 9.0 + ph - uSteamT * 0.6), wd.y * carry + sway.y);
  vec3 T = normalize(vec3(wd.x * reach * t * (3.2 - 1.8 * t), iPar.x * 2.4 * pow(1.0 - t, 1.4) + 0.05 * iPar.x, wd.y * reach * t * (3.2 - 1.8 * t)));
  vec3 toCam = normalize(cameraPosition - P);
  vec3 c = cross(T, toCam);
  float cl = length(c);
  vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 R = normalize(mix(camR, c / max(cl, 1e-3), smoothstep(0.05, 0.25, cl)));
  vec3 N = normalize(cross(R, T)); if (dot(N, toCam) < 0.0) N = -N;
  float w = iPar.y * (1.0 + iPar.w * pow(t, 0.75));
  // the strip is drawn wider than the column: its torn edge stands out past it
  vec3 W = P + R * aStrip.y * w * 1.25;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
  vS = vec4(aStrip.y * 1.25, t, t - fract(uSteamT / (iPar.z * 64.0)) * 64.0, sd);
  vec3 S = calSunDir;
  float fwd = max(dot(-toCam, S), 0.0);
  vL = vec4(dot(R, S), dot(N, S), fwd * fwd * fwd, smoothstep(0.04, 0.2, cl));
  vUp = vec2(R.y, N.y);
  vLook = iLook;
  // the sky's light on white steam (the mean of its horizon and zenith, as the sky IBL lights the rock), and the sun's
  vAmb = mix(calFogHorizon, calFogZenith, 0.4) * max(uSteamEnv, 0.0);
  vSun = calSunCol * 0.31831 * smoothstep(-0.06, 0.04, S.y);
  // the air between it and the lens (the environment's main and mist layers, at the vertex)
  vec3 D = W - calCamPos; float dist = length(D); vec3 V = D / max(dist, 1e-3);
  float tau = (calFogA.x * clamp(stAvg(calFogA.y, calFogA.z, D.y), 0.0, 12.0) + calFogC.x * clamp(stAvg(calFogC.y, calFogC.z, D.y), 0.0, 40.0)) * dist * calFogExt.y;
  vTr = max(exp(-tau), 1.0 - calFogB.z);
  float up = clamp(V.y * 1.55 + 0.10, 0.0, 1.0), cs = dot(V, S);
  vAir = mix(calFogHorizon, calFogZenith, up * up) + calFogSun * (stHG(calFogG.x, cs) * calFogG.y + stHG(calFogG.z, cs) * calFogG.w) * calFogB.x;
}
`;
const FRAG = /* glsl */ `
uniform sampler2D calCloudTex;   // CAL.skyNoise: four tiling fbm fields
uniform vec3 uSteamCol;
uniform vec3 uAerialDome;        // the sky's live horizon key (island/aerial.js AERIAL_DOME)
varying vec4 vS;
varying vec4 vL;
varying vec2 vUp;
varying vec3 vLook;
varying vec3 vAmb, vSun, vAir;
varying float vTr;
void main() {
  float t = vS.y, solid = vLook.y;
  // the body: one read rolls the column's edge, the second (through the first) tears it
  vec4 a = texture2D(calCloudTex, vec2(vS.x * 0.13 + vS.w, vS.z * 1.5 + vS.w * 3.1));
  float u = vS.x + (a.r - 0.5) * 1.5 * smoothstep(0.02, 0.35, t);
  vec4 b = texture2D(calCloudTex, vec2(u * 0.22 + vS.w * 2.3, vS.z * 2.5 + a.g * 0.12));
  float n = clamp((0.6 * a.g + 0.4 * b.b - 0.28) * 2.3, 0.0, 1.0);
  float edge = 1.0 - u * u;
  float d = edge + (n - 0.5) * mix(1.9, 1.25, solid) * (0.35 + 0.65 * smoothstep(0.0, 0.3, t)) - t * mix(0.75, 0.45, solid) - 0.2 * (1.0 - solid);
  float dens = smoothstep(0.0, mix(1.0, 0.55, solid), d) * smoothstep(1.25, 1.0, abs(vS.x));
  float al = dens * vLook.x * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.55, t) * vL.w;
  if (al < 0.004) discard;
  // the light round the column: the sun on its flank (wrapped), the sky from above, its own grey heart and hollows
  float z = sqrt(max(0.0, 1.0 - min(u * u, 1.0)));
  float l = u * vL.x + z * vL.y + (n - 0.5) * 1.1;
  float sunK = smoothstep(-0.9, 1.1, l) * (1.0 - 0.45 * vLook.z * dens) + (1.0 - dens) * vL.z * 1.6;
  float skyK = 0.84 + 0.18 * clamp(u * vUp.x + z * vUp.y + (n - 0.5), -1.0, 1.0);
  float own = 1.0 - vLook.z * dens * (0.35 + 0.5 * (1.0 - n));
  vec3 c = uSteamCol * (vAmb * skyK * own + vSun * sunK);
  // (M3 wave 5, the review at 23f4dba: F57's stack plumes read dusky pink-brown against the dusk sky while F58's read
  // white) thick steam scatters light many times, so it takes the sky's brightness but little of its hue: half the
  // light's chroma goes, and the column is never darker than the air on its own ray allows (below), so against a dusk
  // sky it reads as pale grey-white, not as a dark smudge. Albedo still: nothing here adds light
  // (after the film at b962bcd: at 0.8 of the air the plumes still read 0.6-0.75 of the dusk sky behind them, the air's
  // in-scatter being darker than the dome's golden-hour sky: the floor is 1.5 of the air, 1.05 in the shaded heart, and a
  // third of the hue is kept)
  float lc = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // (M3 wave 7, the check at a1645fc: "against the peach dusk clouds it is lost") a dense column (the Yards' stacks,
  // solid 1; the hornitos and vents are untouched) keeps almost none of the light's hue, so it is white beside a peach
  // cloud, and it is lifted past the lit clouds (at a1645fc the plume and the cloud behind it were 191 and 190 luma):
  // 2.1 of the reference on its sunward flank, 1.45 in its shaded heart, so the column has a lit side and a grey side
  // and stands apart from the flat cloud behind it
  float stackK = smoothstep(0.6, 1.0, solid);
  c = mix(vec3(lc), c, mix(0.35, 0.08, stackK));
  // (after the film at f81809c: still grey smoke against F57's bright peach sky; the air on the ray is far darker than
  // the dome at dusk) the reference is the brighter of the air on its ray and the sky's own horizon key
  float refL = max(dot(vAir, vec3(0.2126, 0.7152, 0.0722)), dot(uAerialDome, vec3(0.2126, 0.7152, 0.0722)));
  float floorL = refL * mix(mix(1.25, 0.9, vLook.z * dens * (1.0 - n)), mix(1.45, 2.1, smoothstep(0.15, 0.85, sunK)), stackK);
  c *= max(1.0, floorL / max(lc, 1e-4));
  gl_FragColor = vec4(mix(vAir, c, vTr), al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function strip(segs) {
  const g = new THREE.InstancedBufferGeometry(), p = [], s = [], idx = [];
  for (let i = 0; i <= segs; i++) for (const sd of [-1, 1]) { p.push(0, 0, 0); s.push(i / segs, sd); }
  for (let i = 0; i < segs; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aStrip', new THREE.Float32BufferAttribute(s, 2));
  g.setIndex(idx);
  return g;
}

/**
 * @param {ReadonlyArray<{id, kind, x, z, base, h, r}>} sources   engine frame (./malpais-layout.js STEAM)
 * @param {(x: number, z: number) => number} ground               the drawn terrain
 */
export function buildSteam(sources, ground) {
  const U = { uSteamT: { value: 0 }, uSteamWind: { value: new THREE.Vector2(0, 0) }, uSteamEnv: { value: 1 }, uSteamCol: { value: new THREE.Color(STEAM_LOOK.color) }, uAerialDome: AERIAL_DOME };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  mat.forceSinglePass = true;
  mat.name = 'malpais-steam';
  mat.customProgramCacheKey = () => 'cal-malpais-steam-ribbon';
  // registerMaterial binds the environment's uniform objects by name (calFogA, calSunCol, calCloudTex, ...)
  const groupOf = (s) => (s.kind === 'stack' ? 'yards' : 'flow');

  /** one instanced mesh of a list of plumes */
  const meshOf = (list, name) => {
    const n = list.length;
    const src = new Float32Array(n * 4), par = new Float32Array(n * 4), rch = new Float32Array(n * 3), look = new Float32Array(n * 3);
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    list.forEach((s, i) => {
      const K = STEAM_LOOK[s.kind] || STEAM_LOOK.vent;
      const y0 = ground(s.x, s.z) + s.base, sd = Math.abs(Math.sin(s.x * 12.9898 + s.z * 78.233) * 43758.5453) % 1;
      src.set([s.x, y0, s.z, sd], i * 4);
      par.set([s.h, s.r, K.life, K.grow], i * 4);
      rch.set(K.reach, i * 3);
      look.set([K.opacity, K.solid, K.shade], i * 3);
      const pad = K.reach[2] + s.r * (1 + K.grow) * 1.25 + 2;
      lo.min(new THREE.Vector3(s.x - pad, y0 - 3, s.z - pad)); hi.max(new THREE.Vector3(s.x + pad, y0 + s.h + 6, s.z + pad));
    });
    const g = strip(STEAM_LOOK.segs);
    g.setAttribute('iSrc', new THREE.InstancedBufferAttribute(src, 4));
    g.setAttribute('iPar', new THREE.InstancedBufferAttribute(par, 4));
    g.setAttribute('iReach', new THREE.InstancedBufferAttribute(rch, 3));
    g.setAttribute('iLook', new THREE.InstancedBufferAttribute(look, 3));
    g.instanceCount = n;
    // the strip is placed in the shader: the bounds are the plumes' reach
    g.boundingBox = new THREE.Box3(lo, hi);
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.castShadow = false; m.receiveShadow = false;
    // its origin is not where it stands: the engine's small-mesh cull reads the origin
    m.userData.noSizeCull = true;
    // after the sky dome (environment.js draws it last of the opaque, renderOrder 1000), as every transparent is
    m.renderOrder = 1001;
    return { mesh: m, geo: g };
  };

  // one draw a group: the Yards' stacks, and everything else (the hornito field and the vents in the flow)
  const groups = new Map();
  for (const s of sources) { const k = groupOf(s); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); }
  const group = new THREE.Group();
  group.name = 'malpais-steam';
  const geos = [];
  for (const [k, list] of groups) {
    const { mesh, geo } = meshOf(list, `malpais-steam-${k}`);
    group.add(mesh);
    geos.push(geo);
  }
  const cx = sources.reduce((a, s) => a + s.x, 0) / Math.max(1, sources.length), cz = sources.reduce((a, s) => a + s.z, 0) / Math.max(1, sources.length);
  const w = { x: 0, z: 0 };
  let primed = false;
  const solos = new Map();
  return {
    group,
    materials: [mat],
    uniforms: U,
    counts: { sources: sources.length, draws: geos.length, triangles: sources.length * STEAM_LOOK.segs * 2 },
    /**
     * (MP4) one source's plume alone, built on first ask and kept; a child of the steam's group, hidden until asked.
     * `copies`: the same plume that many times in the one draw, each blended over the last (the cost probe reads it as a
     * multiple: one plume is under the GPU timer's own noise)
     */
    solo(id, copies = 1) {
      const key = `${id}x${copies}`;
      if (solos.has(key)) return solos.get(key);
      const s = sources.find((q) => q.id === id);
      if (!s) return null;
      const { mesh, geo } = meshOf(Array.from({ length: copies }, () => s), `malpais-steam-solo-${key}`);
      mesh.visible = false;
      group.add(mesh);
      geos.push(geo);
      solos.set(key, mesh);
      return mesh;
    },
    /** Each frame: the clock, the sky's light and the wind (eased over about a second of frames). */
    update(env) {
      if (!env) return;
      const day = env.dayLengthSeconds || 1800, t = (Number(env.time) || 0) * (day / 24);
      U.uSteamT.value = t;
      U.uSteamEnv.value = env.ctx?.scene?.environmentIntensity ?? 1;
      if (typeof env.windAt === 'function') {
        env.windAt(cx, cz, w);
        const k = primed ? 0.04 : 1;
        U.uSteamWind.value.x += ((w.x || 0) - U.uSteamWind.value.x) * k;
        U.uSteamWind.value.y += ((w.z || 0) - U.uSteamWind.value.y) * k;
        primed = true;
      }
    },
    dispose() { for (const g of geos) g.dispose(); mat.dispose(); group.parent?.remove(group); },
  };
}
