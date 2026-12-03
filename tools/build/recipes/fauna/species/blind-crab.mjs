/** The blind crab (the Jameo pool, ambient only): pale, eyeless, 0.1 m across the body, long thin claws and feelers. */
import { Mesh, bodyMesh, ball, cone, both, blade, hex, mix, ss, noise, V } from '../lib/mesh.mjs';

export const id = 'blind-crab';
const two = (n, p, at) => ({ [`${n}L`]: { p: p.replace('*', 'L'), at }, [`${n}R`]: { p: p.replace('*', 'R'), at: V.mx(at) } });
const LEGS = [{ z: 0.014, kx: 0.074, kz: 0.04, fx: 0.112, fz: 0.052 }, { z: -0.002, kx: 0.08, kz: 0.0, fx: 0.122, fz: -0.002 }, { z: -0.018, kx: 0.072, kz: -0.04, fx: 0.108, fz: -0.056 }];
export const skel = {
  root: { p: null, at: [0, 0, 0] }, body: { p: 'root', at: [0, 0.03, 0] }, tail: { p: 'body', at: [0, 0.027, -0.036] }, feelL: { p: 'body', at: [0.008, 0.035, 0.048] }, feelR: { p: 'body', at: [-0.008, 0.035, 0.048] },
  ...two('claw', 'body', [0.024, 0.03, 0.034]), ...two('palm', 'claw*', [0.058, 0.034, 0.088]), ...two('finger', 'palm*', [0.045, 0.034, 0.142]),
  ...Object.assign({}, ...LEGS.map((l, i) => ({ ...two(`hip${i}`, 'body', [0.026, 0.028, l.z]), ...two(`knee${i}`, `hip${i}*`, [l.kx, 0.056, l.kz]) }))),
};
const shapes = [
  ball('body', [0, 0.031, 0.0], [0.031, 0.02, 0.045], 0.012), cone('body', [0, 0.035, 0.035], [0, 0.038, 0.066], 0.009, 0.002, 0.012), ...both(cone('body', [0.016, 0.034, 0.036], [0.018, 0.036, 0.051], 0.005, 0.0015, 0.008)),
  ball('tail', [0, 0.027, -0.047], [0.024, 0.014, 0.016], 0.006), ball('tail', [0, 0.021, -0.062], [0.02, 0.011, 0.013], 0.004), ball('tail', [0, 0.013, -0.067], [0.016, 0.009, 0.01], 0.004),
  ...both(cone('clawL', [0.02, 0.028, 0.032], [0.04, 0.032, 0.06], 0.0075, 0.0058, 0.008), cone('clawL', [0.04, 0.032, 0.06], [0.058, 0.034, 0.088], 0.0055, 0.0068, 0.004),
    cone('palmL', [0.058, 0.034, 0.088], [0.048, 0.034, 0.136], 0.0065, 0.0088, 0.005), cone('palmL', [0.046, 0.033, 0.138], [0.034, 0.033, 0.18], 0.0058, 0.0014, 0.005), cone('fingerL', [0.053, 0.035, 0.14], [0.041, 0.034, 0.182], 0.0048, 0.0014, 0.0015),
    ...LEGS.flatMap((l, i) => [cone(`hip${i}L`, [0.024, 0.028, l.z], [l.kx, 0.056, l.kz], 0.0056, 0.0042, 0.006), cone(`knee${i}L`, [l.kx, 0.056, l.kz], [l.fx, 0.001, l.fz], 0.0042, 0.0011, 0.003)])),
];
const C = { a: hex('#e9e2d2'), b: hex('#cdbfa6'), c: hex('#b49f86'), pink: hex('#d9b9a2') };
const color = (p, n, b) => {
  const s = noise(p[0] * 320, p[1] * 320, p[2] * 320), g = noise(p[0] * 70, p[1] * 70, p[2] * 70 + 4);
  let c = mix(C.a, C.b, 0.7 * g);
  if (b === 'body') { const rib = Math.sin(p[2] * 620) * 0.5 + 0.5; c = mix(c, C.c, 0.45 * ss(0.75, 1, rib) * ss(0.1, 0.5, n[1])); c = mix(c, C.pink, 0.5 * ss(0.012, 0.0, Math.abs(p[0])) * ss(-0.1, 0.5, n[1])); }
  if (b === 'tail') c = mix(c, C.c, 0.35 * ss(0.6, 1, Math.sin(p[2] * 420) * 0.5 + 0.5));
  if (/finger|palm/.test(b)) c = mix(c, C.pink, ss(0.13, 0.17, p[2]) * 0.6);
  if (/knee/.test(b)) c = mix(c, C.pink, 0.4 * ss(0.025, 0.005, p[1]));
  return c.map((v) => v * (0.9 + 0.2 * s));
};
export async function build() {
  const m = await bodyMesh(shapes, { h: 0.00235, tris: 6200, soft: 0.0028, color, ao: 0.0028, gloss: () => 0.38, bump: (p) => 0.0006 * Math.sin(p[2] * 620) * ss(0.028, 0.04, p[1]) * ss(0.03, 0.02, Math.abs(p[0])) });
  const f = blade([0.008, 0.036, 0.05], [0.075, 0.052, 0.185], [0, 1, 0], (t) => 0.0011 * (1 - 0.75 * t), { segs: 7, th: 0.0008, bow: 0.02, normal: [1, 0.2, -0.4], color: (t) => mix(C.b, C.pink, t), weights: () => [['feelL', 1]], gloss: 0.3 });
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
