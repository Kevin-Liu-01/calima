/**
 * FAUNA RIGS AND GLBs (area H; FA1). A skeleton is { name: { p: parent | null, at: [x, y, z] } } with every bone's rest
 * turned to the world's axes (so a clip's rotation is about the bone's own head, in body axes: x pitches, y yaws, z
 * rolls). +Z is forward, +Y up, +X the animal's left, the feet at y = 0, metres. A clip is { name, s: seconds, loop,
 * pose(t, P) } with t 0..1 and P.rot(bone, x, y, z) / P.pos(bone, x, y, z) / P.scale(bone, k); it is sampled at FPS into
 * glTF channels. The GLB holds one skinned mesh (two levels on one vertex set: 'lod0' and 'lod1'), vertex colour (its
 * alpha the gloss), the skin and the clips; nothing else.
 */
import { Document, NodeIO, Logger } from '@gltf-transform/core';
import { quantize } from '@gltf-transform/functions';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

export const FPS = 24;
const D = Math.PI / 180;

export const quat = (x, y, z) => {   // degrees, XYZ order
  const c1 = Math.cos(x * D / 2), c2 = Math.cos(y * D / 2), c3 = Math.cos(z * D / 2), s1 = Math.sin(x * D / 2), s2 = Math.sin(y * D / 2), s3 = Math.sin(z * D / 2);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3];
};

/** The pose of a clip at t: { bone: { r: [x,y,z,w], t: [x,y,z], s } } (local). */
export function poseAt(skel, clip, t) {
  const R = {}, T = {}, S = {};
  clip.pose(t, {
    rot: (b, x = 0, y = 0, z = 0) => { if (!skel[b]) throw new Error(`clip ${clip.name}: no bone ${b}`); const q = R[b] || (R[b] = [0, 0, 0]); q[0] += x; q[1] += y; q[2] += z; },
    pos: (b, x = 0, y = 0, z = 0) => { const q = T[b] || (T[b] = [0, 0, 0]); q[0] += x; q[1] += y; q[2] += z; },
    scale: (b, k) => { S[b] = k; },
  });
  const out = {};
  for (const [n, b] of Object.entries(skel)) {
    const p = b.p ? skel[b.p].at : [0, 0, 0], d = T[n] || [0, 0, 0];
    out[n] = { r: quat(...(R[n] || [0, 0, 0])), t: [b.at[0] - p[0] + d[0], b.at[1] - p[1] + d[1], b.at[2] - p[2] + d[2]], s: S[n] ?? 1 };
  }
  return out;
}

/** World 3x4 matrices of a pose (row-major 12), bone order of the skeleton. */
export function worldOf(skel, pose) {
  const W = {};
  for (const [n, b] of Object.entries(skel)) {
    const { r: [x, y, z, w], t, s } = pose[n];
    const m = [s * (1 - 2 * (y * y + z * z)), s * 2 * (x * y - z * w), s * 2 * (x * z + y * w), t[0], s * 2 * (x * y + z * w), s * (1 - 2 * (x * x + z * z)), s * 2 * (y * z - x * w), t[1], s * 2 * (x * z - y * w), s * 2 * (y * z + x * w), s * (1 - 2 * (x * x + y * y)), t[2]];
    if (!b.p) { W[n] = m; continue; }
    const P = W[b.p], o = new Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = P[i * 4] * m[j] + P[i * 4 + 1] * m[4 + j] + P[i * 4 + 2] * m[8 + j] + (j === 3 ? P[i * 4 + 3] : 0);
    W[n] = o;
  }
  return W;
}

/** Skin a vertex by a pose's world matrices (rest = heads, no rotation). */
export function skinPoint(skel, W, p, w) {
  const o = [0, 0, 0];
  for (const [b, k] of w) {
    const m = W[b], h = skel[b].at, x = p[0] - h[0], y = p[1] - h[1], z = p[2] - h[2];
    for (let i = 0; i < 3; i++) o[i] += k * (m[i * 4] * x + m[i * 4 + 1] * y + m[i * 4 + 2] * z + m[i * 4 + 3]);
  }
  return o;
}

/** Simplify a mesh's index to a level of about `tris` triangles on the same vertices. */
export async function level(mesh, tris) {
  await MeshoptSimplifier.ready;
  const P = new Float32Array(mesh.v.flatMap((v) => v.p)), I = new Uint32Array(mesh.i);
  let [out] = MeshoptSimplifier.simplify(I, P, 3, tris * 3, 0.25, []);
  if (out.length / 3 > tris * 1.35) [out] = MeshoptSimplifier.simplifySloppy(I, P, 3, null, tris * 3, 1);
  return out;
}

