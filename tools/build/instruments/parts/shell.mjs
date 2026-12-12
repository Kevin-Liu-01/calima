/**
 * CALIMA — the Instruments' plated SHELL and SURVEY LEG (instruments, M2 wave 2 "the look"). Original work: no
 * third-party asset is read. Built on the shared hull kit (`./kit.mjs`, M1.4a) so the Tiller, the Sickle and the
 * Screed read as the same maker's work as the Plumb, the Peg and the Gauge:
 *
 *   loftShell(b, sections, opts)   a hull lofted along +Z through rounded cross-sections (a superellipse per section:
 *                                  half-width `w` at `ym`, belly `yb`, crown `yt`), cut into WHITE ENAMEL PLATES by
 *                                  seams round it (`seamsU`, turns from the crown) and across it (`seamsZ`); each plate
 *                                  has a turned-in lip, the GUNMETAL core shows in every seam, brass rivets run down
 *                                  each plate edge (2 cm domes), and the two ends close on enamel caps.
 *                                  Returns { at(u, z) -> { p, n } } on the outer skin (for fittings).
 *   surveyLeg(H, leg, opts)        one stilt leg in the family's parts: a gunmetal thigh under an enamel greave with brass
 *                                  bands, a gunmetal knee hub with brass axle bosses, an enamel or graduated shin
 *                                  (`staff`), a gunmetal piston to the ankle, a riveted brass-and-rubber disc foot.
 *                                  `H(bone)` returns the bone's bucket.
 *   skirtPlate(b, outline, M, o)   a flat riveted enamel plate with a brass foot strip (a dust skirt, a moldboard face).
 *
 * Space: metres, +Y up, +Z forward. Deterministic (no clocks, no Math.random).
 */
import { THREE, C, rivet, staff, gradTone } from './kit.mjs';
import { V, strut, ball, lathe, plate, rbox, at, basis, SURF, PALETTE_W } from '../../lib/hs.mjs';
import { DRESS } from '../gen-m3-art.mjs';

const sgnpow = (t, e) => Math.sign(t) * Math.pow(Math.abs(t), e);

/** Catmull-Rom over the sections' numeric fields at z (clamped at the ends). */
function sectionAt(S, z) {
  if (z <= S[0].z) return S[0];
  if (z >= S[S.length - 1].z) return S[S.length - 1];
  let i = 0;
  while (i < S.length - 2 && z > S[i + 1].z) i++;
  const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)];
  const t = (z - b.z) / (c.z - b.z), t2 = t * t, t3 = t2 * t;
  const cr = (k) => 0.5 * ((2 * b[k]) + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
  return { z, w: Math.max(0.01, cr('w')), yb: cr('yb'), ym: cr('ym'), yt: cr('yt'), n: b.n ?? 3 };
}

/** A point on the superellipse ring of section s at turn u (0 = crown, 0.25 = +x flank, 0.5 = keel). */
function ringPoint(s, u, inset = 0) {
  const th = u * Math.PI * 2, e = 2 / (s.n ?? 3);
  const sx = sgnpow(Math.sin(th), e), cy = sgnpow(Math.cos(th), e);
  const h = cy >= 0 ? (s.yt - s.ym) : (s.ym - s.yb);
  return new THREE.Vector3((s.w - inset) * sx, s.ym + (h - inset) * cy, s.z);
}

/**
 * Loft a plated shell. sections: [{ z, w, yb, ym, yt, n? }] in increasing z. opts:
 *   seamsU   plate seams round the hull, in turns from the crown (default [0.08, 0.2, 0.33, 0.5, 0.67, 0.8, 0.92])
 *   seamsZ   plate seams along it (z values strictly inside the first and last section)
 *   gap      seam width (m, 0.014); lip depth (m, 0.014); rivet every (m, 0.15; 0 = none), rivet inset (m, 0.028)
 *   uSteps   ring resolution per full turn (48); zStep max spacing along z (m, 0.12)
 *   tone     the plates' enamel (C.ENAMEL); coreTone (C.GUNMETAL); capSurf/capTone for the two end caps
 *   zMin, zMax  loft only this part of the run; caps [start, end] (default both)
 *   skip(u0, u1, z0, z1)  return true to leave a plate out (a hatch, a skirt's seat)
 *   plateTone(u0, u1, z0, z1)  a plate's tone (default `tone`)
 *   rivetSkip(p, u, z) return true to leave a rivet out
 *   edgeField  (M4 build-out 2) write the M3 kinds' edge field into the plates' uv0.x (0 in a plate's middle, 1 on its
 *              seam, `edgeIn` m in: 0.09): the game's wear (src/instruments/kinds/kiln/weathering.js) chips the enamel
 *              to the iron there. Off by default (a recipe that does not ask is unchanged)
 *   stiff      (M4 build-out 2 fix round) 0..1: lean each plate's normals toward its middle normal (stiff plates, not a
 *              padded bulge). 0 by default
 */
/**
 * (M4 build-out 3 fix round, the blind judge's fix 6: "every hull is clean flat white plastic ... vary the tone between
 * plates") one plate's white, picked by its place: the plates are fired and repaired at different times, so the run reads
 * as plates (a cool white, the line-up's white, a warm white, an older bone a step down), never one moulded shell.
 * Deterministic. For loftShell's `plateTone`.
 */
export const PLATE_WHITES = Object.freeze([0xefebe2, 0xe9e5db, 0xf3f0e8, 0xe2dccf, 0xece6d8]);
export function plateWhite(u0, z0) {
  const h = Math.abs(Math.sin(u0 * 91.7 + z0 * 37.3) * 43758.5453) % 1;
  return PLATE_WHITES[Math.floor(h * PLATE_WHITES.length) % PLATE_WHITES.length];
}

