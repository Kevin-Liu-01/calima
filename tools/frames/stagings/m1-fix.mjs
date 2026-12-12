/**
 * M3 EXIT FIX: stagings for Frame Set frames (frameset.json) that a lane may not edit there. Contract: ./index.mjs.
 * Adds no frame; only hooks.
 *
 *   F25  the Plumb toppling with its Peg swarm, Brea in the draw. The four Pegs (frameset.json: 8-10 m off, sides 18, 6,
 *        -8 and -20) stood two of them behind her raised bow and its hand: read on drawn pixels at facc28a, peg-1 70.1 %
 *        and peg-2 69.6 % seen against the check's 70 % (refused). Each Peg is turned about her, at its own distance and
 *        still facing her, to a fan 5-38 deg right of her line: the lens's open right half, which her body and bow (the
 *        lens's left half, seen from behind her) do not cover.
 */
export const lane = 'm1-fix';
export const frames = [];

export const stagings = {
  F25: {
    // (third film, ef7386bc) in `world` the move was undone: page.mjs puts each Instrument back on its own mark after the
    // settle, then holds it. Here, after that, each Peg is held where it is put
    async beforeFreeze(f, api) {
      const C = api.C, P = C.player.position, hp = C.player.heading || 0, hy = (x, z) => C.terrain.getHeight(x, z);
      const pegs = (C.machines?.list || []).filter((m) => m.kind === 'peg' && m.root?.visible && !m._disposed);
      if (pegs.length < 4) { api.standIn(`only ${pegs.length} Pegs to spread`); return; }
      const rel = (m) => { const dx = m.position.x - P.x, dz = m.position.z - P.z; let a = Math.atan2(dx, dz) - hp; a = Math.atan2(Math.sin(a), Math.cos(a)); return { m, a, d: Math.hypot(dx, dz) }; };
      const list = pegs.map(rel).sort((x, y) => x.a - y.a);
      // (second film, 722f586: at -30 and -12 deg two Pegs still stood behind her body and bow, which fill the lens's left
      // half from behind her; seen 55 % and 70 %) all four on her bow side's right, clear of her and the Plumb on her line
      // (fourth film, 7689f995: a positive angle off her heading is her LEFT here too: [5..38] put them on the left edge)
      // (M4 build-out 2 instrument fix round; the blind judge: "four identical Pegs in an evenly spaced row with matching
      // poses ... reads as a test line-up") uneven bearings in the same 5-38 deg fan, a little nearer or further each,
      // and each Peg turned its own way off her (the Peg kind gives each its own head and mallet bearing)
      const want = [-5, -13, -28, -37].map((d) => d * Math.PI / 180);
      const dk = [1, 0.9, 1.08, 0.96], face = [0, 0.55, -0.4, 0.95];
      const out = [];
      list.slice(0, 4).forEach((e, i) => {
        const a = hp + want[i], x = P.x + Math.sin(a) * e.d * dk[i], z = P.z + Math.cos(a) * e.d * dk[i], h = Math.atan2(P.x - x, P.z - z) + face[i];
        const m = e.m, x0 = m.position.x, z0 = m.position.z, h0 = m.heading;
        const put = (px, pz, ph) => { const B = m.brain; if (B) { B.x = px; B.z = pz; B.heading = ph; } m.heading = ph; m.root.position.set(px, hy(px, pz), pz); m.root.rotation.y = ph; m.root.updateMatrixWorld?.(true); };
        put(x, z, h);
        api.undo(() => put(x0, z0, h0));
        try { m.seatFeet?.(); m.root.updateMatrixWorld?.(true); } catch { /* */ }
        out.push({ from: [+x0.toFixed(2), +z0.toFixed(2)], to: [+x.toFixed(2), +z.toFixed(2)], deg: Math.round(want[i] * 180 / Math.PI) });
      });
      window.__f25 = out;
    },
  },
};
