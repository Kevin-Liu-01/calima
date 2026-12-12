/**
 * MERGE VERTICES, FAST (Milestone 4 area I, engine perf: EN1 `A-region-hitch`). three's BufferGeometryUtils.mergeVertices
 * keys each vertex by a STRING of its rounded attribute values; on the Flank's streamed build (the wall's strata, the
 * sabinas) that string work was the largest single cost (about 200 ms of main thread in Node at 0655c63f). This is
 * the same function with the key kept as numbers: every vertex's values are rounded exactly as three rounds them
 * (Math.trunc(v * 10^log10(1/tol) + tol/2 * 10^...)), two vertices merge when every rounded value is equal (the strings
 * were equal exactly then: -0 and 0 print alike and compare equal; NaN prints alike and is matched here by name), and
 * the result is built as three builds it (the first vertex of each class kept, in order; the attributes remapped
 * the same way; the index set from a plain array). Same output, byte for byte (tools/perf/merge-vertices.test.mjs).
 *
 *   mergeVertices(geometry, tolerance = 1e-4) -> BufferGeometry
 */
const GET = ['getX', 'getY', 'getZ', 'getW'];
const same = (a, b) => a === b || (a !== a && b !== b);

function remap(attribute, src, buffers) {
  const interleaved = attribute.isInterleavedBufferAttribute;
  const source = interleaved ? attribute.data : attribute;
  const stride = interleaved ? source.stride : attribute.itemSize;
  let data = interleaved ? buffers.get(source) : undefined;
  if (data === undefined) {
    const n = src.length, array = new source.array.constructor(n * stride), from = source.array;
    for (let i = 0; i < n; i++) { const o = src[i] * stride, d = i * stride; for (let j = 0; j < stride; j++) array[d + j] = from[o + j]; }
    data = interleaved ? new source.constructor(array, stride, source.meshPerAttribute) : new attribute.constructor(array, attribute.itemSize, attribute.normalized, attribute.meshPerAttribute);
    data.setUsage(source.usage);
    if (interleaved) buffers.set(source, data);
  }
  const result = interleaved ? new attribute.constructor(data, attribute.itemSize, attribute.offset, attribute.normalized) : data;
  result.name = attribute.name;
  if (!interleaved) result.gpuType = attribute.gpuType;
  return result;
}

export function mergeVertices(geometry, tolerance = 1e-4) {
  tolerance = Math.max(tolerance, Number.EPSILON);
  const indices = geometry.getIndex();
  const positions = geometry.getAttribute('position');
  const count = indices ? indices.count : positions.count;
  const names = Object.keys(geometry.attributes);
  const attrs = names.map((n) => geometry.getAttribute(n));
  let K = 0;
  for (const a of attrs) K += a.itemSize;
  const half = tolerance * 0.5, mult = Math.pow(10, Math.log10(1 / tolerance)), add = half * mult;
  // every reference's rounded values, then classes by an open-addressed table keyed on a hash of them
  // (a plain attribute is read from its array, as its getX would read it; an interleaved or normalized one through
  // the getters, which unpack it)
  const q = new Float64Array(count * K);
  const idx = indices ? indices.array : null;
  let off = 0;
  for (const a of attrs) {
    const n = a.itemSize, plain = !a.isInterleavedBufferAttribute && !a.normalized, arr = a.array;
    for (let i = 0; i < count; i++) {
      const index = idx ? idx[i] : i;
      const o = i * K + off;
      if (plain) for (let k = 0; k < n; k++) q[o + k] = Math.trunc(arr[index * n + k] * mult + add);
      else for (let k = 0; k < n; k++) q[o + k] = Math.trunc(a[GET[k]](index) * mult + add);
    }
    off += n;
  }
  let size = 1; while (size < count * 2) size <<= 1;
  const table = new Int32Array(size).fill(-1);   // -> the first reference i of the class
  const classOf = new Int32Array(count);
  const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
  const src = [], newIndices = new Array(count);
  let next = 0;
  for (let i = 0; i < count; i++) {
    const o = i * K;
    let h = 2166136261;
    for (let k = 0; k < K; k++) {
      const v = q[o + k];
      f64[0] = v === 0 ? 0 : v !== v ? NaN : v;   // -0 as 0, one NaN
      h = Math.imul(h ^ u32[0], 16777619); h = Math.imul(h ^ u32[1], 16777619);
    }
    let s = (h >>> 0) & (size - 1);
    for (;;) {
      const j = table[s];
      if (j < 0) { table[s] = i; classOf[i] = next; src.push(idx ? idx[i] : i); newIndices[i] = next++; break; }
      let eq = true;
      const p = j * K;
      for (let k = 0; k < K; k++) if (!same(q[o + k], q[p + k])) { eq = false; break; }
      if (eq) { newIndices[i] = classOf[j]; break; }
      s = (s + 1) & (size - 1);
    }
  }
  const result = geometry.clone();
  const buffers = new Map();
  for (const name in geometry.attributes) result.setAttribute(name, remap(geometry.attributes[name], src, buffers));
  for (const name in geometry.morphAttributes) result.morphAttributes[name] = geometry.morphAttributes[name].map((a) => remap(a, src, buffers));
  result.setIndex(newIndices);
  return result;
}
