/**
 * MILESTONE 3 KITE STAGINGS (area B, the Survey Kite; M3 briefs §3.3, wave 1 blockout). Merged by
 * tools/frames/stagings/index.mjs like every lane file; filmed or measured only when named
 * (`film.mjs --only F51,F52`, `tools/perf/attrib.mjs --frames F51,F52`).
 *
 *   F51  the flight frame at blockout: a REAL launch, a jump off T2's pillar (Ninewalls Rise, the Holds) and Space at
 *        0.35 s (flight.js openHeightOffTop), the kite flown on heading 218 with no hand on the bar for 20 s of sim time
 *        by the flight law itself (src/game/kite/flight.js stepFlight on the island's height, the environment's trade
 *        and area A's lift: tools/gates/kite/world.mjs, the same function the Node rows step), frozen there: 57.4 m over
 *        the Pans' ground at (-49.4, -417.3), the Sounding Ring 313 m off on bearing 288 and Saltrow 288 m on 311, both
 *        10-12 deg below the horizon. The lens stands off her left side, looking past her toward them.
 *   F52  the hang side-on at 4 m (Kevin's bars, no reference), at the same point of the same glide, the whole kite in
 *        frame.
 *   Both: Brea in the M1.3f chest-bar hang (src/entities/anim/hangPose.js) under the GREY kite
 *   (src/entities/anim/kite/greyKite.js), re-seated on the bar every frame. Nothing in play opens the kite before wave 3,
 *   so for the frame her own update is replaced by one that holds her where the law put her and runs only her lens, her
 *   animator and her rig (undone at unstage): the hang is the static blockout pose, not a flight clip.
 *   F53  (M3 wave 4, area A's staging of area B's kite) the kite opening off T1's top: the pilot's own open (onSpace) at the
 *        point flight-page.mjs opens at by input (5864e91: (-188.68, 13.68, 355.79), 0.466 s airborne, bearing 283), the law
 *        stepped at 1/60 s to 0.5 of the open (0.3 of 0.6 s), held there. (Wave 5: that moment is F53-take; F53 is the
 *        open's last stepped frame, 35 of 36, the kite open within the frame.)
 *   F55  the read-out in flight: the same open, flown 3 s by the law with nothing on the bar, held there, the HUD on. The
 *        subject check asks for the read-out's element; while the page has none the frame is refused by name.
 *   The frames' place and bearing are the law's 20 s point (`F51_AT`); tools/gates/kite/flight-law.test.mjs re-steps the
 *   law in Node and fails if they drift.
 */
export const lane = 'm3-kite';

/** the law's 20 s point of F51's glide (Node: tools/gates/kite/row0.mjs, R.c.F51) */
export const F51_AT = Object.freeze({ from: 'T2', headingDeg: 218, seconds: 20, e: -49.4, n: -417.3, y: 61.4, agl: 57.4 });

/** where the pilot's open off T1 happens (flight-page.mjs by input at 5864e91) */
export const T1_AT = Object.freeze({ e: -188.68, n: -355.79 });

