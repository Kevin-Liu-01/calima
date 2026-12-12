/**
 * CALIMA — recipe: the Counterweight Lance, held (M4 area G-a; bible §8.1 "Counterweight Lance (craft: a Pried Plumb
 * bob + bronze x4; heavy)", §5.3 "the shepherd's family, 1.55 m"). Made at Oro's forge from what she Pried off a Plumb.
 *
 * OUTPUT public/models/armory/lance-counterweight.glb — ONE mesh at its real 1.55 m, no textures (the shared weapon
 * atlas at runtime, src/hero/weaponAtlas.js), the same contract as the Shepherd's Lance (lance-shepherd.mjs): +Y from
 * the butt to the tip, sockets butt, grip, grip2, stow, tip at the family's marks (20 % and 55 %), so the hands, the
 * guard and every lance row hold it where they hold the Shepherd's.
 *
 * What it reads as at 3 m, against the Shepherd's beside it (an original design, from the Instrument's own parts):
 *   - THE BOB AT THE BUTT. The Plumb's brass bob, recut short (0.17 m, 0.047 m across the belly), point to the rear,
 *     with the Plumb's own read: polished brass, one white enamel band round its belly, a ring of rivets above it.
 *     It is the counterweight: the silhouette's heavy end, a teardrop where the Shepherd's has a small cap.
 *   - BRONZE x4. Four bronze bands, each a cast collar: two clamp the bob's ferrule to the haft, two clamp the socket's
 *     langets under the head. Between the upper two, four bronze langets run 0.16 m down the haft from the socket (a
 *     heavy head's strapping), over the graduated survey bands.
 *   - THE HEAD. A broader, longer leaf (0.25 m, 0.074 m across) with a thick midrib, and a short brass stop-bar across
 *     the socket beneath it (the Plumb's line-bar), so the blade cannot ride deep: a two-handed heavy's head.
 *   - THE GRIPS. Dark oiled leather wound over both hand places (the Shepherd's are pale esparto), carmine at the ends.
 * Budget: under 3 k triangles (2,840 at the first build; the Shepherd's is about 1.5 k: this one carries the bob, its rivets,
 * the langets and the bar).
 */
import path from 'node:path';
import { Document } from '@gltf-transform/core';
import { ROOT, writeSkinned } from '../lib/human/face.mjs';
import { weaponTrim } from '../armor/lib/weaponatlas.mjs';
import { G, merge, lathe, place } from '../armor/lib/weapongeo.mjs';

export const LANE = 'armory';
export const OUTPUTS = ['public/models/armory/lance-counterweight.glb'];
const RECIPE = 'tools/build/recipes/weapons/lance-counterweight.mjs';

/** The family's marks (lance-shepherd's LANCE), the haft a little heavier. */
export const CW = { length: 1.55, grip: 0.20, grip2: 0.55, r: 0.0150, bobLen: 0.172, bobR: 0.047, blade: 0.25, bladeW: 0.037 };

const nrmz = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** A box (centre c, half sizes h) on an atlas rect, normals per face. */
function box(c, h, rect) {
  const g = G();
  const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, -1, 0]]];
  for (const [n, u, v] of F) {
    const o = g.pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.pos.push(c[0] + (n[0] + u[0] * a + v[0] * b) * h[0], c[1] + (n[1] + u[1] * a + v[1] * b) * h[1], c[2] + (n[2] + u[2] * a + v[2] * b) * h[2]);
      g.nrm.push(...n);
      g.uv.push(rect[0] + (a + 1) / 2 * rect[2], rect[1] + (b + 1) / 2 * rect[3]);
    }
    g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return g;
}

