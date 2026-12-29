/* apps/steel-bridge/engine/revitexport.js — the Revit model file of the bridge (window.SBDRevit). Classic script, no DOM.
   Created 2026-12-09 (REVX-2; engineer 2026-12-08/09: "export to Revit with true 3D geometry", Revit export first). Geometry only:
   no engineering result is computed here, and nothing here feeds a check.

   It builds, with shared/revit-export.js (window.SharedRevitExport), the same pieces the 3D view draws (ui/view3d.js, from
   SBDDrawings.model, at the same sizes and positions), as exact solids, and writes the model file that tools/revit/build_model.py
   builds in Revit (tools/revit/README.md):
     concrete (Structural Foundation families): the deck slab with its haunches; barriers, curbs, sidewalks and the median;
     steel (DirectShapes): each girder's plates (one element per girder, field sections as built), stiffeners and connection plates,
       cross-frames (angles from the Cross-frames tab) or diaphragms, the field splice plates (when the Drawings results are
       calculated), bearings (the 3D view's 20 × 4 × 16 in block, a placeholder); railings and fences (the 3D view's schematic rails
       and posts);
     repeated pieces (placed by transform): shear studs (one element per girder), splice bolts (one element per splice).
   Engineer's decisions (2026-12-08): the final state (steel under the full dead load; camber stays a report item); webs plumb and
   flanges level, the haunch taking the cross slope.

   Placement (DKG, 2026-12-09):
     - by Bridge Geometry (the deck geometry pulled on the Project tab, P.deckGeo; engine/deckgeo.js placer): every point of the model is
       mapped onto Bridge Geometry's top of deck: a girder piece takes the deck at its girder's centerline (webs plumb, flanges level),
       the deck, haunch tops and appurtenances follow the deck surface, and a cross-frame the deck at its two girders. Long pieces are
       cut at every grid step (5 ft or less) so they follow the profile. Frame: X = Easting − x0, Y = Northing − y0 (ft; x0, y0 in the
       file header), Z = elevation.
     - flat (no deck geometry pulled, or "Place by Bridge Geometry" off): the top of the deck at the entered elevation everywhere (no
       profile grade, crown or superelevation), girders straight. Frame: X along the girders from the left end of G1's first segment
       (the 3D view's x), Y to the left (Y = −(the 3D view's transverse z)), Z = elevation, Z = elev at the top of the deck.

   build(P, { tag, elev, RS, place }) -> { ok, errors, warnings, M (the SharedRevitExport model), counts, check (modelCheck), placed }
     place: false = flat even with deck geometry pulled; placed: 'geometry' | 'flat'
   fileName(P, tag) -> a file name. */
