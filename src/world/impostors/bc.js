/**
 * M3.11 (area F, EF8): a small BC3 (DXT5) block encoder for the impostor atlases, so they sit on the GPU at one
 * byte a texel (WEBGL_compressed_texture_s3tc; the page falls back to RGBA8 when the GPU does not offer it and says
 * so). Colour: the 16 texels' principal axis, its two extremes as 5:6:5 endpoints, each texel to the nearest of the
 * four palette entries (always the four-colour order, c0 > c1). Alpha: min and max as the endpoints, eight-value
 * mode, nearest index. Pure; runs in Node and in a worker.
 *
 *   encodeBC3(rgba8: Uint8Array, width, height) -> Uint8Array (width/4 * height/4 * 16 bytes)
 *   decodeBC3(bytes, width, height) -> Uint8Array RGBA8 (for the tests)
 */

const q5 = (v) => Math.max(0, Math.min(31, Math.round(v * 31 / 255)));
const q6 = (v) => Math.max(0, Math.min(63, Math.round(v * 63 / 255)));
const e5 = (v) => (v << 3) | (v >> 2);
const e6 = (v) => (v << 2) | (v >> 4);
const pack565 = (r, g, b) => (q5(r) << 11) | (q6(g) << 5) | q5(b);
const unpack565 = (c) => [e5((c >> 11) & 31), e6((c >> 5) & 63), e5(c & 31)];

export function encodeBC3(src, width, height) {
  if (width % 4 || height % 4) throw new Error(`BC3 needs sizes in multiples of 4 (${width} x ${height})`);
  const bw = width / 4, bh = height / 4;
  const out = new Uint8Array(bw * bh * 16);
  const R = new Float32Array(16), G = new Float32Array(16), B = new Float32Array(16), A = new Uint8Array(16);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let mr = 0, mg = 0, mb = 0;
    for (let p = 0; p < 16; p++) {
      const o = ((by * 4 + (p >> 2)) * width + bx * 4 + (p & 3)) * 4;
      R[p] = src[o]; G[p] = src[o + 1]; B[p] = src[o + 2]; A[p] = src[o + 3];
      mr += R[p]; mg += G[p]; mb += B[p];
    }
    mr /= 16; mg /= 16; mb /= 16;
    const o = (by * bw + bx) * 16;
    // --- alpha block
    let amin = 255, amax = 0;
    for (let p = 0; p < 16; p++) { if (A[p] < amin) amin = A[p]; if (A[p] > amax) amax = A[p]; }
    out[o] = amax; out[o + 1] = amin;
    let lo = 0, hi = 0;                                                // texels 0-7 and 8-15, 24 bits each
    if (amax > amin) {
      for (let p = 0; p < 16; p++) {
        const t = Math.round((amax - A[p]) / (amax - amin) * 7);      // 0 = amax .. 7 = amin
        const idx = t === 0 ? 0 : t === 7 ? 1 : t + 1;
        if (p < 8) lo |= idx << (3 * p); else hi |= idx << (3 * (p - 8));
      }
    }
    out[o + 2] = lo & 255; out[o + 3] = (lo >> 8) & 255; out[o + 4] = (lo >> 16) & 255;
    out[o + 5] = hi & 255; out[o + 6] = (hi >> 8) & 255; out[o + 7] = (hi >> 16) & 255;
    // --- colour block: the principal axis by power iteration on the covariance
    let cxx = 0, cxy = 0, cxz = 0, cyy = 0, cyz = 0, czz = 0;
    for (let p = 0; p < 16; p++) {
      const x = R[p] - mr, y = G[p] - mg, z = B[p] - mb;
      cxx += x * x; cxy += x * y; cxz += x * z; cyy += y * y; cyz += y * z; czz += z * z;
    }
    let vx = 1, vy = 1, vz = 1;
    for (let it = 0; it < 6; it++) {
      const nx = cxx * vx + cxy * vy + cxz * vz, ny = cxy * vx + cyy * vy + cyz * vz, nz = cxz * vx + cyz * vy + czz * vz;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) break;
      vx = nx / l; vy = ny / l; vz = nz / l;
    }
    let tmin = Infinity, tmax = -Infinity;
    for (let p = 0; p < 16; p++) {
      const t = (R[p] - mr) * vx + (G[p] - mg) * vy + (B[p] - mb) * vz;
      if (t < tmin) tmin = t; if (t > tmax) tmax = t;
    }
    let c0 = pack565(mr + vx * tmax, mg + vy * tmax, mb + vz * tmax);
    let c1 = pack565(mr + vx * tmin, mg + vy * tmin, mb + vz * tmin);
    let idxBits = 0;
    if (c0 === c1) {
      idxBits = 0;
    } else {
      if (c0 < c1) { const t = c0; c0 = c1; c1 = t; }
      const p0 = unpack565(c0), p1 = unpack565(c1);
      const pal = [p0, p1, [(2 * p0[0] + p1[0]) / 3, (2 * p0[1] + p1[1]) / 3, (2 * p0[2] + p1[2]) / 3], [(p0[0] + 2 * p1[0]) / 3, (p0[1] + 2 * p1[1]) / 3, (p0[2] + 2 * p1[2]) / 3]];
      for (let p = 0; p < 16; p++) {
        let best = 0, bd = Infinity;
        for (let k = 0; k < 4; k++) {
          const d = (R[p] - pal[k][0]) ** 2 + (G[p] - pal[k][1]) ** 2 + (B[p] - pal[k][2]) ** 2;
          if (d < bd) { bd = d; best = k; }
        }
        idxBits |= best << (2 * p);
      }
    }
    out[o + 8] = c0 & 255; out[o + 9] = c0 >> 8; out[o + 10] = c1 & 255; out[o + 11] = c1 >> 8;
    out[o + 12] = idxBits & 255; out[o + 13] = (idxBits >>> 8) & 255; out[o + 14] = (idxBits >>> 16) & 255; out[o + 15] = (idxBits >>> 24) & 255;
  }
  return out;
}

