/** The rabbit (Holds, Caldera): a small wild rabbit, 0.4 m, agouti back, pale belly, white under the tail. */
import { Mesh, bodyMesh, ball, cone, both, eye, blade, hex, mix, ss, noise, V } from '../lib/mesh.mjs';

export const id = 'rabbit';
export const skel = {
  root: { p: null, at: [0, 0, 0] },
  hips: { p: 'root', at: [0, 0.12, -0.085] }, spine: { p: 'hips', at: [0, 0.14, -0.02] }, chest: { p: 'spine', at: [0, 0.125, 0.05] },
  neck: { p: 'chest', at: [0, 0.135, 0.09] }, head: { p: 'neck', at: [0, 0.165, 0.125] },
  earL: { p: 'head', at: [0.015, 0.196, 0.118] }, earR: { p: 'head', at: [-0.015, 0.196, 0.118] }, tail: { p: 'hips', at: [0, 0.135, -0.15] },
  armL: { p: 'chest', at: [0.032, 0.095, 0.066] }, foreL: { p: 'armL', at: [0.032, 0.048, 0.078] },
  armR: { p: 'chest', at: [-0.032, 0.095, 0.066] }, foreR: { p: 'armR', at: [-0.032, 0.048, 0.078] },
  thighL: { p: 'hips', at: [0.046, 0.12, -0.085] }, shinL: { p: 'thighL', at: [0.056, 0.062, -0.035] }, footL: { p: 'shinL', at: [0.056, 0.02, -0.102] },
  thighR: { p: 'hips', at: [-0.046, 0.12, -0.085] }, shinR: { p: 'thighR', at: [-0.056, 0.062, -0.035] }, footR: { p: 'shinR', at: [-0.056, 0.02, -0.102] },
};
const shapes = [
  ball('hips', [0, 0.118, -0.088], [0.057, 0.077, 0.074], 0.03), ball('spine', [0, 0.12, -0.02], [0.052, 0.063, 0.08], 0.03),
  ball('chest', [0, 0.106, 0.055], [0.045, 0.054, 0.056], 0.03), cone('neck', [0, 0.118, 0.08], [0, 0.152, 0.122], 0.037, 0.029, 0.025),
  ball('head', [0, 0.172, 0.146], [0.027, 0.029, 0.04], 0.02, { pitch: 0.42 }), ball('head', [0, 0.157, 0.177], [0.0165, 0.0165, 0.02], 0.014),
  ...both(ball('head', [0.013, 0.155, 0.163], [0.013, 0.014, 0.018], 0.01)),
  ball('tail', [0, 0.14, -0.165], [0.016, 0.022, 0.019], 0.008),
  ...both(cone('armL', [0.029, 0.1, 0.062], [0.032, 0.048, 0.078], 0.024, 0.0125, 0.02), cone('foreL', [0.032, 0.048, 0.078], [0.031, 0.013, 0.084], 0.0115, 0.0095, 0.008), ball('foreL', [0.031, 0.0095, 0.094], [0.0105, 0.0092, 0.018], 0.008),
    ball('thighL', [0.046, 0.089, -0.07], [0.028, 0.056, 0.056], 0.016, { pitch: -0.35 }), cone('shinL', [0.056, 0.058, -0.042], [0.057, 0.024, -0.098], 0.019, 0.0125, 0.012),
    cone('footL', [0.057, 0.015, -0.102], [0.054, 0.0105, -0.022], 0.0125, 0.0105, 0.008)),
];
const C = { back: hex('#7d6a4e'), dark: hex('#4f4334'), side: hex('#a08a68'), belly: hex('#d9cfba'), nape: hex('#a5713f'), white: hex('#efe9dc'), ear: hex('#c9a08c') };
const color = (p, n, b) => {
  const s = noise(p[0] * 160, p[1] * 160, p[2] * 90), g = noise(p[0] * 45 + 9, p[1] * 45, p[2] * 30);
  let c = mix(C.side, C.back, ss(0.0, 0.75, n[1]));
  c = mix(c, C.dark, 0.45 * ss(0.45, 0.8, s) * ss(-0.2, 0.5, n[1]));
  c = mix(c, C.belly, ss(0.15, -0.55, n[1]) * (b === 'footL' || b === 'footR' ? 0.5 : 1));
  if (b === 'neck' || b === 'chest') c = mix(c, C.nape, 0.6 * ss(0.3, 0.9, n[1]) * ss(0.12, 0.09, Math.abs(p[2] - 0.09)));
  if (b === 'head') { c = mix(c, C.belly, 0.75 * ss(0.152, 0.14, p[1])); const e = Math.hypot(p[1] - 0.18, p[2] - 0.152); c = mix(c, C.belly, 0.6 * ss(0.017, 0.011, e) * ss(0.018, 0.022, Math.abs(p[0]))); }
  if (b === 'tail') c = mix(C.dark, C.white, ss(0.45, -0.1, n[1]));
  if (/fore|foot/.test(b)) c = mix(c, C.side, 0.5);
  return c.map((v) => v * (0.86 + 0.26 * g));
};
export async function build() {
  const m = await bodyMesh(shapes, { h: 0.0052, tris: 4600, soft: 0.011, color, ao: 0.006, bump: (p) => 0.0011 * (noise(p[0] * 120, p[1] * 120, p[2] * 70) - 0.5) });
  const ear = blade([0.0125, 0.193, 0.12], [0.034, 0.272, 0.09], [0.85, 0.1, 0.55], (t) => 0.0185 * Math.sin(Math.PI * (0.16 + 0.82 * t)) ** 0.8, { segs: 8, across: 3, th: 0.0022, cup: 0.45, normal: [0.35, 0.28, 0.9],
    color: (t, s, top) => (top ? mix(C.ear, C.side, ss(0.55, 1, Math.abs(s))) : mix(C.side, C.dark, 0.35 + 0.5 * ss(0.75, 1, t))), weights: () => [['earL', 1]] });
  m.append(ear).append(ear.mirrored());
  for (const k of [1, -1]) {
    m.append(eye('head', [k * 0.0225, 0.181, 0.153], 0.0076, hex('#120c08'), 1, 10, [0.75, 1, 1]));
    m.append(eye('head', [k * 0.0265, 0.1832, 0.1555], 0.0012, hex('#ffffff'), 1, 4));
    m.append(blade([k * 0.004, 0.154, 0.1945], [k * 0.003, 0.1595, 0.1965], [1, 0, 0], () => 0.0035, { segs: 1, th: 0.001, color: () => hex('#5f4038'), weights: () => [['head', 1]] }));
  }
  return m;
}
const TAU = Math.PI * 2, S = Math.sin, pulse = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
const legs = (P, fn) => { for (const s of ['L', 'R']) fn(s, s === 'L' ? 1 : -1); };
const breathe = (P, t, n) => { P.rot('spine', 0.8 * S(TAU * t * n)); P.rot('chest', -0.8 * S(TAU * t * n)); };
const hop = (stretch, lift) => (t, P) => {
  const a = TAU * t, up = Math.max(0, S(a)), fly = ss(0, 1, up);
  P.pos('root', 0, lift * up * up + 0.004, 0);
  P.rot('hips', 9 * S(a - 0.9) * stretch); P.rot('spine', -13 * S(a - 0.4) * stretch); P.rot('chest', 7 * S(a + 0.6) * stretch); P.rot('neck', -8 * S(a - 0.2) * stretch); P.rot('head', 5 * S(a - 0.3));
  legs(P, (s) => {
    const o = s === 'L' ? 0 : 0.22;
    const h = S(a - 0.15 + o * 0.6);   // the hind pair: back at take-off, thrown forward past the fores before landing
    P.rot(`thigh${s}`, (24 + 26 * h) * stretch - 14); P.rot(`shin${s}`, (10 + 28 * h) * stretch - 8); P.rot(`foot${s}`, (34 * h) * stretch + 6);
    const f = S(a + 2.5 + o);
    P.rot(`arm${s}`, -8 - 34 * f * stretch); P.rot(`fore${s}`, 12 + 26 * Math.max(0, S(a - 0.6 + o)) * stretch);
    P.rot(`ear${s}`, -18 * stretch + 8 * S(a - 1.2));
  });
  P.rot('tail', -14 * fly);
};
export const clips = [
  { name: 'idle', s: 4, pose(t, P) {
    breathe(P, t, 7);
    const look = ss(0.12, 0.2, t) - ss(0.42, 0.5, t), look2 = ss(0.6, 0.68, t) - ss(0.86, 0.94, t);
    P.rot('neck', -10 * look - 4 * look2, 14 * look - 16 * look2); P.rot('head', -4 * look + 1.2 * S(TAU * t * 18) * (1 - look), 14 * look - 12 * look2);
    P.rot('earL', -4 - 14 * pulse(t, 0.3, 0.03), -18 * pulse(t, 0.3, 0.04), 0); P.rot('earR', -4 - 12 * pulse(t, 0.72, 0.03), 22 * pulse(t, 0.72, 0.05), 0);
    P.rot('tail', -6 * pulse(t, 0.55, 0.02));
  } },
  { name: 'graze', s: 4, pose(t, P) {
    breathe(P, t, 7);
    const nib = S(TAU * t * 12), up = pulse(t, 0.82, 0.07);
    P.rot('chest', 10 * (1 - up)); P.rot('neck', 44 - 40 * up); P.rot('head', 16 - 18 * up + 3 * nib * (1 - up), 10 * S(TAU * t));
    P.rot('earL', -26 + 20 * up, 0, 0); P.rot('earR', -24 + 18 * up + 8 * pulse(t, 0.4, 0.02), 0, 0);
    legs(P, (s) => { P.rot(`arm${s}`, -16); P.rot(`fore${s}`, 12); });
  } },
  { name: 'walk', s: 0.55, pose: hop(0.75, 0.05) },
  { name: 'run', s: 0.36, pose: hop(1.25, 0.11) },
  { name: 'death', s: 0.8, loop: false, pose(t, P) {
    const k = ss(0, 0.75, t), j = pulse(t, 0.12, 0.1);
    P.rot('root', -10 * j, 0, 88 * k); P.pos('root', 0.06 * k, 0.05 * k + 0.05 * j, 0);
    P.rot('neck', -22 * k, 0, -8 * k); P.rot('head', 14 * k); P.rot('spine', -8 * k);
    legs(P, (s, q) => { P.rot(`thigh${s}`, 26 * k + q * 6 * k); P.rot(`shin${s}`, 18 * k); P.rot(`foot${s}`, 30 * k); P.rot(`arm${s}`, (-18 + q * 12) * k); P.rot(`ear${s}`, -20 * k); });
  } },
];
export const meta = { walkM: 0.42, runM: 1.5 };
