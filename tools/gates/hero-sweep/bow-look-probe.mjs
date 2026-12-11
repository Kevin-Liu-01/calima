/**
 * M4 w21 grab fix round (the blind judge's FIX LIST 2: "the bow changes colour when she grabs it", pale on her back, red
 * in her hand, every grab, f171 -> f172). READ-ONLY page probe, for session.mjs --extra-rows: the two Sabinas she
 * shows, the stow kit's on her back and combat's in her hand, side by side: each material's colour, emissive, maps,
 * roughness, metalness, env intensity, tone mapping and program key, and where each bow's vertices sample the shared
 * weapon atlas (the u, v box of the kit's bow piece, `_piece` bit 2, and of the held mesh's stave, `_bw` kind 0).
 * Grades nothing (pass is always true); the detail is the finding.
 *
 *   node tools/gates/hero-sweep/session.mjs --port <p> --rows none --extra-rows tools/gates/hero-sweep/bow-look-probe.mjs
 */
export const GATES = [{
  id: 'bow-look-probe',
  timeout: 30000,
  assert: () => {
    const C = window.__CTX__, cmb = C.combat, kit = C.player.hero?.kit;
    const matInfo = (m) => m && ({
      name: m.name, type: m.type, color: m.color?.getHexString?.(), emissive: m.emissive?.getHexString?.(), emissiveI: m.emissiveIntensity,
      map: m.map?.source?.uuid?.slice(0, 8) ?? null, normalMap: m.normalMap?.source?.uuid?.slice(0, 8) ?? null,
      roughMap: m.roughnessMap?.source?.uuid?.slice(0, 8) ?? null, metalMap: m.metalnessMap?.source?.uuid?.slice(0, 8) ?? null,
      aoMap: !!m.aoMap, rough: m.roughness, metal: m.metalness, envMap: !!m.envMap, envI: m.envMapIntensity, side: m.side,
      vc: m.vertexColors, toneMapped: m.toneMapped, key: m.customProgramCacheKey?.() ?? null, normalScale: m.normalScale?.toArray?.(),
    });
    const box = (geo, keep) => {
      const uv = geo.getAttribute('uv');
      if (!uv) return null;
      let u0 = 9, u1 = -9, v0 = 9, v1 = -9, n = 0;
      for (let i = 0; i < uv.count; i++) {
        if (!keep(i)) continue;
        const u = uv.getX(i), v = uv.getY(i);
        if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; n++;
      }
      return { n, u: [+u0.toFixed(4), +u1.toFixed(4)], v: [+v0.toFixed(4), +v1.toFixed(4)] };
    };
    // a coarse histogram of u (16 bins) for the picked vertices: where along the atlas each bow reads
    const hist = (geo, keep) => {
      const uv = geo.getAttribute('uv'), h = new Array(16).fill(0);
      if (!uv) return null;
      for (let i = 0; i < uv.count; i++) if (keep(i)) h[Math.max(0, Math.min(15, Math.floor(uv.getX(i) * 16)))]++;
      return h.join(',');
    };
    const out = {};
    const km = kit?.meshes?.[0];
    if (km) {
      const g = km.geometry, P = g.getAttribute('_piece');
      const isBow = (i) => P && (Math.round(P.getX(i)) & 2) !== 0;
      out.kit = { mat: matInfo(Array.isArray(km.material) ? km.material[0] : km.material), bowUV: box(g, isBow), bowUHist: hist(g, isBow), vHist: null };
    }
    const sab = cmb?._models?.['sabina-bow'];
    const hm = sab?.mesh;
    if (hm) {
      const g = hm.geometry, BW = g.getAttribute('_bw');
      const stave = (i) => BW && BW.getX(i) < 0.5;
      out.held = { mat: matInfo(hm.material), staveUV: box(g, stave), staveUHist: hist(g, stave), castShadow: hm.castShadow, receiveShadow: hm.receiveShadow, part: hm.userData.heroPart };
    }
    if (km) out.kit.castShadow = km.castShadow, out.kit.receiveShadow = km.receiveShadow;
    return { pass: true, detail: JSON.stringify(out) };
  },
}];
