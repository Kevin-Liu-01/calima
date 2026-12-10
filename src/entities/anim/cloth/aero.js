/**
 * CLOTH: the air. Per particle, on the sheet's own normal there (from its grid neighbours) and the area it carries:
 *
 *   u = wind(x, t) - v,  c = u^ . n,  F = 1/2 rho A |u|^2 ( cd |c| u^ + cl c (n - c u^) )
 *
 * A sheet edge-on to the flow takes almost nothing, face-on the whole pressure, at an angle it is lifted. Her own travel
 * is in v, so a run presses the front panels back onto her thighs. A particle in contact with a collider last substep
 * takes SHELTER of it (the wind cannot pump cloth through a leg), and so does a particle in her LEE: downwind of her
 * root's vertical axis and within `P.lee` m of the line through it along the wind (her body stands in the flow; a wind
 * from behind does not lift the front panels off her thighs). The wind is the world's at her (the environment's
 * gust clock is in it) plus a small coherent turbulence on position and the sim clock (`TURB` of the speed, two
 * octaves). Deterministic: sines of position and sim time only. No allocation.
 */
import { RHO } from './materials.js';

export const SHELTER = 0.3;
export const TURB = 0.15;
/** (the flap, round 4) the standing panel's limit: its turbulence's share of TURB, and how its limit follows the gust;
 *  SOFT_HEM: its hem takes 1 + this of the limited air, its top row 1 - this (it curls along its length, never a board) */
export const SOFT_TURB = 1.8, SOFT_HEM = 0.75, GUST = { v: 5.5, min: 0.6, max: 1.6 };

/**
 * Accumulate the aero force (N) on every free particle of piece P into P.f (Float64Array 3n, overwritten).
 * `wx`, `wz` the world wind (m/s) at her; `t` sim time (s); `wy` the air of her own vertical travel (round 5: a fall).
 */
