/** The feral goat (Cloudline, Flank, Caldera; on the slate until Milestone 4): 0.72 m at the shoulder, swept horns, a beard. */
import { Mesh, bodyMesh, ball, cone, both, eye, blade, loft, hex, mix, ss, noise, V } from '../lib/mesh.mjs';

export const id = 'goat';
const two = (n, p, at) => ({ [`${n}L`]: { p: p.replace('*', 'L'), at }, [`${n}R`]: { p: p.replace('*', 'R'), at: V.mx(at) } });
export const skel = {
  root: { p: null, at: [0, 0, 0] }, hips: { p: 'root', at: [0, 0.6, -0.3] }, spine: { p: 'hips', at: [0, 0.6, -0.08] }, chest: { p: 'spine', at: [0, 0.6, 0.16] },
  neck: { p: 'chest', at: [0, 0.66, 0.28] }, neck2: { p: 'neck', at: [0, 0.76, 0.36] }, head: { p: 'neck2', at: [0, 0.865, 0.42] }, jaw: { p: 'head', at: [0, 0.825, 0.45] },
  tail: { p: 'hips', at: [0, 0.665, -0.43] }, ...two('ear', 'head', [0.052, 0.875, 0.415]),
  ...two('arm', 'chest', [0.085, 0.52, 0.22]), ...two('fore', 'arm*', [0.08, 0.31, 0.2]), ...two('hoof', 'fore*', [0.08, 0.1, 0.21]),
  ...two('thigh', 'hips', [0.085, 0.56, -0.33]), ...two('shin', 'thigh*', [0.095, 0.37, -0.28]), ...two('cannon', 'shin*', [0.088, 0.245, -0.41]), ...two('foot', 'cannon*', [0.088, 0.09, -0.385]),
};
const shapes = [
  ball('hips', [0, 0.555, -0.3], [0.118, 0.125, 0.16], 0.06), ball('spine', [0, 0.515, -0.07], [0.158, 0.172, 0.24], 0.08), ball('chest', [0, 0.52, 0.17], [0.122, 0.165, 0.16], 0.07), ball('chest', [0, 0.6, 0.16], [0.07, 0.09, 0.13], 0.06),
  cone('neck', [0, 0.58, 0.23], [0, 0.75, 0.355], 0.112, 0.08, 0.07), cone('neck2', [0, 0.75, 0.355], [0, 0.845, 0.41], 0.08, 0.058, 0.03),
  ball('head', [0, 0.866, 0.437], [0.05, 0.056, 0.074], 0.03, { pitch: 0.55 }), cone('head', [0, 0.85, 0.46], [0, 0.782, 0.565], 0.042, 0.026, 0.03), ball('head', [0, 0.776, 0.572], [0.028, 0.024, 0.026], 0.015),
  ...both(ball('head', [0.034, 0.878, 0.455], [0.016, 0.014, 0.026], 0.012, { pitch: 0.5 })),
  cone('jaw', [0, 0.815, 0.445], [0, 0.762, 0.548], 0.024, 0.016, 0.014),
  // the beard's and the tail's solid hearts (the locks lie over them)
  cone('jaw', [0, 0.776, 0.512], [0, 0.71, 0.498], 0.0235, 0.0245, 0.016), cone('jaw', [0, 0.71, 0.498], [0, 0.652, 0.476], 0.0245, 0.0135, 0.008), cone('jaw', [0, 0.652, 0.476], [0, 0.612, 0.45], 0.0135, 0.003, 0.006),
  cone('tail', [0, 0.65, -0.425], [0, 0.69, -0.49], 0.027, 0.03, 0.03, { flat: { n: [0, 0.83, 0.55], k: 0.6 } }), cone('tail', [0, 0.69, -0.49], [0, 0.69, -0.54], 0.03, 0.021, 0.01, { flat: { n: [0, 1, 0], k: 0.6 } }), cone('tail', [0, 0.69, -0.54], [0, 0.668, -0.605], 0.021, 0.005, 0.01),
  ...both(cone('armL', [0.075, 0.5, 0.21], [0.08, 0.31, 0.2], 0.064, 0.034, 0.05), cone('foreL', [0.08, 0.31, 0.2], [0.08, 0.11, 0.21], 0.03, 0.019, 0.016), ball('foreL', [0.08, 0.3, 0.207], [0.029, 0.034, 0.029], 0.012),
    cone('hoofL', [0.08, 0.1, 0.21], [0.08, 0.05, 0.232], 0.022, 0.02, 0.012), cone('hoofL', [0.068, 0.05, 0.234], [0.065, 0.013, 0.25], 0.013, 0.016, 0.006), cone('hoofL', [0.092, 0.05, 0.234], [0.095, 0.013, 0.25], 0.013, 0.016, 0.006),
    ball('thighL', [0.082, 0.48, -0.315], [0.06, 0.13, 0.105], 0.05, { pitch: -0.25 }), cone('shinL', [0.092, 0.4, -0.29], [0.088, 0.25, -0.405], 0.052, 0.024, 0.035), cone('cannonL', [0.088, 0.25, -0.408], [0.088, 0.1, -0.385], 0.024, 0.0185, 0.014),
    cone('footL', [0.088, 0.09, -0.385], [0.088, 0.048, -0.364], 0.021, 0.02, 0.012), cone('footL', [0.076, 0.05, -0.362], [0.073, 0.013, -0.346], 0.013, 0.016, 0.006), cone('footL', [0.1, 0.05, -0.362], [0.103, 0.013, -0.346], 0.013, 0.016, 0.006)),
];
const C = { coat: hex('#5b3f2a'), dark: hex('#231a15'), pale: hex('#b79a74'), belly: hex('#8f7352'), hoof: hex('#211c1a'), horn: hex('#6b5c49') };
const color = (p, n, b) => {
  const s = noise(p[0] * 55, p[1] * 16, p[2] * 55), g = noise(p[0] * 9, p[1] * 9, p[2] * 9);
  let c = mix(C.coat, C.pale, 0.35 * ss(0.4, 0.75, g));
  c = mix(c, C.dark, 0.85 * ss(0.045, 0.02, Math.abs(p[0])) * ss(0.5, 0.75, n[1]));                 // the dorsal line
  c = mix(c, C.dark, 0.7 * ss(0.07, 0.03, Math.abs(p[2] - 0.2 - 0.02 * Math.sin(p[1] * 30))) * ss(0.45, 0.52, p[1]) * (b === 'chest' ? 1 : 0));  // the shoulder cross
  c = mix(c, C.belly, ss(-0.2, -0.7, n[1]) * ss(0.5, 0.42, p[1]));
  if (/arm|fore|hoof|shin|cannon|foot/.test(b)) c = mix(c, C.dark, 0.75 * ss(0.36, 0.22, p[1]));
  if (/fore|cannon/.test(b)) c = mix(c, C.pale, 0.6 * ss(-0.2, -0.8, n[2]) * ss(0.28, 0.2, p[1]));
  if (b === 'head') { c = mix(c, C.dark, 0.6 * ss(0.02, 0.0, Math.abs(p[0])) * ss(0.2, 0.7, n[1])); c = mix(c, C.pale, 0.7 * ss(0.02, 0.03, Math.abs(p[0])) * ss(0.02, 0.0, Math.abs(p[1] - 0.835 + (p[2] - 0.5) * 0.65))); c = mix(c, C.pale, 0.6 * ss(0.56, 0.58, p[2])); }
  if (b === 'jaw') { c = mix(c, C.dark, 0.5); const k = ss(0.772, 0.755, p[1]) * ss(0.545, 0.53, p[2]); c = mix(c, mix(C.dark, C.coat, 0.25 + 0.5 * noise(p[0] * 260, p[1] * 22, p[2] * 260)), k); }
  if (b === 'tail') { c = mix(c, mix(C.dark, C.coat, 0.2 + 0.5 * noise(p[0] * 260, p[1] * 60, p[2] * 40)), 0.9 * ss(-0.3, 0.2, n[1]) * ss(-0.43, -0.46, p[2])); c = mix(c, C.pale, 0.7 * ss(-0.1, -0.6, n[1])); }
  if (p[1] < 0.034 && /hoof|foot/.test(b)) return C.hoof;
  return c.map((v) => v * (0.68 + 0.6 * s));
};
export async function build() {
  const m = await bodyMesh(shapes, { h: 0.0115, tris: 5400, soft: 0.026, color, ao: 0.016, gloss: (p, n, b) => (p[1] < 0.034 && /hoof|foot/.test(b) ? 0.4 : 0.02), bump: (p) => 0.006 * (noise(p[0] * 42, p[1] * 11, p[2] * 30) - 0.5) });
  // horns: up, back and out, ridged in front
  const sec = Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = t * 1.9; const r = 0.0225 * (1 - t) ** 0.75 + 0.002, k = 1 + 0.09 * (i % 2); return { c: [0.022 + 0.03 * t + 0.06 * t * t, 0.905 + 0.17 * Math.sin(a) - 0.02 * t, 0.425 - 0.185 * (1 - Math.cos(a)) * 0.9], rx: r * 0.72 * k, ry: r * 1.15 * k, side: [1, 0, 0], up: V.norm([0, Math.sin(a) * 0.9, Math.cos(a)]), w: [['head', 1]] }; });
  const horn = loft(sec, { seg: 8, gloss: 0.35, color: (t, a) => mix(C.horn, C.dark, 0.25 + 0.55 * ss(0.6, 1, t)).map((v) => v * (0.8 + 0.35 * noise(t * 60, a, 2))) });
  m.append(horn).append(horn.mirrored());
  const ear = blade([0.045, 0.878, 0.418], [0.142, 0.862, 0.39], [0, 0.55, 0.8], (t) => 0.026 * Math.sin(Math.PI * (0.18 + 0.8 * t)) ** 0.8, { segs: 6, across: 2, th: 0.004, cup: 0.4, normal: [0.1, 0.5, 0.85], color: (t, s, top) => (top ? mix(hex('#8f6a55'), C.dark, Math.abs(s) * 0.7) : C.coat), weights: () => [['earL', 1]] });
  m.append(ear).append(ear.mirrored());
  // hair: locks, each a rounded tapering tube that bends and ends in a point (flat strips read as a broom: the film at 7145635)
  const lock = (pts, r, bone, tint = 0.35, root = 0.6) => {
    const n = pts.length - 1;
    const sec = Array.from({ length: 2 * n + 1 }, (_, i) => { const t = i / (2 * n), k = Math.min(n - 1, Math.floor(i / 2)), f = i / 2 - k, c = V.lerp(pts[k], pts[k + 1], f), ax = V.norm(V.sub(pts[k + 1], pts[k])), sd = V.norm(V.cross(ax, [0.3, 0.1, 1])), up = V.norm(V.cross(sd, ax)); const q = r * Math.max(0.04, (root + (1.1 - root) * Math.sin(Math.PI * Math.min(1, t * 1.35))) * (1 - t ** 3) ** 0.9); return { c, rx: q, ry: q * 0.75, side: sd, up, w: [[bone, 1]] }; });
    m.append(loft(sec, { seg: 4, gloss: 0.05, color: (t, a) => mix(C.dark, C.coat, tint + 0.35 * t).map((v) => v * (0.75 + 0.5 * noise(pts[0][0] * 300 + a, pts[0][2] * 300, t * 9))) }));
  };
  // the beard: locks over its heart, gathering to one swept-back point
  for (const [x, z, l, r] of [[0.02, 0.502, 0.125, 0.0125], [-0.02, 0.502, 0.13, 0.0125], [0.016, 0.522, 0.14, 0.0125], [-0.016, 0.522, 0.135, 0.0125], [0, 0.532, 0.155, 0.0135], [0.012, 0.484, 0.105, 0.012], [-0.012, 0.484, 0.1, 0.012]]) lock([[x * 0.8, 0.772, z], [x * 1.15, 0.772 - l * 0.4, z - 0.006], [x * 0.9, 0.772 - l * 0.75, z - 0.02], [x * 0.5, 0.772 - l, z - 0.042]], r, 'jaw', 0.12);
  // the tail: short and held up, one tuft (its heart above) with a few locks lying along it to a point
  for (const [x, y, b] of [[0, 0.005, 0], [0.018, -0.003, 0.011], [-0.018, -0.003, -0.011]]) lock([[x * 0.7, 0.676 + y, -0.45], [x * 1.25, 0.704 + y, -0.505], [x * 1.1, 0.7 + y * 0.6, -0.56], [b * 0.5, 0.672, -0.625 + Math.abs(b)]], 0.012, 'tail', 0.12, 0.15);
  for (const k of [1, -1]) { m.append(eye('head', [k * 0.0445, 0.872, 0.468], 0.0135, hex('#9a7420'), 1, 10, [0.7, 0.9, 1])); m.append(eye('head', [k * 0.052, 0.872, 0.469], 0.007, hex('#0b0806'), 1, 8, [0.4, 0.5, 1.2])); m.append(eye('head', [k * 0.0135, 0.781, 0.5945], 0.0055, hex('#120d0b'), 0.1, 6, [0.8, 1.2, 0.5])); }
  return m;
}
const TAU = Math.PI * 2, S = Math.sin, pulse = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
const gait = (A, bob, ph) => (t, P) => {
  const a = TAU * t;
  P.pos('root', 0, bob * (S(2 * a) * 0.5), 0); P.rot('spine', 1.5 * S(2 * a) * A, 3 * S(a) * A); P.rot('chest', -1.5 * S(2 * a) * A, -3 * S(a) * A);
  P.rot('neck', 3 + 4 * S(2 * a + 0.6) * A); P.rot('head', -3 - 4 * S(2 * a + 0.6) * A); P.rot('tail', -8, 8 * S(2 * a));
  for (const [s, q] of [['L', 0], ['R', Math.PI]]) {
    const f = a + q, h = a + q + ph, lift = (x) => Math.max(0, Math.cos(x)) ** 1.4;   // forward swing while cos > 0
    P.rot(`arm${s}`, -23 * A * S(f)); P.rot(`fore${s}`, 44 * A * lift(f)); P.rot(`hoof${s}`, 30 * A * lift(f) - 6 * A * S(f));
    P.rot(`thigh${s}`, -21 * A * S(h) - 6 * A * lift(h)); P.rot(`shin${s}`, 30 * A * lift(h)); P.rot(`cannon${s}`, -26 * A * lift(h) + 6 * A * S(h)); P.rot(`foot${s}`, 26 * A * lift(h));
    P.rot(`ear${s}`, 0, 0, (q ? 1 : -1) * 5 * S(2 * a));
  }
};
export const clips = [
  { name: 'idle', s: 5, pose(t, P) {
    P.rot('chest', 0.6 * S(TAU * t * 3)); P.rot('spine', -0.6 * S(TAU * t * 3));
    const look = ss(0.2, 0.28, t) - ss(0.6, 0.68, t);
    P.rot('neck', -2 * look, 20 * look); P.rot('neck2', 0, 14 * look); P.rot('head', 0, 10 * look);
    P.rot('jaw', 5 * Math.max(0, S(TAU * t * 8)) * (1 - look)); P.rot('tail', 0, 24 * S(TAU * t * 10) * pulse(t, 0.8, 0.07));
    P.rot('earL', 0, 0, -18 * pulse(t, 0.12, 0.03)); P.rot('earR', 0, 0, 18 * pulse(t, 0.74, 0.03));
  } },
  { name: 'graze', s: 4, pose(t, P) {
    P.rot('chest', 9); P.rot('neck', 62); P.rot('neck2', 30 + 2 * S(TAU * t * 2)); P.rot('head', -18 + 4 * S(TAU * t * 4), 8 * S(TAU * t)); P.rot('jaw', 7 * Math.max(0, S(TAU * t * 8)));
    P.rot('armL', -16); P.rot('foreL', 8); P.rot('armR', 9); P.rot('hoofR', -9); P.rot('tail', 0, 16 * S(TAU * t * 6) * pulse(t, 0.5, 0.1));
  } },
  { name: 'walk', s: 1.1, pose: gait(1, 0.014, 1.7) },
  { name: 'run', s: 0.55, pose: gait(1.7, 0.06, Math.PI) },
  { name: 'death', s: 1.0, loop: false, pose(t, P) {
    const k = ss(0, 0.8, t); P.rot('root', 0, 0, 86 * k); P.pos('root', 0.28 * k, 0.11 * k, 0); P.rot('neck', 24 * k, 0, 14 * k); P.rot('head', 12 * k);
    for (const [s, q] of [['L', 1], ['R', -1]]) { P.rot(`arm${s}`, (q * 12 - 14) * k); P.rot(`fore${s}`, 30 * k); P.rot(`thigh${s}`, (q * 10 - 10) * k); P.rot(`shin${s}`, 24 * k); }
  } },
];
export const meta = { walkM: 0.62, runM: 1.6, span: 1.35 };
