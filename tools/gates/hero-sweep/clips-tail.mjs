/**
 * (M4 w16, the tails lane, R-M4-56) THE TAIL PROBE CLIPS: the wrap's tails read in the page, step by step, while a
 * handling clip is filmed. Merged into session.mjs's clips through clips-cloth.mjs. Each `tp...` clip is the handling clip
 * of the same name (clips-handling.mjs: same frame, lens and inputs) with `TAIL_PROBE` wrapped round its page code: after
 * every sim step (the game's frame, its render included) it records what the Node tail tests read, and the clip's js
 * returns that list (session.mjs keeps it as run.json clips[].probe).
 *
 * Per step (metres, her character frame, from the head joint; `F` the skull's level forward):
 *   k          the step (1 = the first sim step of the clip; the clip's frame k-1 is the image after it)
 *   pa / pl / pv  the tail particles as drawn (each plus its drawing offset), plus the strip's half-width 0.045: the most
 *                 any reaches ahead along F (tail-side.test.mjs's tailAheadM), and that particle's side (+ her left) and
 *                 height
 *   va / vl / vv  the same for the wrap's TAIL VERTICES as the page skins them (no half-width): the drawn sheet
 *   win         window counts as tail-face.test.mjs reads them (particles more than 0.05 m ahead of the skull's centre,
 *               chin to brow, within 0.5 m to the side)
 *   sub, asleep, rs, ws   the solver's substeps this frame, the tail asleep, its restScale, the solver's wind (x, z)
 *   hd          her heading (rad); bo: the bow's owner ('handL' in her hand) and path mode
 * Only from 0.06 m over the head joint down to 0.22 m under it (her throat), as tailAheadM.
 */
export const TAIL_PROBE = `const __RIG = await import('/src/entities/anim/cloth/rig.js'); const __L = [];
{ const an = p.animator, model = an.model, V = model.position.constructor, M4 = model.matrixWorld.constructor;
  const inv = new M4(), H = new V(), c = new V(), f = new V(), Q = new V(), vv = new V(); let k = 0;
  const r4 = (x) => +x.toFixed(4);
  const s0 = window.__simStep;
  window.__simStep = () => { s0(); k++;
    model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert();
    an.b.head.bone.getWorldPosition(H); H.applyMatrix4(inv);
    const HR = an.skull(c, f); const fl = Math.hypot(f.x, f.z) || 1, Fx = f.x / fl, Fz = f.z / fl;
    const CR = __RIG.peekClothRig(an); const r = { k, pa: null, va: null, win: 0 };
    for (const P of CR?.sys?.pieces || []) {
      if (P.kind !== 'tail') continue;
      r.sub = CR.sys.lastSub; r.asleep = !!P.asleep; r.rs = r4(P.restScale || 1); r.ws = [r4(CR.sys.wind.x), r4(CR.sys.wind.z)];
      const x = P.x, ro = P.ro;
      for (let i = 0; i < P.n; i++) {
        Q.set(x[i * 3] + (ro ? ro[i * 3] : 0), x[i * 3 + 1] + (ro ? ro[i * 3 + 1] : 0), x[i * 3 + 2] + (ro ? ro[i * 3 + 2] : 0)).applyMatrix4(inv);
        const dx = Q.x - H.x, dy = Q.y - H.y, dz = Q.z - H.z;
        { const sx = Q.x - c.x, sy = Q.y - c.y, sz = Q.z - c.z, fw = sx * Fx + sz * Fz, l = sx * Fz - sz * Fx;
          if (fw > 0.05 && sy > -(HR.y + 0.03) && sy < 0.06 && Math.abs(l) < 0.5) r.win++; }
        if (dy > 0.06 || dy < -0.22) continue;
        const a = dx * Fx + dz * Fz + 0.045;
        if (r.pa == null || a > r.pa) { r.pa = r4(a); r.pl = r4(dx * Fz - dz * Fx); r.pv = r4(dy); }
      }
      for (const vo of P.verts || []) {
        vo.mesh.getVertexPosition(vo.i, vv); vo.mesh.localToWorld(vv); vv.applyMatrix4(inv);
        const dx = vv.x - H.x, dy = vv.y - H.y, dz = vv.z - H.z;
        if (dy > 0.06 || dy < -0.22) continue;
        const a = dx * Fx + dz * Fz;
        if (r.va == null || a > r.va) { r.va = r4(a); r.vl = r4(dx * Fz - dz * Fx); r.vv = r4(dy); }
      }
    }
    r.hd = r4(p.heading || 0); r.bo = an._bp ? [an._bp.owner ?? null, an._bp.mode ?? null] : null;
    __L.push(r);
  };
}`;
export const TAIL_PROBE_END = `return __L;`;

