/**
 * M4 area G-a's frames: the three late variants held, swung and stowed, from the side and from behind, each with the
 * weapon it is made from standing beside it (the Shepherd's Lance, the Boat Gaff; a Hand Net lying open beside the Wire
 * Net). Contract: ./index.mjs. Filmed only when named.
 *
 *   F92-held / -back   the Counterweight Lance in the guard; the Shepherd's Lance upright on its butt beside her
 *   F92-wind / F92-hit    its heavy at the top of the wind-up / at the contact, side-on (the body turns it)
 *   F92-stowed              holstered, from behind
 *   F93-held / -back   the Bronze Gaff in her right hand; the Boat Gaff upright beside her
 *   F93-rip                 its hook-rip at the contact, side-on
 *   F93-stowed              granted, not drawn, from behind
 *   F94-spin / F94-release    the Wire Net mid-spin beside her hip (side) / at the release (behind); a Hand Net lying
 *                             open beside her
 *   F94-lying               the Wire Net lying open on the ground beside a Hand Net
 *
 * (Fix round: staged on the salt pans at dusk, not the Pans strip, whose hip-high grass hid her feet and the weapons laid
 * by her; the weapon sides filmed from her right, where the right hand carries them; the blows at something: a still
 * Tiller broadside at the lance's reach, a Sickle at the hook's and in the cast net's path. The Instruments are spawned
 * by the machines' own spawn and held still (their update off), as the M3 fight frames hold theirs.)
 * Each hook freezes the world (a time-scale request of its own) at its beat; everything it changes is undone.
 * The owner's bars these show: the weapon in the hand at its sockets, never an arm or hand behind the head, the body
 * doing the swing.
 */
export const lane = 'm4-variants';

// (the island's ground at a late-afternoon light, not the studio: the studio hides everything not under her model, and the
// held gaff, the weapon beside her and the lying nets live in the scene)
const STUDIO = { hour: 18.0, weather: 'trade', at: 'site:salt-pans', bearing: 120 };
const HER = { name: 'Brea, the whole figure', kind: 'hero', minPx: 300 };
// (yawRel +90 is her LEFT: the lance and the gaff ride her right hand, so their side frames stand on her right)
const SIDE = { mode: 'orbit', yawRel: -90, dist: 3.8, height: 1.05, target: { fwd: 0.5, side: 0, up: 0.95 }, fov: 42 };
const SIDE_HIT = { mode: 'orbit', yawRel: -84, dist: 4.9, height: 1.15, target: { fwd: 1.35, side: 0, up: 0.9 }, fov: 42 };
const SIDE_NET = { mode: 'orbit', yawRel: 90, dist: 3.6, height: 1.0, target: 'body', fov: 42 };
// (behind her right shoulder: the held weapon's length reads past her hip, not hidden by her back)
const BACK = { mode: 'orbit', yawRel: -148, dist: 3.8, height: 1.45, target: { fwd: 0.6, side: 0, up: 0.9 }, fov: 42 };
const BACK_STOW = { mode: 'orbit', yawRel: 180, dist: 3.6, height: 1.1, target: 'body', fov: 42 };
// (behind her left shoulder for the cast: the left hand throws, the net flies on toward the Sickle)
const BACK_NET = { mode: 'orbit', yawRel: 156, dist: 4.4, height: 1.75, target: { fwd: 3.2, side: 0, up: 1.1 }, fov: 46 };
const BARS = "the owner's bars: the weapon held at its sockets, never an arm or hand behind the head, the body doing the swing";
const fr = (id, subject, camera, extra = {}) => ({ id, subjects: [HER], subject, in: 'M4', ...STUDIO, camera, state: { pose: 'idle', hud: false }, ref: { written: BARS }, note: 'M4 area G-a', ...extra });

export const frames = [
  fr('F92-held', 'the Counterweight Lance in the guard, side-on from her right; the Shepherd\'s Lance standing beside her', SIDE),
  fr('F92-back', 'the Counterweight Lance in the guard, from behind her right shoulder; the Shepherd\'s Lance standing beside her', BACK),
  fr('F92-wind', 'the Counterweight\'s heavy at the top of its wind-up, side-on, a Tiller broadside ahead', SIDE_HIT),
  fr('F92-hit', 'the Counterweight\'s heavy at the contact, side-on, into a Tiller\'s flank', SIDE_HIT),
  fr('F92-stowed', 'the Counterweight Lance holstered, from behind', BACK_STOW),
  fr('F93-held', 'the Bronze Gaff in her right hand, side-on from her right; the Boat Gaff standing beside her', SIDE),
  fr('F93-back', 'the Bronze Gaff in her right hand, from behind her right shoulder; the Boat Gaff standing beside her', BACK),
  fr('F93-rip', 'the Bronze Gaff\'s hook-rip mid-pull, side-on, a Sickle on the hook', SIDE_HIT),
  fr('F93-stowed', 'the Bronze Gaff carried, not drawn, from behind', BACK_STOW),
  fr('F94-spin', 'the Wire Net mid-spin beside her hip, side-on; a Hand Net lying open beside her', SIDE_NET),
  fr('F94-release', 'the Wire Net just thrown, opening in the air toward a Sickle, from behind her left shoulder', BACK_NET),
  fr('F94-lying', 'the Wire Net lying open beside a Hand Net', { mode: 'orbit', yawRel: 30, dist: 6.5, height: 2.6, target: { fwd: 3.0, side: 0, up: 0.2 }, fov: 45 },
    { subjects: [{ name: 'the nets on the ground', kind: 'object', object: 'cast-net', minPx: 40 }] }),
];
export const STAGED = Object.fromEntries(frames.map((f) => [f.id, 'wall']));

