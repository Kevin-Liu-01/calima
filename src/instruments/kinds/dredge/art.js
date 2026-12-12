/**
 * THE DREDGE, SURFACED (Milestone 4 wave 2, area E; brief §8 DR1, DR6, DR9, DR10). Draws the rules' train with the
 * generated hull (tools/build/instruments/gen-dredge.mjs -> /models/instruments/dredge.glb): the same API as the grey hull
 * (./grey.js), so whatever drove the grey drives this.
 *
 *   const M = await loadDredgeModel();                 the parsed GLB (fetched once, shared)
 *   const D = buildDredgeArt(M, { ctx, dust, installHull });   D.root is named 'm4-dredge' (installHull: lib/hull.js's,
 *                                                      handed in so Node can build one without the engine)
 *   D.applyPose(pose, legs?, lamp?, o?)                pose: rules.js trainPose's seven drums; legs: legLifts;
 *                                                      lamp: 'calm'|'wary'|'hostile'|'dark'; o: { windup, cutter, reel,
 *                                                      inert: [7 bools], broken: [6 bools] } (all optional)
 *   D.tick(dt)                                         the lamp's rhythm, the cutter's and the reel's spin, the seals
 *   D.dispose()
 *
 * ONE DRAW FOR THE HULL. The GLB's hull is labelled per moving piece (`_bone`: seg1..seg7, leg1R..leg7L, cutter, reel);
 * here it becomes ONE rigidly skinned mesh (each vertex on one bone, weight 1), so the seven drums, fourteen sliding
 * legs, the roller and the spool are one draw; the glass seals a second; the caster proxy (the grey form) a third, cast
 * only (lib/hull.js installHull, as every kind's). The hull wears the M3 kinds' look: lib/hull.js (the lamp's spill, the
 * sun rim, the hit flash) and kinds/kiln/weathering.js (chips, run-off, tarnish, the place's dust).
 *
 * THE LAMP (bible §7.3: shape, then motion, then colour). On the theodolite drum's face: a dark iris whose opening is the
 * state's aperture (calm 100 %, wary 50 %, hostile a 20 % pinhole, dark closed), the lens inside it lit in the state's
 * token (the lamp system's solved HDR value where one runs), a hot core, at the state's rhythm (calm steady, wary 1 Hz
 * pulse, hostile 4 Hz flicker); at an attack's wind-up it holds steady and brightens (TELEGRAPH.gain). Never red.
 *
 * THE COUPLINGS' SEALS (DR6, the weak point that reads). Each coupling's pale-ice glass ring glows while the joint is
 * live; a broken coupling's seal goes dark at once, and the seal of every coupling behind the first break dims out over
 * the rules' inert time, so the dead rear reads dark (F88). The plate level on the lamp's turntable stays lit while the
 * lamp is.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { LAMP_STATES, lampGain, TELEGRAPH, CORE_GAIN, CORE_FRAC_BY_STATE } from '../../lamps.js';
import { weatherTexture, weatherHull, DUST } from '../kiln/weathering.js';
import { DREDGE_FILES, DREDGE_URL } from './files.js';

export { DREDGE_FILES, DREDGE_URL };

/** The iris opening by state (bible §7.3), as a share of the lens radius. */
export const DREDGE_IRIS = Object.freeze({ calm: 1.0, wary: 0.5, hostile: 0.2, dark: 0.0 });
/** The glass seals' glow (linear multiplier on the glass's own pale ice) live and dead. */
export const SEAL_GLOW = Object.freeze({ live: 2.2, dead: 0.0 });

let _model = null;
/** Fetch and parse the Dredge's GLB once. */
export function loadDredgeModel(url = DREDGE_URL) {
  if (!_model) {
    const L = new GLTFLoader();
    L.setMeshoptDecoder(MeshoptDecoder);
    _model = L.loadAsync(url).then((g) => ({ scene: g.scene, extras: g.parser?.json?.asset?.extras || {} }))
      .catch((e) => { _model = null; throw e; });
  }
  return _model;
}

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);
const _lin = new THREE.Color();

