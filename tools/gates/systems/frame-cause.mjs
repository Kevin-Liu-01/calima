/**
 * WHY WAS A FRAME SLOW? (R-M4-16) The first hour's row allows no frame over 50 ms. A slow frame with no named cause
 * fails it. This file names the cause of every frame over 50 ms, in plain words, for the run's report.
 *
 * Two sources of facts, both recorded while she plays:
 *   1. The late-shader preload (tools/perf/hour-hitch-preload.mjs) already writes one record for every frame over
 *      25 ms into <run>/late-programs/*.json: the game's own frame time (js, sim), the GL calls in that frame (shader
 *      links, texture uploads; count and ms), new programs / geometries / textures, the change in the JS heap, and the
 *      five slowest game systems.
 *   2. `installParts` (below, put into the page by the runner) times the methods INSIDE her update: the player, her
 *      animator, her hero kit and cloth, and anything they own that has methods (depth 2), plus three's Raycaster. So a
 *      slow `Player.update` is named down to the part that took the time.
 *
 * `frameCause(f)` reads one frame's facts and says what held it:
 *   shaders   a shader was compiled or linked (gl link/compile/status ms, new programs)
 *   textures  a texture was uploaded or decoded into the GPU (tex* calls ms, new textures)
 *   geometry  a vertex buffer was uploaded (bufferData ms, new geometries)
 *   loading   a task outside the game's frame (a fetch, a decode, a worker message) ran inside the interval
 *   garbage   the JS heap shrank by 8 MB or more inside the frame: the garbage collector ran
 *   page      the game's own frame code ran long (named: the system, then the part inside it)
 *   outside   the game's frame code was short and nothing above happened: the time went to the browser (its
 *             compositor, the GPU process, headless Chrome), outside the game
 *   unknown   no record of the frame (it cannot be named; it fails R-M4-16)
 * A frame can have more than one cause; `cause` is the biggest, `also` the rest, `words` one plain sentence.
 *
 *   node tools/gates/systems/frame-cause.mjs --run <run dir> [--over 50]     prints the causes of a finished run
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Thresholds (ms or MB). A GL cost or a task under these is not a cause. */
export const CAUSE = Object.freeze({ glMs: 5, taskMs: 10, heapDropMB: 8, pageMs: 25, outsideJsMs: 16 });

const SHADER_GL = ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog'];
const TEX_GL = ['texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'compressedTexImage2D',
  'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D', 'generateMipmap'];
const GEO_GL = ['bufferData', 'bufferSubData'];
const glMs = (gl, names) => names.reduce((s, k) => s + (Array.isArray(gl?.[k]) ? Number(gl[k][1]) || 0 : 0), 0);
const r1 = (v) => Math.round(v * 10) / 10;

/**
 * The cause of one slow frame.
 * @param {{ ms: number, rec?: object|null, parts?: [string, number][]|null, heapD?: number|null }} f
 *   ms: the frame's length; rec: the preload's record of it (or null); parts: the runner's part timings; heapD: MB
 * @returns {{ cause: string, ms: number|null, words: string, also: {cause: string, ms: number|null, words: string}[] }}
 */
