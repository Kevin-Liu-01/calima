/**
 * Milestone 3 area D's frames and their stagings (nets and Dust). Contract: ./index.mjs. Filmed only when named.
 *
 *   F62           the Cast Net at the release, side-on from her left (the brief's frame: the owner's bars)
 *   F62-spin      the same lens, mid-spin: the bundle swung round beside her hip
 *   F62-front     the release from in front, three-quarter (her left)
 *   F62-foul      a Sickle under the net it was caught by, 1 s after the net came down
 *   F41-dust      a Dust Pot at the release, side-on from her left (the pot cast of F41 with Dust on the wheel)
 *   F41-dustcloud the Dust Pot's cloud on a Plumb, 1 s after it broke
 *   F63           a Spindle stopped by a Dust-Puff arrow, 1 s into the stop (the brief's frame, with area C)
 *
 * Staging: Oro's hand-over (gaff, Windwall, three pots) as kit.mjs's wave-3 hooks do it, the Hand Net granted
 * (src/combat/net.js), then the cast held at its frame's clock by clamping the kit's own `step` (the layer steps it).
 * Everything the hook changes is undone.
 */
export const lane = 'nets';

const STUDIO = { light: 'studio', hour: 13.0, weather: 'trade', at: 'place:openGround', bearing: 180 };
// (rule 17: every staging names what it is of; tools/frames/subjects.mjs reads a lane frame's own `subjects`)
const HER = { name: 'Brea, the whole figure', kind: 'hero', minPx: 450, inLens: 0.8 };
const HAND = { name: 'her left hand (the net or the pot in it)', kind: 'bone', bone: 'handL', r: 0.1, minPx: 30 };
const BARS = "the owner's bars: underarm, no hand above the shoulder, none behind the head plane; the hand that holds the net reads (a fist on the bundle's throat)";

