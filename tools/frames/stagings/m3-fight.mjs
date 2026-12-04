/**
 * F59, THE KILN YARDS FIGHT (Milestone 3 §3.3, areas C and D; the fifth timed frame: EF7, IK10). Contract: ./index.mjs.
 * Filmed only when named (`film.mjs --only F59`), and staged by tools/perf/exit-bar.mjs's frame bar like F02/F25/F39/F51.
 *
 * The brief's written target: "a Kiln plugged in with its hose on a wellhead, the firebox door sprung open, Brine mist on
 * it; one Spindle with its ring up between her and the Kiln; Brea mid-cast; steam". Sim time, frozen 0.5 s into the
 * stagger.
 *
 * The staging (every piece is the game's own; nothing is drawn for the frame alone):
 *   - the Malpais and the Yards' near form built, as play builds them on approach (malpais-region.js ensure)
 *   - wellhead wh-4 (the bench's east end) plugged by a Kiln (the wellheads seam's plugIn); the Kiln a live kind on its
 *     own KilnBrain at the head's Kiln stand (KilnBrain._standFor: its coupling flank to the head, its door to the west),
 *     state 'plugged' with its hose drawn to the head (KilnLive._hoseStep)
 *   - a Brine mist on the door (the pot's own field, src/combat/pots.js PotField + PotView), and the door sprung by it
 *     through the brain's own rule (KilnBrain.brine: IK2's 2.0 s stagger); the brain then stands 0.5 s into the stagger
 *     (staggerT 1.5), and the machine is drawn until the door has swung, then held
 *   - a Spindle (live kind) between her and the Kiln, 5 m in front of her, facing her, its ring spinning (level, up)
 *   - Brea 11.6 m west of the door on the bench, facing the Kiln, mid-cast of her next Brine Pot (the cast held 0.45 s in:
 *     the forward swing, before the release; POT_CAST)
 *   - steam: the Yards' stacks and the wellheads' own steam, which the near form carries
 * The lens: behind her right shoulder, low, looking east along the bench at the Kiln, so the Spindle stands between.
 */
import { KilnBrain, KILN_RULES } from '../../../src/instruments/kinds/kiln/rules.js';
import { WELLHEADS, apronPoint } from '../../../src/world/sites/kilnyards-layout.js';

export const lane = 'm3-fight';

const WELL = WELLHEADS.find((w) => w.id === 'wh-4');
/** The Kiln's stand at wh-4 (Node, the brain's own rule), and its door. */
const KILN = (() => {
  const B = new KilnBrain({ x: WELL.x, z: WELL.z + 3 });
  const s = B._standFor(WELL);
  B.x = s.x; B.z = s.z; B.heading = s.heading;
  const d = B.doorWorld();
  return { x: +s.x.toFixed(2), z: +s.z.toFixed(2), heading: +s.heading.toFixed(4), door: { x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2) } };
})();
/** Brea on the bench, u 2 (the door is at u 13.6), v -0.6: facing up the bench's u axis (bearing 85) at the Kiln. */
const HER = apronPoint(2, -0.6);
/** The Spindle 5 m in front of her on the same line. */
const SPIN = apronPoint(7, -0.4);
const STAGGER_INTO = 0.5;

const SUBJECTS = [
  { name: 'the Kiln, plugged in', kind: 'machines', machine: 'kiln', min: 1, minPx: 150 },
  { name: 'the Spindle between her and the Kiln', kind: 'machines', machine: 'spindle', min: 1, minPx: 100 },
  { name: 'Brea mid-cast', kind: 'hero', minPx: 150, inLens: 0.8 },
  { name: 'the hose on the wellhead', kind: 'object', object: 'f59-kiln-hose', minPx: 6, inLens: 0.6, visible: 0.3 },
  { name: 'the Brine mist on the door', kind: 'object', object: 'pot-field-brine', minPx: 30, inLens: 0.6, visible: 0.3 },
];

