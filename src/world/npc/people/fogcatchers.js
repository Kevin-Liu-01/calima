import { registerPerson, unregisterPerson, personOnRay } from '../../../combat/persons.js';
import { GOAT_FOLD, STREET, COUNTER } from '../../blockout/places.js';
import { HUT_LOOKS, HUT_KIT } from '../../settlements/mistfold-huts.js';
import { HARP_FRAME } from '../../sites/fogharp-layout.js';
import { MistfoldLookout } from './cloudline/lookout.js';

/**
 * CALIMA · THE FOGCATCHERS AT MISTFOLD (Milestone 4 wave 2, area C; M4-BRIEFS §6). `ctx.people.fogcatchers`.
 *
 * Wave 2 stands ONE person, Elder Tavo, alone: the first finished Fogcatcher, shown before any other (one finished example
 * before the cast). His GLB is public/models/people/fogcatchers/tavo.glb (tools/build/recipes/people/fogcatchers/build.mjs).
 *
 * WHERE HE IS: his place is the door of the archive hut (hut 5, on the street's south side, its door turned west to fit
 * the slope: settlements/mistfold-huts.js), where he
 * keeps the field books. He stands in the world only while she is near Mistfold: spawned when she comes within SPAWN_R of
 * the street's middle, gone past DESPAWN_R (his GLB released with him). Never in a ?shot film (a frame stages its own).
 *
 * HIS DAY (FP3's first person): a loop of { act, at, face, clip, dur } at real places on the street's flat strip, the walks
 * between them straight lines that keep 1.5 m or more off every hut wall but the archive's own door and off the goat fold,
 * 0.5 m off the counter and 1 m off every net frame (fogcatchers.test.mjs); the last steps to the fold's wall, which he
 * kneels at, come to 0.6 m of it:
 *   books   at the archive door, talking to whoever passes (Idle_Talking_Loop)
 *   counter at the stone counter on the street, writing the day into the field book (Interact, a work clip)
 *   harp    on the street's west half, arms folded, turned to the Fog Harp, listening to it (Idle_FoldArms_Loop)
 *   goats   at the street's west end, by the goat fold, watching the goats (Idle_Loop)
 *   fold    knelt at the goat fold's wall, on its street side, setting a stone back (Fixing_Kneeling, a work clip)
 * (build-out 4 behaviour: the harp and the fold were added; was books, counter, books, goats. The net frames stand on the
 * street's seaward lip, where the ground falls 30-45 deg: the nets are the Fog-Netters' work, not an elder's)
 * He walks slowly (his walk style: 0.78 of the clip's pace, bent forward); his standing posture is bent at the upper back
 * with the head lifted (person.js `_posture`).
 *
 * A PERSON, NEVER A TARGET (FP5; the persons seam, src/combat/persons.js): he registers there the moment he stands, with
 * his body volume (feet to head, 0.32 m radius), and leaves it when he goes. He has no health field and no attack table.
 *
 * (build-out 4, behaviour) HE KNOWS SHE IS THERE, AND DOES NOT STARE (`_aware`, every Fogcatcher):
 *   look    inside LOOK_R (5.5 m, the head look's own reach) he looks up at her for 2.5-4 s, then back to his work for
 *           3.5-7 s, and again (the head and the eyes: `p.look`, read by person.js and faces.js)
 *   greet   when she comes within GREET_R while he works, at most once every GREET_EVERY s: he turns to her, nods (Yes),
 *           says one line of his bark set (writing's `tavo` set in src/game/text/barks/mistfold.json, on the subtitle),
 *           and goes back to his work (GREET_S in all)
 *   aim     a reticle on him (the bow lowers: combat's aim law): he turns to her and shakes his head (Idle_No_Loop,
 *           AIM_S), at most once every AIM_EVERY s
 * His work's clock stands still while he greets or answers, so his day is not cut short.
 *
 * THE LOOKOUT (FP4): `lookout` (./cloudline/lookout.js) watches over everyone standing here; the caller's call stops his
 * work and `resume` sends him back to it.
 */

/** The Fogcatchers' ids (wave 2: Tavo alone). */
export const FOGCATCHERS = Object.freeze(['tavo']);
/** Their GLBs, relative to public/ (the shipped ledger's deferred set: fetched near Mistfold, never at boot). */
// (M4 w7) with their shared people atlas (the hair draw of every Fogcatcher)
export const FOGCATCHER_FILES = Object.freeze([...FOGCATCHERS.map((id) => `models/people/fogcatchers/${id}.glb`), 'models/people/fogcatchers/atlas-hair-fogcatchers.glb']);
/** The middle of Mistfold's street (engine x, z). */
export const MISTFOLD_CENTRE = Object.freeze({ x: (STREET.x0 + STREET.x1) / 2, z: STREET.z });
/** Spawned within SPAWN_R of the street's middle (m), gone past DESPAWN_R. */
export const SPAWN_R = 150, DESPAWN_R = 220;
/** His body volume in the persons seam (m). */
export const BODY_R = 0.32;

