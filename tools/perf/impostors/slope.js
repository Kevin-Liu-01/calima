/**
 * M3.11 (area F, EF8): THE LAUREL TEST SLOPE, lane frame F68. Not in the game: a page of its own, 2,000 laurels on a
 * 20-degree slope at golden hour, near trees as mesh and far ones as octahedral impostors (src/world/impostors/).
 * The game's Cloudline (M4.1) will use the impostor path; this page proves it against the frame bar first.
 *
 *   slope.html[?lens=view|foot|mid|air][&mode=lod|mesh|impostor|off][&format=bc3|rgba8][&near=120&far=130][&impShadows=0][&shot=1]
 *
 * window.__IMP__ = { ready, error, info, lens(name), dolly(t), frame(), finish(n), paired(a, b, n, pairs), popScan(o) }
 *   finish(n)       n frames back to back, each render followed by a 1-pixel readback (M0.8's method: the GPU never
 *                   idles, vsync never enters): median, p95, the CPU's submit and the forest's own update, in ms
 *   paired(a, b)    the same, alternating forest modes a and b in pairs: the cost of b over a
 *   popScan(o)      the 10 s dolly at 60 steps a second: every tree that crosses the band's near or far edge on a
 *                   step is drawn alone, as mesh and as impostor, from that step's camera; its outlines are compared
 *                   (boundary distances in px: max = Hausdorff, p95, mean; IoU; mean colour change). The floor: the
 *                   same mesh from the step before against this step (what the mesh's own unantialiased outline
 *                   moves in 1/60 s with no switch at all)
 *   setBand(n, f)   the cross-fade band's edges, m
 *   setImpShadows(on), pairedShadows(n, pairs), shadowMatch(lens)   the impostors' shadow cards: on or off, their cost
 *                   (off against on in pairs), and the trees' shadows on the ground against every tree as mesh
 * Bar size: 1600 x 900 CSS px at DPR 1.25 (2000 x 1125), the high tier's (TECH §9.1). No MSAA (high has none); the
 * game's SMAA, GTAO and grade are not here, so a frame number from this page is the slope's, not the game's.
 */
import * as THREE from 'three';
import { makeAtlasTextures, ImpostorForest, treeMaterial } from '../../../src/world/impostors/forest.js';

const q = new URLSearchParams(location.search);
const MODE = q.get('mode') || 'lod';
const IMP_SHADOWS = q.get('impShadows') !== '0';
// the cross-fade band: 120-130 m. At 6113742 the 90-100 band moved the outline by up to 4.5 px (p95, the worst of 114
// crossings); 120-130 kept every crossing at 2.0 px or less
const NEAR = Number(q.get('near') || 120), FAR = Number(q.get('far') || 130);
const I = window.__IMP__ = { ready: false, error: null, info: {}, stats: null };
if (q.get('shot')) document.body.classList.add('shot');
const read = document.getElementById('read');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const FORMAT = q.get('format') || (renderer.extensions.has('WEBGL_compressed_texture_s3tc') ? 'bc3' : 'rgba8');
const SRGB = FORMAT === 'rgba8' || renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb');

// --- the land: a slope rising to the north (-z), 20 deg up from a shallow valley
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const SLOPE = Math.tan(20 * Math.PI / 180);
function heightAt(x, z) {
  const s = -z;
  const base = SLOPE * 15 * Math.log(1 + Math.exp(s / 15));
  return base + 7 * vnoise(x / 90 + 11.3, z / 90 - 4.1) + 2.5 * vnoise(x / 23 - 2.7, z / 23 + 8.8);
}

const scene = new THREE.Scene();
const HAZE = new THREE.Color(0.62, 0.66, 0.70);
scene.fog = new THREE.FogExp2(HAZE.getHex(), 0.0016);
scene.background = HAZE.clone();

// golden hour: the sun 21 deg up behind the lens's right shoulder (the lenses look up the slope, to -z)
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, (90 - 21) * Math.PI / 180, 35 * Math.PI / 180);
const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.80, 0.58), 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 600 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.66, 0.82), new THREE.Color(0.22, 0.2, 0.15), 0.55);
scene.add(hemi);