const PRE = `
  const C = api.C, p = C.player, an = p.animator, E = C.engine, h = p.heading || 0;
  const fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
  const waitFor = async (fn, ms = 4000) => { const t0 = performance.now(); while (!fn() && performance.now() - t0 < ms) await api.sleep(30); return fn(); };
  const holdAt = (obj, key, get, at) => { const s0 = obj[key].bind(obj); obj[key] = (dt) => s0(Math.min(dt, Math.max(0, at - get()))); api.undo(() => { obj[key] = s0; }); };
  const freeze = () => { E.requestTimeScale('gafilm', 0); };
  api.undo(() => E.requestTimeScale('gafilm', null));
  const back = Math.abs(f.camera?.yawRel ?? 90) > 135;
  /** the weapon it is made from, upright on its butt beside her: off to her side when filmed from behind, behind her when side-on */
  const beside = async (url) => {
    const W = await import('/src/hero/weaponAtlas.js');
    let g; try { g = await C.assets.loader.loadAsync(url); } catch (e) { api.standIn('the weapon beside did not load: ' + url); return null; }
    const root = g.scene; W.adoptWeaponAtlas(root);
    // (from behind her right shoulder it stands off her LEFT, beyond her, where her body does not hide it)
    const d = back ? { x: -rx * 1.15 + fx * 0.3, z: -rz * 1.15 + fz * 0.3 } : { x: -fx * 1.1, z: -fz * 1.1 };
    const x = p.position.x + d.x, z = p.position.z + d.z;
    root.position.set(x, C.terrain.getHeight(x, z), z); root.rotation.set(0, h + Math.PI / 2, 0.08);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    C.scene.add(root);
    api.undo(() => { root.removeFromParent(); root.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); }); });
    return root;
  };
  /** an Instrument held still \`fwd\` m ahead of her and \`side\` m to her right, turned \`turn\` deg from facing her */
  const spawnAt = async (kind, fwd, side, turn = 0) => {
    const M = C.machines;
    const t0 = performance.now();
    while (!M?.expansionReady && performance.now() - t0 < 30000) await api.sleep(200);
    if (!M?.spawn) { api.standIn('no machines in this build: no ' + kind); return null; }
    const V = p.position.constructor;
    const x = p.position.x + fx * fwd + rx * side, z = p.position.z + fz * fwd + rz * side;
    const hd = Math.atan2(p.position.x - x, p.position.z - z) + turn * Math.PI / 180;
    let m = null;
    try {
      if (kind === 'tiller') {
        const herd = { center: new V(x, 0, z), vector: new V(fx, 0, fz), alarmed: false, rearguard: null, members: [] };
        M.squads?.registerHerd?.(herd);
        m = M.spawn('tiller', x, z, { herd, heading: hd, route: [new V(x, 0, z)] });
        if (m) M.squads?.join?.(m, herd, 'herd');
      } else m = M.spawn(kind, x, z, { heading: hd });
    } catch (e) { api.standIn('the ' + kind + ' did not stand up: ' + String(e?.message || e).slice(0, 120)); }
    if (!m) { api.standIn('the ' + kind + ' did not stand up'); return null; }
    api.undo(() => { try { if (M.sites?.dispose) M.sites.dispose(m); else m.dispose?.(); } catch { try { m.dispose?.(); } catch { /* */ } } });
    m.heading = hd; m.root.position.set(x, C.terrain.getHeight(x, z), z); m.root.rotation.y = hd;
    await api.sleep(450);
    try { m.seatFeet?.(); } catch { /* */ }
    m.suspicion = 0; if (m.sc) m.sc.suspicion = 0;
    if (kind === 'sickle') { try { m.setState?.('alert'); } catch { /* */ } }
    m.heading = hd; m.root.position.set(x, C.terrain.getHeight(x, z), z); m.root.rotation.y = hd;
    const u0 = m.update; m.update = function () {}; api.undo(() => { m.update = u0; });
    window.__gaTarget = { kind, fwd, side, at: [+x.toFixed(2), +z.toFixed(2)] };
    return m;
  };
`;
const LANCE = `
  const M = C.combat?.melee;
  if (!M?.lance?.setVariant) { api.standIn('no lance with variants in this build'); return; }
  await M.lance.setVariant('counterweight');
  api.undo(() => { M.lance.setVariant('shepherd'); if (M.stance !== 'holstered') M.holsterLance?.(true); if (C.combat) C.combat.weaponDrawn = false; });
  if (C.quickslots?.select) C.quickslots.select(2); else M.drawLance();
  if (!(await waitFor(() => M.stance === 'ready', 4000))) api.standIn('the lance did not come to the guard: ' + M.stance);
  await api.sleep(500);
  if (!/counterweight/.test(M.lance.url || '')) api.standIn('the lance in her hand is ' + M.lance.url);
  /** the heavy from the guard, frozen on the first step \`beat()\` is true */
  const heavyAt = async (beat) => {
    const st = { done: false }, up0 = an.update;
    an.update = function (dt, t) { const r = up0.call(this, st.done ? 0 : dt, t); if (!st.done && beat()) { st.done = true; freeze(); } return r; };
    api.undo(() => { an.update = up0; });
    M.swing({ heavy: true });
    if (!(await waitFor(() => st.done, 4000))) api.standIn('the heavy did not reach its beat: ' + M.stance + ' ' + M.phase);
    window.__gaHeavy = { phase: M.phase, t: M._t, end: M._phaseEnd, heavy: M.heavy, url: M.lance.url };
    await api.sleep(300);
  };
`;
const GAFF = `
  const hero = p.hero;
  if (!hero?.grantOroKit) { api.standIn('no hero.grantOroKit in this build'); return; }
  await hero.grantOroKit({ gaff: true, windwall: false, pots: 0 });
  api.undo(() => {
    const cb = C.combat;
    const g = cb?.gaff; if (g) { g.want = false; g.after = null; g.owned = false; g.verbs?.cancel?.(); if (g.prop?.group) { g.prop.group.visible = false; g.prop.group.removeFromParent(); } }
    if (an) { an._gf = null; an._oroKit = null; }
    const KO = hero.oro; hero.oro?.dispose?.(); if (KO) hero.oro = new KO.constructor(p);
    if (cb) { cb.gaff = null; cb.windwall = null; cb.pots = null; cb.status = null; }
  });
  const G = C.combat?.gaff;
  if (!G?.setVariant) { api.standIn('no gaff with variants in this build'); return; }
  await (G.prop?.ready ?? Promise.resolve());
  await G.setVariant('bronze');
  if (!/bronze/.test(G.prop?.url || '')) api.standIn('the gaff is ' + G.prop?.url);
  const drawGaff = async () => { if (C.quickslots?.select) C.quickslots.select(3); else G.draw(); await api.sleep(1200); if (!an?.gaffInHand?.()) api.standIn('the gaff is not in her hand after the draw'); window.__gaGaff = { inHand: !!an?.gaffInHand?.(), url: G.prop?.url, parent: G.prop?.group?.parent?.name ?? null, visible: !!G.prop?.group?.visible }; };
`;
const NET = `
  // (the net layer rides Oro's kit on her: granted as nets.mjs does it, then taken back)
  const hero = p.hero;
  if (hero?.grantOroKit) {
    await hero.grantOroKit({ gaff: true, windwall: false, pots: 0 });
    api.undo(() => {
      const cb = C.combat, g = cb?.gaff;
      if (g) { g.want = false; g.after = null; g.owned = false; g.verbs?.cancel?.(); if (g.prop?.group) { g.prop.group.visible = false; g.prop.group.removeFromParent(); } }
      if (an) { an._gf = null; an._oroKit = null; }
      const KO = hero.oro; hero.oro?.dispose?.(); if (KO) hero.oro = new KO.constructor(p);
      if (cb) { cb.gaff = null; cb.windwall = null; cb.pots = null; cb.status = null; }
    });
  }
  const NM = await import('/src/combat/net.js');
  const N = NM.ensureNet(C);
  N.grant('wire'); N.setKind('wire');
  api.undo(() => { N.cancel?.(); N.dispose?.(); if (an) an._nets = null; if (C.combat) C.combat.net = null; });
  if (N.def.id !== 'wire') api.standIn('the net is ' + N.def.id);
  /** a Hand Net lying open beside her: a look of its own (the kit draws one net at a time) */
  const handBeside = (dx, dz) => {
    const x = p.position.x + dx, z = p.position.z + dz;
    const fake = { def: NM.NETS.hand, flying: null, lying: { x, y: C.terrain.getHeight(x, z), z, r: NM.NETS.hand.openR, on: null } };
    const V = new NM.NetView(C, fake); V.step(0);
    api.undo(() => V.dispose());
    return V;
  };
  const ahead = (d) => ({ x: p.position.x + fx * d, y: p.position.y, z: p.position.z + fz * d });
`;
const AF = Object.getPrototypeOf(async function () {}).constructor;
const hook = (...parts) => new AF('f', 'api', PRE + parts.join('\n'));

