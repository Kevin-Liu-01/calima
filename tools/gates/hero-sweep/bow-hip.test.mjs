// (M4 w15) THE BOW IN HER HIP. Filmed at f96f9fe5 (hBowGrabSide / hBowGrab3qb): in the two-hand regrip in front of her
// hip (phase R) and on the stow's first leg round her hip (phase D) the held bow's lower limb ran back from the fist
// THROUGH her left hip and thigh. The handling bench reports it as `bowThighM`: the nearest point of the lower limb to a
// thigh's bone line (hip joint to knee). A thigh is about 0.08 m thick from that line, so under 0.08 the limb is inside her.
// At f96f9fe5: bowUnstow 0.021 (R), bowStowTimer 0.045 (D), swap21 0.019 (R), bowUnstowCrouch 0.008 (R); at a walk and a
// jog 0.017-0.067. Round 1 tried a fixed move of the regrip point (0.06-0.10 m out, 0.05 m forward): one phase cleared,
// the other got worse. Round 2 (carryStow `_bowThighPush`): the planned bow, and the hand that holds it, is moved out and
// a little up off her thighs by as much as its lower limb needs, every step of D, R and E (unstow) and R and D (stow), the
// unstow's swing forward past her hip waits on the bow's turn (at most 0.1 s), and the crouched carry's wrist goes up off
// her level thigh. The 0.08 bar is graded on seven cases (standing, crouched, jog, the quick aim draw; the floor below
// is the ratchet).
// THE SPRING CHAINS AND THE HELD WEAPONS (same bench run, its HB_DBG hook): Brea's sash ends, hair knot tail and alidade
// cord are spring chains (secondaryMotion.js), not the grid cloth (cloth/rig.js owns the sash panels and the wrap's tail
// and already keeps them out of the props). Now the held bow and lance (cloth/propCaps.js) are their colliders too. The
// probe: each chain bone's distance to the held prop's axis less the prop's cloth radius (bow 0.045, lance 0.03), the
// chain's ROOT (fixed on her body: the sash's knot) apart. At f20cf31d the knot was -0.029..-0.013 m (inside the bow) in
// 5 of 12 cases (the bow's path through her hip); the free bones >= 0.026.
// (One bench run for both, inside Tier 0's 60 s for every node test.)
// Browser-free: node --test tools/gates/hero-sweep/bow-hip.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'child_process';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** the thigh's own half-thickness: under this the limb is inside her */
export const BOW_HIP_BAR = 0.08;
/** the cases graded, and the floor each may not go under (m: as measured at the w15 round-2 commit, less 5 mm) */
/* (M4 w15 bench fix round, FIX LIST 3: + rmbFromStowed, the quick aim draw, at the page's resting lens (handling-bench
 *  CASE_PITCH): 0.100 at 68dbd271. It read 0.025 at the stand-in's old aim point, her feet) */
const FLOOR = { bowUnstow: 0.107, bowStowTimer: 0.095, swap21: 0.104, bowUnstowCrouch: 0.084, bowUnstowJog: 0.112, swapGaffToBowJog: 0.098, rmbFromStowed: 0.095 };
/** the chains' cases: these, and the bow cases above */
const CHAIN_CASES = ['swap12Jog', 'lanceDraw', 'lanceStowAsk', 'swap21Jog'];
/** a free chain bone's least distance outside the held prop's cloth radius (m) */
export const FREE_BAR = 0.01;
/** the chain roots (fixed on her body, so only the prop's path moves them apart): none inside the prop by more than (m) */
export const ROOT_FLOOR = -0.01;

