/**
 * CALIMA — MISTFOLD'S GROUND WORKS (settlements, Milestone 4 wave 2 look, the finish round). Original work. Built into
 * the town piece (./town.mjs), so they cost no draw of their own:
 *
 *   CUT TERRACES  a hut on the cliff edge is lowered into a level cut in the hill (src/world/settlements/
 *             mistfold-ground.js SUNK; the island recipe's ground takes the cut): hut 3, 1 m. Round the cut, a drystone
 *             retaining wall holds the hill back; in front of the door, stone steps go up to the street. So it stands
 *             on 1 m less stone footing from the sea side (Dec 6 final check: "a 2 m stone base like a short tower").
 *             Huts 1 and 2 are not lowered: their doors open onto the street's deck (see mistfold-ground.js).
 *   PATHS     the grey decks round the town (src/world/settlements/mistfold-paths.js) as real paths: trodden earth,
 *             worn lighter in the middle, grass at the edges, flat stones in it, an edge of earth and stones down to
 *             the slope where the path stands over it.
 *   BASKETS   each basket's cable as wire rope (a 3.5 cm track cable and the 2 cm hauling rope under it), a timber
 *             A-frame with a bronze wheel at each end on a stone landing, the trolley on the cable, its hanger, and the
 *             car: wicker and cane, open at the top.
 *
 * Engine frame (x east, z = minus north), metres. Everything here is in world coordinates; town.mjs moves it to the
 * town's origin.
 */
import { THREE, KitBucket, KIND, M, PAL, stoneGeo, flagGeo, stoneShade, seatOnGround, seatedFlag, flagRim, rng, rod, vnoise3, fbm3 } from './kit.mjs';
import { heightAt } from '../../../../../src/world/island/recipe.js';
import { CUT, cutRadius } from '../../../../../src/world/settlements/mistfold-ground.js';
import { TERRACE, HUT_KIT, FOLD_LOOK, builtGround } from '../../../../../src/world/settlements/mistfold-huts.js';
import { drystoneRing } from './hut.mjs';
import { basket as wovenBasket } from './life.mjs';
import { MISTFOLD_PATHS, PATH_HALF_M } from '../../../../../src/world/settlements/mistfold-paths.js';
import { BASKETS, cableAt, CAR, CAR_DROP_M, TROLLEY, hangerOf } from '../../../../../src/world/settlements/mistfold-baskets.js';
import { WINCHES } from '../../../../../src/world/sites/fogharp-layout.js';

/**
 * (M4 w8 eye round: "a green ground triangle pokes through the trough", F73-trough) Where a path runs over a Harp winch's
 * pad or the Harp's trough (harp.mjs), the built stone is the path there: the strip leaves out its triangles over them.
 * Each place is a box in its own frame: centre, the axis it runs along, and half sizes (m).
 */
const BUILT_OVER = (() => {
  const out = WINCHES.map((w) => ({ x: w.x, z: w.z, ux: Math.cos(w.heading), uz: -Math.sin(w.heading), hu: 1.5, hv: 1.5 }));
  const w3 = WINCHES[2], h = w3.heading;
  out.push({ x: w3.x + Math.sin(h) * 3.4, z: w3.z + Math.cos(h) * 3.4, ux: Math.cos(h), uz: -Math.sin(h), hu: 2.75, hv: 0.7 });
  return out;
})();
// (M4 w8 eye round, film at 49e564fc: two ways up run straight through the goat fold, and their built path showed
// inside its wall as a tilted brown plane with green edges across the goats' floor) the fold's ring: no path in it
const builtOver = (x, z) => Math.hypot(x - FOLD_LOOK.x, z - FOLD_LOOK.z) < FOLD_LOOK.r + 0.1
  || BUILT_OVER.some((b) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.ux + dz * b.uz) < b.hu && Math.abs(-dx * b.uz + dz * b.ux) < b.hv; });