/** @type {ReadonlyArray<object>} */
export const FRAMES = Object.freeze([
  {
    id: 'F51', subject: 'the flight frame: Brea under the Survey Kite (wave 2 mesh), 20 s into a glide off T2, 57 m over the Pans, golden', in: 'M3', hour: 18.25, weather: 'trade',
    at: { en: [F51_AT.e, F51_AT.n] }, bearing: F51_AT.headingDeg,
    // off her left side (bearing 120 from her), looking past her on bearing 300 toward the Ring (288) and Saltrow (311)
    // (fix round 1: at 9 m, 3 m up, the kite was drawn (its 464 triangles x 3 passes counted) and never seen in the shot,
    //  four films running, while F52's 4 m lens showed it; the lens comes in to 6 m and the kite's cloth takes no fog)
    camera: { mode: 'orbit', yawRel: 98, dist: 6, height: 2.5, target: { fwd: 4.2, side: -29.7, up: -5 }, fov: 60, lookAt: 'off' },
    state: { pose: 'idle', hud: false },
    ref: { written: 'two rectangular cells and at least 6 spars countable; the leading cell orchil-dyed; both wrists in front of the head plane and at or below head height; the Ring and Saltrow below. Wave 2: the Survey Kite\'s mesh (stiff panels; cloth is wave 3) on the hang, placed by the flight law 20 s into a real glide (57.4 m over the Pans: R6 lets it stand against the brief\'s 60)' },
  },
  {
    id: 'F52', subject: 'the hang, side-on at 4 m (the Survey Kite, wave 2 mesh)', in: 'M3', hour: 18.25, weather: 'trade',
    at: { en: [F51_AT.e, F51_AT.n] }, bearing: F51_AT.headingDeg,
    // (fix round 1: at fov 62 and 2.0 m the kite's top longeron, 2.7 m from the lens, was cut by the frame's top edge)
    // (wave 2b, the review at 9d1acc3: "its lens looks from behind her, not side-on". The lens stood square to her side
    //  (her shoulders and hips are square to the bar in the hang: Node, 0.2 and 0 deg) but 2.3 m over her mark, 1.35 m
    //  over her chest (the page's hang puts her sternum 0.95 m over the mark: the staging's read at 857a2c7), looking
    //  down past her shoulder. Now at her chest's height, 4.6 m off her left side, square to it, looking up 13 deg:
    //  her profile, the bar in front of her chest and the whole kite over it. At 3.7 m and 1.4 m up the kite's near
    //  wing-tip stood out of the lens's safe area (84 % of the kite in it, the check asks 95: 857a2c7))
    camera: { mode: 'orbit', yawRel: 90, dist: 4.6, height: 1.05, target: { fwd: 0.3, side: 0, up: 2.1 }, fov: 64, lookAt: 'off' },
    state: { pose: 'idle', hud: false },
    ref: { written: "Kevin's bars (no reference): the bar at sternum-to-chin height, 0.30-0.40 m in front of the chest, elbows below the shoulders; never a hand behind the head; the whole kite in frame" },
  },
  {
    /* M3 wave 5 (the review at 23f4dba: "the kite is not open in the frame, which the written target asks for"). The open
     * (src/entities/anim/kite/kiteClips.js OPEN) takes the roll off its mount by 0.36 of its 0.6 s, carries it round her
     * hip to 0.82 and only then lets the cells fill: at 0.5 of the open the kite is still a roll in her hand, so no one
     * moment holds all three clauses of the written target. F53 is now the kite OPEN within the frame: the open's last
     * stepped frame, 35 of 36 (0.583 s, 0.97 of the open; the cells 0.85 filled, swinging up to the hang), with no hand
     * above her shoulder; the roll leaving the case's lower flap at the waist is F53-take, the old staging kept as a lane
     * frame. Old text kept: "the kite opening off T1's top, 0.5 of the open"; "sim time, frozen at 0.5 of the open" */
    id: 'F53', subject: "the kite opening off T1's top, open within the frame (0.97 of the open)", in: 'M3', hour: 18.25, weather: 'trade',
    at: { en: [T1_AT.e, T1_AT.n] }, bearing: 283,
    // off her right front, a little under her chest and looking up past her to the whole kite over her hands, T1's drum
    // behind her (F52's lens, turned to her right front)
    camera: { mode: 'orbit', yawRel: -70, dist: 5.4, height: 1.0, target: { fwd: 0.2, side: 0, up: 1.9 }, fov: 62, lookAt: 'off' },
    state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'Brea at T1\'s top', kind: 'hero', minPx: 200 },
      { name: 'the kite, open, within the frame', kind: 'object', object: 'survey-kite', minPx: 150, inLens: 0.9 },
    ],
    ref: { written: "the kite open within the frame; no hand above the shoulder (sim time, frozen at 0.97 of the open). The roll leaving the case's lower flap at the waist is F53-take. Old text: \"the furled roll leaves the case's lower flap at the waist; no hand above the shoulder; the kite open within the frame (sim time, frozen at 0.5 of the open)\"" },
  },
  {
    /* M3 wave 5: F53's staging before wave 5, kept as a lane frame for the clause it shows (0.5 of the open) */
    id: 'F53-take', subject: "the kite's roll leaving the case off T1's top, 0.5 of the open", in: 'M3', hour: 18.25, weather: 'trade',
    at: { en: [T1_AT.e, T1_AT.n] }, bearing: 283,
    // off her right front, level with her hip: her right hand takes the roll off its mount and brings it round that side (at
    // 6aff6f8, from her left front, her own body hid half of it: 51 % unoccluded), T1's drum behind her
    camera: { mode: 'orbit', yawRel: -75, dist: 4.6, height: 0.9, target: { fwd: -0.5, side: 0, up: 0.95 }, fov: 45, lookAt: 'off' },
    state: { pose: 'idle', hud: false },
    subjects: [
      { name: 'Brea at T1\'s top', kind: 'hero', minPx: 200 },
      { name: 'the roll in her hand', kind: 'object', object: 'survey-kite', minPx: 80 },
    ],
    ref: { written: "lane frame (wave 5): the furled roll leaves the case's lower flap at the waist; no hand above the shoulder (sim time, frozen at 0.5 of the open)" },
  },
  {
    id: 'F55', subject: 'the read-out in flight, off T1 over the Pans', in: 'M3', hour: 18.25, weather: 'trade',
    at: { en: [T1_AT.e, T1_AT.n] }, bearing: 283,
    camera: { mode: 'chase', pitch: 8, fov: 55 },
    state: { pose: 'idle', hud: true },
    ref: { written: 'exactly `WIND 045 \u00b7 5 m/s` \u00b7 `LIFT +0.8` in form, bottom-centre, two numerals and a streamer glyph; no minimap, no altitude tape' },
  },
]);