export function loftShell(b, sections, opts = {}) {
  const S = sections;
  // `zMin` / `zMax` loft only part of the run (a shell split between two bones at a seam); `caps` [start, end]
  const z0 = Math.max(S[0].z, opts.zMin ?? -Infinity), z1 = Math.min(S[S.length - 1].z, opts.zMax ?? Infinity);
  const caps = opts.caps ?? [true, true];
  const seamsU = (opts.seamsU ?? [0.08, 0.2, 0.33, 0.5, 0.67, 0.8, 0.92]).slice().sort((p, q) => p - q);
  const seamsZ = (opts.seamsZ ?? []).filter((z) => z > z0 && z < z1).sort((p, q) => p - q);
  const gap = opts.gap ?? 0.014, lip = opts.lip ?? 0.014, uSteps = opts.uSteps ?? 48, zStep = opts.zStep ?? 0.12;
  const tone = opts.tone ?? C.ENAMEL, coreTone = opts.coreTone ?? C.GUNMETAL;
  const every = opts.rivetEvery ?? 0.15, rin = opts.rivetInset ?? 0.028;
  const sec = (z) => sectionAt(S, z);

  // surface point and normal at (u, z): the normal from the parameter derivatives
  const P = (u, z, inset = 0) => ringPoint(sec(z), ((u % 1) + 1) % 1, inset);
  const N = (u, z) => {
    const du = 1e-3, dz = 1e-3;
    const a = P(u + du, z).sub(P(u - du, z));
    const zz0 = Math.max(z0, z - dz), zz1 = Math.min(z1, z + dz);
    const c = P(u, zz1).sub(P(u, zz0));
    const n = new THREE.Vector3().crossVectors(c, a).normalize();
    // the crown must face up: flip if the parametrisation turned it inward
    const s = sec(z), mid = new THREE.Vector3(0, s.ym, z);
    if (n.dot(P(u, z).sub(mid)) < 0) n.negate();
    return n;
  };

  // panel cells: between consecutive U seams (cyclic) and Z seams
  const uEdges = seamsU.length ? seamsU : [0];
  const zEdges = [z0, ...seamsZ, z1];
  const quad = (pos, nor, A, B, Cc, D, nA, nB, nC, nD, ef = null, e = null) => {
    // (A, D, B) and (B, D, C): counter-clockwise seen from outside for a grid running +u then +z
    if (ef) ef.push(e[0], e[3], e[1], e[1], e[3], e[2]);
    pos.push(A.x, A.y, A.z, D.x, D.y, D.z, B.x, B.y, B.z, B.x, B.y, B.z, D.x, D.y, D.z, Cc.x, Cc.y, Cc.z);
    nor.push(nA.x, nA.y, nA.z, nD.x, nD.y, nD.z, nB.x, nB.y, nB.z, nB.x, nB.y, nB.z, nD.x, nD.y, nD.z, nC.x, nC.y, nC.z);
  };
  const emit = (pos, nor, surf, t) => {
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    b.add(g, { surf, tone: t, wear: 0.35 });
    g.dispose();
  };

  // the gunmetal core under the seams (coarse)
  {
    const pos = [], nor = [];
    const nu = Math.max(12, Math.round(uSteps / 2)), nz = Math.max(2, Math.ceil((z1 - z0) / (zStep * 2)));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nu; i++) {
      const ua = i / nu, ub = (i + 1) / nu, za = z0 + (z1 - z0) * j / nz, zb = z0 + (z1 - z0) * (j + 1) / nz;
      const ins = lip * 0.9;
      quad(pos, nor, P(ua, za, ins), P(ub, za, ins), P(ub, zb, ins), P(ua, zb, ins), N(ua, za), N(ub, za), N(ub, zb), N(ua, zb));
    }
    emit(pos, nor, 'graphite', coreTone);
  }

  // the plates
  const plates = [];
  for (let zi = 0; zi < zEdges.length - 1; zi++) {
    for (let ui = 0; ui < uEdges.length; ui++) {
      const ua0 = uEdges[ui], ub0 = ui + 1 < uEdges.length ? uEdges[ui + 1] : uEdges[0] + 1;
      const za0 = zEdges[zi], zb0 = zEdges[zi + 1];
      if (opts.skip && opts.skip(ua0, ub0, za0, zb0)) continue;
      plates.push({ ua0, ub0, za0, zb0 });
    }
  }
  for (const pl of plates) {
    const { ua0, ub0, za0, zb0 } = pl;
    // the gap in turns at this plate's mean girth
    const sm = sec((za0 + zb0) / 2), girth = Math.PI * (sm.w + (sm.yt - sm.yb) / 2);
    const gu = (gap / 2) / Math.max(0.2, girth);
    const ua = ua0 + gu, ub = ub0 - gu;
    const za = za0 + (za0 > z0 || !caps[0] ? gap / 2 : 0), zb = zb0 - (zb0 < z1 || !caps[1] ? gap / 2 : 0);
    const nu = Math.max(2, Math.ceil((ub - ua) * uSteps)), nz = Math.max(1, Math.ceil((zb - za) / zStep));
    const pos = [], nor = [], ef = opts.edgeField ? [] : null, eIn = opts.edgeIn ?? 0.09;
    const grid = [];
    for (let j = 0; j <= nz; j++) {
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const u = ua + (ub - ua) * i / nu, z = za + (zb - za) * j / nz;
        const s2 = sec(z), g2 = Math.PI * (s2.w + (s2.yt - s2.yb) / 2);
        const e = 1 - Math.min(Math.min(u - ua, ub - u) * g2, Math.min(z - za, zb - z)) / eIn;
        row.push({ p: P(u, z), n: N(u, z), u, z, e: Math.max(0, Math.min(1, e)) });
      }
      grid.push(row);
    }
    // (M4 build-out 2 fix round) `stiff`: each vertex normal leans that share toward the plate's own middle normal, so a
    // plate shades as a stiff sheet with a light step at its seam, not one soft padded bulge
    if (opts.stiff > 0) {
      const nc = N((ua + ub) / 2, (za + zb) / 2);
      for (const row of grid) for (const q of row) q.n = q.n.clone().lerp(nc, opts.stiff).normalize();
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nu; i++) {
      const A = grid[j][i], B = grid[j][i + 1], Cc = grid[j + 1][i + 1], D = grid[j + 1][i];
      quad(pos, nor, A.p, B.p, Cc.p, D.p, A.n, B.n, Cc.n, D.n, ef, [A.e, B.e, Cc.e, D.e]);
    }
    // the lip: each edge turns in by `lip` (the plate's thickness at the seam)
    const edge = (pts) => {
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], c = pts[k + 1];
        const ai = a.p.clone().addScaledVector(a.n, -lip), ci = c.p.clone().addScaledVector(c.n, -lip);
        const t = c.p.clone().sub(a.p).normalize();
        const out = new THREE.Vector3().crossVectors(t, a.n).normalize();
        quad(pos, nor, a.p, c.p, ci, ai, out, out, out, out, ef, [1, 1, 1, 1]);
      }
    };
    const bottom = grid[0], top = grid[nz];
    edge(bottom.slice().reverse()); edge(top);
    edge(grid.map((r) => r[0])); edge(grid.map((r) => r[nu]).reverse());
    const t = opts.plateTone ? opts.plateTone(ua0, ub0, za0, zb0) : tone;
    const mk = b.pos.length / 3;
    emit(pos, nor, 'glaze', t);
    if (ef) for (let i = 0; i < ef.length; i++) b.uv[(mk + i) * 2] = (SURF.glaze.slot + 0.5 + 0.4 * ef[i]) / PALETTE_W;
    // rivets down the plate's edges, inset from them
    if (every > 0) {
      const lenZ = zb - za;
      const nzr = Math.max(1, Math.round(lenZ / every));
      for (const uu of [ua + rin / Math.max(0.2, girth), ub - rin / Math.max(0.2, girth)]) {
        for (let k = 0; k <= nzr; k++) {
          const z = za + rin + (lenZ - 2 * rin) * k / nzr;
          const p = P(uu, z), n = N(uu, z);
          if (opts.rivetSkip && opts.rivetSkip(p, uu, z)) continue;
          rivet(b, p, n, 0.01);
        }
      }
      for (const zz of [za + rin, zb - rin]) {
        const s = sec(zz), g2 = Math.PI * (s.w + (s.yt - s.yb) / 2);
        const nur = Math.max(1, Math.round((ub - ua) * g2 / every));
        for (let k = 1; k < nur; k++) {
          const uu = ua + (ub - ua) * k / nur, p = P(uu, zz), n = N(uu, zz);
          if (opts.rivetSkip && opts.rivetSkip(p, uu, zz)) continue;
          rivet(b, p, n, 0.01);
        }
      }
    }
  }

  // the end caps: a domed enamel cap on each end
  for (const [z, dir, on] of [[z0, -1, caps[0]], [z1, 1, caps[1]]]) {
    if (!on) continue;
    const s = sec(z), nu = uSteps;
    const pos = [], nor = [];
    const c = new THREE.Vector3(0, s.ym, z + dir * (opts.capBulge ?? 0.04));
    const nc = new THREE.Vector3(0, 0, dir);
    for (let i = 0; i < nu; i++) {
      const a = P(i / nu, z, lip * 0.5), bb = P((i + 1) / nu, z, lip * 0.5);
      if (dir > 0) pos.push(c.x, c.y, c.z, bb.x, bb.y, bb.z, a.x, a.y, a.z);
      else pos.push(c.x, c.y, c.z, a.x, a.y, a.z, bb.x, bb.y, bb.z);
      for (let k = 0; k < 3; k++) nor.push(nc.x, nc.y, nc.z);
    }
    emit(pos, nor, opts.capSurf ?? 'glaze', opts.capTone ?? tone);
  }

  return {
    at: (u, z) => ({ p: P(u, z), n: N(u, z) }),
    section: sec,
    plates: plates.length,
  };
}