/** Write one species. */
export async function writeFauna({ id, skel, mesh, clips, lod1 = 700, file, recipe }) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)), buf = doc.createBuffer(), scene = doc.createScene(id);
  const names = Object.keys(skel), index = Object.fromEntries(names.map((n, i) => [n, i])), nodes = {};
  for (const n of names) {
    const b = skel[n], p = b.p ? skel[b.p].at : [0, 0, 0];
    nodes[n] = doc.createNode(n).setTranslation([b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]]);
    if (b.p) nodes[b.p].addChild(nodes[n]); else scene.addChild(nodes[n]);
  }
  const ibm = new Float32Array(names.length * 16);
  names.forEach((n, i) => { const h = skel[n].at; ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -h[0], -h[1], -h[2], 1], i * 16); });
  const skin = doc.createSkin(id).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(ibm).setBuffer(buf)).setSkeleton(nodes[names[0]]);
  for (const n of names) skin.addJoint(nodes[n]);
  const nV = mesh.v.length, pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), col = new Float32Array(nV * 4), jo = new Uint8Array(nV * 4), we = new Float32Array(nV * 4);
  mesh.v.forEach((v, i) => {
    pos.set(v.p, i * 3); nor.set(v.n, i * 3); col.set([...v.c, 1 - v.g], i * 4);   // alpha: 1 rough .. 0 glossy
    if (!v.w.length) throw new Error(`${id}: vertex ${i} has no bone`);
    v.w.slice(0, 4).forEach(([b, k], j) => { if (!(b in index)) throw new Error(`${id}: no bone ${b}`); jo[i * 4 + j] = index[b]; we[i * 4 + j] = k; });
  });
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const A = { POSITION: acc('VEC3', pos), NORMAL: acc('VEC3', nor), COLOR_0: acc('VEC4', col), JOINTS_0: acc('VEC4', jo), WEIGHTS_0: acc('VEC4', we) };
  const mat = doc.createMaterial(`fauna-${id}`).setRoughnessFactor(0.9).setMetallicFactor(0);
  const l1 = await level(mesh, lod1), stats = {};
  for (const [name, ix] of [['lod0', Uint32Array.from(mesh.i)], ['lod1', Uint32Array.from(l1)]]) {
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', nV < 65535 ? Uint16Array.from(ix) : ix));
    for (const [k, a] of Object.entries(A)) prim.setAttribute(k, a);
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(`${id}-${name}`).addPrimitive(prim)).setSkin(skin));
    stats[name] = ix.length / 3;
  }
  const clipStats = {};
  for (const c of clips) {
    const N = Math.max(2, Math.round(c.s * FPS)) + 1, anim = doc.createAnimation(c.name);
    const times = acc('SCALAR', Float32Array.from({ length: N }, (_, i) => (i / (N - 1)) * c.s));
    const tr = names.map(() => ({ r: new Float32Array(N * 4), t: new Float32Array(N * 3), s: new Float32Array(N * 3) }));
    for (let i = 0; i < N; i++) {
      const P = poseAt(skel, c, i / (N - 1));
      names.forEach((n, b) => { const q = P[n]; tr[b].r.set(q.r, i * 4); tr[b].t.set(q.t, i * 3); tr[b].s.set([q.s, q.s, q.s], i * 3); });
    }
    const moves = (a, w) => { for (let i = w; i < a.length; i++) if (Math.abs(a[i] - a[i % w]) > 1e-5) return true; return false; };
    const rest = (a, w, r) => { for (let k = 0; k < w; k++) if (Math.abs(a[k] - r[k]) > 1e-5) return false; return true; };
    let ch = 0;
    names.forEach((n, b) => {
      const p = skel[n].p ? skel[skel[n].p].at : [0, 0, 0], r0 = [skel[n].at[0] - p[0], skel[n].at[1] - p[1], skel[n].at[2] - p[2]];
      for (const [path2, arr, w, type, rr] of [['rotation', tr[b].r, 4, 'VEC4', [0, 0, 0, 1]], ['translation', tr[b].t, 3, 'VEC3', r0], ['scale', tr[b].s, 3, 'VEC3', [1, 1, 1]]]) {
        if (!moves(arr, w) && rest(arr, w, rr)) continue;
        const sm = doc.createAnimationSampler().setInput(times).setOutput(acc(type, arr)).setInterpolation('LINEAR');
        anim.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(nodes[n]).setTargetPath(path2).setSampler(sm));
        ch++;
      }
    });
    anim.setExtras({ loop: c.loop !== false });
    clipStats[c.name] = { s: c.s, frames: N, channels: ch };
  }
  await MeshoptEncoder.ready;
  await doc.transform(quantize({ pattern: /^(NORMAL|COLOR_0|WEIGHTS_0)$/, quantizeNormal: 8, quantizeColor: 8, quantizeWeight: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const asset = doc.getRoot().getAsset();
  asset.generator = 'CALIMA tools/build';
  asset.extras = {
    provenance: { generator: 'CALIMA tools/build', recipe, sources: [], licence: 'project-original' },
    r5Stats: { tris: stats.lod0, verts: nV, materials: 1, meshes: 2, textures: 0, bones: names.length },
    fauna: { id, lod0: stats.lod0, lod1: stats.lod1, clips: clipStats },
  };
  const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const bytes = await io.writeBinary(doc);
  if (file) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, bytes); }
  return { id, bytes: bytes.byteLength, tris: stats.lod0, lod1: stats.lod1, verts: nV, bones: names.length, clips: clipStats };
}
