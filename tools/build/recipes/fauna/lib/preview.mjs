/** A small software view of a fauna mesh in a pose (Node only; for looking while modelling, never shipped). */
import sharp from 'sharp';
import { V } from './mesh.mjs';
import { poseAt, worldOf, skinPoint } from './rig.mjs';

/** views: [{ yaw, pitch, clip, t }] laid side by side. */
export async function preview(sp, views, file, { size = 420, span = null } = {}) {
  const W = views.length * size, buf = Buffer.alloc(W * size * 3, 90);
  for (let k = 0; k < views.length; k++) {
    const { yaw = 90, pitch = 10, clip, t = 0 } = views[k];
    const c = clip ? sp.clips.find((q) => q.name === clip) : { name: 'rest', pose() {} };
    const M = worldOf(sp.skel, poseAt(sp.skel, c, t));
    const pts = sp.mesh.v.map((v) => skinPoint(sp.skel, M, v.p, v.w));
    const cy = Math.cos(yaw * Math.PI / 180), sy = Math.sin(yaw * Math.PI / 180), cp = Math.cos(pitch * Math.PI / 180), spt = Math.sin(pitch * Math.PI / 180);
    const view = (p) => { const x = cy * p[0] - sy * p[2], z = sy * p[0] + cy * p[2]; return [x, cp * p[1] - spt * z, spt * p[1] + cp * z]; };
    const Q = pts.map(view);
    const lo = [1e9, 1e9], hi = [-1e9, -1e9];
    for (const q of Q) { lo[0] = Math.min(lo[0], q[0]); hi[0] = Math.max(hi[0], q[0]); lo[1] = Math.min(lo[1], q[1]); hi[1] = Math.max(hi[1], q[1]); }
    const sc = (size * 0.9) / (span || Math.max(hi[0] - lo[0], hi[1] - lo[1])), mx = (lo[0] + hi[0]) / 2, my = (lo[1] + hi[1]) / 2;
    const zb = new Float32Array(size * size).fill(-1e9), L = V.norm([0.5, 0.8, 0.6]);
    for (let i = 0; i < sp.mesh.i.length; i += 3) {
      const [a, b, d] = [sp.mesh.i[i], sp.mesh.i[i + 1], sp.mesh.i[i + 2]], A = Q[a], B = Q[b], C = Q[d];
      const X = (q) => size / 2 + (q[0] - mx) * sc, Y = (q) => size / 2 - (q[1] - my) * sc;
      const x0 = X(A), y0 = Y(A), x1 = X(B), y1 = Y(B), x2 = X(C), y2 = Y(C), ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (ar >= 0) continue;   // back face (y flipped)
      const g = V.norm(V.cross(V.sub(B, A), V.sub(C, A))), vn = [a, b, d].map((j) => sp.mesh.v[j]);
      const n0 = vn.map((v) => view(v.n));   // the rest normal: near enough to look at, flat where the pose turns it far
      for (let py = Math.max(0, Math.floor(Math.min(y0, y1, y2))); py <= Math.min(size - 1, Math.ceil(Math.max(y0, y1, y2))); py++) for (let px = Math.max(0, Math.floor(Math.min(x0, x1, x2))); px <= Math.min(size - 1, Math.ceil(Math.max(x0, x1, x2))); px++) {
        const w0 = ((x1 - px - 0.5) * (y2 - py - 0.5) - (x2 - px - 0.5) * (y1 - py - 0.5)) / ar, w1 = ((x2 - px - 0.5) * (y0 - py - 0.5) - (x0 - px - 0.5) * (y2 - py - 0.5)) / ar, w2 = 1 - w0 - w1;
        if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
        const z = w0 * A[2] + w1 * B[2] + w2 * C[2];
        if (z <= zb[py * size + px]) continue;
        zb[py * size + px] = z;
        let n = V.norm([0, 1, 2].map((m) => n0[0][m] * w0 + n0[1][m] * w1 + n0[2][m] * w2));
        if (V.dot(n, g) < 0.4) n = g;
        const dl = 0.28 + 0.2 * (n[1] * 0.5 + 0.5) + 0.75 * Math.max(0, V.dot(n, L)), o = (py * W + k * size + px) * 3;
        for (let m = 0; m < 3; m++) { const v = (vn[0].c[m] * w0 + vn[1].c[m] * w1 + vn[2].c[m] * w2) * dl; buf[o + m] = Math.min(255, Math.round(255 * Math.max(0, v) ** (1 / 2.2))); }
      }
    }
  }
  await sharp(buf, { raw: { width: W, height: size, channels: 3 } }).png().toFile(file);
}