/** F53 and F55: the pilot's real open off T1, stepped to a moment and held. */
const openOffT1 = {
  async beforeFreeze(f, api) {
    // (a hook is serialised on its own: everything it needs is inside it)
    const T1_OPEN = { x: -188.68, y: 13.68, z: 355.79, bearing: 283, airborneS: 0.466, speed: 4.58 };
    // F53: the open's last stepped frame (35 of 36 at 1/60 s; the 36th is the glide); F53-take: 0.5 of the open
    const AT = { F53: [35 / 60, 'opening'], 'F53-take': [0.3, 'opening'], F55: [3, 'gliding'] }[f.id] || [3, 'gliding'];
    const seconds = AT[0], want = AT[1];
    const C = api.C, p = C.player, E = C.engine, pilot = p.kitePilot;
    if (!pilot) { api.standIn('no kite pilot in this build'); return; }
    const owned0 = pilot.owned, u0 = p.update, air0 = p.airTime;
    pilot.owned = true;
    const K0 = pilot._kite(); K0.group.visible = true;
    // linked before the frame (the first frame a program is ever in draws nothing)
    try { E.compileAsDrawn?.(K0.group, C.camera, C.scene); await E._awaitProgramsReady?.(10000); } catch (e) { api.standIn(`kite program warm: ${e.message}`); }
    const env = C.environment;
    env.setWeather('trade', 0);
    p.position.set(T1_OPEN.x, T1_OPEN.y, T1_OPEN.z);
    p.grounded = false; p.airTime = T1_OPEN.airborneS;
    const br = T1_OPEN.bearing * Math.PI / 180;
    p.heading = Math.PI - br; p.velocity.set(Math.sin(br) * T1_OPEN.speed, -3, -Math.cos(br) * T1_OPEN.speed);
    const lens0 = p._updateCamera;
    const took = pilot.onSpace();
    if (!took || p.flight !== 'opening') api.standIn(`the open was refused: ${JSON.stringify(pilot.last.refused)}`);
    // her own flight update, a fixed step at a time, then held at the moment (dt 0: the law holds, the lens and rig run)
    let n = 0; const steps = Math.round(seconds * 60);
    p.update = function (dt, t) { const go = n < steps; if (go) n++; pilot.step(go ? 1 / 60 : 0, t, 1 / 60); };
    api.undo(() => {
      p.update = u0; p.flight = 'none'; pilot.active = false; pilot.owned = owned0; p.grounded = true; p.airTime = air0; p.velocity.set(0, 0, 0);
      try { p.animator.setKiteFlight('none', 0, { bank: 0, forced: false }); } catch (e) { /* */ }
      if (pilot.K) pilot.K.group.visible = owned0;
      p._updateCamera = lens0;
      p._snapToGround?.();
    });
    E.requestTimeScale('studio', null);
    const t0 = performance.now();
    while ((n < steps || performance.now() - t0 < 1200) && performance.now() - t0 < 20000) await api.frames(1);
    if ((p._fadeCur ?? 1) < 0.999 || (p.fade ?? 1) < 0.999 || p._fadeApplied !== 1) {
      p.fade = 1; p._fadeCur = 1; p._fadeApplied = -1;
      try { p._applyFade(1 / 60, performance.now() / 1000); } catch (e) { api.standIn(`hero fade not reset: ${e.message}`); }
    }
    if (p.flight !== want) api.standIn(`the flight state at the freeze is '${p.flight}', not '${want}'`);
    api.standIn(`read (not a stand-in): ${JSON.stringify({ state: p.flight, t: +pilot.f.t.toFixed(3), steps: n, at: p.position.toArray().map((v) => +v.toFixed(2)), agl: +pilot.f.agl.toFixed(2), opened: pilot.last.open, readout: !!document.querySelector('[data-readout="kite"]') })}`);
  },
};

