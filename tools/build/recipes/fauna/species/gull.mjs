/** The gull (the Pans, the black-sand beach): 0.6 m, span 1.36 m; white, a grey mantle, black wingtips with white mirrors, yellow bill and legs. */
import { hex, mix, ss } from '../lib/mesh.mjs';
import { bird } from '../lib/bird.mjs';

export const id = 'gull';
const H = 0.21, C = { mantle: hex('#8d949b'), under: hex('#e8e8e6'), edge: hex('#dfe2e4'), tip: hex('#1c1b1d'), belly: hex('#ece9e2'), white: hex('#f0eee8') };
const B = bird({
  h: H, body: [0.068, 0.07, 0.15], neck: [0, H + 0.022, 0.12], head: [0, H + 0.05, 0.178], headR: 0.042, tail: [0, H + 0.008, -0.17], cell: 0.0075,
  wing: { sh: [0.052, H + 0.034, 0.07], el: [0.19, H + 0.045, 0.085], wr: [0.33, H + 0.045, 0.108], tipBone: [0.46, H + 0.04, 0.07], chord: 0.2, nSec: 14, nPri: 10, pri: 0.275, secW: 0.0205, priW: 0.0165 },
  foldX: 0.04, foldZ: -0.2, foldTip: 0.125, legX: 0.028, legZ: -0.012, tailL: 0.135, tailFan: 0.065,
  bill: 0.052, billR: 0.0115, billC: hex('#d9a520'), billSpot: hex('#b8301c'), eyeR: 0.0068, eyeC: hex('#d8c25a'), legC: hex('#cfa02c'), footL: 0.055,
  colors: C, pitch: 14, standY: 0.0, neckUp: 24, dihedral: 7, droop: 9, flapS: 0.46, flapA: 1, sweep: 1,
  paint: (p, n, b, s) => { let c = C.white; if (b === 'body') c = mix(C.white, C.mantle, ss(0.35, 0.75, n[1]) * ss(0.12, 0.08, p[2]) * ss(-0.17, -0.12, p[2])); return c.map((v) => v * (0.94 + 0.06 * s)); },
  tailC: () => C.white,
  cover: (t, lead) => { let c = mix(C.mantle, C.white, 0.85 * ss(0.8, 0.97, lead)); return mix(c, C.tip, 0.9 * ss(0.88, 0.99, t)); },
  lining: (t) => mix(C.under, C.tip, ss(0.88, 1, t)),
  feather: (kind, f, t, s, top) => {
    if (kind === 's') return top ? mix(C.mantle, C.white, ss(0.82, 0.9, t)) : mix(C.under, C.mantle, 0.2);
    const black = ss(0.62 - 0.42 * f, 0.74 - 0.42 * f, t) * ss(0.15, 0.35, f), base = top ? C.mantle : C.under;
    let c = mix(base, C.tip, black);
    if (t > 0.95) c = mix(c, C.white, 0.9);                              // each primary's white tip
    if (f > 0.85) c = mix(c, C.white, ss(0.7, 0.74, t) * ss(0.9, 0.86, t));  // the mirrors on the outer two
    return c;
  },
});
export const { skel, build, clips } = B;
export const meta = { walkM: 0.16, span: 1.4 };