/** (the overlay check) every 3rd tail vertex and the skull's front point projected through the clip's own lens (session.mjs's
 *  lens math: `a` deg round her from her front at the clip's start, + to her left) on steps k0..k1, as pixels on the
 *  filmed image: [k, [x, y, ...tail], [x, y] nose]. Laid over the filmed frame k-1 it shows whether the drawn tail is
 *  where the CPU skin says it is */
export const TAIL_XY = (L, k0, k1) => `const __XY = []; { const an = p.animator, cam0 = C.camera, V = p.position.constructor;
  const cam = new cam0.constructor(${L.fov}, innerWidth / innerHeight, 0.05, 100), h = p.heading, ar = ${L.a} * Math.PI / 180;
  const off = new V(Math.cos(h) * Math.sin(ar) * ${L.d} + Math.sin(h) * Math.cos(ar) * ${L.d}, ${L.h}, -Math.sin(h) * Math.sin(ar) * ${L.d} + Math.cos(h) * Math.cos(ar) * ${L.d});
  const v = new V(), c = new V(), f = new V(); let k = 0; const s1 = window.__simStep;
  const px = (w) => { cam.position.copy(p.position).add(off); cam.lookAt(p.position.x, p.position.y + ${L.look}, p.position.z); cam.updateMatrixWorld(true); w.project(cam); return [Math.round((w.x * 0.5 + 0.5) * innerWidth), Math.round((0.5 - w.y * 0.5) * innerHeight)]; };
  window.__simStep = () => { s1(); k++; if (k < ${k0} || k > ${k1}) return;
    const CR = __RIG.peekClothRig(an), P = CR?.sys?.pieces?.find((q) => q.kind === 'tail'); if (!P) return;
    const T = []; for (let j = 0; j < P.verts.length; j += 3) { const vo = P.verts[j]; vo.mesh.getVertexPosition(vo.i, v); vo.mesh.localToWorld(v); T.push(...px(v)); }
    const HR = an.skull(c, f); c.addScaledVector(f, HR.z).applyMatrix4(an.model.matrixWorld);
    __XY.push([k, T, px(c), [innerWidth, innerHeight]]); };
}`;
export const TAIL_XY_END = `return { probe: __L, xy: __XY };`;

/** (the shape check) steps k0..k1: every tail particle as drawn and every 2nd tail vertex, in her frame from the head joint
 *  along the skull's level forward ([ahead, side (+ her left), height] mm), the head joint over her feet, the skull's
 *  forward's height (its pitch), her position, and which of the tail's colliders are on */