export function counterweightGeo(cell) {
  const g = G();
  const L = CW, r = L.r, LL = L.length, g1 = L.grip * LL, g2 = L.grip2 * LL;
  const sides = 10;
  const hr = (y) => r * (1.0 - 0.12 * Math.max(0, (y - 0.35) / 1.0));   // shaved toward the head

  /* ---- the bob: the Plumb's brass bob recut, point to the rear (y 0), the enamel band round its belly ---- */
  const B = L.bobLen, R = L.bobR;
  // brass point and lower body (the brass cell, u along)
  merge(g, lathe([[0.0006, 0], [0.004, 0.004], [0.010, 0.012], [0.019, 0.026], [0.029, 0.044], [0.038, 0.062], [0.0445, 0.079], [R, 0.090]],
    { sides: 16, rect: cell('brass'), uAlong: true }));
  // the white enamel band (the graduated cell's white third), a raised lip at each edge
  merge(g, lathe([[R, 0.090], [R + 0.0012, 0.0915], [R + 0.0012, 0.1045], [R, 0.106]],
    { sides: 16, rect: cell('graduated'), uAlong: true, uRange: [0.38, 0.62] }));
  // the shoulder up to the neck (cast bronze), the rivet ring sits on it
  merge(g, lathe([[R, 0.106], [0.0455, 0.113], [0.0405, 0.124], [0.032, 0.136], [0.024, 0.147], [0.0195, 0.156], [0.0188, B]],
    { sides: 16, rect: cell('bronzeCast'), uAlong: true }));
  /* ---- the ferrule and two of the four bronze bands ---- */
  merge(g, lathe([[0.0188, B], [0.0182, B + 0.050]], { sides: 12, rect: cell('bronzeCast'), uAlong: true }));
  const band = (y, h = 0.0065, w = 0.0034, base = r + 0.0034) => merge(g, lathe([[base, y - h], [base + w, y - h + 0.0012], [base + w, y + h - 0.0012], [base, y + h]],
    { sides: 14, rect: cell('bronzeCast'), uAlong: false }));
  band(B + 0.006, 0.0065, 0.0038, 0.0182);
  band(B + 0.044, 0.0065, 0.0038, 0.0182);

  /* ---- the haft ---- */
  const haft = (y0, y1, name, uR, rows = 1) => {
    const prof = [];
    for (let i = 0; i <= rows; i++) { const y = y0 + (y1 - y0) * (i / rows); prof.push([hr(y), y]); }
    merge(g, lathe(prof, { sides, rect: cell(name), uRange: uR }));
  };
  haft(B + 0.048, g1 - 0.075, 'pine', [0, 0.1], 1);
  haft(g1 + 0.075, g2 - 0.075, 'pine', [0.1, 0.55], 3);
  haft(g2 + 0.075, 1.0, 'pine', [0.55, 0.8], 1);
  haft(1.0, 1.255, 'graduated', [0, 1], 3);
  // dark leather wound over both hand places, a carmine whipping at each end
  const wrap = (cy, h = 0.075) => {
    const prof = [], rows = 12;
    for (let i = 0; i <= rows; i++) {
      const y = cy - h + (2 * h) * (i / rows);
      const bump = i === 0 || i === rows ? 0.0009 : (i % 2 ? 0.0030 : 0.0019);
      prof.push([hr(y) + bump, y]);
    }
    merge(g, lathe(prof, { sides, rect: cell('leatherDark'), uAlong: false }));
    for (const e of [cy - h - 0.006, cy + h]) {
      const lp = [];
      for (let i = 0; i <= 3; i++) lp.push([hr(e) + (i % 2 ? 0.0032 : 0.0018), e + 0.002 * i]);
      merge(g, lathe(lp, { sides, rect: cell('carmine'), uAlong: false }));
    }
  };
  wrap(g1); wrap(g2);

  /* ---- the head's strapping: four langets down the haft, the other two bronze bands, the socket ---- */
  const yl0 = 1.12, yl1 = 1.29;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    const rr = hr(1.2) + 0.0016;
    // a thin strap: a box along +Y laid on the haft's surface, turned to face out
    const strap = box([0, (yl0 + yl1) / 2, 0], [0.0042, (yl1 - yl0) / 2, 0.0013], cell('bronzeCast'));
    // taper the strap's lower end to a point and set it on the surface
    for (let i = 0; i < strap.pos.length; i += 3) {
      const y = strap.pos[i + 1], t = Math.max(0, Math.min(1, (y - yl0) / 0.03));
      strap.pos[i] *= 0.35 + 0.65 * t;
    }
    place(strap, [s, 0, -c], [0, 1, 0], [c, 0, s], [c * rr, 0, s * rr]);
    merge(g, strap);
    // a rivet head through each langet, two each
    for (const yy of [yl0 + 0.035, yl0 + 0.11]) {
      const rv = lathe([[0.0001, 0], [0.0030, 0.0005], [0.0026, 0.0018], [0.0001, 0.0026]], { sides: 6, rect: cell('brass') });
      place(rv, [0, 1, 0], [c, 0, s], [s, 0, -c], [c * (rr + 0.0012), yy, s * (rr + 0.0012)]);
      merge(g, rv);
    }
  }
  band(1.262, 0.0070, 0.0040, hr(1.262) + 0.0016);
  band(1.290, 0.0070, 0.0040, hr(1.290) + 0.0016);
  // the cast socket, up into the blade's midrib
  merge(g, lathe([[hr(1.296) + 0.0012, 1.296], [hr(1.3) + 0.0040, 1.300], [0.0150, 1.318], [0.0128, 1.345], [0.0104, 1.370], [0.0078, 1.392], [0.0048, 1.410]],
    { sides: 12, rect: cell('bronzeCast') }));
  // the brass stop-bar across the socket (the Plumb's line-bar): a flat bar with rounded ends, across X
  {
    const bar = lathe([[0.0001, -0.052], [0.0042, -0.050], [0.0058, -0.044], [0.0058, 0.044], [0.0042, 0.050], [0.0001, 0.052]], { sides: 8, rect: cell('brass') });
    place(bar, [0, -1, 0], [1, 0, 0], [0, 0, 1], [0, 1.312, 0]);
    // flatten it front to back (a bar, not a rod)
    for (let i = 0; i < bar.pos.length; i += 3) bar.pos[i + 2] *= 0.62;
    merge(g, bar);
  }

  /* ---- the leaf: a broad two-handed blade, midrib, ground bevel (the Shepherd's construction, heavier) ---- */
  const yb = 1.322, ln = L.blade;
  const stations = [0, 0.018, 0.045, 0.08, 0.115, 0.15, 0.185, 0.215, 0.235, 1];
  const prof = stations.map((f) => {
    const y = f === 1 ? ln : f;
    const wid = f === 1 ? 0 : (0.0085 + (L.bladeW - 0.0085) * Math.pow(Math.sin(Math.min(1, y / 0.085) * Math.PI / 2), 0.75)) * (1 - Math.pow(Math.max(0, (y - 0.075) / (ln - 0.075)), 1.7));
    return [wid, y];
  });
  const mid = 0.0102, bevel = 0.70;
  const bladeRect = cell('bronzeBlade');
  for (const s of [1, -1]) for (const f of [1, -1]) {
    const A = [], Bv = [], C = [], n1 = [], n2 = [];
    for (const [w, y] of prof) {
      const yy = yb + y;
      A.push([0, yy, f * mid * Math.pow(1 - y / ln * 0.86, 1.15)]);
      Bv.push([s * w * bevel, yy, f * 0.0030 * (1 - 0.55 * (y / ln))]);
      C.push([s * w, yy, 0]);
      n1.push(nrmz([s * 0.3, 0.03, f * 1]));
      n2.push(nrmz([s * 0.62, 0.05, f * 1]));
    }
    const strip = (P, Q, nn, v0, v1) => {
      const q = G();
      P.forEach((p, i) => {
        q.pos.push(...p, ...Q[i]); q.nrm.push(...nn[i], ...nn[i]);
        const u = prof[i][1] / ln;
        q.uv.push(bladeRect[0] + u * bladeRect[2], bladeRect[1] + v0 * bladeRect[3], bladeRect[0] + u * bladeRect[2], bladeRect[1] + v1 * bladeRect[3]);
      });
      for (let i = 0; i < P.length - 1; i++) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        if (s * f > 0) q.idx.push(a, b, c, b, d, c); else q.idx.push(a, c, b, b, c, d);
      }
      return q;
    };
    merge(g, strip(A, Bv, n1, 0.05, 0.62));
    merge(g, strip(Bv, C, n2, 0.66, 0.98));
  }
  return g;
}

