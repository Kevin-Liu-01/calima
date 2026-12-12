/**
 * THE SLACK LOOPS ON THE SAND, DRAWN (Milestone 4 wave 2, area E; brief §8 DR4, DR11: the loops <= 2 draws). Reads the
 * slack cable seam (./cable.js LOOPS, taut) and draws every loop as one bronze wire rope lying in the sand: ONE mesh for all
 * of them, plus ONE soft contact-shadow ribbon under them (two draws; the ribbon is `V.shadow`, added beside the rope, so a
 * frame's subject is the rope, not its shadow), rebuilt only when the loops change or one is lifting.
 *
 *   const V = buildLoopsView({ groundAt });   V.mesh is named 'm4-dredge-loops' (V.shadow 'm4-dredge-loops-shadow')
 *   V.update(loops, t, reelAt?, spans?)        loops: cable.js LOOPS; t: the brain's clock; reelAt: { x, y, z } of the
 *                                              reel's hub (every loop's lead runs to it); spans: [[a, b], ...] loose
 *                                              cable hung between two points (a broken coupling's back cable)
 *   V.dispose()
 *
 * HOW A LOOP READS (fix round, the judge's FIX LIST 4: "hoops, not heavy cable"). Slack, it is cable thrown down off a
 * reel: an irregular coil, dented in on one side into an S, laid one and a quarter times round so its two ends cross,
 * an S-curved tail out of each end, half-buried in places (the outline breaks), a soft shadow under it, and a lead
 * from it back across the sand and up to the reel (so the eye reads what it belongs to). HAUL TAUT (DR4, the fight's
 * tell): while its 1.2 s lift runs (cable.js `taut`, 0 to 1) the reel hauls: the coil draws in and rises TOWARD THE
 * REEL, its near side high and its far side low (a noose drawn up, never a level ring), its lead straightens from a
 * sagging catenary to a bar, and a pale-ice pulse runs along it toward the reel (the cable sings). The loop the rules
 * snap is taken off the seam, and so off the sand.
 */
import * as THREE from 'three';
import { taut } from './cable.js';

/** The rope's look and the lift's shape (m). */
export const LOOP_LOOK = Object.freeze({
  r: 0.04, radial: 6, perLoop: 110, wander: 0.11, dent: 0.24, turns: 1.25, spiral: 0.22, sinkMax: 0.034,
  tail: 1.7, leadMaxM: 26, liftNear: 1.12, liftFar: 0.28, draw: 0.16, toward: 0.35, sing: 0.03, shadowW: 0.2, shadowA: 0.5,
  // 2.4 with a 0.25 floor bloomed the whole rope into a white neon ring (F87 at c2edeeac); 0.9 still bloomed each glint
  // to 20 times the rope's own pixels (F87 at 4c7f6777: 119 k px alone for a 4 cm rope): a glint under the bloom's knee
  pulse: Object.freeze({ color: 0xd6f0ee, gain: 0.32, waveM: 0.9, speed: 7.5, floor: 0.0 }),
});

function lcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const seedOf = (id) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function buildLoopsView({ groundAt }) {
  const L = LOOP_LOOK;
  // tarnished bronze wire rope (darker than the brass trim; it has lain in wet black sand), with the singing pulse
  const mat = new THREE.MeshStandardMaterial({ name: 'dredge-loops', color: 0x6a4f2e, roughness: 0.5, metalness: 0.8 });
  const uT = { value: 0 }, pc = new THREE.Color(L.pulse.color);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSingT = uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSing;\nvarying vec2 vSing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSing = aSing;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSingT;\nvarying vec2 vSing;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (vSing.y > 0.0) {
    float ph = fract(vSing.x / ${L.pulse.waveM.toFixed(3)} + uSingT * ${(L.pulse.speed / L.pulse.waveM).toFixed(3)});
    float k = pow(smoothstep(0.0, 0.5, ph) * (1.0 - smoothstep(0.5, 1.0, ph)) * 2.0, 3.0);
    totalEmissiveRadiance += vec3(${pc.r.toFixed(3)}, ${pc.g.toFixed(3)}, ${pc.b.toFixed(3)}) * ${L.pulse.gain.toFixed(2)} * vSing.y * (${L.pulse.floor.toFixed(2)} + k);
  }`);
  };
  mat.customProgramCacheKey = () => 'cal-dredge-loops-v4';
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.name = 'm4-dredge-loops';
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  // the contact shadow: a soft dark ribbon on the sand under every rope (alpha across it, fading as the rope lifts)
  const shMat = new THREE.MeshBasicMaterial({ name: 'dredge-loops-shadow', color: 0x000000, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const shadow = new THREE.Mesh(new THREE.BufferGeometry(), shMat);
  shadow.name = 'm4-dredge-loops-shadow';
  shadow.castShadow = false; shadow.receiveShadow = false; shadow.frustumCulled = false; shadow.renderOrder = 1;
  const shapes = new Map();   // loop id -> its fixed irregularity (from its id)
  let key = '';

  function shapeOf(loop) {
    let sh = shapes.get(loop.id);
    if (sh) return sh;
    const P = loop.points; let cx = 0, cz = 0;
    for (const p of P) { cx += p.x; cz += p.z; }
    cx /= P.length; cz /= P.length;
    const rnd = lcg(seedOf(loop.id));
    sh = { cx, cz, P, ph: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], a0: rnd() * 6.28, dentAt: rnd() * 6.28, sinkPh: rnd() * 6.28, tailBend: rnd() < 0.5 ? 1 : -1 };
    shapes.set(loop.id, sh);
    return sh;
  }

  /** The seam's ring read at angle a (its points run round it evenly). */
  function ringAt(sh, a) {
    const { P } = sh, n = P.length;
    const fi = ((((a - sh.a0) / (Math.PI * 2)) % 1) + 1) % 1 * n, i0 = Math.floor(fi) % n, i1 = (i0 + 1) % n, w = fi - Math.floor(fi);
    return { x: P[i0].x + (P[i1].x - P[i0].x) * w, z: P[i0].z + (P[i1].z - P[i0].z) * w };
  }

  /** Lying on the sand: the ground, a little sunk (more in places: the rope is half-buried there). */
  const onSand = (x, z, along, sh) => groundAt(x, z) + L.r - L.sinkMax * Math.max(0, Math.sin(along * 0.9 + sh.sinkPh) * 0.7 + Math.sin(along * 2.3 + sh.ph[3]) * 0.3);

  /** The coil's line at lift u: { pts, near } (near: the index of its point nearest the reel). */
  function coil(loop, u, t, reelAt) {
    const sh = shapeOf(loop), { cx, cz, ph } = sh, N = L.perLoop, out = [];
    let dx = 0, dz = 1;
    if (reelAt) { const l = Math.hypot(reelAt.x - cx, reelAt.z - cz) || 1; dx = (reelAt.x - cx) / l; dz = (reelAt.z - cz) / l; }
    let near = 0, best = -Infinity, along = 0, prev = null;
    for (let k = 0; k <= N; k++) {
      const f = k / N, a = sh.a0 + f * L.turns * Math.PI * 2, p = ringAt(sh, a);
      // irregular: a low wander, one dent pushed in (the rope lies in an S there), the ends a spiral apart so they cross
      const dent = Math.exp(-((angDiff(a, sh.dentAt) / 0.42) ** 2));
      let m = 1 + L.wander * (Math.sin(a * 2 + ph[0]) * 0.55 + Math.sin(a * 3 + ph[1]) * 0.3 + Math.sin(a * 5 + ph[2]) * 0.15) - L.dent * dent + (f - 0.5) * L.spiral;
      let x = cx + (p.x - cx) * m, z = cz + (p.z - cz) * m;
      let y;
      if (u > 0) {
        // Haul Taut: drawn in and toward the reel, the near side up high and the far side low (a noose drawn up)
        const rx = x - cx, rz = z - cz, rl = Math.hypot(rx, rz) || 1, w = 0.5 + 0.5 * ((rx * dx + rz * dz) / rl);
        const pull = 1 - L.draw * u;
        x = cx + rx * pull + dx * L.toward * u * w; z = cz + rz * pull + dz * L.toward * u * w;
        y = groundAt(x, z) + L.r + u * (L.liftFar + (L.liftNear - L.liftFar) * Math.pow(w, 1.4));
        const s = L.sing * u * Math.sin(t * 70 + k * 1.7);
        x += s * Math.cos(a); z += s * Math.sin(a); y += s * 0.6;
        if (w > best) { best = w; near = k; }
      } else {
        if (prev) along += Math.hypot(x - prev.x, z - prev.z);
        y = onSand(x, z, along, sh);
      }
      const v = new THREE.Vector3(x, y, z);
      out.push(v); prev = v;
    }
    return { pts: out, near, sh };
  }

  /** An S-curved tail off a coil's end, lying on the sand (dir: +1 out of the end, -1 back out of the start). */
  function tailOf(pts, atEnd, sh) {
    const e = atEnd ? pts[pts.length - 1] : pts[0], q = atEnd ? pts[pts.length - 4] : pts[3];
    let tx = e.x - q.x, tz = e.z - q.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const nx = -tz, nz = tx, out = [e.clone()];
    for (let k = 1; k <= 10; k++) {
      const s = (k / 10) * L.tail, b = sh.tailBend * 0.32 * Math.sin((s / L.tail) * Math.PI * 1.5);
      const x = e.x + tx * s + nx * b, z = e.z + tz * s + nz * b;
      out.push(new THREE.Vector3(x, onSand(x, z, s * 3.1, sh), z));
    }
    return atEnd ? out : out.reverse();
  }

  /** A lead from p across the sand (wandering a little) and up to the reel's hub; taut u straightens it. */
  function leadOf(p, reelAt, u, sh) {
    const R = new THREE.Vector3(reelAt.x, reelAt.y, reelAt.z), out = [];
    const dx = R.x - p.x, dz = R.z - p.z, D = Math.hypot(dx, dz) || 1, nx = -dz / D, nz = dx / D, n = Math.max(6, Math.round(D / 0.5));
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      const wob = (1 - u) * 0.35 * Math.sin(f * Math.PI * 2.2 + sh.ph[1]) * Math.sin(f * Math.PI);
      const x = p.x + dx * f + nx * wob, z = p.z + dz * f + nz * wob;
      // slack: on the sand until the last 1.4 m, then up to the hub; taut: a straight bar, a catenary's sag going out of it
      const straight = p.y + (R.y - p.y) * f - (1 - u) * 0.6 * Math.sin(f * Math.PI);
      const sand = onSand(x, z, f * D, sh), rise = Math.max(0, 1 - (D * (1 - f)) / 1.4);
      const lying = sand + (R.y - sand) * rise * rise;
      const y = u > 0 ? lying + (straight - lying) * Math.min(1, u * 1.6) : lying;
      out.push(new THREE.Vector3(x, Math.max(groundAt(x, z) + L.r * 0.6, y), z));
    }
    return out;
  }

  /** A loose cable hung between two points (sagging to the sand between them). */
  function spanOf(a, b) {
    const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z), out = [], n = 16, D = A.distanceTo(B);
    for (let k = 0; k <= n; k++) {
      const f = k / n, x = A.x + (B.x - A.x) * f, z = A.z + (B.z - A.z) * f;
      const y = A.y + (B.y - A.y) * f - (0.25 + 0.45 * D) * Math.sin(f * Math.PI);
      out.push(new THREE.Vector3(x, Math.max(groundAt(x, z) + L.r * 0.8, y), z));
    }
    return out;
  }

  /** One rope: its tube, its sing attribute (distance to its end toward the reel, how loud), and its shadow ribbon. */
  function rope(parts, shads, pts, sing = 0, segs = null, toEnd = true) {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const n = segs ?? Math.max(8, pts.length * 2), g = new THREE.TubeGeometry(c, n, L.r, L.radial, false);
    const len = c.getLength(), cnt = g.attributes.position.count, a = new Float32Array(cnt * 2);
    for (let i = 0; i < cnt; i++) { const ring = Math.floor(i / (L.radial + 1)), f = ring / n; a[i * 2] = (toEnd ? 1 - f : f) * len; a[i * 2 + 1] = sing; }
    g.setAttribute('aSing', new THREE.BufferAttribute(a, 2));
    parts.push(g);
    // the shadow under it: a ribbon on the sand, fading with the rope's height
    const sp = c.getSpacedPoints(n), base = shads.pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const p = sp[k], q = sp[Math.min(n, k + 1)], o = sp[Math.max(0, k - 1)];
      let tx = q.x - o.x, tz = q.z - o.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      const gy = groundAt(p.x, p.z), h = Math.max(0, p.y - gy - L.r), al = L.shadowA * Math.max(0, 1 - h / 0.6), w = L.shadowW * (1 + h * 1.5) / 2;
      for (const s of [-1, 0, 1]) {
        const x = p.x - tz * w * s, z = p.z + tx * w * s;
        shads.pos.push(x, groundAt(x, z) + 0.006, z); shads.col.push(0, 0, 0, s === 0 ? al : 0);
      }
      if (k > 0) { const b = base + (k - 1) * 3; shads.idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
  }

  /** Rebuild when the loops (or the spans) change, or every frame a loop is lifting. */
  function update(loops, t = 0, reelAt = null, spans = null) {
    uT.value = t;
    let lifting = false;
    for (const l of loops) if (l.state === 'lifting') lifting = true;
    const k = loops.map((l) => `${l.id}:${l.state}`).join('|') + (spans ? `|s${spans.length}:${spans.map((s) => s[0].x.toFixed(2)).join(',')}` : '') + (reelAt ? `|r${reelAt.x.toFixed(1)},${reelAt.z.toFixed(1)}` : '');
    if (!lifting && k === key) return false;
    key = k;
    for (const id of [...shapes.keys()]) if (!loops.some((l) => l.id === id)) shapes.delete(id);
    const parts = [], shads = { pos: [], col: [], idx: [] };
    const live = loops.filter((l) => l.state !== 'taut');
    for (let li = 0; li < live.length; li++) {
      const l = live[li], u = l.state === 'lifting' ? taut(l.id, t) : 0;
      const C = coil(l, u, t, reelAt);
      rope(parts, shads, C.pts, u > 0 ? u : 0, L.perLoop);
      if (u > 0) {
        // the hauled lead: from the coil's near side to the reel, singing
        if (reelAt) rope(parts, shads, leadOf(C.pts[C.near], reelAt, u, C.sh), u, 32, true);
        continue;
      }
      const head = tailOf(C.pts, false, C.sh), end = tailOf(C.pts, true, C.sh);
      rope(parts, shads, head, 0, 16);
      rope(parts, shads, end, 0, 16);
      // ONE cable paid out: each loop's lead runs on to the next newer loop, the newest loop's back up to the reel (at
      // 37779917 every loop ran its own lead to the reel: parallel lines across the beach, and F87's loop hid behind the train)
      const p = end[end.length - 1];
      const newest = li + 1 >= live.length || live.slice(li + 1).every((q) => q.state !== 'slack');
      if (newest && reelAt && Math.hypot(reelAt.x - p.x, reelAt.z - p.z) <= L.leadMaxM) rope(parts, shads, leadOf(p, reelAt, 0, C.sh), 0);
      else if (li + 1 < live.length) {
        const nx = shapeOf(live[li + 1]), q = { x: nx.cx, y: 0, z: nx.cz }, D = Math.hypot(q.x - p.x, q.z - p.z);
        if (D <= L.leadMaxM) { const h = leadOf(p, { x: q.x, y: groundAt(q.x, q.z) + L.r, z: q.z }, 0, C.sh); rope(parts, shads, h.slice(0, Math.max(2, h.length - Math.round(2 / 0.5))), 0); }
      }
    }
    for (const [a, b] of spans || []) rope(parts, shads, spanOf(a, b), 0, 20);
    const old = mesh.geometry;
    mesh.geometry = parts.length ? mergeTubes(parts) : new THREE.BufferGeometry();
    for (const g of parts) g.dispose();
    old.dispose();
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(shads.pos, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(shads.col, 4));
    sg.setIndex(shads.idx);
    shadow.geometry.dispose();
    shadow.geometry = sg;
    return true;
  }

  function dispose() { mesh.parent?.remove(mesh); shadow.parent?.remove(shadow); mesh.geometry.dispose(); mat.dispose(); shadow.geometry.dispose(); shMat.dispose(); }
  return { mesh, shadow, update, dispose, material: mat };
}

/** Merge tube geometries (position, normal, aSing, index) into one. */
function mergeTubes(gs) {
  let nv = 0, ni = 0;
  for (const g of gs) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), sing = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    if (g.attributes.aSing) sing.set(g.attributes.aSing.array, ov * 2);
    const I = g.index.array;
    for (let i = 0; i < I.length; i++) idx[oi + i] = I[i] + ov;
    ov += g.attributes.position.count; oi += I.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('aSing', new THREE.BufferAttribute(sing, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