const lanceHeld = hook(LANCE, `await beside('/models/hero/kit/lance-shepherd-v0.glb'); await api.sleep(300); freeze();`);
const gaffHeld = hook(GAFF, `await beside('/models/armory/gaff-boat.glb'); await drawGaff(); await api.sleep(300); freeze();`);
const netAt = (atExpr, flying = false) => hook(NET, `
  const wantFlying = ${flying};
  if (wantFlying) await spawnAt('sickle', 8.4, 0, 0);
  else handBeside(-fx * 2.4, -fz * 2.4);
  const at = ${atExpr};
  holdAt(N, 'step', () => N.casting?.t ?? 1e9, at);
  if (!N.cast(ahead(8))) { api.standIn('the net cast did not start'); return; }
  if (!(await waitFor(() => (N.casting?.t ?? 0) >= at - 0.002, 4000))) api.standIn('the cast did not reach its clock');
  await api.sleep(400);
  const I = an?.netInfo?.();
  if (wantFlying) { if (!N.flying) api.standIn('the net is not in the air at the frame: ' + JSON.stringify({ t: N.casting?.t, lying: !!N.lying })); }
  else if (!I || I.w < 0.5) api.standIn('the net layer is not driving her arm: ' + JSON.stringify(I));
  window.__gaNetAt = { t: N.casting?.t ?? null, flying: N.flying ? { r: +N.flying.r.toFixed(2), y: +N.flying.y.toFixed(2), d: +Math.hypot(N.flying.x - p.position.x, N.flying.z - p.position.z).toFixed(2) } : null, layer: I ?? null };
  freeze();
`);