export const TAIL_SHAPE = (k0, k1) => `const __SH = []; { const an = p.animator, model = an.model, V = model.position.constructor, M4 = model.matrixWorld.constructor;
  const inv = new M4(), H = new V(), c = new V(), f = new V(), Q = new V(); let k = 0; const s2 = window.__simStep;
  window.__simStep = () => { s2(); k++; if (k < ${k0} || k > ${k1}) return;
    model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert(); an.b.head.bone.getWorldPosition(H); H.applyMatrix4(inv);
    an.skull(c, f); const fl = Math.hypot(f.x, f.z) || 1, Fx = f.x / fl, Fz = f.z / fl;
    const CR = __RIG.peekClothRig(an), P = CR?.sys?.pieces?.find((q) => q.kind === 'tail'); if (!P) return;
    const rel = (q) => { q.applyMatrix4(inv); const dx = q.x - H.x, dy = q.y - H.y, dz = q.z - H.z; return [Math.round((dx * Fx + dz * Fz) * 1000), Math.round((dx * Fz - dz * Fx) * 1000), Math.round(dy * 1000)]; };
    const pt = []; for (let i = 0; i < P.n; i++) pt.push(rel(Q.set(P.x[i * 3] + P.ro[i * 3], P.x[i * 3 + 1] + P.ro[i * 3 + 1], P.x[i * 3 + 2] + P.ro[i * 3 + 2])));
    const vt = []; for (let j = 0; j < P.verts.length; j += 2) { const vo = P.verts[j]; vo.mesh.getVertexPosition(vo.i, Q); vo.mesh.localToWorld(Q); vt.push(rel(Q)); }
    const on = CR.sys.colliders.filter((K) => K.on && (K.bit & P.mask)).map((K) => K.name);
    __SH.push({ k, H: [H.x, H.y, H.z].map((x) => +x.toFixed(4)), fy: +f.y.toFixed(3), pos: [p.position.x, p.position.y, p.position.z].map((x) => +x.toFixed(3)), on, pt, vt }); };
}`;
export const TAIL_SHAPE_END = `return { probe: __L, shape: __SH };`;

/** the handling clips the probe rides (their page code, frame and lens copied from clips-handling.mjs) */
const RESET = `const mel = C.combat.melee; mel.aimLock = 0; C.combat._holsterT = 0;`;
const K1 = `C.quickslots.select(1);`, K2 = `C.quickslots.select(2);`;
const probe = (js) => `${TAIL_PROBE} ${js} ${TAIL_PROBE_END}`;
export const CLIPS = {
  tpBowGrabSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 1.9, h: 1.3, look: 1.15, fov: 44 },
    js: probe(`${RESET} await w(0.2); ${K1} await w(1.0); C.combat._holsterT = 0.001; await w(1.0);`) },
  tpBowGrabSideXY: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 1.9, h: 1.3, look: 1.15, fov: 44 },
    js: `${TAIL_PROBE} ${TAIL_XY({ a: 90, d: 1.9, h: 1.3, look: 1.15, fov: 44 }, 26, 42)} ${RESET} await w(0.2); ${K1} await w(1.0); C.combat._holsterT = 0.001; await w(1.0); ${TAIL_XY_END}` },
  tpBowGrabSideShape: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 1.9, h: 1.3, look: 1.15, fov: 44 },
    js: `${TAIL_PROBE} ${TAIL_SHAPE(1, 60)} ${RESET} await w(0.2); ${K1} await w(1.0); C.combat._holsterT = 0.001; await w(1.0); ${TAIL_SHAPE_END}` },
  tpLanceGrabSide: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 2.2, h: 1.3, look: 1.1, fov: 44 },
    js: probe(`${RESET} await w(0.2); ${K2} await w(1.0); mel.holsterLance(); await w(1.0);`) },
  tpLanceGrabHead: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 90, d: 1.1, h: 1.6, look: 1.45, fov: 40 },
    js: probe(`${RESET} await w(0.2); ${K2} await w(1.0); mel.holsterLance(); await w(1.0);`) },
  tpJog: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 3.0, h: 1.1, look: 0.95, fov: 42 },
    js: probe(`${RESET} C.input.keys.add('KeyW'); await w(0.6); ${K1} await w(1.2); ${K2} await w(1.4); ${K1} await w(2.2); ${K2} await w(1.0); C.input.keys.add('ShiftLeft'); await w(2.0);`) },
  tpWalkDraws: { sim: true, frame: 'F15', pose: 'idle', lens: { a: 'side', d: 2.8, h: 1.1, look: 0.9, fov: 44 },
    js: probe(`${RESET} C.input.keys.add('KeyW'); C.input.keys.add('AltLeft'); await w(0.8); ${K2} await w(1.3); mel.holsterLance(); await w(1.0); ${K1} await w(1.3); C.input.keys.delete('AltLeft'); C.input.keys.delete('KeyW');`) },
  tpSwapNear: { sim: true, frame: 'F16', pose: 'idle', lens: { a: 55, d: 2.0, h: 1.15, look: 1.0, fov: 44 },
    js: probe(`${RESET} ${K1} await w(1.0); ${K2} await w(1.6); ${K1} await w(1.8);`) },
};