/**
 * One survey stilt leg. leg: { id, hip, knee, ankle, s (side sign), zs (row sign) }; H(bone) gives a bucket.
 * opts: { thighR, shinR, shin: 'staff' | 'enamel', greave: true, pad: radius, padSegs, boss: hip-boss bone or null }
 */
export function surveyLeg(H, Lg, opts = {}) {
  const thigh = `${Lg.id}_thigh`, shin = `${Lg.id}_shin`, foot = `${Lg.id}_foot`;
  const tr = opts.thighR ?? 0.055, sr = opts.shinR ?? 0.045, padR = opts.pad ?? 0.13;
  const P = (r, h, surf, tone) => ({ r, h, surf, tone });
  // the hip: a brass gimbal boss on the body (the leg's own ball rides the thigh)
  if (opts.boss) {
    // a brass gimbal saddle on the body: a block with a fore-aft pivot pin (no round face toward the lens: a disc
    // boss on a flank reads as a porthole, an eye)
    const out = new THREE.Vector3(Lg.s, 0, 0);
    rbox(H(opts.boss), Lg.hip.clone().addScaledVector(out, -0.07), [0.1, tr * 2.6, tr * 3.2], 0.012, { surf: 'bronze', tone: C.BRASS, wear: 0.6, segs: 1 });
    strut(H(opts.boss), Lg.hip.clone().add(new THREE.Vector3(0, 0, -tr * 1.9)), Lg.hip.clone().add(new THREE.Vector3(0, 0, tr * 1.9)), tr * 0.55, tr * 0.55, { surf: 'graphite', tone: C.GUNMETAL, sides: 8 });
  }
  ball(H(thigh), Lg.hip, tr * 1.35, { surf: 'graphite', tone: C.GUNMETAL, w: 12, h: 8 });
  strut(H(thigh), Lg.hip, Lg.knee, tr, tr * 0.88, { surf: 'graphite', tone: C.GUNMETAL, sides: 10 });
  if (opts.greave !== false) {
    strut(H(thigh), Lg.hip.clone().lerp(Lg.knee, 0.16), Lg.hip.clone().lerp(Lg.knee, 0.8), tr * 1.38, tr * 1.15, { surf: 'glaze', tone: C.ENAMEL, sides: 10, wear: 0.4 });
    const td = Lg.knee.clone().sub(Lg.hip).normalize();
    for (const f of [0.2, 0.76]) {
      const c = Lg.hip.clone().lerp(Lg.knee, f);
      strut(H(thigh), c.clone().addScaledVector(td, -0.012), c.clone().addScaledVector(td, 0.012), tr * 1.5, tr * 1.5, { surf: 'bronze', tone: C.BRASS, sides: 12, wear: 0.6 });
    }
  }
  // the knee hub: gunmetal, brass axle bosses each side, two rivets
  const axle = new THREE.Vector3().crossVectors(Lg.knee.clone().sub(Lg.hip), Lg.ankle.clone().sub(Lg.knee)).normalize();
  if (axle.x * Lg.s < 0) axle.negate();
  ball(H(thigh), Lg.knee, tr * 1.25, { surf: 'graphite', tone: C.GUNMETAL, w: 12, h: 8 });
  strut(H(thigh), Lg.knee.clone().addScaledVector(axle, -tr * 1.35), Lg.knee.clone().addScaledVector(axle, tr * 1.35), tr * 0.95, tr * 0.95, { surf: 'bronze', tone: C.BRASS, sides: 12, wear: 0.6 });
  for (const e of [1, -1]) rivet(H(thigh), Lg.knee.clone().addScaledVector(axle, e * tr * 1.36), axle.clone().multiplyScalar(e), 0.01);
  // the shin
  const sd = Lg.ankle.clone().sub(Lg.knee).normalize();
  const s0 = Lg.knee.clone().addScaledVector(sd, tr * 0.9), s1 = Lg.knee.clone().addScaledVector(sd, tr * 0.9 + 0.1);
  strut(H(shin), s0, s1, sr * 1.3, sr * 1.3, { surf: 'rubber', tone: C.GRAPH, sides: 12 });
  strut(H(shin), s1.clone().addScaledVector(sd, -0.012), s1.clone().addScaledVector(sd, 0.014), sr * 1.45, sr * 1.45, { surf: 'bronze', tone: C.BRASS, sides: 12, wear: 0.6 });
  const shinLen = Lg.ankle.distanceTo(s1);
  const sEnd = Lg.ankle.clone().addScaledVector(sd, -Math.min(0.34, shinLen * 0.28));
  if (opts.shin === 'staff') staff(H(shin), s1.clone().addScaledVector(sd, 0.012), sEnd, sr, sr * 0.82, { sides: 8, face: new THREE.Vector3(Lg.s, 0, Lg.zs ?? 0).normalize() });
  else {
    strut(H(shin), s1.clone().addScaledVector(sd, 0.012), sEnd, sr, sr * 0.84, { surf: 'glaze', tone: C.ENAMEL, sides: 10, wear: 0.4 });
    // a vermilion graduation band at mid-shin (flat ink; brass when the recipe asks: kit.mjs gradTone)
    const m = s1.clone().lerp(sEnd, 0.5);
    strut(H(shin), m.clone().addScaledVector(sd, -0.012), m.clone().addScaledVector(sd, 0.012), sr * 0.93 + 0.002, sr * 0.92 + 0.002, { ...gradTone(), sides: 10, wear: 0.2 });
  }
  strut(H(shin), sEnd, Lg.ankle, sr * 0.72, sr * 0.62, { surf: 'graphite', tone: C.CHROME, sides: 8 });
  strut(H(shin), sEnd.clone().addScaledVector(sd, -0.014), sEnd.clone().addScaledVector(sd, 0.02), sr * 1.05, sr * 1.05, { surf: 'bronze', tone: C.BRASS, sides: 10, wear: 0.6 });
  // the foot: a ball joint, a riveted disc pad
  ball(H(foot), Lg.ankle, sr * 0.95, { surf: 'graphite', tone: C.GUNMETAL, w: 10, h: 6 });
  const pad = V(Lg.ankle.x, 0, Lg.ankle.z);
  if (mass) {
    // the tripod foot: a gunmetal hub over a small rubber sole, three gunmetal claws arched up and down to the ground
    // (fore, aft and inboard) with brass knuckles; the plant point (the ankle over the pad) unchanged, and no claw
    // reaches past the old disc's radius fore, aft or outboard, so the footprint and the design box stay
    lathe(H(foot), [P(0, 0, 'rubber', C.RUBBER), P(padR * 0.62, 0, 'rubber', C.RUBBER), P(padR * 0.66, padR * 0.2, 'graphite', C.GUNMETAL), P(padR * 0.5, padR * 0.55, 'graphite', C.GUNMETAL), P(0, padR * 0.62, 'graphite', C.GUNMETAL)],
      at(pad.x, pad.y, pad.z), { segs: 10, wear: 0.6 });
    for (const [dd, reach] of [[V(0, 0, 1), 1.0], [V(0, 0, -1), 1.0], [V(-Lg.s, 0, 0), 1.7]]) {
      const a0 = pad.clone().addScaledVector(dd, padR * 0.3).add(V(0, padR * 0.5, 0));
      const a1 = pad.clone().addScaledVector(dd, padR * reach * 0.62).add(V(0, padR * 0.85, 0));
      const a2 = pad.clone().addScaledVector(dd, padR * reach - sr * 0.2).add(V(0, sr * 0.2, 0));
      strut(H(foot), a0, a1, sr * 0.42, sr * 0.36, { ...IRON, sides: 6 });
      strut(H(foot), a1, a2, sr * 0.36, sr * 0.18, { ...IRON, sides: 6 });
      ball(H(foot), a1, sr * 0.4, { ...BRASS, w: 6, h: 4 });
    }
    strut(H(foot), Lg.ankle, V(pad.x, padR * 0.55, pad.z), sr * 0.48, sr * 0.55, { ...IRON, sides: 8 });
    return { axle, sd };
  }
  lathe(H(foot), [P(0, 0, 'rubber', C.RUBBER), P(padR, 0, 'rubber', C.RUBBER), P(padR * 1.04, padR * 0.16, 'bronze', C.BRASS), P(padR * 0.72, padR * 0.44, 'bronze', C.BRASS), P(padR * 0.32, padR * 0.6, 'graphite', C.GUNMETAL), P(0, padR * 0.62, 'graphite', C.GUNMETAL)],
    at(pad.x, pad.y, pad.z), { segs: opts.padSegs ?? 16, wear: 0.6 });
  const rr = padR * 0.82;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rivet(H(foot), V(pad.x + Math.sin(a) * rr, padR * 0.3, pad.z + Math.cos(a) * rr), V(Math.sin(a), 0.6, Math.cos(a)).normalize(), 0.01);
  }
  strut(H(foot), Lg.ankle, V(pad.x, padR * 0.55, pad.z), sr * 0.7, sr * 0.75, { surf: 'graphite', tone: C.GUNMETAL, sides: 8 });
  return { axle, sd };
}

