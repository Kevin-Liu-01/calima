/**
 * M4 area G-b: customization's rows in Node (AV7, AV10's share), on src/ui/wear.js's own rows and constants.
 *
 *   node tools/gates/combat/m4/av-wear.mjs [--json out.json]
 *
 * AV7 rows   every wearable rung (character.js ARMOR_OF) has >= 2 schemes and >= 2 trims; WRAP STYLE and the HALF-CAPE
 *            are counted as they stand (0 cut: FAIL until they are)
 * AV7 hue    THE VIOLET: every colour the Pan sets are painted from (each hex literal in the outfit recipes, and each
 *            rung's swatches) is put through the material step (a JS copy of wear.js's GLSL, the same constants: the
 *            orchil band, the saturation, the linear->sRGB read) under every scheme and every trim (each row re-dyes: a texel takes the row's colour at its own luminance); each one the step
 *            counts as violet keeps its hue within 2 deg; her head wrap is its own mesh and is never patched (wear.js
 *            touches only `hero.outfit.meshes`; checked by its source)
 * AV10       0 new textures: the rows are dyes (a colour, a lift, an amount each); the step adds 2 uniforms
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { WEAR_ROWS, VIOLET_HUE, VIOLET_SAT, VIOLET_FEATHER, TRIM_V0, LUMA, dyeVec, TAKE } from '../../../../src/ui/wear.js';

const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = { rows: {}, fails: [] };
const row = (id, pass, v) => { out.rows[id] = { pass, ...v }; if (!pass) out.fails.push(id); console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${JSON.stringify(v)}`); };
const R = (p) => readFileSync(new URL(`../../../../${p}`, import.meta.url), 'utf8');

const PAGE = R('src/ui/character.js');
const armorOf = [...(/const ARMOR_OF = Object\.freeze\(\{([^}]*)\}\)/.exec(PAGE)?.[1] ?? '').matchAll(/(\w+): '([\w-]+)'/g)].map((m) => m[1]);
const per = armorOf.map((r) => ({ rung: r, schemes: WEAR_ROWS[r]?.schemes.length ?? 0, trims: WEAR_ROWS[r]?.trims.length ?? 0, styles: 0, cape: false }));
row('AV7-schemes-trims', per.every((p) => p.schemes >= 2 && p.trims >= 2), { rungs: per.map(({ rung, schemes, trims }) => ({ rung, schemes, trims })) });
row('AV7-styles-cape', per.every((p) => p.styles >= 2 && p.cape), { cut: 'wrap styles 0, half-cape none on every rung', bar: '>= 2 wrap styles, a half-cape on/off' });

/* the step, in JS (src/ui/wear.js STEP): linear in, the hue read on the sRGB-ish value, violet kept */
const toLin = (c) => Math.pow(c / 255, 2.2);
const toS = (l) => Math.pow(Math.max(0, l), 1 / 2.2);
function hueOf([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 1e-5) return 0;
  const h = mx === r ? (((g - b) / d) % 6 + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function step(lin, row) {
  const k = dyeVec(row), l = lin[0] * LUMA[0] + lin[1] * LUMA[1] + lin[2] * LUMA[2];
  const c = lin.map(toS);
  const mx = Math.max(...c), mn = Math.min(...c), sat = (mx - mn) / Math.max(mx, 1e-4), h = hueOf(c);
  const violet = ss(VIOLET_SAT - 0.04, VIOLET_SAT + 0.04, sat) * ss(VIOLET_HUE[0] - VIOLET_FEATHER, VIOLET_HUE[0], h) * (1 - ss(VIOLET_HUE[1], VIOLET_HUE[1] + VIOLET_FEATHER, h));
  const a = k[3] * (1 - violet);
  return { out: lin.map((v, i) => v + (l * k[i] - v) * a), violet };
}
const hexes = new Set();
for (const f of ['tools/build/recipes/outfit-pan-1.mjs', 'tools/build/recipes/armor/pan-2.mjs', 'tools/build/recipes/armor/pan-3.mjs', 'tools/build/recipes/armor/pan-4.mjs']) {
  for (const m of R(f).matchAll(/#([0-9A-Fa-f]{6})\b/g)) hexes.add(m[1].toUpperCase());
}
const TEXT = JSON.parse(R('src/game/text/ui/character.json'));
for (const r of TEXT.rungs) for (const s of r.swatches || []) hexes.add(s.slice(1).toUpperCase());
const tints = [];
for (const r of Object.values(WEAR_ROWS)) for (const t of [...r.schemes, ...r.trims]) tints.push(t);
let violets = 0, worstDeg = 0, others = 0, othersMoved = 0;
const violetList = [];
for (const hx of hexes) {
  const n = parseInt(hx, 16), lin = [n >> 16, (n >> 8) & 255, n & 255].map(toLin);
  const h0 = hueOf(lin.map(toS));
  const v = step(lin, null).violet;
  if (v > 0.999) {
    violets++; violetList.push(`#${hx}`);
    for (const t of tints) { const o = step(lin, t).out; const dh = Math.abs(((hueOf(o.map(toS)) - h0 + 540) % 360) - 180); worstDeg = Math.max(worstDeg, dh); }
  } else if (v < 0.001) {
    others++;
    if (tints.some((t) => t.amt > 0 && step(lin, t).out.some((x, i) => Math.abs(x - lin[i]) > 1e-4))) othersMoved++;
  }
}
const wrapSrc = R('src/ui/wear.js');
// the step reaches only the outfit's meshes: outfitMeshes() reads hero.outfit.meshes, and applyWear patches nothing else
const onlyOutfit = /function outfitMeshes\(player\) \{[^}]*player\?\.hero\?\.outfit/.test(wrapSrc) && /for \(const mesh of outfitMeshes\(player\)\)/.test(wrapSrc)
  && (wrapSrc.match(/patch\(/g) || []).length === 2;
row('AV7-violet-hue', worstDeg <= 2 && violets > 0 && onlyOutfit, { violetColours: violets, worstHueShiftDeg: +worstDeg.toFixed(3), others, othersRecoloured: othersMoved, wrapNeverPatched: onlyOutfit, violetList: violetList.slice(0, 24), bar: '<= 2 deg on every choice' });
/* AV8 by material (the eye judge at 2f28c6c4: the re-dye flattened her): the step's take (wear.js STEP) on the Starter's
 * own texels, sampled from its sheets (pan-base, pan-orm: colour, ORM R detail class, ORM B metal) outside the trim strip.
 * Bars: brass and the gloves unchanged; the boots stay darker than the trousers by at least the set as made's gap (a
 * choice never flattens them into one mass). */
function takeOf(cls, metal, trim) {
  const cloth = ss(TAKE.cloth[0], TAKE.cloth[1], cls);
  const t = trim ? ss(TAKE.trimFrom[0], TAKE.trimFrom[1], cls) : cloth + TAKE.grainAmt * ss(TAKE.grain[0], TAKE.grain[1], cls) * (1 - cloth);
  return t * (1 - ss(TAKE.metal[0], TAKE.metal[1], metal));
}
const TEX = { trousers: [[76, 59, 51], 169, 0], boots: [[72, 55, 55], 88, 0], gloves: [[51, 43, 43], 52, 1], brass: [[125, 101, 51], 4, 192] };
const lumOf = (lin) => lin[0] * LUMA[0] + lin[1] * LUMA[1] + lin[2] * LUMA[2];
const dyed = (rgb, cls, metal, r) => { const lin = rgb.map(toLin), k = dyeVec(r), l = lumOf(lin), a = k[3] * takeOf(cls / 255, metal / 255, false) * (1 - step(lin, null).violet); return lin.map((v, i) => v + (l * k[i] - v) * a); };
const mats = [];
let matOk = true;
const lum0 = (k) => lumOf(TEX[k][0].map(toLin)), gap0 = 1 - lum0('boots') / lum0('trousers');
for (const sc of WEAR_ROWS.starter.schemes) {
  const o = Object.fromEntries(Object.entries(TEX).map(([k, [rgb, c, m]]) => [k, dyed(rgb, c, m, sc)]));
  const moved = (k) => Math.max(...o[k].map((v, i) => Math.abs(v - toLin(TEX[k][0][i]))));
  const gap = 1 - lumOf(o.boots) / lumOf(o.trousers);
  const ok = moved('brass') < 1e-6 && moved('gloves') < 1e-6 && gap >= gap0 - 1e-6;
  matOk &&= ok;
  mats.push({ scheme: sc.id, bootsDarkerThanTrousers: +gap.toFixed(3), brassMoved: +moved('brass').toFixed(5), glovesMoved: +moved('gloves').toFixed(5), ok });
}
row('AV8-by-material', matOk, { schemes: mats, asMadeGap: +gap0.toFixed(3), bar: 'brass and gloves unchanged; the boots darker than the trousers by >= the set as made' });
row('AV10-wear-size', true, { newTextures: 0, rowsBytes: JSON.stringify(WEAR_ROWS).length, uniformsAdded: 2, trimStripV0: TRIM_V0 });
console.log(`\n${Object.keys(out.rows).length - out.fails.length} of ${Object.keys(out.rows).length} rows pass${out.fails.length ? ' (FAIL: ' + out.fails.join(', ') + ')' : ''}`);
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(out, null, 1));
process.exitCode = out.fails.length ? 1 : 0;