const overBuilt = (a, b, c) => builtOver((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3);

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C = (h) => new THREE.Color(h);

/* ------------------------------------------------------------------ the cut terraces */
/**
 * The retaining wall round a sunk hut's cut (src/world/settlements/mistfold-ground.js): coursed drystone round the cut's
 * outline wherever the hill outside stands over the cut's floor, from a foot under the floor up to the hill's edge,
 * its face turned in to the hut and leaning back 10 %, each course offset half a stone from the one under it; open in
 * front of the door, where the steps go up. Returns the wall's tallest height and the stones laid.
 */
export function cutWall(B, k) {
  const R = rng(7700 + Math.round(k.x * 7 - k.z));
  const outside = (a) => { const r = cutRadius(k, a) + 0.2; return heightAt(k.x + Math.sin(a) * r, k.z + Math.cos(a) * r); };
  const gapHalf = CUT.doorHalf / ((CUT.wallR + CUT.apron) * k.s + CUT.door);
  let tallest = 0, laid = 0;
  const top = Math.max(...Array.from({ length: 72 }, (_, i) => outside((i / 72) * Math.PI * 2)));
  for (let y = k.y - 0.18, row = 0; y < top; row++) {
    const ch = 0.22 + 0.1 * R();
    for (let a = (row % 2) * 0.09 + R() * 0.03; a < Math.PI * 2; ) {
      const rc = cutRadius(k, a), len = 0.45 + 0.35 * R(), da = len / rc, am = a + da / 2;
      a += da;
      const off = Math.atan2(Math.sin(am - k.yaw), Math.cos(am - k.yaw));
      if (Math.abs(off) < gapHalf) continue;                                // the steps' opening
      const hTop = outside(am);
      if (hTop - k.y < 0.1 || y > hTop - 0.03) continue;
      const hgt = Math.min(ch, hTop + 0.03 - y) - 0.02;
      if (hgt < 0.06) continue;
      const lean = (hTop - (y + hgt / 2)) * 0.1, rr = cutRadius(k, am) + 0.16 + lean;
      const sg = stoneGeo(len - 0.03, hgt, 0.36, laid * 1.37 + k.x, { pillow: 0.03, chamfer: 0.03, jag: 0.025 });
      B.put(KIND.stone, sg, { matrix: M(k.x + Math.sin(am) * rr, y + hgt / 2, k.z + Math.cos(am) * rr, am + Math.PI, 0.1), surf: 'bisque', tone: PAL.basalt[laid % PAL.basalt.length], wear: 0.5, colorFn: stoneShade(laid + 2000, 0.85) });
      sg.dispose();
      laid++;
      tallest = Math.max(tallest, hTop - k.y);
    }
    y += ch;
  }
  return { wall: tallest, stones: laid };
}

/**
 * The steps from a sunk hut's door up to the street: big dressed stones, each 0.24-0.3 m on from the last, from the
 * cut's floor up to the hill's edge in front of the door. Returns the number of steps.
 */
export function cutSteps(B, k) {
  const R = rng(8100 + Math.round(k.x));
  const r0 = (CUT.wallR + 0.42) * k.s, r1 = cutRadius(k, k.yaw) + 0.15;
  const sy = Math.sin(k.yaw), cy = Math.cos(k.yaw);
  const hill = heightAt(k.x + sy * (r1 + 0.1), k.z + cy * (r1 + 0.1));
  const rise = hill - k.y;
  if (rise < 0.12) return 0;
  const n = Math.max(1, Math.round(rise / 0.18)), run = (r1 - r0) / n;
  for (let i = 1; i <= n; i++) {
    const topY = k.y + (rise * i) / n, rc = r0 + run * (i - 0.5);
    const bot = k.y - 0.15;
    const sg = stoneGeo(1.1 + 0.1 * R(), topY - bot, run + 0.06, k.x * 3 + i * 3.3, { pillow: 0.012, chamfer: 0.02, jag: 0.012 });
    B.put(KIND.stone, sg, { matrix: M(k.x + sy * rc, (topY + bot) / 2, k.z + cy * rc, k.yaw + (R() - 0.5) * 0.05), surf: 'bisque', tone: PAL.basaltDressed, wear: 0.35, colorFn: stoneShade(i + 2400, 1.05) });
    sg.dispose();
  }
  return n;
}

/**
 * A HUT'S TERRACES (src/world/settlements/mistfold-huts.js TERRACE): for each ledge, inner first, a drystone retaining
 * wall round the hut at the ledge's radius, from the ground in front of it (the next ledge down, or the hill) up to the
 * ledge, leaning back into the fill; then the ledge's turf, level, from the wall above it (or the hut) out over the
 * wall's head. A wall is laid only where it stands out of the ground, so on the uphill side, where the hill is over the
 * ledge, there is no wall and no ledge: each terrace is a crescent on the hut's low side. The last wall of a hut on the
 * cliff (huts 2 and 3) is rough rock footing: bigger, darker blocks, leaning back more. Built in world coordinates.
 * Returns { walls: [{ L, R, tallest, stones }], turf } (tallest: the wall's tallest face, m).
 */
export function terrace(B, h) {
  const R = rng(6100 + Math.round(h.x * 13 - h.z * 7));
  const out = { walls: [], turf: 0 };
  const T = h.terraces || [];
  const grass = [C(0x55703b), C(0x4c6534), C(0x5f7440), C(0x6b7445)];
  const earthC = C(PAL.earth);
  for (let k = 0; k < T.length; k++) {
    const t = T[k];
    // the ground in front of the wall's face: the next ledge down where it is built, or the hill
    const front = (a, r) => builtGround(h, h.x + Math.sin(a) * r, h.z + Math.cos(a) * r);
    const rock = t.last && t.drop > TERRACE.wall + 0.5;
    let tallest = 0, stones = 0;
    if (rock) {
      // the cliff under the last ledge is too steep to step down any further (huts 2 and 3): the ledge stands on the
      // cliff's own rock, a rough face leaning out a little from the ledge's edge down to the hill at every angle
      const NA = 48, NV = 6, cols = [];
      for (let i = 0; i <= NA; i++) {
        const a = (i / NA) * Math.PI * 2;
        let foot = t.L;
        for (let it = 0; it < 6; it++) foot = Math.min(t.L, heightAt(h.x + Math.sin(a) * (t.R + 0.25 * (t.L - foot) + 0.05), h.z + Math.cos(a) * (t.R + 0.25 * (t.L - foot) + 0.05)) - 0.1);
        cols.push({ a, foot, drop: t.L - foot });
      }
      const rows = [];
      for (let j = 0; j <= NV; j++) {
        const v = j / NV, row = [];
        for (const c of cols) {
          const y = t.L - 0.08 - v * Math.max(0, c.drop - 0.08), x0 = Math.sin(c.a), z0 = Math.cos(c.a);
          const bump = 0.28 * (fbm3(x0 * 2.3 + h.x, y * 0.9, z0 * 2.3, 3) - 0.5) + 0.1 * (vnoise3(x0 * 9, y * 3.1, z0 * 9) - 0.5);
          const r = t.R + 0.25 * (t.L - y) + bump * Math.min(1, c.drop);
          const n = vnoise3(x0 * 5 + 3, y * 1.7, z0 * 5);
          const col = C(PAL.basalt[1]).lerp(C(PAL.basalt[4]), n).lerp(C(0x3c4a2c), Math.max(0, fbm3(x0 * 3, y * 0.6 + 7, z0 * 3, 2) - 0.45) * 1.4);
          if (j === 0) col.lerp(C(PAL.earth), 0.5);   // the fill's earth under the turf's edge
          row.push({ x: h.x + x0 * r, y, z: h.z + z0 * r, c: col, flat: c.drop < 0.12 });
        }
        rows.push(row);
      }
      // the face looks outward: rows run from the ledge down, so wind them the other way round
      putGrid(B, KIND.stone, rows.reverse(), 'bisque', (p, q, r) => p.flat && q.flat && r.flat);
      tallest = Math.max(...cols.map((c) => c.drop));
    } else {
      const rAt = (y) => t.R + TERRACE.batter * Math.max(0, t.L - y);
      let lo = Infinity;
      for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; lo = Math.min(lo, front(a, rAt(t.L - TERRACE.wall) + 0.15)); }
      const keep = (a, ha, yb, yt, r) => {
        let g = Infinity;
        for (const f of [-1, 0, 1]) g = Math.min(g, front(a + f * ha, r + 0.12));
        if (yt <= g - 0.12) return false;
        tallest = Math.max(tallest, t.L - g);
        stones++;
        return true;
      };
      const W = new KitBucket('terrace');
      // bigger stones than the huts' walls (a field wall, not a house), so a terrace costs few triangles
      drystoneRing(W, R, { y0: lo - 0.3, y1: t.L - 0.03, rAt, depth: 0.46, len: [0.7, 1.4], courseH: [0.32, 0.48], seed: 400 + k * 31 + Math.round(h.x), tone: 0.9, keep });
      // the stones were built about (0, 0, 0): move them to the hut's middle
      for (let i = 0; i < W.pos.length; i += 3) { W.pos[i] += h.x; W.pos[i + 2] += h.z; }
      B.pos.push(...W.pos); B.nor.push(...W.nor); B.col.push(...W.col); B.uv.push(...W.uv); B.labels.push(...W.labels);
    }
    out.walls.push({ L: t.L, R: t.R, tallest: Math.round(tallest * 100) / 100, stones, rock });
    // the ledge's turf: level at L, from the wall above it (or under the hut's wall) out over this wall's head;
    // a cell is left out where the hill stands over it (the hill's own ground is drawn there)
    const rIn = k === 0 ? HUT_KIT.r * h.s - 0.25 : T[k - 1].R - 0.05, rOut = t.R + 0.1;
    const NA = 40, NR = 3, rows = [];   // (40 round, not 60: smooth-shaded, the ledge's edge still reads round; R-M4-15)
    for (let j = 0; j <= NR; j++) {
      const rr = rIn + ((rOut - rIn) * j) / NR, row = [];
      for (let i = 0; i <= NA; i++) {
        const a = (i / NA) * Math.PI * 2, x = h.x + Math.sin(a) * rr, z = h.z + Math.cos(a) * rr;
        const n1 = fbm3(x * 0.7, t.L * 0.3, z * 0.7, 2), n2 = vnoise3(x * 3.1, 1.3, z * 3.1);
        const c = grass[0].clone().lerp(grass[1], n1).lerp(grass[3], Math.max(0, n2 - 0.6) * 1.2);
        if (j === NR) c.lerp(earthC, 0.35);   // the worn edge over the wall's head
        const y = t.L + 0.02 * (n2 - 0.5) - (j === NR ? 0.04 : 0);
        row.push({ x, y, z, c, buried: heightAt(x, z) > t.L + 0.03 });
      }
      rows.push(row);
    }
    out.turf += putGrid(B, KIND.sod, rows, 'rubber', (a, b, c) => a.buried && b.buried && c.buried);
  }
  return out;
}

