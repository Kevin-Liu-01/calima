/**
 * HEARTHS AT NIGHT (Milestone 4, area H: night; M4-BRIEFS §11 WN6, frame F97 "Mistfold at night: >= 8 lit doors or
 * windows; no sky pixel brighter than the brightest lamp"). Owner: sky-look. A round hut's fire is in its middle, under
 * the smoke hole; at night the light comes out at two places only, so that is all this draws (no new light source in
 * the scene, so no shader of anything else changes):
 *
 *   door    the firelight inside the doorway, seen past the felt curtain (its drawn-back third and its edges): a warm card
 *           just inside the wall's inner face, brightest low (the fire is on the floor), flickering slowly, each hut on
 *           its own phase. The curtain and the jambs in front of it are the hut's own geometry and hide what they hide.
 *   spill   the same light thrown out over the threshold and the ground in front of the door: a soft fan, added over
 *           the ground (it lights only what is there, never the air).
 *   hole    the smoke hole lit from below: a dim glowing ring at the roof's top, and the smoke over it catches it.
 *   glow    (fix round) the doorway seen from FAR off (src/world/settlements/mistfold-look.js FAR_HUT_M, 40 m): the far
 *           hut is a closed wall with a dark doorway card just proud of it, so the door card inside the wall is hidden
 *           past 40 m and a lit town read dark (the judge, FIX LIST 2). An additive card on the doorway's outer face,
 *           the light of the opening (brightest low and on the curtain's drawn-back third, the felt glowing dimly
 *           across the rest), faded in from 34 to 40 m so up close the real opening and its curtain carry it.
 *   halo    (fix round, the judge's FIX LIST 4: lamps with no halo) the firelight caught in the damp air before the
 *           door: a soft round glow facing the lens, 1.4 m across its half-light, 0.9 m out from the doorway and 0.8 m
 *           up, faint (the Cloudline's air is wet; the town sits in the cloud's foot), faded in from 8 to 20 m so it is
 *           a glow round a lit door seen from off, never a blob in her face.
 *
 * Five draws for every hut at once. Each card follows its hut's own frame (place, door's turn, size), read from the
 * records the settlement's builder returns (`{ x, y, z, yaw, s }`, src/world/settlements/mistfold-look.js). Lit from
 * dusk (the sun 7 deg up) to dawn, by the environment's own sun: never by a timer of its own.
 *
 *   const H = buildHearths(ctx, huts, { kit })   H.group into the scene; H.dispose()
 *   hearthK(sunY)                                 0 by day, 1 by night (Node-testable)
 */
import * as THREE from 'three';