/**
 * A flat enamel plate (outline in the plate's local XY, metres) placed by `M` (local +Z out of the plate), `d` thick,
 * a brass strip along its lowest edge (`foot`: true), rivets every `every` m inside its top edge.
 */
export function skirtPlate(b, outline, M, { d = 0.03, foot = true, every = 0.16, tone = C.ENAMEL, inset = 0.035, rows = 2, surf = 'glaze' } = {}) {
  plate(b, outline, d, 0.006, M, { surf, tone, wear: 0.45 });
  const xs = outline.map((q) => q[0]), ys = outline.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const out = new THREE.Vector3(0, 0, 1).transformDirection(M);
  const loc = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M);
  if (foot) strut(b, loc(x0 + 0.01, y0 + 0.012, 0), loc(x1 - 0.01, y0 + 0.012, 0), d * 0.75, d * 0.75, { surf: 'bronze', tone: C.BRASS, sides: 8, wear: 0.6 });
  if (every > 0) {
    const n = Math.max(1, Math.round((x1 - x0 - 2 * inset) / every));
    for (let k = 0; k <= n; k++) {
      const x = x0 + inset + (x1 - x0 - 2 * inset) * k / n;
      rivet(b, loc(x, y1 - inset, d / 2), out, 0.01);
      if (rows > 1) rivet(b, loc(x, y0 + inset + 0.03, d / 2), out, 0.01);
    }
  }
}

