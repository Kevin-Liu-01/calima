/**
 * THE SQUALL'S RAIN (Milestone 4, area H; M4-BRIEFS §11 WN5, WN7; frame F95). Owner: sky-look. The environment builds
 * one `SquallRain` and drives it each frame (src/world/environment.js `_updateRain`). Three layers, three draws:
 *
 *   streaks   the drops round the lens (28 m box), world-anchored so walking moves through the rain, not with it. Each
 *             drop falls along the wind (the trade from 045: every streak leans SW, its foot downwind of its head) at
 *             8-11 m/s, drawn as a thin motion-blurred streak 0.7-1.3 m long (fix round; was 0.5-0.95), never thinner than about 0.7 px. Lit by the
 *             air round it (the fog's horizon and zenith colours) and brighter toward the sun's side (rain is seen by
 *             the light it scatters forward), so it reads pale against dark rock and dark against a bright gap.
 *   splashes  the drops landing within 13 m: a small crown on the ground for 0.1 s, on a world grid of 0.65 m cells,
 *             each cell's ground height read from the terrain when the lens moves a cell (no per-frame terrain reads).
 *   curtains  the rain seen far off (60-480 m): nine tall veils hung from the cloud base, each turned to the lens about
 *             its own vertical axis, leaning SW with the wind (the top upwind of the foot), streaked, patchy and moving.
 *             Only on the windward side (the bible: a squall rains there only). They are the rain's depth: without them
 *             the streaks end in a 24 m bubble. No radial shafts: they are columns of falling water, not light.
 *
 * Every layer is a ShaderMaterial with depthWrite off, drawn after the opaque world; nothing casts or takes shadow, and
 * there is no new texture or file. The clock is the environment's own (`t`, simulation time in frames), so a frozen
 * frame holds its rain still.
 *
 *   const R = new SquallRain()           R.group into the scene
 *   R.update({ t, amount, cam, wind, windMS, air, zen, sun, sunDir, heightAt, windward })   per frame
 *   R.dispose()
 */
import * as THREE from 'three';

/** The numbers, for the rows and the frames. */
export const RAIN = Object.freeze({
  drops: 14000, box: 28, boxH: 22, fall: [8.5, 11.5], streak: [0.7, 1.3], nearFade: [0.5, 1.6], farFade: [10, 14],
  splashes: 1600, cell: 0.65, splashR: 13, splashLife: 0.1,
  curtains: 9, curtainRange: [60, 480], curtainW: [80, 170], curtainTop: 175, lean: 0.38,
});

const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/* ------------------------------------------------------------------------------------------------------------------ */
/* streaks                                                                                                             */
/* ------------------------------------------------------------------------------------------------------------------ */