export function frameCause({ ms, rec = null, parts = null, heapD = null }) {
  if (!rec && !parts) return { cause: 'unknown', ms: null, words: `${ms} ms frame: no record of it, so its cause cannot be named`, also: [] };
  const found = [];
  const gl = rec?.gl || {};
  const info = rec?.info || {};
  const sh = glMs(gl, SHADER_GL);
  if (sh >= CAUSE.glMs || (info.p > 0 && sh > 1)) found.push({ cause: 'shaders', ms: r1(sh), words: `building shaders: ${r1(sh)} ms of shader compile and link${info.p > 0 ? `, ${info.p} new program(s)` : ''}${rec?.programsOf?.length ? ` (${rec.programsOf.slice(0, 2).join('; ')})` : ''}` });
  const tx = glMs(gl, TEX_GL);
  if (tx >= CAUSE.glMs) found.push({ cause: 'textures', ms: r1(tx), words: `uploading textures: ${r1(tx)} ms${info.x > 0 ? `, ${info.x} new texture(s)` : ''}${rec?.texNew?.length ? ` (${rec.texNew.slice(0, 2).map((t) => t.name || t.who).join('; ')})` : ''}` });
  const geo = glMs(gl, GEO_GL);
  if (geo >= CAUSE.glMs) found.push({ cause: 'geometry', ms: r1(geo), words: `uploading geometry: ${r1(geo)} ms of vertex buffers${info.g > 0 ? `, ${info.g} new` : ''}` });
  // a task that is not the game's frame callback (a fetch's handler, a worker's message, a timer), inside the interval
  const tasks = (rec?.loaf || []).flatMap((l) => l.scripts || []).filter((s) => s.inv !== 'FrameRequestCallback' && !/^FrameRequestCallback/.test(s.type || '') && s.type !== 'user-callback' && (s.d ?? 0) >= CAUSE.taskMs);
  if (tasks.length) {
    const t = tasks.reduce((s, x) => s + x.d, 0);
    found.push({ cause: 'loading', ms: r1(t), words: `a task outside the game's frame: ${tasks.slice(0, 2).map((s) => `${s.inv || s.type} ${s.fn || ''} ${s.d} ms`.trim()).join('; ')}` });
  }
  const dh = rec?.heapD ?? heapD;
  if (dh != null && dh <= -CAUSE.heapDropMB) found.push({ cause: 'garbage', ms: null, words: `collecting garbage: the JS heap shrank ${Math.abs(r1(dh))} MB inside the frame` });
  const js = rec?.lf?.js ?? null;
  const sys = rec?.sys || [];
  const topParts = (parts || []).filter(([k]) => !/^Player\.update$/.test(k)).slice(0, 3);
  const pageMs = js ?? (sys[0]?.[1] ?? (parts?.[0]?.[1] ?? 0));
  if (pageMs >= CAUSE.pageMs) {
    const sysW = sys.length ? `${sys[0][0]} ${sys[0][1]} ms` : null;
    const partW = topParts.length ? topParts.map(([k, v]) => `${k} ${v} ms`).join(', ') : null;
    found.push({ cause: 'page', ms: r1(pageMs), words: `the game's own frame code ran ${r1(pageMs)} ms${sysW ? `, most in ${sysW}` : ''}${partW ? ` (inside it: ${partW})` : ''}` });
  }
  if (!found.length || (found.every((x) => x.cause === 'garbage') && js != null && js < CAUSE.outsideJsMs)) {
    const w = js != null ? `the game's own frame code ran only ${r1(js)} ms and nothing loaded, built or uploaded; the other ${r1(ms - js)} ms went to the browser (compositor, GPU process or headless Chrome), outside the game`
      : 'nothing in the game was recorded as slow; the time went to the browser, outside the game';
    found.unshift({ cause: 'outside', ms: js != null ? r1(ms - js) : null, words: w });
  }
  // the biggest first (a garbage collection has no ms of its own: it ranks after any cause that has one)
  found.sort((a, b) => (b.ms ?? -1) - (a.ms ?? -1));
  const [top, ...also] = found;
  return { cause: top.cause, ms: top.ms, words: `${ms} ms frame: ${[top, ...also].map((x) => x.words).join('; and ')}`, also };
}