export const frames = [
  {
    id: 'F62', subjects: [HER, HAND], subject: 'the Cast Net at the release, side-on from her left, flat light', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 90, dist: 2.7, height: 1.0, target: 'body', fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: `${BARS}; the release in front of her at or below the chest, the hip turned into it` },
    note: 'M3 area D: anim/netLayer.js, held at the release (src/combat/net.js NET_CAST.releaseAt).',
  },
  {
    id: 'F62-spin', subjects: [HER, HAND], subject: 'the Cast Net mid-spin beside her hip, side-on from her left, flat light', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 90, dist: 2.7, height: 1.0, target: 'body', fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: `${BARS}; the loop at hip height beside the body, the skirt flaring` },
    note: 'M3 area D: held half way through the spin (S).',
  },
  {
    id: 'F62-front', subjects: [HER, HAND], subject: 'the Cast Net at the release, three-quarter front from her left, flat light', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 35, dist: 2.8, height: 1.0, target: 'body', fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: BARS },
    note: 'M3 area D: held at the release.',
  },
  // (wave 10: close lenses on her left hand, so the hand and what it holds read; the owner's ask for this area)
  {
    id: 'F62-close', subjects: [HAND], subject: 'close on her left hand mid-spin: the net bundle swung beside her hip', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 90, dist: 1.3, height: 0.85, target: { fwd: 0.05, side: 0.25, up: 0.85 }, fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: `${BARS}; the bundle hangs from her fist on its throat, its sinkers flaring` },
    note: 'M3 area D: F62-spin\'s staging, a close lens.',
  },
  {
    id: 'F62-release-close', subjects: [HAND], subject: 'close on her left hand at the release: the net leaving the hand in front of her, below the chest', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 70, dist: 1.5, height: 1.0, target: { fwd: 0.3, side: 0.1, up: 1.0 }, fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: BARS },
    note: 'M3 area D: F62\'s staging, a close lens.',
  },
  {
    id: 'F41-dust-close', subjects: [HAND], subject: 'close on her left hand at the Dust Pot\'s release', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 70, dist: 1.5, height: 1.0, target: { fwd: 0.3, side: 0.1, up: 1.0 }, fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: "Kevin's bars: a pendulum, no hand above the shoulder; the dust-banded pot in the fist below her chest" },
    note: 'M3 area D: F41-dust\'s staging, a close lens.',
  },
  {
    id: 'F62-foul', subjects: [{ name: 'the Sickle under the net', kind: 'machines', machine: 'sickle', min: 1, minPx: 80, visible: 0.3 }, { name: 'the cast net', kind: 'object', object: 'cast-net', minPx: 40 }], subject: 'a Sickle under the Cast Net that caught it, 1 s after it came down', in: 'M3', hour: 16.5, weather: 'trade', at: 'place:openGround', bearing: 180,
    camera: { mode: 'orbit', yawRel: 55, dist: 7.5, height: 1.6, target: { fwd: 4.0, side: 0, up: 0.7 }, fov: 45 },
    state: { pose: 'idle', hud: false },
    ref: { written: 'the round of net draped over the Sickle, its sinkers on the ground round it; Brea beyond, the cast followed through' },
    note: 'M3 area D: the net cast at a calmed Sickle 7 m ahead (its update held), then the net\'s hold kept.',
  },
  {
    id: 'F41-dust', subjects: [HER, HAND], subject: 'a Dust Pot at the release, side-on from her left, flat light', in: 'M3', ...STUDIO,
    camera: { mode: 'orbit', yawRel: 90, dist: 2.6, height: 1.0, target: 'body', fov: 40 },
    state: { pose: 'idle', hud: false },
    ref: { written: "Kevin's bars: a pendulum, no hand above the shoulder; the dust-banded pot leaving the hand below her chest" },
    note: 'M3 area D: potLayer.js with Dust on the wheel (src/combat/pots.js POTS.dust).',
  },
  {
    id: 'F41-dustcloud', subjects: [{ name: 'the Plumb in the cloud', kind: 'machines', machine: 'plumb', min: 1, minPx: 60, visible: 0.3 }, { name: 'the dust cloud', kind: 'object', object: 'pot-field-dust', minPx: 60 }], subject: 'a Dust Pot\'s cloud on a Plumb, 1 s after it broke', in: 'M3', hour: 16.5, weather: 'trade', at: 'place:openGround', bearing: 180,
    camera: { mode: 'orbit', yawRel: 40, dist: 9, height: 1.8, target: { fwd: 5.0, side: 0, up: 0.9 }, fov: 45 },
    state: { pose: 'idle', hud: false },
    ref: { written: 'a cloud of #C98B4E dust 3.5 m round the Plumb, thick low and torn at its edge; its lamp dark' },
    note: 'M3 area D: the Dust Pot cast at a calmed Plumb 6 m ahead.',
  },
  {
    id: 'F63', subjects: [{ name: 'the Spindle', kind: 'machines', machine: 'spindle', min: 1, minPx: 120 }, { name: 'the dust on it', kind: 'object', object: 'pot-field-dust-puff', minPx: 60 }], subject: 'a Spindle stopped by a Dust-Puff arrow, 1 s into the stop', in: 'M3', hour: 16.5, weather: 'trade', at: 'place:openGround', bearing: 180,
    camera: { mode: 'orbit', yawRel: 35, dist: 8, height: 1.8, target: { fwd: 5.0, side: 0, up: 1.2 }, fov: 45 },
    state: { pose: 'idle', hud: false },
    ref: { written: 'the ring still, the hub bearing lit dull warm, the dust #C98B4E; its lamp blind' },
    note: 'M3 area D with area C: the Dust-Puff\'s rule (dust.js dustPuffHit, as the arrow\'s hit calls it) on a Spindle 5 m ahead.',
  },
];

export const STAGED = { F62: 'wall', 'F62-spin': 'wall', 'F62-front': 'wall', 'F62-close': 'wall', 'F62-release-close': 'wall', 'F41-dust-close': 'wall', 'F62-foul': 'wall', 'F41-dust': 'wall', 'F41-dustcloud': 'wall', F63: 'wall' };

