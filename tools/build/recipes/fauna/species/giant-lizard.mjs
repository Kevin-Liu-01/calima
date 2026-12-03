/** The giant lizard (the Malpais, the Holds): 0.75 m nose to tail, a heavy head, dark lava-grey with pale yellow flank spots. */
import { Mesh, bodyMesh, ball, cone, both, eye, hex, mix, ss, noise } from '../lib/mesh.mjs';

export const id = 'giant-lizard';
const TAIL = [[0, 0.056, -0.17], [0, 0.05, -0.25], [0, 0.043, -0.33], [0, 0.035, -0.405], [0, 0.026, -0.475], [0, 0.016, -0.54]];
export const skel = {
  root: { p: null, at: [0, 0, 0] }, hips: { p: 'root', at: [0, 0.062, -0.11] }, spine: { p: 'hips', at: [0, 0.066, -0.02] }, chest: { p: 'spine', at: [0, 0.066, 0.06] },
  neck: { p: 'chest', at: [0, 0.068, 0.115] }, head: { p: 'neck', at: [0, 0.074, 0.15] }, jaw: { p: 'head', at: [0, 0.066, 0.165] },
  tail1: { p: 'hips', at: TAIL[0] }, tail2: { p: 'tail1', at: TAIL[1] }, tail3: { p: 'tail2', at: TAIL[2] }, tail4: { p: 'tail3', at: TAIL[3] }, tail5: { p: 'tail4', at: TAIL[4] },
  armL: { p: 'chest', at: [0.034, 0.062, 0.075] }, foreL: { p: 'armL', at: [0.078, 0.05, 0.062] }, handL: { p: 'foreL', at: [0.088, 0.01, 0.086] },
  armR: { p: 'chest', at: [-0.034, 0.062, 0.075] }, foreR: { p: 'armR', at: [-0.078, 0.05, 0.062] }, handR: { p: 'foreR', at: [-0.088, 0.01, 0.086] },
  thighL: { p: 'hips', at: [0.03, 0.058, -0.115] }, shinL: { p: 'thighL', at: [0.082, 0.056, -0.092] }, footL: { p: 'shinL', at: [0.088, 0.011, -0.128] },
  thighR: { p: 'hips', at: [-0.03, 0.058, -0.115] }, shinR: { p: 'thighR', at: [-0.082, 0.056, -0.092] }, footR: { p: 'shinR', at: [-0.088, 0.011, -0.128] },
};
const toes = (bone, w, dir, L) => [-0.75, -0.35, 0.05, 0.45, 0.85].map((a, i) => {
  const ang = a + dir, l = L * [0.75, 0.95, 1.05, 1, 0.7][i];
  return cone(bone, [w[0], 0.008, w[2]], [w[0] + Math.sin(ang) * l, 0.0045, w[2] + Math.cos(ang) * l], 0.0052, 0.0026, 0.004);
});
const shapes = [
  ball('hips', [0, 0.06, -0.11], [0.036, 0.034, 0.06], 0.03), ball('spine', [0, 0.06, -0.02], [0.046, 0.039, 0.08], 0.03), ball('chest', [0, 0.062, 0.06], [0.041, 0.038, 0.058], 0.03),
  cone('neck', [0, 0.064, 0.09], [0, 0.072, 0.145], 0.034, 0.031, 0.025),
  ball('head', [0, 0.079, 0.168], [0.034, 0.024, 0.044], 0.02, { pitch: 0.12 }), ball('head', [0, 0.073, 0.212], [0.022, 0.0175, 0.028], 0.016, { pitch: 0.18 }),
  ...both(ball('head', [0.017, 0.073, 0.158], [0.019, 0.019, 0.026], 0.014), ball('head', [0.014, 0.0965, 0.18], [0.009, 0.006, 0.015], 0.008)),
  ball('jaw', [0, 0.0605, 0.196], [0.0235, 0.011, 0.037], 0.005),
  cone('tail1', [0, 0.06, -0.14], TAIL[1], 0.033, 0.025, 0.03), cone('tail2', TAIL[1], TAIL[2], 0.025, 0.019, 0.012), cone('tail3', TAIL[2], TAIL[3], 0.019, 0.0135, 0.01), cone('tail4', TAIL[3], TAIL[4], 0.0135, 0.008, 0.008), cone('tail5', TAIL[4], TAIL[5], 0.008, 0.0025, 0.006),
  ...both(cone('armL', [0.028, 0.06, 0.075], [0.078, 0.05, 0.062], 0.019, 0.0125, 0.02), cone('foreL', [0.078, 0.05, 0.062], [0.088, 0.013, 0.084], 0.0125, 0.0085, 0.008), ...toes('handL', [0.088, 0, 0.088], 0.35, 0.034),
    cone('thighL', [0.024, 0.057, -0.115], [0.082, 0.055, -0.092], 0.025, 0.0165, 0.022), cone('shinL', [0.082, 0.055, -0.092], [0.088, 0.015, -0.128], 0.0165, 0.0095, 0.01), ...toes('footL', [0.088, 0, -0.126], 0.5, 0.048)),
];
const C = { top: hex('#4b4a46'), mid: hex('#5e5b54'), low: hex('#938c7c'), spot: hex('#d6c878'), band: hex('#201f1d'), head: hex('#66614f'), throat: hex('#bcae86') };
const color = (p, n, b) => {
  const a = Math.abs(p[0]), sc = noise(p[0] * 240, p[1] * 240, p[2] * 240);
  let c = mix(C.mid, C.top, ss(-0.1, 0.7, n[1]));
  c = mix(c, C.head, 0.7 * ss(0.075, 0.15, p[2]));
  c = mix(c, C.low, ss(0, -0.7, n[1]));
  if (/jaw|neck|head/.test(b)) c = mix(c, C.throat, 0.75 * ss(0.0, -0.6, n[1]));
  // dark cross bands down the back and tail, broken by noise
  const band = Math.sin(p[2] * 150 + 2.4 * noise(p[0] * 40, 3, p[2] * 30)) * 0.5 + 0.5;
  if (!/head|jaw|hand|foot/.test(b)) c = mix(c, C.band, 0.6 * ss(0.55, 0.85, band) * ss(-0.2, 0.4, n[1]));
  // the flank spots: two rows, pale yellow
  if (/hips|spine|chest|tail1|neck/.test(b)) {
    for (const [y, off, r] of [[0.066, 0, 0.0095], [0.05, 0.5, 0.0075]]) {
      const u = p[2] / 0.034 + off, k = Math.round(u), d = Math.hypot((u - k) * 0.034, (p[1] - y) * 1.0 - 0.004 * (noise(k, y * 99, 1) - 0.5));
      c = mix(c, C.spot, 0.9 * ss(r, r * 0.55, d) * ss(0.02, 0.03, a));
    }
  }
  return c.map((v) => v * (0.78 + 0.44 * sc));
};
export async function build() {
  const m = await bodyMesh(shapes, { h: 0.0046, tris: 5600, soft: 0.009, color, ao: 0.005, gloss: () => 0.22, bump: (p) => 0.0009 * (noise(p[0] * 300, p[1] * 300, p[2] * 300) - 0.5) });
  for (const k of [1, -1]) { m.append(eye('head', [k * 0.0288, 0.087, 0.184], 0.0058, hex('#15100a'), 1, 10, [0.7, 1, 1])); m.append(eye('head', [k * 0.0322, 0.0885, 0.1855], 0.0011, hex('#ffffff'), 1, 4)); m.append(eye('head', [k * 0.0098, 0.0795, 0.2362], 0.0018, hex('#100d0a'), 0, 6)); m.append(eye('head', [k * 0.0318, 0.073, 0.152], 0.0056, hex('#1a1815'), 0.1, 8, [0.5, 1, 0.8])); }
  return m;
}
const TAU = Math.PI * 2, S = Math.sin, pulse = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
const tails = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const breathe = (P, t, n) => { P.rot('chest', -0.9 * Math.max(0, S(TAU * t * n))); };
const stride = (A, up) => (t, P) => {
  const a = TAU * t, bend = 13 * A;
  P.pos('root', 0, 0.006 + up + 0.003 * S(2 * a), 0);
  P.rot('hips', 0, bend * S(a)); P.rot('spine', 0, -bend * 1.1 * S(a)); P.rot('chest', 0, -bend * 1.05 * S(a)); P.rot('neck', 0, bend * 0.8 * S(a)); P.rot('head', -3, bend * 0.4 * S(a));
  tails.forEach((b, i) => P.rot(b, i === 0 ? 3 : 0, -bend * (0.95 - 0.06 * i) * S(a - 0.75 * (i + 1))));
  for (const [s, q] of [['L', 1], ['R', -1]]) {
    const f = a + (q > 0 ? 0 : Math.PI), h = f + Math.PI;           // diagonal pairs together
    const sw = (x) => Math.max(0, S(x + Math.PI / 2));                // lifted on the forward swing
    P.rot(`arm${s}`, 0, q * (-30 * A * S(f)) , q * 22 * sw(f)); P.rot(`fore${s}`, -24 * A * S(f) , 0, -q * 10 * sw(f)); P.rot(`hand${s}`, 24 * A * S(f) + 14 * sw(f));
    P.rot(`thigh${s}`, 0, q * (-32 * A * S(h)), q * 18 * sw(h)); P.rot(`shin${s}`, -26 * A * S(h), 0, -q * 8 * sw(h)); P.rot(`foot${s}`, 26 * A * S(h) + 18 * sw(h));
  }
};
export const clips = [
  { name: 'idle', s: 5, pose(t, P) {
    breathe(P, t, 5);
    const bob = pulse(t, 0.28, 0.03) + pulse(t, 0.36, 0.03) + pulse(t, 0.44, 0.03), look = ss(0.55, 0.6, t) - ss(0.9, 0.95, t);
    P.rot('chest', -7 - 5 * bob); P.rot('neck', -10 - 6 * bob); P.rot('head', 9 + 7 * bob, 20 * look); P.rot('neck', 0, 10 * look); P.rot('hips', 0);
    for (const s of ['L', 'R']) { const q = s === 'L' ? 1 : -1; P.rot(`arm${s}`, 0, 0, -q * (4 + 5 * bob)); P.rot(`fore${s}`, 7 + 5 * bob); }
    P.rot('jaw', 3 + 5 * pulse(t, 0.7, 0.05));
    tails.forEach((b, i) => P.rot(b, 0, 7 + 3 * S(TAU * t - 0.6 * i)));
  } },
  { name: 'walk', s: 0.7, yaw: 60, pitch: 45, pose: stride(0.85, 0.004) },
  { name: 'run', s: 0.32, yaw: 60, pitch: 45, pose: stride(1.2, 0.012) },
  { name: 'death', s: 0.8, loop: false, pose(t, P) {
    const k = ss(0, 0.8, t), j = pulse(t, 0.15, 0.1);
    P.rot('root', 0, 0, 172 * k); P.pos('root', 0.05 * k, 0.105 * k + 0.04 * j, 0);
    P.rot('neck', 0, 18 * k); P.rot('head', 16 * k); P.rot('jaw', 14 * k);
    tails.forEach((b, i) => P.rot(b, 0, (i - 1) * 9 * k));
    for (const [s, q] of [['L', 1], ['R', -1]]) { P.rot(`arm${s}`, 0, q * 12 * k, q * 30 * k); P.rot(`thigh${s}`, 0, -q * 16 * k, q * 26 * k); P.rot(`fore${s}`, 26 * k); P.rot(`shin${s}`, 20 * k); }
  } },
];
export const meta = { walkM: 0.2, runM: 0.42, span: 0.8 };
