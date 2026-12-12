/**
 * THE SLACK LOOPS ON THE SAND, DRAWN (Milestone 4 wave 2, area E; brief §8 DR4, DR11: the loops <= 2 draws). Reads the
 * slack cable seam (./cable.js LOOPS, taut) and draws every loop as one bronze wire rope lying in the sand: ONE mesh for all
 * of them (one draw, one caster), rebuilt only when the loops change or one is lifting.
 *
 *   const V = buildLoopsView({ groundAt });   V.mesh is named 'm4-dredge-loops'
 *   V.update(loops, t, reelAt?)                loops: cable.js LOOPS; t: the brain's clock; reelAt: { x, y, z } of the
 *                                              reel's hub (a lifting loop's lead runs to it)
 *   V.dispose()
 *
 * HOW A LOOP READS. Slack, it is a loose coil of cable, not a drawn ellipse: its line wanders 0.2 m in and out, it is
 * laid one and a bit times round so its two ends cross and trail, and it is sunk 2 cm into the sand. HAUL TAUT (DR4, the
 * fight's tell): while its 1.2 s lift runs (cable.js `taut`, 0 to 1) the coil draws in toward its middle, rises off the
 * sand to knee and then waist height, straightens, and shivers (the cable sings); a lead runs from it straight to the
 * reel, so the player sees what is hauling it. The loop the rules snap is taken off the seam, and so off the sand.
 */
import * as THREE from 'three';
import { taut } from './cable.js';

/** The rope's look and the lift's shape (m). */
export const LOOP_LOOK = Object.freeze({ r: 0.04, radial: 6, perLoop: 96, wander: 0.2, overlap: 0.35, sink: 0.012, liftTop: 0.95, draw: 0.12, sing: 0.03 });

function lcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const seedOf = (id) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; };

export function buildLoopsView({ groundAt }) {
  const L = LOOP_LOOK;
  // tarnished bronze wire rope (darker than the brass trim; it has lain in wet black sand)
  const mat = new THREE.MeshStandardMaterial({ name: 'dredge-loops', color: 0x6a4f2e, roughness: 0.5, metalness: 0.8 });
  const geo = new THREE.BufferGeometry();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'm4-dredge-loops';
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const shapes = new Map();   // loop id -> { cx, cz, pts: [{ a, r, wob }] } (its fixed wander, from its id)
  let key = '';

  /** The loop's centre-line at lift u: points on the sand (or above it), one and a bit turns. */
  function line(loop, u, t, reelAt) {
    let sh = shapes.get(loop.id);
    if (!sh) {
      const P = loop.points; let cx = 0, cz = 0;
      for (const p of P) { cx += p.x; cz += p.z; }
      cx /= P.length; cz /= P.length;
      const rnd = lcg(seedOf(loop.id)), ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
      sh = { cx, cz, P, ph, a0: rnd() * 6.28 };
      shapes.set(loop.id, sh);
    }
    const { cx, cz, P, ph } = sh, n = P.length, N = L.perLoop, turn = 1 + L.overlap / (2 * Math.PI);
    const out = [];
    for (let k = 0; k <= N; k++) {
      const f = k / N, a = sh.a0 + f * turn * Math.PI * 2;
      // the seam's ring, read at this angle (its points run round it evenly)
      const fi = ((((a - sh.a0) / (Math.PI * 2)) % 1) + 1) % 1 * n, i0 = Math.floor(fi) % n, i1 = (i0 + 1) % n, w = fi - Math.floor(fi);
      let x = P[i0].x + (P[i1].x - P[i0].x) * w, z = P[i0].z + (P[i1].z - P[i0].z) * w;
      // the coil's wander and the overlap's spiral (its two ends lie apart, one inside the other)
      const wob = 1 + (L.wander / 2) * (Math.sin(a * 2 + ph[0]) * 0.6 + Math.sin(a * 3 + ph[1]) * 0.4) + (f - 0.5) * 0.12;
      const pull = 1 - L.draw * u;   // Haul Taut draws it in
      x = cx + (x - cx) * wob * pull; z = cz + (z - cz) * wob * pull;
      let y = groundAt(x, z) - L.sink + L.r;
      if (u > 0) {
        // the lift: up off the sand, straightening; the cable sings (a fast small shiver that grows with the lift)
        y += L.liftTop * u * (0.85 + 0.15 * Math.sin(a * 2 + ph[2]));
        const s = L.sing * u * Math.sin(t * 70 + k * 1.7);
        x += s * Math.cos(a); z += s * Math.sin(a); y += s * 0.6;
      }
      out.push(new THREE.Vector3(x, y, z));
    }
    if (u > 0 && reelAt) {
      // the lead to the reel: from the coil's end, straight (it is under load), a little sag that goes as it tightens
      const e = out[out.length - 1], m = new THREE.Vector3().lerpVectors(e, new THREE.Vector3(reelAt.x, reelAt.y, reelAt.z), 0.5);
      m.y -= 0.35 * (1 - u);
      return { coil: out, lead: [e.clone(), m, new THREE.Vector3(reelAt.x, reelAt.y, reelAt.z)] };
    }
    return { coil: out, lead: null };
  }

  function tube(parts, pts, closed = false, segs = null) {
    const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
    const g = new THREE.TubeGeometry(c, segs ?? Math.max(8, pts.length - 1), L.r, L.radial, closed);
    parts.push(g);
  }

  /** Rebuild when the loops change, or every frame a loop is lifting. */
  function update(loops, t = 0, reelAt = null) {
    let lifting = false;
    for (const l of loops) if (l.state === 'lifting') lifting = true;
    const k = loops.map((l) => `${l.id}:${l.state}`).join('|');
    if (!lifting && k === key) return false;
    key = k;
    for (const id of [...shapes.keys()]) if (!loops.some((l) => l.id === id)) shapes.delete(id);
    const parts = [];
    for (const l of loops) {
      if (l.state === 'taut') continue;
      const u = l.state === 'lifting' ? taut(l.id, t) : 0;
      const { coil, lead } = line(l, u, t, reelAt);
      tube(parts, coil, false, L.perLoop);
      if (lead) tube(parts, lead, false, 16);
    }
    const old = mesh.geometry;
    mesh.geometry = parts.length ? mergeTubes(parts) : new THREE.BufferGeometry();
    for (const g of parts) g.dispose();
    old.dispose();
    return true;
  }

  function dispose() { mesh.parent?.remove(mesh); mesh.geometry.dispose(); mat.dispose(); }
  return { mesh, update, dispose, material: mat };
}

/** Merge tube geometries (position, normal, index) into one. */
function mergeTubes(gs) {
  let nv = 0, ni = 0;
  for (const g of gs) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of gs) {
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    const I = g.index.array;
    for (let i = 0; i < I.length; i++) idx[oi + i] = I[i] + ov;
    ov += g.attributes.position.count; oi += I.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