// the sky: a gradient dome, also the image-based light
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sunDir: { value: sunDir }, zenith: { value: new THREE.Color(0.24, 0.40, 0.62) }, horizon: { value: new THREE.Color(0.86, 0.80, 0.68) } },
  vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
  fragmentShader: `uniform vec3 sunDir, zenith, horizon; varying vec3 vDir;
    void main() { float h = max(vDir.y, 0.0); vec3 c = mix(horizon, zenith, pow(h, 0.55));
      float s = max(dot(normalize(vDir), sunDir), 0.0); c += vec3(1.0, 0.78, 0.5) * (pow(s, 12.0) * 0.5 + pow(s, 900.0) * 6.0);
      gl_FragColor = vec4(c, 1.0); }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat);
sky.name = 'sky';
{
  const pm = new THREE.PMREMGenerator(renderer);
  const s2 = new THREE.Scene(); s2.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  scene.environment = pm.fromScene(s2, 0.02).texture;
  scene.environmentIntensity = 0.45;
  pm.dispose();
}
scene.add(sky);

const ground = (() => {
  const W = 1000, D = 800, SX = 250, SZ = 200;
  const g = new THREE.PlaneGeometry(W, D, SX, SZ);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -250);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, heightAt(x, z));
    const k = vnoise(x / 13, z / 13) * 0.5 + 0.5, k2 = vnoise(x / 4.1, z / 4.1) * 0.5 + 0.5;
    const r = 0.05 + 0.03 * k2, gg = 0.055 + 0.03 * k + 0.01 * k2, b = 0.03 + 0.012 * k2;
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.receiveShadow = true; m.name = 'ground';
  return m;
})();
scene.add(ground);

// --- 2,000 laurels: a jittered 10 m grid over the slope, a path kept open up its middle, shuffled, the first 2,000
function placeTrees() {
  let s = 1234567;
  const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [];
  for (let z = -430; z <= -12; z += 10) for (let x = -260; x <= 260; x += 10) {
    const px = x + (R() - 0.5) * 8, pz = z + (R() - 0.5) * 8;
    if (Math.abs(px) < 8 && pz > -330) continue;
    out.push({ x: px, z: pz, yaw: R() * Math.PI * 2, scale: 0.85 + R() * 0.35, r: R() });
  }
  out.sort((a, b) => a.r - b.r);
  return out.slice(0, 2000).map((t) => ({ x: t.x, y: heightAt(t.x, t.z) - 0.15, z: t.z, yaw: t.yaw, scale: t.scale }));
}
const trees = placeTrees();

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 4000);
// the dolly: up the open path at 6 m/s for 10 s, the eye 1.7 m over the ground, looking up the slope
function dollyAt(t) {
  const z = 25 - 6 * t, x = 0;
  const y = heightAt(x, z) + 1.7;
  const lz = z - 150, ly = heightAt(0, lz) + 4;
  return { pos: new THREE.Vector3(x, y, z), look: new THREE.Vector3(0, ly, lz) };
}
const LENSES = {
  // F68: from a rise 25 m over the valley, the whole slope: near trees as mesh, the far slope as impostors
  view: () => ({ pos: new THREE.Vector3(0, heightAt(0, 60) + 25, 60), look: new THREE.Vector3(0, heightAt(0, -150) + 5, -150) }),
  foot: () => dollyAt(0),
  mid: () => dollyAt(5),
  air: () => ({ pos: new THREE.Vector3(-70, heightAt(-70, 30) + 60, 30), look: new THREE.Vector3(10, heightAt(10, -200), -200) }),
};
function setCam({ pos, look }) {
  camera.position.copy(pos); camera.lookAt(look); camera.updateMatrixWorld();
  const c = pos.clone().add(look.clone().sub(pos).setY(0).normalize().multiplyScalar(70));
  sun.position.copy(c).addScaledVector(sunDir, 300); sun.target.position.copy(c); sun.target.updateMatrixWorld();
  sky.position.copy(pos);
}
I.lens = (name) => { setCam(LENSES[name](), name); I.at = name; return name; };
I.dolly = (t) => { setCam(dollyAt(t)); I.at = `dolly ${t}`; return t; };

let forest = null;
function frame() {
  const t0 = performance.now();
  I.stats = { ...forest.update(camera) };
  I.stats.updateMs = performance.now() - t0;
  renderer.render(scene, camera);
}
I.frame = () => { frame(); return { ...I.stats, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls }; };

const gl = renderer.getContext();
const px1 = new Uint8Array(4);
const sync = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); };
const r3 = (v) => Math.round(v * 1000) / 1000;
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
I.finish = (n = 120) => {
  const total = [], submit = [], upd = [];
  sync();
  for (let i = 0; i < n + 10; i++) {
    const t0 = performance.now();
    frame();
    const t1 = performance.now();
    sync();
    const t2 = performance.now();
    if (i >= 10) { total.push(t2 - t0); submit.push(t1 - t0); upd.push(I.stats.updateMs); }
  }
  return { medianMs: r3(med(total)), p95Ms: r3(pct(total, 0.95)), maxMs: r3(Math.max(...total)), submitMs: r3(med(submit)), forestUpdateMs: r3(med(upd)), frames: n,
    stats: { ...I.stats }, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
};
I.paired = (a, b, n = 24, pairs = 6) => {
  const ra = [], rb = [];
  const keep = forest.mode;
  for (let p = 0; p < pairs; p++) {
    for (const [m, arr] of [[a, ra], [b, rb]]) {
      forest.mode = m;
      I.finish(4);
      arr.push(I.finish(n).medianMs);
    }
  }
  forest.mode = keep;
  const d = ra.map((v, i) => rb[i] - v);
  return { a, b, aMs: r3(med(ra)), bMs: r3(med(rb)), deltaMs: r3(med(d)), deltas: d.map(r3) };
};
I.setMode = (m) => { forest.mode = m; return m; };
I.setImpShadows = (on) => { forest.impostorShadows = on; return forest.impostorShadows; };
// the impostors' shadow cards: their cost, the shadows off against on in pairs (as `paired`)
I.pairedShadows = (n = 24, pairs = 6) => {
  const ra = [], rb = [], keep = forest.impostorShadows;
  for (let p = 0; p < pairs; p++) {
    for (const [on, arr] of [[false, ra], [true, rb]]) { forest.impostorShadows = on; I.finish(4); arr.push(I.finish(n).medianMs); }
  }
  forest.impostorShadows = keep;
  const d = ra.map((v, i) => rb[i] - v);
  return { offMs: r3(med(ra)), onMs: r3(med(rb)), deltaMs: r3(med(d)), deltas: d.map(r3) };
};
/**
 * The shadows the trees throw, against every tree as mesh. The trees are drawn into the shadow map only (their colour
 * pass writes nothing), so the frame is the ground and its shadows. A pixel is in a tree's shadow when it is more than
 * 15 % darker than with no trees at all. Returns, for the forest with and without the impostors' cards: the pixels in
 * the mesh's shadow, those the forest misses and those it adds (both as a share of the mesh's), and the IoU.
 */
I.shadowMatch = (lens = 'view') => {
  I.lens(lens);
  const keep = { mode: forest.mode, sh: forest.impostorShadows };
  const mats = [forest.solid.material, forest.band.material, forest.impostors.material];
  for (const m of mats) { m.colorWrite = false; m.depthWrite = false; }
  const W = renderer.domElement.width, H = renderer.domElement.height;
  const grab = (mode, sh) => { forest.mode = mode; forest.impostorShadows = sh; frame(); const b = new Uint8Array(W * H * 4); renderer.setRenderTarget(null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const lum = (b, i) => 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2];
  const none = grab('off', false), mesh = grab('mesh', false), cards = grab('lod', true), bare = grab('lod', false);
  for (const m of mats) { m.colorWrite = true; m.depthWrite = true; }
  forest.mode = keep.mode; forest.impostorShadows = keep.sh;
  const inShadow = (b, i) => { const l0 = lum(none, i); return l0 > 4 && lum(b, i) < 0.85 * l0; };
  const cmp = (b) => { let m = 0, f = 0, both = 0, miss = 0, add = 0;
    for (let i = 0; i < W * H * 4; i += 4) { const a = inShadow(mesh, i), c = inShadow(b, i); if (a) m++; if (c) f++; if (a && c) both++; else if (a) miss++; else if (c) add++; }
    return { meshPx: m, forestPx: f, missedPct: r3(100 * miss / Math.max(m, 1)), addedPct: r3(100 * add / Math.max(m, 1)), iou: r3(both / Math.max(m + f - both, 1)) }; };
  return { lens, size: [W, H], withCards: cmp(cards), withoutCards: cmp(bare) };
};
I.setBand = (near, far) => { forest.near = near; forest.far = far; return [near, far]; };

// --- the pop scan
let probe = null;
function probeSetup() {
  const ps = new THREE.Scene();
  ps.environment = scene.environment; ps.environmentIntensity = scene.environmentIntensity; ps.fog = scene.fog;
  const s2 = sun.clone(); s2.castShadow = false; const t2 = new THREE.Object3D(); s2.target = t2;
  ps.add(s2, t2, hemi.clone());
  const mesh = new THREE.Mesh(forest.meshGeometry, treeMaterial());
  mesh.matrixAutoUpdate = false;
  const imp = new THREE.InstancedMesh(forest.impostors.geometry.clone(), forest.impostors.material, 1);
  imp.geometry.attributes.aFade.array[0] = 1; imp.geometry.attributes.aFade.needsUpdate = true;
  imp.frustumCulled = false;
  ps.add(mesh, imp);
  const w = renderer.domElement.width, h = renderer.domElement.height;
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true });
  return { ps, s2, t2, mesh, imp, rt, w, h };
}
function drawAlone(which, i, box) {
  const P = probe;
  P.s2.position.copy(sun.position); P.t2.position.copy(sun.target.position); P.t2.updateMatrixWorld();
  const m = new THREE.Matrix4().fromArray(forest.matrices, i * 16);
  P.mesh.matrix.copy(m); P.mesh.matrixWorld.copy(m); P.mesh.visible = which === 'mesh';
  P.imp.setMatrixAt(0, m); P.imp.instanceMatrix.needsUpdate = true; P.imp.visible = which === 'imp';
  renderer.setRenderTarget(P.rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(P.ps, camera);
  const buf = new Uint8Array(box.w * box.h * 4);
  renderer.readRenderTargetPixels(P.rt, box.x, box.y, box.w, box.h, buf);
  renderer.setRenderTarget(null);
  return buf;
}
function screenBox(i) {
  const c = new THREE.Vector3(forest.centres[i * 3], forest.centres[i * 3 + 1], forest.centres[i * 3 + 2]);
  const r = forest.radii[i] * 1.1;
  const v = c.clone().applyMatrix4(camera.matrixWorldInverse);
  if (v.z > -r) return null;
  const ndc = c.clone().project(camera);
  const f = probe.h / (2 * Math.tan(camera.fov * Math.PI / 360));
  const rp = (r / -v.z) * f;
  const cx = (ndc.x * 0.5 + 0.5) * probe.w, cy = (ndc.y * 0.5 + 0.5) * probe.h;
  const x0 = Math.max(0, Math.floor(cx - rp - 2)), y0 = Math.max(0, Math.floor(cy - rp - 2));
  const x1 = Math.min(probe.w, Math.ceil(cx + rp + 2)), y1 = Math.min(probe.h, Math.ceil(cy + rp + 2));
  if (x1 - x0 < 4 || y1 - y0 < 4) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, onScreen: x0 > 0 && y0 > 0 && x1 < probe.w && y1 < probe.h };
}
function compare(a, b, w, h) {
  const inA = (k) => a[k * 4 + 3] > 0, inB = (k) => b[k * 4 + 3] > 0;
  const edge = (has) => {
    const pts = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x;
      if (!has(k)) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !has(k - 1) || !has(k + 1) || !has(k - w) || !has(k + w)) pts.push(x, y);
    }
    return pts;
  };
  const eA = edge(inA), eB = edge(inB);
  const dists = (from, to) => {
    const out = [];
    for (let i = 0; i < from.length; i += 2) {
      let best = Infinity;
      for (let j = 0; j < to.length; j += 2) { const dx = from[i] - to[j], dy = from[i + 1] - to[j + 1]; const d = dx * dx + dy * dy; if (d < best) best = d; }
      out.push(Math.sqrt(best));
    }
    return out;
  };
  let nA = 0, nB = 0, both = 0, dc = 0;
  for (let k = 0; k < w * h; k++) {
    const A = inA(k), B = inB(k);
    if (A) nA++; if (B) nB++;
    if (A && B) { both++; dc += (Math.abs(a[k * 4] - b[k * 4]) + Math.abs(a[k * 4 + 1] - b[k * 4 + 1]) + Math.abs(a[k * 4 + 2] - b[k * 4 + 2])) / 3; }
  }
  if (!eA.length || !eB.length) return { empty: true, nA, nB };
  const d = [...dists(eA, eB), ...dists(eB, eA)];
  return { hausdorffPx: r3(Math.max(...d)), p95Px: r3(pct(d, 0.95)), p99Px: r3(pct(d, 0.99)), meanPx: r3(d.reduce((s, v) => s + v, 0) / d.length),
    iou: r3(both / (nA + nB - both)), areaRatio: r3(nB / nA), colourDiff: r3(dc / Math.max(1, both)), heightPx: h, edgePx: eA.length / 2 };
}
I.popScan = ({ seconds = 10, hz = 60, max = 400 } = {}) => {
  if (!probe) probe = probeSetup();
  const steps = seconds * hz;
  const n = trees.length;
  const prev = new Float32Array(n);
  const events = [];
  for (let s = 0; s <= steps; s++) {
    setCam(dollyAt(s / hz));
    const cp = camera.position;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(forest.centres[i * 3] - cp.x, forest.centres[i * 3 + 1] - cp.y, forest.centres[i * 3 + 2] - cp.z);
      if (s > 0) for (const [edge, D] of [['near', forest.near], ['far', forest.far]]) {
        if ((prev[i] - D) * (d - D) <= 0 && prev[i] !== d && events.length < max) {
          const box = screenBox(i);
          if (!box) continue;
          const A = drawAlone('mesh', i, box), B = drawAlone('imp', i, box);
          const c = compare(A, B, box.w, box.h);
          if (c.empty) continue;
          // the floor: the same mesh drawn from the step before (1/60 s, 0.1 m of dolly) against this step
          setCam(dollyAt((s - 1) / hz));
          const A0 = drawAlone('mesh', i, box);
          setCam(dollyAt(s / hz));
          const f = compare(A0, A, box.w, box.h);
          events.push({ step: s, t: r3(s / hz), tree: i, edge, distM: r3(d), onScreen: box.onScreen, ...c,
            floor: f.empty ? null : { hausdorffPx: f.hausdorffPx, p99Px: f.p99Px, p95Px: f.p95Px, meanPx: f.meanPx, iou: f.iou } });
        }
      }
      prev[i] = d;
    }
  }
  setCam(dollyAt(0));
  const on = events.filter((e) => e.onScreen);
  const worst = (k) => on.reduce((m, e) => Math.max(m, e[k]), 0);
  const fl = on.filter((e) => e.floor);
  const floor = fl.length ? { maxHausdorffPx: Math.max(...fl.map((e) => e.floor.hausdorffPx)), medianHausdorffPx: med(fl.map((e) => e.floor.hausdorffPx)),
    maxP95Px: Math.max(...fl.map((e) => e.floor.p95Px)), medianP95Px: med(fl.map((e) => e.floor.p95Px)), maxP99Px: Math.max(...fl.map((e) => e.floor.p99Px)) } : null;
  return { near: forest.near, far: forest.far, floor, events: events.length, onScreen: on.length, p95Within3: r3(on.filter((e) => e.p95Px <= 3).length / Math.max(1, on.length)), max: { hausdorffPx: worst('hausdorffPx'), p99Px: worst('p99Px'), p95Px: worst('p95Px'), meanPx: worst('meanPx'), colourDiff: worst('colourDiff') },
    minIoU: on.reduce((m, e) => Math.min(m, e.iou), 1), median: { hausdorffPx: on.length ? med(on.map((e) => e.hausdorffPx)) : null, p95Px: on.length ? med(on.map((e) => e.p95Px)) : null, iou: on.length ? med(on.map((e) => e.iou)) : null },
    list: events };
};
/** The tree's outline from mesh and impostor side by side, for a look (returns two data URLs) */
I.pair = (i) => {
  if (!probe) probe = probeSetup();
  const box = screenBox(i);
  if (!box) return null;
  const out = [];
  for (const which of ['mesh', 'imp']) {
    const buf = drawAlone(which, i, box);
    const cv = document.createElement('canvas'); cv.width = box.w; cv.height = box.h;
    const ctx = cv.getContext('2d'); const id = ctx.createImageData(box.w, box.h);
    for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) { const s = ((box.h - 1 - y) * box.w + x) * 4, d = (y * box.w + x) * 4; const a = buf[s + 3];
      for (let k = 0; k < 3; k++) id.data[d + k] = a ? Math.min(255, Math.round(Math.pow(buf[s + k] / 255, 1 / 2.2) * 255 * 1.6)) : 40; id.data[d + 3] = 255; }
    ctx.putImageData(id, 0, 0); out.push(cv.toDataURL('image/png'));
  }
  return out;
};

// --- boot: bake in a worker, then build the forest
(async () => {
  try {
    const t0 = performance.now();
    const worker = new Worker(new URL('../../../src/world/impostors/bake.worker.js', import.meta.url), { type: 'module' });
    const res = await new Promise((resolve, reject) => { worker.onmessage = (e) => resolve(e.data); worker.onerror = (e) => reject(new Error(e.message)); worker.postMessage({ seed: 7, n: 12, frame: 128, ss: 4, format: FORMAT }); });
    worker.terminate();
    if (!res.ok) throw new Error(res.error);
    const textures = makeAtlasTextures({ albedo: res.albedo, normal: res.normal, format: res.format, srgb: SRGB });
    forest = new ImpostorForest({ geo: res.geo, bake: res.bake, textures, trees, near: NEAR, far: FAR, impostorShadows: IMP_SHADOWS });
    forest.mode = MODE;
    scene.add(forest.group);
    I.forest = forest;
    I.lens(q.get('lens') || 'view');
    frame();
    I.info = {
      trees: trees.length, trisPerTree: res.geo.tris, lobes: res.geo.lobes, leaves: res.geo.leaves, radiusM: r3(res.bake.radius), heightM: r3(res.geo.height),
      grid: res.bake.n, frame: res.bake.frame, normalFrame: res.bake.normalFrame,
      atlas: { format: textures.format, srgb: SRGB, albedoBytes: textures.bytes.albedo, normalBytes: textures.bytes.normal, totalBytes: textures.bytes.albedo + textures.bytes.normal,
        albedoSize: res.albedo[0].width, normalSize: res.normal[0].width, levels: [res.albedo.length, res.normal.length] },
      bakeMs: res.ms.bake, encodeMs: res.ms.encode, bootMs: Math.round(performance.now() - t0), near: NEAR, far: FAR,
      canvas: [renderer.domElement.width, renderer.domElement.height], gpu: (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })(),
    };
    I.ready = true;
    const loop = () => { if (!I.hold) { frame(); read.textContent = `F68 laurel slope · ${trees.length} trees · solid ${I.stats.solid} band ${I.stats.band} impostor ${I.stats.impostor} · ${renderer.info.render.triangles} tris ${renderer.info.render.calls} draws · atlas ${(I.info.atlas.totalBytes / 1e6).toFixed(2)} MB ${I.info.atlas.format}`; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  } catch (e) {
    I.error = String(e && e.stack || e);
    read.textContent = I.error;
  }
})();