/** A grid of rows (each a list of { x, y, z, c }) as one smooth-shaded piece of `kind`, its own colours kept. */
function putGrid(B, kind, rows, surf = 'rubber', skip = null) {
  const W = rows[0].length;
  const pos = [], idx = [], col = [];
  const vtx = (k) => rows[Math.floor(k / W)][k % W];
  for (const row of rows) for (const v of row) pos.push(v.x, v.y, v.z);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    const a = j * W + i, b = j * W + i + 1, c = (j + 1) * W + i + 1, d = (j + 1) * W + i;
    for (const tri of [[a, b, c], [a, c, d]]) {
      if (skip && skip(vtx(tri[0]), vtx(tri[1]), vtx(tri[2]))) continue;
      for (const k of tri) { idx.push(k); const v = vtx(k); col.push(v.c.r, v.c.g, v.c.b); }
    }
  }
  if (!idx.length) return 0;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n0 = B.pos.length / 3;
  B.put(kind, g, { surf, tone: 0xffffff, wear: 0, colorFn: () => 1 });
  for (let i = 0; i < col.length / 3; i++) { B.col[(n0 + i) * 3] = col[i * 3]; B.col[(n0 + i) * 3 + 1] = col[i * 3 + 1]; B.col[(n0 + i) * 3 + 2] = col[i * 3 + 2]; }
  g.dispose();
  return idx.length / 3;
}

/* ------------------------------------------------------------------ the paths */
/**
 * The built paths: on each deck piece, a strip at the deck's height (flat across, as the deck), trodden earth worn
 * lighter in its middle with grass at its edges, flat stones bedded in it, and on each side an edge of earth and
 * stones going down to the slope wherever the path stands over it. Returns the number of stones laid.
 */
// (M4 w8 eye round: five across, not seven, so the town's ground layer fits R-M4-15's 60,000 with the town; the camber
// still shows)
const ACROSS = [-1, -0.62, 0, 0.62, 1];
/** A point on path piece s at t along it (0..1) and o across it (-1..1 of its half width): the deck's line + 0.08 m. */
const pathTop = (s, t, o) => {
  const ax = s.a[0], az = s.a[2], bx = s.b[0], bz = s.b[2], L = Math.hypot(bx - ax, bz - az) || 1;
  const nx = -(bz - az) / L, nz = (bx - ax) / L;
  const x = ax + (bx - ax) * t + nx * o * PATH_HALF_M, z = az + (bz - az) * t + nz * o * PATH_HALF_M;
  return { x, z, y: s.a[1] + (s.b[1] - s.a[1]) * t + 0.08, nx, nz };
};
/** The rows of a path piece's strip (t of each row) and the strip's height at (t, o) on a node. */
const stripRows = (s) => {
  const L = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
  const n = Math.max(1, Math.ceil(L / 1.3));
  return { L, n, t: (k) => -0.15 / L + (k / n) * (1 + 0.3 / L) };
};
const stripY = (s, t, o) => {
  const p = pathTop(s, t, o);
  return p.y - 0.035 * (1 - o * o) + 0.02 * (vnoise3(p.x * 2, 1, p.z * 2) - 0.5);
};

/**
 * The path strips' top at (x, z): the highest strip over that point, read between its nodes as the drawn strip is
 * (-Infinity where no strip is). (M4 w8, Dec 7: "small dark triangle chips on the path near Tavo", F77: a flag laid at
 * one strip's height poked through a neighbouring piece's strip, or a door flag on the hill through the street's strip,
 * as dark corners. Every flag is now seated on this.)
 */
export function pathSurfaceAt(x, z) {
  let best = -Infinity;
  for (const s of MISTFOLD_PATHS) {
    const ax = s.a[0], az = s.a[2], dx = s.b[0] - ax, dz = s.b[2] - az, L2 = dx * dx + dz * dz;
    if (L2 <= 0) continue;
    const Lp = Math.sqrt(L2);
    const t = ((x - ax) * dx + (z - az) * dz) / L2;
    const o = ((x - ax) * (-dz / Lp) + (z - az) * (dx / Lp)) / PATH_HALF_M;
    const R = stripRows(s);
    if (t < R.t(0) || t > R.t(R.n) || o < -1 || o > 1) continue;
    const f = (t - R.t(0)) / (R.t(1) - R.t(0)), k = Math.min(R.n - 1, Math.floor(f)), ft = f - k;
    let c = 0;
    while (c < ACROSS.length - 2 && o > ACROSS[c + 1]) c++;
    const fo = (o - ACROSS[c]) / (ACROSS[c + 1] - ACROSS[c]);
    const t0 = R.t(k), t1 = R.t(k + 1);
    const y00 = stripY(s, t0, ACROSS[c]), y01 = stripY(s, t0, ACROSS[c + 1]), y10 = stripY(s, t1, ACROSS[c]), y11 = stripY(s, t1, ACROSS[c + 1]);
    // the strip's two triangles per square (putGrid: a b c and a c d, a = (k, c), b = (k, c+1), c = (k+1, c+1), d = (k+1, c))
    const y = fo >= ft ? y00 + (y01 - y00) * fo + (y11 - y01) * ft : y00 + (y10 - y00) * ft + (y11 - y10) * fo;
    if (y > best) best = y;
  }
  return best;
}