const PROBE = `(() => {
  const V = an.model.position.constructor; const p = new V(), a = new V(), b = new V();
  const seg = (q, A, Bv) => { const dx = Bv.x - A.x, dy = Bv.y - A.y, dz = Bv.z - A.z, l2 = dx * dx + dy * dy + dz * dz; let t = l2 > 1e-12 ? ((q.x - A.x) * dx + (q.y - A.y) * dy + (q.z - A.z) * dz) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(q.x - A.x - dx * t, q.y - A.y - dy * t, q.z - A.z - dz * t); };
  const caps = [];
  const node = an.handAttach('l'), grp = node && node.children.find((c) => c.children?.[0]?.children?.[0] && Math.abs(c.children[0].rotation.z - 0.22) < 1e-3);
  if (grp && grp.visible) { const mesh = grp.children[0].children[0]; mesh.updateWorldMatrix(true, false); caps.push(['bow', a.set(0, -0.72, -0.05).applyMatrix4(mesh.matrixWorld).clone(), b.set(0, 0.72, -0.05).applyMatrix4(mesh.matrixWorld).clone(), 0.045]); }
  const g = ml && ml.lance;
  if (g && (g.parent !== ml.socketBone || (ml._lc && ml._lc.on)) && ml.lanceOwner() !== 'carry') { g.updateWorldMatrix(true, false); caps.push(['lance', a.set(0, 0, 0).applyMatrix4(g.matrixWorld).clone(), b.set(0, 0, ml._localLen).applyMatrix4(g.matrixWorld).clone(), 0.03]); }
  const out = {};
  for (const c of an._chains || []) {
    if (c.clothOwned) continue;
    const pts = c.links.map((l) => l.bone);
    const last = c.links[c.links.length - 1].bone; if (last.children[0]) pts.push(last.children[0]);
    pts.forEach((bn, ix) => { p.setFromMatrixPosition(bn.matrixWorld);
      for (const [nm, A, Bv, r] of caps) { const d = seg(p, A, Bv) - r; const k = c.links[0].name.replace(/^dyn_|_01$/g, '') + (ix ? '' : '.root') + ':' + nm; if (out[k] == null || d < out[k]) out[k] = +d.toFixed(4); } });
  }
  return out;
})()`;

function bench() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'bowhip-'));
  try {
    const out = path.join(tmp, 'h.json'), log = path.join(tmp, 'l.json');
    const r = spawnSync(process.execPath, [path.join(HERE, 'handling-bench.mjs'), '--only', [...Object.keys(FLOOR), ...CHAIN_CASES].join(','), '--jobs', '5', '--json', out, '--log', log],
      { encoding: 'utf8', timeout: 300000, env: { ...process.env, HB_DBG: PROBE } });
    assert.equal(r.status === 0 || r.status === 1, true, `bench exited ${r.status}: ${(r.stderr || '').slice(-400)}`);
    const L = JSON.parse(readFileSync(log, 'utf8')), m = {};
    for (const [k, rows] of Object.entries(L)) for (const row of rows) {
      if (!row.dbg || typeof row.dbg !== 'object') { if (row.dbg) throw new Error(`${k}: probe ${row.dbg}`); continue; }
      for (const [kk, v] of Object.entries(row.dbg)) if (!m[`${k} ${kk}`] || v < m[`${k} ${kk}`].v) m[`${k} ${kk}`] = { v, t: row.t };
    }
    return { cases: JSON.parse(readFileSync(out, 'utf8')).cases, chains: m };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

let C = null;
const run = () => (C ||= bench());
const cases = () => run().cases;
const mins = () => run().chains;

test('the held bow\'s lower limb gets no deeper into her hip than at the round-2 fix (ratchet)', { timeout: 300000 }, () => {
  const bad = [];
  for (const [k, floor] of Object.entries(FLOOR)) {
    const v = cases()[k]?.bowThighM;
    if (v == null || v < floor) bad.push(`${k} ${v} m (${JSON.stringify(cases()[k]?.bowThighAt)}; floor ${floor})`);
  }
  assert.deepEqual(bad, []);
});

test('the held bow\'s lower limb stays outside her hip and thigh (bar 0.08 m)', { timeout: 300000 }, () => {
  const bad = Object.keys(FLOOR).filter((k) => !(cases()[k]?.bowThighM >= BOW_HIP_BAR)).map((k) => `${k} ${cases()[k]?.bowThighM}`);
  assert.deepEqual(bad, []);
});

test('no free spring-chain bone inside a held bow or lance (bar 0.01 m outside its cloth radius)', { timeout: 300000 }, () => {
  const all = Object.entries(mins()).filter(([k]) => !k.includes('.root:'));
  assert.ok(all.length >= 12, `the probe read ${all.length} chain/prop pairs`);
  const bad = all.filter(([, o]) => o.v < FREE_BAR).map(([k, o]) => `${k} ${o.v} m at ${o.t}`);
  assert.deepEqual(bad, []);
});

test('the chains\' roots (the sash knot) no deeper than 0.01 m inside a held prop', { timeout: 300000 }, () => {
  const bad = Object.entries(mins()).filter(([k, o]) => k.includes('.root:') && o.v < ROOT_FLOOR).map(([k, o]) => `${k} ${o.v} m at ${o.t}`);
  assert.deepEqual(bad, []);
});
