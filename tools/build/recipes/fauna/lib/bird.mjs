/**
 * The two sea birds' shared build (area H): one body, wings of separate feathers on three bones a side, a folded wing on
 * its own bone (a clip shows one or the other by scale: 'wing*' at 1 and 'fold*' near 0 in the air, the other way on the
 * ground), webbed feet that tuck in the air. Rest: in the air, wings out, level; the standing clips pitch it up.
 */
import { Mesh, bodyMesh, ball, cone, both, eye, blade, loft, hex, mix, ss, noise, V } from './mesh.mjs';

const TAU = Math.PI * 2, S = Math.sin, pulse = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
export function bird(o) {
  const H = o.h, two = (n, p, at) => ({ [`${n}L`]: { p: p.replace('*', 'L'), at }, [`${n}R`]: { p: p.replace('*', 'R'), at: V.mx(at) } });
  const W = o.wing;   // { sh, el, wr: joints; tip, chordIn, chordWr, nSec, nPri }
  const skel = {
    root: { p: null, at: [0, 0, 0] }, body: { p: 'root', at: [0, H, 0] }, neck: { p: 'body', at: o.neck }, head: { p: 'neck', at: o.head }, tail: { p: 'body', at: o.tail },
    ...two('wing', 'body', W.sh), ...two('arm', 'wing*', W.el), ...two('hand', 'arm*', W.wr), ...two('fold', 'body', [W.sh[0], W.sh[1] - 0.02, W.sh[2]]),
    ...two('leg', 'body', [o.legX, H - o.body[1] * 0.7, o.legZ]), ...two('shank', 'leg*', [o.legX, H * 0.52, o.legZ - 0.012]), ...two('foot', 'shank*', [o.legX, 0.012, o.legZ]),
  };
  const shapes = [
    ball('body', [0, H, 0.01], o.body, 0.03), ball('body', [0, H - 0.008, o.body[2] * 0.42], [o.body[0] * 0.9, o.body[1] * 0.92, o.body[2] * 0.6], 0.03),
    cone('tail', [0, H + 0.004, -o.body[2] * 0.6], [0, H + 0.012, o.tail[2] - 0.035], o.body[0] * 0.62, 0.02, 0.04),
    cone('neck', [0, H + 0.012, o.body[2] * 0.6], o.head, o.body[0] * 0.72, o.headR * 0.95, 0.045),
    ball('head', [0, o.head[1] + 0.006, o.head[2] + o.headR * 0.45], [o.headR * 0.92, o.headR * 0.95, o.headR * 1.2], 0.02),
    ...both(cone('foldL', [W.sh[0] * 0.9, W.sh[1] - 0.012, W.sh[2] - 0.005], [o.foldX, H + 0.022, o.foldZ], 0.036, 0.016, 0.02, { flat: { n: [1, 0, 0], k: 0.42 } }),
      ball('foldL', [o.body[0] * 0.96, H + 0.018, -0.02], [0.02, 0.052, o.body[2] * 0.72], 0.02)),
  ];
  const C = o.colors;
  const color = (p, n, b) => {
    const s = 0.9 + 0.2 * noise(p[0] * 120, p[1] * 120, p[2] * 60);
    if (/fold/.test(b)) { let c = mix(C.mantle, C.under, ss(-0.2, -0.75, n[1])); const row = (Math.sin(p[2] * 210 + p[1] * 60) * 0.5 + 0.5); c = mix(c, C.edge, 0.28 * ss(0.7, 0.95, row)); return mix(c, C.tip, ss(o.foldZ + 0.11, o.foldZ + 0.04, p[2])).map((v) => v * s); }
    return o.paint(p, n, b, s);
  };
  const build = async () => {
    const m = await bodyMesh(shapes, { h: o.cell, tris: 3000, soft: 0.016, color, ao: 0.008 });
    // bill: an upper mandible hooked over a lower one
    const hz = o.head[2] + o.headR * 1.35, hy = o.head[1] + 0.002, L = o.bill;
    const bl = (dy, len, r, hook, col) => loft(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return { c: [0, hy + dy - hook * t ** 4, hz - 0.012 + (len + 0.012) * t], rx: r * (1 - 0.82 * t ** 1.6), ry: r * 1.15 * (1 - 0.72 * t ** 2.2), w: [['head', 1]] }; }), { seg: 8, gloss: 0.5, color: (t) => col(t) });
    m.append(bl(0.0035, L, o.billR, 0.011, (t) => (t > 0.85 && o.billTip ? o.billTip : o.billC))).append(bl(-0.0055, L * 0.86, o.billR * 0.72, 0.0015, (t) => (o.billSpot && t > 0.55 && t < 0.85 ? o.billSpot : o.billC)));
    for (const k of [1, -1]) { m.append(eye('head', [k * o.headR * 0.8, o.head[1] + 0.013, o.head[2] + o.headR * 0.85], o.eyeR, o.eyeC, 1, 10, [0.6, 1, 1])); m.append(eye('head', [k * (o.headR * 0.8 + o.eyeR * 0.42), o.head[1] + 0.013, o.head[2] + o.headR * 0.87], o.eyeR * 0.55, hex('#060505'), 1, 8, [0.4, 1, 1])); }
    // tail: a fan
    for (let i = -4; i <= 4; i++) { const a = i * o.tailFan, z0 = o.tail[2] - 0.005; m.append(blade([i * 0.006, H + 0.012 + 0.0012 * (4 - Math.abs(i)), z0], [S(a) * o.tailL, H + 0.014 + 0.0012 * (4 - Math.abs(i)), z0 - Math.cos(a) * o.tailL * (1 - 0.02 * Math.abs(i))], [1, 0, 0], (t) => 0.014 * (0.75 + 0.45 * t) * (t > 0.95 ? 0.75 : 1), { segs: 3, th: 0.0009, color: (t, s2, top) => o.tailC(t, top), weights: () => [['tail', 1]] })); }
    // a wing: the bone's leading edge, coverts over the feathers' roots, secondaries, primaries
    const wing = new Mesh(), J = [W.sh, W.el, W.wr, W.tipBone], bones = ['wingL', 'armL', 'handL'];
    const K = [V.sub(V.mul(J[0], 2), J[1]), ...J, V.sub(V.mul(J[3], 2), J[2])];
    const at = (u) => { const k = Math.min(2, Math.floor(u * 3)), f = u * 3 - k, [a, b, c, d] = [K[k], K[k + 1], K[k + 2], K[k + 3]]; return [0, 1, 2].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f * f + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f ** 3)); };   // a smooth leading edge through the joints
    const wOf = (u) => { const x = u * 3, k = Math.min(2, Math.floor(x)), f = x - k; if (k > 0 && f < 0.18) return [[bones[k], 0.5 + f / 0.36], [bones[k - 1], 0.5 - f / 0.36]]; if (k < 2 && f > 0.82) return [[bones[k], 0.5 + (1 - f) / 0.36], [bones[k + 1], 0.5 - (1 - f) / 0.36]]; return [[bones[k], 1]]; };
    const N = 15, chord = (u) => W.chord * (1 - 0.18 * u) * (u > 0.66 ? 1 - 1.1 * (u - 0.66) : 1);
    // the covered part: an airfoil loft from the leading edge back over the feathers' roots
    const secs = Array.from({ length: N }, (_, i) => { const u = i / (N - 1), c = at(u), k = chord(u) * 0.46 * (1 - 0.94 * u ** 5), th = 0.0125 * (1 - 0.86 * u); return { c: V.add(c, [0, 0.002, -k * 0.62]), rx: k, ry: th, side: [0, 0, 1], up: [0, 1, 0], w: wOf(u) }; });
    const cover = loft(secs, { seg: 14, color: (t, a, p) => { const up = S(a), lead = Math.cos(a); let c = up > -0.15 ? o.cover(t, lead) : o.lining(t, lead); return c.map((v) => v * (0.92 + 0.16 * noise(p[0] * 120, p[2] * 120, 3))); } });
    // pull the airfoil's trailing half thin
    for (const v of cover.v) { const u = clamp01((v.p[0] - W.sh[0]) / (W.tipBone[0] - W.sh[0])), c = at(u), back = clamp01((c[2] - v.p[2]) / (chord(u) * 0.75)); v.p[1] = c[1] + 0.002 + (v.p[1] - c[1] - 0.002) * (1 - 0.8 * back) + 0.006 * (1 - back); }
    wing.append(cover);
    const feather = (a, b, w, u, kind, i, n) => wing.append(blade(a, b, V.norm(V.cross(V.sub(b, a), [0, 1, 0])), (t) => w * Math.min(1, 0.6 + t) * (t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2 * 0.85)) : 1), { segs: kind === 'p' ? 6 : 4, th: 0.0008, bow: kind === 'p' ? -0.006 : -0.004, normal: [0, 1, 0], color: (t, s, top) => o.feather(kind, i / (n - 1), t, s, top), weights: () => wOf(u) }));
    for (let i = 0; i < W.nSec; i++) { const f = i / (W.nSec - 1), u = 0.02 + 0.63 * f, c = at(u), len = chord(u) * (1 - 0.06 * S(f * 9)); feather(V.add(c, [0, -0.001 - 0.0006 * (i % 2), -chord(u) * 0.32]), V.add(c, [0.012 + 0.03 * f, -0.004 - 0.001 * (i % 2), -len]), W.secW, u, 's', i, W.nSec); }
    for (let i = 0; i < W.nPri; i++) {   // the primaries fan from the trailing edge at the wrist to the tip
      const f = i / (W.nPri - 1), u = 0.67 + 0.32 * f, c = at(u), ang = (8 + 72 * f ** 0.9) * Math.PI / 180, len = W.pri * (0.62 + 0.38 * f ** 0.7);
      feather(V.add(c, [0, -0.001 - 0.0008 * i, -0.02]), V.add(c, [S(ang) * len, -0.003 - 0.0008 * i, -0.02 - Math.cos(ang) * len]), W.priW + 0.003 * (1 - f), u, 'p', i, W.nPri);
    }
    m.append(wing).append(wing.mirrored());
    // folded primaries: three dark blades past the tail on each side
    for (let i = 0; i < 4; i++) { const f = blade([o.foldX + 0.004, H + 0.026 - 0.006 * i, o.foldZ + 0.09], [o.foldX * 0.35, H + 0.026 - 0.004 * i, o.foldZ - o.foldTip + 0.028 * i], [0.25, 1, 0], (t) => 0.0125 * (1 - 0.65 * t * t), { segs: 4, th: 0.0012, color: (t, s) => mix(C.tip, C.edge, t > 0.88 ? 0.9 : 0.08), weights: () => [['foldL', 1]] }); m.append(f).append(f.mirrored()); }
    // legs: thin, jointed, webbed
    const leg = new Mesh(), L0 = skel.legL.at, L1 = skel.shankL.at, L2 = skel.footL.at, lc = () => o.legC;
    leg.append(loft([{ c: V.add(L0, [0, 0.012, 0]), rx: 0.014, ry: 0.014, w: [['legL', 1]] }, { c: V.lerp(L0, L1, 0.5), rx: 0.009, ry: 0.009, w: [['legL', 1]] }, { c: L1, rx: 0.0048, ry: 0.0048, w: [['legL', 0.5], ['shankL', 0.5]] }].map((q) => ({ ...q, side: [1, 0, 0], up: [0, 0, 1] })), { seg: 7, color: (t) => mix(C.belly, o.legC, ss(0.5, 0.8, t)) }));
    leg.append(loft([{ c: L1, rx: 0.0046, ry: 0.0046, w: [['shankL', 0.6], ['legL', 0.4]] }, { c: V.lerp(L1, L2, 0.5), rx: 0.0036, ry: 0.0036, w: [['shankL', 1]] }, { c: L2, rx: 0.0044, ry: 0.0044, w: [['footL', 0.6], ['shankL', 0.4]] }].map((q) => ({ ...q, side: [1, 0, 0], up: [0, 0, 1] })), { seg: 7, color: lc, gloss: 0.2 }));
    leg.append(blade([L2[0], 0.007, L2[2] - 0.008], [L2[0], 0.0035, L2[2] + o.footL], [1, 0, 0], (t) => 0.003 + 0.0215 * t, { segs: 4, th: 0.0016, across: 2, normal: [0, 1, 0], color: (t, s) => mix(o.legC, o.legC.map((v) => v * 0.6), Math.abs(Math.abs(s) - 0.5) > 0.3 ? 0 : 0.7), weights: () => [['footL', 1]], gloss: 0.2 }));
    m.append(leg).append(leg.mirrored());
    return m;
  };
  /* ---- clips */
  const each = (fn) => { fn('L', 1); fn('R', -1); };
  const aloft = (P) => each((s) => { P.scale(`fold${s}`, 0.02); P.scale(`leg${s}`, 0.55); P.rot(`leg${s}`, 96); P.rot(`shank${s}`, -12); P.rot(`foot${s}`, 62); });
  const perched = (P) => each((s) => { P.scale(`wing${s}`, 0.02); });
  const stand = (P, pitch) => { P.rot('body', -pitch); P.pos('body', 0, o.standY, o.standZ || 0); P.rot('neck', pitch * 0.2 - o.neckUp); P.rot('head', pitch * 0.8 + o.neckUp * 0.9 - 4); P.rot('tail', pitch * 0.25); each((s) => P.rot(`leg${s}`, pitch)); if (o.sits) each((s) => { P.scale(`leg${s}`, 0.5); P.rot(`leg${s}`, -50); P.rot(`foot${s}`, 50); }); };
  const flap = (A, sweep) => (t, P) => {
    aloft(P);
    const a = TAU * t, dn = Math.cos(a), up = Math.max(0, -Math.cos(a + 0.5));   // dn: +1 wings high at t = 0, falling to t = 0.5
    P.pos('body', 0, -0.018 * A * Math.cos(a) - 0.0, 0); P.rot('body', 2.5 * S(a)); P.rot('neck', -2.5 * S(a)); P.rot('tail', 3 * S(a));
    each((s, q) => {
      P.rot(`wing${s}`, -6 * A * S(a), -q * sweep * up * 6, q * (31 * A * dn + 5)); P.rot(`arm${s}`, -5 * A * S(a), q * (10 * up), q * (9 * A * Math.cos(a - 0.7) - 10 * up)); P.rot(`hand${s}`, -8 * A * S(a), q * (26 * up * sweep), q * (15 * A * Math.cos(a - 1.1) - 14 * up * A));
    });
  };
  const glide = (t, P) => {
    aloft(P);
    const a = TAU * t; P.rot('body', 0.8 * S(a), 0, 1.2 * S(a + 1)); P.rot('neck', 0, 5 * S(a)); P.rot('head', 2, 9 * S(a + 0.4)); P.rot('tail', 0, 0, 4 * S(2 * a));
    each((s, q) => { P.rot(`wing${s}`, 0, -q * 3, q * (o.dihedral + 1.6 * S(a))); P.rot(`arm${s}`, 0, q * 4, q * (2 + S(a))); P.rot(`hand${s}`, 0, q * 12, -q * (o.droop + 2 * S(a + q))); });
  };
  const clips = [
    { name: 'fly', s: o.flapS, yaw: 35, pitch: 15, pose: flap(o.flapA, o.sweep) },
    { name: 'glide', s: 3, yaw: 180, pitch: 10, pose: glide },
    { name: 'idle', s: 5, pose(t, P) {
      perched(P); stand(P, o.pitch);
      P.rot('body', 0.5 * S(TAU * t * 5)); const look = ss(0.08, 0.12, t) - ss(0.3, 0.34, t), l2 = ss(0.45, 0.48, t) - ss(0.62, 0.66, t), preen = ss(0.7, 0.75, t) - ss(0.9, 0.95, t);
      P.rot('neck', 10 * preen, 24 * look - 30 * l2 + 62 * preen); P.rot('head', 22 * preen + 5 * S(TAU * t * 16) * preen, 26 * look - 24 * l2 + 56 * preen); P.rot('tail', 0, 7 * S(TAU * t * 12) * pulse(t, 0.4, 0.03));
    } },
    ...(o.sits ? [] : [{ name: 'walk', s: 0.62, pose(t, P) {
      perched(P); stand(P, o.pitch - 4); const a = TAU * t;
      P.rot('body', 0, 0, 5 * S(a)); P.rot('neck', 7 * S(2 * a)); P.rot('head', -7 * S(2 * a)); P.pos('body', 0, 0.004 * Math.cos(2 * a), 0);
      each((s, q) => { const f = a + (q > 0 ? 0 : Math.PI), l = Math.max(0, Math.cos(f)); P.rot(`leg${s}`, -22 * S(f) - 22 * l); P.rot(`shank${s}`, 46 * l); P.rot(`foot${s}`, 22 * S(f) - 10 * l); });
    } }]),
    { name: 'death', s: 0.7, loop: false, pose(t, P) {
      const k = ss(0, 0.8, t); each((s, q) => { P.scale(`fold${s}`, 0.02); P.scale(`leg${s}`, 0.6); P.rot(`leg${s}`, 80); P.rot(`wing${s}`, 0, -q * 24 * k, -q * (o.droop + 4) * k * (q > 0 ? 1 : 0.4)); P.rot(`arm${s}`, 0, q * 30 * k); P.rot(`hand${s}`, 0, q * (q > 0 ? 34 : 52) * k, 0); });
      P.pos('body', 0, -(H - o.body[1] - 0.004) * k, 0); P.rot('body', 4 * k, 0, 8 * k); P.rot('neck', 16 * k, 26 * k); P.rot('head', 6 * k, 22 * k);
    } },
  ];
  return { skel, build, clips };
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