export const frames = [
  {
    id: 'F59', subjects: SUBJECTS, subject: 'the Kiln Yards fight: a plugged Kiln staggered by Brine on its door, a Spindle between, Brea mid-cast', in: 'M3',
    hour: 16.0, weather: 'trade', at: { en: [+HER.e.toFixed(2), +HER.n.toFixed(2)] }, bearing: 85,
    // behind her left shoulder (the pot is cast with her left hand), looking up the bench past her at the Spindle and
    // the Kiln's west face (its door); at yawRel 195 she stood in front of the door (diagnosis film at facc28a)
    // (second film, 722f586: from 1.8 m the wellhead's drum covered the Kiln's legs, 53 % of it seen) 3.6 m up, looking a
    // little down past her, so the drum stands lower against the Kiln's 5.5 m
    camera: { mode: 'orbit', yawRel: 228, dist: 5.6, height: 3.6, target: { fwd: 8.5, side: 1.4, up: 2.4 }, fov: 55 },
    state: { pose: 'idle', hud: false },
    ref: { written: 'a Kiln plugged in with its hose on a wellhead, the firebox door sprung open, Brine mist on it; one Spindle with its ring up between her and the Kiln; Brea mid-cast; steam' },
    note: `M3 exit fix: the Kiln at wh-4's stand (${KILN.x}, ${KILN.z}), its door at (${KILN.door.x}, ${KILN.door.z}); the Spindle 5 m ahead of her; frozen ${STAGGER_INTO} s into the ${KILN_RULES.staggerS} s stagger.`,
  },
];

export const STAGED = { F59: 'wall' };

