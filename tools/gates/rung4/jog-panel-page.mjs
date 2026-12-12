/**
 * M4 w23 (kit lane): jog-panel.mjs's reads IN THE PAGE, step by step, while kStarterJogBack is filmed (a page module the
 * clip kpStarterJogBack imports: clips-handling.mjs). After every sim step (the game's frame, its render included) it
 * reads the Starter's back panel (cloth piece `panelB`) against her legs' cloth capsules, as jog-panel.mjs does in Node:
 *   pd    the deepest panel particle inside a leg's surface (m; - outside)
 *   vd    the deepest drawn panel vertex (the page's own skin) inside a leg's surface, and vn: how many vertices from 0.35
 *         down the panel are more than 5 mm in (a hole you can see is many of them)
 *   sg    the least gap of a panel particle to the stowed bow's stave and string capsules (m; their cloth radius)
 *   lg    the same to the stowed lance's cloth capsule
 *   leg   the leg of vd; sp her speed (m/s); hd her heading (rad); w the cloth's wind (x, z)
 * and on the steps in `dump` her frame's numbers for a Node replay (the panel's particles, the legs', stave's and lance's
 * capsules). The clip returns the list (session.mjs keeps it as run.json clips[].probe).
 */
export async function install(C, { dump = [], holeFrom = 240 } = {}) {
  const RIG = await import('/src/entities/anim/cloth/rig.js');
  const PC = await import('/src/entities/anim/cloth/propCaps.js');
  const HOLE = await import('/tools/gates/rung4/panel-hole.mjs');
  // (a probe: the kit check's contacts by piece and cloth joint, from the jog's start (step 37) to step 120)
  const KC = (await import('/src/hero/kitClear.js')).KitClear, tally = {};
  KC.contacts = (piece, g, bone) => { if (k >= 37 && k <= 120) { const key = piece + ' ' + bone; tally[key] = (tally[key] || 0) + 1; } };
  const dbg0 = KC.debug; KC.debug = (...a) => { if (k >= 37 && k <= 120 && typeof a[0] === 'string' && !/^(bow|lance|quiver)$/.test(a[0])) { const key = 'dbg ' + a[0] + (a[0] === 'legs' ? ' ' + a[1] : ''); tally[key] = (tally[key] || 0) + 1; } };
  const p = C.player, an = p.animator, model = an.model, V = model.position.constructor, M4 = model.matrixWorld.constructor;
  const inv = new M4(), vv = new V(), Q = new V();
  const out = [];
  const r4 = (x) => +x.toFixed(4);
  const depth = (a, b, r0, r1, x, y, z) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz;
    let u = l2 > 0 ? ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
    const ex = x - a[0] - dx * u, ey = y - a[1] - dy * u, ez = z - a[2] - dz * u;
    return r0 + (r1 - r0) * u - Math.sqrt(ex * ex + ey * ey + ez * ez);
  };
  const loc = (x, y, z) => { Q.set(x, y, z).applyMatrix4(inv); return [r4(Q.x), r4(Q.y), r4(Q.z)]; };
  // the stowed kit's pieces as lines (lowest to highest vertex of each piece in the kit file, skinned), her frame
  const kitLines = () => {
    const km = C.player.hero?.kit?.meshes?.[0]; if (!km) return null;
    const g = km.geometry, PI = g.getAttribute('_piece'), PO = g.getAttribute('position'); if (!PI) return null;
    if (!km.__ext) { km.__ext = {}; for (const bit of [1, 2, 4]) { let lo = -1, hi = -1; for (let i = 0; i < PO.count; i++) { if ((Math.round(PI.getX(i)) & bit) === 0) continue; if (lo < 0 || PO.getY(i) < PO.getY(lo)) lo = i; if (hi < 0 || PO.getY(i) > PO.getY(hi)) hi = i; } km.__ext[bit] = [lo, hi]; } }
    km.updateMatrixWorld(true);
    const o = {};
    for (const bit of [1, 2, 4]) { const e = km.__ext[bit]; if (e[0] < 0) continue; km.getVertexPosition(e[0], vv); km.localToWorld(vv); const A = loc(vv.x, vv.y, vv.z); km.getVertexPosition(e[1], vv); km.localToWorld(vv); o[bit] = [A, loc(vv.x, vv.y, vv.z)]; }
    return o;
  };
  let k = 0;
  const s0 = window.__simStep;
  window.__simStep = () => {
    s0(); k++;
    const CR = RIG.peekClothRig(an), P = CR?.pieces?.find((q) => q.name === 'panelB');
    const r = { k, sp: r4(Math.hypot(p.velocity?.x || 0, p.velocity?.z || 0)), hd: r4(p.heading || 0) };
    if (!P) { out.push(r); return; }
    model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert();
    r.w = [r4(CR.sys.wind.x), r4(CR.sys.wind.z)];
    const LEGS = CR.sys.colliders.filter((c) => /^(thigh|shin)[LR]$/.test(c.name));
    const x = P.x, Cn = P.C, N = P.n;
    let pd = -1;
    for (const K of LEGS) for (let i = Cn; i < N; i++) { const q = depth(K.a, K.b, K.r0, K.r1, x[i * 3], x[i * 3 + 1], x[i * 3 + 2]); if (q > pd) pd = q; }
    let vd = -1, vn = 0, leg = '';
    const mesh0 = P.verts[0]?.mesh;
    for (const vo of P.verts) {
      if (vo.mesh !== mesh0) continue;
      vo.mesh.getVertexPosition(vo.i, vv); vo.mesh.localToWorld(vv);
      let dd = -1;
      for (const K of LEGS) { const q = depth(K.a, K.b, K.r0, K.r1, vv.x, vv.y, vv.z); if (q > dd) dd = q; if (q > vd) { vd = q; leg = K.name; } }
      if (vo.t >= 0.35 && dd > 0.005) vn++;
    }
    const S = PC.propCaps(an);
    const gap = (c) => { if (!c?.on) return null; let g = 9; for (let i = Cn; i < N; i++) g = Math.min(g, -depth([c.a.x, c.a.y, c.a.z], [c.b.x, c.b.y, c.b.z], c.r, c.r, x[i * 3], x[i * 3 + 1], x[i * 3 + 2])); return g; };
    let sg = null; for (const kk of [...(PC.STAVE_SLOTS || []), 'stowString']) { const g = gap(S[kk]); if (g != null) sg = sg == null ? g : Math.min(sg, g); }
    const lg = gap(S.stowLance);
    if (k <= 40 || k % 20 === 0) { const L = kitLines(); r.ln = L && L[1]; r.st = C.combat?.melee?.stance; if (k === 30 || k === 80) { const c = C.player.hero?.kit?.carry, hc = new V(), hf = new V(); an.skull(hc, hf); r.sk = [hc.x, hc.y, hc.z, hf.x, hf.y, hf.z].map(r4); r.vi = c?.debugViol?.(); r.bt = c && [c.butt.x, c.butt.y, c.butt.z, c.tip.x, c.tip.y, c.tip.z].map(r4); } { const c = C.player.hero?.kit?.carry; if (c) r.cy = [r4(c.alpha), r4(c.beta), r4(c.sl), c._lastFeas, r4(c._tA ?? 0), r4(c._tB ?? 0), c.out?.active, r4(c._FRg ?? 0)]; } r.bn = ['pelvis', 'spine1', 'spine2', 'spine3', 'neck1', 'head'].map((n) => { const b = an.b[n]?.bone; if (!b) return null; b.getWorldPosition(vv); return loc(vv.x, vv.y, vv.z); }); }
    { const c = S.stowStave2; if (c?.on) r.bz = loc(c.a.x, c.a.y, c.a.z)[2]; const K = C.player.hero?.kit?.clear; if (K) { r.ki = { ok: !!K.ok, bow: r4(K.info.bow), bowGap: r4(K.info.bowGap), lance: r4(K.info.lance), lanceGap: r4(K.info.lanceGap), quiver: r4(K.info.quiver) }; } }
    Object.assign(r, { pd: r4(pd), vd: r4(vd), vn, leg, sg: sg == null ? null : r4(sg), lg: lg == null ? null : r4(lg) });
    if (k >= holeFrom) { const h = HOLE.holeArea(model); r.hole = h.hole; r.panel = h.panel; }
    if (dump.includes(k)) {
      r.dump = {
        parts: Array.from({ length: N }, (_, i) => loc(x[i * 3], x[i * 3 + 1], x[i * 3 + 2])),
        legs: LEGS.map((K) => ({ n: K.name, a: loc(...K.a), b: loc(...K.b), r0: r4(K.r0), r1: r4(K.r1) })),
        kit: kitLines(),
        caps: [...(PC.STAVE_SLOTS || []), 'stowString', 'stowLance', 'stowBow'].map((kk) => S[kk]?.on ? { n: kk, a: loc(S[kk].a.x, S[kk].a.y, S[kk].a.z), b: loc(S[kk].b.x, S[kk].b.y, S[kk].b.z), r: r4(S[kk].r) } : { n: kk, off: true }),
      };
    }
    out.push(r);
  };
  return { done: () => { window.__simStep = s0; KC.contacts = null; KC.debug = dbg0; out.push({ tally }); return out; } };
}
