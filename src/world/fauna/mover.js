/**
 * THE SHARED MOVER (area H, M3.9; FA3). One small state machine for every animal. Ground animals go in straight legs: a
 * leg is taken only when the walk grid is open along all of it, nothing solid stands across it, it is dry, and it enters
 * no dwelling ring, so a path never crosses collision. Birds fly a circle checked for clearance when they are stood, and
 * a gull's way down and up is checked the same way. The crab stays on its spot. Pure: the world comes in as `deps`.
 *
 *   deps = { height(x, z), open(x, z), depth(x, z), clear(ax, ay, az, bx, by, bz), ring(x, z), sea, rand? }
 *   const M = new Mover(deps); M.stand(spawn, species) -> animal | null; M.step(dt, { x, z, y }); M.scare(point, r)
 *   M.onLeg(animal, ax, ay, az, bx, by, bz)   every leg as it is taken, and every flown metre (the rows log it)
 */
const TAU = Math.PI * 2;
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const turn = (a, to, max) => { const d = wrap(to - a); return a + (Math.abs(d) < max ? d : Math.sign(d) * max); };
export const FLY_STEP = 1;      // metres of flight between logged segments
export const FLY_CLEAR = 5;     // a circle's least height over the ground under it (gull); the shearwater's own `height` is lower

export class Mover {
  constructor(deps) {
    this.d = deps;
    this.R = deps.rand || Math.random;
    this.list = [];
    this.onLeg = null;
    this.stats = { legs: 0, refused: 0, stood: 0, notStood: 0, scared: 0 };
  }

  get animals() { return this.list; }