/** Every frame record the preload wrote under `dir` (late-programs), with the file it came from. */
export function preloadFrames(dir) {
  if (!dir || !existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((x) => /^hour-hitch(-child-\d+)?\.json$/.test(x)).sort()) {
    let j = null;
    try { j = JSON.parse(readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
    for (const L of j.launches || []) for (const r of L.long || []) out.push({ file: f, ...r });
  }
  return out;
}

/**
 * Match a runner's slow frame (epoch ms `at`, length `ms`) to the preload's record of the same frame: the record whose
 * epoch time is nearest to `at` (within `tolMs`) and whose length is within 1 ms. Returns the record or null.
 */
export function matchRecord(frame, recs, tolMs = 40) {
  if (!frame || frame.at == null) return null;
  let best = null, bd = Infinity;
  for (const r of recs) {
    if (r.ep == null || Math.abs((r.d ?? 0) - frame.ms) > 1.05) continue;
    const d = Math.abs(r.ep - frame.at);
    if (d <= tolMs && d < bd) { bd = d; best = r; }
  }
  return best;
}

/**
 * Name the cause of each frame over `over` ms in a list of the runner's slow frames ({ ms, at, parts?, heapD? }).
 * Returns the frames with `cause` (the frameCause result) and a count of the ones left unnamed.
 */
export function nameCauses(frames, recs, over = 50) {
  const named = [];
  for (const q of frames || []) {
    if (!(q.ms > over)) continue;
    const rec = matchRecord(q, recs);
    named.push({ ...q, record: rec ? { file: rec.file, ep: rec.ep, lf: rec.lf ?? null, sys: rec.sys ?? null, heapD: rec.heapD ?? null, gl: rec.gl ?? null, info: rec.info ?? null } : null,
      cause: frameCause({ ms: q.ms, rec, parts: q.parts ?? null, heapD: q.heapD ?? null }) });
  }
  return { over, frames: named, unnamed: named.filter((x) => x.cause.cause === 'unknown').length };
}

/**
 * IN THE PAGE (serialised by evaluateOnNewDocument: no closure). Times the methods inside her update, once the game has
 * made her: her own class, and each object she owns (depth 2) whose class has methods and is not a three.js value
 * (vectors, matrices, meshes, materials, geometries), plus three's Raycaster (a camera or foot ray that meets a big mesh
 * is a classic slow frame). Every wrapped call adds two clock reads. `window.__fc.take(keep)` returns the frame's
 * slowest parts ([name, ms], over 0.5 ms, slowest first) when `keep`, and starts the next frame.
 */
export function installParts() {
  const FC = (window.__fc = { wrapped: 0, classes: [], take: () => null, g: 1, touched: [] });
  const MARK = '__fcWrapped';
  const skip = (o) => !o || typeof o !== 'object' || o.isObject3D || o.isMaterial || o.isBufferGeometry || o.isTexture || o.isVector2
    || o.isVector3 || o.isVector4 || o.isQuaternion || o.isMatrix3 || o.isMatrix4 || o.isEuler || o.isColor || o.isBox3 || o.isSphere
    || o.isPlane || o.isRay || o.isBufferAttribute || o.isInterleavedBufferAttribute || o.isAnimationAction || o.isAnimationClip
    || ArrayBuffer.isView(o) || Array.isArray(o) || o instanceof Map || o instanceof Set || o instanceof WeakMap || o instanceof Node || o === window;
  const wrapProto = (proto, cls) => {
    if (!proto || proto === Object.prototype || Object.prototype.hasOwnProperty.call(proto, MARK)) return;
    Object.defineProperty(proto, MARK, { value: true });
    for (const k of Object.getOwnPropertyNames(proto)) {
      if (k === 'constructor') continue;
      const d = Object.getOwnPropertyDescriptor(proto, k);
      if (!d || typeof d.value !== 'function' || !d.writable) continue;
      const f = d.value, key = `${cls}.${k}`;
      const e = { ms: 0, g: 0, key };
      const w = function (...a) {
        const t = performance.now();
        try { return f.apply(this, a); } finally {
          if (e.g !== FC.g) { e.g = FC.g; e.ms = 0; FC.touched.push(e); }
          e.ms += performance.now() - t;
        }
      };
      try { Object.defineProperty(proto, k, { ...d, value: w }); FC.wrapped++; } catch { /* */ }
    }
    FC.classes.push(cls);
  };
  const wrapObj = (o) => {
    let p = Object.getPrototypeOf(o);
    const cls = o.constructor?.name || 'anon';
    if (cls === 'Object' || cls === 'anon') return;
    while (p && p !== Object.prototype) { wrapProto(p, p.constructor?.name || cls); p = Object.getPrototypeOf(p); }
  };
  FC.take = (keep) => {
    let out = null;
    if (keep && FC.touched.length) {
      out = FC.touched.filter((e) => e.ms > 0.5).sort((a, b) => b.ms - a.ms).slice(0, 8).map((e) => [e.key, Math.round(e.ms * 10) / 10]);
    }
    FC.g++; FC.touched.length = 0;
    return out;
  };
  const tryWrap = () => {
    const C = window.__CTX__, P = C?.player;
    if (!P || !P.animator) { setTimeout(tryWrap, 500); return; }
    // the game's shared systems (everything hung on the context: the engine, the terrain, the machines...) are not hers:
    // wrapping them would time every call the whole game makes. Only what she owns is timed
    const seen = new Set([C, ...Object.values(C).filter((v) => v && typeof v === 'object')]);
    const visit = (o, depth) => {
      if (skip(o) || (depth > 0 && seen.has(o))) return;
      seen.add(o);
      wrapObj(o);
      if (depth >= 2) return;
      for (const k of Object.keys(o)) { let v; try { v = o[k]; } catch { continue; } if (v && typeof v === 'object' && !skip(v)) visit(v, depth + 1); }
    };
    visit(P, 0);
    // three's Raycaster, by any instance the game made (its prototype is shared: every ray in the game is timed)
    try {
      const find = (o, d) => { if (!o || typeof o !== 'object' || d > 2) return null; if (o.isRaycaster || (o.ray && typeof o.intersectObjects === 'function')) return o; for (const k of Object.keys(o)) { const r = find(o[k], d + 1); if (r) return r; } return null; };
      const rc = find(P, 0);
      if (rc) wrapProto(Object.getPrototypeOf(rc), 'Raycaster');
    } catch { /* */ }
  };
  setTimeout(tryWrap, 500);
}

/* ------------------------------------------------------------------ the command line */
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const flag = (k, d = null) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const run = flag('--run');
  const over = Number(flag('--over', 50));
  if (!run) { console.error('usage: node tools/gates/systems/frame-cause.mjs --run <run dir> [--over 50]'); process.exit(2); }
  const recs = preloadFrames(path.join(run, 'late-programs'));
  const rep = existsSync(path.join(run, 'report.json')) ? JSON.parse(readFileSync(path.join(run, 'report.json'), 'utf8')) : null;
  // the runner's slow frames when the report has them; else every record the preload kept over `over`
  const frames = rep?.hitch?.long?.length ? rep.hitch.long.map((q) => ({ ...q, at: q.at ?? null }))
    : recs.filter((r) => r.d > over && !r.tool?.pause && !r.tool?.skip).map((r) => ({ ms: r.d, at: r.ep, beat: Object.values(r.stage || {}).filter(Boolean).at(-1) ?? null }));
  const res = nameCauses(frames.map((q) => (q.at == null ? { ...q, at: recs.find((r) => Math.abs(r.d - q.ms) < 0.06)?.ep ?? null } : q)), recs, over);
  for (const f of res.frames) console.log(`${f.leg != null ? `leg ${f.leg} ` : ''}${f.beat ?? ''}: ${f.cause.words}`);
  console.log(`${res.frames.length} frame(s) over ${over} ms, ${res.unnamed} with no named cause`);
}