/** A hut's door step, `out` m outside its wall the way its door faces (settlements/mistfold-huts.js: a door is turned to fit the slope). */
function doorOf(id, out = 0.9) {
  const h = HUT_LOOKS.find((q) => q.id === id), r = HUT_KIT.r * h.s + out;
  return { x: h.x + Math.sin(h.yaw) * r, z: h.z + Math.cos(h.yaw) * r, out: { x: h.x + Math.sin(h.yaw) * (r + 4), z: h.z + Math.cos(h.yaw) * (r + 4) }, house: { x: h.x, z: h.z } };
}

/** He looks up at her inside LOOK_R (m), for LOOK_ON s, then away for LOOK_OFF s. */
export const LOOK_R = 5.5, LOOK_ON = Object.freeze([2.5, 4]), LOOK_OFF = Object.freeze([3.5, 7]);
/** He greets her inside GREET_R (m) while he works, once every GREET_EVERY s at most; the greeting lasts GREET_S. */
export const GREET_R = 3.2, GREET_EVERY = 150, GREET_S = 4.2;
/** A reticle on him: he answers (head shake) for AIM_S, at most once every AIM_EVERY s, while she is within AIM_R. */
export const AIM_S = 2.6, AIM_EVERY = 12, AIM_R = 40;

/** Where he kneels at the fold's wall: 0.65 m off it, 20 deg south of its east point (the street's side). */
const FOLD_AT = Object.freeze({ a: (20 * Math.PI) / 180, off: 0.65 });

/** The places of his loop (engine x, z). Pure: the Node test and the game read the same points. */
export function tavoPlaces() {
  const door = doorOf('hut-5');
  const F = GOAT_FOLD;
  // the counter (blockout/index.js: a stone box 2.4 m along the street, 0.7 m deep, its middle 1.6 m south of COUNTER)
  const cz = COUNTER.z + 1.6;
  return {
    archive: door.house,
    door,
    // on the street's side of the counter, 0.6 m off its face, facing it
    counter: { x: COUNTER.x - 0.4, z: cz - 0.35 - 0.6 }, counterTop: { x: COUNTER.x - 0.4, z: cz },
    counterBox: { x: COUNTER.x, z: cz, hw: 1.2, hd: 0.35 },
    // on the street, 2.2 m east of the fold's wall, facing it
    goats: { x: F.x + F.r + 2.2, z: F.z }, fold: { x: F.x, z: F.z },
    street: { x: door.x, z: STREET.z - 0.5 },
    // on the street's west half, facing the Harp's frame across the barranco
    harp: { x: 206.5, z: STREET.z }, harpSite: { x: HARP_FRAME.site.x, z: HARP_FRAME.site.z },
    // knelt at the fold's wall, facing the fold's middle
    mend: { x: F.x + (F.r + FOLD_AT.off) * Math.cos(FOLD_AT.a), z: F.z + (F.r + FOLD_AT.off) * Math.sin(FOLD_AT.a) },
  };
}

/** His place: where the quest finds him (systems' 'tavo' anchor), the archive's door. */
export const TAVO_ANCHOR = Object.freeze(tavoPlaces().door);

/** His loop. dur [lo, hi] s. `via`: the points he walks through to get there (the street's line, clear of the walls). */
export function tavoLoop(P = tavoPlaces()) {
  const toStreet = [P.street];
  return [
    // (home from the fold along the street's line)
    { act: 'books', at: P.door, face: P.door.out, clip: 'Idle_Talking_Loop', dur: [14, 20], via: [P.street] },
    { act: 'counter', at: P.counter, face: P.counterTop, clip: 'Interact', dur: [20, 30], via: toStreet },
    { act: 'harp', at: P.harp, face: P.harpSite, clip: 'Idle_FoldArms_Loop', dur: [12, 18], via: toStreet },
    { act: 'goats', at: P.goats, face: P.fold, clip: 'Idle_Loop', dur: [12, 18], via: [{ x: P.goats.x, z: P.street.z }] },
    { act: 'fold', at: P.mend, face: P.fold, clip: 'Fixing_Kneeling', dur: [22, 32] },
  ];
}