  /** A leg's whole length open, dry, out of the rings, and with nothing solid across it. */
  legOpen(ax, az, bx, bz) {
    const D = this.d, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 0.25));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (!D.open(x, z) || D.ring(x, z) || D.depth(x, z) > 0.03) return false;
    }
    const m = Math.max(1, Math.ceil(L / 1.5));
    for (let i = 0; i < m; i++) {
      const x0 = ax + (bx - ax) * (i / m), z0 = az + (bz - az) * (i / m), x1 = ax + (bx - ax) * ((i + 1) / m), z1 = az + (bz - az) * ((i + 1) / m);
      if (!D.clear(x0, D.height(x0, z0) + 0.25, z0, x1, D.height(x1, z1) + 0.25, z1)) return false;
    }
    return true;
  }

  /** Stand a spawn's animal, or null when there is no open ground (or clear air) for it. */
  stand(s, sp) {
    const D = this.d, a = {
      id: s.id, species: s.species, sp, home: { x: s.x, z: s.z }, x: s.x, y: 0, z: s.z, heading: s.heading ?? this.R() * TAU, pitch: 0, roll: 0,
      state: 'idle', t: this.R() * 3, clip: 'idle', ct: this.R(), prev: null, pt: 0, blend: 1, speed: 0, rate: 1, tx: s.x, tz: s.z, hp: sp.hp, alive: true, dead: false, deadT: 0,
      vx: 0, vy: 0, vz: 0, phase: this.R() * TAU, dir: this.R() < 0.5 ? 1 : -1, flap: 0, lx: s.x, ly: 0, lz: s.z, ground: true,
    };
    if (sp.moves === 'ambient') { a.y = s.y ?? D.height(s.x, s.z); a.pitch = s.pitch || 0; a.roll = s.roll || 0; this._in(a); return a; }
    if (sp.moves === 'walk') {
      if (!D.open(a.x, a.z) || D.ring(a.x, a.z) || D.depth(a.x, a.z) > 0.03) {
        let ok = false;   // the nearest open ground within 5 m
        for (let r = 1; r <= 5 && !ok; r++) for (let k = 0; k < 8 && !ok; k++) { const x = s.x + Math.cos(k * 0.785) * r, z = s.z + Math.sin(k * 0.785) * r; if (D.open(x, z) && !D.ring(x, z) && D.depth(x, z) <= 0.03) { a.x = a.home.x = x; a.z = a.home.z = z; ok = true; } }
        if (!ok) { this.stats.notStood++; return null; }
      }
      a.y = D.height(a.x, a.z); this._in(a); return a;
    }
    // a bird: a clear circle round its home
    const [c0, c1] = sp.circle, [h0, h1] = sp.height;
    for (let k = 0; k < 6; k++) {
      const r = c0 + (c1 - c0) * this.R(), h = h0 + (h1 - h0) * this.R() + (k > 3 ? 4 : 0), cy = this._circle(s.x, s.z, r, h, sp);
      if (cy == null) continue;
      a.cr = r; a.ch = cy; a.state = 'fly'; a.ground = false; a.clip = 'glide';
      this._carrot(a, a); a.lx = a.x; a.ly = a.y; a.lz = a.z; a.heading = a.phase + (a.dir > 0 ? Math.PI : 0); a.t = 4 + this.R() * 6;
      this._in(a); return a;
    }
    this.stats.notStood++;
    return null;
  }

  _in(a) { this.list.push(a); this.stats.stood++; }
  drop(a) { const i = this.list.indexOf(a); if (i >= 0) this.list.splice(i, 1); }

  /** The height to fly a circle at: `h` over the highest ground under it; null when something solid stands across it. */
  _circle(x, z, r, h, sp) {
    const D = this.d, n = 24; let hi = D.sea;
    const bob = sp.lands ? 1.2 : 1.4;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; for (const k of [0.8, 1, 1.15]) hi = Math.max(hi, D.height(x + Math.cos(a) * r * k, z + Math.sin(a) * r * k)); }
    const y = hi + h;
    if (hi > D.sea + 30) return null;
    for (const dy of [-bob - 0.6, 0, bob + 0.6]) for (const k of [0.85, 1, 1.15]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, q = r * k;
      if (!D.clear(x + Math.cos(a) * q, y + dy, z + Math.sin(a) * q, x + Math.cos(b) * q, y + dy, z + Math.sin(b) * q)) return null;
    }
    return y;
  }

  /** The point of a bird's circle at its phase. */
  _carrot(a, out) {
    const bob = a.sp.lands ? 1.2 : 1.4;
    out.x = a.home.x + Math.cos(a.phase) * a.cr; out.z = a.home.z + Math.sin(a.phase) * a.cr; out.y = a.ch + Math.sin(a.phase * 2) * bob;
    return out;
  }

  play(a, clip, rate = 1) {
    a.rate = rate;
    if (a.clip === clip) return;
    a.prev = a.clip; a.pt = a.ct; a.blend = 0; a.clip = clip; a.ct = 0;
  }

  /** Startle what is near a point. Returns how many took fright. */
  scare(p, r = null) {
    let n = 0;
    for (const a of this.list) {
      if (!a.alive || a.sp.moves === 'ambient') continue;
      const R = r ?? a.sp.scareM;
      if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 > R * R) continue;
      if (a.sp.moves === 'fly') { if (a.ground && a.state !== 'up') { this._up(a, p); n++; } continue; }
      if (a.state === 'run') continue;
      if (this._flee(a, p)) n++;
    }
    this.stats.scared += n;
    return n;
  }

  _flee(a, p) {
    const away = Math.atan2(a.z - p.z, a.x - p.x), [d0, d1] = a.sp.fleeM;
    for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) for (const k of [1, 0.45]) {
      const q = away + off + (this.R() - 0.5) * 0.3, L = (d0 + (d1 - d0) * this.R()) * k, x = a.x + Math.cos(q) * L, z = a.z + Math.sin(q) * L;
      if (Math.hypot(x - a.home.x, z - a.home.z) > a.sp.homeM + d1) continue;
      if (this.legOpen(a.x, a.z, x, z)) { this._go(a, x, z, 'run'); a.from = { x: p.x, z: p.z }; return true; }
    }
    this.stats.refused++;
    return false;
  }

  _go(a, x, z, state) {
    a.tx = x; a.tz = z; a.state = state; this.stats.legs++;
    this.onLeg?.(a, a.x, a.y, a.z, x, this.d.height(x, z), z);
    const v = state === 'run' ? a.sp.run : a.sp.walk;
    a.speed = v; this.play(a, state === 'run' && a.sp.clips.includes('run') ? 'run' : 'walk', v / (state === 'run' ? a.sp.stride.run : a.sp.stride.walk));
  }

  _rest(a) {
    a.state = 'idle'; a.speed = 0; const [s0, s1] = a.sp.idleS; a.t = s0 + (s1 - s0) * this.R();
    this.play(a, a.sp.clips.includes('graze') && this.R() < 0.55 ? 'graze' : 'idle', 0);
  }

  _wander(a) {
    const g = a.ground && a.sp.moves === 'fly';
    for (let k = 0; k < 4; k++) {
      const q = this.R() * TAU, L = (g ? 0.5 : 0.8) + this.R() * (g ? 1.5 : 3.4), x = a.x + Math.cos(q) * L, z = a.z + Math.sin(q) * L;
      const hx = g ? a.px : a.home.x, hz = g ? a.pz : a.home.z;
      if (Math.hypot(x - hx, z - hz) > (g ? 4 : a.sp.homeM)) continue;
      if (this.legOpen(a.x, a.z, x, z)) { this._go(a, x, z, 'walk'); return; }
    }
    this._rest(a);
  }

  /* ---- birds */