/* ------------------------------------------------------------------ */
/* M4 build-out 2: the jointed frame (the binding line-up's legs)       */
/* ------------------------------------------------------------------ */
const IRON = { surf: 'graphite', tone: C.GUNMETAL, wear: 0.3 };
const BRASS = { surf: 'bronze', tone: C.BRASS, wear: 0.6 };

/**
 * One limb of the line-up's jointed frames, A -> B, radius `r` (the M3 kinds' `limb`, gen-m3-art.mjs, turned so its
 * guard faces any side): a dark gunmetal bar; a pin across each end (`ends`) with brass caps; one or two hydraulic
 * actuators beside it (a gunmetal barrel, a bright rod, a brass gland), both ends on the same bone so a walk never
 * pulls them apart; and a white-enamel GUARD shell over the bar's `out` side, `span` rad round, outlined by a brass
 * bead and riveted, its vertices carrying the edge field (the wear chips it to the iron along its rims).
 */
export function frameLimb(b, A, B, r, { out, guard = true, pistons = 2, ends = [true, true], span = 2.6, tone = C.ENAMEL, guardFrom = 0.14, guardTo = 0.84, rivets = true } = {}) {
  const { edges, bead } = DRESS;
  const d = B.clone().sub(A), L = d.length(); d.normalize();
  const fwd = out.clone().addScaledVector(d, -out.dot(d)).normalize();
  const side = new THREE.Vector3().crossVectors(d, fwd).normalize();
  strut(b, A, B, r * 0.62, r * 0.56, { ...IRON, sides: 10 });
  [A, B].forEach((q, i) => {
    if (!ends[i]) return;
    strut(b, q.clone().addScaledVector(side, -r * 1.1), q.clone().addScaledVector(side, r * 1.1), r * 0.92, r * 0.92, { ...IRON, sides: 14 });
    for (const s of [-1, 1]) strut(b, q.clone().addScaledVector(side, s * r * 1.1), q.clone().addScaledVector(side, s * r * 1.28), r * 0.62, r * 0.5, { ...BRASS, sides: 12 });
  });
  // the actuators sit behind the bar (away from the guard), one each side when there are two
  for (const s of pistons > 1 ? [-1, 1] : [1]) {
    const o = side.clone().multiplyScalar(s * r * 0.82).addScaledVector(fwd, -r * 0.42);
    const P0 = A.clone().addScaledVector(d, L * 0.1).add(o), P1 = A.clone().addScaledVector(d, L * 0.56).add(o), P2 = A.clone().addScaledVector(d, L * 0.9).add(o);
    strut(b, P0, P1, r * 0.27, r * 0.27, { ...IRON, sides: 8 });
    strut(b, P1, P2, r * 0.15, r * 0.15, { surf: 'chrome', tone: C.CHROME, sides: 6, wear: 0.2 });
    strut(b, P1.clone().addScaledVector(d, -0.012), P1.clone().addScaledVector(d, 0.016), r * 0.33, r * 0.33, { ...BRASS, sides: 8 });
    for (const q of [P0, P2]) strut(b, q, q.clone().addScaledVector(o, -0.8), r * 0.12, r * 0.12, { ...IRON, sides: 5 });
  }
  if (!guard) return;
  const y0 = L * guardFrom, y1 = L * guardTo, R0 = r * 1.16, R1 = r * 1.0, N = 6;
  const z = new THREE.Vector3().crossVectors(side, d);
  const Mg = basis(side, d, z, A);
  const zf = z.dot(fwd) > 0 ? 0 : Math.PI;
  const mk = b.mark(), ym = (y0 + y1) / 2;
  const Gp = (rr, y) => ({ r: rr, h: y, surf: 'glaze', tone });
  const opt = { segs: N, phiStart: zf - span / 2, phiLength: span, wear: 0.45, crease: 50 };
  lathe(b, [Gp(R0 * 0.94, y0), Gp(R0, y0 + L * 0.05), Gp(R0 * 1.02, ym), Gp(R1, y1 - L * 0.04), Gp(R1 * 0.92, y1)], Mg, opt);
  const I = Mg.clone().invert(), q = V(0, 0, 0);
  edges(b, mk, (pt) => { q.copy(pt).applyMatrix4(I); const a = Math.abs(Math.atan2(Math.sin(Math.atan2(q.x, q.z) - zf), Math.cos(Math.atan2(q.x, q.z) - zf))); return 1 - Math.min((span / 2 - a) * r, q.y - y0, y1 - q.y) / Math.max(0.05, r * 0.7); });
  const G = (rr, y) => ({ r: rr, h: y, surf: 'graphite', tone: C.GUNMETAL });
  lathe(b, [G(R1 * 0.9, y1), G(R1 * 0.96, y1 - L * 0.04), G(R0 * 0.97, ym), G(R0 * 0.9, y0)], Mg, { ...opt, wear: 0.2 });
  const rim = (y, rr) => { const pts = []; for (let i = 0; i <= N; i++) { const a = zf - span / 2 + (i / N) * span; pts.push(V(Math.sin(a) * rr, y, Math.cos(a) * rr).applyMatrix4(Mg)); } return pts; };
  const br = Math.max(0.007, Math.min(0.012, r * 0.12));
  bead(b, rim(y0, R0 * 0.94), br); bead(b, rim(y1, R1 * 0.92), br);
  for (const s of [-1, 1]) { const a = zf + s * span / 2; bead(b, [[y0, R0 * 0.94], [ym, R0 * 1.02], [y1, R1 * 0.92]].map(([y, rr]) => V(Math.sin(a) * rr, y, Math.cos(a) * rr).applyMatrix4(Mg)), br); }
  if (rivets) for (const y of [y0 + 0.045, y1 - 0.045]) for (const s of [-1, 1]) { const a = zf + s * span * 0.34; rivet(b, V(Math.sin(a) * R0, y, Math.cos(a) * R0).applyMatrix4(Mg), V(Math.sin(a), 0, Math.cos(a)).transformDirection(Mg), 0.01); }
}