const hangUnderKite = {
  async beforeFreeze(f, api) {
    const C = api.C, p = C.player, an = p.animator;
    const F = await import('/src/game/kite/flight.js');
    const W = await import('/tools/gates/kite/world.mjs');
    const S = await import('/src/world/island/sites.js');
    // (wave 2: the Survey Kite's mesh, src/entities/anim/kite/surveyKite.js, on the hang's solve; wave 1 was the grey kite)
    const { buildSurveyKite, placeKite } = await import('/src/entities/anim/kite/surveyKite.js');
    // the glide, by the law, in the page: the same world the Node rows step
    const T = S.TRIG.find((t) => t.id === 'T2');
    const y0 = F.openHeightOffTop(W.heightAt(T.x, T.z) + S.TRIG_TOP);
    const r = W.fly(W.islandWorld(), { x: T.x, y: y0, z: T.z, headingDeg: 218, maxS: 20 });
    const g = r.f;
    window.__kiteStage = { id: f.id, law: { e: +g.x.toFixed(2), n: +(-g.z).toFixed(2), y: +g.y.toFixed(2), agl: +g.agl.toFixed(2), t: r.t, state: r.state }, terrainY: +C.terrain.getHeight(g.x, g.z).toFixed(2) };
    if (Math.hypot(g.x - p.position.x, g.z - p.position.z) > 1) api.standIn(`F51's mark (${p.position.x.toFixed(1)}, ${(-p.position.z).toFixed(1)}) is not the law's 20 s point (${g.x.toFixed(1)}, ${(-g.z).toFixed(1)})`);
    api.standIn(`the Survey Kite (wave 2 mesh, stiff panels) on the hang: Brea held where the flight law puts her 20 s into the glide off T2, ${g.agl.toFixed(1)} m over the ground`);
    // hold her there: her own update replaced by her lens, her model, her animator and her rig only
    const u0 = p.update, hold = { x: g.x, y: g.y, z: g.z }, grounded0 = p.grounded;
    const K = buildSurveyKite();
    const root = an.space?.root || p.model;
    // (the hero's meshes set no layers: the kite stays on the default layer; and it is never frustum-culled: at
    //  c0f55e7 and 1c26781 F51 showed no kite with its bar on screen at ndc (-0.06, 0.02), F52 showed it)
    K.mesh.frustumCulled = false;
    K.mesh.material.fog = false;
    root.add(K.group);
    // the kite's program built and linked before the frame (at f1f8364 F51, the first frame it was ever in, was filmed
    // with no kite at all: its program was still linking; F52, the second, drew it)
    try { C.engine.compileAsDrawn?.(K.group, C.camera, C.scene); await C.engine._awaitProgramsReady?.(10000); } catch (e) { api.standIn(`kite program warm: ${e.message}`); }
    an.setHangPose(true);
    p.update = function (dt, t) {
      this.position.set(hold.x, hold.y, hold.z); this.velocity?.set?.(0, 0, 0);
      this._updateCamera(Math.min(0.05, dt || 0), t);
      this.model.position.copy(this.position); this.model.rotation.y = this.heading;
      this.animator.update(dt, t);
      this.hero?.update(dt);
      const i = this.animator.hangPoseInfo?.();
      if (i) placeKite(K, root, i);
    };
    api.undo(() => {
      p.update = u0; p.grounded = grounded0;
      try { an.setHangPose(false); } catch (e) { /* */ }
      K.group.parent?.remove(K.group); K.mesh.geometry.dispose(); K.mesh.material.dispose();
      p.position.y = 0; p._snapToGround?.();
    });
    // the hang settles on the wall clock (the static pose and her chains), then the frame freezes (page.mjs step 9)
    C.engine.requestTimeScale('studio', null);
    const t0 = performance.now();
    while (performance.now() - t0 < 2000) await api.frames(1);
    // the orbit lens never computes her occlusion fade: drawn whole (as the instruments' line-up frames)
    if ((p._fadeCur ?? 1) < 0.999 || (p.fade ?? 1) < 0.999 || p._fadeApplied !== 1) {
      p.fade = 1; p._fadeCur = 1; p._fadeApplied = -1;
      try { p._applyFade(1 / 60, performance.now() / 1000); } catch (e) { api.standIn(`hero fade not reset: ${e.message}`); }
    }
    // the page's read of the bars on the filmed pose (char = her model's frame)
    const V = p.position.constructor, b = an.b;
    const wp = (bone) => { bone.updateWorldMatrix(true, false); return new V().setFromMatrixPosition(bone.matrixWorld); };
    const head = wp(b.head.bone), fwd = new V(Math.sin(p.heading), 0, Math.cos(p.heading));
    const side = (s) => { const w = wp(b[`hand${s}`].bone), e = wp(b[`loArm${s}`].bone), sh = wp(b[`upArm${s}`].bone);
      return { wristFrontOfHeadM: +new V().subVectors(w, head).dot(fwd).toFixed(3), wristBelowHeadBoneM: +(head.y - w.y).toFixed(3), elbowOverShoulderM: +(e.y - sh.y).toFixed(3) }; };
    // is the kite drawable from this lens: in the scene, visible, on the lens's layers, inside its frustum, where on screen
    const cam = C.camera, kc = K.group.getWorldPosition(new V()), ndc = kc.clone().project(cam);
    let inScene = false; for (let o = K.group; o; o = o.parent) if (o === C.scene) inScene = true;
    K.mesh.geometry.computeBoundingSphere();
    const sph = K.mesh.geometry.boundingSphere.clone().applyMatrix4(K.mesh.matrixWorld);
    const M4 = cam.projectionMatrix.constructor, pm = new M4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const pl = pm.elements;
    // the sphere against the six clip planes (rows of the view-projection matrix), no THREE import needed
    const row = (r) => [pl[r], pl[4 + r], pl[8 + r], pl[12 + r]];
    const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
    const P = [[0, 1, 2, 3].map((k) => r3[k] + r0[k]), [0, 1, 2, 3].map((k) => r3[k] - r0[k]), [0, 1, 2, 3].map((k) => r3[k] + r1[k]), [0, 1, 2, 3].map((k) => r3[k] - r1[k]), [0, 1, 2, 3].map((k) => r3[k] + r2[k]), [0, 1, 2, 3].map((k) => r3[k] - r2[k])];
    const inFrustum = P.every((q) => { const n = Math.hypot(q[0], q[1], q[2]); return (q[0] * sph.center.x + q[1] * sph.center.y + q[2] * sph.center.z + q[3]) / n > -sph.radius; });
    const vis = []; for (let o = K.mesh; o; o = o.parent) vis.push(o.visible ? 1 : 0);
    // drawn at all? the main view's triangles with the kite shown and hidden (two frames each)
    const tri = async () => { await api.frames(3); return C.engine.lastFrame?.triangles ?? null; };
    const triOn = await tri(); K.mesh.visible = false; const triOff = await tri(); K.mesh.visible = true; await api.frames(2);
    window.__kiteStage.read = { L: side('L'), R: side('R'), bar: an.hangPoseInfo?.() || null, kiteTris: K.triangles, hang: !!an._hangOn, kiteWorld: kc.toArray().map((v) => +v.toFixed(2)),
      drawable: { inScene, visibleChain: vis.join(''), layersOk: cam.layers.test(K.mesh.layers), inFrustum, trianglesWithKiteMinusWithout: triOn != null && triOff != null ? triOn - triOff : null, mvZ: +kc.clone().applyMatrix4(cam.matrixWorldInverse).z.toFixed(2), near: cam.near, far: cam.far, ndc: ndc.toArray().map((v) => +v.toFixed(3)), sphereR: +sph.radius.toFixed(2), cam: cam.position.toArray().map((v) => +v.toFixed(2)), rootScale: root.getWorldScale(new V()).toArray().map((v) => +v.toFixed(3)), programs: C.engine.renderer?.info?.programs?.length ?? null } };
    // (the run's JSON keeps only the stand-in list: the page's read goes on it, marked as a read)
    api.standIn(`read (not a stand-in): ${JSON.stringify(window.__kiteStage)}`);
  },
};

/** @type {Record<string, { world?: Function, beforeFreeze?: Function }>} in-page hooks per frame id */
export const STAGINGS = { F51: hangUnderKite, F52: hangUnderKite, F53: openOffT1, 'F53-take': openOffT1, F55: openOffT1 };

/** @type {Record<string, 'sim' | 'wall'>} the glide is the law's sim time; the hang settles on the wall clock */
export const STAGED = { F51: 'wall', F52: 'wall', F53: 'wall', 'F53-take': 'wall', F55: 'wall' };
