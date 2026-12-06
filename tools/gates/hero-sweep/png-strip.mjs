/**
 * A tiny picture maker for Node rows: dots and lines on a grid of panels, written as a PNG (no browser, no packages).
 * Used by roll-row.mjs to draw the roll as a strip of side-on and 3/4 pictures of her points.
 *
 *   const S = makeStrip({ cols: 8, rows: 2, w: 200, h: 200 });
 *   S.dot(col, row, x, y, [r, g, b], size); S.line(col, row, x0, y0, x1, y1, [r, g, b], width);
 *   writeFileSync('out.png', S.png());
 * x and y are in the panel's pixels (0,0 top left).
 */
import { deflateSync } from 'zlib';

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

export function makeStrip({ cols, rows = 1, w = 200, h = 200, bg = [245, 243, 236] }) {
  const W = cols * w, H = rows * h, px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) { px[i * 3] = bg[0]; px[i * 3 + 1] = bg[1]; px[i * 3 + 2] = bg[2]; }
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const S = {
    W, H,
    dot(col, row, x, y, c, s = 1) {
      const ox = col * w, oy = row * h;
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      for (let dy = -s + 1; dy < s; dy++) for (let dx = -s + 1; dx < s; dx++) {
        const X = Math.round(x) + dx, Y = Math.round(y) + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h) put(ox + X, oy + Y, c);
      }
    },
    line(col, row, x0, y0, x1, y1, c, s = 1) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let i = 0; i <= n; i++) S.dot(col, row, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, s);
    },
    /** a panel's frame line, so the panels read apart */
    frame(col, row, c = [190, 186, 176]) { for (let x = 0; x < w; x++) { S.dot(col, row, x, 0, c); S.dot(col, row, x, h - 1, c); } for (let y = 0; y < h; y++) { S.dot(col, row, 0, y, c); S.dot(col, row, w - 1, y, c); } },
    png() {
      const raw = Buffer.alloc((W * 3 + 1) * H);
      for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
      const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    },
  };
  return S;
}