/** Off the ground: straight up to the circle, at the side farthest from what startled it that is clear (else the way it came down). */
  _up(a, from = null) {
    const c = { x: 0, y: 0, z: 0 }, p0 = a.phase, y = this.d.height(a.x, a.z);
    const want = from ? Math.atan2(a.z - from.z, a.x - from.x) : a.heading; let best = null;
    for (let i = 0; i < 8 && best == null; i++) {
      a.phase = wrap(want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.6); this._carrot(a, c);
      if (Math.hypot(c.x - a.x, c.z - a.z) > 4 && this.d.clear(a.x, y + 0.4, a.z, c.x, c.y, c.z)) best = a.phase;
    }
    a.phase = best ?? a.upPhase ?? p0; this._carrot(a, c);
    a.state = 'up'; a.ground = false; this.play(a, 'fly'); a.speed = 3; a.t = 0; a.y = y; a.tx = c.x; a.ty = c.y; a.tz = c.z;
    a.lx = a.x; a.ly = a.y; a.lz = a.z;
    this.onLeg?.(a, a.x, a.y, a.z, c.x, c.y, c.z);
  }

  /** Does a flown line dip into the ground on its way (its last 2 m are the landing)? */
  legHits(ax, ay, az, bx, by, bz) {
    const L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(L);
    for (let i = 1; i < n - 2; i++) { const t = i / n; if (ay + (by - ay) * t < this.d.height(ax + (bx - ax) * t, az + (bz - az) * t) + 0.3) return true; }
    return false;
  }

  _tryLand(a) {
    const D = this.d;
    for (let k = 0; k < 4; k++) {
      const q = this.R() * TAU, r = this.R() * a.cr * 0.8, x = a.home.x + Math.cos(q) * r, z = a.home.z + Math.sin(q) * r;
      if (D.depth(x, z) > 0.03 || D.ring(x, z)) continue;
      let ok = true;
      for (let i = 0; i < 8 && ok; i++) if (!D.open(x + Math.cos(i * 0.785) * 3, z + Math.sin(i * 0.785) * 3)) ok = false;
      if (!ok || !D.open(x, z)) continue;
      const y = D.height(x, z);
      // both ways have to be clear: down from here, and up to the circle's near side from there
      if (!D.clear(a.x, a.y, a.z, x, y + 0.4, z) || this.legHits(a.x, a.y, a.z, x, y + 0.4, z)) continue;
      a.state = 'down'; a.tx = x; a.tz = z; a.ty = y; a.upPhase = a.phase; a.px = x; a.pz = z; this.play(a, 'glide');
      this.onLeg?.(a, a.x, a.y, a.z, x, y + 0.4, z);
      return true;
    }
    return false;
  }

  /** Fly toward a point at `v`, turning at most `w` rad/s; banked by the turn, pitched by the climb. Returns the distance left. */
  _seek(a, dt, tx, ty, tz, v, w) {
    const dx = tx - a.x, dy = ty - a.y, dz = tz - a.z, L = Math.hypot(dx, dy, dz) || 1e-6, flat = Math.hypot(dx, dz);
    const h0 = a.heading, want = flat > 0.05 ? Math.atan2(dx, dz) : a.heading;
    a.heading = turn(a.heading, want, w * dt);
    a.speed += (v - a.speed) * Math.min(1, dt * 1.5);
    // along the checked line itself: the body turns onto it, slower until it faces it
    const off = Math.abs(wrap(want - a.heading)), s = Math.min(a.speed * dt * (off > 1 ? 0.3 : 1), L);
    a.x += (dx / L) * s; a.y += (dy / L) * s; a.z += (dz / L) * s;
    const rate = wrap(a.heading - h0) / Math.max(dt, 1e-4);
    a.roll += (Math.max(-0.95, Math.min(0.95, -rate * 0.6)) - a.roll) * Math.min(1, dt * 3);
    a.pitch += (Math.max(-0.5, Math.min(0.5, -Math.asin(dy / L) * 0.7)) - a.pitch) * Math.min(1, dt * 3);
    return L - s;
  }

  _flyLog(a) {
    if ((a.x - a.lx) ** 2 + (a.y - a.ly) ** 2 + (a.z - a.lz) ** 2 < FLY_STEP * FLY_STEP) return;
    this.onLeg?.(a, a.lx, a.ly, a.lz, a.x, a.y, a.z);
    a.lx = a.x; a.ly = a.y; a.lz = a.z;
  }

  _bird(a, dt, her) {
    const sp = a.sp;
    if (a.ground) { this._walker(a, dt, her); if (a.ground) { a.stay -= dt; if (a.stay < 0) this._up(a); } return; }
    if (a.state === 'fly') {
      a.phase = wrap(a.phase + (a.dir * sp.air * dt) / a.cr);
      const ox = a.x, oz = a.z, oy = a.y, h0 = a.heading;
      this._carrot(a, a);
      const vx = a.x - ox, vz = a.z - oz;
      if (vx * vx + vz * vz > 1e-9) a.heading = turn(a.heading, Math.atan2(vx, vz), 3 * dt);
      const rate = wrap(a.heading - h0) / Math.max(dt, 1e-4);
      a.roll += (-rate * (sp.lands ? 0.9 : 1.7) - a.roll) * Math.min(1, dt * 2);
      a.pitch += (-((a.y - oy) / Math.max(dt, 1e-4) / sp.air) * 1.1 - a.pitch) * Math.min(1, dt * 3);
      a.speed = sp.air;
      a.t -= dt;
      if (a.t < 0) {
        const flap = a.clip === 'glide'; this.play(a, flap ? 'fly' : 'glide', 1);
        a.t = flap ? (sp.lands ? 2 : 1) + this.R() * 2.5 : (sp.lands ? 3 : 5) + this.R() * 6;
        if (sp.lands && !flap && this.R() < 0.22 && (!her || (her.x - a.home.x) ** 2 + (her.z - a.home.z) ** 2 > (a.cr + sp.scareM + 4) ** 2)) this._tryLand(a);
      }
    } else if (a.state === 'down') {
      const L = Math.hypot(a.tx - a.x, a.tz - a.z), left = this._seek(a, dt, a.tx, a.ty, a.tz, L > 10 ? 8 : Math.max(1.6, L * 0.8), 2.4);
      if (L < 6) this.play(a, 'fly', 1.3);
      if (left < 0.06) { a.y = this.d.height(a.x, a.z); a.ground = true; a.roll = 0; a.pitch = 0; a.stay = 12 + this.R() * 25; a.px = a.x; a.pz = a.z; this._rest(a); }
    } else if (a.state === 'up') {
      a.t += dt;
      if (this._seek(a, dt, a.tx, a.ty, a.tz, sp.air, 3.5) < 0.3) { a.dir = Math.cos(a.heading - Math.atan2(-Math.sin(a.phase), Math.cos(a.phase))) > 0 ? 1 : -1; a.state = 'fly'; a.t = 2; }
    }
    this._flyLog(a);
  }

  /* ---- ground */
  _walker(a, dt, her) {
    const D = this.d;
    if (her && a.alive) {
      const d2 = (a.x - her.x) ** 2 + (a.z - her.z) ** 2, R = a.sp.scareM * (her.quiet ? 0.45 : 1);
      if (d2 < R * R) {
        if (a.sp.moves === 'fly') { this._up(a, her); this.stats.scared++; return; }
        if (a.state !== 'run') { if (this._flee(a, her)) this.stats.scared++; else if (a.state === 'walk') this._rest(a); }
      }
    }
    if (a.state === 'idle') { a.t -= dt; if (a.t < 0) this._wander(a); } else {
      const dx = a.tx - a.x, dz = a.tz - a.z, L = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
      a.heading = turn(a.heading, want, (a.state === 'run' ? 12 : 4) * dt);
      const off = Math.abs(wrap(want - a.heading)), v = a.speed * (off > 1.2 ? 0.25 : off > 0.5 ? 0.6 : 1), s = Math.min(L, v * dt);
      if (L > 1e-4) { a.x += (dx / L) * s; a.z += (dz / L) * s; }
      if (L - s < 0.02) {
        if (a.state === 'run' && her && (a.x - her.x) ** 2 + (a.z - her.z) ** 2 < (a.sp.scareM * 1.5) ** 2 && this._flee(a, her)) { /* on again */ } else this._rest(a);
      }
    }
    // stand on the ground, along the slope
    const h = a.sp.half, sx = Math.sin(a.heading), sz = Math.cos(a.heading), y = D.height(a.x, a.z);
    const f = D.height(a.x + sx * h, a.z + sz * h), b = D.height(a.x - sx * h, a.z - sz * h), l = D.height(a.x + sz * h, a.z - sx * h), r = D.height(a.x - sz * h, a.z + sx * h), k = Math.min(1, dt * 10);
    a.y = a.ground && a.sp.moves === 'fly' ? y : (f + b) / 2 * 0.5 + y * 0.5;
    const pw = a.sp.moves === 'fly' ? 0 : -Math.atan2(f - b, 2 * h), rw = a.sp.moves === 'fly' ? 0 : Math.atan2(l - r, 2 * h) * (a.sp.id === 'giant-lizard' ? 1 : 0.6);
    a.pitch += (pw - a.pitch) * k; a.roll += (rw - a.roll) * k;
  }

  /** Dead on its feet, or out of the air: it falls, then lies. */
  kill(a) {
    if (!a.alive || a.sp.moves === 'ambient') return false;
    a.alive = false; a.deadT = 0;
    if (!a.ground) { a.state = 'fall'; a.vy = 0; a.vx = Math.sin(a.heading) * a.speed * 0.5; a.vz = Math.cos(a.heading) * a.speed * 0.5; } else { a.state = 'dead'; a.dead = true; }
    this.play(a, 'death', 1);
    return true;
  }

  step(dt, her = null) {
    for (const a of this.list) {
      const c = a.sp.clipInfo?.[a.clip];
      if (a.sp.moves === 'ambient') { a.t -= dt; if (a.t < 0) { a.t = a.sp.idleS[0] + this.R() * (a.sp.idleS[1] - a.sp.idleS[0]); this.play(a, a.clip === 'idle' && this.R() < 0.4 ? 'walk' : 'idle', 0); } } else if (a.state === 'fall') {
        a.vy -= 9.8 * dt; const x = a.x + a.vx * dt, z = a.z + a.vz * dt, g = Math.max(this.d.height(x, z), this.d.sea);
        a.x = x; a.z = z; a.y += a.vy * dt; a.roll += dt * 3; a.pitch *= 1 - Math.min(1, dt);
        if (a.y <= g) { a.y = g; a.roll = 0; a.pitch = 0; a.state = 'dead'; a.dead = true; a.ground = true; }
      } else if (a.state === 'dead') { a.deadT += dt; a.roll += (0 - a.roll) * Math.min(1, dt * 6); } else if (a.sp.moves === 'fly') this._bird(a, dt, her); else this._walker(a, dt, her);
      // clips: cycles a second (a gait's rate is its speed over its stride; the rest play at their own length)
      const s = c?.s || 1, loop = c ? c.loop : true, gait = a.clip === 'walk' || a.clip === 'run';
      a.ct += dt * (gait && a.sp.moves !== 'ambient' ? a.rate : (a.clip === 'fly' && a.rate > 1 ? a.rate : 1) / s);
      a.ct = loop ? a.ct % 1 : Math.min(1, a.ct);
      if (a.blend < 1) a.blend = Math.min(1, a.blend + dt / (a.clip === 'death' ? 0.1 : 0.22));
    }
  }
}