export function paths(B) {
  const R = rng(4471);
  // (M4 w8 eye round: the path's grassy edges were the sod's yellower green, so each strip showed as a pale band on the
// island's darker grass, "a pale square patch" in F73-winch) the edges take the ground's own green
const earthLt = C(0x6e5c47), earth = C(PAL.earth), grass = C(0x415a37), grassDk = C(0x34482c);
  let stones = 0;
  const top = pathTop;
  const colourAt = (x, z, o) => {
    const n = vnoise3(x * 1.3, 0.7, z * 1.3), n2 = vnoise3(x * 4.1, 5.5, z * 4.1);
    const worn = 1 - smoothstep(0.35, 0.9, Math.abs(o) + 0.25 * (n - 0.5));
    const c = grass.clone().lerp(grassDk, n2 * 0.5).lerp(earth, smoothstep(0.55, 0.85, 1 - Math.abs(o)) * 0.9).lerp(earthLt, worn * 0.75);
    return c.multiplyScalar(0.9 + 0.2 * n2);
  };
  for (const s of MISTFOLD_PATHS) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
    // (eye round, Dec 6: rows 1.3 m apart, not 0.9: the strip is smooth along its line, and the town needs the
    // triangles for the worn ground and the things by the doors, R-M4-15)
    const n = Math.max(1, Math.ceil(L / 1.3));
    // the strip, a little past each end so the pieces overlap at their corners
    const rows = [];
    for (let k = 0; k <= n; k++) {
      const t = -0.15 / L + (k / n) * (1 + 0.3 / L);
      const row = [];
      for (const o of ACROSS) {
        const p = top(s, t, o);
        // a soft camber: the middle a few cm lower (worn), the edges grown over
        const y = stripY(s, t, o);
        row.push({ x: p.x, y, z: p.z, c: colourAt(p.x, p.z, o) });
      }
      rows.push(row);
    }
    putGrid(B, KIND.earth, rows, 'rubber', overBuilt);
    // the edges down to the slope: earth with stones in it, where the strip stands over the ground
    for (const side of [-1, 1]) {
      const erow = [], brow = [];
      for (let k = 0; k <= n; k++) {
        const t = -0.15 / L + (k / n) * (1 + 0.3 / L);
        const p = top(s, t, side);
        const ex = p.x + p.nx * side * 0.25, ez = p.z + p.nz * side * 0.25;
        const g = heightAt(ex, ez);
        const c = earth.clone().multiplyScalar(0.75 + 0.3 * vnoise3(p.x * 3, p.y * 3, p.z * 3));
        erow.push({ x: p.x, y: p.y - 0.01, z: p.z, c: colourAt(p.x, p.z, side) });
        brow.push({ x: ex, y: Math.min(p.y - 0.12, g - 0.15), z: ez, c });
      }
      putGrid(B, KIND.earth, side > 0 ? [erow, brow] : [brow, erow], 'rubber', overBuilt);
    }
    // flat stones bedded in the path, one every 1.2-2 m, here and there two: rounded flags set almost flush (1.5 cm
    // proud), trodden and dusty (wave 6 F77: angular slabs of dark mossy basalt read as dark shards on the ground)
    // (eye round, Dec 6: one every 1.9-3.0 m, so the rounder flags fit the town's 60,000 triangles)
    // (M4 w8 eye round: "pale, flat, hard-edged flagstones lie on the path like paper") each stone is SET IN the path:
    // its top 3 cm proud and a little domed, a rim of packed dark soil round it going 2.5 cm under the strip, so it
    // shows its thickness and no paper edge; darker tones, nearer the trodden earth; a little fewer of them (one every
    // 2.4-3.8 m) and six-sided, which pays for the town's ground layer (R-M4-15)
    for (let d = R() * 2.4; d < L; d += 2.4 + R() * 1.4) {
      const t = d / L, o = (R() - 0.5) * 1.1;
      const p = top(s, t, o);
      const sz = 0.34 + 0.3 * R();
      if (builtOver(p.x, p.z)) { R(); R(); continue; }
      const surf = (wx, wz) => { const y = pathSurfaceAt(wx, wz); return Number.isFinite(y) ? y : p.y - 0.035; };
      // (M4 w8 fix round: "dark chips lie on the F77 path": dark grey tops and a near-black soil rim read as chips in
      // the low gold light) the stone's top is a dusty grey-brown a shade off the trodden earth, 2 cm proud, and its
      // rim is the path's own packed earth, only a little darker
      const sf = seatedFlag(sz, sz * (0.6 + 0.3 * R()), stones * 3.1 + 17, p.x, p.z, R() * Math.PI, surf, { sides: 6, proud: 0.02, sink: 0.025 });
      B.put(KIND.flag, sf, { surf: 'rubber', tone: [0x645b4e, 0x5f574a, 0x6a6053, 0x5b5347][stones & 3], wear: 0.3, colorFn: flagRim(stones + 900, 1.0, 0.72) });
      sf.dispose();
      stones++;
    }
  }
  return stones;
}

/* ------------------------------------------------------------------ the baskets */
/** A wire rope from a to b (Vector3s), radius r: the kit's cable (bronze with the rope's lay drawn by the shader). */
function wire(B, a, b, r, tone = PAL.bronzeDk) {
  rod(B, KIND.cable, a, b, r, r, { surf: 'bronze', tone, wear: 0.2, sides: 6 });
}

/**
 * Each basket: its two cables, an A-frame with a wheel and a hand winch at each end on a stone landing, the trolley,
 * its hanger, and the wicker car. Returns the landings' places (so the grey stand-ins there can be hidden).
 */