export const stagings = {
  F59: {
    async world(f, api) {
      const C = api.C;
      // the Malpais and the Yards' near form, as the approach builds them
      const R = C.terrain?.malpais;
      if (R?.ensure) {
        const ok = await Promise.race([R.ensure(), api.sleep(20000).then(() => 'timeout')]);
        if (ok !== true) api.standIn(`the Malpais was not built (${ok === 'timeout' ? '20 s' : R.state})`); else api.undo(() => R.release());
      } else api.standIn('no Malpais region on the terrain');
      window.__f59 = { stage: 'world' };
    },
    async beforeFreeze(f, api) {
      const C = api.C, hy = (x, z) => C.terrain.getHeight(x, z);
      const LK = await import('/src/instruments/kinds/kiln/live-kind.js');
      const KK = await import('/src/instruments/kinds/kiln/kind.js');
      const SK = await import('/src/instruments/kinds/spindle/kind.js');
      const RL = await import('/src/instruments/kinds/kiln/rules.js');
      const Y = await import('/src/world/sites/kilnyards-layout.js');
      const P = await import('/src/combat/pots.js');
      const out = (window.__f59 = { stage: 'beforeFreeze' });
      const [kOk, sOk] = await Promise.all([LK.ensureKind(C, KK.KILN_KIND), LK.ensureKind(C, SK.SPINDLE_KIND)]);
      if (!kOk) { api.standIn('the Kiln kind did not load'); return; }
      // the wellhead plugged (the seam's own call), then given back
      const W = Y.WELLHEADS.find((w) => w.id === 'wh-4');
      if (!Y.plugIn('wh-4', 'kiln')) api.standIn(`wh-4 did not take the plug: ${JSON.stringify(Y.wellheadState('wh-4'))}`);
      api.undo(() => Y.unplug('wh-4'));
      // the Kiln on its brain at the head's stand, plugged
      const B = new RL.KilnBrain({ x: W.x, z: W.z + 3, id: 'f59-kiln' });
      const s = B._standFor(W);
      // (the brain's y stays 0: the body adds its ground to the coupling's height; set to the ground, the hose ran into the sky)
      B.x = s.x; B.z = s.z; B.heading = s.heading;
      B.state = 'plugged'; B.well = { id: 'wh-4' }; B._mine = true; B.plugT = 30;
      const k = LK.spawnLive(C, KK.KILN_KIND.id, B.x, B.z, B.heading, { brain: B });
      if (!k) { api.standIn('no Kiln stood up'); return; }
      api.undo(() => { try { LK.despawnLive(C, k); } catch { /* */ } });
      k.wellAt = { x: W.x, y: hy(W.x, W.z), z: W.z };
      // the Spindle between her and the Kiln, facing her
      const p = C.player, hp = p.heading || 0;
      const sx = p.position.x + Math.sin(hp) * 5, sz = p.position.z + Math.cos(hp) * 5;
      const sp = sOk ? LK.spawnLive(C, SK.SPINDLE_KIND.id, sx, sz, hp + Math.PI) : null;
      if (!sp) api.standIn('no Spindle stood up');
      else api.undo(() => { try { LK.despawnLive(C, sp); } catch { /* */ } });
      // a few frames on their feet (the drive grounds them, the hose is drawn, the ring turns)
      await api.sleep(600);
      // the Brine mist on the door, as a landed pot leaves it, 0.6 s old
      const d = B.doorWorld();
      const F = new P.PotField('brine', { x: d.x - 0.6, y: hy(d.x - 0.6, d.z), z: d.z });
      F.age = 0.6; F.left = P.POTS.brine.lifeS - 0.6;
      const V = new P.PotView({ scene: C.scene });
      V.field(F); V.stepField(F);
      api.undo(() => { V.dropField(F); V.dispose?.(); });
      try { C.engine.compileAsDrawn?.(F.mesh, C.camera, C.scene); await C.engine._awaitProgramsReady?.(10000); } catch (e) { api.standIn(`mist program warm: ${e.message}`); }
      const hit = B.brine({ kind: 'pot', field: F });
      if (!hit.stagger) api.standIn(`the Brine did not spring the door: ${hit.why}`);
      // 0.5 s into the stagger: the door swung, the hull rocked back as its own clock has it there
      B.staggerT = RL.KILN_RULES.staggerS - 0.5;
      B.events.length = 0;
      await api.sleep(500);
      // her next Brine Pot, mid-cast (the forward swing, before the release), held there
      const hero = p.hero;
      if (hero?.grantOroKit) {
        // (as the nets lane's pot stagings grant it: at 722f586, granted without the gaff and the Windwall, she did not cast)
        await hero.grantOroKit({ gaff: true, windwall: true, pots: 3 });
        const K = C.combat?.pots;
        // everything the hand-over put on her taken off again (as tools/frames/stagings/nets.mjs PRE undoes it)
        api.undo(() => {
          const cb = C.combat, an = p.animator;
          const g = cb?.gaff; if (g) { g.want = false; g.after = null; g.owned = false; g.verbs?.cancel?.(); if (g.prop?.group) { g.prop.group.visible = false; g.prop.group.removeFromParent(); } }
          const ww = cb?.windwall; if (ww) { ww.owned = false; ww.want = false; ww.phase = 'stowed'; ww.plantedAt = null; if (ww.prop?.group) { ww.prop.group.visible = false; ww.prop.group.removeFromParent(); } }
          const PK = cb?.pots; if (PK) { PK.cancel?.(); PK.dispose?.(); }
          if (an) { an._gf = null; an._wwS = null; if (an._pots?.belt) for (const m of an._pots.belt) m.removeFromParent(); an._pots = null; an._oroKit = null; }
          const KO = hero.oro; hero.oro?.dispose?.(); if (KO) hero.oro = new KO.constructor(p);
          if (cb) { cb.gaff = null; cb.windwall = null; cb.pots = null; cb.status = null; }
        });
        if (K?.belt) {
          K.belt.count.cinder = 0; K.belt.count.dust = 0; K.belt.count.brine = Math.max(1, K.belt.count.brine); K.belt.selected = 'brine';
          const at = 0.45;
          const s0 = K.step.bind(K);
          K.step = (dt) => s0(Math.min(dt, Math.max(0, at - (K.casting?.t ?? 1e9))));
          api.undo(() => { K.step = s0; });
          if (!K.cast({ x: d.x - 0.6, y: d.y, z: d.z })) api.standIn('the Brine cast did not start');
          const t0 = performance.now();
          while ((K.casting?.t ?? 0) < at - 0.002 && performance.now() - t0 < 3000) await api.sleep(30);
          out.cast = { id: K.casting?.id ?? null, t: K.casting?.t ?? null };
          if (!(out.cast.t >= at - 0.01)) api.standIn(`the Brine cast did not reach ${at} s: ${JSON.stringify(out.cast)}`);
        } else api.standIn('no pot belt on her');
      } else api.standIn('no hero.grantOroKit in this build');
      await api.sleep(300);
      // then held: nothing in it steps again (the brain is not stepped by its body; the bodies' own updates are held)
      for (const m of [k, sp].filter(Boolean)) { const u0 = m.update; m.update = function () {}; api.undo(() => { m.update = u0; }); }
      // the hose this staging plugged in, named for the check (the Yards' own may carry the game's name)
      if (k._hose) k._hose.name = 'f59-kiln-hose'; else api.standIn('no hose drawn on the Kiln');
      Object.assign(out, { kiln: { x: B.x, z: B.z, state: B.state, door: B.door, staggerT: B.staggerT, open: k._open, hose: !!k._hose },
        spindle: sp ? { x: sp.position.x, z: sp.position.z, ring: sp.ringRules?.state ?? null } : null, her: { x: p.position.x, z: p.position.z } });
    },
  },
};