/** The hut kit's measures this reads (tools/build/recipes/settlements/mistfold/hut.mjs HUT). */
export const HEARTH_KIT = Object.freeze({ r: 2.6, thick: 0.55, doorHalf: 0.46, doorH: 1.62, top: 4.6, holeR: 0.34 });
/** The far glow's place (m out from the hut's middle: 0.03 proud of the far hut's doorway card at r + 0.005) and its fade. */
export const HEARTH_GLOW = Object.freeze({ out: 2.63, near: 34, far: 40, gain: 3.2, felt: 0.32 });
/** The halo before each door: its middle (m out from the hut's middle, m up), its radius (m), gain and fade (m). */
export const HEARTH_HALO = Object.freeze({ out: 3.5, up: 0.8, r: 2.6, gain: 0.42, near: 8, far: 20 });
/** Bone-gold firelight, a little deeper than the calm lamp (#F2EAD3) so a hearth never reads as an Instrument. */
export const HEARTH = Object.freeze({ color: [1.0, 0.58, 0.26], door: 5.2, spill: 0.55, hole: 1.4, sunOn: 0.12, sunFull: -0.02 });

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How lit the hearths are for a sun this high (its direction's y): 0 by day, 1 from just after sunset. */
export const hearthK = (sunY) => 1 - smooth(HEARTH.sunFull, HEARTH.sunOn, sunY);

const VS = /* glsl */`
  attribute vec3 aLocal;     // x across, y up, (unused) in the card's own frame (metres)
  attribute float aPhase;
  varying vec2 vL;
  varying float vPh;
  varying float vDist;
  void main() {
    vL = aLocal.xy;
    vPh = aPhase;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const FLICK = /* glsl */`
  float flick(float t, float ph) {
    return 0.86 + 0.08 * sin(t * 2.1 + ph * 6.28) + 0.05 * sin(t * 5.3 + ph * 17.0) + 0.03 * sin(t * 11.7 + ph * 3.1);
  }
`;

const DOOR_FS = /* glsl */`
  uniform float uK, uTime, uGain;
  uniform vec3 uCol;
  uniform vec2 uSize;        // half width, height
  varying vec2 vL;
  varying float vPh;
  ${FLICK}
  void main() {
    if (uK <= 0.002) discard;
    // brightest at the floor in the middle (the fire), falling off up and out; the top under the lintel in shadow
    float x = vL.x / uSize.x, y = vL.y / uSize.y;
    float g = exp(-x * x * 1.6) * (1.0 - smoothstep(0.15, 1.0, y) * 0.8);
    vec3 c = uCol * mix(vec3(1.0), vec3(1.0, 0.82, 0.62), y) * g * uGain * flick(uTime, vPh);
    gl_FragColor = vec4(c * uK, 1.0);
  }
`;

const GLOW_VS = /* glsl */`
  attribute vec3 aLocal;
  attribute float aPhase;
  varying vec2 vL;
  varying float vPh;
  varying float vDist;
  void main() {
    vL = aLocal.xy;
    vPh = aPhase;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vDist = distance(w.xyz, cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const GLOW_FS = /* glsl */`
  uniform float uK, uTime, uGain, uFelt, uFogK;
  uniform vec3 uCol;
  uniform vec2 uSize;        // half width, height
  uniform vec2 uFade;        // near, far (m)
  varying vec2 vL;
  varying float vPh;
  varying float vDist;
  ${FLICK}
  void main() {
    float f = smoothstep(uFade.x, uFade.y, vDist);
    if (uK <= 0.002 || f <= 0.002) discard;
    float x = vL.x / uSize.x, y = vL.y / uSize.y;
    // the curtain's drawn-back third (x > 0.24 of the half width, the kit's u > 0.62) lets the fire through; the felt
    // across the rest glows dimly; brightest low (the fire is on the floor), the lintel's shadow at the top
    float gap = smoothstep(0.16, 0.34, x) * (1.0 - smoothstep(0.9, 1.0, x));
    float g = mix(uFelt, 1.0, gap) * (1.0 - smoothstep(0.2, 1.0, y) * 0.75) * (1.0 - smoothstep(0.9, 1.0, abs(x)) * 0.6);
    vec3 c = uCol * mix(vec3(1.0), vec3(1.0, 0.82, 0.62), y) * g * uGain * flick(uTime, vPh);
    gl_FragColor = vec4(c * uK * f * exp(-uFogK * vDist), 1.0);
  }
`;

const HALO_VS = /* glsl */`
  attribute vec3 aLocal;     // the corner (-1..1, -1..1)
  attribute float aPhase;
  uniform float uR;
  varying vec2 vL;
  varying float vPh;
  varying float vDist;
  void main() {
    vL = aLocal.xy;
    vPh = aPhase;
    vec4 c = viewMatrix * modelMatrix * vec4(position, 1.0);
    vDist = length(c.xyz);
    c.xy += aLocal.xy * uR;
    gl_Position = projectionMatrix * c;
  }
`;

const HALO_FS = /* glsl */`
  uniform float uK, uTime, uGain, uFogK;
  uniform vec3 uCol;
  uniform vec2 uFade;
  varying vec2 vL;
  varying float vPh;
  varying float vDist;
  ${FLICK}
  void main() {
    float f = smoothstep(uFade.x, uFade.y, vDist);
    if (uK <= 0.002 || f <= 0.002) discard;
    float r2 = dot(vL, vL);
    float a = exp(-r2 * 4.0) * (1.0 - smoothstep(0.7, 1.0, r2));
    if (a < 0.004) discard;
    gl_FragColor = vec4(uCol * vec3(1.0, 0.9, 0.78) * a * uGain * uK * f * flick(uTime * 0.7, vPh) * exp(-uFogK * vDist), 1.0);
  }
`;

const SPILL_FS = /* glsl */`
  uniform float uK, uTime, uGain, uFogK;
  uniform vec3 uCol;
  varying vec2 vL;           // x across, y out from the door (metres)
  varying float vPh;
  varying float vDist;
  ${FLICK}
  void main() {
    if (uK <= 0.002) discard;
    // a fan out of the door: narrow at the threshold, wider and fainter out to 3.5 m. (fix round: at 49ac689d the fan
    // was still 0.4-0.9 of its middle at the card's sides and far edge, so each spill read as a hard bright trapezoid;
    // now it is gone well inside every edge of its card)
    float out_ = max(vL.y, 0.0);
    float wid = 0.32 + out_ * 0.30;
    float hw = 0.5 + 1.7 * out_ / 3.6;
    float a = exp(-(vL.x * vL.x) / (wid * wid)) * exp(-out_ * 0.9) * smoothstep(-0.1, 0.25, vL.y)
            * (1.0 - smoothstep(0.5, 0.95, abs(vL.x) / hw)) * (1.0 - smoothstep(2.2, 3.4, out_));
    gl_FragColor = vec4(uCol * a * uGain * uK * flick(uTime, vPh) * exp(-uFogK * vDist), 1.0);
  }
`;

const HOLE_FS = /* glsl */`
  uniform float uK, uTime, uGain, uFogK;
  uniform vec3 uCol;
  uniform float uR;
  varying vec2 vL;
  varying float vPh;
  varying float vDist;
  ${FLICK}
  void main() {
    if (uK <= 0.002) discard;
    float r = length(vL) / uR;
    float a = exp(-r * r * 2.2) * (1.0 - smoothstep(0.8, 1.6, r));
    if (a < 0.01) discard;
    gl_FragColor = vec4(uCol * a * uGain * uK * flick(uTime * 0.8, vPh + 0.3) * exp(-uFogK * vDist), 1.0);
  }
`;

/** Hut records -> three cards each, in world space (one geometry per kind of card). */
export function hearthCards(huts, kit = HEARTH_KIT) {
  const door = [], spill = [], hole = [], glow = [], halo = [];
  huts.forEach((h, i) => {
    const s = h.s ?? 1, yaw = h.yaw ?? 0, ph = ((i * 0.618) % 1);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const at = (lx, ly, lz) => [h.x + (rx * lx + fx * lz) * s, h.y + ly * s, h.z + (rz * lx + fz * lz) * s];
    // the door card: across the opening just inside the wall's inner face (behind the felt), facing out
    const zi = kit.r - kit.thick - 0.04, W = kit.doorHalf + 0.06, H = kit.doorH;
    door.push({ ph, q: [[at(-W, 0, zi), [-W, 0]], [at(W, 0, zi), [W, 0]], [at(W, H, zi), [W, H]], [at(-W, H, zi), [-W, H]]] });
    // the far glow: the opening's own width on the doorway's outer face (seen past 40 m, where the far hut stands)
    const zo = HEARTH_GLOW.out, GW = kit.doorHalf;
    glow.push({ ph, q: [[at(-GW, 0.02, zo), [-GW, 0]], [at(GW, 0.02, zo), [GW, 0]], [at(GW, H, zo), [GW, H]], [at(-GW, H, zo), [-GW, H]]] });
    // the halo: four corners at one point (the vertex shader spreads them across the view)
    const hc = at(0, HEARTH_HALO.up, HEARTH_HALO.out);
    halo.push({ ph, q: [[hc, [-1, -1]], [hc, [1, -1]], [hc, [1, 1]], [hc, [-1, 1]]] });
    // the spill: on the ground out from the threshold (3.5 m), tilted to the ground at its far corners by the caller
    const z0 = kit.r - 0.1, L = 3.6, SW = 2.2;
    spill.push({ ph, q: [[at(-0.5, 0.03, z0), [-0.5, 0]], [at(0.5, 0.03, z0), [0.5, 0]], [at(SW, 0.03, z0 + L), [SW, L]], [at(-SW, 0.03, z0 + L), [-SW, L]]] });
    // the hole: a disc over the smoke hole, facing up
    const R = kit.holeR * 1.8;
    hole.push({ ph, q: [[at(-R, kit.top, -R), [-R, -R]], [at(R, kit.top, -R), [R, -R]], [at(R, kit.top, R), [R, R]], [at(-R, kit.top, R), [-R, R]]] });
  });
  return { door, spill, hole, glow, halo };
}

function geoOf(cards, groundAt = null, pad = 0) {
  const pos = [], loc = [], ph = [], idx = [];
  for (const c of cards) {
    const b = pos.length / 3;
    for (const [p, l] of c.q) {
      const y = groundAt ? Math.max(p[1], groundAt(p[0], p[2]) + 0.04) : p[1];
      pos.push(p[0], y, p[2]); loc.push(l[0], l[1], 0); ph.push(c.ph);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLocal', new THREE.Float32BufferAttribute(loc, 3));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  if (pad) g.boundingSphere.radius += pad;   // the halo's corners are spread in the vertex shader
  return g;
}

/**
 * Build the hearths for `huts` ([{ x, y, z, yaw, s }]). `groundAt(x, z)` lifts the spill's far corners onto a rising
 * ground (it never sinks under the ground there).
 */
export function buildHearths(ctx, huts, { groundAt = null, kit = HEARTH_KIT } = {}) {
  const cards = hearthCards(huts, kit);
  const col = new THREE.Color(...HEARTH.color);
  const uK = { value: 0 }, uTime = { value: 0 };
  // (fix round) the additive light is drawn without the scene's fog, so at 49ac689d each spill shone undimmed through the
  // bank; it now fades with distance by the scene fog's density (exp(-density x d), a stand-in for the fog's own depth)
  const uFogK = { value: 0 };
  const mk = (fs, gain, extra, additive, vs = VS) => new THREE.ShaderMaterial({
    name: 'hearth', vertexShader: vs, fragmentShader: fs,
    uniforms: { uK, uTime, uFogK, uGain: { value: gain }, uCol: { value: col }, ...extra },
    transparent: !!additive, depthWrite: !additive, depthTest: true, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    polygonOffset: !!additive, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const group = new THREE.Group();
  group.name = 'hearths';
  const parts = [
    ['hearth-doors', geoOf(cards.door), mk(DOOR_FS, HEARTH.door, { uSize: { value: new THREE.Vector2(kit.doorHalf + 0.06, kit.doorH) } }, false)],
    ['hearth-spill', geoOf(cards.spill, groundAt), mk(SPILL_FS, HEARTH.spill, {}, true)],
    ['hearth-holes', geoOf(cards.hole), mk(HOLE_FS, HEARTH.hole, { uR: { value: kit.holeR * 1.6 } }, true)],
    ['hearth-halo', geoOf(cards.halo, null, HEARTH_HALO.r), mk(HALO_FS, HEARTH_HALO.gain, { uR: { value: HEARTH_HALO.r }, uFade: { value: new THREE.Vector2(HEARTH_HALO.near, HEARTH_HALO.far) } }, true, HALO_VS)],
    ['hearth-glow', geoOf(cards.glow), mk(GLOW_FS, HEARTH_GLOW.gain, { uSize: { value: new THREE.Vector2(kit.doorHalf, kit.doorH) }, uFade: { value: new THREE.Vector2(HEARTH_GLOW.near, HEARTH_GLOW.far) }, uFelt: { value: HEARTH_GLOW.felt } }, true, GLOW_VS)],
  ];
  const env = ctx?.environment;
  for (const [name, g, m] of parts) {
    const mesh = new THREE.Mesh(g, m);
    mesh.name = name;
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.renderOrder = name === 'hearth-doors' ? 0 : 5;
    group.add(mesh);
  }
  // the light follows the sun the environment draws, and the frame's own clock (a frozen frame holds its flicker)
  const tick = () => {
    const k = env?.sunDir ? hearthK(env.sunDir.y) : 1;
    uK.value = k;
    uTime.value = env?._t ?? (performance.now() / 1000);
    uFogK.value = (env?.ctx?.scene ?? ctx?.scene)?.fog?.density ?? 0;
    group.visible = k > 0.002;
  };
  // each frame through the environment's own tick list (a hidden group draws nothing, so it cannot wake itself)
  const untick = env?.addTick ? env.addTick(tick) : null;
  tick();
  return {
    group, cards, stats: { draws: 5, huts: huts.length, triangles: huts.length * 10 },
    /** for a staged frame: set the light now (the onBeforeRender hook does it each frame) */
    update: tick,
    dispose() { untick?.(); for (const m of group.children) { m.geometry.dispose(); m.material.dispose(); } group.removeFromParent(); },
  };
}