export function baskets(B) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const R = rng(6131);
  for (const bk of BASKETS) {
    const A = cableAt(bk, 0), Bp = cableAt(bk, 1);
    const dx = Bp.x - A.x, dz = Bp.z - A.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, px = -uz, pz = ux;
    // the track cable, and the hauling rope 0.35 m under it (the endless loop's return run)
    wire(B, V(A.x, A.y, A.z), V(Bp.x, Bp.y, Bp.z), 0.0175);
    wire(B, V(A.x, A.y - 0.35, A.z), V(Bp.x, Bp.y - 0.35, Bp.z), 0.01, PAL.rope);
    for (const [e, c, out] of [[bk.a, A, -1], [bk.b, Bp, 1]]) {
      // the landing: big flat stones set in the ground
      // (M4 w8 eye round: "a pale square patch lies by the basin": each was a level slab, half sunk and half standing
      // off the slope) each follows the slope now, set in with a dark soil rim (kit.mjs seatedFlag), darker
      for (let k = 0; k < 5; k++) {
        const ox = (R() - 0.5) * 2.2, oz = (R() - 0.5) * 2.2;
        const x = e.x + ux * ox + px * oz, z = e.z + uz * ox + pz * oz;
        const sf = seatedFlag(0.9 + 0.4 * R(), 0.7 + 0.3 * R(), k * 4.3 + e.x, x, z, R() * Math.PI, heightAt, { sides: 7, proud: 0.04, sink: 0.03 });
        B.put(KIND.flag, sf, { surf: 'rubber', tone: [0x4a443b, 0x464037, 0x514a40, 0x413b34][k & 3], wear: 0.3, colorFn: flagRim(k + 1300, 0.9) });
        sf.dispose();
      }
      // the A-frame astride the cable, 0.5 m back from the landing's middle: two laurel legs each side, a cross beam
      const bx = e.x + ux * out * 0.5, bz = e.z + uz * out * 0.5, topY = c.y + 0.45;
      for (const sd of [-1, 1]) {
        const foot = V(bx + px * sd * 0.9, heightAt(bx + px * sd * 0.9, bz + pz * sd * 0.9) - 0.3, bz + pz * sd * 0.9);
        rod(B, KIND.timber, foot, V(bx + px * sd * 0.25, topY, bz + pz * sd * 0.25), 0.09, 0.07, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.5, sides: 7 });
      }
      rod(B, KIND.timber, V(bx - px * 0.45, topY - 0.05, bz - pz * 0.45), V(bx + px * 0.45, topY - 0.05, bz + pz * 0.45), 0.07, 0.07, { surf: 'bisque', tone: PAL.laurel, wear: 0.5, sides: 6 });
      // the wheel the cable runs over: a bronze disc on the beam's underside
      const wg = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14);
      wg.rotateZ(Math.PI / 2);
      B.put(KIND.bronze, wg, { matrix: M(bx, c.y + 0.2, bz, Math.atan2(px, pz)), surf: 'bronze', tone: PAL.bronze, wear: 0.4 });
      wg.dispose();
      // the hand winch on the landing's far side: a drum between two posts, a crank
      const wx = e.x - ux * out * 1.1, wz = e.z - uz * out * 1.1, wy = heightAt(wx, wz);
      for (const sd of [-1, 1]) rod(B, KIND.timber, V(wx + px * sd * 0.45, wy - 0.3, wz + pz * sd * 0.45), V(wx + px * sd * 0.45, wy + 0.95, wz + pz * sd * 0.45), 0.07, 0.06, { surf: 'bisque', tone: PAL.laurelSilver, wear: 0.5, sides: 6 });
      const dg = new THREE.CylinderGeometry(0.2, 0.2, 0.8, 12);
      dg.rotateZ(Math.PI / 2);
      B.put(KIND.timber, dg, { matrix: M(wx, wy + 0.8, wz, Math.atan2(px, pz) - Math.PI / 2), surf: 'bisque', tone: PAL.laurel, wear: 0.5 });
      dg.dispose();
      rod(B, KIND.rope, V(wx, wy + 1.0, wz), V(c.x, c.y - 0.35, c.z), 0.012, 0.012, { surf: 'rubber', tone: PAL.rope, wear: 0.2, sides: 4 });
      rod(B, KIND.bronze, V(wx + px * 0.5, wy + 0.8, wz + pz * 0.5), V(wx + px * 0.62, wy + 0.55, wz + pz * 0.62), 0.025, 0.025, { surf: 'bronze', tone: PAL.bronzeDk, wear: 0.3, sides: 5 });
    }
    // (M4 build-out) the trolley, hanger and car move: they are built once by basketCar() as their own mesh, and the
    // game runs each basket's car along its cable (src/world/settlements/mistfold-baskets.js carAt)
  }
  return BASKETS.flatMap((b) => [b.a, b.b].map((e) => ({ id: b.id, x: e.x, z: e.z })));
}


/**
 * THE CAR, which moves (M4 build-out, behaviour): the trolley on the cable, its hanger, the yoke, four cane stays and the
 * wicker car, built ONCE in the car's own frame (the trolley's middle on the cable at the origin, the cable along +z,
 * up +y), so the game draws it twice (one per basket) and runs each along its cable. Same parts as wave 2's car.
 */
/** m: the car's yoke over its floor (over her head: she is about 1.7 m tall) */
export const YOKE_OVER_FLOOR = 2.05;