export function aeroForces(P, wx, wz, t, wy = 0) {
  const x = P.x, v = P.v, f = P.f, nrm = P.nrm, A = P.area, n = P.n, mat = P.mat;
  // (P.airK: a piece's share of the sheet's air, 1 for Brea's cloth; the people's strands stand for a whole tail or
  //  apron with a handful of particles and catch less, cloth/strands.js)
  // (fix round 1, EDGE: a sheet edge-on to the flow still takes `edge` of its face-on drag (skin friction, the flutter and
  //  the twist a grid this coarse cannot hold): at 0 a side wind met the tail's strip edge-on and lifted it 2-6 deg at
  //  5.5 m/s (C6, band 25-50), and the back panel's hem went 54 deg off downwind at 2.5 m/s from her side)
  const cd = P.cd ?? mat.cd, cl = mat.cl, airK = P.airK ?? 1, shC = mat.shelter ?? SHELTER, shL = SHELTER + ((mat.leeShelter ?? SHELTER) - SHELTER) * (P.softK ?? 1), ed = P.edge ?? mat.edge ?? 0, aMax = P.aMax ?? mat.aMax ?? 0;
  const aSoft = P.aSoftNow || 0;
  const ws = Math.sqrt(wx * wx + wz * wz);
  // (the flap, round 4: standing, a panel's turbulence is SOFT_TURB of the sheet's: its limit flattens the gusts)
  const turb = aSoft > 0 ? TURB * (1 + (SOFT_TURB - 1) * P.softK) : TURB;
  const lee = P.lee || 0, ux0 = ws > 1e-6 ? wx / ws : 0, uz0 = ws > 1e-6 ? wz / ws : 0, rx = P.root.p[0], rz = P.root.p[2];
  const C = P.C || 1;
  let tx = 0, ty = 0, tz = 0;
  const airRow = P.airRow || 0, flut = P.flut || 0, flK = (2 * Math.PI) / (P.flutL || 4), flW = P.flutW || 0, R1 = Math.max(1, n / C - 1);
  let fl = 0;
  for (let i = 0; i < n; i++) {
    const k = i * 3;
    f[k] = 0; f[k + 1] = 0; f[k + 2] = 0;
    // coherent turbulence: two octaves, along and across the wind, and a little up; sampled once a ROW, at the row's
    // middle particle (round 3, cost: its shortest wavelength is 1.2 m, a row is 0.1-0.3 m across: a sixth of the sines)
    if (ws > 1e-3 && i % C === 0) {
      const q = (i + (C >> 1)) * 3, px = x[q], py = x[q + 1], pz = x[q + 2];
      const g1 = Math.sin(px * 1.7 + pz * 1.3 - t * 3.1) * 0.6 + Math.sin(px * 4.3 - pz * 3.7 + py * 2.9 + t * 7.3) * 0.4;
      const g2 = Math.sin(pz * 2.1 - px * 0.9 + t * 2.3 + 1.7) * 0.6 + Math.sin(pz * 5.1 + px * 4.1 - py * 3.3 - t * 8.9) * 0.4;
      tx = (g1 * wx - g2 * wz * 0.6) * turb;
      tz = (g1 * wz + g2 * wx * 0.6) * turb;
      ty = Math.sin(py * 3.1 + t * 4.7 + px) * 0.3 * turb * ws;
    }
    if (P.w[i] === 0) continue;
    let ux = wx + tx, uy = wy + ty, uz = wz + tz;
    ux -= v[k]; uy -= v[k + 1]; uz -= v[k + 2];
    const u2 = ux * ux + uy * uy + uz * uz;
    if (u2 < 1e-8) continue;
    const um = Math.sqrt(u2), hx = ux / um, hy = uy / um, hz = uz / um;
    const nx = nrm[k], ny = nrm[k + 1], nz = nrm[k + 2];
    const c = hx * nx + hy * ny + hz * nz;
    let sh = P.contact[i] ? shC : 1;
    // (the flap, round 2: her lee's shelter is its material's `leeShelter` where it names one, SHELTER where not)
    if (lee > 0 && ws > 1e-3) {
      const dx = x[k] - rx, dz = x[k + 2] - rz, al = dx * ux0 + dz * uz0, la = Math.abs(dx * uz0 - dz * ux0);
      if (al > 0) {
        let e = 1 - (la - 0.6 * lee) / (0.4 * lee); e = e < 0 ? 0 : e > 1 ? 1 : e;
        let g = al / 0.06; g = g > 1 ? 1 : g;
        const s2 = 1 - (1 - shL) * e * g;
        if (s2 < sh) sh = s2;
      }
    }
    let q = 0.5 * RHO * A[i] * u2 * sh * airK;
    // (M4 w16 fix round, the tail: `airRow` the knot's rows take 1 - this of the air and the tip's 1 + this, so it hangs
    //  from the knot and curls out toward the tip, not a straight board level behind her head; `flut` a travelling wave
    //  of push along the sheet's normal, `flut` of the face-on pressure, `flutL` rows a wave, `flutW` rad/s: a strip
    //  that streams ripples. 0: off, every other piece)
    if (airRow !== 0) q *= 1 + airRow * (2 * ((i / C) | 0) / R1 - 1);
    if (flut !== 0) { const row = (i / C) | 0; fl = flut * Math.sin(row * flK - t * flW + (i % C) * 0.6) * (row / R1); } else fl = 0;
    const ac = c < 0 ? -c : c, dr = cd * (ac + ed * (1 - ac)), li = cl * c;
    let fx = q * (dr * hx + li * (nx - c * hx) + fl * nx), fy = q * (dr * hy + li * (ny - c * hy) + fl * ny), fz = q * (dr * hz + li * (nz - c * hz) + fl * nz);
    // (fix round 1, aMax: the air's acceleration on a particle is held under `aMax` m/s2 (a material's, 0 = none): a
    //  narrow strip in a strong wind stops taking more once it streams; at 9 m/s the tail's turbulence peaks lifted it
    //  to 83-90 deg from plumb, C6's cap 80)
    if (aMax > 0) { const m = P.m[i], a2 = (fx * fx + fy * fy + fz * fz) / (m * m); if (a2 > aMax * aMax) { const g = aMax / Math.sqrt(a2); fx *= g; fy *= g; fz *= g; } }
    f[k] = fx; f[k + 1] = fy; f[k + 2] = fz;
  }
  // (the flap, round 4: aSoft, rig.js PANEL_SOFT: the air's MEAN acceleration on each column bends off toward it, m/s2; the
  //  limit breathes with the gust (the wind over GUST.v, to the 2.5, in GUST.min-max), and the hem takes more of it than the top.
  //  Per particle it flattened the panel's gusts and bearings (A-sweep-wind on the page at 53274f4: 2 of 3); one limit down a
  //  whole column made it a board (c1d152f: 1 of 3))
  if (aSoft > 0) {
    const u = ws / GUST.v, g2 = u * u * Math.sqrt(u), lim = aSoft * (g2 < GUST.min ? GUST.min : g2 > GUST.max ? GUST.max : g2), hem = SOFT_HEM * P.softK, R1 = n / C - 1;
    for (let c = 0; c < C; c++) {
      let X = 0, Y = 0, Z = 0, M = 0;
      for (let i = c; i < n; i += C) { if (P.w[i] === 0) continue; const k = i * 3; X += f[k]; Y += f[k + 1]; Z += f[k + 2]; M += P.m[i]; }
      if (!(M > 0)) continue;
      const r2 = (X * X + Y * Y + Z * Z) / (M * M * lim * lim), g = 1 / Math.sqrt(Math.sqrt(1 + r2 * r2));
      for (let i = c; i < n; i += C) { const k = i * 3, h = g * (1 + hem * (2 * (i - c) / C / R1 - 1)); f[k] *= h; f[k + 1] *= h; f[k + 2] *= h; }
    }
  }
}
