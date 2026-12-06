/**
 * M4 w0e (hero-anim) - THE ROLL, IN THE PAGE: the page twin of the Node row `tools/gates/hero-sweep/roll-row.mjs`.
 * She rolls on open ground through the real call (`player.dodge`): once from standing, once from a jog. Every step
 * of the roll is checked:
 *   - head under hips: how far her head goes below her hips while both feet are off the ground (bar: never, <= 0 m);
 *   - kit under: how far the stowed kit's lowest point goes under the ground (bar 0.05 m);
 *   - body under: how far her own lowest point (body, outfit, cloth; every 7th vertex) goes under the ground, from
 *     k 0.1 on (bar 0.05 m);
 *   - arms: steps with a hand or forearm behind her head, or above its shoulder behind the head's front plane
 *     (hero-sweep/measure.mjs, the same test as the sweep's rows; bar 0);
 *   - first touch (R-M4-10): the k at which each part of her first comes within TOUCH m of the ground: her head (skull
 *     and neck), her left shoulder (collarbone and upper arm; and the back of the shoulder, `shoulderBackL`), her left
 *     forearm and hand. Bar: her left shoulder or
 *     forearm touches before her head, and her head never touches first;
 *   - the roll's distance and when she cannot be hit (reported, not graded: the combat timing is player.js's).
 * Reported beside them, to set the page beside the Node row (roll-row.mjs prints the same): at k 0.20, 0.245 and 0.28,
 * each part's height over the ground and what the roll's ground pass did (who it held on the ground, how far the kit
 * lifted her, her hips' carry).
 * Run one at a time with the runner's `--extra`:
 *
 *   node tools/gates.mjs --port <p> --extra tools/gates/roll-shape.mjs --only A-roll-shape-stand
 */
import { placed } from '../gate-places.mjs';
import { buildSweep } from './hero-sweep/measure.mjs';

const KIT_BAR = 0.05, BODY_BAR = 0.05, FEET_OFF = 0.06, TOUCH = 0.03;