export function basketCar() {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const B = new KitBucket('basket-car');
  const ux = 0, uz = 1, px = -1, pz = 0, yaw = 0;
  const c = { x: 0, y: 0, z: 0 };
  const hg = { cable: c, top: { x: 0, y: TROLLEY.h / 2, z: 0 }, bottom: { x: 0, y: -CAR_DROP_M + CAR.h, z: 0 } };
  // the trolley on the cable: a bronze body round two wheels, its middle on the cable's line
  const tg = new THREE.BoxGeometry(TROLLEY.w, TROLLEY.h, TROLLEY.l);
  B.put(KIND.bronze, tg, { matrix: M(c.x, c.y + 0.05, c.z, yaw), surf: 'bronze', tone: PAL.bronzeDk, wear: 0.4 });
  tg.dispose();
  for (const k of [-1, 1]) {
    const wg = new THREE.CylinderGeometry(0.12, 0.12, TROLLEY.w + 0.04, 12);
    wg.rotateZ(Math.PI / 2);
    B.put(KIND.bronze, wg, { matrix: M(c.x + ux * k * 0.22, c.y + 0.12, c.z + uz * k * 0.22, yaw), surf: 'bronze', tone: PAL.bronze, wear: 0.4 });
    wg.dispose();
  }
  // the hanger: an iron-shod laurel pole from the trolley down to a yoke over the car, then four cane stays.
  // (M4 build-out 4: she stands in the car) the yoke rides YOKE_OVER_FLOOR over the floor, over her head, not across her
  // chest at 1.35 m; the stays run from its ends down to the rim's corners, clear of her
  const floorY = c.y - CAR_DROP_M, yokeY = floorY + YOKE_OVER_FLOOR;
  rod(B, KIND.timber, V(hg.top.x, hg.top.y - 0.1, hg.top.z), V(hg.bottom.x, yokeY, hg.bottom.z), 0.05, 0.05, { surf: 'bisque', tone: PAL.laurelDk, wear: 0.5, sides: 6 });
  rod(B, KIND.timber, V(c.x - ux * CAR.w * 0.5, yokeY, c.z - uz * CAR.w * 0.5), V(c.x + ux * CAR.w * 0.5, yokeY, c.z + uz * CAR.w * 0.5), 0.045, 0.045, { surf: 'bisque', tone: PAL.laurelDk, wear: 0.5, sides: 6 });
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const cx = c.x + ux * sx * CAR.w * 0.47 + px * sz * CAR.d * 0.47, cz = c.z + uz * sx * CAR.w * 0.47 + pz * sz * CAR.d * 0.47;
    rod(B, KIND.rope, V(c.x + ux * sx * CAR.w * 0.5, yokeY, c.z + uz * sx * CAR.w * 0.5), V(cx, floorY + CAR.h, cz), 0.012, 0.012, { surf: 'rubber', tone: PAL.rope, wear: 0.2, sides: 4 });
  }
  // the car: a wicker box, open at the top, its sides woven (bands of light and dark withies), a cane rim
  const car = new KitBucket('car');
  // (fix round, the blind judge: "the car reads as a crate at range") a basket's weave: pale withies over the stakes
  // in a checker of light and shade (each course 0.1 m, each stake bay 0.2 m), two courses of dark dyed withies near the
  // rim and the foot, so from across the barranco it reads as woven, banded wicker, not boards
  const weave = (p) => {
    const hy = p.y - floorY, row = Math.floor(hy / 0.1), col = Math.floor((p.x + p.z + 4) / 0.2);
    const dyed = (hy > 0.72 && hy < 0.84) || (hy > 0.1 && hy < 0.2);
    return dyed ? 0.42 : ((row + col) % 2 ? 1.16 : 0.74) * (0.85 + 0.3 * vnoise3(p.x * 9, p.y * 2, p.z * 9));
  };
  for (const [w, d, inward] of [[CAR.w, CAR.d, false], [CAR.w - 0.08, CAR.d - 0.08, true]]) {
    for (const [ax, sx2] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
      const len = ax ? d : w, off = (ax ? w : d) / 2;
      // (the inner face is in the car's shade and seen only from above: two by two)
      const pg = inward ? new THREE.PlaneGeometry(len, CAR.h, 2, 2) : new THREE.PlaneGeometry(len, CAR.h, ax ? 6 : 8, 10);
      // the side faces out (or in, for the inner face): a plane facing +z, turned
      // (fix round: the outer set faced in and the darkened inner set was the one seen from outside, so the car read as a
      // dark box) the outer face looks out, the inner one in
      const turn = (ax ? Math.PI / 2 : 0) + (sx2 < 0 ? Math.PI : 0) + (inward ? 0 : Math.PI);
      const lx = ax ? sx2 * off : 0, lz = ax ? 0 : sx2 * off;
      car.put(KIND.timber, pg, { matrix: M(c.x + ux * lx + px * lz, floorY + CAR.h / 2, c.z + uz * lx + pz * lz, yaw + turn + Math.PI / 2), surf: 'bisque', tone: 0x8a7350, wear: 0.3, colorFn: (p) => weave(p) * (inward ? 0.6 : 1) });
      pg.dispose();
    }
  }
  const fl = new THREE.PlaneGeometry(CAR.w, CAR.d);
  fl.rotateX(-Math.PI / 2);
  car.put(KIND.timber, fl, { matrix: M(c.x, floorY + 0.04, c.z, yaw + Math.PI / 2), surf: 'bisque', tone: 0x5e4c38, wear: 0.3 });
  fl.dispose();
  const fu = new THREE.PlaneGeometry(CAR.w, CAR.d);
  fu.rotateX(Math.PI / 2);
  car.put(KIND.timber, fu, { matrix: M(c.x, floorY, c.z, yaw + Math.PI / 2), surf: 'bisque', tone: 0x5e4c38, wear: 0.3 });
  fu.dispose();
  // the rim: a thick dark binding of twisted withies round the top (the car's outline at range), and a dark skid band
  // round its foot; between them a stake every 0.3 m standing proud of the weave
  const cornerAt = (sx, sz, y, o = 0) => V(c.x + ux * sx * (CAR.w / 2 + o) + px * sz * (CAR.d / 2 + o), y, c.z + uz * sx * (CAR.w / 2 + o) + pz * sz * (CAR.d / 2 + o));
  const corner = (sx, sz) => cornerAt(sx, sz, floorY + CAR.h);
  const ring = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
  for (const [p, q] of ring) rod(car, KIND.timber, cornerAt(...p, floorY + CAR.h, 0.02), cornerAt(...q, floorY + CAR.h, 0.02), 0.055, 0.055, { surf: 'bisque', tone: 0x3b2c1d, wear: 0.4, sides: 6, open: true });
  for (const [p, q] of ring) rod(car, KIND.timber, cornerAt(...p, floorY + 0.05, 0.02), cornerAt(...q, floorY + 0.05, 0.02), 0.045, 0.045, { surf: 'bisque', tone: 0x33271b, wear: 0.5, sides: 4, open: true });
  for (const [sx, sz, n, along] of [[0, 1, 4, 'w'], [0, -1, 4, 'w'], [1, 0, 3, 'd'], [-1, 0, 3, 'd']]) {
    for (let k = 1; k <= n; k++) {
      const f = k / (n + 1) * 2 - 1;
      const ex = along === 'w' ? f : sx, ez = along === 'w' ? sz : f;
      rod(car, KIND.timber, cornerAt(ex, ez, floorY + 0.06, 0.015), cornerAt(ex, ez, floorY + CAR.h - 0.03, 0.015), 0.022, 0.022, { surf: 'bisque', tone: 0x5a4630, wear: 0.4, sides: 4, open: true });
    }
  }
  // a madder-red woollen blanket thrown over one long side's rim, folded in over the load and hanging outside, with two
  // pale stripes: the one warm colour on the car, so the eye finds it on its cable
  {
    const bw = 0.62, hang = 0.5, inner = 0.34;
    const bx = 0.0;   // (M4 build-out 4) over the middle of the long side, clear of where she stands at either end
    const stripe = (p) => { const t = p.x * ux + p.z * uz; return Math.abs(t - bx + 0.12) < 0.035 || Math.abs(t - bx - 0.12) < 0.035 ? 1.9 : 1.0; };
    const out = new THREE.PlaneGeometry(bw, hang, 3, 2);
    car.put(KIND.felt, out, { matrix: M(c.x + ux * bx - px * (CAR.d / 2 + 0.035), floorY + CAR.h - hang / 2 + 0.03, c.z + uz * bx - pz * (CAR.d / 2 + 0.035), yaw + Math.PI / 2, 0.04), surf: 'rubber', tone: 0x7e2a1e, wear: 0.3, colorFn: (p, n, k) => k * stripe(p) * (0.85 + 0.25 * vnoise3(p.x * 11, p.y * 11, p.z * 11)) });
    out.dispose();
    const top = new THREE.PlaneGeometry(bw, inner, 3, 2);
    top.rotateX(-Math.PI / 2 + 0.35);
    car.put(KIND.felt, top, { matrix: M(c.x + ux * bx - px * (CAR.d / 2 - inner / 2 + 0.02), floorY + CAR.h - 0.02, c.z + uz * bx - pz * (CAR.d / 2 - inner / 2 + 0.02), yaw + Math.PI / 2 + Math.PI), surf: 'rubber', tone: 0x7e2a1e, wear: 0.3, colorFn: (p, n, k) => k * stripe(p) * (0.85 + 0.25 * vnoise3(p.x * 11, p.y * 11, p.z * 11)) });
    top.dispose();
  }
  // (M4 build-out) the car is used: a laurel post at each corner bound to the rim (no hoop over it: she stands in it,
  // her hands on the rim, MF4), and a load (a woven basket of wool and a tied sack in a corner, a coil of rope), so it reads as the town's daily car
  const R = rng(6177);
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const cx = ux * sx * CAR.w * 0.48 + px * sz * CAR.d * 0.48, cz = uz * sx * CAR.w * 0.48 + pz * sz * CAR.d * 0.48;
    rod(car, KIND.timber, V(cx, floorY + 0.02, cz), V(cx, floorY + CAR.h + 0.06, cz), 0.035, 0.03, { surf: 'bisque', tone: PAL.laurelDk, wear: 0.5, sides: 5 });
    rod(car, KIND.rope, V(cx, floorY + CAR.h - 0.08, cz), V(cx, floorY + CAR.h + 0.02, cz), 0.045, 0.045, { surf: 'rubber', tone: PAL.rope, wear: 0.2, sides: 5 });
  }
  // (M4 build-out 4) the load stands along the car's middle, against its long sides: she stands at either end (MF4's
  // floor: her feet on the clear boards 0.5 m from the middle, toward the end she travels to)
  wovenBasket(car, R, M(ux * 0.0 + px * 0.33, floorY + 0.05, uz * 0.0 + pz * 0.33, 0.3), 1.15);
  {
    const sack = new THREE.IcosahedronGeometry(0.24, 1);
    sack.scale(1, 1.35, 0.9);
    car.put(KIND.felt, sack, { matrix: M(ux * 0.05 - px * 0.34, floorY + 0.36, uz * 0.05 - pz * 0.34, 0.6, 0.12), surf: 'rubber', tone: 0x8c8068, wear: 0.4, colorFn: (p, n, k) => k * (0.85 + 0.25 * vnoise3(p.x * 14, p.y * 14, p.z * 14)) });
    sack.dispose();
    const coil = new THREE.TorusGeometry(0.16, 0.035, 4, 12);
    coil.rotateX(Math.PI / 2);
    // (on the sack, not underfoot)
    car.put(KIND.rope, coil, { matrix: M(ux * 0.05 - px * 0.34, floorY + 0.7, uz * 0.05 - pz * 0.34, 0, 0.2), surf: 'rubber', tone: PAL.rope, wear: 0.2 });
    coil.dispose();
  }
  for (let i = 0; i < car.pos.length / 3; i++) { B.pos.push(car.pos[i * 3], car.pos[i * 3 + 1], car.pos[i * 3 + 2]); B.nor.push(car.nor[i * 3], car.nor[i * 3 + 1], car.nor[i * 3 + 2]); B.col.push(car.col[i * 3], car.col[i * 3 + 1], car.col[i * 3 + 2]); B.uv.push(car.uv[i * 2], car.uv[i * 2 + 1]); B.labels.push(car.labels[i]); }
  return B;
}