const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/** A small seeded value in [0, 1) (no Math.random: a loop plays the same every time). */
const hash01 = (a, b) => { let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

export class MistfoldPeople {
  constructor(sys) {
    this.sys = sys;
    this.ctx = sys.ctx;
    /** id -> Person (who stands now) */
    this.persons = new Map();
    this.state = 'out';        // out | loading | in
    this.force = false;        // a probe's: stream in a ?shot page too
    this.loop = tavoLoop();
    this.stats = { spawns: 0, despawns: 0, failed: 0, steps: 0, looks: 0, greets: 0, aims: 0 };
    this.anchors = { tavo: TAVO_ANCHOR };
    this.clock = 0;
    /** writing's Mistfold bark sets (src/game/text/barks/mistfold.json), handed in by the people system (`setBarks`) */
    this.barks = null;
    this.lookout = new MistfoldLookout(this.ctx, { roster: () => this.persons, resume: (p) => { if (p._routine === this) this.resume(p); } });
  }

  /** Writing's W4 barks (the whole mistfold.json): the lookout's whistles and each person's own set. */
  setBarks(json) {
    this.barks = json || null;
    this.lookout.lines = json?.sets?.find((x) => x.id === 'lookout-mistfold')?.lines || null;
  }

  _linesOf(id) { return this.barks?.sets?.find((x) => x.id === id)?.lines || null; }

  live() { return this.force || !this.ctx.params?.has?.('shot'); }
  person(id) { return this.persons.get(id) || null; }
  anchor(id) { return this.anchors[id] || null; }

  _spawn(id) {
    this.state = 'loading';
    const at = this.loop[0].at;
    this.sys.spawn(id, { x: at.x, z: at.z, yaw: 0, seed: 1201, id: `${id}#mistfold` }).then((p) => {
      if (this.state !== 'loading') { this.sys.despawn(p); return; }
      this.persons.set(id, p);
      p._named = true;
      p._fog = id;
      p.look = false;          // the head look is his glance rhythm's (`_aware`), not always on
      this.sys.loadMistfoldText?.();
      registerPerson(p, () => { const g = p.group.position; return { x: g.x, y: g.y, z: g.z, h: p.spec.height || 1.7, r: BODY_R }; });
      this.stats.spawns++;
      this.state = 'in';
      this.adopt(p);
    }).catch((e) => { this.stats.failed++; this.state = 'out'; console.warn('[people] the Fogcatchers: ' + id + ' did not spawn', e?.message || e); });
  }

  _despawnAll() {
    for (const [, p] of this.persons) { unregisterPerson(p); p._routine = null; this.sys.despawn(p); this.stats.despawns++; }
    this.persons.clear();
    this.state = 'out';
  }

  /** Put a person on his loop from its first step, where he stands: no idle beat, never the bind pose. */
  adopt(p) {
    p._beatT = 0; p._beatEnd = Infinity;   // the people system's idle beats stay off
    p._routine = this;
    p._fogStep = -1; p._fogN = 0;
    this._next(p, true);
  }

  /** A talk-held person goes back to his loop (index.js `_beat`). */
  resume(p) { p._beatT = 0; p._beatEnd = Infinity; this._next(p, true, p._fogStep); }

  /** Back to the work he was at (after a greeting or an answer): face it, play its clip; its clock goes on where it was. */
  _backToWork(p) {
    const S = this.loop[p._fogStep];
    if (!S || !p._fogWork) { this._next(p, true, p._fogStep); return; }
    this._turnTo(p, S.face);
    p.play(S.clip, { fade: 0.5 });
  }

  /** Is the reticle on him (combat's aim law: the bow lowers)? Read only while combat says it is on a person. */
  _aimedAt(p) {
    const C = this.ctx.combat, cam = this.ctx.camera;
    if (!C?.reticleOnPerson || !cam?.matrixWorld) return false;
    const e = cam.matrixWorld.elements;
    return personOnRay({ x: e[12], y: e[13], z: e[14] }, { x: -e[8], y: -e[9], z: -e[10] }, 80, 0.25)?.person === p;
  }

  /**
   * He knows she is there and does not stare (see the header): the glance rhythm, the greeting, the answer to a reticle.
   * Returns true while a greeting or an answer holds his work.
   */
  _aware(p, dt) {
    const pl = this.ctx.player?.position;
    const A = p._aware || (p._aware = { on: false, t: 0, end: 0, k: 0, greetAt: -Infinity, aimAt: -Infinity, react: null, said: 0 });
    if (!pl) { p.look = false; return false; }
    const g = p.group.position, d = Math.hypot(pl.x - g.x, pl.z - g.z);
    // the glance: on for LOOK_ON, off for LOOK_OFF, while she is near
    if (d < LOOK_R) {
      A.t += dt;
      if (A.t >= A.end) { A.on = !A.on; A.t = 0; const r = A.on ? LOOK_ON : LOOK_OFF; A.end = r[0] + (r[1] - r[0]) * hash01(97, A.k++); if (A.on) this.stats.looks++; }
    } else { A.on = false; A.t = 0; A.end = 0; }
    const busy = p._talkHeld || p._lookoutCall;
    // a reticle on him: he answers (once every AIM_EVERY s)
    if (!A.react && !busy && d < AIM_R && this.clock - A.aimAt > AIM_EVERY && this._aimedAt(p)) {
      A.aimAt = this.clock;
      A.react = { kind: 'aim', t: 0, dur: AIM_S, walked: !!p.walking };
      p.stopWalk?.();
      p.play('Idle_No_Loop', { fade: 0.25 });
      this.stats.aims++;
    }
    // she comes up to him while he works: he greets her
    if (!A.react && !busy && d < GREET_R && !p.walking && p._fogWork && this.clock - A.greetAt > GREET_EVERY) {
      A.greetAt = this.clock;
      A.react = { kind: 'greet', t: 0, dur: GREET_S, walked: false, said: false };
      p.play('Yes', { fade: 0.3 });
      this.stats.greets++;
    }
    const R = A.react;
    if (R) {
      R.t += dt;
      // he turns to her (at most 2.5 rad/s), head and eyes on her
      const want = Math.atan2(pl.x - g.x, pl.z - g.z), dy = wrap(want - p.yaw), step = Math.min(Math.abs(dy), 2.5 * dt) * Math.sign(dy);
      p.yaw = wrap(p.yaw + step); if (p.group.rotation) p.group.rotation.y = p.yaw;
      if (R.kind === 'greet' && !R.said && R.t > 0.9) {
        R.said = true;
        p.play('Idle_Talking_Loop', { fade: 0.4 });
        const L = this._linesOf(p._fog);
        if (L?.length) { const line = L[A.said++ % L.length]; this.ctx.systemsGame?.present?.subtitle?.(line, String(p._fog).toUpperCase()); this.ctx.events?.emit?.('npc-bark', { id: p._fog, line }); }
      }
      if (R.t >= R.dur || busy) {
        A.react = null;
        if (!busy) { if (R.walked || !p._fogWork) this._next(p, true, p._fogStep); else this._backToWork(p); }
      }
    }
    p.look = A.on || !!A.react;
    return !!A.react;
  }

  _turnTo(p, q) { const g = p.group.position, y = Math.atan2(q.x - g.x, q.z - g.z); p.yaw = y; p.group.rotation.y = y; }

  /** The next step: walk there through its `via` points, then turn to its work and play its clip for its time. */
  _next(p, here = false, k = null) {
    const L = this.loop;
    const i = k == null ? (p._fogStep + 1) % L.length : k;
    p._fogStep = i;
    const S = L[i];
    const n = p._fogN++;
    const dur = S.dur[0] + (S.dur[1] - S.dur[0]) * hash01(n, i);
    const work = () => {
      if (p._routine !== this) return;
      this._turnTo(p, S.face);
      p.play(S.clip, { fade: 0.4, offset: hash01(n, 3 + i) });
      p.showProps([]);
      p._fogWork = { act: S.act, until: dur, t: 0 };
      this.stats.steps++;
    };
    const g = p.group.position;
    if (here && Math.hypot(g.x - S.at.x, g.z - S.at.z) < 0.4) { work(); return; }
    const way = [...(S.via || []), S.at];
    // skip the via points that are no nearer the goal than where he stands
    const d0 = Math.hypot(S.at.x - g.x, S.at.z - g.z);
    let j = 0;
    while (j < way.length - 1 && Math.hypot(S.at.x - way[j].x, S.at.z - way[j].z) >= d0) j++;
    p._fogWork = null;
    const go = () => {
      if (p._routine !== this) return;
      if (j >= way.length) { work(); return; }
      const q = way[j++];
      p.walkTo(q.x, q.z, go);
    };
    go();
  }

  update(dt) {
    if (!this.live()) return;
    this.clock += dt;
    const pl = this.ctx.player?.position;
    if (pl) {
      const d = Math.hypot(pl.x - MISTFOLD_CENTRE.x, pl.z - MISTFOLD_CENTRE.z);
      if (this.state === 'out' && d < SPAWN_R) this._spawn('tavo');
      else if (this.state !== 'out' && d > DESPAWN_R) { this.state = 'leaving'; this._despawnAll(); }
    }
    for (const [, p] of this.persons) {
      if (p._routine !== this) continue;
      const held = this._aware(p, dt);
      const w = p._fogWork;
      if (!w || held || p._talkHeld || p._lookoutCall) continue;
      w.t += dt;
      if (w.t >= w.until) this._next(p);
    }
    this.lookout.update(dt);
  }

  dispose() { this._despawnAll(); }
}
