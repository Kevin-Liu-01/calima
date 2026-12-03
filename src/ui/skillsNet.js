import { CERTS, MAX_RANK } from '../game/certs/rules.js';

/**
 * The certification net's layout (src/ui/skills.js): pure, so Node reads it (skills.test.mjs). An arm a discipline from the
 * datum: TRANSECT down-left, BEARING up, BALLAST down-right; rank n on its arm at `R0 + (n - 1) * STEP` px; the same rank
 * joined across the arms. Circles 44 px, rules 1 px.
 */
export const NODE_R = 22, RULE_W = 1;
const R0 = 78, STEP = 74, W = 700, H = 560, CX = 350, CY = 338;
const ARM = Object.freeze({ bearing: -90, ballast: 30, transect: 150 });   // degrees, y down

export function netLayout() {
  const nodes = [], edges = [], names = [], at = {};
  const datum = { x: CX, y: CY };
  for (const cert of CERTS) {
    const a = ARM[cert] * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a);
    for (let rank = 1; rank <= MAX_RANK; rank++) {
      const d = R0 + (rank - 1) * STEP * (cert === 'bearing' ? 0.82 : 1), x = +(CX + ux * d).toFixed(1), y = +(CY + uy * d).toFixed(1);
      // (a discipline's name: over BEARING's arm; under the other two arms' ends, below the last numeral, clear of every circle)
      // the numeral beside its circle, off the rules: to the right of BEARING's arm, over the other two arms' outer side
      const n = { cert, rank, x, y, ...(cert === 'bearing' ? { tx: x + NODE_R + 8, ty: y + 4, anchor: 'start' } : { tx: x, ty: y + NODE_R + 16, anchor: 'middle' }) };
      nodes.push(n); at[`${cert}:${rank}`] = n;
    }
    const last = at[`${cert}:${MAX_RANK}`];
    names.push(cert === 'bearing' ? { cert, x: last.x, y: last.y - NODE_R - 14, anchor: 'middle' } : { cert, x: last.x, y: last.y + NODE_R + 40, anchor: 'middle' });
  }
  const join = (idA, idB) => {
    const A = idA === 'datum' ? { ...datum, r: 5 } : { ...at[idA], r: NODE_R }, B = { ...at[idB], r: NODE_R };
    const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, r1 = (v) => +v.toFixed(1);
    edges.push({ a: idA, b: idB, x1: r1(A.x + ux * A.r), y1: r1(A.y + uy * A.r), x2: r1(B.x - ux * B.r), y2: r1(B.y - uy * B.r) });
  };
  for (const c of CERTS) { join('datum', `${c}:1`); for (let r = 1; r < MAX_RANK; r++) join(`${c}:${r}`, `${c}:${r + 1}`); }
  for (let r = 1; r <= MAX_RANK; r++) { join(`transect:${r}`, `bearing:${r}`); join(`bearing:${r}`, `ballast:${r}`); join(`ballast:${r}`, `transect:${r}`); }
  return { w: W, h: H, datum, nodes, edges, names };
}