/**
 * One stilt leg in the line-up's jointed-frame language (M4 build-out 2; `surveyLeg`'s bones, joints and foot, so a
 * gait reads it unchanged): a brass hip saddle, a gunmetal hip ball, the thigh and the shin as `frameLimb`s (gunmetal
 * bars, actuators, enamel guards facing out of the body with brass rims), a big gunmetal knee hub with brass axle
 * bosses, a bright piston to the ankle, the riveted disc foot. opts: { thighR, shinR, pad, padSegs, boss, out, tone }.
 */
export function jointedLeg(H, Lg, opts = {}) {
  const thigh = `${Lg.id}_thigh`, shin = `${Lg.id}_shin`, foot = `${Lg.id}_foot`;
  // `mass` (M4 build-out 3 fix round, the blind judge's fix 5: "the legs are thin pins with knobs and mushroom feet ...
  // the sheet's legs are the main mass"): the thigh 1.35x thicker over a gunmetal spindle (a dark muscle behind its
  // enamel guard), dark flanged knee caps on the axle, and a three-clawed tripod foot in place of the disc pad. Off by
  // default: a recipe that does not ask builds as before
  const mass = !!opts.mass;
  // tr: the knee's hub, axle and caps (unchanged, so the design box and the footprint stay); tt: the thigh itself
  const tr = opts.thighR ?? 0.075, tt = tr * (mass ? 1.35 : 1), sr = opts.shinR ?? 0.065, padR = opts.pad ?? 0.13;
  const P = (r, h, surf, tone) => ({ r, h, surf, tone });
  const out = (opts.out || new THREE.Vector3(Lg.s, 0, 0.45 * (Lg.zs ?? 0))).clone().normalize();
  if (opts.boss) {
    const o = new THREE.Vector3(Lg.s, 0, 0);
    rbox(H(opts.boss), Lg.hip.clone().addScaledVector(o, -0.07), [0.12, tr * 2.4, tr * 3.0], 0.012, { ...BRASS, segs: 1 });
    strut(H(opts.boss), Lg.hip.clone().add(new THREE.Vector3(0, 0, -tr * 1.8)), Lg.hip.clone().add(new THREE.Vector3(0, 0, tr * 1.8)), tr * 0.55, tr * 0.55, { ...IRON, sides: 8 });
  }
  ball(H(thigh), Lg.hip, tt * 1.05, { ...IRON, w: 12, h: 8 });
  frameLimb(H(thigh), Lg.hip, Lg.knee, tt, { out, ends: [false, false], pistons: 2, tone: opts.tone, guardFrom: 0.2, guardTo: 0.86 });
  if (mass) {
    // the spindle: gunmetal, widest a third of the way down, just inside the guard (R0 = 1.16 tr), so the guard stands
    // proud on the outer face and the dark mass shows behind and inside it
    const dT = Lg.knee.clone().sub(Lg.hip), LT = dT.length(); dT.normalize();
    const Ms = new THREE.Matrix4().compose(Lg.hip, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dT), V(1, 1, 1));
    lathe(H(thigh), [P(tt * 0.7, LT * 0.04, 'graphite', C.GUNMETAL), P(tt * 1.0, LT * 0.12, 'graphite', C.GUNMETAL), P(tt * 1.1, LT * 0.32, 'graphite', C.GUNMETAL),
      P(tt * 0.98, LT * 0.62, 'graphite', C.GUNMETAL), P(tt * 0.72, LT * 0.86, 'graphite', C.GUNMETAL), P(tt * 0.6, LT * 0.92, 'graphite', C.GUNMETAL)], Ms, { segs: 8, wear: 0.3, crease: 40 });
  }
  // the knee hub: a big gunmetal ball, a brass axle through it, rivets on its bosses
  const axle = new THREE.Vector3().crossVectors(Lg.knee.clone().sub(Lg.hip), Lg.ankle.clone().sub(Lg.knee)).normalize();
  if (axle.x * Lg.s < 0) axle.negate();
  ball(H(thigh), Lg.knee, tr * 1.3, { ...IRON, w: 14, h: 10 });
  strut(H(thigh), Lg.knee.clone().addScaledVector(axle, -tr * 1.45), Lg.knee.clone().addScaledVector(axle, tr * 1.45), tr * 0.9, tr * 0.9, { ...BRASS, sides: 14 });
  for (const e of [1, -1]) rivet(H(thigh), Lg.knee.clone().addScaledVector(axle, e * tr * 1.46), axle.clone().multiplyScalar(e), 0.012);
  if (mass) {
    // a dark flanged knee cap on the hub's outboard face (the axle points outboard), a brass lip on it: the joint
    // reads as a machined knuckle
    for (const e of [1]) {
      const Mk = new THREE.Matrix4().compose(Lg.knee.clone().addScaledVector(axle, e * tr * 0.95), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axle.clone().multiplyScalar(e)), V(1, 1, 1));
      lathe(H(thigh), [P(tr * 0.8, 0, 'graphite', C.GUNMETAL), P(tr * 1.22, tr * 0.06, 'graphite', C.GUNMETAL), P(tr * 1.28, tr * 0.18, 'bronze', C.BRASS), P(tr * 1.12, tr * 0.3, 'graphite', C.GUNMETAL), P(tr * 0.92, tr * 0.34, 'graphite', C.GUNMETAL)],
        Mk, { segs: 10, wear: 0.45, crease: 40 });
    }
  }
  const sd = Lg.ankle.clone().sub(Lg.knee).normalize();
  const shinLen = Lg.ankle.distanceTo(Lg.knee);
  const s0 = Lg.knee.clone().addScaledVector(sd, tr * 1.1);
  const sEnd = Lg.ankle.clone().addScaledVector(sd, -Math.min(0.36, shinLen * 0.2));
  frameLimb(H(shin), s0, sEnd, sr, { out, ends: [false, true], pistons: 1, tone: opts.tone, guardFrom: 0.05, guardTo: 0.55, span: 2.2 });
  strut(H(shin), sEnd, Lg.ankle, sr * 0.42, sr * 0.36, { surf: 'chrome', tone: C.CHROME, sides: 8, wear: 0.2 });
  strut(H(shin), sEnd.clone().addScaledVector(sd, 0.02), sEnd.clone().addScaledVector(sd, 0.06), sr * 0.6, sr * 0.5, { ...BRASS, sides: 10 });
  ball(H(foot), Lg.ankle, sr * 0.62, { ...IRON, w: 10, h: 6 });
  const pad = V(Lg.ankle.x, 0, Lg.ankle.z);
  if (mass) {
    // the tripod foot: a gunmetal hub over a small rubber sole, three gunmetal claws arched up and down to the ground
    // (fore, aft and inboard) with brass knuckles; the plant point (the ankle over the pad) unchanged, and no claw
    // reaches past the old disc's radius fore, aft or outboard, so the footprint and the design box stay
    lathe(H(foot), [P(0, 0, 'rubber', C.RUBBER), P(padR * 0.62, 0, 'rubber', C.RUBBER), P(padR * 0.66, padR * 0.2, 'graphite', C.GUNMETAL), P(padR * 0.5, padR * 0.55, 'graphite', C.GUNMETAL), P(0, padR * 0.62, 'graphite', C.GUNMETAL)],
      at(pad.x, pad.y, pad.z), { segs: 10, wear: 0.6 });
    for (const [dd, reach] of [[V(0, 0, 1), 1.0], [V(0, 0, -1), 1.0], [V(-Lg.s, 0, 0), 1.7]]) {
      const a0 = pad.clone().addScaledVector(dd, padR * 0.3).add(V(0, padR * 0.5, 0));
      const a1 = pad.clone().addScaledVector(dd, padR * reach * 0.62).add(V(0, padR * 0.85, 0));
      const a2 = pad.clone().addScaledVector(dd, padR * reach - sr * 0.2).add(V(0, sr * 0.2, 0));
      strut(H(foot), a0, a1, sr * 0.42, sr * 0.36, { ...IRON, sides: 6 });
      strut(H(foot), a1, a2, sr * 0.36, sr * 0.18, { ...IRON, sides: 6 });
      ball(H(foot), a1, sr * 0.4, { ...BRASS, w: 6, h: 4 });
    }
    strut(H(foot), Lg.ankle, V(pad.x, padR * 0.55, pad.z), sr * 0.48, sr * 0.55, { ...IRON, sides: 8 });
    return { axle, sd };
  }
  lathe(H(foot), [P(0, 0, 'rubber', C.RUBBER), P(padR, 0, 'rubber', C.RUBBER), P(padR * 1.04, padR * 0.16, 'bronze', C.BRASS), P(padR * 0.72, padR * 0.44, 'graphite', C.GUNMETAL), P(padR * 0.32, padR * 0.6, 'graphite', C.GUNMETAL), P(0, padR * 0.62, 'graphite', C.GUNMETAL)],
    at(pad.x, pad.y, pad.z), { segs: opts.padSegs ?? 14, wear: 0.6 });
  const rr = padR * 0.82;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rivet(H(foot), V(pad.x + Math.sin(a) * rr, padR * 0.3, pad.z + Math.cos(a) * rr), V(Math.sin(a), 0.6, Math.cos(a)).normalize(), 0.012);
  }
  strut(H(foot), Lg.ankle, V(pad.x, padR * 0.55, pad.z), sr * 0.48, sr * 0.55, { ...IRON, sides: 8 });
  return { axle, sd };
}

