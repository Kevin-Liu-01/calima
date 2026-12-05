/**
 * A LEVELER AT BLOCKOUT (Milestone 4 wave 1, area C; brief §6; bible §4, §6 #13). Pure: no THREE, no DOM, so Node reads
 * it. The grey figure is ./leveler-grey.js.
 *
 * A Leveler walks a pegged line ahead of a Screed at a locked 0.80 m stride and plants its staff every second step.
 * It is a PERSON: it registers in the persons seam (src/combat/persons.js), so a reticle on it lowers her bow and every
 * damage event aimed at it is dropped. Its record has no attack table and no health field (FP5), and it never holds a
 * weapon. Its one light is the staff lamp, calm bone-gold, and never any other state (FP9).
 *
 * Owner question Q3's default: a line is broken by cutting its cord at two pegs; she can shoot out the staff lamp so the
 * Screed loses its line, but she can never hurt a Leveler.
 *
 * Until area D lays the Muster's lines (src/world/sites/muster-layout.js), a line here is made by `pegLine` (a straight
 * provisional line); the walk takes any list of pegs.
 */
import { registerPerson, unregisterPerson } from '../../../combat/persons.js';

export const LEVELER = Object.freeze({
  strideM: 0.80,            // FP6: 0.80 m +-0.02, every step
  staffEvery: 2,            // FP6: the staff is planted every second step
  stepS: 0.75,              // one step every 0.75 s (about 1.07 m/s)*
  height: 1.78, radius: 0.32,
  lamp: '#F2EAD3',          // FP9: the staff lamp is calm bone-gold and never another state
});

/**
 * Pegs 0.80 m apart along the ground (the distance between two pegs is measured in 3D, over the slope), starting at
 * (x, z) and walking on `bearing` (deg, 0 = north = -z).
 * @param {{x:number, z:number}} start @param {number} bearing @param {number} count
 * @param {(x:number, z:number) => number} groundAt
 */
export function pegLine(start, bearing, count, groundAt) {
  const b = (bearing * Math.PI) / 180, ux = Math.sin(b), uz = -Math.cos(b);
  const pegs = [{ x: start.x, y: groundAt(start.x, start.z), z: start.z }];
  for (let i = 1; i < count; i++) {
    const p = pegs[i - 1];
    // the horizontal step that makes this peg 0.80 m from the last over the ground (two refinements of the slope)
    let h = LEVELER.strideM;
    for (let k = 0; k < 4; k++) { const dy = groundAt(p.x + ux * h, p.z + uz * h) - p.y; h = Math.sqrt(Math.max(1e-6, LEVELER.strideM ** 2 - dy * dy)); }
    const x = p.x + ux * h, z = p.z + uz * h;
    pegs.push({ x, y: groundAt(x, z), z });
  }
  return pegs;
}

/**
 * A Leveler's record. No attack table, no health field: the persons seam is the only thing combat reads about it.
 * @param {string} id
 * @param {{x:number, y?:number, z:number}} at
 */
export function makeLeveler(id, at) {
  const rec = {
    id, people: 'levelers', calling: 'leveler', weapon: null,
    position: { x: at.x, y: at.y ?? 0, z: at.z }, heading: 0,
    lamp: { lit: true, state: 'calm', colour: LEVELER.lamp },
  };
  registerPerson(rec, () => ({ x: rec.position.x, y: rec.position.y, z: rec.position.z, h: LEVELER.height, r: LEVELER.radius }));
  return rec;
}

/** The record leaves the world: it is no longer a person anyone can aim at. */
export function removeLeveler(rec) { unregisterPerson(rec); }

/**
 * The walk along a pegged line: one foot lands on each peg in turn (left, right, left...), the staff is planted at
 * every second step. `update(dt)` moves the record; `steps` is the log of foot falls { i, foot, x, y, z, t, staff }.
 */
export class LevelerWalk {
  /**
   * @param {ReturnType<typeof makeLeveler>} rec
   * @param {ReadonlyArray<{x:number, y:number, z:number}>} pegs
   */
  constructor(rec, pegs) {
    this.rec = rec; this.pegs = pegs; this.i = 0; this.t = 0; this.u = 0;
    this.steps = []; this.staffPlants = []; this.done = pegs.length < 2;
    this._land(0);
  }

  _land(i) {
    const p = this.pegs[i], foot = i % 2 ? 'R' : 'L', staff = i > 0 && i % LEVELER.staffEvery === 0;
    this.steps.push({ i, foot, x: p.x, y: p.y, z: p.z, t: this.t, staff });
    if (staff) this.staffPlants.push(i);
  }

  /** @param {number} dt */
  update(dt) {
    if (this.done) return;
    this.t += dt; this.u += dt / LEVELER.stepS;
    while (this.u >= 1 && !this.done) {
      this.u -= 1; this.i++;
      this._land(this.i);
      if (this.i >= this.pegs.length - 1) { this.done = true; this.u = 0; }
    }
    const a = this.pegs[this.i], b = this.pegs[Math.min(this.i + 1, this.pegs.length - 1)], u = this.done ? 0 : this.u;
    const P = this.rec.position;
    P.x = a.x + (b.x - a.x) * u; P.y = a.y + (b.y - a.y) * u; P.z = a.z + (b.z - a.z) * u;
    if (b !== a) this.rec.heading = Math.atan2(b.x - a.x, b.z - a.z);
  }

  /** The step lengths so far (m, 3D, foot fall to foot fall). */
  strides() {
    const s = [];
    for (let k = 1; k < this.steps.length; k++) { const a = this.steps[k - 1], b = this.steps[k]; s.push(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)); }
    return s;
  }
}
