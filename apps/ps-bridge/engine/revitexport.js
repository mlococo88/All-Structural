/* apps/ps-bridge/engine/revitexport.js — the Revit model file of the bridge (window.PSBRevit). Classic script, no DOM.
   Created 2026-12-09 (REVX-2, the Steel Bridge app's apps/steel-bridge/engine/revitexport.js for this app; engineer 2026-12-09: "same
   Revit and Dynamo updates we added to the Steel Bridge app", "yes to all the ps questions"). Geometry only: no engineering result is
   computed here, and nothing here feeds a check.

   It builds, with shared/revit-export.js (window.SharedRevitExport), the pieces the 3D view draws (ui/view3d.js PSB3DUI.geom: the same
   sizes and positions) as exact closed solids, and writes the model file that tools/revit/build_model.py builds in Revit
   (tools/revit/README.md). Every piece is concrete (a Structural Foundation family, which can host rebar) except the bearing pads
   (elastomer) and the schematic railings and fences (steel):
     girders: each girder type on each of its lines, span by span: its section (the shape library's outline, girderGross / halfPolygon)
       between its ends (the girder length past ℄ bearing at the abutments, opt.endOh), square ends as the 3D view; a section with voids
       (box beams, voided slabs) is cut horizontally through the voids' centres into two solids without holes (Revit's tessellated
       solids take no holes), so the voids are true holes in the girder family;
     deck slab and haunches (one piece): the slab at the total thickness (t_s, or t_s,DL where entered thicker) over the skewed plan
       outline, a haunch t_h over each girder's top width between the bearings (none for box and deck beams, as the engine);
     barriers (an entered barrier: a block of its width and the 3D view's 32 in height; by its geometry: its outline), curbs, sidewalks
       and the median; railings and fences schematic (the 3D view's post-width strip);
     diaphragms between the girders (the 3D view's: schematic depth, 10 in thick) and, for spans made continuous for composite loads,
       the cast-in-place closure pour on each pier line (the 3D view's continuity diaphragm, 24 in thick, girder soffit to deck soffit);
     bearing pads (the 3D view's: opt.Lpad long, the girder's bottom width wide, 3 in; NEXT beams one per stem).
   Not exported: the seats and pier caps (substructure, schematic in the 3D view). Strands and reinforcement: hosted Rebar (REVX-R, below).
   Engineer's decisions (2026-12-09, as the steel app): the final state (camber stays a report item: the girders are straight); girders
   plumb, the haunch taking the cross slope; the deck and its items included.

   Placement (DKG, 2026-12-09, the Steel Bridge app's):
     - by Bridge Geometry (the deck geometry pulled on the Project tab, P.deckGeo; engine/deckgeo.js placer over shared/deck-geometry.js):
       every point is mapped onto Bridge Geometry's top of deck: a girder (its section, its pads, strands and bars) takes the deck at its
       line (level across, plumb; its top = the deck less the slab and haunch), the deck, haunch tops, barriers and deck items follow the
       deck surface, a diaphragm or closure pour the deck at the girders it joins. Long pieces are cut at every grid step (5 ft or less)
       (sprism: the girder's trapezoid caps kept). Frame: X = Easting − x0, Y = Northing − y0 (ft; x0, y0 in the file header), Z = elevation.
     - flat (no deck geometry pulled, or o.place === false): the top of the deck at the entered elevation everywhere (no profile grade, crown
       or superelevation), girders straight. Frame: X along the bridge from Abut. 1 at the line midway between G1 and the last girder (the 3D
       view's x), Y to the left (−the 3D view's transverse z, which runs from G1), Z = elevation. Unchanged by DKG (byte for byte).

   build(P, { tag, elev, rebar, sheets, place }) (rebar / sheets: false = none; place: false = flat even with deck geometry pulled) ->
     { ok, errors, warnings, M (the SharedRevitExport model), counts, check (modelCheck), placed: 'geometry' | 'flat' }
   pieces(q) -> the section of a 3D-view girder as void-free outlines [[u, v], …] (in; u from the centreline, v up from the soffit)
   fileName(P, tag) -> a file name. */