const PRE = `
  const C = api.C, hero = C.player?.hero;
  if (!hero?.grantOroKit) { api.standIn('no hero.grantOroKit in this build'); return; }
  await hero.grantOroKit({ gaff: true, windwall: true, pots: 3 });
  const NM = await import('/src/combat/net.js');
  const N = NM.ensureNet(C);
  N.grant('hand');
  api.undo(() => {
    const cb = C.combat, an = C.player?.animator;
    const g = cb?.gaff; if (g) { g.want = false; g.after = null; g.owned = false; g.verbs?.cancel?.(); if (g.prop?.group) { g.prop.group.visible = false; g.prop.group.removeFromParent(); } }
    const ww = cb?.windwall; if (ww) { ww.owned = false; ww.want = false; ww.phase = 'stowed'; ww.plantedAt = null; if (ww.prop?.group) { ww.prop.group.visible = false; ww.prop.group.removeFromParent(); } }
    const K = cb?.pots; if (K) { K.cancel?.(); K.dispose?.(); }
    const NK = cb?.net; if (NK) { NK.cancel?.(); NK.dispose?.(); }
    if (an) { an._gf = null; an._wwS = null; if (an._pots?.belt) for (const m of an._pots.belt) m.removeFromParent(); an._pots = null; an._nets = null; an._oroKit = null; }
    const KO = hero.oro; hero.oro?.dispose?.(); if (KO) hero.oro = new KO.constructor(C.player);
    if (cb) { cb.gaff = null; cb.windwall = null; cb.pots = null; cb.status = null; cb.net = null; }
  });
  const holdAt = (obj, key, get, at) => { const s0 = obj[key].bind(obj); obj[key] = (dt) => s0(Math.min(dt, Math.max(0, at - get()))); api.undo(() => { obj[key] = s0; }); };
  const waitFor = async (fn, ms = 4000) => { const t0 = performance.now(); while (!fn() && performance.now() - t0 < ms) await api.sleep(30); return fn(); };
  const p = C.player, h = p.heading || 0;
  const ahead = (d) => ({ x: p.position.x + Math.sin(h) * d, y: p.position.y, z: p.position.z + Math.cos(h) * d });
  /** a machine stood up d m ahead, calm, its feet seated, then its update held (it stays where it was put) */
  const standUp = async (kind, d) => {
    const M = C.machines, t0 = performance.now();
    while (!M?.expansionReady && performance.now() - t0 < 30000) await api.sleep(200);
    const a = ahead(d);
    const m = M?.spawn?.(kind, a.x, a.z, { heading: h + Math.PI });
    if (!m) { api.standIn('no ' + kind + ' stood up'); return null; }
    api.undo(() => { try { if (M.sites?.dispose) M.sites.dispose(m); else m.dispose?.(); } catch { try { m.dispose?.(); } catch { /* */ } } });
    const mark = () => { const B = m.brain; if (B) { B.x = a.x; B.z = a.z; B.heading = h + Math.PI; } m.heading = h + Math.PI; m.root.position.set(a.x, C.terrain.getHeight(a.x, a.z), a.z); m.root.rotation.y = h + Math.PI; m.suspicion = 0; if (m.sc) m.sc.suspicion = 0; };
    mark(); await api.sleep(300); mark();
    try { m.seatFeet?.(); } catch { /* */ }
    const u0 = m.update; m.update = function () {}; api.undo(() => { m.update = u0; });
    const td = m.takeDamage; m.takeDamage = function () { return null; }; api.undo(() => { m.takeDamage = td; });
    m.root.updateMatrixWorld?.(true);
    return m;
  };

  /**
   * The render-pick (M3 area D, wave 10): for mesh \`m\`, over \`ms\` of frames, how many scene renders it was visible in
   * (its whole parent chain), how many times three drew it (onAfterRender), whether the engine's small-mesh cull had
   * it flagged; then one-mesh draws into a small target: the mesh alone in magenta with the depth test off (does it
   * rasterize at all?) and with it on (is it hidden behind something?), and the pixels it changes in the real scene.
   */
  const pick = async (m, ms = 400) => {
    if (!m) return { none: true };
    const E = C.engine, R = C.renderer || E?.renderer, cam = C.camera || E?.camera;
    const out = { renders: 0, visAtRender: 0, drawn: 0, flaggedSmall: 0, visAfter: null };
    const oar = m.onAfterRender;
    // (at the draw: the matrices three itself used, the geometry and material it drew, the box's corners on the screen)
    m.onAfterRender = function (r, sc, c, geo, mat) {
      out.drawn++;
      if (out.drawn !== 3) return;
      const W = m.position.constructor, v = new W();
      geo.computeBoundingBox(); const bb = geo.boundingBox;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(this.modelViewMatrix).applyMatrix4(c.projectionMatrix);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      const P = geo.attributes.position, A = P.array;
      let lo = 1e9, hi = -1e9; for (let i = 0; i < A.length; i++) { if (A[i] < lo) lo = A[i]; if (A[i] > hi) hi = A[i]; }
      out.atDraw = { sameGeo: geo === m.geometry, sameMat: mat === m.material, mat: mat.type, fadeK: mat.userData?.fadeU?.value ?? null, count: P.count, itemSize: P.itemSize, arrLen: A.length, lo: +lo.toFixed(3), hi: +hi.toFixed(3), index: geo.index?.count ?? null, drawRange: [geo.drawRange.start, geo.drawRange.count], groups: geo.groups.length, version: P.version,
        mvScale: [0, 4, 8].map((k) => +Math.hypot(this.modelViewMatrix.elements[k], this.modelViewMatrix.elements[k + 1], this.modelViewMatrix.elements[k + 2]).toFixed(3)),
        boxPx: [Math.round((x0 + 1) * 800), Math.round((x1 + 1) * 800), Math.round((1 - y1) * 450), Math.round((1 - y0) * 450)],
        visibleFlag: mat.visible, colorWrite: mat.colorWrite, side: mat.side, wire: !!mat.wireframe, morph: !!geo.morphAttributes?.position, isSkinned: !!this.isSkinnedMesh, isInst: !!this.isInstancedMesh };
    };
    const r0 = R.render;
    R.render = function (scene, c) {
      if (scene === C.scene && c === cam) {
        out.renders++;
        let v = true; for (let o = m; o; o = o.parent) if (!o.visible) v = false;
        if (v) out.visAtRender++;
        if (m.userData.__sizeCulled === true) out.flaggedSmall++;
      }
      return r0.apply(this, arguments);
    };
    await api.sleep(ms);
    R.render = r0; m.onAfterRender = oar;
    out.visAfter = m.visible;
    out.userData = Object.keys(m.userData).filter((k) => k.startsWith('__')).map((k) => k + '=' + m.userData[k]).join(',');
    m.geometry.computeBoundingSphere();
    const bs = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld);
    const W = m.position.constructor, cw = new W(); cam.getWorldPosition(cw);
    out.dist = +bs.center.distanceTo(cw).toFixed(2); out.r = +bs.radius.toFixed(3);
    out.ndc = bs.center.clone().project(cam).toArray().map((x) => +x.toFixed(2));
    out.matNaN = m.matrixWorld.elements.some((x) => !Number.isFinite(x));
    // one-mesh draws (a 192 x 108 target, the lens's own aspect)
    const RT = E.sceneTarget.constructor, w = 192, h = 108, rt = new RT(w, h), buf = new Uint8Array(w * h * 4);
    const count = (fn) => { let n = 0; for (let i = 0; i < w * h; i++) if (fn(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2])) n++; return n; };
    const shoot = () => { const t0 = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); r0.call(R, C.scene, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, buf); R.setRenderTarget(t0); };
    const vis0 = [], mat0 = m.material, ro0 = m.renderOrder;
    for (let o = m; o; o = o.parent) vis0.push([o, o.visible]);
    const magenta = new mat0.constructor({ color: 0x000000, emissive: 0xff00ff, emissiveIntensity: 1 });
    if (!('emissive' in magenta)) { magenta.color?.setHex?.(0xff00ff); }
    const isM = (r, g, b) => r > g + 60 && b > g + 60;
    try {
      for (const [o] of vis0) o.visible = true;
      m.material = magenta; magenta.depthTest = false; m.renderOrder = 999; shoot(); out.aloneNoDepth = count(isM);
      magenta.depthTest = true; shoot(); out.aloneDepth = count(isM);
      // controls: her body against the backdrop in the same target; the same mesh in magenta at the scene's root
      m.material = mat0; m.renderOrder = ro0;
      shoot(); const bg = [buf[0], buf[1], buf[2]];
      out.notBackdrop = count((r, g, b) => Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) > 24);
      const k = new m.constructor(m.geometry, magenta); magenta.depthTest = false; k.renderOrder = 999; k.frustumCulled = false;
      m.updateWorldMatrix(true, false); m.matrixWorld.decompose(k.position, k.quaternion, k.scale);
      C.scene.add(k); m.visible = false; shoot(); out.rootClone = count(isM); k.removeFromParent(); m.visible = true;
      const belt = m.parent?.getObjectByName?.('belt-pot-0');
      if (belt) { const bm = belt.material, bv = belt.visible; belt.visible = true; belt.material = magenta; shoot(); out.beltPotMagenta = count(isM); belt.material = bm; belt.visible = bv; }
      out.parentScale = m.parent?.scale?.toArray?.().map((x) => +x.toFixed(3));
      out.localScale = m.scale.toArray().map((x) => +x.toFixed(3));
      shoot(); const a = buf.slice(); m.visible = false; shoot();
      let d = 0; for (let i = 0; i < w * h; i++) if (Math.abs(a[i * 4] - buf[i * 4]) + Math.abs(a[i * 4 + 1] - buf[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - buf[i * 4 + 2]) > 12) d++;
      out.changes = d;
    } catch (e) { out.err = String(e?.message || e).slice(0, 160); }
    finally { m.material = mat0; m.renderOrder = ro0; for (const [o, v] of vis0) o.visible = v; magenta.dispose(); rt.dispose(); }
    return out;
  };
  /**
   * Isolation draws (wave 10, after the render-pick at 1124ce1 found the held bundle drawn by three at the right place
   * on screen yet changing no pixel): each case toggles one mesh in a 384 x 216 target through the scene's own render
   * and counts the pixels it changes. D: a belt pot (the control: it is seen in the frames). A: the held mesh with the
   * belt pot's geometry and material. B: the held mesh at the belt pot's place. C: a new mesh of the belt pot's geometry
   * and material at the held mesh's place, under her model. G: the held mesh with its own geometry and the belt pot's
   * material. M: the held mesh's own material on the belt pot.
   */
  const iso = (m) => {
    const E = C.engine, R = C.renderer || E?.renderer, cam = C.camera || E?.camera;
    const belt = m?.parent?.getObjectByName?.('belt-pot-0');
    if (!m || !belt) return { none: !m, noBelt: !belt };
    const RT = E.sceneTarget.constructor, w = 384, h = 216, rt = new RT(w, h), A = new Uint8Array(w * h * 4), B = new Uint8Array(w * h * 4);
    const shoot = (buf) => { const t0 = R.getRenderTarget(); R.setRenderTarget(rt); R.clear(); R.render(C.scene, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, buf); R.setRenderTarget(t0); };
    const diff = () => { let d = 0; for (let i = 0; i < w * h; i++) if (Math.abs(A[i * 4] - B[i * 4]) + Math.abs(A[i * 4 + 1] - B[i * 4 + 1]) + Math.abs(A[i * 4 + 2] - B[i * 4 + 2]) > 12) d++; return d; };
    const toggled = (o) => { o.visible = true; shoot(A); o.visible = false; shoot(B); return diff(); };
    const keep = { mg: m.geometry, mm: m.material, mp: m.position.clone(), mq: m.quaternion.clone(), ms: m.scale.clone(), mv: m.visible, bv: belt.visible, bm: belt.material };
    const out = { beltMat: belt.material.type, beltFade: belt.material.userData?.fadeU?.value ?? null, heldMat: m.material.type, sameSrc: null };
    try {
      m.visible = false;
      out.D_belt = toggled(belt); belt.visible = keep.bv;
      out.H_held = toggled(m);
      m.geometry = belt.geometry; m.material = belt.material; out.A_heldWithBeltGeoMat = toggled(m);
      m.geometry = keep.mg; out.G_heldOwnGeoBeltMat = toggled(m); m.material = keep.mm;
      m.position.copy(belt.position); m.quaternion.copy(belt.quaternion); m.scale.copy(belt.scale); out.B_heldAtBeltPlace = toggled(m);
      m.position.copy(keep.mp); m.quaternion.copy(keep.mq); m.scale.copy(keep.ms);
      const k = new m.constructor(belt.geometry, belt.material); k.position.copy(m.position); k.quaternion.copy(m.quaternion); k.scale.set(1, 1, 1);
      m.parent.add(k); out.C_newMeshAtHeld = toggled(k); k.removeFromParent();
      belt.material = keep.mm; out.M_beltWithHeldMat = toggled(belt); belt.material = keep.bm;
      m.visible = false;
      // the materials side by side: what three compiled for each
      const P = R.properties, pm = P.get(keep.mm), pb = P.get(keep.bm);
      out.progHeld = pm?.currentProgram?.name ?? pm?.currentProgram?.cacheKey?.slice?.(0, 60) ?? null;
      out.progBelt = pb?.currentProgram?.name ?? pb?.currentProgram?.cacheKey?.slice?.(0, 60) ?? null;
      out.heldMatKeys = ['transparent', 'opacity', 'alphaTest', 'depthTest', 'depthWrite', 'colorWrite', 'vertexColors', 'visible', 'side', 'blending'].map((q) => q + '=' + keep.mm[q]).join(' ');
      out.beltMatKeys = ['transparent', 'opacity', 'alphaTest', 'depthTest', 'depthWrite', 'colorWrite', 'vertexColors', 'visible', 'side', 'blending'].map((q) => q + '=' + keep.bm[q]).join(' ');
      out.heldGeoAttrs = Object.keys(keep.mg.attributes).join(',');
      out.beltGeoAttrs = Object.keys(belt.geometry.attributes).join(',');
    } catch (e) { out.err = String(e?.message || e).slice(0, 160); }
    finally { m.geometry = keep.mg; m.material = keep.mm; m.position.copy(keep.mp); m.quaternion.copy(keep.mq); m.scale.copy(keep.ms); m.visible = keep.mv; belt.visible = keep.bv; belt.material = keep.bm; rt.dispose(); }
    return out;
  };
  const sel = (id) => { const b = C.combat.pots?.belt; if (b) b.selected = id; };
`;
const AF = Object.getPrototypeOf(async function () {}).constructor;
const hook = (body) => new AF('f', 'api', PRE + body);