/**
 * (M4 build-out 3, R-M4-99: the binding line-up's outline, "the legs hang from a raised hip housing, not bolted to the
 * sides") A HIP YOKE across a hull at `z`: a gunmetal box beam at `y` under a white enamel cap with brass beads and a
 * rivet course, carried on an A-frame pylon at each shoulder (two raked gunmetal struts from the skin and an enamel
 * gusset between them), ending in a turned HIP HOUSING at each side (gunmetal root, enamel cowl, brass lip) whose mouth
 * holds the hip ball at x +-hipX. `foot(s, dz)` gives the skin point (and normal) a pylon strut stands on: { p, n }.
 * Optional brass spike finials on the housings. The gen-tiller.mjs yokes, as a part. Returns the beam's top y.
 */
export function hipYoke(B, { z, y, hipX, hipY = y - 0.04, foot, tone = C.ENAMEL, beamH = 0.1, beamD = 0.11, housingR = 0.12, pylonDz = 0.14, finial = 0, finialH = 0.26, beam = true, cowlTone = null }) {
  const P = (r, h, surf, t) => ({ r, h, surf, tone: t });
  const xi = hipX - housingR * 1.6;
  // `beam` false (M4 build-out 3 fix round, the blind judge's fix 3: the beam across the top read as a bed frame or a
  // table): no beam spans the body; each housing stands on its own pylon with a gunmetal knuckle where they meet
  if (beam) {
    rbox(B, V(0, y, z), [2 * xi + 0.04, beamH, beamD], Math.min(0.025, beamH * 0.22), { ...IRON, wear: 0.2 });
    rbox(B, V(0, y + beamH * 0.62, z), [2 * xi - 0.06, beamH * 0.3, beamD * 1.38], 0.01, { surf: 'glaze', tone, wear: 0.4 });
    for (const e of [1, -1]) strut(B, V(-xi + 0.05, y + beamH * 0.62, z + e * beamD * 0.7), V(xi - 0.05, y + beamH * 0.62, z + e * beamD * 0.7), 0.008, 0.008, { ...BRASS, sides: 6 });
    for (let k = -1; k <= 1; k++) rivet(B, V(k * xi * 0.5, y + beamH * 0.78, z), V(0, 1, 0), 0.01);
  }
  for (const s of [1, -1]) {
    const top = V(s * (xi - 0.05), y - beamH * 0.4, z);
    const feet = [-pylonDz, pylonDz].map((dz) => { const q = foot(s, dz); return q.p.clone().addScaledVector(q.n, -0.015); });
    for (const f of feet) strut(B, f, top.clone().add(V(0, 0, (f.z - z) * 0.25)), housingR * 0.24, housingR * 0.2, { ...IRON, sides: 8 });
    const fm = feet[0].clone().add(feet[1]).multiplyScalar(0.5), up = top.clone().sub(fm), h = up.length(); up.normalize();
    const nx = new THREE.Vector3().crossVectors(V(0, 0, 1), up).normalize();
    if (h > 0.12) {
      const wb = pylonDz * 0.85, wt = housingR * 0.45;
      plate(B, [[-wb, 0.03], [wb, 0.03], [wt, h - 0.04], [-wt, h - 0.04]], 0.018, 0.005, basis(V(0, 0, 1), up, nx, fm), { surf: 'glaze', tone, wear: 0.45 });
      rivet(B, fm.clone().addScaledVector(up, h * 0.45).addScaledVector(nx, s * 0.012), nx.clone().multiplyScalar(s), 0.009);
    }
    if (!beam) ball(B, top.clone().add(V(-s * housingR * 0.15, -housingR * 0.1, 0)), housingR * 0.75, { ...IRON, w: 12, h: 8 });
    const x0 = s * (xi - housingR * 0.8), reach = Math.abs(hipX) - Math.abs(x0) - housingR * 0.2;
    const M = basis(V(0, s, 0), V(s, 0, 0), V(0, 0, -1), V(x0, hipY, z));
    const R = housingR;
    // `cowlTone` (fix round, fix 6): a gunmetal cowl ('graphite'); null keeps the enamel `tone`
    const cs = cowlTone == null ? 'glaze' : 'graphite', ct = cowlTone ?? tone;
    lathe(B, [P(0, -0.02, 'graphite', C.GUNMETAL), P(R * 0.8, -0.02, 'graphite', C.GUNMETAL), P(R, R * 0.25, 'graphite', C.GUNMETAL), P(R * 1.1, R * 0.5, cs, ct),
      P(R * 1.13, reach * 0.62, cs, ct), P(R * 1.03, reach * 0.8, 'bronze', C.BRASS), P(R * 0.9, reach, 'bronze', C.BRASS), P(R * 0.66, reach + 0.01, 'graphite', C.GUNMETAL), P(R * 0.4, reach + 0.01, 'graphite', C.GUNMETAL)],
    M, { segs: 20, wear: 0.45, crease: 30 });
    rivetRingX(B, V(x0 + s * reach * 0.36, hipY, z), s, R * 1.14, 6);
    if (finial) {
      const fb = V(x0 + s * reach * 0.4, hipY + R * 1.1, z);
      lathe(B, [P(0, 0, 'bronze', C.BRASS), P(0.04, 0, 'bronze', C.BRASS), P(0.03, 0.035, 'bronze', C.BRASS), P(0.018, 0.05, 'bronze', C.BRASS)], at(fb.x, fb.y, fb.z), { segs: 10, wear: 0.6 });
      strut(B, fb.clone().add(V(0, 0.04, 0)), fb.clone().add(V(s * 0.02, finialH * 0.7, 0)), 0.01, 0.008, { ...IRON, sides: 6 });
      ball(B, fb.clone().add(V(s * 0.02, finialH * 0.7, 0)), 0.018, { ...BRASS, w: 8, h: 6 });
      strut(B, fb.clone().add(V(s * 0.02, finialH * 0.7, 0)), fb.clone().add(V(s * 0.025, finialH, 0)), 0.011, 0.0015, { ...BRASS, sides: 6 });
    }
  }
  return y + beamH * 0.78;
}
function rivetRingX(B, c, s, R, n) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = V(0, Math.cos(a), Math.sin(a));
    rivet(B, c.clone().addScaledVector(d, R), d, 0.009);
  }
}
