/**
 * M3 EXIT FIX: stagings for Frame Set frames (frameset.json) that a lane may not edit there. Contract: ./index.mjs.
 * Adds no frame; only hooks.
 *
 *   F25  the Plumb toppling with its Peg swarm, Brea in the draw. The four Pegs (frameset.json: 8-10 m off, sides 18, 6,
 *        -8 and -20) stood two of them behind her raised bow and its hand: read on drawn pixels at facc28a, peg-1 70.1 %
 *        and peg-2 69.6 % seen against the check's 70 % (refused). Each Peg is turned about her, at its own distance,
 *        out to a fan 9 deg wider each side of the lens's middle (angles 12-30 deg off her line, not 6-20), still facing her,
 *        so the swarm rushes at her from both sides of the bow and none stands behind it.
 */
export const lane = 'm1-fix';
export const frames = [];

export const stagings = {
  F25: {
    async world(f, api) {
      const C = api.C, P = C.player.position, hp = C.player.heading || 0, hy = (x, z) => C.terrain.getHeight(x, z);
      const pegs = (C.machines?.list || []).filter((m) => m.kind === 'peg' && m.root?.visible && !m._disposed);
      if (pegs.length < 4) { api.standIn(`only ${pegs.length} Pegs to spread`); return; }
      const rel = (m) => { const dx = m.position.x - P.x, dz = m.position.z - P.z; let a = Math.atan2(dx, dz) - hp; a = Math.atan2(Math.sin(a), Math.cos(a)); return { m, a, d: Math.hypot(dx, dz) }; };
      const list = pegs.map(rel).sort((x, y) => x.a - y.a);
      const want = [-30, -12, 12, 30].map((d) => d * Math.PI / 180);
      const out = [];
      list.slice(0, 4).forEach((e, i) => {
        const a = hp + want[i], x = P.x + Math.sin(a) * e.d, z = P.z + Math.cos(a) * e.d, h = Math.atan2(P.x - x, P.z - z);
        const m = e.m, x0 = m.position.x, z0 = m.position.z, h0 = m.heading;
        const put = (px, pz, ph) => { const B = m.brain; if (B) { B.x = px; B.z = pz; B.heading = ph; } m.heading = ph; m.root.position.set(px, hy(px, pz), pz); m.root.rotation.y = ph; m.root.updateMatrixWorld?.(true); };
        put(x, z, h);
        api.undo(() => put(x0, z0, h0));
        try { m.seatFeet?.(); } catch { /* */ }
        out.push({ from: [+x0.toFixed(2), +z0.toFixed(2)], to: [+x.toFixed(2), +z.toFixed(2)], deg: Math.round(want[i] * 180 / Math.PI) });
      });
      window.__f25 = out;
    },
  },
};