(function () {
  'use strict';
  const STEEL_PCF = 490;   // lb/ft³: the weight parameter of a steel piece (its solid volume × 490); a quantity for schedules only
  const MIN = 0.05;        // in: a plate or gap thinner than this is not drawn (Revit's short-edge tolerance is about 1/32 in)
  const n2 = v => (Math.round(v * 100) / 100).toString();

  function build(P, o) {
    const R = window.SharedRevitExport, DW = window.SBDDrawings, errors = [], warnings = [];
    if (!R) return { ok: false, errors: ['shared/revit-export.js is not loaded.'], warnings };
    if (!DW) return { ok: false, errors: ['The drawings engine is not loaded.'], warnings };
    o = o || {}; const tag = String(o.tag || '').trim();
    if (!R.TAG_RE.test(tag)) errors.push('The tag must be 1 to 16 letters, digits, - or _ (it prefixes every Revit element).');
    let G; try { G = DW.model(P); } catch (e) { G = { errors: [`The model could not be built: ${e.message}`] }; }
    if (G.errors.length) errors.push(...G.errors);
    const DG = window.SBDDeckGeo, PL = !G.errors.length && o.place !== false && DG && P.deckGeo ? DG.placer(P, G, P.deckGeo) : null;
    if (!G.errors.length && o.place !== false && P.deckGeo && P.deckGeo.use !== false && !PL) warnings.push('The deck geometry pulled from Bridge Geometry does not match this model (span or girder count): placed flat. Pull it again.');
    const elev = PL ? 0 : +o.elev;
    if (!PL && (!isFinite(elev) || o.elev === '' || o.elev == null)) errors.push('Enter the top of deck elevation (ft).');
    if (errors.length) return { ok: false, errors, warnings };
    warnings.push(...G.warnings);
    const FR = G.FR, nb = G.nb, dk = G.deck, RS = o.RS || null, Zt = i => G.ys[i] * 12, Xg = (g, s) => (g.x0 + s) * 12;
    const segAt = (g, s) => g.segs.find(q => s >= q.s0 - 1e-9 && s <= q.s1 + 1e-9) || g.segs[g.segs.length - 1];
    const Dmax = Math.max(...G.girders.map(g => g.Dmax)), tTmax = Math.max(...G.girders.map(g => g.tTmax)), tBmax = Math.max(...G.girders.map(g => g.tBmax));
    const yDeckBot = Dmax + tTmax + dk.haunch, yTop = yDeckBot + dk.ts;
    /* the 3D view's coordinates (in: x along, y up, z transverse) -> the model frame (ft). md (DKG, by Bridge Geometry only): how the point
       follows the deck (engine/deckgeo.js placer: GM(i) a piece of girder i, SM the deck surface, BM(j) across bay j), or a function of the
       point returning one. Flat: md is not used. */
    const GM = i => ({ k: 'g', i }), SM = { k: 's' }, BM = j => ({ k: 'b', j });
    const W = (p, md) => { if (!PL) return [p[0] / 12, -p[2] / 12, elev + (p[1] - yTop) / 12]; const m = typeof md === 'function' ? md(p) : md;
      return PL.map(p[0] / 12, p[2] / 12, (p[1] - yTop) / 12, m || SM); };
    /* map(poly, md): a solid built in the 3D view's inches -> the model frame. By Bridge Geometry the faces are made again (R.addFace: a face
       no longer flat is cut into triangles) */
    const map = (poly, md) => { if (!PL) return { v: poly.v.map(p => W(p)), f: poly.f };
      const Q = { v: poly.v.map(p => W(p, md)), f: [] }; poly.f.forEach(f => R.addFace(Q, f)); return R.finish(Q); };
    /* an axis-aligned (or turned by ry about the vertical, as the 3D view's rotation.y) box: centre and sizes in the 3D view's inches */
    const box = (cx, cy, cz, dx, dy, dz, ry, md) => { if (!(dx > MIN && dy > MIN && dz > MIN)) return null; const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
      const ux = [c, 0, -s], uy = [0, 1, 0], uz = [s, 0, c], o0 = [0, 1, 2].map(k => [cx, cy, cz][k] - (ux[k] * dx + uy[k] * dy + uz[k] * dz) / 2);
      return map(R.box(o0, ux, uy, uz, [dx, dy, dz]), md); };
    /* xbox(xa, xb, ya, yb, za, zb, md): a box along the girders (3D view inches); by Bridge Geometry cut at every grid step (PL.stations) */
    const xbox = (xa, xb, ya, yb, za, zb, md) => { if (!PL) return box((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2, xb - xa, yb - ya, zb - za);
      if (!(xb - xa > MIN && yb - ya > MIN && zb - za > MIN)) return null;
      return R.loft(PL.stations(xa / 12, xb / 12).map(x => [[x * 12, ya, za], [x * 12, ya, zb], [x * 12, yb, zb], [x * 12, yb, za]].map(p => W(p, md)))); };
    /* frame(p, x, z, md): an instance's placement at p (3D view inches) with the axes x, z given in the model frame of the flat placement
       ([1, 0, 0] along the girders, [0, 1, 0] to the left, [0, 0, 1] up). By Bridge Geometry the axes are carried by the mapping (1 in
       steps), x made square to z */
    const frame = (p, x, z, md) => { if (!PL) return { o: W(p), x, z };
      const o0 = W(p, md), dir = d => { const v = [d[0], d[2], -d[1]], q = W([p[0] + v[0], p[1] + v[1], p[2] + v[2]], md), e = q.map((c, k) => c - o0[k]), l = Math.hypot(...e) || 1; return e.map(c => c / l); };
      const zz = dir(z), x0 = dir(x), dd = x0[0] * zz[0] + x0[1] * zz[1] + x0[2] * zz[2], xx = x0.map((c, k) => c - dd * zz[k]), l = Math.hypot(...xx) || 1;
      return { o: o0, x: xx.map(c => c / l), z: zz }; };
    /* plan rings across the deck (by Bridge Geometry): X(v, Yt) between the first and last bearing lines, v at every grid step */
    const kN0 = G.sup.length - 1, xAlong = (v, yt) => { const a = FR.xb(0, 0) + (FR.xb(0, nb - 1) - FR.xb(0, 0)) * (yt - G.ys[0]) / ((G.ys[nb - 1] - G.ys[0]) || 1),
      b = FR.xb(kN0, 0) + (FR.xb(kN0, nb - 1) - FR.xb(kN0, 0)) * (yt - G.ys[0]) / ((G.ys[nb - 1] - G.ys[0]) || 1); return a + v * (b - a); };
    const vs = () => { const Lx = Math.max(xAlong(1, G.ys[0]) - xAlong(0, G.ys[0]), xAlong(1, G.ys[nb - 1]) - xAlong(0, G.ys[nb - 1])); return PL.stations(0, Lx).map(x => x / Lx); };
    /* ringLoft(sec, md): sec = [[Yt (ft), y (3D view in)], …], a closed cross-section, lofted along the deck's length */
    const ringLoft = (sec, md) => R.loft(vs().map(v => sec.map(([yt, y]) => W([xAlong(v, yt) * 12, y, yt * 12], md))));
    const lvl = PL ? Math.floor(PL.zMin - (yTop + tBmax + 12) / 12) : Math.floor(elev - (yTop + tBmax + 12) / 12);
    const M = R.model({ tag, name: (P.project && P.project.name) || 'Steel bridge', source: 'All-Structural Steel Bridge (apps/steel-bridge)',
      coords: PL ? `X = Easting - ${PL.origin.x}, Y = Northing - ${PL.origin.y} (ft, Bridge Geometry's plan coordinates), Z = elevation; placed by Bridge Geometry's top of deck (alignment, profile, cross slope; pulled ${(P.deckGeo.source || {}).producedAt || ''})`
        : 'X along the girders from the left end of G1 (ft), Y to the left, Z = elevation; placed flat: top of deck at the entered elevation (no profile, crown or superelevation)',
      level: { name: `${tag} Datum EL ${lvl.toFixed(2)}`, elev: lvl }, ...(PL ? { frame: { x0: PL.origin.x, y0: PL.origin.y, x: 'Easting', y: 'Northing' } } : {}) });
    const vol = polys => polys.reduce((a, p) => a + R.volume(p), 0), wt = polys => `${Math.round(vol(polys) * STEEL_PCF)} lb`;
    const GR = G.mat || {}, grade = k => (GR[k] ? String(GR[k]) : ''), counts = {};
    const add = (k, n) => { counts[k] = (counts[k] || 0) + (n == null ? 1 : n); };
    const keep = a => a.filter(Boolean);

    // girders: the plates of each field section, one element per girder
    G.girders.forEach(g => { const z = Zt(g.i), polys = [], sz = [];
      g.segs.forEach(s => { const xa = Xg(g, s.s0), xb = Xg(g, s.s1), md = GM(g.i);
        polys.push(...keep([xbox(xa, xb, s.D, s.D + s.topT, z - s.topB / 2, z + s.topB / 2, md), xbox(xa, xb, 0, s.D, z - s.tw / 2, z + s.tw / 2, md), xbox(xa, xb, -s.botT, 0, z - s.botB / 2, z + s.botB / 2, md)]));
        sz.push(`${n2(s.s0)}-${n2(s.s1)} ft: TF ${n2(s.topB)} x ${n2(s.topT)}, web ${n2(s.D)} x ${n2(s.tw)}, BF ${n2(s.botB)} x ${n2(s.botT)}${s.shape ? ` (${s.shape})` : ''}`); });
      M.comp({ id: g.label, name: `Girder ${g.label}`, material: 'steel', category: 'framing', stage: 'steel', polys,
        params: { Mark: g.label, 'Field sections (in)': sz.join('; '), 'Grade top flange': grade('top'), 'Grade web': grade('web'), 'Grade bottom flange': grade('bot'), 'Weight': wt(polys) } }); add('girders'); });

    // deck slab (the skewed plan outline) and the haunches (top flange to the deck soffit), one concrete piece
    { const kN = G.sup.length - 1, ext = (k, zz) => { const ax = FR.xb(k, 0), bx = FR.xb(k, nb - 1), az = G.ys[0], bz = G.ys[nb - 1]; return (ax + (bx - ax) * (zz - az) / (bz - az || 1)) * 12; };
      const z0 = -dk.ohL * 12, z1 = (G.ys[nb - 1] + dk.ohR) * 12, polys = [];
      if (dk.ts > MIN && PL) {   // by Bridge Geometry: the slab's top on the deck surface, its points at the deck edges, the crown points and the girders
        const yt = [...new Set([z0 / 12, z1 / 12, ...G.ys, ...PL.breaks].map(v => Math.round(v * 1e4) / 1e4))].filter(v => v >= z0 / 12 && v <= z1 / 12).sort((a, b) => a - b);
        polys.push(ringLoft([...yt.map(v => [v, yTop]), ...yt.slice().reverse().map(v => [v, yDeckBot])], SM)); }
      else if (dk.ts > MIN) { const pl = [[ext(0, z0 / 12), z0], [ext(kN, z0 / 12), z0], [ext(kN, z1 / 12), z1], [ext(0, z1 / 12), z1]].map(([x, zz]) => [x / 12, -zz / 12]);
        polys.push(R.prism(pl, () => elev - dk.ts / 12, () => elev)); }
      if (dk.tX > 0 && dk.ts > MIN) { const tf = i => { const g = G.girders.find(q => q.i === i); return g ? g.segs[0].topB / 2 : 0; }, yb = yDeckBot - dk.tX;   // DKOH (2026-12-16): the thickened overhangs, deck edge to the exterior flange tip
        [[z0, Zt(0) - tf(0)], [Zt(nb - 1) + tf(nb - 1), z1]].forEach(([za, zb]) => { if (!(zb - za > MIN)) return;
          if (PL) polys.push(ringLoft([[za / 12, yDeckBot], [zb / 12, yDeckBot], [zb / 12, yb], [za / 12, yb]], SM));
          else { const pl = [[ext(0, za / 12), za], [ext(kN, za / 12), za], [ext(kN, zb / 12), zb], [ext(0, zb / 12), zb]].map(([x, zz]) => [x / 12, -zz / 12]);
            polys.push(R.prism(pl, () => elev - (dk.ts + dk.tX) / 12, () => elev - dk.ts / 12)); } }); }
      // haunch: by Bridge Geometry its bottom on the level top flange and its top on the deck soffit (it takes the cross slope)
      G.girders.forEach(g => { const z = Zt(g.i), md = p => (p[1] >= yDeckBot - 1e-6 ? SM : GM(g.i)); g.segs.forEach(s => { const b = xbox(Xg(g, s.s0), Xg(g, s.s1), s.D + s.topT, yDeckBot, z - s.topB / 2, z + s.topB / 2, md); if (b) polys.push(b); }); });
      if (polys.length) { M.comp({ id: 'DECK', name: 'Deck slab and haunches', material: 'concrete', stage: 'deck', polys,
        info: `slab ${n2(dk.ts)} in${dk.tX > 0 ? `, thickened overhangs ${n2(dk.ts + dk.tX)} in to the exterior flange tips` : ''}, haunch ${n2(dk.haunch)} in over the bearings (level top flange; the 3D view's haunch)${PL ? '; the slab and the haunch tops on Bridge Geometry\'s deck surface' : ''}`, params: { 'Slab thickness': `${n2(dk.ts)} in`, Haunch: `${n2(dk.haunch)} in` } }); add('deck'); }

      // appurtenances (the 3D view's: a barrier by its geometry is its outline; others are prisms; rails and fences are schematic)
      let na = 0;
      const pr = (za, zb, yb, hgt) => { if (!(zb - za > MIN) || !(hgt > MIN)) return null;
        if (PL) return ringLoft([[za / 12, yb], [zb / 12, yb], [zb / 12, yb + hgt], [za / 12, yb + hgt]], SM);
        const pl = [[ext(0, za / 12), za], [ext(kN, za / 12), za], [ext(kN, zb / 12), zb], [ext(0, zb / 12), zb]].map(([x, zz]) => [x / 12, -zz / 12]);
        return R.prism(pl, () => elev + (yb - yTop) / 12, () => elev + (yb + hgt - yTop) / 12); };
      if (G.app) G.app.items.forEach(a => { const yb = yTop + a.y0, id = `APP${++na}`;
        if (a.k === 'bar' && a.geo) { const sec = DW.barPts(a).map(([x, y]) => [z0 + x * 12, yTop + y]);
          const at = (k, [zz, y]) => W([ext(k, zz / 12), y, zz]), P0 = PL ? ringLoft(sec.map(([zz, y]) => [zz / 12, y]), SM) : R.loft([sec.map(q => at(0, q)), sec.map(q => at(kN, q))]); M.comp({ id, name: a.lbl || 'Barrier', material: 'concrete', stage: 'appurtenances', polys: [P0], info: 'barrier outline (Cross-section tab)' }); add('appurtenances'); }
        else if (a.k === 'sw' || a.k === 'med' || a.k === 'curb' || a.k === 'bar') { const p = pr(z0 + a.x0 * 12, z0 + a.x1 * 12, yb, a.h);
          if (p) { M.comp({ id, name: a.lbl || ({ sw: 'Sidewalk', med: 'Median', curb: 'Curb', bar: 'Barrier' })[a.k], material: 'concrete', stage: 'appurtenances', polys: [p],
            info: a.k === 'bar' ? 'entered barrier: a block of its width and the 3D view\'s 34 in height (enter its geometry for the true outline)' : '' }); add('appurtenances'); } }
        else if (a.k === 'rail' || a.k === 'fence') { const zz = z0 + a.x * 12, polys = keep([pr(zz - 1.5, zz + 1.5, yb + a.h - 3, 3), pr(zz - 1.5, zz + 1.5, yb + a.h * 0.55 - 1.5, 3)]);
          const xa = ext(0, zz / 12), xb = ext(kN, zz / 12), n = Math.max(1, Math.round((xb - xa) / 96));
          for (let q = 0; q <= n; q++) { const b = box(xa + (xb - xa) * q / n, yb + a.h / 2, zz, 3, a.h, 3); if (b) polys.push(b); }
          if (polys.length) { M.comp({ id, name: a.lbl || (a.k === 'rail' ? 'Railing' : 'Fence'), material: 'steel', category: 'railing', stage: 'appurtenances', polys,
            info: 'schematic (the 3D view): two 3 in rails and 3 in posts at about 8 ft; not the railing\'s detailed parts' }); add('appurtenances'); } } }); }

    // stiffeners and connection plates (the 3D view's sizes and positions), one element per girder
    { const ty = (G.stf && G.stf.transverse && G.stf.transverse.types) || {}, cp = ty.B || { bt: 6, tp: 0.5 }, ts = ty.A || cp, bty = (G.stf && G.stf.bearing && G.stf.bearing.types) || {};
      G.girders.forEach(g => { const z = Zt(g.i), polys = [];
        g.cps.forEach(q => { const s = segAt(g, q.s); polys.push(box(Xg(g, q.s), s.D / 2, z + q.side * (s.tw / 2 + cp.bt / 2), +cp.tp, s.D, +cp.bt, 0, GM(g.i))); });
        g.bear.forEach((b, k) => { const bs = (k === 0 || k === g.bear.length - 1 ? bty.A : bty.B) || { np: 1, bt: 7, tp: 0.75, sp: 0 }, s = segAt(g, b), np = Math.max(1, Math.round(+bs.np || 1)), sp = +bs.sp || 0, g0 = (np - 1) * sp;
          for (let q = 0; q < np; q++) { const x = Xg(g, b) - g0 / 2 + q * sp; [-1, 1].forEach(sg => polys.push(box(x, s.D / 2, z + sg * (s.tw / 2 + bs.bt / 2), +bs.tp, s.D, +bs.bt, 0, GM(g.i)))); } });
        if (DW.jackMarks) DW.jackMarks(G).forEach(m => { const x0 = g.bear[m.k] + m.dx, s = segAt(g, x0); for (let q = 0; q < m.t.np; q++) [-1, 1].forEach(sg => polys.push(box(Xg(g, x0) + (q - (m.t.np - 1) / 2) * m.t.sp, s.D / 2, z + sg * (s.tw / 2 + m.t.bt / 2), m.t.tp, s.D, m.t.bt, 0, GM(g.i)))); });   // SBJACK2
        const sg = g.i === 0 ? 1 : -1; g.stiff.forEach(x => { const s = segAt(g, x); polys.push(box(Xg(g, x), s.D / 2 + 2, z + sg * (s.tw / 2 + ts.bt / 2), +ts.tp, s.D - 4, +ts.bt, 0, GM(g.i))); });
        const ps = keep(polys); if (ps.length) { M.comp({ id: `STF_${g.label}`, name: `Stiffeners and connection plates ${g.label}`, material: 'steel', category: 'connection', stage: 'steel', polys: ps,
          params: { Mark: `${g.label} stiffeners`, Pieces: String(ps.length), Weight: wt(ps) } }); add('stiffener sets'); } }); }

    // field splices: plates and every bolt (the Field splices design, when the Drawings results are calculated)
    let nSpl = 0, nNo = 0;
    G.girders.forEach(g => { const z = Zt(g.i); g.spl.forEach((x, k) => { const R0 = DW.splR ? DW.splR(RS, g, k) : null, xc = Xg(g, x);
      if (!R0) { nNo++; return; }
      const F = R0.fl, Wb = R0.web, D = R0.D, sl = segAt(g, x - 1e-6), sr = segAt(g, x + 1e-6), tT = Math.max(sl.topT, sr.topT), tB = Math.max(sl.botT, sr.botT), tw = Math.max(sl.tw, sr.tw);
      const wpL = R0.gap + 2 * (Wb.ew + (Wb.ncw - 1) * Wb.sh + Wb.ewp);
      const md = GM(g.i), polys = keep([box(xc, D + tT + F.top.to / 2, z, F.top.Lpl, F.top.to, F.top.bo, 0, md), box(xc, -tB - F.bot.to / 2, z, F.bot.Lpl, F.bot.to, F.bot.bo, 0, md),
        ...[-1, 1].map(sg => box(xc, D / 2, z + sg * (tw / 2 + Wb.twp / 2), wpL, Wb.hw, Wb.twp, 0, md))]);
      const id = `SPL_${g.label}_${k + 1}`; M.comp({ id, name: `Field splice ${g.label}-${k + 1} plates`, material: 'steel', category: 'connection', stage: 'splices', polys,
        params: { Mark: `${g.label}-S${k + 1}`, Weight: wt(polys) } }); nSpl++;
      // bolts: a shank of the bolt diameter through the plates and the flange (or web), 1 in past each face
      const db = +(R0.bolt && (R0.bolt.d || R0.bolt.dia)) || 0.875, at = [];
      const pt = (p, ax) => frame(p, [1, 0, 0], ax, md);
      [['top', D, tT + F.top.to, [0, 0, 1]], ['bot', -tB - F.bot.to, tB + F.bot.to, [0, 0, 1]]].forEach(([kk, y0, grip, ax]) => { const f = F[kk];
        for (const sd of [-1, 1]) for (let r = 0; r < f.nr; r++) for (let q = 0; q < f.nl; q++) [1, -1].forEach(sg => at.push(pt([xc + sd * (R0.gap / 2 + f.ef + r * f.s), y0 - 1, z + sg * (f.g0 + q * f.g)], ax))); });
      const gw = tw + 2 * Wb.twp;
      Wb.bolts.forEach(b => [-1, 1].forEach(sd => at.push(frame([xc + sd * (R0.gap / 2 + Wb.xbar) + b.dx, D / 2 + b.dy, z + gw / 2 + 1], [1, 0, 0], [0, 1, 0], md))));
      const nF = at.length - Wb.bolts.length * 2, Lf = Math.max(tT + F.top.to, tB + F.bot.to) + 2, Lw = gw + 2;
      if (nF > 0) M.inst({ id: `${id}_FB`, name: `Field splice ${g.label}-${k + 1} flange bolts`, category: 'connection', stage: 'splices', merge: true, params: { Size: `${n2(db)} in`, Count: String(nF) },
        poly: R.prism(R.circle(0, 0, db / 24, 12), () => 0, () => Lf / 12), at: at.slice(0, nF) });
      if (at.length > nF) M.inst({ id: `${id}_WB`, name: `Field splice ${g.label}-${k + 1} web bolts`, category: 'connection', stage: 'splices', merge: true, params: { Size: `${n2(db)} in`, Count: String(at.length - nF) },
        poly: R.prism(R.circle(0, 0, db / 24, 12), () => 0, () => Lw / 12), at: at.slice(nF) });
      add('splice bolts', at.length); }); });
    if (nSpl) add('field splices', nSpl);
    if (nNo) warnings.push(`${nNo} field splice${nNo > 1 ? 's are' : ' is'} not exported: calculate the results (Drawings tab or the 3D view's "Calculate results") to include the splice plates and bolts.`);

    // shear studs by pitch zone (rows of nr across the flange, 4d apart), one element per girder
    { const d = +((P.studs || {}).d) || 0.875, hs = +((P.studs || {}).h) || 6;
      G.girders.forEach(g => { const z = Zt(g.i), at = [];
        g.studs.forEach(zn => { const n = Math.max(1, zn.nr || 3), sp = 4 * d, p = zn.p || 12;
          for (let x = zn.s0 * 12 + p / 2; x < zn.s1 * 12; x += p) { const s = segAt(g, x / 12); for (let q = 0; q < n; q++) at.push(frame([Xg(g, 0) + x, s.D + s.topT, z + (q - (n - 1) / 2) * sp], [1, 0, 0], [0, 0, 1], GM(g.i))); } });
        if (at.length) { M.inst({ id: `STUD_${g.label}`, name: `Shear studs ${g.label}`, category: 'connection', stage: 'studs', merge: true,
          params: { Size: `${n2(d)} in x ${n2(hs)} in`, Count: String(at.length) }, poly: R.prism(R.circle(0, 0, d / 24, 12), () => 0, () => hs / 12), at }); add('studs', at.length); } }); }

    // cross-frames on their work points: diaphragms (web and flanges) or angles (the Cross-frames tab's sections) along the members
    { const dia = G.cf.dia, CFm = window.SBDCrossframes; let mem = null;
      if (!dia && CFm && CFm.inputsOf) { try { const I = CFm.inputsOf(P, {}), mm = I && I.p && I.p.mem; if (mm) { mem = {}; ['top', 'bot', 'diag'].forEach(k => { const m = mm[k]; if (!m) return;
        const dims = m.sec === 'custom' ? [+m.b1, +m.b2, +m.t] : CFm.ANGLES[m.sec]; if (dims && dims.every(v => v > 0)) mem[k] = { dims, name: m.sec === 'custom' ? `L${m.b1}x${m.b2}x${m.t}` : m.sec }; }); } } catch (e) { mem = null; } }
      if (!dia && !mem) warnings.push('Cross-frame members not exported: their angle sections could not be read from the Cross-frames tab.');
      const bayZ = j => { const a = G.girders[j], b = G.girders[j + 1] || a, dg = g => g.Dmax + g.tTmax + g.tBmax;
        const s = (b.Dmax < a.Dmax - 1e-9 || (Math.abs(b.Dmax - a.Dmax) <= 1e-9 && dg(b) < dg(a) - 1e-9)) ? b : a, Dt = dg(s), h = Math.min(G.cf.h > 0 ? G.cf.h : s.Dmax * 0.8, Dt - 4), yb = -s.tBmax + (Dt - h) / 2;
        return { yb, yt: yb + h, ym: -s.tBmax + Dt / 2 }; };
      /* an angle along A -> B (3D view inches): legs b1 (horizontal) and b2 (vertical), heel on the line */
      const angle = (A, B, dims, md) => { const [b1, b2, t] = dims, d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d); if (!(L > 1)) return null;
        const ux = d.map(v => v / L), up = [0, 1, 0], c = [ux[1] * up[2] - ux[2] * up[1], ux[2] * up[0] - ux[0] * up[2], ux[0] * up[1] - ux[1] * up[0]], lc = Math.hypot(...c) || 1;
        const uy = c.map(v => v / lc), uz = [uy[1] * ux[2] - uy[2] * ux[1], uy[2] * ux[0] - uy[0] * ux[2], uy[0] * ux[1] - uy[1] * ux[0]];
        const sec = [[0, 0], [b1, 0], [b1, t], [t, t], [t, b2], [0, b2]], ring = l => sec.map(([a, b]) => W([0, 1, 2].map(k => A[k] + ux[k] * l + uy[k] * a + uz[k] * b), md));
        return R.loft([ring(0), ring(L)]); };
      let nx = 0;
      FR.frames.forEach((f, fi) => { const { yb, yt, ym } = bayZ(f.bay), za = Zt(f.bay), zc = Zt(f.bay + 1), xa = f.xa * 12, xc = f.xc * 12, polys = [];
        if (dia) { const DX = f.type === 'sup' ? dia.end : dia.int, dx = xc - xa, dz = zc - za, L = Math.hypot(dx, dz), Lm = Math.max(1, L - 2 * dia.gap), ry = Math.atan2(-dz, dx), ux = dx / L, uz = dz / L, cx = (xa + xc) / 2, cz = (za + zc) / 2;
          const pc = (off, y, sy, sz, Ls) => polys.push(box(cx - uz * off, y, cz + ux * off, Ls || Lm, sy, sz, ry, BM(f.bay)));
          const CPv = f.type === 'sup' ? dia.copeE : dia.copeI, Lf = c => Math.max(1, Lm - 2 * (c > 0 && CPv ? CPv.cL : 0)), fo = DX.chS ? (DX.bf - DX.tw) / 2 : 0;
          pc(0, ym, DX.d - 2 * DX.tf, DX.tw); pc(fo, ym + (DX.d - DX.tf) / 2, DX.tf, DX.bf, Lf(CPv && CPv.cT)); pc(fo, ym - (DX.d - DX.tf) / 2, DX.tf, DX.bf, Lf(CPv && CPv.cB)); }
        else if (mem) { const A = [xa, yb, za], At = [xa, yt, za], Bb = [xc, yb, zc], Bt = [xc, yt, zc], m = k => (mem[k] || mem.diag || mem.top).dims, bm = BM(f.bay), ang = (a, b, d) => angle(a, b, d, bm);
          polys.push(ang(A, Bb, m('bot')), ang(At, Bt, m('top')));
          if ((G.cf.type === 'Kb' || G.cf.type === 'K') && f.type !== 'sup') { const Mb = [(xa + xc) / 2, yb, (za + zc) / 2]; polys.push(ang(At, Mb, m('diag')), ang(Bt, Mb, m('diag'))); }
          else if (G.cf.type === 'Kt' && f.type !== 'sup') { const Mt = [(xa + xc) / 2, yt, (za + zc) / 2]; polys.push(ang(A, Mt, m('diag')), ang(Bb, Mt, m('diag'))); }
          else polys.push(ang(A, Bt, m('diag')), ang(At, Bb, m('diag'))); }
        const ps = keep(polys); if (ps.length) { M.comp({ id: `XF${fi + 1}`, name: `${dia ? 'Diaphragm' : 'Cross-frame'} ${fi + 1} (bay ${f.bay + 1}-${f.bay + 2})`, material: 'steel', category: 'framing', stage: 'crossframes', polys: ps,
          params: { Mark: `XF${fi + 1}`, Type: dia ? 'diaphragm' : `${G.cf.type}-frame${f.type === 'sup' ? ' (support)' : ''}`, Members: dia ? '' : ['top', 'bot', 'diag'].map(k => mem[k] ? `${k} ${mem[k].name}` : '').filter(Boolean).join(', '), Weight: wt(ps) } }); nx++; } });
      if (nx) add('cross-frames', nx); }

    // bearings (the 3D view's 20 × 4 × 16 in block below each bearing point: a placeholder until the bearing design is linked)
    G.girders.forEach(g => g.bear.forEach((b, k) => { const p = box(Xg(g, b), -g.tBmax - 2, Zt(g.i), 20, 4, 16, 0, GM(g.i)); if (!p) return;
      M.comp({ id: `BRG_${g.label}_${k + 1}`, name: `Bearing ${g.label} support ${k + 1}`, material: 'elastomer', category: 'bearing', stage: 'bearings', polys: [p], info: 'placeholder block, 20 x 4 x 16 in (the 3D view)', params: { Mark: `B-${g.label}-${k + 1}` } }); add('bearings'); }));

    // REVX-4 (2026-12-09; engineer: framing plan, girder elevations, typical section, with dimensions, on the first title block loaded):
    // the sheets block (FORMAT.md): every point through W, so flat and placed by Bridge Geometry alike
    if (o.sheets !== false) { try { sheetsOf(); add('sheet views', M.sheets.views.length); } catch (e) { warnings.push(`Sheets not added: ${e.message}`); } }
    function sheetsOf() {
      const r4 = v => Math.round(v * 1e4) / 1e4, P3 = a => a.map(r4), sub = (a, b) => a.map((c, k) => c - b[k]), addv = (a, b) => a.map((c, k) => c + b[k]), mul = (a, k) => a.map(c => c * k);
      const hz = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l, 0]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1], right = d => [d[1], -d[0], 0];
      const yS = Dmax + tTmax, yB = -tBmax - 4;   // 3D view inches: top of steel, bottom of the bearing blocks
      const pt = (g, xft, y) => W([xft * 12, y, Zt(g.i)], GM(g.i)), dk_ = (xft, yt) => W([xft * 12, yTop, yt * 12], SM);
      const gs = G.girders, nS = G.sup.length, lab = k => (k === 0 ? 'A1' : k === nS - 1 ? 'A2' : `P${k}`);
      const xS = g => Xg(g, 0) / 12, xE = g => Xg(g, g.segs[g.segs.length - 1].s1) / 12, xBr = (g, k) => Xg(g, g.bear[k]) / 12;
      const g0 = gs[0], d0 = hz(sub(pt(g0, xBr(g0, nS - 1), yS), pt(g0, xBr(g0, 0), yS))), nR = right(d0);
      // girders ordered left to right (by their offset along nR); the bays between them
      const ord = gs.slice().sort((a, b) => dot(pt(a, xBr(a, 0), yS), nR) - dot(pt(b, xBr(b, 0), yS), nR)), off = g => dot(pt(g, xBr(g, 0), yS), nR);
      const bayR = g => { const i = ord.indexOf(g); return i < ord.length - 1 ? off(ord[i + 1]) - off(g) : null; }, bayL = g => { const i = ord.indexOf(g); return i > 0 ? off(g) - off(ord[i - 1]) : null; };
      const sMin = Math.min(...ord.slice(1).map((g, i) => off(g) - off(ord[i]))) || 8, eL = -dk.ohL, eR = G.ys[nb - 1] + dk.ohR;
      const grids = [], planes = [], views = [];
      // grids: girder lines (chord from the girder's start to its end, 10 ft beyond) and bearing lines (first to last girder, past the deck edges)
      gs.forEach(g => { const a = pt(g, xS(g), yS), b = pt(g, xE(g), yS), d = hz(sub(b, a)); grids.push({ name: g.label, a: P3(addv(a, mul(d, -10))), b: P3(addv(b, mul(d, 10))) }); });
      for (let k = 0; k < nS; k++) { const a = pt(ord[0], xBr(ord[0], k), yS), b = pt(ord[ord.length - 1], xBr(ord[ord.length - 1], k), yS), d = hz(sub(b, a)), e = Math.max(dk.ohL, dk.ohR) + 6;
        grids.push({ name: lab(k), a: P3(addv(a, mul(d, -e))), b: P3(addv(b, mul(d, e))) }); }
      // reference planes square to each girder at its bearings and field splices (the elevations' and the plan's dimensions)
      const pln = (g, xft, name) => { const p = pt(g, xft, yS), xa = Math.max(0, xft - 1), d = hz(sub(pt(g, xa + 2, yS), pt(g, xa, yS))), n = right(d), h = Math.max(bayR(g) || 0, bayL(g) || 0, 6) / 2 + 2;
        planes.push({ name, a: P3(addv(p, mul(n, -h))), b: P3(addv(p, mul(n, h))) }); return name; };
      const brN = gs.map(g => g.bear.map((_, k) => pln(g, xBr(g, k), `${lab(k)} ${g.label}`)));
      const spN = gs.map(g => g.spl.map((x, k) => pln(g, Xg(g, x) / 12, `FS${k + 1} ${g.label}`)));
      // framing plan: deck and appurtenances hidden; crop to the grids
      const all = grids.flatMap(q => [q.a, q.b]), zs = [];
      gs.forEach(g => [xS(g), xE(g)].forEach(x => { zs.push(pt(g, x, yB)[2], dk_(x, eL)[2], dk_(x, eR)[2]); }));
      const hide = M.components.filter(c => c.stage === 'deck' || c.stage === 'appurtenances').map(c => c.id);
      const gR = ord[ord.length - 1], s1 = (xBr(g0, 0) + xBr(g0, 1)) / 2;
      const planDims = [{ name: 'girder spacing', refs: ord.map(g => g.label), at: P3(pt(g0, s1, yS)), dir: nR, away: d0, rows: 0 },
        { name: 'spans', refs: brN[gs.indexOf(gR)], at: P3(addv(pt(gR, xBr(gR, 0), yS), mul(nR, dk.ohR))), dir: d0, away: nR, rows: 1 }];
      if (brN[gs.indexOf(gR)].length > 2) planDims.push({ name: 'overall', refs: [brN[gs.indexOf(gR)][0], brN[gs.indexOf(gR)].slice(-1)[0]], at: planDims[1].at, dir: d0, away: nR, rows: 2 });
      views.push({ id: 'PLAN', kind: 'plan', name: 'Framing plan', hide, xy: [[Math.min(...all.map(q => q[0])) - 8, Math.min(...all.map(q => q[1])) - 8], [Math.max(...all.map(q => q[0])) + 8, Math.max(...all.map(q => q[1])) + 8]].map(P3),
        z: [r4(Math.min(...zs)), r4(Math.max(...zs))], dims: planDims });
      // girder elevations: looking at the girder from its right side, stations to the right; the cut half a bay to its right, the view
      // half a bay past it (the next girder left out). One view per girder, or per span where the girder's plan line bends off its chord
      const elevIds = [];
      gs.forEach(g => { const xsAll = [xS(g), ...g.bear.map((_, k) => xBr(g, k)), ...g.spl.map(x => Xg(g, x) / 12), xE(g)];
        const A = pt(g, xS(g), yS), B = pt(g, xE(g), yS), dC = hz(sub(B, A)), dev = Math.max(...xsAll.map(x => Math.abs(dot(sub(pt(g, x, yS), A), right(dC)))));
        const runs = dev <= sMin / 8 ? [[xS(g), xE(g)]] : g.bear.slice(0, -1).map((_, k) => [k === 0 ? xS(g) : xBr(g, k), k === nS - 2 ? xE(g) : xBr(g, k + 1)]);
        const cut = (bayR(g) || bayL(g) || 8) / 2, dep = cut + (bayL(g) || 6) / 2;
        runs.forEach(([xa, xb], ri) => { const a = pt(g, xa, yS), b = pt(g, xb, yS), d = hz(sub(b, a)), n = right(d), O = addv(a, mul(n, cut)), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const xr = xsAll.filter(x => x >= xa - 1e-6 && x <= xb + 1e-6), zb = xr.map(x => pt(g, x, yB)[2]), zt = xr.map(x => dk_(x, G.ys[g.i])[2] + 3.5);
          const h0 = Math.min(...zb) - O[2] - 1, h1 = Math.max(...zt) - O[2] + 1, at = [O[0], O[1], O[2] + h0 + 1];
          const inR = (n_, x) => x >= xa - 1e-6 && x <= xb + 1e-6, brs = g.bear.map((_, k) => [xBr(g, k), brN[gs.indexOf(g)][k]]).filter(q => inR(0, q[0])), sps = g.spl.map((x, k) => [Xg(g, x) / 12, spN[gs.indexOf(g)][k]]).filter(q => inR(0, q[0]));
          const dims = [];
          if (sps.length && brs.length) dims.push({ name: 'bearings and splices', refs: brs.concat(sps).sort((p, q) => p[0] - q[0]).map(q => q[1]), at: P3(at), dir: d, away: [0, 0, -1], rows: 1 });
          if (brs.length > 1) dims.push({ name: 'spans', refs: brs.map(q => q[1]), at: P3(at), dir: d, away: [0, 0, -1], rows: dims.length + 1 });
          const id = `E_${g.label}${runs.length > 1 ? '_' + (ri + 1) : ''}`; elevIds.push(id);
          views.push({ id, kind: 'section', name: `Girder ${g.label} elevation${runs.length > 1 ? `, span ${ri + 1}` : ''}`, o: P3(O), x: d, up: [0, 0, 1], w: [-3, r4(L + 3)], h: [r4(h0), r4(h1)], depth: r4(dep), dims }); }); });
      // typical section: at mid-span 1 of the first girder, looking up-station; deck edges as planes
      const c0 = pt(g0, s1, yS), xm = yt => { const q = dk_(s1, yt); return q; }, EL = xm(eL), ER = xm(eR);
      const wL = dot(sub(EL, c0), nR), wR = dot(sub(ER, c0), nR), lo = Math.min(...gs.map(g => pt(g, s1, yB)[2])), hi = Math.max(EL[2], ER[2], ...gs.map(g => dk_(s1, G.ys[g.i])[2]));
      const lr = [EL, ER].sort((p, q) => dot(p, nR) - dot(q, nR));
      planes.push({ name: 'DECK L', a: P3(addv(lr[0], mul(d0, -6))), b: P3(addv(lr[0], mul(d0, 6))) }, { name: 'DECK R', a: P3(addv(lr[1], mul(d0, -6))), b: P3(addv(lr[1], mul(d0, 6))) });
      const tAt = [c0[0], c0[1], hi + 3];
      views.push({ id: 'TYP', kind: 'section', name: 'Typical section', o: P3(c0), x: nR, up: [0, 0, 1], w: [r4(Math.min(wL, wR) - 3), r4(Math.max(wL, wR) + 3)], h: [r4(lo - c0[2] - 2), r4(hi - c0[2] + 5)], depth: 2,
        dims: [{ name: 'deck and girders', refs: ['DECK L', ...ord.map(g => g.label), 'DECK R'], at: P3(tAt), dir: nR, away: [0, 0, 1], rows: 1 }, { name: 'deck width', refs: ['DECK L', 'DECK R'], at: P3(tAt), dir: nR, away: [0, 0, 1], rows: 2 }] });
      M.setSheets({ grids, planes, views, sheets: [{ name: 'Framing plan', views: ['PLAN'] }, { name: 'Girder elevations', views: elevIds }, { name: 'Typical section', views: ['TYP'] }] });
    }

    const check = R.modelCheck(M);
    return { ok: check.length === 0, errors: check.map(c => `${c.id} piece ${c.piece}: ${c.problems.join('; ')}`), warnings, M, counts, check, placed: PL ? 'geometry' : 'flat' };
  }
  const fileName = (P, tag) => `${((P.project && P.project.name) || 'steel-bridge').replace(/[^\w.-]+/g, '_')}_${tag}_revit.json`;
  window.SBDRevit = { build, fileName, STEEL_PCF };
})();