/** A labelled mesh of the GLB as a skinned geometry in the body (rest) frame: float positions, one bone per vertex. */
function skinnedGeometry(mesh, root) {
  root.updateMatrixWorld(true);
  const M = mesh.matrixWorld.clone().premultiply(_m.copy(root.matrixWorld).invert());
  const src = mesh.geometry, g = new THREE.BufferGeometry();
  const P = src.attributes.position, n = P.count, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(M); pos[i * 3] = _v.x; pos[i * 3 + 1] = _v.y; pos[i * 3 + 2] = _v.z; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const N = src.attributes.normal;
  if (N) {
    const nm = new THREE.Matrix3().getNormalMatrix(M), nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { _v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[i * 3] = _v.x; nor[i * 3 + 1] = _v.y; nor[i * 3 + 2] = _v.z; }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  }
  for (const k of ['uv', 'uv1', 'color', '_lampprox']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]);
  if (src.index) g.setIndex(src.index);
  const lab = src.attributes._bone, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = lab ? lab.getX(i) : 0; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}

/**
 * Build one Dredge from the parsed model.
 * @param {{ scene: THREE.Object3D, extras: object }} model
 * @param {{ ctx?: object, dust?: number[], installHull?: (machine: object) => object }} [o]
 */
export function buildDredgeArt(model, { ctx = null, dust = DUST.ash, installHull = null } = {}) {
  const ex = model.extras, S = ex.r5Sockets || {}, order = ex.r5BoneOrder || [], rest = ex.r5Bones || {};
  const root = new THREE.Group();
  root.name = 'm4-dredge';
  // the skeleton: one bone per label, its rest at the label's anchor (body frame), placed in world space each pose
  const bones = order.map((name) => { const b = new THREE.Bone(); b.name = `dredge-${name}`; const a = rest[name]?.at || [0, 0, 0]; b.position.set(a[0], a[1], a[2]); root.add(b); return b; });
  root.updateMatrixWorld(true);
  const inv = bones.map((b) => b.matrixWorld.clone().invert());
  const skeleton = new THREE.Skeleton(bones, inv);
  const geos = [], mats = [];
  let hull = null, glass = null, proxy = null;
  model.scene.updateMatrixWorld(true);
  model.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = skinnedGeometry(o, model.scene);
    geos.push(g);
    const isProxy = /-lod1$/.test(o.name || '') || o.userData?.casterProxy;
    const mat = isProxy ? new THREE.MeshBasicMaterial({ name: 'dredge-lod1', color: 0x3a3a3a }) : o.material.clone();
    if (!isProxy) mat.userData = { ...o.material.userData };
    const m = new THREE.SkinnedMesh(g, mat);
    m.name = o.name || o.parent?.name || 'dredge-part';
    m.bind(skeleton, new THREE.Matrix4());
    m.castShadow = !isProxy; m.receiveShadow = !isProxy;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, -4.5), 7.5);
    if (isProxy) { m.userData.casterProxy = true; m.userData.noMerge = true; mat.userData.casterProxy = true; proxy = m; }
    else if (mat.userData?.instrumentHull) hull = m;
    else glass = m;
    mats.push(mat);
    root.add(m);
  });
  if (hull) hull.name = 'dredge-hull';

  // the hull look (spill, rim, flash) and the M3 kinds' wear; then the world's fog and cascades
  const pseudo = { root, manager: ctx?.machines || null, ctx, lamp: { coreU: null } };
  let coreU = null;
  if (installHull) { try { installHull(pseudo); coreU = hull?.material?.userData?.hullU?.uCoreCol?.value || null; } catch (e) { /* a page with no engine: plain hull */ } }
  if (hull) { const w = weatherHull(hull, root, { dust }); if (w) { mats.push(w); hull.material.userData.weatherU = w.userData.weatherU; } }
  if (glass) {
    // the seals' glow per drum (the coupling behind it), and the plate level's: the label is the vertex's bone
    const uGlow = { value: new Float32Array(8).fill(SEAL_GLOW.live) };
    const gm = glass.material;
    gm.onBeforeCompile = (sh) => {
      sh.uniforms.uSealGlow = uGlow;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSealLab;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSealLab = position.y > 1.0 ? 7.0 : skinIndex.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSealGlow[8];\nvarying float vSealLab;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uSealGlow[int(vSealLab + 0.5)];');
    };
    gm.customProgramCacheKey = () => 'cal-dredge-seal-v1';
    glass.userData.sealGlow = uGlow;
  }

  // the lamp on drum 1's theodolite drum: a dark iris ring, the lens, a hot core (unlit, unfogged, never tone-mapped)
  const lampR = S.lampR ?? 0.126, seg0 = rest.seg1?.at || [0, 0.67, 0];
  const lampG = new THREE.Group(); lampG.name = 'dredge-lamp';
  lampG.position.set(S.lamp[0] - seg0[0], S.lamp[1] - seg0[1], S.lamp[2] - seg0[2] + 0.002);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.45, metalness: 0.6 });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(1, 32), lensMat); lens.name = 'lamp';
  const core = new THREE.Mesh(new THREE.CircleGeometry(1, 24), coreMat); core.name = 'lamp-core'; core.position.z = 0.001;
  const iris = new THREE.Mesh(new THREE.RingGeometry(1, 1.0001, 40, 1), irisMat); iris.name = 'lamp-iris'; iris.position.z = 0.0015;
  for (const m of [lens, core, iris]) { m.castShadow = false; m.receiveShadow = false; lampG.add(m); geos.push(m.geometry); }
  mats.push(lensMat, coreMat, irisMat);
  bones[0].add(lampG);
  if (ctx?.environment?.registerMaterial) for (const m of [hull?.material, glass?.material, irisMat]) if (m) ctx.environment.registerMaterial(m);

  const st = { lamp: 'calm', windup: false, t: 0, cutter: 0, reel: 0, cutterW: 0.6, reelW: 0, seal: new Float32Array(7).fill(SEAL_GLOW.live), sealWant: new Float32Array(7).fill(SEAL_GLOW.live) };
  const hdrCache = {};
  const hdrOf = (s) => {
    if (hdrCache[s]) return hdrCache[s];
    const h = ctx?.machines?.lamps?.lampHdr?.(s);
    if (h && h.r + h.g + h.b > 0) return (hdrCache[s] = h);
    _lin.set(LAMP_STATES[s]?.token || '#F2EAD3');
    return { r: _lin.r, g: _lin.g, b: _lin.b };
  };
  const irisGeo = (ap) => {
    // a ring from the opening to the lens's rim: rebuilt only when the state changes
    iris.geometry.dispose();
    const inner = Math.max(0.0005, lampR * Math.max(0.001, ap));
    iris.geometry = new THREE.RingGeometry(inner, lampR * 1.02, 40, 1);
  };
  let irisFor = null;

  function paintLamp(dt) {
    st.t += dt;
    const s = st.lamp;
    if (irisFor !== s) { irisFor = s; irisGeo(DREDGE_IRIS[s] ?? 1); }
    const ap = DREDGE_IRIS[s] ?? 1;
    lens.scale.setScalar(Math.max(0.0005, lampR * Math.max(0.001, ap)));
    core.scale.setScalar(Math.max(0.0005, lampR * Math.max(0.001, ap) * (s === 'hostile' ? 0.5 : CORE_FRAC_BY_STATE[s] ?? 0.4)));
    lens.visible = core.visible = s !== 'dark';
    // the lens in the state's value, its hot core at the family's core gain (lamps.js CORE_GAIN; brighter at a wind-up)
    const h = hdrOf(s), k = st.windup ? TELEGRAPH.gain : lampGain(s, st.t), kc = CORE_GAIN * (st.windup ? TELEGRAPH.coreGain : 1);
    lensMat.color.setRGB(h.r * k, h.g * k, h.b * k);
    coreMat.color.setRGB(h.r * k * kc, h.g * k * kc, h.b * k * kc);
    if (coreU) { if (s === 'dark') coreU.set(0, 0, 0); else coreU.set(h.r * k, h.g * k, h.b * k); }
    const gl = glass?.userData.sealGlow;
    if (gl) {
      for (let i = 0; i < 7; i++) { st.seal[i] += (st.sealWant[i] - st.seal[i]) * Math.min(1, dt * (st.sealWant[i] < st.seal[i] ? 6 : 3)); gl.value[i] = st.seal[i]; }
      gl.value[7] = s === 'dark' ? 0 : SEAL_GLOW.live;
    }
  }

  // the pose: each drum's bone at its rules pose; a leg slides along its own line; the roller and the spool spin
  const segW = Array.from({ length: 7 }, () => new THREE.Matrix4());
  const legIdx = (seg, side) => 7 + seg * 2 + (side === 'L' ? 1 : 0);
  const cutterRel = new THREE.Vector3(...(rest.cutter?.at || [0, 0.37, 1.15])).sub(new THREE.Vector3(...seg0));
  const reelRel = new THREE.Vector3(...(rest.reel?.at || [0, 0.72, -10.1])).sub(new THREE.Vector3(...(rest.seg7?.at || [0, 0.67, -9])));
  const slides = order.map((n) => (rest[n]?.slide ? new THREE.Vector3(...rest[n].slide) : null));
  const _t = new THREE.Matrix4(), _r = new THREE.Matrix4();

  function setBone(b, M) { M.decompose(b.position, b.quaternion, b.scale); }

  function applyPose(pose, legs = null, lamp = 'calm', o = {}) {
    st.lamp = lamp || 'calm';
    st.windup = !!o.windup;
    if (o.cutterW !== undefined) st.cutterW = o.cutterW;
    if (o.reelW !== undefined) st.reelW = o.reelW;
    for (let i = 0; i < 7; i++) {
      const q = pose[i];
      _q.setFromEuler(_e.set(0, q.yaw, 0));
      segW[i].compose(_v.set(q.x, q.y, q.z), _q, _s);
      setBone(bones[i], segW[i]);
    }
    for (let i = 0; i < 7; i++) for (const side of ['R', 'L']) {
      const k = legIdx(i, side), l = legs ? legs[i * 2 + (side === 'L' ? 1 : 0)] : null, d = slides[k];
      const lift = l ? l.lift : 0;
      const off = d && Math.abs(d.y) > 1e-3 ? lift / d.y : 0;
      _t.makeTranslation(d ? d.x * off : 0, d ? d.y * off : 0, d ? d.z * off : 0);
      setBone(bones[k], _m.multiplyMatrices(segW[i], _t));
    }
    // the cutter on drum 1, the reel on drum 7, each spun about its axle (x)
    _t.makeTranslation(cutterRel.x, cutterRel.y, cutterRel.z); _r.makeRotationX(st.cutter);
    setBone(bones[order.indexOf('cutter')], _m.multiplyMatrices(segW[0], _t).multiply(_r));
    _t.makeTranslation(reelRel.x, reelRel.y, reelRel.z); _r.makeRotationX(st.reel);
    setBone(bones[order.indexOf('reel')], _m.multiplyMatrices(segW[6], _t).multiply(_r));
    // the seals: a broken coupling dark at once; every drum behind the first break dims with the rules' inert
    if (o.broken || o.inert) {
      for (let i = 0; i < 6; i++) {
        const dead = (o.broken && o.broken[i]) || (o.inert && o.inert[i + 1]);
        st.sealWant[i] = dead ? SEAL_GLOW.dead : SEAL_GLOW.live;
        if (o.broken && o.broken[i]) st.seal[i] = SEAL_GLOW.dead;
      }
      st.sealWant[6] = 0;
    }
    // the bounds every skinned part culls by: the train's middle, its half length
    const a = pose[0], z = pose[6];
    for (const m of [hull, glass, proxy]) if (m) { m.boundingSphere.center.set((a.x + z.x) / 2, (a.y + z.y) / 2, (a.z + z.z) / 2); m.boundingSphere.radius = Math.hypot(a.x - z.x, a.z - z.z) / 2 + 2.2; }
    root.updateMatrixWorld(true);
  }

  /** The lamp's rhythm, the seals, and the roller and the spool turning (rad/s set by applyPose's o.cutterW, o.reelW). */
  function tick(dt) {
    st.cutter += st.cutterW * dt; st.reel += st.reelW * dt;
    paintLamp(dt);
  }

  function dispose() {
    root.parent?.remove(root);
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose?.();
    iris.geometry.dispose();
    skeleton.dispose();
  }

  /** Triangles drawn (DR1: <= 80 k with the glass and the caster). */
  const triangles = () => [hull, glass, proxy].reduce((s, m) => s + (m ? (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 : 0), 0);
  paintLamp(0);
  return { root, bones, skeleton, hull, glass, proxy, lamp: lampG, lens, applyPose, tick, dispose, triangles, state: st, sockets: S };
}

/** The shared wear texture (made once; a staging awaits it before it builds a Dredge). */
export const dredgeReady = () => weatherTexture();
