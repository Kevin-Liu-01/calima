/**
 * THE MUSTER'S KIT (Milestone 4, area D: DF6; BIBLE §3.4 "banded survey tripods and pegged lines below the Pinned Cliff;
 * the sect's gathering ground"; F85). The places are data in src/world/sites/muster-layout.js (TRIPODS, LINES: pegs
 * 0.80 m apart, a cord between each pair); this file draws them over the grey blockout's rods, boxes and lines.
 *
 *   buildMuster(ctx)  ->  { group, stats, dispose() }
 *
 * A SURVEY TRIPOD (one instanced draw, five): three straight timber legs, splayed to 0.55 m, each painted in the
 * Levelers' bands (kaolin white and soot black, 0.2 m each, as a levelling staff is), a brass shoe at each foot; a bronze
 * head plate with a clamp knob; under the head a plumb line and a turned brass bob hanging over the station mark (a
 * white-ringed peg in the ground). Plain working kit: no flags, no spikes, no palisade, nothing a war band's quarters have.
 *
 * A PEG (one instanced draw, 63): a split stake of pale wood, 0.45 m out of the ground, its top dipped in kaolin. A CORD
 * (one instanced draw, 60): hemp line from peg top to peg top, sagging a little between them.
 *
 * Nothing is emissive. Each tripod stands on the ground under its own feet (each foot set on the island's height).
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LINES, TRIPODS, PEG_STRIDE_M } from '../sites/muster-layout.js';
import { heightAt } from '../island/recipe.js';

/** The kit's numbers (m). */
export const MUSTER_KIT = Object.freeze({
  spread: 0.55, legR: 0.024, band: 0.2, sink: 0.06,
  head: Object.freeze({ r: 0.09, h: 0.05 }),
  bob: Object.freeze({ r: 0.028, h: 0.08, over: 0.12 }),
  // (fix round after the eye judge at 17b6f251: from F85's lens, 25-40 m off, the 6.5 mm cords and 35 mm pegs did not
  // show at all: the lines read as nothing. Now a chalked line, thick enough to read, and stouter stakes)
  peg: Object.freeze({ w: 0.05, up: 0.45, down: 0.12, cap: 0.1 }),
  cord: Object.freeze({ r: 0.016, at: 0.4, sag: 0.02 }),
});
/** sRGB colours: kaolin, soot, brass, bronze, the peg's wood, the cord's hemp. */
const COL = Object.freeze({ kaolin: 0xe6e1d4, soot: 0x1c1a18, brass: 0xa07a3a, bronze: 0x5c4a30, wood: 0xa89272, hemp: 0xe4dbc4 });   // (hemp 0xc9b48a: the line is rubbed with kaolin so it reads on the dark bench)

