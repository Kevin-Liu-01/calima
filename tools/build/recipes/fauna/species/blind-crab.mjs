/** The blind crab (the Jameo pool, ambient only): eyeless, a broad flat shell 0.1 m across, thin horn-pale shell over darker flesh, short deep claws, long legs. */
import { Mesh, bodyMesh, ball, cone, both, blade, hex, mix, ss, noise, V } from '../lib/mesh.mjs';

export const id = 'blind-crab';
const two = (n, p, at) => ({ [`${n}L`]: { p: p.replace('*', 'L'), at }, [`${n}R`]: { p: p.replace('*', 'R'), at: V.mx(at) } });
const LEGS = [{ z: 0.014, kx: 0.074, kz: 0.04, fx: 0.112, fz: 0.052 }, { z: -0.002, kx: 0.08, kz: 0.0, fx: 0.122, fz: -0.002 }, { z: -0.018, kx: 0.072, kz: -0.04, fx: 0.108, fz: -0.056 }];
export const skel = {
  root: { p: null, at: [0, 0, 0] }, body: { p: 'root', at: [0, 0.03, 0] }, tail: { p: 'body', at: [0, 0.022, -0.042] }, feelL: { p: 'body', at: [0.008, 0.035, 0.048] }, feelR: { p: 'body', at: [-0.008, 0.035, 0.048] },
  ...two('claw', 'body', [0.028, 0.029, 0.026]), ...two('palm', 'claw*', [0.0565, 0.033, 0.06]), ...two('finger', 'palm*', [0.054, 0.039, 0.1]),
  ...Object.assign({}, ...LEGS.map((l, i) => ({ ...two(`hip${i}`, 'body', [0.026, 0.028, l.z]), ...two(`knee${i}`, `hip${i}*`, [l.kx, 0.056, l.kz]) }))),
};
const shapes = [
  // the carapace: broad, flat, widest behind the middle, with a blunt brow; the tail is folded out of sight under it
  ball('body', [0, 0.034, -0.004], [0.044, 0.0185, 0.044], 0.012), ball('body', [0, 0.037, -0.018], [0.036, 0.017, 0.032], 0.012), ball('body', [0, 0.031, 0.026], [0.031, 0.0135, 0.024], 0.012),
  cone('body', [0, 0.034, 0.042], [0, 0.034, 0.056], 0.0065, 0.0022, 0.008), ...both(cone('body', [0.017, 0.033, 0.038], [0.02, 0.034, 0.05], 0.005, 0.0016, 0.007), cone('body', [0.036, 0.033, 0.012], [0.045, 0.035, 0.018], 0.005, 0.0016, 0.006), cone('body', [0.041, 0.033, -0.006], [0.05, 0.034, -0.004], 0.005, 0.0016, 0.006)),
  ball('tail', [0, 0.021, -0.038], [0.024, 0.011, 0.016], 0.006), ball('tail', [0, 0.016, -0.03], [0.018, 0.008, 0.014], 0.004),
  // the mouth's plates, under the brow
  ...both(ball('body', [0.0075, 0.024, 0.043], [0.0065, 0.009, 0.005], 0.003)),
  // claws: a short arm, an elbow turned out, a deep round palm, two fingers that close
  ...both(cone('clawL', [0.028, 0.029, 0.026], [0.05, 0.031, 0.042], 0.008, 0.0078, 0.006), ball('clawL', [0.056, 0.033, 0.05], [0.0105, 0.0095, 0.0115], 0.005),
    ball('palmL', [0.0545, 0.033, 0.083], [0.0125, 0.0155, 0.026], 0.005, { yaw: -0.22 }), cone('palmL', [0.048, 0.026, 0.102], [0.026, 0.026, 0.128], 0.0072, 0.0018, 0.006), cone('fingerL', [0.054, 0.04, 0.103], [0.028, 0.032, 0.131], 0.0062, 0.0016, 0.002),
    ...LEGS.flatMap((l, i) => [cone(`hip${i}L`, [0.03, 0.028, l.z], [l.kx, 0.056, l.kz], 0.0072, 0.0052, 0.006, { flat: { n: [0, 0, 1], k: 0.72 } }), ball(`knee${i}L`, [l.kx, 0.056, l.kz], [0.0058, 0.0055, 0.0058], 0.003), cone(`knee${i}L`, [l.kx, 0.056, l.kz], [l.kx + (l.fx - l.kx) * 0.55, 0.026, l.kz + (l.fz - l.kz) * 0.55], 0.0048, 0.0036, 0.003), cone(`knee${i}L`, [l.kx + (l.fx - l.kx) * 0.55, 0.026, l.kz + (l.fz - l.kz) * 0.55], [l.fx, 0.001, l.fz], 0.0032, 0.0009, 0.002)])),
];
// a cave animal with no colour of its own: thin shell over darker flesh, wet. Horn at the edges, amber at the joints
const C = { shell: hex('#b39e80'), thin: hex('#7f694d'), flesh: hex('#573a2c'), joint: hex('#84492a'), tip: hex('#432a1e'), bright: hex('#d6c9b0') };
const color = (p, n, b) => {
  const s = noise(p[0] * 420, p[1] * 420, p[2] * 420), g = noise(p[0] * 95, p[1] * 95, p[2] * 95 + 4), f = noise(p[0] * 210, p[1] * 210, p[2] * 210 + 9);
  let c = mix(C.shell, C.thin, 0.15 + 0.6 * g);
  if (b === 'body') {
    const a = Math.abs(p[0]);
    c = mix(c, C.flesh, 0.75 * ss(0.026, 0.004, Math.hypot(a * 0.8, p[2] + 0.004)) * ss(0.2, 0.7, n[1]));      // the gut shows through the back
    const groove = Math.abs(p[2] - 0.004 - 0.55 * (a - 0.018) * (a > 0.018 ? 1 : 0.25) - 0.002);
    c = mix(c, C.flesh, 0.8 * ss(0.0032, 0.0008, groove) * ss(0.2, 0.6, n[1]));                                   // the neck groove
    c = mix(c, C.bright, 0.6 * ss(0.028, 0.044, a) * ss(0.7, 0.2, n[1]));                                         // the shell's pale rim
    c = mix(c, C.thin, 0.8 * ss(-0.1, -0.7, n[1]));
    c = mix(c, C.tip, 0.5 * ss(0.62, 0.8, f) * ss(0.2, 0.6, n[1]));                                               // freckles
  }
  if (b === 'tail') c = mix(c, C.thin, 0.7);
  const joint = (x, y, z, r) => ss(r, r * 0.35, Math.hypot(Math.abs(p[0]) - x, p[1] - y, p[2] - z));
  if (/claw/.test(b)) c = mix(c, C.joint, 0.8 * Math.max(joint(0.03, 0.029, 0.028, 0.009), joint(0.0565, 0.033, 0.061, 0.009)));
  if (/palm/.test(b)) { c = mix(c, C.joint, 0.8 * joint(0.0565, 0.033, 0.061, 0.01)); c = mix(c, C.bright, 0.5 * ss(0.072, 0.086, p[2]) * ss(0.104, 0.092, p[2]) * ss(0, 0.6, n[1])); }
  if (/palm|finger/.test(b)) c = mix(c, C.tip, 0.85 * ss(0.112, 0.126, p[2]));
  const leg = /^(hip|knee)(\d)/.exec(b);
  if (leg) { const l = LEGS[+leg[2]]; c = mix(c, C.joint, 0.8 * joint(l.kx, 0.056, l.kz, 0.0085)); if (leg[1] === 'knee') { c = mix(c, C.joint, 0.75 * joint(l.kx + (l.fx - l.kx) * 0.55, 0.026, l.kz + (l.fz - l.kz) * 0.55, 0.006)); c = mix(c, C.tip, 0.85 * ss(0.016, 0.004, p[1])); } else c = mix(c, C.bright, 0.4 * ss(0.3, 0.8, n[1])); }
  return c.map((v) => v * (0.8 + 0.4 * s));
};
export async function build() {
  const m = await bodyMesh(shapes, { h: 0.0022, tris: 6200, soft: 0.0026, color, ao: 0.0035, gloss: (p, n, b) => (b === 'body' ? 0.5 + 0.2 * noise(p[0] * 130, p[1] * 130, p[2] * 130) : 0.45), bump: (p) => 0.0009 * (noise(p[0] * 330, p[1] * 330, p[2] * 330) - 0.5) * ss(0.03, 0.04, p[1]) });
  const f = blade([0.01, 0.034, 0.046], [0.05, 0.05, 0.14], [0, 1, 0], (t) => 0.0011 * (1 - 0.75 * t), { segs: 7, th: 0.0008, bow: 0.02, normal: [1, 0.2, -0.4], color: (t) => mix(C.joint, C.tip, t), weights: () => [['feelL', 1]], gloss: 0.3 });
  return m.append(f).append(f.mirrored());
}
const TAU = Math.PI * 2, S = Math.sin, pulse = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
const each = (fn) => { fn('L', 1); fn('R', -1); };
export const clips = [
  { name: 'idle', s: 6, yaw: 40, pitch: 35, pose(t, P) {
    const a = TAU * t; P.pos('body', 0, 0.0012 * S(a * 2), 0);
    each((s, q) => {
      const tap = pulse(t, q > 0 ? 0.3 : 0.72, 0.05);
      P.rot(`feel${s}`, 10 * S(a + q), q * 14 * S(a * 2 + q)); P.rot(`claw${s}`, -4 * tap, q * 8 * S(a + q * 1.3)); P.rot(`palm${s}`, 9 * tap, -q * 5 * S(a)); P.rot(`finger${s}`, 0, q * (14 + 12 * S(a * 3 + q)) * 0.6);
    });
    P.rot('tail', 4 * S(a));
  } },
  { name: 'walk', s: 1.3, yaw: 40, pitch: 35, pose(t, P) {   // a shuffle: the legs lift in turn, the body rocks
    const a = TAU * t; P.pos('body', 0.002 * S(a), 0.002 * S(a * 2), 0); P.rot('body', 0, 3 * S(a), 2 * S(a * 2));
    each((s, q) => { for (let i = 0; i < 3; i++) { const f = a + i * 2.1 + (q > 0 ? 0 : Math.PI), l = Math.max(0, S(f)); P.rot(`hip${i}${s}`, 0, -q * 13 * Math.cos(f), q * 11 * l); P.rot(`knee${i}${s}`, 0, 0, -q * 9 * l); } P.rot(`claw${s}`, 0, q * 6 * S(a + q)); P.rot(`feel${s}`, 8 * S(a * 2), q * 12 * S(a)); P.rot(`finger${s}`, 0, q * 8); });
  } },
];
export const meta = { walkM: 0.0, span: 0.36, lod1: 600 };