/** the net's cast held at clock `at` */
const netHeld = (atExpr) => hook(`
  const at = ${atExpr};
  holdAt(N, 'step', () => N.casting?.t ?? 1e9, at);
  if (!N.cast(ahead(8))) { api.standIn('the net cast did not start'); return; }
  const ok = await waitFor(() => (N.casting?.t ?? 0) >= at - 0.002, 4000);
  if (!ok) api.standIn('the cast did not reach its clock: t ' + (N.casting?.t ?? -1));
  await api.sleep(400);
  const I = C.player.animator?.netInfo?.(); window.__netFrame = I;
  if (!I || I.w < 0.5) api.standIn('the net layer is not driving her arm: ' + JSON.stringify(I));
  api.standIn('render-pick, the held bundle: ' + JSON.stringify(await pick(N.view?.held)));
  // (the same with the time scale at 0, as the freeze holds it: the animator no longer steps, the engine's cull still runs)
  if (f.id === 'F62-spin') api.standIn('isolation, the held bundle: ' + JSON.stringify(iso(N.view?.held)));
`);

export const stagings = {
  F62: { beforeFreeze: netHeld('NM.NET_CAST.releaseAt - 0.004') },
  'F62-front': { beforeFreeze: netHeld('NM.NET_CAST.releaseAt - 0.004') },
  'F62-spin': { beforeFreeze: netHeld('NM.NET_CAST.phases[0][1] + NM.NET_CAST.phases[1][1] * 0.5') },
  'F62-close': { beforeFreeze: netHeld('NM.NET_CAST.phases[0][1] + NM.NET_CAST.phases[1][1] * 0.5') },
  'F62-release-close': { beforeFreeze: netHeld('NM.NET_CAST.releaseAt - 0.004') },
  'F62-foul': {
    beforeFreeze: hook(`
      const m = await standUp('sickle', 7);
      if (!m) return;
      if (!N.cast(ahead(7))) { api.standIn('the net cast did not start'); return; }
      const ok = await waitFor(() => N.landed.length > 0, 5000);
      if (!ok) { api.standIn('the net did not come down'); return; }
      const L = N.landed.at(-1);
      if (!L.caught?.length) api.standIn('the net came down ' + L.missM + ' m from the aim and caught nothing: ' + JSON.stringify(L));
      for (const H of N.holds) H.left = 600;
      await api.sleep(1000);
      window.__netFoul = L;
    `),
  },
  'F41-dust': {
    beforeFreeze: hook(`
      const K = C.combat.pots, P = await import('/src/combat/pots.js');
      if (!K?.owned) { api.standIn('no pots on her'); return; }
      K.belt.count.dust = Math.max(1, K.belt.count.dust); if (K.belt.total > 3) K.belt.count.cinder = 0;
      sel('dust');
      holdAt(K, 'step', () => K.casting?.t ?? 1e9, P.POT_CAST.releaseAt - 0.004);
      if (!K.cast(ahead(9))) { api.standIn('the cast did not start'); return; }
      if (K.casting?.id !== 'dust') api.standIn('the cast is ' + K.casting?.id + ', not dust');
      await waitFor(() => (K.casting?.t ?? 0) >= P.POT_CAST.releaseAt - 0.005, 3000);
      await api.sleep(400);
      api.standIn('render-pick, the held pot: ' + JSON.stringify(await pick(K.view?.held)));
      api.standIn('isolation, the held pot: ' + JSON.stringify(iso(K.view?.held)));
    `),
  },
  'F41-dust-close': {
    beforeFreeze: hook(`
      const K = C.combat.pots, P = await import('/src/combat/pots.js');
      if (!K?.owned) { api.standIn('no pots on her'); return; }
      K.belt.count.dust = Math.max(1, K.belt.count.dust); if (K.belt.total > 3) K.belt.count.cinder = 0;
      sel('dust');
      holdAt(K, 'step', () => K.casting?.t ?? 1e9, P.POT_CAST.releaseAt - 0.004);
      if (!K.cast(ahead(9))) { api.standIn('the cast did not start'); return; }
      if (K.casting?.id !== 'dust') api.standIn('the cast is ' + K.casting?.id + ', not dust');
      await waitFor(() => (K.casting?.t ?? 0) >= P.POT_CAST.releaseAt - 0.005, 3000);
      await api.sleep(400);
      api.standIn('render-pick, the held pot: ' + JSON.stringify(await pick(K.view?.held)));
      api.standIn('isolation, the held pot: ' + JSON.stringify(iso(K.view?.held)));
    `),
  },
  'F41-dustcloud': {
    beforeFreeze: hook(`
      const K = C.combat.pots;
      const m = await standUp('plumb', 6);
      if (!m) return;
      K.belt.count.dust = Math.max(1, K.belt.count.dust); if (K.belt.total > 3) K.belt.count.cinder = 0;
      sel('dust');
      if (!K.cast(ahead(6))) { api.standIn('the cast did not start'); return; }
      const ok = await waitFor(() => K.fields.some((F) => F.id === 'dust' && F.age >= 1.0), 6000);
      if (!ok) api.standIn('no dust cloud a second old');
      const F = K.fields.find((q) => q.id === 'dust');
      if (F) { const st = F.step.bind(F); F.step = (dt) => st(F.age >= 1.0 ? 0 : dt); }
      await api.sleep(200);
      if (F?.mesh) api.standIn('render-pick, the dust cloud: ' + JSON.stringify({ opacity: +F.mesh.material.opacity.toFixed(3), ...(await pick(F.mesh)) }));
      window.__dust = { lampDarkT: m.lampDarkT ?? null, left: K.status?.left?.(m, 'st.lampblind') ?? null, field: F ? { r: F.r, left: F.left, age: F.age } : null };
    `),
  },
  F63: {
    beforeFreeze: hook(`
      const LK = await import('/src/instruments/kinds/kiln/live-kind.js'), SK = await import('/src/instruments/kinds/spindle/kind.js');
      const D = await import('/src/combat/dust.js'), S = await import('/src/combat/status.js');
      await LK.ensureKind(C, SK.SPINDLE_KIND);
      const a = ahead(5);
      const m = LK.spawnLive(C, SK.SPINDLE_KIND.id, a.x, a.z, h + Math.PI);
      if (!m) { api.standIn('no Spindle stood up'); return; }
      api.undo(() => { try { LK.despawnLive(C, m); } catch { /* */ } });
      await api.sleep(600);
      const book = C.combat.status || (C.combat.status = new S.StatusBook());
      if (!D.dustPuffHit(book, m)) api.standIn('the Dust-Puff did not take');
      m._dustPuff?.(a.x, C.terrain.getHeight(a.x, a.z) + 1.1, a.z, D.DUST_PUFF.puff);
      await api.sleep(1000);
      const R = m.ringRules;
      if (R) { const st = R.step.bind(R); R.step = (dt) => st(0); api.undo(() => { R.step = st; }); }
      window.__f63 = { stopped: R?.state, exposed: R?.bearingExposed?.(), lampDarkT: m.lampDarkT ?? m.sc?.lampDarkT ?? null };
    `),
  },
};