/** The rivets round the bob's shoulder, placed (kept apart from the lathe above so each is a small dome on the surface). */
function bobRivets(cell) {
  const g = G();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8, c = Math.cos(a), s = Math.sin(a);
    const n = nrmz([c, 0.62, s]);
    const rv = lathe([[0.0001, 0], [0.0034, 0.0006], [0.0031, 0.0020], [0.0011, 0.0031], [0.0001, 0.0033]], { sides: 6, rect: cell('brass') });
    // the dome's +Y along the shoulder's outward normal
    const X = nrmz([-s, 0, c]), Z = nrmz([X[1] * n[2] - X[2] * n[1], X[2] * n[0] - X[0] * n[2], X[0] * n[1] - X[1] * n[0]]);
    place(rv, X, n, Z, [c * 0.0425, 0.1165, s * 0.0425]);
    merge(g, rv);
  }
  return g;
}

export async function build({ out = ROOT } = {}) {
  const T = weaponTrim();
  const cell = (n) => T.rect(n);
  const g = counterweightGeo(cell);
  merge(g, bobRivets(cell));
  const doc = new Document();
  const buf = doc.createBuffer();
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const nrm = new Float32Array(g.nrm);
  for (let i = 0; i < nrm.length; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
  const mat = doc.createMaterial('MI_Armory_Atlas').setMetallicFactor(1).setRoughnessFactor(1);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos)))
    .setAttribute('NORMAL', acc('VEC3', nrm))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(g.uv)))
    .setIndices(acc('SCALAR', new Uint32Array(g.idx)))
    .setMaterial(mat);
  const node = doc.createNode('lance-counterweight').setMesh(doc.createMesh('lance-counterweight').addPrimitive(prim));
  const L = CW;
  const sockets = { butt: [0, 0, 0], grip: [0, L.grip * L.length, 0], grip2: [0, L.grip2 * L.length, 0], stow: [0, L.length / 2, 0], tip: [0, L.length, 0], bob: [0, 0.098, 0] };
  for (const [s, p] of Object.entries(sockets)) node.addChild(doc.createNode(s).setTranslation(p));
  doc.createScene('scene').addChild(node);
  const tris = g.idx.length / 3;
  const res = await writeSkinned(doc, path.join(out, OUTPUTS[0]), {
    compress: false,
    provenance: { recipe: RECIPE, sources: ['armory-generated'], licence: 'project-original' },
    extras: { r5Weapon: { id: 'counterweight', class: 'lance', name: 'Counterweight Lance', length: L.length, blade: L.blade, buttCap: 'plumb-bob', madeFrom: 'plumb-bob', bronzeBands: 4, gripFrac: [L.grip, L.grip2], sockets: Object.keys(sockets), atlas: 'weapon', tris } },
  });
  return { ...(res || {}), tris };
}