const STREAK_VS = /* glsl */`
  attribute vec4 aSeed;          // x, z in the box (0-1), fall phase (0-1), variant (0-1)
  attribute vec2 aCorner;        // across (-1, 1), along (0 head, 1 foot)
  uniform float uTime, uAmount, uBox, uBoxH, uPx;
  uniform vec3 uCam;
  uniform vec2 uWind;            // the wind's push on a drop, m/s per m/s of fall (x, z)
  uniform vec2 uFall, uStreak, uNear, uFar;
  varying float vA;
  varying float vX;
  varying float vSun;
  uniform vec3 uSunDir;
  void main() {
    if (aSeed.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
    float v = mix(uFall.x, uFall.y, fract(aSeed.w * 7.31));
    vec3 dir = normalize(vec3(uWind.x, -1.0, uWind.y));
    // the drop's fall along its line, wrapped in the box's height; its world column drifts with the wind as it falls
    float s = mod(uTime * v + aSeed.z * uBoxH * 3.0, uBoxH);
    vec3 base = vec3(aSeed.x * uBox, 0.0, aSeed.y * uBox);
    vec3 w0 = base + dir * s / max(-dir.y, 0.3);
    // world-anchored: wrap about the lens in x and z (the drops stay where they are as she walks)
    vec3 rel;
    rel.xz = mod(w0.xz - uCam.xz + 0.5 * uBox, uBox) - 0.5 * uBox;
    rel.y = (uBoxH * 0.62) - s;
    vec3 head = uCam + rel;
    float len = mix(uStreak.x, uStreak.y, fract(aSeed.w * 13.7)) * (v / 10.0);
    vec3 foot = head + dir * len;
    vec4 mh = modelViewMatrix * vec4(head, 1.0);
    vec4 mf = modelViewMatrix * vec4(foot, 1.0);
    vec4 mv = mix(mh, mf, aCorner.y);
    vec2 d2 = mf.xy / max(-mf.z, 0.05) - mh.xy / max(-mh.z, 0.05);
    d2 = length(d2) > 1e-5 ? normalize(d2) : vec2(0.0, -1.0);
    vec2 side = vec2(-d2.y, d2.x);
    float depth = max(-mv.z, 0.05);
    // 3.5 mm wide, never under 0.75 px (uPx: metres per pixel at 1 m)
    float wid = max(0.0035, 0.75 * uPx * depth);
    mv.xy += side * aCorner.x * wid;
    float dist = length(mv.xyz);
    float thin = 0.0035 / wid;             // a streak widened to its pixel floor is fainter (keeps its energy)
    vA = smoothstep(uNear.x, uNear.y, dist) * (1.0 - smoothstep(uFar.x, uFar.y, dist)) * (0.55 + 0.45 * fract(aSeed.w * 3.97))
       * mix(1.0, thin, 0.6) * smoothstep(0.0, 0.25, aCorner.y) * (1.0 - smoothstep(0.75, 1.0, aCorner.y) * 0.6);
    vX = aCorner.x;
    vSun = max(0.0, dot(normalize(head - uCam), uSunDir));
    gl_Position = projectionMatrix * mv;
  }
`;

const STREAK_FS = /* glsl */`
  uniform vec3 uAir, uZen, uSun;
  uniform float uOpacity;
  varying float vA;
  varying float vX;
  varying float vSun;
  void main() {
    if (vA <= 0.002) discard;
    float across = 1.0 - vX * vX;
    // lit by the air round it, and a forward-scatter lobe toward the sun (a drop is a lens)
    vec3 c = mix(uAir, uZen, 0.35) * 1.7 + uSun * pow(vSun, 6.0) * 1.8;
    gl_FragColor = vec4(c, vA * across * uOpacity);
  }
`;

/* ------------------------------------------------------------------------------------------------------------------ */
/* splashes                                                                                                            */
/* ------------------------------------------------------------------------------------------------------------------ */

const SPLASH_VS = /* glsl */`
  attribute vec3 aCell;          // world x, ground y, world z of the cell (written when the lens moves a cell)
  attribute vec3 aSeed;          // phase, period, variant
  attribute vec2 aCorner;        // (-1, 1) across, (0, 1) up
  uniform float uTime, uAmount, uLife, uR;
  uniform vec3 uCam;
  varying float vA;
  varying vec2 vUv;
  void main() {
    float per = mix(0.35, 0.9, aSeed.y);
    float ph = fract(uTime / per + aSeed.x);
    float life = uLife / per;
    if (aSeed.z > uAmount || ph > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
    float k = ph / life;                       // 0..1 through the splash
    // a jitter inside the cell, new each period
    float n = floor(uTime / per + aSeed.x);
    vec2 j = fract(vec2(sin(n * 12.9898 + aSeed.z * 78.233), sin(n * 39.346 + aSeed.y * 11.135)) * 43758.5453) - 0.5;
    vec3 p = aCell + vec3(j.x * 0.6, 0.015, j.y * 0.6);
    float d = distance(p.xz, uCam.xz);
    float h = 0.05 + 0.07 * fract(aSeed.z * 5.3);
    float w = 0.05 + 0.08 * k;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    mv.x += aCorner.x * w;
    mv.y += aCorner.y * h * (0.6 + 0.6 * k);
    vA = (1.0 - k) * (1.0 - smoothstep(uR * 0.6, uR, d)) * smoothstep(0.8, 2.0, d);
    vUv = vec2(aCorner.x, aCorner.y);
    gl_Position = projectionMatrix * mv;
  }
`;