/* ------------------------------------------------------------------ the field above the town */
/**
 * THE FIELD (fix round, Dec 6 check: "the bare smooth hill around the town"). Above the upper huts, on the open 27 deg
 * slope west of the laurels, the town's one field: lazy beds, the way people grow food on steep wet ground. Beds of
 * dug earth 1.25 m apart run straight down the slope, each a low ridge (0.24 m) between two furrows that drain the
 * rain away. Most beds carry a crop (dark kale green, some patchy where it is thin), a few are freshly dug (dark
 * earth) and a few lie fallow (grass coming back). The beds' ends sink into the slope, so no edge stands off the hill.
 * Round its top and its two sides, a field dyke: a drystone wall about 0.8 m high with a cap of turf, its stones grey
 * with dark joints, open at the bottom where the beds drain. A few field stones the diggers pulled out lie at its foot.
 * World place: x FIELD.x0-x1, z FIELD.z0-z1 (engine). Returns the triangles laid.
 */
export const FIELD = Object.freeze({ x0: 201, x1: 221, z0: -239.5, z1: -231, pitch: 1.25, ridge: 0.2, dyke: 0.82 });

export function fields(B) {
  const R = rng(8123);
  const F = FIELD;
  const t0 = B.pos.length / 9;
  // (second film at cb039789: from F72's lens the field read as a pale striped panel) the crop a deep green close to the
  // hill's, the furrows dark but not black, no pale stubble
  const soil = C(0x33291f), soilDk = C(0x2a2219), kale = C(0x2f4226), kaleLt = C(0x3d5130), fallow = C(0x4a5a33), stub = C(0x55593a);
  // each bed's state: crop, thin crop, dug, fallow
  const nBeds = Math.round((F.x1 - F.x0) / F.pitch);
  const state = Array.from({ length: nBeds }, () => { const r = R(); return r < 0.62 ? 'crop' : r < 0.78 ? 'thin' : r < 0.9 ? 'dug' : 'fallow'; });
  // across one bed: the furrow (0), its shoulder, the crown, the other shoulder; the next furrow starts the next bed
  const prof = [[0, 0.04], [0.33, 0.17], [0.625, F.ridge], [0.92, 0.17]];
  const cols = [];
  for (let b = 0; b < nBeds; b++) for (const [u] of prof) cols.push(F.x0 + b * F.pitch + u * F.pitch / 1.25);
  cols.push(F.x1);
  const NZ = 6;
  const rows = [];
  // rows run from the top (z1, uphill) down to the bottom (z0), so each quad faces up
  for (let j = 0; j <= NZ; j++) {
    const zm = F.z1 + (F.z0 - F.z1) * (j / NZ);
    // the beds' ends run out into the slope over the last row at each end
    const end = j === 0 || j === NZ ? 0.15 : 1;
    const row = [];
    cols.forEach((x, i) => {
      const b = Math.min(nBeds - 1, Math.floor(i / prof.length)), pi = i === cols.length - 1 ? 0 : i % prof.length;
      // each bed dug to its own length (its ends up to 0.9 m short of the dyke or past the line below), and the whole
      // field a little out of square: no ruled rectangle from above
      // (j 0 is the top, under the dyke: a bed's top end stops 0.3-1.2 m short of it; j NZ the bottom: 0-1.1 m short)
      const rag = j === 0 ? -0.3 - 0.9 * vnoise3(b * 1.7, 4.4, 0.3) : j === NZ ? 1.1 * vnoise3(b * 1.3, 7.7, 0.9) : 0;
      const z = zm + rag + (x - (F.x0 + F.x1) / 2) * 0.02;
      const lift = prof[pi][1] * end * (0.9 + 0.2 * vnoise3(x * 0.7, 3.1, z * 0.7));
      const n = vnoise3(x * 2.3, 1.7, z * 2.3);
      let c;
      if (pi === 0) c = soilDk.clone().multiplyScalar(0.85 + 0.3 * n);
      else {
        const st = state[b], crown = pi === 2 ? 1 : 0.55;
        if (st === 'crop') c = kale.clone().lerp(kaleLt, 0.5 * n).lerp(soil, (1 - crown) * 0.45);
        else if (st === 'thin') c = soil.clone().lerp(kale, crown * (0.35 + 0.5 * n));
        else if (st === 'dug') c = soil.clone().multiplyScalar(0.9 + 0.25 * n);
        else c = fallow.clone().lerp(stub, 0.5 * n).lerp(soil, (1 - crown) * 0.3);
      }
      if (end < 1) c.lerp(soilDk, 0.3);
      row.push({ x, y: heightAt(x, z) + lift, z, c });
    });
    rows.push(row);
  }
  putGrid(B, KIND.earth, rows);
  // THE DYKE: round the top and both sides, a wall with battered faces and a turf cap
  const path = [[F.x0 - 0.7, F.z0 - 0.3], [F.x0 - 0.7, F.z1 + 0.7], [F.x1 + 0.7, F.z1 + 0.7], [F.x1 + 0.7, F.z0 - 0.3]];
  const pts = [];
  for (let s = 0; s < path.length - 1; s++) {
    const [ax, az] = path[s], [bx, bz] = path[s + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.7));
    for (let k = s ? 1 : 0; k <= n; k++) pts.push([ax + (bx - ax) * (k / n), az + (bz - az) * (k / n)]);
  }
  const stoneC = (x, y, z) => {
    // grey basalt in blocks: a joint pattern from two noises, darker in the joints and near the foot
    const blk = vnoise3(x * 3.3, y * 5.2, z * 3.3), j = Math.abs(vnoise3(x * 2.1 + 9, y * 4.1, z * 2.1) - 0.5) < 0.06 ? 0.55 : 1;
    return C(PAL.basalt[Math.floor(blk * 5.99)]).multiplyScalar((0.85 + 0.3 * blk) * j);
  };
  const sides = [[], [], [], []], cap = [[], [], []];
  for (let i = 0; i < pts.length; i++) {
    const [x0p, z0p] = pts[i];
    const [px, pz] = pts[Math.max(0, i - 1)], [qx, qz] = pts[Math.min(pts.length - 1, i + 1)];
    const tx = qx - px, tz = qz - pz, tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    // the dyke follows the ground as it was built, not a ruler: it wanders up to 0.3 m either side of its line
    const wob = 0.6 * (vnoise3(x0p * 0.35, 1.3, z0p * 0.35) - 0.5);
    const x = x0p + nx * wob, z = z0p + nz * wob;
    const g = heightAt(x, z), h = F.dyke + 0.12 * (vnoise3(x * 0.9, 2, z * 0.9) - 0.5) + 0.05 * (R() - 0.5);
    const foot = 0.34, head = 0.2;
    const P = (o, y) => ({ x: x + nx * o, y, z: z + nz * o });
    const fl = P(-foot, heightAt(x - nx * foot, z - nz * foot) - 0.08), tl0 = P(-head, g + h), tr0 = P(head, g + h), fr = P(foot, heightAt(x + nx * foot, z + nz * foot) - 0.08);
    sides[0].push({ ...fl, c: stoneC(fl.x, fl.y, fl.z).multiplyScalar(0.7) });
    sides[1].push({ ...tl0, c: stoneC(tl0.x, tl0.y, tl0.z) });
    sides[2].push({ ...tr0, c: stoneC(tr0.x, tr0.y, tr0.z) });
    sides[3].push({ ...fr, c: stoneC(fr.x, fr.y, fr.z).multiplyScalar(0.7) });
    // the turf cap: a little proud of the stone, rounded over
    const sodC = C(PAL.sod[Math.floor(vnoise3(x * 1.3, 5, z * 1.3) * 4.99)]);
    cap[0].push({ ...P(-head - 0.04, g + h - 0.04), c: sodC.clone().multiplyScalar(0.75) });
    cap[1].push({ ...P(0, g + h + 0.1), c: sodC });
    cap[2].push({ ...P(head + 0.04, g + h - 0.04), c: sodC.clone().multiplyScalar(0.75) });
  }
  // the wall's faces: the field side (left of the path's direction) and the outer side, each from its foot to its head
  putGrid(B, KIND.stone, [sides[1], sides[0]], 'bisque');
  putGrid(B, KIND.stone, [sides[3], sides[2]], 'bisque');
  putGrid(B, KIND.sod, [cap[1], cap[0]]);
  putGrid(B, KIND.sod, [cap[2], cap[1]]);
  // the wall's two open ends: a plain end face of stone
  for (const i of [0, pts.length - 1]) {
    const q = [sides[0][i], sides[1][i], sides[2][i], sides[3][i]];
    const g = new THREE.BufferGeometry();
    const tri = i === 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap((v) => [v.x, v.y, v.z]), 3));
    g.computeVertexNormals();
    B.put(KIND.stone, g, { surf: 'bisque', tone: PAL.basalt[2], wear: 0.4, colorFn: stoneShade(400 + i, 0.8) });
    g.dispose();
  }
  // field stones the diggers pulled out, at the dyke's outer foot and below the beds
  for (let k = 0; k < 9; k++) {
    const onTop = k < 5;
    const x = onTop ? F.x0 + 1 + R() * (F.x1 - F.x0 - 2) : F.x0 + R() * (F.x1 - F.x0);
    const z = onTop ? F.z1 + 1.3 + 0.4 * R() : F.z0 - 1.0 - 1.2 * R();
    const L = 0.35 + 0.35 * R(), H = 0.22 + 0.16 * R();
    const sg = stoneGeo(L, H, 0.3 + 0.25 * R(), 8200 + k * 3.1, { pillow: 0.04, chamfer: 0.05, jag: 0.04 });
    B.put(KIND.stone, sg, { matrix: M(x, heightAt(x, z) + H * 0.2, z, R() * Math.PI, -Math.PI / 2 + (R() - 0.5) * 0.4, (R() - 0.5) * 0.3), surf: 'bisque', tone: PAL.basalt[k % PAL.basalt.length], wear: 0.5, colorFn: stoneShade(8200 + k, 0.9) });
    sg.dispose();
  }
  return B.pos.length / 9 - t0;
}