const row = (name, jog) => ({
  id: `A-roll-shape-${name}`, kind: 'action', lane: 'hero-anim', timeout: 60000,
  title: `M4 w0e the roll from ${jog ? 'a jog' : 'standing'}: head never under the hips while both feet are off the ground; kit and body at most 0.05 m under the ground; 0 steps with an arm behind the head`,
  setup: `__CTX__.input.enabled = true;`, settle: 400,
  assert: placed(['openGround'], `(async () => {
      const C = __CTX__, p = C.player, an = p.animator, cmb = C.combat, E = C.engine, TR = C.terrain;
      const V3 = p.position.constructor, THREE = { Vector3: V3, Quaternion: p.model.quaternion.constructor };
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const simWait = async (sec, capMs = 20000) => { const s0 = E.simTime, w0 = performance.now(); while (E.simTime - s0 < sec && performance.now() - w0 < capMs) await frame(); return E.simTime - s0; };
      for (const m of (C.machines?.list || [])) m.update = () => {};
      const keys = C.input.keys, release = () => { keys.clear(); C.input.mouse.buttons = 0; };
      if (!an?.update || !p.dodge) return { pass: false, detail: 'no animator or no dodge' };
      const buildSweep = ${String(buildSweep)};
      release(); p.setCrouch?.(false); standAt(p, 'openGround'); p.velocity?.set(0, 0, 0); await simWait(0.6, 6000);
      p.model.updateMatrixWorld(true);
      const b = an.b, W = (e, v = new V3()) => e.bone.getWorldPosition(v), gAt = (v) => TR.getHeight(v.x, v.z);
      const footLow = (s) => { const f = W(s ? b.footR : b.footL), q = W(s ? b.ballR : b.ballL); return Math.min(f.y - gAt(f), q.y - gAt(q)); };
      const REST = [footLow(0), footLow(1)];
      const kitM = p.hero?.kit?.meshes?.[0] || null, bodyM = [];
      p.model.traverse((o) => { if (o.isSkinnedMesh && !(p.hero?.kit?.meshes || []).includes(o)) bodyM.push(o); });
      const v = new V3();
      /* (the lowest vertex over the ground under it; \`lowAt\` says whose it is: the mesh, the bone it follows most, and
       *  the ground's slope there, so a page reading can be set beside the Node row's, which stands on flat ground) */
      let lowAt = null;
      const lowest = (m, st) => { let lo = 9; if (!m || !m.visible) return lo; const P = m.geometry.getAttribute('position'); for (let i = 0; i < P.count; i += st) { m.getVertexPosition(i, v); m.localToWorld(v); const h = v.y - gAt(v); if (h < lo) { lo = h; lowAt = [m, i, v.x, v.z]; } } return lo; };
      const whoOf = (L) => { if (!L) return null; const [m, i, x, z] = L, si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight'); let bi = 0, bw = -1; if (si && sw) for (let c = 0; c < 4; c++) { const ww = sw.getComponent(i, c); if (ww > bw) { bw = ww; bi = si.getComponent(i, c); } } const e = 0.25, sx = (gAt({ x: x + e, z }) - gAt({ x: x - e, z })) / (2 * e), sz = (gAt({ x, z: z + e }) - gAt({ x, z: z - e })) / (2 * e); return { mesh: m.name, bone: m.skeleton?.bones?.[bi]?.name ?? null, slopeDeg: +(Math.atan(Math.hypot(sx, sz)) * 180 / Math.PI).toFixed(1) }; };
      const M = buildSweep({ an, model: p.model }, THREE);
      /* (her parts for the first touch: each vertex goes with the bone it follows most; every 3rd vertex) */
      /* (M4 w0g fix round, as the Node row: \`shoulderBackL\` is the back of her left shoulder, every point within 0.18 m of
       *  her left shoulder joint in her bind pose (not her head, neck or the arm below the elbow): the outfit's shoulder
       *  piece moves with her upper back, not her collarbone, and it is what meets the ground. And a knee is only the
       *  thigh and shin points within 0.12 m of a knee joint, as in the Node row: the page counted a boot's top on the
       *  ground as a knee down, k 0.102 at 2c556429) */
      const PARTS = { head: /^(Head|neck_01)$/, shoulderL: /^(clavicle_l|upperarm_l)$/, forearmL: /^(lowerarm_l|hand_l|.*_0\d_l|.*leaf_l)$/, knees: /^(thigh_[lr]|calf_[lr])$/, shoulderBackL: null };
      const SH_NOT = /^(Head|neck_0\d|lowerarm_l|hand_l|.*_0\d_l|.*leaf_l)$/;
      const partIx = bodyM.map((m) => { const si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight'), P = m.geometry.getAttribute('position'), g = {}; for (const k in PARTS) g[k] = []; if (!si || !sw) return g;
        const ua = m.skeleton?.bones?.findIndex((e) => /^upperarm_l/.test(e.name)) ?? -1, J = new V3(), q = new V3();
        if (ua >= 0) J.setFromMatrixPosition(m.bindMatrix.clone().copy(m.skeleton.boneInverses[ua]).invert());
        for (let i = 0; i < P.count; i += 3) { let bi = 0, bw = -1; for (let c = 0; c < 4; c++) { const ww = sw.getComponent(i, c); if (ww > bw) { bw = ww; bi = si.getComponent(i, c); } } const n = m.skeleton?.bones?.[bi]?.name || ''; for (const k in PARTS) if (PARTS[k] && PARTS[k].test(n)) g[k].push(i);
          if (ua >= 0 && !SH_NOT.test(n) && q.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix).distanceTo(J) <= 0.18) g.shoulderBackL.push(i); } return g; });
      const partLows = () => { const o = {}; for (const k in PARTS) o[k] = 9; const kn = [W(b.calfL), W(b.calfR)]; bodyM.forEach((m, j) => { if (!m.visible) return; const g = partIx[j]; for (const k in g) for (const i of g[k]) { m.getVertexPosition(i, v); m.localToWorld(v); if (k === 'knees' && v.distanceTo(kn[0]) > 0.12 && v.distanceTo(kn[1]) > 0.12) continue; const h = v.y - gAt(v); if (h < o[k]) o[k] = h; } }); for (const k in o) o[k] = +o[k].toFixed(3); return o; };
      const first = {}, AT_K = [0.2, 0.245, 0.28], dump = {};
      const S = { on: false, n: 0, off: 0, hu: -9, huAt: null, kit: 0, kitAt: null, body: 0, bodyAt: null, inv: [], start: null, end: null };
      M.begin('roll-${name}');
      const updC = cmb.update.bind(cmb);
      cmb.update = function (dt, ...rest) {
        const r = updC(dt, ...rest);
        if (S.on && dt > 0 && p.dodging) {
          p.model.updateMatrixWorld(true);
          const t = p._dodgeTime ?? 0, k = p.dodgeK ?? 0;
          if (S.start == null) S.start = p.position.clone();
          S.end = p.position.clone(); S.n++;
          M.sample({ T: +t.toFixed(3) });
          if (p.invulnerable) S.inv.push(+t.toFixed(3));
          const fo = [footLow(0) - REST[0], footLow(1) - REST[1]];
          if (fo[0] > ${FEET_OFF} && fo[1] > ${FEET_OFF}) { S.off++; const hu = W(b.pelvis).y - W(b.head).y; if (hu > S.hu) { S.hu = hu; S.huAt = +k.toFixed(3); } }
          const kl = -lowest(kitM, 3); if (kl > S.kit) { S.kit = kl; S.kitAt = +k.toFixed(3); }
          { const pl = partLows(); for (const key in pl) if (first[key] == null && pl[key] <= ${TOUCH}) first[key] = +k.toFixed(3);
            for (const kk of AT_K) if (dump[kk] == null && k >= kk) { const rp = p.position, gr = gAt(rp); dump[kk] = { k: +k.toFixed(3), parts: pl, ground: { who: an._rgWho ?? null, kitLift: +(an._rollKitNeed ?? 0).toFixed(3), move: +(an._rgMove ?? 0).toFixed(3), carry: +(an._srCarry ?? 0).toFixed(2), w: +(an._srW ?? 0).toFixed(2) }, rootOverGround: +(rp.y - gr).toFixed(3), modelOffM: +p.model.position.distanceTo(rp).toFixed(3), pelvisOverGround: +(W(b.pelvis).y - gr).toFixed(3) }; } }
          if (k >= 0.1) { let lo = 9, at = null; for (const m of bodyM) { const l = lowest(m, 7); if (l < lo) { lo = l; at = lowAt; } } if (-lo > S.body) { S.body = -lo; S.bodyAt = +k.toFixed(3); S.bodyWho = whoOf(at); } }
        }
        return r;
      };
      try {
        ${jog ? `keys.add('KeyW'); await simWait(0.6);` : ''}
        S.on = true; p.dodge(); await simWait(1.2);
      } finally { S.on = false; cmb.update = updC; release(); }
      await simWait(0.5, 6000);
      const r = M.end();
      const dist = S.start && S.end ? Math.hypot(S.end.x - S.start.x, S.end.z - S.start.z) : null;
      const fails = [];
      if (S.n < 20) fails.push('only ' + S.n + ' roll steps graded');
      if (S.hu > 0) fails.push('head ' + S.hu.toFixed(3) + ' m under the hips at k ' + S.huAt + ' with both feet off the ground');
      if (S.kit > ${KIT_BAR}) fails.push('kit ' + S.kit.toFixed(3) + ' m under the ground at k ' + S.kitAt);
      if (S.body > ${BODY_BAR}) fails.push('body ' + S.body.toFixed(3) + ' m under the ground at k ' + S.bodyAt);
      if (r.behind) fails.push(r.behind + ' steps with an arm behind the head');
      if (r.plane) fails.push(r.plane + ' steps with an arm above its shoulder behind the head plane');
      const lead = Math.min(first.shoulderL ?? 9, first.shoulderBackL ?? 9, first.forearmL ?? 9);
      if (first.head != null && !(lead < first.head)) fails.push('her head touched the ground at k ' + first.head + ', before her left shoulder or forearm');
      return { pass: fails.length === 0, detail: { fails, steps: S.n, feetOffSteps: S.off, headUnderHipsM: +S.hu.toFixed(3), headAtK: S.huAt,
        kitUnderM: +S.kit.toFixed(4), kitAtK: S.kitAt, bodyUnderM: +S.body.toFixed(4), bodyAtK: S.bodyAt, bodyWho: S.bodyWho ?? null, behind: r.behind, plane: r.plane,
        firstTouch: first, atK: dump,
        distM: dist == null ? null : +dist.toFixed(3), invulnerableS: S.inv.length ? [S.inv[0], S.inv[S.inv.length - 1]] : null } };
    })()`),
});

export const GATES = [row('stand', false), row('jog', true)];