const SPLASH_FS = /* glsl */`
  uniform vec3 uAir, uZen;
  uniform float uOpacity;
  varying float vA;
  varying vec2 vUv;
  void main() {
    if (vA <= 0.002) discard;
    // a crown: two thin arms out from the foot and a ring at the bottom
    float arm = 1.0 - smoothstep(0.08, 0.22, abs(abs(vUv.x) - vUv.y * 0.85));
    float ring = (1.0 - smoothstep(0.0, 0.25, vUv.y)) * (1.0 - smoothstep(0.6, 1.0, abs(vUv.x)));
    float a = max(arm * (1.0 - vUv.y * 0.6), ring) * vA;
    if (a <= 0.003) discard;
    gl_FragColor = vec4(mix(uAir, uZen, 0.4) * 1.5, a * uOpacity);
  }
`;

/* ------------------------------------------------------------------------------------------------------------------ */
/* curtains                                                                                                            */
/* ------------------------------------------------------------------------------------------------------------------ */

const CURTAIN_VS = /* glsl */`
  attribute float aIdx;
  attribute vec2 aUv;            // across 0-1, up 0-1
  uniform vec4 uC[9];            // x, z, width, alpha
  uniform vec4 uD[9];            // foot y, top y, seed, -
  uniform vec3 uCam;
  uniform vec2 uWindDir;         // toward which the rain leans (unit, x z)
  uniform float uLean;
  varying vec2 vUv;
  varying float vA;
  varying float vSeed;
  varying float vDist;
  varying float vW;
  void main() {
    int i = int(aIdx + 0.5);
    vec4 c = uC[i];
    vec4 d = uD[i];
    if (c.w <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
    // turned to the lens about its own vertical axis
    vec2 to = c.xy - uCam.xz;
    float dist = max(length(to), 1.0);
    vec2 f = to / dist;
    vec2 right = vec2(-f.y, f.x);
    float y = mix(d.x, d.y, aUv.y);
    vec3 p = vec3(c.x, y, c.y);
    p.xz += right * (aUv.x - 0.5) * c.z;
    // the lean: the top upwind of the foot (the trade pushes the falling water SW)
    p.xz -= uWindDir * (y - d.x) * uLean;
    vUv = aUv;
    vA = c.w;
    vSeed = d.z;
    vDist = dist;
    vW = c.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const CURTAIN_FS = /* glsl */`
  uniform float uTime;
  uniform vec3 uAir, uDark;
  varying vec2 vUv;
  varying float vA;
  varying float vSeed;
  varying float vDist;
  varying float vW;
  float h11(float n) { return fract(sin(n) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = h11(dot(i, vec2(1.0, 57.0))), b = h11(dot(i + vec2(1.0, 0.0), vec2(1.0, 57.0)));
    float c = h11(dot(i + vec2(0.0, 1.0), vec2(1.0, 57.0))), d = h11(dot(i + vec2(1.0, 1.0), vec2(1.0, 57.0)));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  void main() {
    if (vA <= 0.002) discard;
    float u = vUv.x, v = vUv.y;
    // soft sides, a foot that reaches the ground (depth-tested: the land in front hides it) and a top lost in the cloud
    float side = smoothstep(0.0, 0.22, u) * smoothstep(1.0, 0.78, u);
    float top = 1.0 - smoothstep(0.7, 1.0, v);
    // patchy: a slow, large mass that drifts across, and its own seed
    float mass = n2(vec2(u * 2.2 + vSeed * 17.0 + uTime * 0.025, v * 1.2 + vSeed * 3.0));
    mass = smoothstep(0.25, 0.8, mass * 0.75 + n2(vec2(u * 5.0 - uTime * 0.04, v * 2.5 + vSeed)) * 0.4);
    // the streaks: fine vertical lines falling (scaled to the curtain's width, so each is a few metres apart)
    float cols = vW / 2.5;
    float fall = n2(vec2(u * cols, v * 6.0 + uTime * 1.6 + vSeed * 9.0)) * 0.65 + n2(vec2(u * cols * 2.3, v * 11.0 + uTime * 2.7)) * 0.35;
    float streak = mix(0.55, 1.0, smoothstep(0.35, 0.75, fall));
    float a = vA * side * top * mass * streak;
    // far curtains go to the air's own colour (the fog has them); near ones are the darker grey of falling water
    vec3 c = mix(uDark, uAir, smoothstep(120.0, 480.0, vDist) * 0.7 + 0.15 * (1.0 - streak));
    gl_FragColor = vec4(c, a);
  }
`;

export class SquallRain {
  constructor({ drops = RAIN.drops, splashes = RAIN.splashes } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'rain';
    this.group.visible = false;
    this.streaks = this._streaks(drops);
    this.splash = this._splashes(splashes);
    this.curtains = this._curtains();
    for (const m of [this.curtains, this.streaks, this.splash]) this.group.add(m);
    this._cell = { x: NaN, z: NaN };
    this._curtainPlan = null;
    this.amount = 0;
    this.stats = { drops, splashes, curtains: RAIN.curtains, draws: 3 };
  }

  _mesh(geo, mat, name, order) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.frustumCulled = false;
    m.castShadow = false; m.receiveShadow = false;
    m.renderOrder = order;
    m.userData.noSizeCull = true;
    return m;
  }

  _streaks(N) {
    const r = rng(20261211);
    const seed = new Float32Array(N * 6 * 4), corner = new Float32Array(N * 6 * 2);
    const CORN = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
    let v = 0;
    for (let i = 0; i < N; i++) {
      const s = [r(), r(), r(), r()];
      for (let c = 0; c < 6; c++, v++) { seed.set(s, v * 4); corner[v * 2] = CORN[c][0]; corner[v * 2 + 1] = CORN[c][1]; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6 * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this._streakMat = new THREE.ShaderMaterial({
      name: 'rain-streaks', transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uAmount: { value: 0 }, uBox: { value: RAIN.box }, uBoxH: { value: RAIN.boxH }, uPx: { value: 0.0013 },
        uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() },
        uFall: { value: new THREE.Vector2(...RAIN.fall) }, uStreak: { value: new THREE.Vector2(...RAIN.streak) },
        uNear: { value: new THREE.Vector2(...RAIN.nearFade) }, uFar: { value: new THREE.Vector2(...RAIN.farFade) },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uAir: { value: new THREE.Color(0.5, 0.55, 0.6) }, uZen: { value: new THREE.Color(0.4, 0.45, 0.5) }, uSun: { value: new THREE.Color(0, 0, 0) },
        // (fix round: at 49ac689d no streak read in F95's still) 0.32 -> 0.5
        uOpacity: { value: 0.5 },
      },
      vertexShader: STREAK_VS, fragmentShader: STREAK_FS,
    });
    return this._mesh(geo, this._streakMat, 'rain-streaks', 30);
  }

  _splashes(N) {
    const r = rng(77031);
    const side = Math.ceil(Math.sqrt(N));
    const cell = new Float32Array(N * 6 * 3), seed = new Float32Array(N * 6 * 3), corner = new Float32Array(N * 6 * 2);
    const CORN = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
    let v = 0;
    for (let i = 0; i < N; i++) {
      const s = [r(), r(), r()];
      for (let c = 0; c < 6; c++, v++) { seed.set(s, v * 3); corner[v * 2] = CORN[c][0]; corner[v * 2 + 1] = CORN[c][1]; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6 * 3), 3));
    this._cellAttr = new THREE.BufferAttribute(cell, 3);
    this._cellAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCell', this._cellAttr);
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this._splashSide = side; this._splashN = N;
    this._splashMat = new THREE.ShaderMaterial({
      name: 'rain-splashes', transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uAmount: { value: 0 }, uLife: { value: RAIN.splashLife }, uR: { value: RAIN.splashR },
        uCam: { value: new THREE.Vector3() },
        uAir: { value: new THREE.Color(0.5, 0.55, 0.6) }, uZen: { value: new THREE.Color(0.4, 0.45, 0.5) }, uOpacity: { value: 0.55 },
      },
      vertexShader: SPLASH_VS, fragmentShader: SPLASH_FS,
    });
    return this._mesh(geo, this._splashMat, 'rain-splashes', 31);
  }

  _curtains() {
    const K = RAIN.curtains, NX = 2, NY = 6;
    const pos = [], idx = [], uv = [], index = [];
    for (let k = 0; k < K; k++) {
      const b = pos.length / 3;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { pos.push(0, 0, 0); idx.push(k); uv.push(i / NX, j / NY); }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const a = b + j * (NX + 1) + i, c = a + NX + 1;
        index.push(a, a + 1, c + 1, a, c + 1, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aIdx', new THREE.Float32BufferAttribute(idx, 1));
    geo.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this._curtainMat = new THREE.ShaderMaterial({
      name: 'rain-curtains', transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      uniforms: {
        uC: { value: Array.from({ length: K }, () => new THREE.Vector4()) },
        uD: { value: Array.from({ length: K }, () => new THREE.Vector4()) },
        uCam: { value: new THREE.Vector3() }, uWindDir: { value: new THREE.Vector2(-Math.SQRT1_2, Math.SQRT1_2) },
        uLean: { value: RAIN.lean }, uTime: { value: 0 },
        uAir: { value: new THREE.Color(0.5, 0.55, 0.6) }, uDark: { value: new THREE.Color(0.3, 0.33, 0.37) },
      },
      vertexShader: CURTAIN_VS, fragmentShader: CURTAIN_FS,
    });
    return this._mesh(geo, this._curtainMat, 'rain-curtains', 29);
  }

  /**
   * The nine curtains: world-anchored slots on a 150 m grid about the lens (so she walks past them), each kept only on
   * the windward side and inside the curtains' range. Returns how many are drawn.
   */
  planCurtains(cam, heightAt, windward, amount) {
    const C = this._curtainMat.uniforms.uC.value, D = this._curtainMat.uniforms.uD.value;
    const G = 150, [r0, r1] = RAIN.curtainRange;
    const gx = Math.floor(cam.x / G), gz = Math.floor(cam.z / G);
    const cand = [];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const cx = gx + i, cz = gz + j;
      const h = (Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453) % 1, h2 = (Math.sin(cx * 269.5 + cz * 183.3) * 24634.6345) % 1;
      const a = Math.abs(h), b = Math.abs(h2);
      const x = (cx + 0.15 + 0.7 * a) * G, z = (cz + 0.15 + 0.7 * b) * G;
      const d = Math.hypot(x - cam.x, z - cam.z);
      if (d < r0 || d > r1) continue;
      const ww = windward ? windward(x, z) : 1;
      if (ww < 0.3) continue;
      cand.push({ x, z, d, ww, a, b });
    }
    cand.sort((p, q) => p.d - q.d);
    let n = 0;
    for (let k = 0; k < C.length; k++) {
      const c = cand[k];
      if (!c) { C[k].set(0, 0, 0, 0); continue; }
      const [w0, w1] = RAIN.curtainW;
      const g = heightAt ? heightAt(c.x, c.z) : 0;
      // fades in from the range's near end so a slot never pops at 60 m; far ones a little fainter
      const fade = Math.min(1, (c.d - r0) / 40) * Math.min(1, (r1 - c.d) / 60);
      C[k].set(c.x, c.z, w0 + (w1 - w0) * c.a, amount * c.ww * fade * (0.55 + 0.35 * c.b));
      D[k].set(g - 30, Math.max(RAIN.curtainTop, g + 60), c.a * 7.3 + c.b * 3.1, 0);
      n++;
    }
    return n;
  }

  /** The splash cells' ground, read when the lens crosses a cell (a square of cells about it). */
  _cells(cam, heightAt) {
    const S = RAIN.cell, side = this._splashSide, N = this._splashN;
    const cx = Math.floor(cam.x / S), cz = Math.floor(cam.z / S);
    if (cx === this._cell.x && cz === this._cell.z) return false;
    this._cell.x = cx; this._cell.z = cz;
    const a = this._cellAttr.array, h = side >> 1;
    for (let i = 0; i < N; i++) {
      const x = (cx + (i % side) - h + 0.5) * S, z = (cz + Math.floor(i / side) - h + 0.5) * S;
      const y = heightAt ? heightAt(x, z) : 0;
      for (let c = 0; c < 6; c++) { const o = (i * 6 + c) * 3; a[o] = x; a[o + 1] = y; a[o + 2] = z; }
    }
    this._cellAttr.needsUpdate = true;
    return true;
  }

  /**
   * Per frame. `amount` 0-1 (the weather's rain at the lens, the windward share in it); `wind` the unit direction the
   * wind blows toward (x, z) and `windMS` its speed; `air`, `zen` the fog's horizon and zenith colours (linear), `sun`
   * the sun's colour in the fog and `sunDir` its unit direction; `heightAt(x, z)` the ground; `windward(x, z)` 0-1.
   */
  update({ t, amount, cam, wind, windMS, air, zen, sun, sunDir, heightAt, windward, pxPerM = null }) {
    this.amount = amount;
    const on = amount > 0.004;
    this.group.visible = on;
    if (!on) return;
    const su = this._streakMat.uniforms, pu = this._splashMat.uniforms, cu = this._curtainMat.uniforms;
    su.uTime.value = t; pu.uTime.value = t; cu.uTime.value = t;
    su.uAmount.value = amount; pu.uAmount.value = Math.min(1, amount * 1.15);
    su.uCam.value.copy(cam); pu.uCam.value.copy(cam); cu.uCam.value.copy(cam);
    // the push on a falling drop: the wind's speed over the drop's fall speed (9 m/s at the trade's 5.5 is a 31 deg lean)
    const push = Math.min(0.9, (windMS ?? 5.5) / 10);
    su.uWind.value.set(wind.x * push, wind.z * push);
    cu.uWindDir.value.set(wind.x, wind.z);
    cu.uLean.value = RAIN.lean * Math.min(1.4, (windMS ?? 9) / 9);
    if (pxPerM) su.uPx.value = pxPerM;
    if (air) { su.uAir.value.copy(air); pu.uAir.value.copy(air); cu.uAir.value.copy(air); cu.uDark.value.copy(air).multiplyScalar(0.62); }
    if (zen) { su.uZen.value.copy(zen); pu.uZen.value.copy(zen); }
    if (sun) su.uSun.value.copy(sun);
    if (sunDir) su.uSunDir.value.copy(sunDir);
    this._cells(cam, heightAt);
    // the curtains move with the lens only when it has moved 10 m (they are far)
    const P = this._curtainPlan;
    if (!P || Math.abs(P.x - cam.x) + Math.abs(P.z - cam.z) > 10 || Math.abs(P.a - amount) > 0.02) {
      this._curtainPlan = { x: cam.x, z: cam.z, a: amount, n: this.planCurtains(cam, heightAt, windward, amount) };
    }
  }

  dispose() {
    for (const m of [this.streaks, this.splash, this.curtains]) { m.geometry.dispose(); m.material.dispose(); }
    this.group.removeFromParent();
  }
}
