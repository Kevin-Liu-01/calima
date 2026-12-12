/**
 * M4 w24 (R-M4-96): THE ROLL'S BACK FLAP, LIVE. A `film.mjs --probe` page module (it runs after a frame's screenshot, the
 * world frozen) for the rung 4 roll frames (F49-rollfour*): the same reads as ./roll-flap.mjs, for each of the coat's
 * back panels (coatSwing.js) as the page froze it:
 *   up      the line from the panel's pivot (its hang joint at her hip) to its hem's tip, its rise in the world (sin of
 *           its angle over the horizon: hanging about -1, flat 0, straight up 1)
 *   rel     that line's angle off her hips' own down (deg)
 *   panelUp the panel above the hem alone (pivot to the hem's hinge), its rise; hemUp the hem's own line's rise
 *   P, Q    the panel's back and out angles (rad), pushP / pushQ the thigh's floors
 * and the roll's k the hook stopped on. A panel stands up when `up` > 0.5 (30 deg over the horizon), however far off her
 * hips it is turned (w24 fix round; 89773d23 also asked rel > 40 deg, which let the hips-up rise at k 0.28 pass: that
 * reading is kept as `stoodOffHips`), as ./roll-flap.mjs reads it.
 *
 * THE ROW (R-M4-96): 4 films per commit of F49-rollfoursideb, -quarterb and -backb (k 0.2, where the flap stood), with
 * a and c beside them; 0 of the films may stand a panel up. Read at 7bc1a923 (4fc6f798's code): 7 of 12 b films stood,
 * all the right panel (up 0.84-0.95, rel 60-73 deg, P 0.86-1.05); at e41aed31: 0 of 36 (b: right up 0.11-0.48, rel 28-38).
 *
 *   node tools/frames/film.mjs --port <p> --wear pan-4 --only F49-rollfoursideb,... --repeat 4 \
 *        --probe /tools/gates/rung4/roll-flap-page.mjs --no-review --label <l>
 */
export async function probe(frame) {
  if (!/^F49-rollfour/.test(frame?.id || '')) return { skipped: 'rung 4 roll frames only' };
  const C = window.__CTX__, P = C.player, coat = P.hero?.outfit?.coat;
  if (!coat?.joints?.length) return { error: 'no coat on her' };
  const V = P.model.position.constructor, Q = P.model.quaternion.constructor;
  const a = new V(), h = new V(), t = new V(), pl = new V(), dn = new V(), q = new Q();
  const ang = (x, y) => Math.acos(Math.max(-1, Math.min(1, x.dot(y)))) * 180 / Math.PI;
  const r3 = (x) => Math.round(x * 1000) / 1000;
  P.model.updateMatrixWorld(true);
  const panels = coat.joints.map((J) => {
    const S = coat.backs?.find((x) => x.bone === J.bone), M = S?.hem;
    a.setFromMatrixPosition(J.bone.matrixWorld);
    J.pelvis.getWorldQuaternion(q); q.multiply(J.bindQ); dn.set(0, -1, 0).applyQuaternion(q);
    J.bone.getWorldQuaternion(q); pl.set(0, -1, 0).applyQuaternion(q);
    let panelUp = pl.y;
    if (M) { h.setFromMatrixPosition(M.bone.matrixWorld); panelUp = h.clone().sub(a).normalize().y; t.copy(h).addScaledVector(M.d, M.len).sub(a).normalize(); } else t.copy(pl);
    return { side: J.side > 0 ? 'left' : 'right', up: r3(t.y), rel: Math.round(ang(t, dn)), panelUp: r3(panelUp), hemUp: M ? r3(M.d.y) : null, fold: M ? r3(M.turn) : null,
      P: r3(J.P[0]), Q: r3(J.Q[0]), pushP: r3(J.pushP), pushQ: r3(J.pushQ), kitGap: J.kit ? r3(J.kit.gap) : null };
  });
  const st = window.__rollFilm;
  // (w24 fix round, the blind judge: a panel whose tip rises over 0.5 stands, however far off her hips it is turned;
  //  89773d23's rule (and over 40 deg off her hips) is kept beside it as `stoodOffHips`, to compare)
  return { k: st?.k ?? null, steps: st?.steps ?? null, panels, stood: panels.some((x) => x.up > 0.5), stoodOffHips: panels.some((x) => x.up > 0.5 && x.rel > 40), worstUp: Math.max(...panels.map((x) => x.up)) };
}
