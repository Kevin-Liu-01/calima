/**
 * M4 wave 0b (rung 4 fix round): HOW FAR HER CLOTH STANDS OUT, in play clips, in Node (rule 27, `A-play-cloth-extent`,
 * read here on the game's animator and cloth solver; the page row is still to be built).
 *
 * Each step of each clip: her skeleton's box (every joint of her body, not the cloth's own joints or the kit's sockets),
 * in her own facing; then how far the farthest DRAWN cloth vertex stands outside that box. Cloth: every vertex of the
 * outfit carried mostly (> 0.5) by a cloth joint (the sash's panels and tails, dyn_* and cl_*), and with rung 4 on, every
 * vertex of its coat's skirt. Read in the Starter alone (rung 1) and with rung 4 worn over it, on the same clips.
 *
 *   node tools/gates/rung4/extent.mjs [--only run,roll] [--file armor-pan-4.glb] [--json out.json]
 *
 * The distance itself has no bar yet (the brief marks it *: set on its first Node run); this prints the numbers.
 */
const args = process.argv.slice(2);
const flag = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
globalThis.__CALIMA_CLOTH = 2;
const { makeBench, step, reset, CLIPS } = await import('../hero-sweep/bench.mjs');
const { loadDressed, THREE } = await import('../hero-sweep/load.mjs');
const { buildSweep } = await import('../hero-sweep/measure.mjs');
const { writeFileSync } = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const V3 = THREE.Vector3;
const CLOTH = /^(dyn_(?!hair|wrap)|cl_|sash_swing|coat_)/;
const ONLY = flag('--only') ? flag('--only').split(',') : ['idle', 'run', 'sprint', 'crouch', 'roll', 'mantle', 'climb', 'slide', 'jump', 'unstowLance', 'stowLance', 'unstowBow', 'stowBow'];

async function read(wear) {
  const R = await makeBench({ melee: true });
  R.M = buildSweep(R, THREE);
  if (wear) {
    const A4 = await loadDressed({ outfitFile: flag('--file') ?? path.join(ROOT, 'public/models/armory/armor-pan-4.glb') });
    R.ctx.assets.models.armorPan4 = A4.parts.heroOutfitPan1;
    R.hero.outfit.equip('armorPan4');
    R.hero.loadout.armorId = 'pan-4';
  }
  const { model } = R;
  // the cloth's vertices, drawn ones only (a piece the coat hides is not seen)
  const sets = [];
  model.traverse((o) => {
    // (not the shadow proxy, `Caster`: it is never drawn in the main pass)
    if (!o.isSkinnedMesh || o.name === 'Caster' || !/^outfit:/.test(o.userData?.heroPart || '')) return;
    const g = o.geometry, bn = o.skeleton.bones.map((b) => b.name), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index;
    const drawn = new Uint8Array(si.count), dr = g.drawRange, end = Math.min(ix.count, dr.start + (Number.isFinite(dr.count) ? dr.count : ix.count));
    for (let t = dr.start; t < end; t++) drawn[ix.getX(t)] = 1;
    const list = [];
    for (let i = 0; i < si.count; i++) { if (!drawn[i]) continue; let w = 0; for (let k = 0; k < 4; k++) if (CLOTH.test(bn[si.getComponent(i, k)] || '')) w += sw.getComponent(i, k); if (w > 0.5) list.push(i); }
    if (list.length) sets.push({ mesh: o, list, name: o.userData.heroPart, piece: (i) => { let b = '', m = 0; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > m) { m = sw.getComponent(i, k); b = bn[si.getComponent(i, k)]; } return b.replace(/_\d+$/, ''); } });
  });
  const body = []; model.traverse((o) => { if (o.isBone && !/^(dyn_|cl_|sash_|coat_|stow_|ik_|kite)/.test(o.name) && !/(leaf|_end)$/.test(o.name)) body.push(o); });
  const out = {};
  const p = new V3(), inv = new THREE.Matrix4();
  for (const name of ONLY) {
    reset(R);
    let worst = 0, at = null, steps = 0, over = { 0.1: 0, 0.15: 0, 0.2: 0, 0.3: 0 };
    CLIPS[name].run(R, () => {
      steps++; model.updateMatrixWorld(true);
      // her own facing frame (the model's), the joints' box in it
      inv.copy(model.matrixWorld).invert();
      const lo = new V3(Infinity, Infinity, Infinity), hi = new V3(-Infinity, -Infinity, -Infinity);
      for (const b of body) { p.setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv); lo.min(p); hi.max(p); }
      let w = 0, wAt = null;
      for (const S of sets) for (const i of S.list) {
        S.mesh.getVertexPosition(i, p); S.mesh.localToWorld(p); p.applyMatrix4(inv);
        const d = Math.hypot(Math.max(lo.x - p.x, 0, p.x - hi.x), Math.max(lo.y - p.y, 0, p.y - hi.y), Math.max(lo.z - p.z, 0, p.z - hi.z));
        if (d > w) { w = d; wAt = `${S.name} ${S.piece(i)}`; }
      }
      for (const k of Object.keys(over)) if (w > +k) over[k]++;
      if (w > worst) { worst = w; at = `${wAt} step ${steps}`; }
    });
    out[name] = { steps, worstM: +worst.toFixed(3), at, stepsOver: over };
  }
  return { cloth: Object.fromEntries(sets.map((s) => [s.name, s.list.length])), clips: out };
}

const res = { starter: await read(false), rung4: await read(true) };
for (const k of ONLY) console.log(k.padEnd(12), 'Starter', String(res.starter.clips[k].worstM).padEnd(6), 'rung 4', String(res.rung4.clips[k].worstM).padEnd(6), res.rung4.clips[k].at, JSON.stringify(res.rung4.clips[k].stepsOver));
console.log('cloth vertices read', JSON.stringify(res.starter.cloth), JSON.stringify(res.rung4.cloth));
if (flag('--json')) writeFileSync(flag('--json'), JSON.stringify(res, null, 1));