(function () {
  'use strict';
  const MIN = 0.05;   // in: a piece thinner than this is not exported (Revit's short-edge tolerance is about 1/32 in)
  const NARC = 12;    // segments per half void circle
  const n2 = v => (Math.round(v * 100) / 100).toString();

  /* pieces(q): the girder's section as outlines without holes, counter-clockwise (in). No voids: the full outline (the half outline
     mirrored, the points on the centreline that lie on a straight edge dropped). Voids (all at one height, as sectionVoids gives them):
     the outline cut at the voids' centre height into the part below (the lower half of each void bitten out of its top edge) and the
     part above (the upper halves out of its bottom edge). */
  function pieces(q) {
    const R = window.SharedRevitExport, V = q.voids || [];
    let full = R.simplify(q.half.concat(q.half.slice().reverse().map(p => [-p[0], p[1]])).map(p => [+p[0], +p[1]]), 1e-3); if (R.area2(full) < 0) full = full.reverse();
    if (!V.length) return [full];
    const yc = V[0].y; if (V.some(v => Math.abs(v.y - yc) > 1e-6)) throw new Error(`${q.label} on G${q.g}: voids at different heights are not supported`);
    // the outline cut at y = yc: it must cross the line twice (a box or slab outline), the right crossing first going counter-clockwise
    const n = full.length, cut = [];
    for (let i = 0; i < n; i++) { const a = full[i], b = full[(i + 1) % n]; if ((a[1] - yc) * (b[1] - yc) < 0) cut.push([i, a[0] + (b[0] - a[0]) * (yc - a[1]) / (b[1] - a[1])]); }
    if (cut.length !== 2 || full.some(p => Math.abs(p[1] - yc) < 1e-6)) throw new Error(`${q.label} on G${q.g}: the section outline cannot be cut at its voids`);
    const [cR, cL] = cut[0][1] > cut[1][1] ? cut : [cut[1], cut[0]];
    const run = (i0, i1) => { const o = []; for (let i = (i0 + 1) % n; ; i = (i + 1) % n) { o.push(full[i]); if (i === i1) break; } return o; };   // the outline's points after edge i0 up to point i1
    const below = run(cL[0], cR[0]), above = run(cR[0], cL[0]);   // ccw: left crossing -> soffit -> right crossing; right crossing -> top -> left crossing
    const half = (v, lower) => { const a = v.type === 'rect' ? v.w / 2 : v.d / 2;
      if (v.type === 'rect') return lower ? [[v.x + a, yc], [v.x + a, yc - v.h / 2], [v.x - a, yc - v.h / 2], [v.x - a, yc]] : [[v.x - a, yc], [v.x - a, yc + v.h / 2], [v.x + a, yc + v.h / 2], [v.x + a, yc]];
      return [...Array(NARC + 1).keys()].map(i => { const t = lower ? -Math.PI * i / NARC : Math.PI - Math.PI * i / NARC; return [v.x + a * Math.cos(t), yc + a * Math.sin(t)]; }); };
    const dn = V.slice().sort((p, r) => r.x - p.x), up = V.slice().sort((p, r) => p.x - r.x);
    const dedup = P => P.filter((p, i) => Math.hypot(p[0] - P[(i + 1) % P.length][0], p[1] - P[(i + 1) % P.length][1]) > 1e-3);
    return [dedup([[cL[1], yc], ...below, [cR[1], yc], ...dn.flatMap(v => half(v, true))]), dedup([[cR[1], yc], ...above, [cL[1], yc], ...up.flatMap(v => half(v, false))])];
  }

  /* trap(P): an outline (counter-clockwise, [u, v]) cut by horizontal lines at the height of each of its points into trapezoids, each
     convex: { pts (the outline with the points where the lines meet it added), caps (the trapezoids as index lists into pts, counter-
     clockwise, each with every point of pts on its top and bottom edges, so the caps share their edges) }. The end caps of a girder are
     these convex faces, which the model file keeps whole: no triangle is cut (an ear-clipped cap of a section with chamfers, stems or
     void arcs had triangles under 1 degree, which Revit rejects in concrete; tools/revit/LESSONS.md). */
  function trap(P0) {
    const r6 = v => Math.round(v * 1e6) / 1e6, P = P0.map(p => [r6(p[0]), r6(p[1])]), n = P.length, ys = [...new Set(P.map(p => Math.round(p[1] * 1e6) / 1e6))].sort((a, b) => a - b), tz = [];
    const xAt = (e, y) => { const a = P[e], b = P[(e + 1) % n]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };
    for (let k = 0; k + 1 < ys.length; k++) { const y0 = ys[k], y1 = ys[k + 1], ym = (y0 + y1) / 2, cr = [];
      for (let e = 0; e < n; e++) { const a = P[e], b = P[(e + 1) % n]; if ((a[1] - ym) * (b[1] - ym) < 0) cr.push([xAt(e, ym), e]); }
      cr.sort((p, q) => p[0] - q[0]);
      for (let i = 0; i + 1 < cr.length; i += 2) { const L = cr[i][1], Rr = cr[i + 1][1]; tz.push({ y0, y1, l0: xAt(L, y0), r0: xAt(Rr, y0), l1: xAt(L, y1), r1: xAt(Rr, y1), L, R: Rr }); } }
    // every corner of a trapezoid lies on an outline edge: the outline with those points added, in order along each edge
    const key = (x, y) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`, onE = P.map(() => []);
    tz.forEach(t => { onE[t.L].push([t.l0, t.y0], [t.l1, t.y1]); onE[t.R].push([t.r0, t.y0], [t.r1, t.y1]); });
    // a point within 1e-5 in of one already listed is that point (an edge's end computed on the edge lands within rounding of its vertex)
    const pts = [], idx = new Map(), put = (x, y) => { const k = key(x, y); if (idx.has(k)) return idx.get(k);
      const j = pts.findIndex(p => Math.abs(p[0] - x) < 1e-5 && Math.abs(p[1] - y) < 1e-5); if (j >= 0) { idx.set(k, j); return j; }
      idx.set(k, pts.length); pts.push([x, y]); return pts.length - 1; };
    P.forEach((a, e) => { put(a[0], a[1]); const b = P[(e + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = p => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (d * d);
      onE[e].filter(p => s(p) > 1e-9 && s(p) < 1 - 1e-9).sort((p, q) => s(p) - s(q)).forEach(p => put(p[0], p[1])); });
    // each level's points, for the trapezoids' top and bottom edges
    const lev = new Map(); pts.forEach((p, i) => { const k = Math.round(p[1] * 1e6); if (!lev.has(k)) lev.set(k, []); lev.get(k).push(i); });
    const along = (y, xa, xb) => (lev.get(Math.round(y * 1e6)) || []).filter(i => pts[i][0] > Math.min(xa, xb) + 1e-9 && pts[i][0] < Math.max(xa, xb) - 1e-9).sort((i, j) => (pts[i][0] - pts[j][0]) * (xb > xa ? 1 : -1));
    const caps = tz.map(t => { const f = [put(t.l0, t.y0), ...along(t.y0, t.l0, t.r0), put(t.r0, t.y0), put(t.r1, t.y1), ...along(t.y1, t.r1, t.l1), put(t.l1, t.y1)];
      return f.filter((v, i) => v !== f[(i + 1) % f.length]); });
    return { pts, caps };
  }

  function build(P, o) {
    const R = window.SharedRevitExport, V3 = window.PSB3DUI, errors = [], warnings = [];
    if (!R) return { ok: false, errors: ['shared/revit-export.js is not loaded.'], warnings };
    if (!V3 || !V3.geom) return { ok: false, errors: ['The 3D view (ui/view3d.js) is not loaded.'], warnings };
    o = o || {}; const tag = String(o.tag || '').trim();
    if (!R.TAG_RE.test(tag)) errors.push('The tag must be 1 to 16 letters, digits, - or _ (it prefixes every Revit element).');
    let G; try { G = V3.geom(P); } catch (e) { G = { errors: [`The model could not be built: ${e.message}`] }; }
    if (G.errors.length) errors.push(...G.errors);
    // DKG (2026-12-09): placed by Bridge Geometry's deck geometry (P.deckGeo, engine/deckgeo.js placer) unless o.place === false
    const DG = window.PSBDeckGeo, PL = !G.errors.length && o.place !== false && DG && P.deckGeo ? DG.placer(P, G, P.deckGeo) : null;
    if (!G.errors.length && o.place !== false && P.deckGeo && P.deckGeo.use !== false && !PL) warnings.push('The deck geometry pulled from Bridge Geometry does not match this model (span or girder count): placed flat. Pull it again.');
    const elev = PL ? 0 : +o.elev; if (!PL && (!isFinite(elev) || o.elev === '' || o.elev == null)) errors.push('Enter the top of deck elevation (ft).');
    if (errors.length) return { ok: false, errors, warnings };
    const d = G.deck, yTop = d.yTop, counts = {}, add = (k, n) => { counts[k] = (counts[k] || 0) + (n == null ? 1 : n); };
    /* the 3D view's inches (x along, y up, z across from G1) -> the model frame (ft) */
    /* DKG: by Bridge Geometry, md says how a point follows the deck (shared/deck-geometry.js placer: GM(i) a piece of girder line i
       (0-based; level across, plumb), SM the deck surface, BM(j) across bay j), or a function of the point returning one; dz from the top
       of the structural slab (yS). Flat: md is not used, as before. */
    const GM = i => ({ k: 'g', i }), SM = { k: 's' }, BM = j => ({ k: 'b', j: Math.max(0, Math.min(G.nb - 2, j)) }), yS = d.yBot + d.ts;
    const W = (p, md) => { if (!PL) return [p[0] / 12, -p[2] / 12, elev + (p[1] - yTop) / 12]; const m = typeof md === 'function' ? md(p) : md;
      return PL.map(p[0] / 12, p[2] / 12, (p[1] - yS) / 12, m || SM); };
    const Z = y => elev + (y - yTop) / 12;
    const lineOf = zin => { let i = 0; G.ys.forEach((y, k) => { if (Math.abs(y * 12 - zin) < Math.abs(G.ys[i] * 12 - zin)) i = k; }); return i; };   // the girder line nearest z (in)
    const bayOf = zin => { let j = 0; while (j < G.nb - 2 && zin > G.ys[j + 1] * 12) j++; return j; };
    /* mapPoly(poly, md): a solid built in plan inches [x, z, y] -> the model frame by W (faces made again: a face no longer flat is cut) */
    const mapPoly = (poly, md) => { const Q = { v: poly.v.map(v => W([v[0], v[2], v[1]], md)), f: [] }; poly.f.forEach(f => R.addFace(Q, f)); return R.finish(Q); };
    /* sprism(T, S, f): the trapezoid-capped outline T (trap) swept through the stations S, f(point, s) -> model point; the side faces are cut at
       every station so the piece follows the deck (by Bridge Geometry); the caps stay T's convex pieces */
    const sprism = (T, S, f) => { let pp = T.pts, cp = T.caps; if (R.area2(pp) < 0) { const n0 = pp.length; pp = pp.slice().reverse(); cp = cp.map(c => c.map(i => n0 - 1 - i).reverse()); }
      const n = pp.length, m = S.length - 1, Q = { v: [].concat(...S.map(sv => pp.map(q => f(q, sv)))), f: [] };
      cp.forEach(c => { R.addFace(Q, [...c].reverse()); R.addFace(Q, c.map(i => i + m * n)); });
      for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; R.addFace(Q, [k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]); }
      return R.finish(Q); };
    /* by Bridge Geometry: X (in) along the deck between the first and last bearing lines at z (in), v = 0 … 1; vs: v at every grid step */
    const xAlong = (v, zin) => G.xb(0, zin / 12) + v * (G.xb(G.ns, zin / 12) - G.xb(0, zin / 12));
    const vs = () => { const Lx = Math.max(...[0, G.nb - 1].map(i => G.xb(G.ns, G.ys[i]) - G.xb(0, G.ys[i]))) / 12; return PL.stations(0, Lx).map(x => x / Lx); };
    const ringLoft = (sec, md) => R.loft(vs().map(v => sec.map(([zin, y]) => W([xAlong(v, zin), y, zin], md))));
    /* a straight piece from (xa, za) to (xc, zc) in plan (in), t wide, from y0 to y1: a prism in the model frame */
    const wall = (xa, za, xc, zc, t, y0, y1) => { const dx = xc - xa, dz = zc - za, L = Math.hypot(dx, dz); if (!(L > MIN && t > MIN && y1 - y0 > MIN)) return null;
      const nx = -dz / L * t / 2, nz = dx / L * t / 2, pl = [[xa + nx, za + nz], [xc + nx, zc + nz], [xc - nx, zc - nz], [xa - nx, za - nz]].map(([x, z]) => [x / 12, -z / 12]);
      return R.prism(pl, () => Z(y0), () => Z(y1)); };
    /* a strip across the bridge from z0 to z1 (in), between the skewed end lines (Abut. 1 to the last support), y0 to y1 */
    const ex = (k, z) => G.xb(k, z / 12);
    const strip = (z0, z1, y0, y1) => { if (!(z1 - z0 > MIN && y1 - y0 > MIN)) return null;
      const pl = [[ex(0, z0), z0], [ex(G.ns, z0), z0], [ex(G.ns, z1), z1], [ex(0, z1), z1]].map(([x, z]) => [x / 12, -z / 12]);
      return R.prism(pl, () => Z(y0), () => Z(y1)); };
    const low = Math.min(...G.girders.map(q => q.yBot), ...G.pads.map(p => p.y0));
    const lvl = PL ? Math.floor(PL.zMin - (yTop - low) / 12 - 1) : Math.floor(Z(low) - 1);
    const M = R.model({ tag, name: (P.project && P.project.name) || 'Prestressed bridge', source: 'All-Structural Prestressed Bridge Design (apps/ps-bridge)',
      coords: PL ? `X = Easting - ${PL.origin.x}, Y = Northing - ${PL.origin.y} (ft, Bridge Geometry's plan coordinates), Z = elevation; placed by Bridge Geometry's top of deck (alignment, profile, cross slope; pulled ${(P.deckGeo.source || {}).producedAt || ''})`
        : 'X along the bridge from Abut. 1 at the line midway between the exterior girders (ft), Y to the left, Z = elevation; placed flat: top of deck at the entered elevation (no profile, crown or superelevation)',
      level: { name: `${tag} Datum EL ${lvl.toFixed(2)}`, elev: lvl }, ...(PL ? { frame: { x0: PL.origin.x, y0: PL.origin.y, x: 'Easting', y: 'Northing' } } : {}) });
    const cy = polys => `${(polys.reduce((a, p) => a + R.volume(p), 0) / 27).toFixed(2)} yd3`;

    // girders: each type x line, span by span; voided sections in two void-free solids
    G.girders.forEach(q => { let secs; try { secs = pieces(q); } catch (e) { warnings.push(e.message); return; }
      /* each part a prism in the section's own frame (u, v, along; ft) with trapezoid caps (trap), then placed (u -> +Y, v -> +Z, along -> +X:
         right-handed, so the faces stay outward) */
      const polys = secs.map(sec => { const T = trap(sec), L = (q.x1 - q.x0) / 12;
        if (PL) return sprism(T, PL.stations(q.x0 / 12, q.x1 / 12), ([u, v], X) => W([X * 12, q.yBot + v, q.z - u], GM(q.g - 1)));   // DKG: level, plumb, along the deck at its line
        return R.finish(R.transform(R.prism(T.pts.map(p => [p[0] / 12, p[1] / 12]), () => 0, () => L, T.caps), { o: W([q.x0, q.yBot, q.z]), x: [0, 1, 0], y: [0, 0, 1], z: [1, 0, 0] })); });
      const id = `S${q.s}_G${q.g}`, m = q.inp && q.inp.mat ? q.inp.mat : {};
      M.comp({ id, name: `Girder G${q.g} span ${q.s}`, material: 'concrete', stage: 'girders', polys,
        info: `${q.girder} (girder type ${q.label}); ${n2(Math.abs(q.x1 - q.x0) / 12)} ft long, L = ${n2(q.L)} ft${q.voids.length ? `; ${q.voids.length} void${q.voids.length > 1 ? 's' : ''} full length` : ''}`,
        params: { Mark: `S${q.s}-G${q.g}`, 'Girder type': q.label, Section: q.girder, Span: String(q.s), 'Length (ft)': n2(Math.abs(q.x1 - q.x0) / 12),
          "f'c (ksi)": m.fc != null ? String(m.fc) : '', "f'ci (ksi)": m.fci != null ? String(m.fci) : '', Volume: cy(polys) } });
      add('girders'); });

    // deck slab (skewed plan outline, total thickness) and the haunches, one piece
    { const polys = []; if (d.tsT > MIN && PL) {   // DKG: the slab's top on the deck surface, its points at the deck edges, the girders and the crown points
        const zs = [...new Set([d.zL / 12, d.zR / 12, ...G.ys, ...PL.breaks].map(v => Math.round(v * 1e4) / 1e4))].filter(v => v >= d.zL / 12 - 1e-9 && v <= d.zR / 12 + 1e-9).sort((a, b) => a - b);
        polys.push(ringLoft([...zs.map(v => [v * 12, d.yTop]), ...zs.slice().reverse().map(v => [v * 12, d.yBot])], SM)); }
      else if (d.tsT > MIN) { const pl = d.x.map((x, i) => [x / 12, -(i === 0 || i === 1 ? d.zL : d.zR) / 12]); polys.push(R.prism(pl, () => Z(d.yBot), () => Z(d.yTop))); }
      G.haunch.forEach(hh => { if (PL) { if (!(hh.x1 - hh.x0 > MIN && hh.w > MIN && hh.y1 - hh.y0 > MIN)) return;   // DKG: its bottom level on the girder, its top on the deck soffit
          const md = p => (p[1] >= hh.y1 - 1e-6 ? SM : GM(hh.g - 1)), zl = hh.z - hh.w / 2, zr = hh.z + hh.w / 2;
          polys.push(R.loft(PL.stations(hh.x0 / 12, hh.x1 / 12).map(X => [[X * 12, hh.y0, zl], [X * 12, hh.y0, zr], [X * 12, hh.y1, zr], [X * 12, hh.y1, zl]].map(p => W(p, md))))); return; }
        const p = wall(hh.x0, hh.z, hh.x1, hh.z, hh.w, hh.y0, hh.y1); if (p) polys.push(p); });
      if (polys.length) { M.comp({ id: 'DECK', name: 'Deck slab and haunches', material: 'concrete', stage: 'deck', polys,
        info: `slab ${n2(d.tsT)} in${d.tsT > d.ts + 1e-9 ? ` (structural ${n2(d.ts)} in)` : ''}; haunches over the girders between the bearings`,
        params: { 'Slab thickness': `${n2(d.tsT)} in`, Volume: cy(polys) } }); add('deck'); } }

    // barriers, curbs, sidewalks, median (concrete); railings and fences (schematic, steel)
    { let na = 0; const NM = { bar: 'Barrier', curb: 'Curb', sw: 'Sidewalk', med: 'Median', rail: 'Railing', fence: 'Fence' };
      G.app.forEach(a => { const id = `APP${++na}`, side = a.side ? ` ${a.side === 'L' ? 'left' : 'right'}` : '';
        if (a.kind === 'bar' && a.geo) {   // its outline (z, y in) with trapezoid caps (trap) on the two skewed end lines
          let sec = a.pts.map(([u, y]) => [a.ze + a.dir * u, a.y0 + y]); if (R.area2(sec) < 0) sec = sec.reverse();
          if (PL) { const T = trap(sec); M.comp({ id, name: `Barrier${side}`, material: 'concrete', stage: 'appurtenances', polys: [sprism(T, vs(), ([z, y], v) => W([xAlong(v, z), y, z], SM))],
            info: 'barrier outline (Cross-section tab, by its geometry), on the deck surface' }); add('appurtenances'); return; }
          const T = trap(sec), m = T.pts.length, Q = { v: [...T.pts.map(([z, y]) => W([ex(0, z), y, z])), ...T.pts.map(([z, y]) => W([ex(G.ns, z), y, z]))], f: [] };
          T.caps.forEach(c => { R.addFace(Q, [...c].reverse()); R.addFace(Q, c.map(i => i + m)); });
          for (let i = 0; i < m; i++) { const j = (i + 1) % m; R.addFace(Q, [i, j, j + m, i + m]); }
          M.comp({ id, name: `Barrier${side}`, material: 'concrete', stage: 'appurtenances', polys: [R.finish(Q)], info: 'barrier outline (Cross-section tab, by its geometry)' }); add('appurtenances'); return; }
        const p = PL ? (a.z1 - a.z0 > MIN && a.h > MIN ? ringLoft([[a.z0, a.y0], [a.z1, a.y0], [a.z1, a.y0 + a.h], [a.z0, a.y0 + a.h]], SM) : null) : strip(a.z0, a.z1, a.y0, a.y0 + a.h); if (!p) return;
        const steel = a.kind === 'rail' || a.kind === 'fence';
        M.comp({ id, name: NM[a.kind] + side, material: steel ? 'steel' : 'concrete', category: steel ? 'railing' : undefined, stage: 'appurtenances', polys: [p],
          info: a.kind === 'bar' ? 'entered barrier: a block of its base width and the 3D view\'s 32 in height (enter its geometry for the true outline)'
            : steel ? 'schematic (the 3D view): a 3 in strip of the railing\'s height; not the railing\'s detailed parts' : '' }); add('appurtenances'); }); }

    // diaphragms between the girders and the closure pours (continuity diaphragms) on the pier lines
    /* DKG: wallP(…, md): the wall built in plan inches and mapped (by Bridge Geometry); flat: wall() as before */
    const wallP = (xa, za, xc, zc, t, y0, y1, md) => { if (!PL) return wall(xa, za, xc, zc, t, y0, y1); const dx = xc - xa, dz = zc - za, L = Math.hypot(dx, dz); if (!(L > MIN && t > MIN && y1 - y0 > MIN)) return null;
      const nx = -dz / L * t / 2, nz = dx / L * t / 2; return mapPoly(R.prism([[xa + nx, za + nz], [xc + nx, zc + nz], [xc - nx, zc - nz], [xa - nx, za - nz]], () => y0, () => y1), md); };
    G.dia.forEach((q, i) => { const p = wallP(q.xa, q.za, q.xc, q.zc, q.t, q.y0, q.y1, BM(q.bay - 1)); if (!p) return;
      M.comp({ id: `DIA${i + 1}`, name: `Diaphragm span ${q.s} bay ${q.bay}-${q.bay + 1} at ${n2(q.a)} ft`, material: 'concrete', stage: 'diaphragms', polys: [p],
        info: 'schematic depth and thickness (the 3D view): 0.75 of the shallower girder, 10 in thick', params: { Mark: `D${i + 1}` } }); add('diaphragms'); });
    G.cont.forEach(q => { const p = wallP(q.xa, q.za, q.xc, q.zc, q.t, q.y0, q.y1, pt => BM(bayOf(pt[2]))); if (!p) return;
      M.comp({ id: `CP${q.k}`, name: `Closure pour pier ${q.k}`, material: 'concrete', stage: 'diaphragms', polys: [p],
        info: 'continuity for composite loads (5.12.3.3): the 3D view\'s continuity diaphragm, 24 in thick, between the exterior girders, girder soffit to deck soffit', params: { Mark: `CP${q.k}` } }); add('closure pours'); });

    // bearing pads
    G.pads.forEach((b, i) => { const p = wallP(b.x - b.l / 2, b.z, b.x + b.l / 2, b.z, b.w, b.y0, b.y1, GM(lineOf(b.z))); if (!p) return;
      M.comp({ id: `BRG${i + 1}`, name: `Bearing pad ${i + 1}`, material: 'elastomer', category: 'bearing', stage: 'bearings', polys: [p],
        info: `the 3D view's pad: ${n2(b.l)} x ${n2(b.w)} x 3 in (schematic)`, params: { Mark: `B${i + 1}` } }); add('bearings'); });

    /* REVX-R (2026-12-09, engineer's decision (c): "strands and mild reinforcement in the export"): hosted Rebar in each girder family
       (stage rebar, built last; tools/revit/build_model.py makes one bar of each shape and copies it to the others). Every girder line's
       strands and cage as the 3D view draws them (PSB3DUI.geom with strLine = the line):
         strands (size "<d> in strand"): each strand end to end at the strand-pattern graphic's position; a draped strand through its
           hold-down points (its collinear pieces joined); a debonded strand full length, its debonded length in its mark (Revit has no
           debonding);
         stirrups at s_end within the end zones and s_int between (their schematic shape and 1.5 to 2 in covers), the bar size whose area
           is nearest A_v / 2; the splitting steel within h/4 of each end (opt.splitN legs spread evenly), the bar size nearest its area
           per leg. The 3D view's two schematic top bars are not exported (no input gives their size).
       Marks: <type id>-PS (bonded straight), -PS-D<ft> (debonded), -PS-H (draped), -V (stirrups), -Z (splitting); partition the girder's
       mark S<span>-G<line>. */
    if (o.rebar !== false) { const AREA = [['#3', 0.11], ['#4', 0.20], ['#5', 0.31], ['#6', 0.44], ['#7', 0.60], ['#8', 0.79], ['#9', 1.00], ['#10', 1.27], ['#11', 1.56]];
      const size = a => (a > 0 ? AREA.reduce((b, q) => Math.abs(q[1] - a) < Math.abs(b[1] - a) ? q : b) : null), sz = {};
      /* DKG: by Bridge Geometry, each piece along the girder (in x) is cut at every grid step, then mapped as its girder line (GM) */
      const dens = pts => { if (!PL) return pts; const out = [pts[0]];
        for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0];
          if (Math.abs(dx) > 1) { const xs = PL.stations(Math.min(a[0], b[0]) / 12, Math.max(a[0], b[0]) / 12).map(x => x * 12), ts = xs.map(x => (x - a[0]) / dx).filter(t => t > 1e-9 && t < 1 - 1e-9).sort((u, w) => u - w);
            ts.forEach(t => out.push(a.map((c, k) => c + t * (b[k] - c)))); }
          out.push(b); }
        return out; };
      const segsOf = (pts, gl) => { const Q = dens(pts).map(p => W(p, GM(gl - 1))), keep = [Q[0]];
        for (let i = 1; i < Q.length - 1; i++) { const a = keep[keep.length - 1], b = Q[i], c = Q[i + 1], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - b[k]);
          const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (Math.hypot(...cr) > 1e-9 * Math.hypot(...u) * Math.hypot(...w)) keep.push(b); }
        keep.push(Q[Q.length - 1]); return keep.slice(1).map((b, i) => ({ t: 'L', a: keep[i], b })); };
      const typeId = k => ((P.types || [])[k] || {}).id || `T${k + 1}`;
      for (let g = 1; g <= G.nb; g++) { let L; try { L = V3.geom(P, { strLine: g }); } catch (e) { continue; } if (L.errors.length) continue;
        L.girders.filter(q => q.g === g).forEach(q => { const host = `S${q.s}_G${q.g}`, part = `S${q.s}-G${q.g}`, tid = typeId(q.k), op = (q.inp && q.inp.opt) || {};
          if (!M.components.some(c => c.id === host)) return;
          const ss = `${String((q.inp.str && q.inp.str.size) || '0.6 in').replace(/\s*in$/i, '')} in strand`;
          (L.tendons || []).filter(t => t.g === q.g && t.s === q.s).forEach(t => { const dft = Math.round(t.db / 12 * 100) / 100;
            M.bar({ mark: `${tid}-PS${t.kind === 'h' ? '-H' : dft > 0 ? `-D${dft}` : ''}`, size: ss, host, partition: part,
              where: t.kind === 'h' ? 'draped strand' : dft > 0 ? `straight strand, debonded ${dft} ft at each end` : 'straight strand, bonded', segs: segsOf(t.pts, q.g) }); add('strands'); });
          const sv = size(+op.stirAv / 2), sp = size(+op.splitAv);
          (L.cage || []).filter(c => c.g === q.g && c.s === q.s && (c.kind === 'stir' ? sv : c.kind === 'spl' ? sp : null)).forEach(c => {
            const st = c.kind === 'stir', z = st ? sv : sp; sz[st ? 'stir' : 'spl'] = z[0];
            M.bar({ mark: `${tid}-${st ? 'V' : 'Z'}`, size: z[0], host, partition: part, where: st ? `stirrup (A_v ${n2(+op.stirAv)} in2 per set)` : `splitting steel (${n2(+op.splitAv)} in2 per leg)`, segs: segsOf(c.pts, q.g) });
            add(st ? 'stirrups' : 'splitting bars'); }); }); }
      if (sz.stir || sz.spl) warnings.push(`Bar sizes from the areas entered: ${sz.stir ? `stirrups ${sz.stir} (nearest A_v / 2)` : ''}${sz.stir && sz.spl ? ', ' : ''}${sz.spl ? `splitting steel ${sz.spl} (nearest the area per leg)` : ''}; the cage's positions are schematic.`); }

    /* REVX-4 (2026-12-09, engineer's decision (e): "girder elevation sheets with dimensions plus the strand pattern and debond notes"): the
       sheets block (FORMAT.md), as the steel app's: grids on the girder lines (G1 …) and support lines (A1, P1 …, A2, along the skew);
       reference planes square to each girder line at its bearings (and its hold-down points); a framing plan (deck and appurtenances
       hidden) with the girder spacing, the spans and the overall length; one elevation per girder line, all spans, with the bearing (and
       hold-down) dimensions and a note of each span's strand pattern from its inputs (size and count; each row's height, count and debonded
       strands with their length; the draped strands' heights at the end and at the hold-downs and the hold-down distance); a typical section
       at mid-span 1. Every point in the model frame (placed flat). */
    if (o.sheets !== false) { try { sheetsOf(); add('sheet views', M.sheets.views.length); } catch (e) { warnings.push(`Sheets not added: ${e.message}`); } }
    function sheetsOf() {
      const r4 = v => Math.round(v * 1e4) / 1e4, P3 = a => a.map(r4), nb = G.nb, ns = G.ns, ys = G.ys;
      const sub = (a, b) => a.map((c, k) => c - b[k]), addv = (a, b) => a.map((c, k) => c + b[k]), mul = (a, k) => a.map(c => c * k);
      const hz = a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l, 0]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1], right = v => [v[1], -v[0], 0];
      const lab = k => (k === 0 ? 'A1' : k === ns ? 'A2' : `P${k}`);
      /* DKG: every point through W (flat: X along, Y = −z, Z = elev at the deck top; by Bridge Geometry: on its deck). pt: on girder line g at
         x (ft) and y (the 3D view's in); dk: on the deck surface at x, z (in) */
      const pt = (g, xft, y) => W([xft * 12, y, ys[g - 1] * 12], GM(g - 1)), dk = (xin, zin) => W([xin, yTop, zin], SM);
      const xB = (k, g) => G.xb(k, ys[g - 1]) / 12, e = Math.max(G.ohL, G.ohR) + 6;
      const grids = [], planes = [], views = [];
      const lines = []; for (let g = 1; g <= nb; g++) { const qs = G.girders.filter(q => q.g === g).sort((a, b) => a.s - b.s); if (qs.length) lines.push({ g, qs }); }
      if (!lines.length) throw new Error('no girder line');
      const x0 = g => Math.min(...lines.find(l => l.g === g).qs.map(q => Math.min(q.x0, q.x1))) / 12, x1 = g => Math.max(...lines.find(l => l.g === g).qs.map(q => Math.max(q.x0, q.x1))) / 12;
      const bot = (g, x) => pt(g, x, low)[2];   // the bearing pads' underside level (the model's lowest point) under line g at x
      // grids: the girder lines (their chord, 10 ft past the girder ends) and the support lines (past the deck edges)
      lines.forEach(l => { const a = pt(l.g, x0(l.g), yTop), b = pt(l.g, x1(l.g), yTop), dd = hz(sub(b, a)); grids.push({ name: `G${l.g}`, a: P3(addv(a, mul(dd, -10))), b: P3(addv(b, mul(dd, 10))) }); });
      for (let k = 0; k <= ns; k++) { const za = (-G.ohL - e) * 12, zb = (ys[nb - 1] + G.ohR + e) * 12; grids.push({ name: lab(k), a: P3(dk(G.xb(k, za / 12), za)), b: P3(dk(G.xb(k, zb / 12), zb)) }); }
      // reference planes square to each girder line at its bearings and hold-down points, half a bay each side
      const bay = g => Math.max(g > 1 ? ys[g - 1] - ys[g - 2] : 0, g < nb ? ys[g] - ys[g - 1] : 0, 6);
      const dirAt = (g, x) => hz(sub(pt(g, x + 1, yTop), pt(g, x - 1, yTop)));
      const pln = (g, x, name) => { const h = bay(g) / 2 + 2, p = pt(g, x, yTop), n = right(dirAt(g, x)); planes.push({ name, a: P3(addv(p, mul(n, -h))), b: P3(addv(p, mul(n, h))) }); return name; };
      const hd = q => { const nh = +((q.inp.harp || {}).n) || 0, a = nh > 0 ? (+q.inp.harp.frac || 0) * q.L : 0; return a > 0 ? a : 0; };
      lines.forEach(l => { l.brg = []; for (let k = 0; k <= ns; k++) if (l.qs.some(q => q.s === k || q.s === k + 1)) l.brg.push([xB(k, l.g), pln(l.g, xB(k, l.g), `${lab(k)} G${l.g}`)]);
        l.hd = []; l.qs.forEach(q => { const a = hd(q); if (a > 0) { const dir = q.xb >= q.xa ? 1 : -1;
          l.hd.push([(q.xa / 12) + dir * a, pln(l.g, q.xa / 12 + dir * a, `HD1 S${q.s} G${l.g}`)], [(q.xb / 12) - dir * a, pln(l.g, q.xb / 12 - dir * a, `HD2 S${q.s} G${l.g}`)]); } }); });
      // framing plan
      const hide = M.components.filter(c => c.stage === 'deck' || c.stage === 'appurtenances').map(c => c.id), all = grids.flatMap(q => [q.a, q.b]);
      const L1 = lines[0], LR = lines[lines.length - 1], sm = (L1.brg[0][0] + L1.brg[1][0]) / 2;
      const d0 = hz(sub(pt(L1.g, L1.brg[L1.brg.length - 1][0], yTop), pt(L1.g, L1.brg[0][0], yTop))), nR = right(d0);
      const zLo = Math.min(...lines.map(l => Math.min(bot(l.g, x0(l.g)), bot(l.g, x1(l.g))))) - 0.5, zHi = Math.max(...lines.map(l => Math.max(pt(l.g, x0(l.g), yTop)[2], pt(l.g, x1(l.g), yTop)[2])));
      const planDims = [{ name: 'girder spacing', refs: lines.map(l => `G${l.g}`), at: P3(pt(L1.g, sm, yTop)), dir: nR, away: d0, rows: 0 },
        { name: 'spans', refs: LR.brg.map(b => b[1]), at: P3(addv(pt(LR.g, LR.brg[0][0], yTop), mul(nR, G.ohR))), dir: d0, away: nR, rows: 1 }];
      if (LR.brg.length > 2) planDims.push({ name: 'overall', refs: [LR.brg[0][1], LR.brg[LR.brg.length - 1][1]], at: planDims[1].at, dir: d0, away: nR, rows: 2 });
      views.push({ id: 'PLAN', kind: 'plan', name: 'Framing plan', hide, xy: [[Math.min(...all.map(q => q[0])) - 8, Math.min(...all.map(q => q[1])) - 8], [Math.max(...all.map(q => q[0])) + 8, Math.max(...all.map(q => q[1])) + 8]].map(P3),
        z: [r4(zLo - 1), r4(zHi + 1)], dims: planDims });
      // girder elevations: each line seen from its right (the next line's side), stations to the right; cut half a bay to the right. Flat: one
      // view per line, all its spans; by Bridge Geometry one per span (the line follows the alignment, a precast girder is straight per span)
      const elevIds = [];
      lines.forEach(l => { const g = l.g, cutR = g < nb ? (ys[g] - ys[g - 1]) / 2 : bay(g) / 2, dep = cutR + (g > 1 ? (ys[g - 1] - ys[g - 2]) / 2 : bay(g) / 2);
        const runs = PL ? l.qs.map(q => ({ xa: Math.min(q.x0, q.x1) / 12, xb: Math.max(q.x0, q.x1) / 12, qs: [q] })) : [{ xa: x0(g), xb: x1(g), qs: l.qs }];
        runs.forEach((ru, ri) => { const a = pt(g, ru.xa, yTop), b = pt(g, ru.xb, yTop), d = hz(sub(b, a)), n = right(d), O = addv(a, mul(n, cutR)), Lr = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const zb = Math.min(bot(g, ru.xa), bot(g, ru.xb), zLo + 0.5) - 0.5, zt = Math.max(a[2], b[2]), at = [O[0], O[1], zb];
          const inR = x => x >= ru.xa - 1e-6 && x <= ru.xb + 1e-6, brs = l.brg.filter(q => inR(q[0])), hds = l.hd.filter(q => inR(q[0]));
          const dims = [], ref = brs.concat(hds).sort((p, q) => p[0] - q[0]);
          if (hds.length) dims.push({ name: 'bearings and hold-downs', refs: ref.map(q => q[1]), at: P3(at), dir: d, away: [0, 0, -1], rows: 1 });
          if (brs.length > 1) dims.push({ name: 'spans', refs: brs.map(q => q[1]), at: P3(at), dir: d, away: [0, 0, -1], rows: dims.length + 1 });
          const notes = [{ name: 'strand pattern', text: ru.qs.map(strandNote).join('\n\n') + '\nStrand heights from the bottom of the girder; debonded lengths from each end of the girder.', at: P3(at), away: [0, 0, -1], rows: dims.length + 1.5 }];
          const id = `E_G${g}${runs.length > 1 ? `_S${ru.qs[0].s}` : ''}`; elevIds.push(id);
          views.push({ id, kind: 'section', name: `Girder G${g} elevation${runs.length > 1 ? `, span ${ru.qs[0].s}` : ''}`, o: P3(O), x: d, up: [0, 0, 1], w: [-3, r4(Lr + 3)], h: [r4(zb - O[2] - 1), r4(zt - O[2] + 5)], depth: r4(dep), dims, notes }); }); });
      // typical section at mid-span 1 of the first line, looking up-station; deck edges as planes
      const c0 = pt(L1.g, sm, yTop), xm = sm * 12, EL = dk(xm, d.zL), ER = dk(xm, d.zR);
      const wL = dot(sub(EL, c0), nR), wR = dot(sub(ER, c0), nR), hi = Math.max(EL[2], ER[2], c0[2]);
      planes.push({ name: 'DECK L', a: P3(addv(EL, mul(d0, -6))), b: P3(addv(EL, mul(d0, 6))) }, { name: 'DECK R', a: P3(addv(ER, mul(d0, -6))), b: P3(addv(ER, mul(d0, 6))) });
      const tAt = [c0[0], c0[1], hi + 4];
      views.push({ id: 'TYP', kind: 'section', name: 'Typical section', o: P3(c0), x: nR, up: [0, 0, 1], w: [r4(Math.min(wL, wR) - 3), r4(Math.max(wL, wR) + 3)], h: [r4(zLo - c0[2] - 2), r4(hi - c0[2] + 7)], depth: 2,
        dims: [{ name: 'deck and girders', refs: ['DECK L', ...lines.map(l => `G${l.g}`), 'DECK R'], at: P3(tAt), dir: nR, away: [0, 0, 1], rows: 1 }, { name: 'deck width', refs: ['DECK L', 'DECK R'], at: P3(tAt), dir: nR, away: [0, 0, 1], rows: 2 }] });
      M.setSheets({ grids, planes, views, sheets: [{ name: 'Framing plan', views: ['PLAN'] }, { name: 'Girder elevations', views: elevIds }, { name: 'Typical section', views: ['TYP'] }] });
    }
    /* a span's strand pattern, from its inputs (as strandSys reads them: a row's debonded strands only with a debonded length) */
    function strandNote(q) { const i = q.inp, rows = (i.rows || []).filter(r => +r.n > 0), hp = i.harp || {}, nh = +hp.n || 0, sz = String((i.str && i.str.size) || '').replace(/\s*in$/i, '');
      const nS = rows.reduce((a, r) => a + +r.n, 0), out = [`Span ${q.s}, ${q.girder} (type ${q.label}): ${nS + nh} strands, ${sz} in dia.`];
      rows.forEach(r => { const nd = +r.dbnd > 0 ? Math.min(+r.nd || 0, +r.n) : 0;
        out.push(`  Row at ${n2(+r.y)} in: ${+r.n} straight${nd > 0 ? `, ${nd} of them debonded ${n2(+r.dbnd)} ft` : ''}`); });
      if (nh > 0) out.push(`  Draped: ${nh}, at ${n2(+hp.yEnd)} in at the CL bearings and ${n2(+hp.yMid)} in between the hold-downs, ${n2((+hp.frac || 0) * q.L)} ft (${n2(+hp.frac || 0)} L) from each CL bearing`);
      return out.join('\n'); }

    const check = R.modelCheck(M);
    return { ok: check.length === 0, errors: check.map(c => `${c.id} piece ${c.piece}: ${c.problems.join('; ')}`), warnings, M, counts, check, placed: PL ? 'geometry' : 'flat' };
  }
  const fileName = (P, tag) => `${((P.project && P.project.name) || 'ps-bridge').replace(/[^\w.-]+/g, '_')}_${tag}_revit.json`;
  window.PSBRevit = { build, pieces, trap, fileName };
})();