export function decodeBC3(bytes, width, height) {
  const bw = width / 4, bh = height / 4;
  const out = new Uint8Array(width * height * 4);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    const o = (by * bw + bx) * 16;
    const a0 = bytes[o], a1 = bytes[o + 1];
    const lo = bytes[o + 2] | (bytes[o + 3] << 8) | (bytes[o + 4] << 16), hi = bytes[o + 5] | (bytes[o + 6] << 8) | (bytes[o + 7] << 16);
    const ap = [a0, a1];
    if (a0 > a1) for (let i = 1; i <= 6; i++) ap.push(((7 - i) * a0 + i * a1) / 7);
    else { for (let i = 1; i <= 4; i++) ap.push(((5 - i) * a0 + i * a1) / 5); ap.push(0, 255); }
    const c0 = bytes[o + 8] | (bytes[o + 9] << 8), c1 = bytes[o + 10] | (bytes[o + 11] << 8);
    const p0 = unpack565(c0), p1 = unpack565(c1);
    const pal = [p0, p1, p0.map((v, k) => (2 * v + p1[k]) / 3), p0.map((v, k) => (v + 2 * p1[k]) / 3)];
    const idx = bytes[o + 12] | (bytes[o + 13] << 8) | (bytes[o + 14] << 16) | (bytes[o + 15] << 24);
    for (let p = 0; p < 16; p++) {
      const q = ((by * 4 + (p >> 2)) * width + bx * 4 + (p & 3)) * 4;
      const c = pal[(idx >>> (2 * p)) & 3];
      out[q] = Math.round(c[0]); out[q + 1] = Math.round(c[1]); out[q + 2] = Math.round(c[2]);
      out[q + 3] = Math.round(ap[p < 8 ? (lo >> (3 * p)) & 7 : (hi >> (3 * (p - 8))) & 7]);
    }
  }
  return out;
}
