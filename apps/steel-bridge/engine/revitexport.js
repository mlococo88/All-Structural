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
   flanges level, the haunch taking the cross slope. Until the Bridge Geometry → Steel Bridge channel is built, the bridge is placed
   flat: the top of the deck at the entered elevation everywhere (no profile grade, crown or superelevation), girders straight.

   Frame (ft): X along the girders from the left end of G1's first segment (the 3D view's x), Y to the left (G1 is the left girder,
   Y = −(the 3D view's transverse z)), Z = elevation, Z = elev at the top of the deck.

   build(P, { tag, elev, RS }) -> { ok, errors, warnings, M (the SharedRevitExport model), counts, check (modelCheck) }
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
    o = o || {}; const tag = String(o.tag || '').trim(), elev = +o.elev;
    if (!R.TAG_RE.test(tag)) errors.push('The tag must be 1 to 16 letters, digits, - or _ (it prefixes every Revit element).');
    if (!isFinite(elev) || o.elev === '' || o.elev == null) errors.push('Enter the top of deck elevation (ft).');
    let G; try { G = DW.model(P); } catch (e) { G = { errors: [`The model could not be built: ${e.message}`] }; }
    if (G.errors.length) errors.push(...G.errors);
    if (errors.length) return { ok: false, errors, warnings };
    warnings.push(...G.warnings);
    const FR = G.FR, nb = G.nb, dk = G.deck, RS = o.RS || null, Zt = i => G.ys[i] * 12, Xg = (g, s) => (g.x0 + s) * 12;
    const segAt = (g, s) => g.segs.find(q => s >= q.s0 - 1e-9 && s <= q.s1 + 1e-9) || g.segs[g.segs.length - 1];
    const Dmax = Math.max(...G.girders.map(g => g.Dmax)), tTmax = Math.max(...G.girders.map(g => g.tTmax)), tBmax = Math.max(...G.girders.map(g => g.tBmax));
    const yDeckBot = Dmax + tTmax + dk.haunch, yTop = yDeckBot + dk.ts;
    /* the 3D view's coordinates (in: x along, y up, z transverse) -> the model frame (ft) */
    const W = p => [p[0] / 12, -p[2] / 12, elev + (p[1] - yTop) / 12];
    const map = poly => ({ v: poly.v.map(W), f: poly.f });
    const vec = p => [p[0], -p[2], p[1]];   // a direction in the 3D view -> the model frame
    /* an axis-aligned (or turned by ry about the vertical, as the 3D view's rotation.y) box: centre and sizes in the 3D view's inches */
    const box = (cx, cy, cz, dx, dy, dz, ry) => { if (!(dx > MIN && dy > MIN && dz > MIN)) return null; const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
      const ux = [c, 0, -s], uy = [0, 1, 0], uz = [s, 0, c], o0 = [0, 1, 2].map(k => [cx, cy, cz][k] - (ux[k] * dx + uy[k] * dy + uz[k] * dz) / 2);
      return map(R.box(o0, ux, uy, uz, [dx, dy, dz])); };
    const M = R.model({ tag, name: (P.project && P.project.name) || 'Steel bridge', source: 'All-Structural Steel Bridge (apps/steel-bridge)',
      coords: 'X along the girders from the left end of G1 (ft), Y to the left, Z = elevation; placed flat: top of deck at the entered elevation (no profile, crown or superelevation)',
      level: { name: `${tag} Datum EL ${elev.toFixed(2)}`, elev: Math.floor(elev - (yTop + tBmax + 12) / 12) } });
    const vol = polys => polys.reduce((a, p) => a + R.volume(p), 0), wt = polys => `${Math.round(vol(polys) * STEEL_PCF)} lb`;
    const GR = G.mat || {}, grade = k => (GR[k] ? String(GR[k]) : ''), counts = {};
    const add = (k, n) => { counts[k] = (counts[k] || 0) + (n == null ? 1 : n); };
    const keep = a => a.filter(Boolean);

    // girders: the plates of each field section, one element per girder
    G.girders.forEach(g => { const z = Zt(g.i), polys = [], sz = [];
      g.segs.forEach(s => { const L = (s.s1 - s.s0) * 12, xc = (Xg(g, s.s0) + Xg(g, s.s1)) / 2;
        polys.push(...keep([box(xc, s.D + s.topT / 2, z, L, s.topT, s.topB), box(xc, s.D / 2, z, L, s.D, s.tw), box(xc, -s.botT / 2, z, L, s.botT, s.botB)]));
        sz.push(`${n2(s.s0)}-${n2(s.s1)} ft: TF ${n2(s.topB)} x ${n2(s.topT)}, web ${n2(s.D)} x ${n2(s.tw)}, BF ${n2(s.botB)} x ${n2(s.botT)}${s.shape ? ` (${s.shape})` : ''}`); });
      M.comp({ id: g.label, name: `Girder ${g.label}`, material: 'steel', category: 'framing', stage: 'steel', polys,
        params: { Mark: g.label, 'Field sections (in)': sz.join('; '), 'Grade top flange': grade('top'), 'Grade web': grade('web'), 'Grade bottom flange': grade('bot'), 'Weight': wt(polys) } }); add('girders'); });

    // deck slab (the skewed plan outline) and the haunches (top flange to the deck soffit), one concrete piece
    { const kN = G.sup.length - 1, ext = (k, zz) => { const ax = FR.xb(k, 0), bx = FR.xb(k, nb - 1), az = G.ys[0], bz = G.ys[nb - 1]; return (ax + (bx - ax) * (zz - az) / (bz - az || 1)) * 12; };
      const z0 = -dk.ohL * 12, z1 = (G.ys[nb - 1] + dk.ohR) * 12, polys = [];
      if (dk.ts > MIN) { const pl = [[ext(0, z0 / 12), z0], [ext(kN, z0 / 12), z0], [ext(kN, z1 / 12), z1], [ext(0, z1 / 12), z1]].map(([x, zz]) => [x / 12, -zz / 12]);
        polys.push(R.prism(pl, () => elev - dk.ts / 12, () => elev)); }
      G.girders.forEach(g => { const z = Zt(g.i); g.segs.forEach(s => { const L = (s.s1 - s.s0) * 12, xc = (Xg(g, s.s0) + Xg(g, s.s1)) / 2, h = yDeckBot - s.D - s.topT;
        const b = box(xc, (s.D + s.topT + yDeckBot) / 2, z, L, h, s.topB); if (b) polys.push(b); }); });
      if (polys.length) { M.comp({ id: 'DECK', name: 'Deck slab and haunches', material: 'concrete', stage: 'deck', polys,
        info: `slab ${n2(dk.ts)} in, haunch ${n2(dk.haunch)} in over the bearings (level top flange; the 3D view's haunch)`, params: { 'Slab thickness': `${n2(dk.ts)} in`, Haunch: `${n2(dk.haunch)} in` } }); add('deck'); }

      // appurtenances (the 3D view's: a barrier by its geometry is its outline; others are prisms; rails and fences are schematic)
      let na = 0;
      const pr = (za, zb, yb, hgt) => { if (!(zb - za > MIN) || !(hgt > MIN)) return null;
        const pl = [[ext(0, za / 12), za], [ext(kN, za / 12), za], [ext(kN, zb / 12), zb], [ext(0, zb / 12), zb]].map(([x, zz]) => [x / 12, -zz / 12]);
        return R.prism(pl, () => elev + (yb - yTop) / 12, () => elev + (yb + hgt - yTop) / 12); };
      if (G.app) G.app.items.forEach(a => { const yb = yTop + a.y0, id = `APP${++na}`;
        if (a.k === 'bar' && a.geo) { const sec = DW.barPts(a).map(([x, y]) => [z0 + x * 12, yTop + y]);
          const at = (k, [zz, y]) => W([ext(k, zz / 12), y, zz]); let ring0 = sec.map(q => at(0, q)), ring1 = sec.map(q => at(kN, q));
          const P0 = R.loft([ring0, ring1]); M.comp({ id, name: a.lbl || 'Barrier', material: 'concrete', stage: 'appurtenances', polys: [P0], info: 'barrier outline (Cross-section tab)' }); add('appurtenances'); }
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
        g.cps.forEach(q => { const s = segAt(g, q.s); polys.push(box(Xg(g, q.s), s.D / 2, z + q.side * (s.tw / 2 + cp.bt / 2), +cp.tp, s.D, +cp.bt)); });
        g.bear.forEach((b, k) => { const bs = (k === 0 || k === g.bear.length - 1 ? bty.A : bty.B) || { np: 1, bt: 7, tp: 0.75, sp: 0 }, s = segAt(g, b), np = Math.max(1, Math.round(+bs.np || 1)), sp = +bs.sp || 0, g0 = (np - 1) * sp;
          for (let q = 0; q < np; q++) { const x = Xg(g, b) - g0 / 2 + q * sp; [-1, 1].forEach(sg => polys.push(box(x, s.D / 2, z + sg * (s.tw / 2 + bs.bt / 2), +bs.tp, s.D, +bs.bt))); } });
        const sg = g.i === 0 ? 1 : -1; g.stiff.forEach(x => { const s = segAt(g, x); polys.push(box(Xg(g, x), s.D / 2 + 2, z + sg * (s.tw / 2 + ts.bt / 2), +ts.tp, s.D - 4, +ts.bt)); });
        const ps = keep(polys); if (ps.length) { M.comp({ id: `STF_${g.label}`, name: `Stiffeners and connection plates ${g.label}`, material: 'steel', category: 'connection', stage: 'steel', polys: ps,
          params: { Mark: `${g.label} stiffeners`, Pieces: String(ps.length), Weight: wt(ps) } }); add('stiffener sets'); } }); }

    // field splices: plates and every bolt (the Field splices design, when the Drawings results are calculated)
    let nSpl = 0, nNo = 0;
    G.girders.forEach(g => { const z = Zt(g.i); g.spl.forEach((x, k) => { const R0 = DW.splR ? DW.splR(RS, g, k) : null, xc = Xg(g, x);
      if (!R0) { nNo++; return; }
      const F = R0.fl, Wb = R0.web, D = R0.D, sl = segAt(g, x - 1e-6), sr = segAt(g, x + 1e-6), tT = Math.max(sl.topT, sr.topT), tB = Math.max(sl.botT, sr.botT), tw = Math.max(sl.tw, sr.tw);
      const wpL = R0.gap + 2 * (Wb.ew + (Wb.ncw - 1) * Wb.sh + Wb.ewp);
      const polys = keep([box(xc, D + tT + F.top.to / 2, z, F.top.Lpl, F.top.to, F.top.bo), box(xc, -tB - F.bot.to / 2, z, F.bot.Lpl, F.bot.to, F.bot.bo),
        ...[-1, 1].map(sg => box(xc, D / 2, z + sg * (tw / 2 + Wb.twp / 2), wpL, Wb.hw, Wb.twp))]);
      const id = `SPL_${g.label}_${k + 1}`; M.comp({ id, name: `Field splice ${g.label}-${k + 1} plates`, material: 'steel', category: 'connection', stage: 'splices', polys,
        params: { Mark: `${g.label}-S${k + 1}`, Weight: wt(polys) } }); nSpl++;
      // bolts: a shank of the bolt diameter through the plates and the flange (or web), 1 in past each face
      const db = +(R0.bolt && (R0.bolt.d || R0.bolt.dia)) || 0.875, at = [];
      const pt = (p, ax) => ({ o: W(p), x: [1, 0, 0], z: ax });
      [['top', D, tT + F.top.to, [0, 0, 1]], ['bot', -tB - F.bot.to, tB + F.bot.to, [0, 0, 1]]].forEach(([kk, y0, grip, ax]) => { const f = F[kk];
        for (const sd of [-1, 1]) for (let r = 0; r < f.nr; r++) for (let q = 0; q < f.nl; q++) [1, -1].forEach(sg => at.push(pt([xc + sd * (R0.gap / 2 + f.ef + r * f.s), y0 - 1, z + sg * (f.g0 + q * f.g)], ax))); });
      const gw = tw + 2 * Wb.twp;
      Wb.bolts.forEach(b => [-1, 1].forEach(sd => at.push({ o: W([xc + sd * (R0.gap / 2 + Wb.xbar) + b.dx, D / 2 + b.dy, z + gw / 2 + 1]), x: [1, 0, 0], z: [0, 1, 0] })));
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
          for (let x = zn.s0 * 12 + p / 2; x < zn.s1 * 12; x += p) { const s = segAt(g, x / 12); for (let q = 0; q < n; q++) at.push({ o: W([Xg(g, 0) + x, s.D + s.topT, z + (q - (n - 1) / 2) * sp]), x: [1, 0, 0], z: [0, 0, 1] }); } });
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
      const angle = (A, B, dims) => { const [b1, b2, t] = dims, d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d); if (!(L > 1)) return null;
        const ux = d.map(v => v / L), up = [0, 1, 0], c = [ux[1] * up[2] - ux[2] * up[1], ux[2] * up[0] - ux[0] * up[2], ux[0] * up[1] - ux[1] * up[0]], lc = Math.hypot(...c) || 1;
        const uy = c.map(v => v / lc), uz = [uy[1] * ux[2] - uy[2] * ux[1], uy[2] * ux[0] - uy[0] * ux[2], uy[0] * ux[1] - uy[1] * ux[0]];
        const sec = [[0, 0], [b1, 0], [b1, t], [t, t], [t, b2], [0, b2]], ring = l => sec.map(([a, b]) => W([0, 1, 2].map(k => A[k] + ux[k] * l + uy[k] * a + uz[k] * b)));
        return R.loft([ring(0), ring(L)]); };
      let nx = 0;
      FR.frames.forEach((f, fi) => { const { yb, yt, ym } = bayZ(f.bay), za = Zt(f.bay), zc = Zt(f.bay + 1), xa = f.xa * 12, xc = f.xc * 12, polys = [];
        if (dia) { const DX = f.type === 'sup' ? dia.end : dia.int, dx = xc - xa, dz = zc - za, L = Math.hypot(dx, dz), Lm = Math.max(1, L - 2 * dia.gap), ry = Math.atan2(-dz, dx), ux = dx / L, uz = dz / L, cx = (xa + xc) / 2, cz = (za + zc) / 2;
          const pc = (off, y, sy, sz, Ls) => polys.push(box(cx - uz * off, y, cz + ux * off, Ls || Lm, sy, sz, ry));
          const CPv = f.type === 'sup' ? dia.copeE : dia.copeI, Lf = c => Math.max(1, Lm - 2 * (c > 0 && CPv ? CPv.cL : 0)), fo = DX.chS ? (DX.bf - DX.tw) / 2 : 0;
          pc(0, ym, DX.d - 2 * DX.tf, DX.tw); pc(fo, ym + (DX.d - DX.tf) / 2, DX.tf, DX.bf, Lf(CPv && CPv.cT)); pc(fo, ym - (DX.d - DX.tf) / 2, DX.tf, DX.bf, Lf(CPv && CPv.cB)); }
        else if (mem) { const A = [xa, yb, za], At = [xa, yt, za], Bb = [xc, yb, zc], Bt = [xc, yt, zc], m = k => (mem[k] || mem.diag || mem.top).dims;
          polys.push(angle(A, Bb, m('bot')), angle(At, Bt, m('top')));
          if ((G.cf.type === 'Kb' || G.cf.type === 'K') && f.type !== 'sup') { const Mb = [(xa + xc) / 2, yb, (za + zc) / 2]; polys.push(angle(At, Mb, m('diag')), angle(Bt, Mb, m('diag'))); }
          else if (G.cf.type === 'Kt' && f.type !== 'sup') { const Mt = [(xa + xc) / 2, yt, (za + zc) / 2]; polys.push(angle(A, Mt, m('diag')), angle(Bb, Mt, m('diag'))); }
          else polys.push(angle(A, Bt, m('diag')), angle(At, Bb, m('diag'))); }
        const ps = keep(polys); if (ps.length) { M.comp({ id: `XF${fi + 1}`, name: `${dia ? 'Diaphragm' : 'Cross-frame'} ${fi + 1} (bay ${f.bay + 1}-${f.bay + 2})`, material: 'steel', category: 'framing', stage: 'crossframes', polys: ps,
          params: { Mark: `XF${fi + 1}`, Type: dia ? 'diaphragm' : `${G.cf.type}-frame${f.type === 'sup' ? ' (support)' : ''}`, Members: dia ? '' : ['top', 'bot', 'diag'].map(k => mem[k] ? `${k} ${mem[k].name}` : '').filter(Boolean).join(', '), Weight: wt(ps) } }); nx++; } });
      if (nx) add('cross-frames', nx); }

    // bearings (the 3D view's 20 × 4 × 16 in block below each bearing point: a placeholder until the bearing design is linked)
    G.girders.forEach(g => g.bear.forEach((b, k) => { const p = box(Xg(g, b), -g.tBmax - 2, Zt(g.i), 20, 4, 16); if (!p) return;
      M.comp({ id: `BRG_${g.label}_${k + 1}`, name: `Bearing ${g.label} support ${k + 1}`, material: 'elastomer', category: 'bearing', stage: 'bearings', polys: [p], info: 'placeholder block, 20 x 4 x 16 in (the 3D view)', params: { Mark: `B-${g.label}-${k + 1}` } }); add('bearings'); }));

    const check = R.modelCheck(M);
    return { ok: check.length === 0, errors: check.map(c => `${c.id} piece ${c.piece}: ${c.problems.join('; ')}`), warnings, M, counts, check };
  }
  const fileName = (P, tag) => `${((P.project && P.project.name) || 'steel-bridge').replace(/[^\w.-]+/g, '_')}_${tag}_revit.json`;
  window.SBDRevit = { build, fileName, STEEL_PCF };
})();
