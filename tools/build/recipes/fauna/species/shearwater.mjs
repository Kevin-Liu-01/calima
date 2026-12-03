/** The shearwater (the Pans at dusk; the Flank's cliffs): 0.48 m, span 1.16 m on long stiff wings; ash-brown above, white below, a pale hooked bill. */
import { hex, mix, ss } from '../lib/mesh.mjs';
import { bird } from '../lib/bird.mjs';

export const id = 'shearwater';
const H = 0.1, C = { mantle: hex('#5f5449'), under: hex('#e9e4da'), edge: hex('#8a7c6b'), tip: hex('#2a2521'), belly: hex('#efe9de'), head: hex('#6f6355') };
const B = bird({
  h: H, body: [0.058, 0.055, 0.135], neck: [0, H + 0.008, 0.108], head: [0, H + 0.02, 0.155], headR: 0.034, tail: [0, H + 0.004, -0.15], cell: 0.0068,
  wing: { sh: [0.046, H + 0.026, 0.06], el: [0.165, H + 0.034, 0.072], wr: [0.3, H + 0.036, 0.094], tipBone: [0.44, H + 0.033, 0.045], chord: 0.128, nSec: 15, nPri: 10, pri: 0.2, secW: 0.0185, priW: 0.0135 },
  foldX: 0.034, foldZ: -0.17, foldTip: 0.11, legX: 0.022, legZ: -0.05, tailL: 0.11, tailFan: 0.05,
  bill: 0.05, billR: 0.0095, billC: hex('#c9b878'), billTip: hex('#4a4238'), eyeR: 0.0056, eyeC: hex('#1a1410'), legC: hex('#b59a8a'), footL: 0.042,
  colors: C, pitch: 8, standY: -0.048, sits: true, neckUp: 12, dihedral: 2, droop: 7, flapS: 0.34, flapA: 0.72, sweep: 0.35,
  paint: (p, n, b, s) => { const above = ss(-0.25, 0.15, n[1]); let c = mix(C.belly, b === 'head' || b === 'neck' ? C.head : C.mantle, above); return c.map((v) => v * s); },
  tailC: (t, top) => (top ? mix(C.mantle, C.tip, 0.5 * t) : mix(C.under, C.mantle, 0.5)),
  cover: (t, lead) => mix(mix(C.mantle, C.tip, 0.45 * ss(0.3, 0.9, t)), C.edge, 0.3 * (Math.sin(lead * 9) > 0.4 ? 1 : 0)),
  lining: (t, lead) => mix(C.under, C.mantle, 0.8 * ss(0.75, 0.98, Math.abs(lead)) + 0.6 * ss(0.85, 1, t)),
  feather: (kind, f, t, s, top) => (kind === 's' ? (top ? mix(C.mantle, C.tip, 0.35 + 0.3 * t) : mix(C.under, C.mantle, 0.35 + 0.6 * ss(0.6, 1, t))) : (top ? mix(C.mantle, C.tip, 0.7) : mix(C.under, C.tip, 0.3 + 0.6 * ss(0.3, 0.75, t)))),
});
export const { skel, build, clips } = B;
export const meta = { span: 1.2 };
