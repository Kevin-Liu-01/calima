import { registerPerson, unregisterPerson } from '../../../combat/persons.js';
import { GOAT_FOLD, STREET, COUNTER } from '../../blockout/places.js';
import { HUT_LOOKS, HUT_KIT } from '../../settlements/mistfold-huts.js';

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
 * and 0.5 m off the counter (fogcatchers.test.mjs):
 *   books   at the archive door, talking to whoever passes (Idle_Talking_Loop)
 *   counter at the stone counter on the street, writing the day into the field book (Interact, a work clip)
 *   books   back at the door, standing (Idle_Loop)
 *   goats   at the street's west end, by the goat fold, watching the goats (Idle_Loop)
 * He walks slowly (his walk style: 0.78 of the clip's pace, bent forward); his standing posture is bent at the upper back
 * with the head lifted (person.js `_posture`).
 *
 * A PERSON, NEVER A TARGET (FP5; the persons seam, src/combat/persons.js): he registers there the moment he stands, with
 * his body volume (feet to head, 0.32 m radius), and leaves it when he goes. He has no health field and no attack table.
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
  };
}

/** His place: where the quest finds him (systems' 'tavo' anchor), the archive's door. */
export const TAVO_ANCHOR = Object.freeze(tavoPlaces().door);

/** His loop. dur [lo, hi] s. `via`: the points he walks through to get there (the street's line, clear of the walls). */
export function tavoLoop(P = tavoPlaces()) {
  const toStreet = [P.street];
  return [
    // (home from the goats along the street's line, not across hut 1's corner)
    { act: 'books', at: P.door, face: P.door.out, clip: 'Idle_Talking_Loop', dur: [16, 24], via: [{ x: P.goats.x, z: P.street.z }, P.street] },
    { act: 'counter', at: P.counter, face: P.counterTop, clip: 'Interact', dur: [20, 30], via: toStreet },
    { act: 'books', at: P.door, face: P.door.out, clip: 'Idle_Loop', dur: [10, 16], via: toStreet },
    { act: 'goats', at: P.goats, face: P.fold, clip: 'Idle_Loop', dur: [12, 18], via: [P.street, { x: P.goats.x, z: P.street.z }] },
  ];
}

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
    this.stats = { spawns: 0, despawns: 0, failed: 0, steps: 0 };
    this.anchors = { tavo: TAVO_ANCHOR };
  }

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
    const pl = this.ctx.player?.position;
    if (pl) {
      const d = Math.hypot(pl.x - MISTFOLD_CENTRE.x, pl.z - MISTFOLD_CENTRE.z);
      if (this.state === 'out' && d < SPAWN_R) this._spawn('tavo');
      else if (this.state !== 'out' && d > DESPAWN_R) { this.state = 'leaving'; this._despawnAll(); }
    }
    for (const [, p] of this.persons) {
      const w = p._fogWork;
      if (!w || p._routine !== this || p._talkHeld) continue;
      w.t += dt;
      if (w.t >= w.until) this._next(p);
    }
  }

  dispose() { this._despawnAll(); }
}