export const stagings = {
  'F92-held': { beforeFreeze: lanceHeld },
  'F92-back': { beforeFreeze: lanceHeld },
  'F92-wind': { beforeFreeze: hook(LANCE, `await spawnAt('tiller', 3.3, 0, 90); await heavyAt(() => M.heavy && M.phase === 'windup' && M._phaseEnd > 0 && M._t / M._phaseEnd >= 0.92);`) },
  'F92-hit': { beforeFreeze: hook(LANCE, `await spawnAt('tiller', 3.3, 0, 90); await heavyAt(() => M.heavy && M.phase === 'strike' && M._struck);`) },
  'F92-stowed': { beforeFreeze: hook(LANCE, `M.holsterLance(); if (!(await waitFor(() => M.stance === 'holstered', 4000))) api.standIn('the lance did not holster'); await api.sleep(500); freeze(); window.__gaStowUrl = M.lance?.url ?? null;`) },
  'F93-held': { beforeFreeze: gaffHeld },
  'F93-back': { beforeFreeze: gaffHeld },
  'F93-rip': { beforeFreeze: hook(GAFF, `
    await spawnAt('sickle', 2.05, 0.1, 0);
    await drawGaff();
    // (mid-pull, 60 % into P: her weight back on the hook, not the contact's still reach; the judge: no pull showed)
    const V = G.verbs, GM = await import('/src/combat/gaff.js'), at = GM.HOOK_RIP.W + GM.HOOK_RIP.H + GM.HOOK_RIP.P * 0.6;
    if (!V.hookRip()) api.standIn('the hook-rip did not start');
    holdAt(V, 'step', () => (V.verb ? V.t : 1e9), at - 0.001);
    if (!(await waitFor(() => V.verb && V.t >= at - 0.002, 2000))) api.standIn('the hook-rip did not reach the contact');
    await api.sleep(300); freeze();
  `) },
  'F93-stowed': { beforeFreeze: hook(GAFF, `await api.sleep(600); freeze();`) },
  'F94-spin': { beforeFreeze: netAt('NM.NET_CAST.phases[0][1] + NM.NET_CAST.phases[1][1] * 0.5') },
  'F94-release': { beforeFreeze: netAt('NM.NET_CAST.releaseAt + 0.30', true) },
  'F94-lying': { beforeFreeze: hook(NET, `
    const a = ahead(3.4);
    handBeside(fx * 3.4 + rx * 3.3, fz * 3.4 + rz * 3.3);
    if (!N.cast(a)) { api.standIn('the net cast did not start'); return; }
    if (!(await waitFor(() => N.landed.length > 0, 5000))) api.standIn('the net did not come down');
    await api.sleep(600); freeze();
    window.__gaNet = N.landed.at(-1);
  `) },
};