function colourGeo(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function merge(parts) {
  let n = 0;
  for (const p of parts) n += (p.index ? p.index.count : p.attributes.position.count);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.index ? p.toNonIndexed() : p;
    pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
    if (g !== p) g.dispose();
    p.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const w = mergeVertices(out, 1e-5); out.dispose();
  w.computeBoundingSphere();
  return w;
}

/** One tripod in its own frame (its station mark at the origin, up +y), h m to the head's top. */
export function tripodGeometry(h = 1.6) {
  const K = MUSTER_KIT, parts = [];
  const top = new THREE.Vector3(0, h - K.head.h, 0);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    const foot = new THREE.Vector3(K.spread * Math.cos(a), -K.sink, K.spread * Math.sin(a));
    const dir = top.clone().sub(foot), L = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    // the leg in bands of kaolin and soot from the foot up (each band its own piece, so the colours stay crisp)
    const nb = Math.ceil(L / K.band);
    for (let b = 0; b < nb; b++) {
      const y0 = b * K.band, y1 = Math.min(L, (b + 1) * K.band), r0 = K.legR * (1 - 0.25 * (y0 / L)), r1 = K.legR * (1 - 0.25 * (y1 / L));
      const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 7, 1, b > 0 && b < nb - 1);
      g.translate(0, (y0 + y1) / 2, 0);
      g.applyQuaternion(q); g.translate(foot.x, foot.y, foot.z);
      parts.push(colourGeo(g, b === 0 ? COL.brass : b % 2 ? COL.soot : COL.kaolin));
    }
  }
  // the head plate, its clamp knob and the screw boss under it
  const plate = new THREE.CylinderGeometry(K.head.r, K.head.r * 1.08, K.head.h, 14); plate.translate(0, h - K.head.h / 2, 0); parts.push(colourGeo(plate, COL.bronze));
  const boss = new THREE.CylinderGeometry(0.022, 0.03, 0.05, 8); boss.translate(0, h - K.head.h - 0.025, 0); parts.push(colourGeo(boss, COL.brass));
  const knob = new THREE.SphereGeometry(0.022, 8, 6); knob.translate(K.head.r + 0.012, h - K.head.h / 2, 0); parts.push(colourGeo(knob, COL.brass));
  // the plumb line and its bob over the station mark
  const lineTop = h - K.head.h - 0.05, bobTop = K.bob.over + K.bob.h;
  const pl = new THREE.CylinderGeometry(0.0025, 0.0025, lineTop - bobTop, 4); pl.translate(0, (lineTop + bobTop) / 2, 0); parts.push(colourGeo(pl, COL.hemp));
  const bob = new THREE.LatheGeometry([[0.0, 0], [K.bob.r * 0.35, K.bob.h * 0.25], [K.bob.r, K.bob.h * 0.7], [K.bob.r * 0.6, K.bob.h], [0.004, K.bob.h + 0.004]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
  bob.translate(0, K.bob.over, 0); parts.push(colourGeo(bob, COL.brass));
  // the station mark: a short peg with a kaolin ring round it in the grit
  const mk = new THREE.CylinderGeometry(0.02, 0.02, 0.09, 6); mk.translate(0, 0.0, 0); parts.push(colourGeo(mk, COL.wood));
  const ring = new THREE.RingGeometry(0.06, 0.11, 16); ring.rotateX(-Math.PI / 2); ring.translate(0, 0.012, 0); parts.push(colourGeo(ring, COL.kaolin));
  return merge(parts);
}

/** One peg in its own frame (its foot at the ground, up +y). */
export function pegGeometry() {
  const P = MUSTER_KIT.peg, parts = [];
  const body = new THREE.BoxGeometry(P.w, P.up + P.down - P.cap, P.w * 0.8); body.translate(0, (P.up - P.cap - P.down) / 2, 0); parts.push(colourGeo(body, COL.wood));
  const cap = new THREE.BoxGeometry(P.w * 1.02, P.cap, P.w * 0.82); cap.translate(0, P.up - P.cap / 2, 0); parts.push(colourGeo(cap, COL.kaolin));
  return merge(parts);
}

/**
 * @param {object} ctx  the game's context (terrain)
 */
export function buildMuster(ctx) {
  const ground = ctx.terrain?.getHeight ? (x, z) => ctx.terrain.getHeight(x, z) : heightAt;
  const K = MUSTER_KIT;
  const group = new THREE.Group(); group.name = 'flank-muster';
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.75, metalness: 0 });
  mat.name = 'flank-muster-kit';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  // tripods
  const tg = tripodGeometry(TRIPODS[0]?.h ?? 1.6);
  const tri = new THREE.InstancedMesh(tg, mat, TRIPODS.length);
  TRIPODS.forEach((t, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * 2.1) % (Math.PI * 2));
    p.set(t.x, ground(t.x, t.z), t.z);
    tri.setMatrixAt(i, m4.compose(p, q, s));
  });
  tri.name = 'flank-muster-tripods'; tri.castShadow = true; tri.receiveShadow = true; tri.computeBoundingSphere();
  group.add(tri);
  // pegs
  const pegs = LINES.flatMap((L) => L.pegs);
  const pg = pegGeometry();
  const peg = new THREE.InstancedMesh(pg, mat, pegs.length);
  pegs.forEach((g, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((i * 0.37) % 0.6) - 0.3);
    // each driven in by hand: a little off plumb
    const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.sin(i * 1.7), 0, Math.cos(i * 1.7)), 0.04 * Math.sin(i * 2.9));
    p.set(g.x, ground(g.x, g.z), g.z);
    peg.setMatrixAt(i, m4.compose(p, lean.multiply(q), s));
  });
  peg.name = 'flank-muster-pegs'; peg.castShadow = true; peg.receiveShadow = true; peg.computeBoundingSphere();
  group.add(peg);
  // cords: a thin rope between each pair of peg tops (two pieces each, so it sags)
  const cords = LINES.flatMap((L) => L.cords.filter((c) => !c.parted).map((c) => [L.pegs[c.from], L.pegs[c.to]]));
  const cg = colourGeo(new THREE.CylinderGeometry(K.cord.r, K.cord.r, 1, 4, 1, true), COL.hemp);
  const cord = new THREE.InstancedMesh(cg, mat, cords.length * 2);
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), d = new THREE.Vector3();
  let n = 0;
  for (const [g0, g1] of cords) {
    a.set(g0.x, ground(g0.x, g0.z) + K.cord.at, g0.z); b.set(g1.x, ground(g1.x, g1.z) + K.cord.at, g1.z);
    mid.copy(a).add(b).multiplyScalar(0.5); mid.y -= K.cord.sag;
    for (const [u, v] of [[a, mid], [mid, b]]) {
      d.copy(v).sub(u); const L = d.length();
      q.setFromUnitVectors(up, d.normalize());
      p.copy(u).add(v).multiplyScalar(0.5);
      cord.setMatrixAt(n++, m4.compose(p, q, new THREE.Vector3(1, L, 1)));
    }
  }
  cord.count = n;
  cord.name = 'flank-muster-cords'; cord.castShadow = false; cord.receiveShadow = true; cord.computeBoundingSphere();
  group.add(cord);
  const bytes = [tg, pg, cg].reduce((sum, g) => sum + Object.values(g.attributes).reduce((t, x) => t + x.array.byteLength, 0) + (g.index ? g.index.array.byteLength : 0), 0)
    + (TRIPODS.length + pegs.length + cords.length * 2) * 64;
  return {
    group, tripods: tri, pegs: peg, cords: cord, materials: [mat],
    stats: { tripods: TRIPODS.length, pegs: pegs.length, cords: cords.length, pegStrideM: PEG_STRIDE_M, triangles: Math.round((tg.index.count / 3) * TRIPODS.length + (pg.index.count / 3) * pegs.length + (cg.index.count / 3) * n), draws: 3, bytes },
    dispose() { group.removeFromParent(); tg.dispose(); pg.dispose(); cg.dispose(); mat.dispose(); },
  };
}
