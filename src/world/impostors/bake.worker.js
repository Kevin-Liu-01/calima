/**
 * M3.11 (area F, EF8): the impostor bake off the main thread. Message { seed, n, frame, ss, format: 'bc3' | 'rgba8' };
 * answer { geo, bake (numbers only), albedo, normal (levels: 8-bit RGBA or BC3 blocks), format, ms: { bake, encode } }.
 * The tree's arrays come back too, so the page draws the same mesh the atlas was baked from.
 */
import { laurelGeometry } from './laurel.js';
import { bakeImpostor, toRGBA8 } from './bake.js';
import { encodeBC3 } from './bc.js';

self.onmessage = (e) => {
  const { seed = 7, n = 12, frame = 128, ss = 4, format = 'bc3' } = e.data || {};
  try {
    const geo = laurelGeometry({ seed });
    const b = bakeImpostor(geo, { n, frame, ss });
    const t0 = Date.now();
    let albedo = toRGBA8(b.albedo, 'albedo'), normal = toRGBA8(b.normal, 'normal');
    if (format === 'bc3') {
      albedo = albedo.map((l) => ({ width: l.width, height: l.height, data: encodeBC3(l.data, l.width, l.height) }));
      normal = normal.map((l) => ({ width: l.width, height: l.height, data: encodeBC3(l.data, l.width, l.height) }));
    }
    const encodeMs = Date.now() - t0;
    const transfer = [geo.position.buffer, geo.normal.buffer, geo.color.buffer, ...albedo.map((l) => l.data.buffer), ...normal.map((l) => l.data.buffer)];
    self.postMessage({ ok: true, geo, bake: { n: b.n, frame: b.frame, normalFrame: b.normalFrame, centre: b.centre, radius: b.radius, pad: b.pad, coverage: b.coverage },
      albedo, normal, format, ms: { bake: b.ms, encode: encodeMs } }, transfer);
  } catch (err) {
    self.postMessage({ ok: false, error: String(err && err.stack || err) });
  }
};
