/* apps/steel-bridge/engine/loads.js — the cross-section and the dead loads per girder (window.SBDLoads). Classic script, no DOM.
   Needs window.SharedSteps, window.SBDSections, window.SBDOwners and window.SBDLldf, loaded first (read at call time).

   Ported 2026-10-29 from GirderDetail ("Steel Bridge Design.html"), LLDF and DLs module: GM.df.compute (whole: input checks,
   deck edges, live-load traffic faces, the regions and factors through SBDLldf, the dead loads) and the functions it calls:
   numRows, parseDim, dfOpt, dfXsIn, dfEdgeIn, dfBridgeEff, dfEdges, dfLLFace, dfDead; and the girder self-weight of the
   Structural analysis (GM.sa.compute: wSt, SA_PLF). The arithmetic is the same, operation for operation (tests/engine/loads.test.mjs).
   New here: the worked steps of every load and of each girder's share, and fromModel(), which builds the module input from
   the sbd2 project (engine/model.js).

   Units: deck positions, widths, spacings, overhangs ft (x from the left deck edge); thicknesses, curb sizes, plates in;
   unit weights kcf; area loads psf; line loads klf; point loads kip.
   Code: AASHTO LRFD 10th Ed. (2024) Art. 3.5.1 (dead loads), 4.6.2.2.1 (permanent loads distributed equally, "Typical
   AASHTO"), 3.6.1.6 (pedestrian load); MassDOT LRFD Bridge Manual Part I 3.5.3 (pile-cap distribution of superimposed
   dead loads, Fig. 3.5.3-1 beam classes), RIDOT BDM 3.3.1 (60/40), owner rules through SBDOwners.

   Module input (the shape of GirderDetail's: b the bridge, p the module's own inputs):
     b: { ok, nb, S, bays [ft], ohL, ohR, barrier (ft), barW (klf), faceL, faceR (ft), edge (null or per side { mode, … }),
          tsDeck (structural slab, in), tsac (sacrificial / integral wearing thickness, dead load only, in), haunch (in), fc (ksi), wc (kcf),
          wcE (kcf, for E_c only; optional), fws (psf), sip (psf), spans [ft], cont, skews [deg per support], regions (SBDLldf.regions),
          lf (owner load rules, SBDOwners.loadFactors) }
     p: { gap, kg, skewV, skewVx ('whole' | 'taper', N3 2026-11-23; absent: 'whole'), extMin, dl: { method, ped, swL, swThkL, swR, swThkR, medW, medThk, medJoint, wcA, fenceL, fenceXL, fenceR, fenceXR,
          wsMode, wsThk, wsGam }, extra: [{ name, cat, x, plf, dist }], ovl: [{ name, mode, psf, thk, gam }],
          edges: { L, R: { type, bw, bwt, cw, ch, rw, rp, rf, face, bMode?, bShape?, bDims?, bPts?, bGam? (BARG: 'geom' = from the geometry, shared/barrier.js) } } | absent, loadOverrides: { id: { x, plf, dist } }, beamClass: { i: class } } */
(function () {
  'use strict';
  const ED = 'AASHTO LRFD 10th Ed.';
  const St = () => window.SharedSteps;
  const n2 = x => St().n(x, 2), n3 = x => St().n(x, 3), n4 = x => St().n(x, 4);
  const f2 = x => (typeof x === 'number' && isFinite(x) ? x : NaN).toFixed(2);   // GirderDetail f2 (text of a message)

  /* GirderDetail parseDim / nm: a number, or text such as "1 1/2" */
  function parseDim(v) { if (typeof v === 'number') return v; if (v == null) return NaN; let s = String(v).trim().replace(/["”]/g, '').replace(/(\d)-(\d)/g, '$1 $2').replace(/\s+/g, ' '); if (!s) return NaN;
    let m = s.match(/^(-?\d+(?:\.\d+)?) (\d+)\/(\d+)$/); if (m) return +m[1] + m[2] / m[3]; m = s.match(/^(\d+)\/(\d+)$/); if (m) return m[1] / m[2]; const n = Number(s); return isFinite(n) ? n : NaN; }
  const nm = v => typeof v === 'number' ? v : parseDim(v);
  const opt = v => (v == null || v === '' || (typeof v === 'number' && isNaN(v))) ? null : nm(v);   // GirderDetail dfOpt
  function numRows(rows, spec, lbl, errors) { return (rows || []).map((r0, i) => { const r = { i, name: r0.name || `${lbl} ${i + 1}` };
    spec.forEach(([k, label, ty, o]) => { if (ty === 'text' || ty === 'sel') { r[k] = r0[k]; return; }
      if (o && o.opt && (r0[k] == null || r0[k] === '' || (typeof r0[k] === 'number' && isNaN(r0[k])))) { r[k] = null; return; }
      const v = nm(r0[k]); r[k] = v; const min = o && o.min !== undefined ? o.min : 1e-12;
      if (!isFinite(v) || v < min) errors.push(`${r.name}: "${label}" must be ${min === 0 ? 'zero or positive' : 'positive'}.`); }); return r; }); }
  // GirderDetail GM.df.rowSpec / rowSpec2 (name, label, type, options)
  const CATS = { DC2: 'DC2', DW: 'DW', DC1: 'DC1', PL: 'Pedestrian LL', UT: 'Utility (noncomposite, DW factors)', UF: 'Future utility allowance (noncomposite, γ 1.25/0)' };
  const ROW_EXTRA = [['name', 'Description', 'text'], ['cat', 'Category', 'sel'], ['x', 'Location from left deck edge', 'num', { min: 0 }], ['plf', 'Line load', 'num', { min: 0 }], ['dist', 'Distribution', 'sel']];
  const ROW_OVL = [['name', 'Description', 'text'], ['mode', 'Entered as', 'sel'], ['psf', 'Weight', 'num', { min: 0, opt: true }], ['thk', 'Thickness', 'num', { min: 0, opt: true }], ['gam', 'Unit weight', 'num', { min: 0, opt: true }]];
  const DIST = { pilecap: 'MassDOT pile-cap', equal: 'Equal', two: 'Two adjacent', r64: 'RIDOT 60/40', md353: 'MassDOT 3.5.3 (by beam class)' };   // md353: SBMD (2026-12-05), the 'massdot' method's rule for DC2 / PL rows
  const CLS = { 'ext-curb': 'Exterior safety curb beam', interior: 'Interior beam', 'first-int': '1st interior roadway beam', 'ext-sw': 'Exterior sidewalk beam', 'int-sw': 'Interior sidewalk beam', 'median-int': 'Median beam (continuous slab, interior)', 'median-ext': 'Median beam (joint, exterior)' };
  const METHODS = { massdot: 'MassDOT 3.5.3 (superimposed DC and pedestrian LL by beam class; wearing surface equally)', aashto: 'Typical AASHTO (all loads equally to all beams)', ridot: 'RIDOT BDM 3.3.1 (barriers and sidewalks 60% fascia or sidewalk beams, 40% other interior beams)' };
  /* SBMD (2026-12-05; CLAUDE.md §6): the 'massdot' method's rule, stated on the Loads tab (Distribution card, Dead loads per girder) and in the report */
  const MD353_NOTE = 'MassDOT 3.5.3, by beam class (MassDOT LRFD Bridge Manual Part I 3.5.3.4 and 3.5.3.5, paraphrased): the superimposed dead loads (curbs, railings, barriers, sidewalk slabs and fences, the median, and added DC2 rows on "Follows the method") and the pedestrian load go to each beam by its class (Fig. 3.5.3-1, the Class column). The exterior beams, the 1st interior roadway beams, the sidewalk beams and the median beams take the pile-cap share P/N_b + max(0, P·e·c_i/Σc²); every other interior beam takes an equal share P/N_b; under the pedestrian load the exterior safety-curb beam also takes P/N_b. The wearing surface and overlays are shared equally. A row set to "MassDOT pile-cap" by hand keeps the pile-cap share on every beam, and DC1 and utility rows on "Follows the method" take the pile-cap share.';
  /* SB64 (2026-12-30; CLAUDE.md §6): the RIDOT 60/40 rule as dead() applies it (r64) */
  const R64_NOTE = 'RIDOT 60/40 (RIDOT Bridge Design Manual 3.3.1, paraphrased): the barriers, railings, curbs, sidewalk slabs and fences go 60% to the exterior (fascia) girder on their side and 40% evenly to the interior girders. Where a sidewalk is over two or more girders, all of these loads on that side go 60% evenly to the girders under the sidewalk and 40% evenly to the remaining interior girders. A girder counts as under the sidewalk when its centerline is within the sidewalk width. The exterior girder on the other side takes none of them. A raised median, and an added DC2 row on "Follows the method", goes 60% evenly to the girders carrying it (those under it, or the two beside it) and 40% evenly to all the others. The wearing surface and overlays are shared equally; the pedestrian load, DC1 rows and utilities go to the two adjacent girders.';
  /* SBXMIN (2026-12-30, engineer; CLAUDE.md §4, §6): "exterior not less than interior" is a requirement on capacity (ui/extcap.js), never on the live load.
     XMIN_OLD: shown for a project saved with the former setting (xs.lldf.extMin true; kept in the saved data, no longer read) at Yes. */
  const XMIN_NOTE = 'Every exterior girder takes its own live load distribution factors; they are not raised to the interior girders\' factors. AASHTO LRFD 10th Ed. Art. 2.5.2.7.1 asks that an exterior girder\'s load-carrying capacity be not less than an interior girder\'s, unless a future widening is virtually inconceivable. That is a requirement on the resistance: it is compared in "Exterior girder capacity" (Flexure), which needs a girder type on an interior line too.';
  const XMIN_OLD = 'This project was saved with the former setting "Exterior not less than interior" at Yes, which raised the exterior girders\' factors to the interior girders\'. The setting is no longer used, so the exterior girders\' live load results can be lower than before.';
  const STEEL_PLF = 490 / 144;   // lb per ft per in² of steel: 490 pcf / 144 in²/ft² = 3.4028 (Table 3.5.1-1; SB2-A2, 2026-10-29: GirderDetail's SA_PLF rounds it to 3.4)

  /* optional cross-section inputs (GirderDetail dfXsIn): appurtenance concrete w_c, sidewalk fences, wearing surface by thickness, overlays */
  function xsIn(p, errors) {
    const dl = p.dl || {}, o = { wcA: null, fenceL: null, fenceXL: null, fenceR: null, fenceXR: null, wsThk: null, wsGam: null, fws: null, ovl: [] };
    const wcA = opt(dl.wcA); if (wcA !== null) { if (wcA > 0) o.wcA = wcA; else errors.push('Appurtenance concrete unit weight must be positive (or blank for the deck w_c).'); }
    ['L', 'R'].forEach(sd => { const w = opt(dl['fence' + sd]), x = opt(dl['fenceX' + sd]), sw = nm(dl['sw' + sd]) > 0 ? nm(dl['sw' + sd]) : 0, nm_ = sd === 'L' ? 'Left' : 'Right';
      if (w === null && x === null) return;
      if (w !== null && !(w >= 0)) errors.push(`${nm_} sidewalk railing or fence: the weight must be zero or positive.`);
      if (!(x > 0 && x <= sw + 1e-9)) errors.push(`${nm_} sidewalk railing or fence: its position from the deck edge must be on the ${sd === 'L' ? 'left' : 'right'} sidewalk (0 < x ≤ ${sw > 0 ? sw + ' ft' : 'the sidewalk width; no sidewalk is entered'}).`);
      o['fence' + sd] = w !== null && w > 0 ? w : 0; o['fenceX' + sd] = x; });
    if (dl.wsMode === 'thk') { const t = opt(dl.wsThk), g = opt(dl.wsGam);
      if (!(t > 0) || !(g > 0)) errors.push('Wearing surface by thickness: enter a positive thickness and unit weight.'); else { o.wsThk = t; o.wsGam = g; o.fws = t / 12 * g * 1000; } }
    const ov = numRows(Array.isArray(p.ovl) ? p.ovl : [], ROW_OVL, 'Overlay', errors);
    o.ovl = ov.map(r => { if (r.mode === 'thk') { if (!(r.thk > 0) || !(r.gam > 0)) { errors.push(`${r.name}: enter a positive thickness and unit weight.`); return null; } return { name: r.name, q: r.thk / 12 * r.gam * 1000, thk: r.thk, gam: r.gam }; }
      if (r.psf === null) { errors.push(`${r.name}: enter its weight in psf.`); return null; } return { name: r.name, q: r.psf }; }).filter(Boolean);
    return o;
  }

  /* deck edges (GirderDetail dfEdgeIn): per side a barrier (bw width at the deck ft, bwt klf) or a curb (cw, ch in) and railing (rw klf at
     rp ft; traffic face rf, blank = rp). Traffic face at the deck edge: the barrier width; a curb lower than 12 in is mountable and the railing
     face governs; 12 in or higher, the curb face (or the railing face if farther in). An entered "edge to traffic face" governs. */
  const EDGE_K = ['bw', 'bwt', 'cw', 'ch', 'rw', 'rp', 'rf', 'face'];
  const EDGE_LBL = { bw: 'the barrier width', bwt: 'the barrier weight', cw: 'the curb width', ch: 'the curb height', rw: 'the railing weight', rp: 'the railing load point', rf: 'the railing traffic face', face: 'the edge to traffic face' };
  /* SBRAIL (2026-12-09): the HMA thickness a standard railing's outline takes (in): the wearing surface entered as a thickness, else null
     (shared/railings.js then takes the sheets' 3 in minimum; engineer 2026-12-09) */
  const hmaOf = (mode, thk) => mode === 'thk' && opt(thk) !== null && opt(thk) >= 0 ? opt(thk) : null;
  function edgeIn(E, errors, ctx) {
    if (!E || !E.L || !E.R) return null; const o = {}, hma = ctx && ctx.hma != null ? ctx.hma : null;
    ['L', 'R'].forEach(sd => { const e = E[sd] || {}, nm_ = sd === 'L' ? 'Left' : 'Right', q = { type: e.type === 'curb' ? 'curb' : 'barrier' };
      EDGE_K.forEach(k => { q[k] = opt(e[k]); });
      /* BARG (2026-11-24, engineer: "enter the barrier geometry … and let the app calculate the weight"): "Barrier weight from: Geometry"
         (e.bMode 'geom'; absent or 'entered': as before, the typed bw and bwt). The weight and the width at the deck come from the shape
         (shared/barrier.js, window.SharedBarrier, read here only in this mode) and go where the typed bw and bwt go; q.geo keeps the shape
         for the worked steps and the load point (the centroid, engineer 2026-11-24; edgeLoads). */
      let geoBad = false;
      if (q.type === 'barrier' && e.bMode === 'geom') { const B = window.SharedBarrier;
        if (!B) { errors.push(`${nm_} deck edge: the barrier geometry cannot be computed (shared/barrier.js is not loaded).`); geoBad = true; }
        else { const G = B.compute(B.spec(e)); if (!G.ok) { G.errors.forEach(x => errors.push(`${nm_} deck edge: ${x.msg}.`)); geoBad = true; } else { q.bw = G.bDeck; q.bwt = G.w; q.geo = G; } } }
      /* SBRAIL (2026-12-09; engineer 2026-12-08/09): "Barrier weight from: Standard railing" (e.bMode 'preset', e.bPreset the id of
         shared/railings.js; e.bGam, e.bRailW the CP-MTL3 top rail klf, e.bPil / e.bPilSp the CT-MTL2 pilasters). The concrete weight and
         the traffic face come from the owner's outline at the project's HMA thickness (else 3 in) and go where the typed bw and bwt go;
         the metal railing and the pilasters are their own DC2 line loads (edgeLoads). q.geo keeps the outline for the drawings. */
      if (q.type === 'barrier' && e.bMode === 'preset') { const RR = window.SharedRailings;
        if (!RR) { errors.push(`${nm_} deck edge: the standard railing cannot be computed (shared/railings.js is not loaded).`); geoBad = true; }
        else { const C = RR.compute(e.bPreset, { hma, gam: e.bGam, metal: e.bRailW, pil: e.bPil === true, pilSp: e.bPilSp });
          if (!C.ok) { C.errors.forEach(x => errors.push(`${nm_} deck edge: ${x.msg}.`)); geoBad = true; }
          else { q.bw = C.bDeck; q.bwt = C.w; q.pre = C; if (C.pts) q.geo = { ok: true, pre: true, pts: C.pts, h: C.h, A: C.A, w: C.w, xc: C.xc, xcIn: C.xcIn, bIn: C.bIn, bDeck: C.bDeck }; } } }
      if (!geoBad) (q.type === 'curb' ? ['cw', 'ch', 'rw', 'rp'] : ['bw', 'bwt']).forEach(k => { if (!(q[k] !== null && q[k] >= 0)) errors.push(`${nm_} deck edge: enter ${EDGE_LBL[k]} (zero or positive).`); });
      ['rf', 'face'].forEach(k => { if (q[k] !== null && !(q[k] >= 0)) errors.push(`${nm_} deck edge: ${EDGE_LBL[k]} must be zero or positive (or blank).`); });
      if (q.type === 'barrier') { q.fAuto = q.bw; q.fbyAuto = 'barrier face'; }
      else { const rf = q.rf !== null ? q.rf : q.rp, cf = q.cw / 12; q.mount = !(q.ch >= 12 - 1e-9);
        if (q.mount) { q.fAuto = rf; q.fbyAuto = `railing face (the ${f2(q.ch)} in curb is mountable, < 12 in)`; }
        else if (rf > cf + 1e-9) { q.fAuto = rf; q.fbyAuto = 'railing face'; } else { q.fAuto = cf; q.fbyAuto = `curb face (${f2(q.ch)} in ≥ 12 in)`; } }
      if (q.face !== null) { q.f = q.face; q.fby = 'edge to traffic face entered'; } else { q.f = q.fAuto; q.fby = q.fbyAuto; }
      o[sd] = q; });
    return o;
  }
  /* the bridge with the module's deck edges in place of the ones sent (GirderDetail dfBridgeEff) */
  function bridgeEff(b, Ed) {
    if (!Ed) return b; const edge = {};
    ['L', 'R'].forEach(sd => { const q = Ed[sd]; edge[sd] = q.type === 'curb' ? { mode: 'curb', cw: q.cw, ch: q.ch, rp: q.rp, rw: q.rw, fby: q.fby } : { mode: 'barrier', bw: q.bw, w: q.bwt, fby: q.fby, ...(q.geo ? { geo: q.geo } : {}), ...(q.pre ? { pre: q.pre } : {}) }; });
    return { ...b, edge, faceL: Ed.L.f, faceR: Ed.R.f, gdEdges: Ed };
  }
  /* edge line loads (GirderDetail dfEdges): a barrier, or a curb (cw/12 × ch/12 × w_c) plus a railing, per side; x from that side's edge */
  function edgeLoads(b, wcA) {
    const out = [];
    ['L', 'R'].forEach(sd => { const e = b.edge && b.edge[sd], nm_ = sd === 'L' ? 'Left' : 'Right';
      if (e && e.mode === 'curb') { if (e.cw > 0 && e.ch > 0) out.push({ id: 'curb' + sd, desc: `${nm_} curb`, cat: 'DC2', side: sd, x: e.cw / 24, plf: e.cw / 12 * e.ch / 12 * (wcA > 0 ? wcA : b.wc), def: { kind: 'curb', cw: e.cw, ch: e.ch, wc: wcA > 0 ? wcA : b.wc } });
        if (e.rw > 0) out.push({ id: 'rail' + sd, desc: `${nm_} railing`, cat: 'DC2', side: sd, x: e.rp, plf: e.rw }); }
      else if (e && e.mode === 'barrier' && e.pre) { const C = e.pre, nmP = `${nm_} ${C.P.sys}`;   // SBRAIL (2026-12-09): a standard railing: its concrete at its centroid, then its metal railing and pilasters
        if (e.w > 0) out.push({ id: 'bar' + sd, desc: `${nmP} ${C.P.sys === 'S3-MTL4' ? 'safety curb' : C.P.sys === 'CT-MTL2' ? 'railing' : 'barrier'}`, cat: 'DC2', side: sd, x: C.xc, plf: e.w, def: { kind: 'barPre', C } });
        C.parts.forEach(q => out.push({ id: (q.key === 'metal' ? 'brail' : 'bpil') + sd, desc: `${nmP} ${q.name}`, cat: 'DC2', side: sd, x: q.x, plf: q.w, def: { kind: 'barPrePart', C, key: q.key, lead: !(e.w > 0) && q === C.parts[0] } })); }
      else if (e && e.mode === 'barrier') { if (e.w > 0) out.push({ id: 'bar' + sd, desc: `${nm_} barrier`, cat: 'DC2', side: sd, x: e.geo ? e.geo.xc : e.bw / 2, plf: e.w, ...(e.geo ? { def: { kind: 'barGeo', G: e.geo, xHalf: e.bw / 2 } } : {}) }); }   // BARG: from the geometry, at its centroid x̄ (engineer 2026-11-24); entered: at bw/2 (as before)
      else if (b.barW > 0) out.push({ id: 'bar' + sd, desc: `${nm_} barrier`, cat: 'DC2', side: sd, x: b.barrier / 2, plf: b.barW }); });
    return out;
  }
  /* live-load traffic face each side (GirderDetail dfLLFace): the innermost non-mountable element: the deck-edge face, a sidewalk
     12 in or thicker (its curb face), or a railing or fence on the sidewalk; a sidewalk thinner than 12 in is mountable and ignored.
     RCURB (sb-ridot-curb PR, 2026-11-25): dl.mountL / dl.mountR ('yes' | 'no'; xs.sidewalks.<side>.mount) set it as entered; absent or 'auto':
     the 12 in rule, as before. dl.mcaseL / dl.mcaseR (set by cases() below only): the curb face of case 2 of RIDOT BDM 3.4.1.1.1.
     Engineer's answers 2026-11-26 (#1730 Q1, Q2; CLAUDE.md §4): dl.mountH (in; set by compute() for an owner of CURB2 only): Automatic is then
     "mountable when the sidewalk is no thicker than dl.mountH" (the project setting xs.sidewalks.mountH, default MOUNT_H = 8 in) in place of the
     12 in rule; other owners keep the 12 in rule. dl.nofenceL / dl.nofenceR (set by cases() only, case 1): a railing or fence on that sidewalk
     does not bound the roadway (its weight stays in the dead loads). */
  function llFaces(b, dl, xs, fL, fR) {
    const o = {};
    ['L', 'R'].forEach(sd => { const f = sd === 'L' ? fL : fR, sw = nm(dl['sw' + sd]) > 0 ? nm(dl['sw' + sd]) : 0, t = nm(dl['swThk' + sd]), curb = !!(b.edge && b.edge[sd] && b.edge[sd].mode === 'curb');
      const mo = dl['mount' + sd], how = dl['mcase' + sd] ? `case 2 of ${typeof dl['mcase' + sd] === 'string' ? dl['mcase' + sd] : 'RIDOT BDM 3.4.1.1.1'}: the curb-to-curb roadway` : mo === 'yes' || mo === 'no' ? 'entered' : '';
      const mH = nm(dl.mountH) > 0 ? nm(dl.mountH) : null, auto = mH ? t <= mH + 1e-9 : !(t >= 12 - 1e-9);   // Q1 (2026-11-26): the owner's mountable height
      const mount = sw > 0 && (mo === 'yes' ? true : mo === 'no' ? false : auto), c = [{ x: f, by: b.edge && b.edge[sd] && b.edge[sd].fby ? b.edge[sd].fby : curb ? 'curb and railing traffic face' : 'barrier face' }];
      if (sw > 0 && !mount) c.push({ x: sw, by: how ? `sidewalk curb face (${f2(t)} in sidewalk, not mountable: ${how})` : mH ? `sidewalk curb face (${f2(t)} in > ${f2(mH)} in, the mountable curb height)` : `sidewalk curb face (${f2(t)} in ≥ 12 in)` });
      const fx = xs && xs['fenceX' + sd]; if (sw > 0 && fx > 0 && !dl['nofence' + sd]) c.push({ x: fx, by: 'railing or fence on the sidewalk' });   // Q2: not in case 1
      const g = c.reduce((a, q) => q.x > a.x + 1e-9 ? q : a);
      o[sd] = { r: g.x, by: g.by, mount, sw, t, rOld: Math.max(f, sw), ...(how ? { how } : mH && mount && mo !== 'yes' ? { how: `≤ ${f2(mH)} in, the mountable curb height` } : {}), ...(mH ? { mH } : {}), ...(sw > 0 && fx > 0 && dl['nofence' + sd] ? { fenceIgn: fx } : {}) }; });
    return o;
  }

  /* dead(p, geo, a): the line loads across the deck and each girder's share (GirderDetail dfDead).
     p: { Nb, OL, ts (deck thickness for the weight, in), fL, fR }; geo: SBDLldf.geometry; a: the dead-load inputs (dl with numbers,
     fws, uwc, uwcA, hh, sip, bf (top flange width, in), edges (edgeLoads), extra, fences, ws, ovl, ovr (overrides), bcls (beam classes)).
     Deck: tributary width (half bays, the overhang on the exterior girder) × t × w_c; haunch h × b_f × w_c; SIP forms on the clear bays.
     DKOH (2026-12-16): a.tOH, the thickened overhang's total thickness (in, deck.tOH; absent: none): the exterior girder's deck adds
     b_x (t_OH − t)/12 w_c, b_x = the overhang outside its top flange tip (o − b_f,0/2; the step at the flange tip, engineer 2026-12-16).
     Line loads by method: 'massdot' by beam class ('md353', SBMD 2026-12-05) for the DC2 and pedestrian rows, the pile-cap analogy
     P/N + max(0, P e c_i / Σc²) for its other rows (wearing surface equally); 'aashto' equally; 'ridot' 60/40
     (RIDOT BDM 3.3.1; SB64, engineer 2026-12-30: a sidewalk over two or more girders spreads the barrier, railing, curb and fence on its side too);
     'two' the two adjacent girders (a load outside an exterior girder levered about the first interior one). */
  function dead(p, geo, a) {
    const N = p.Nb, ub = geo.pos.map(x => p.OL + x), Wd = geo.Wdeck, uc = a.uwc, ua = a.uwcA > 0 ? a.uwcA : uc, F = [];
    const swL = a.swL > 0 ? a.swL : 0, swR = a.swR > 0 ? a.swR : 0;
    (a.edges || []).forEach(E => F.push({ ...E, x: E.side === 'L' ? E.x : Wd - E.x }));
    if (swL) F.push({ id: 'swL', desc: 'Left sidewalk slab', cat: 'DC2', x: swL / 2, plf: swL * a.swThkL / 12 * ua, x0: 0, x1: swL, def: { kind: 'sw', w: swL, t: a.swThkL, wc: ua } });
    if (swR) F.push({ id: 'swR', desc: 'Right sidewalk slab', cat: 'DC2', x: Wd - swR / 2, plf: swR * a.swThkR / 12 * ua, x0: Wd - swR, x1: Wd, def: { kind: 'sw', w: swR, t: a.swThkR, wc: ua } });
    if (a.fenceL > 0) F.push({ id: 'fenceL', desc: 'Left sidewalk railing or fence', cat: 'DC2', x: a.fenceXL, plf: a.fenceL });
    if (a.fenceR > 0) F.push({ id: 'fenceR', desc: 'Right sidewalk railing or fence', cat: 'DC2', x: Wd - a.fenceXR, plf: a.fenceR });
    if (a.medW > 0) F.push({ id: 'med', desc: 'Raised median', cat: 'DC2', x: Wd / 2, plf: a.medW * a.medThk / 12 * ua, x0: Wd / 2 - a.medW / 2, x1: Wd / 2 + a.medW / 2, joint: a.medJoint === 'yes', def: { kind: 'sw', w: a.medW, t: a.medThk, wc: ua } });
    const wx0 = Math.max(p.fL, swL), wx1 = Wd - Math.max(p.fR, swR);
    if (a.fws > 0 && wx1 > wx0) F.push({ id: 'ws', desc: 'Future wearing surface', cat: 'DW', x: (wx0 + wx1) / 2, plf: a.fws / 1000 * (wx1 - wx0), x0: wx0, x1: wx1, forceEqual: true, ...(a.wsThk > 0 ? { q: a.fws, thk: a.wsThk, gam: a.wsGam } : {}), def: { kind: 'area', q: a.fws } });
    (a.ovl || []).forEach((o, k) => { if (o.q > 0 && wx1 > wx0) F.push({ id: 'ovl' + k, desc: o.name, cat: 'DW', x: (wx0 + wx1) / 2, plf: o.q / 1000 * (wx1 - wx0), x0: wx0, x1: wx1, forceEqual: true, q: o.q, thk: o.thk, gam: o.gam, def: { kind: 'area', q: o.q } }); });
    const wkL = Math.max(swL - p.fL, 0), wkR = Math.max(swR - p.fR, 0);
    if (a.ped > 0) { if (wkL) F.push({ id: 'pedL', desc: 'Left pedestrian LL', cat: 'PL', x: p.fL + wkL / 2, plf: a.ped / 1000 * wkL, def: { kind: 'ped', q: a.ped, w: wkL } }); if (wkR) F.push({ id: 'pedR', desc: 'Right pedestrian LL', cat: 'PL', x: Wd - p.fR - wkR / 2, plf: a.ped / 1000 * wkR, def: { kind: 'ped', q: a.ped, w: wkR } }); }
    (a.extra || []).forEach((u, k) => { if (u.plf) F.push({ id: 'u' + k, desc: u.desc || `Added load ${k + 1}`, cat: u.cat || 'DC2', x: u.x, plf: u.plf, dist: u.dist }); });
    const OV = a.ovr || {};
    F.forEach(L => { const o = OV[L.id]; if (!o || /^(u\d|ovl|ped)/.test(L.id)) return; const ch = [];
      if (o.x != null && isFinite(o.x)) { L.xAuto = L.x; L.x = +o.x; ch.push('x'); }
      if (o.plf != null && isFinite(o.plf)) { L.plfAuto = L.plf; L.plf = +o.plf; ch.push('plf'); }
      if (o.dist && DIST[o.dist]) { L.distAuto = L.forceEqual || a.method === 'aashto' ? 'equal' : a.method === 'ridot' ? (L.cat === 'DW' ? 'equal' : L.cat === 'PL' ? 'two' : 'r64') : (L.cat === 'DC2' || L.cat === 'PL' ? 'md353' : 'pilecap'); L.dist = o.dist; ch.push('dist'); }   // SBMD: md353
      if (ch.length) L.ovr = ch; });
    // classification (MassDOT Fig. 3.5.3-1)
    const cls = new Array(N).fill('interior'), sw = new Array(N).fill(false), inR = (x, f) => x >= f.x0 - 0.02 && x <= f.x1 + 0.02;
    F.filter(f => f.id === 'swL' || f.id === 'swR').forEach(f => { let any = false; ub.forEach((x, i) => { if (inR(x, f)) { sw[i] = true; any = true; } }); if (!any) { let bi = 0; ub.forEach((x, i) => { if (Math.abs(x - f.x) < Math.abs(ub[bi] - f.x)) bi = i; }); sw[bi] = true; } });
    F.filter(f => f.id === 'med').forEach(f => ub.forEach((x, i) => { if (inR(x, f)) cls[i] = f.joint ? 'median-ext' : 'median-int'; }));
    for (let i = 0; i < N; i++) if (sw[i] && cls[i] === 'interior') cls[i] = 'int-sw';
    const li = sw.findIndex(Boolean); if (li >= 0) cls[li] = 'ext-sw'; let ri = -1; for (let i = N - 1; i >= 0; i--) if (sw[i]) { ri = i; break; } if (ri >= 0) cls[ri] = 'ext-sw';
    [0, N - 1].forEach(e => { if (cls[e] === 'interior') cls[e] = 'ext-curb'; });
    for (let i = 0; i < N; i++) if (cls[i] === 'interior') { cls[i] = 'first-int'; break; } for (let i = N - 1; i >= 0; i--) if (cls[i] === 'interior') { cls[i] = 'first-int'; break; }
    const clsAuto = cls.slice(); if (a.bcls) Object.entries(a.bcls).forEach(([i, k]) => { if (+i >= 0 && +i < N && CLS[k]) cls[+i] = k; });
    // distribution
    const method = a.method === 'aashto' ? 'aashto' : a.method === 'ridot' ? 'ridot' : 'massdot', xbar = ub.reduce((s, x) => s + x, 0) / N, c = ub.map(x => x - xbar), S2 = c.reduce((s, ci) => s + ci * ci, 0) || 1e-9;
    const pile = (P, xL) => { const e = xL - xbar; return ub.map((x, i) => P / N + Math.max(0, P * e * c[i] / S2)); }, equal = P => ub.map(() => P / N);
    /* GD14 (engineer's decision 2026-12-03; CLAUDE.md §4): a load outside an exterior girder: the exterior girder takes P(1 + a/S); the
       relief on the first interior girder (−P·a/S) is ignored, taken as 0 (conservative). Before: r[1] = -P * a / S1 (r[N - 2] likewise). */
    const two = (P, xL) => { const r = ub.map(() => 0);
      if (xL <= ub[0]) { const S1 = N > 1 ? ub[1] - ub[0] : 0, a = ub[0] - xL; if (S1 > 0 && a > 0) { r[0] = P * (1 + a / S1); r[1] = 0; } else r[0] = P; }
      else if (xL >= ub[N - 1]) { const S1 = N > 1 ? ub[N - 1] - ub[N - 2] : 0, a = xL - ub[N - 1]; if (S1 > 0 && a > 0) { r[N - 1] = P * (1 + a / S1); r[N - 2] = 0; } else r[N - 1] = P; } else { let k = 0; while (k < N - 2 && ub[k + 1] < xL) k++; const t = (xL - ub[k]) / (ub[k + 1] - ub[k]); r[k] = P * (1 - t); r[k + 1] = P * t; } return r; };
    const trib = ub.map((x, i) => (i === N - 1 ? Wd : (ub[i + 1] + x) / 2) - (i === 0 ? 0 : (ub[i - 1] + x) / 2));
    const bf = (a.bf || 0) / 12, tX = a.tOH > p.ts ? a.tOH - p.ts : 0, ohb = [Math.max(ub[0] - bf / 2, 0), Math.max(Wd - ub[N - 1] - bf / 2, 0)];   // DKOH: the thickened overhang
    const ohx = ub.map((x, i) => tX > 0 ? ((i === 0 ? ohb[0] : 0) + (i === N - 1 ? ohb[1] : 0)) * tX / 12 * uc : 0);
    const deck = trib.map((t, i) => t * p.ts / 12 * uc + ohx[i]), haunch = ub.map(() => (a.hh || 0) / 12 * bf * uc);
    const bays = ub.slice(1).map((x, i) => Math.max(x - ub[i] - bf, 0)), sip = ub.map((_, i) => (a.sip || 0) / 1000 * ((i > 0 ? bays[i - 1] / 2 : 0) + (i < N - 1 ? bays[i] / 2 : 0)));
    const dc1 = deck.map((v, i) => v + haunch[i] + sip[i]), dc2 = ub.map(() => 0), dw = ub.map(() => 0), pl = ub.map(() => 0), ut = ub.map(() => 0), uf = ub.map(() => 0);
    /* SB64 (2026-12-30, engineer; CLAUDE.md §4): RIDOT BDM 3.3.1: where the sidewalk is over two or more girders, 60% of ALL the edge loads on its side
       (slab, barrier, railing, curb, fence) goes evenly to the girders under it. Before: only the slab's; the others gave their 60% to the exterior girder
       alone. The metal railing and pilasters of a standard railing (brail, bpil) are edge loads too (before: treated as a median or other appurtenance). */
    const swCar = ['L', 'R'].map(s => { const f = F.find(q => q.id === 'sw' + s), k = f && f.def.t > 0 ? ub.map((x, i) => i).filter(i => inR(ub[i], f)) : []; return k.length > 1 ? k : null; });
    const r64 = (L) => { const r = ub.map(() => 0), sd = /L$/.test(L.id || '') ? 0 : /R$/.test(L.id || '') ? N - 1 : null, edge = /^(bar|brail|bpil|curb|rail|fence|sw)[LR]$/.test(L.id || '');
      let car = edge && swCar[sd ? 1 : 0] ? swCar[sd ? 1 : 0].slice() : L.x0 != null ? ub.map((x, i) => i).filter(i => inR(ub[i], L)) : [];
      if (edge && swCar[sd ? 1 : 0]) r.sw = sd ? 'right' : 'left';
      if (edge && car.length < 2) car = [sd != null ? sd : (L.x < Wd / 2 ? 0 : N - 1)];
      else if (!car.length) { if (L.x <= ub[0]) car = [0]; else if (L.x >= ub[N - 1]) car = [N - 1]; else { let k = 0; while (k < N - 2 && ub[k + 1] < L.x) k++; car = [k, k + 1]; } }
      const rest = ub.map((x, i) => i).filter(i => !car.includes(i) && (!edge || (i > 0 && i < N - 1)));
      if (!rest.length) car.forEach(i => r[i] += L.plf / car.length); else { car.forEach(i => r[i] += 0.6 * L.plf / car.length); rest.forEach(i => r[i] += 0.4 * L.plf / rest.length); }
      r.car = car; r.rest = rest; return r; };
    const rAuto = L => method === 'ridot' ? (L.cat === 'DW' ? 'equal' : L.cat === 'PL' || L.cat === 'DC1' || L.cat === 'UT' || L.cat === 'UF' ? 'two' : 'r64') : null;
    /* SBMD (2026-12-05, engineer's decision 2026-12-03; CLAUDE.md §4): MassDOT Bridge Manual Part I 3.5.3.4 (superimposed DC) and 3.5.3.5
       (pedestrian LL) by beam class, the rule 'md353' of lldf.html (LLMD I4, 2026-12-01): per girder class cls[i] (Fig. 3.5.3-1, the
       Beam class overrides included) the pile-cap share for the exterior safety-curb beam, the 1st interior roadway beam, the exterior and
       interior sidewalk beams and the median beams; P/N_b for every other interior beam, and for the exterior safety-curb beam under the
       pedestrian load (3.5.3.5). The 'massdot' method's rule for a DC2 or PL row that follows the method (the cross-section rows, an added
       row on "Follows the method"); its DC1 / UT / UF rows keep the pile cap. A row set to "MassDOT pile-cap" by hand (an added row's rule,
       or a load override's rule) keeps the plain pile cap. Before: 'pilecap' for every such row. */
    const md353 = L => { const pc = pile(L.plf, L.x), ped = L.cat === 'PL', r = ub.map((x, i) => cls[i] === 'interior' || (ped && cls[i] === 'ext-curb') ? L.plf / N : pc[i]); return r; };
    const mAuto = L => method === 'massdot' && (L.cat === 'DC2' || L.cat === 'PL') ? 'md353' : null;
    const per = F.map(L => { const dist = L.dist && L.dist !== 'auto' ? L.dist : (L.forceEqual ? 'equal' : rAuto(L) || (method === 'massdot' ? (L.dist === 'auto' && L.cat === 'DW' ? 'equal' : mAuto(L) || 'pilecap') : 'equal')), r = dist === 'equal' ? equal(L.plf) : dist === 'two' ? two(L.plf, L.x) : dist === 'r64' ? r64(L) : dist === 'md353' ? md353(L) : pile(L.plf, L.x);
      (L.cat === 'DC1' ? dc1 : L.cat === 'DW' ? dw : L.cat === 'PL' ? pl : L.cat === 'UT' ? ut : L.cat === 'UF' ? uf : dc2).forEach((_, i, arr) => arr[i] += r[i]);
      const out = { ...L, dist, ...(L.dist === 'auto' ? { byMethod: true } : {}), e: L.x - xbar, r: r.slice() }; if (r.car) { out.car = r.car; out.rest = r.rest; if (r.sw) out.carSw = r.sw; } return out; });
    const R = { N, ub, xbar, c, S2, trib, deck, haunch, sip, bf, bays, ...(tX > 0 ? { ohx, ohb, tOH: a.tOH, tX } : {}), hhIn: a.hh || 0, uc, sipq: a.sip || 0, dc1, dc2, dw, pl, ...(ut.some(v => v !== 0) || uf.some(v => v !== 0) ? { ut, uf } : {}), cls, method, per, Wd, ...(a.bcls ? { clsAuto } : {}) };
    R.steps = deadSteps(R, p, a);
    return R;
  }

  /* the worked steps of dead(): each line load, then each girder's deck, haunch, SIP and share of each line load, and its totals */
  function deadSteps(R, p, a) {
    const w = St().work('dl'), N = R.N, ref3 = `${ED} Art. 3.5.1`;
    w.add({ id: 'xbar', label: 'Centroid of the girder lines from the left deck edge', sym: '\\bar{x}', eq: '\\frac{\\sum x_{i}}{N_{b}}', sub: `\\frac{${R.ub.map(n2).join(' + ')}}{${N}}`, value: R.xbar, unit: 'ft', d: 3 });
    if (R.method === 'massdot' || R.per.some(L => L.dist === 'pilecap' || L.dist === 'md353')) w.add({ id: 'S2', label: 'Sum of the squared girder offsets (pile-cap method)', sym: '\\sum c^{2}', eq: '\\sum (x_{i} - \\bar{x})^{2}', sub: R.c.map(x => `(${n2(x)})^{2}`).join(' + '), value: R.S2, unit: 'ft^{2}', d: 2, ref: 'MassDOT Bridge Manual Part I 3.5.3' });
    R.per.forEach(L => {
      const d = L.def || {}, id = 'load.' + L.id, ovr = L.ovr && L.ovr.includes('plf');
      if (ovr) w.add({ id, label: `${L.desc} (${L.cat}): line load entered as an override`, sym: 'w', eq: '', sub: '', value: L.plf, unit: 'klf', d: 4, note: `Computed: ${n4(L.plfAuto)} klf.` });
      else if (d.kind === 'barGeo') w.take(window.SharedBarrier.steps(d.G, { prefix: 'dl', base: id + '.geo', wId: id, wLabel: `${L.desc} (${L.cat}), from its cross-section (Cross-section tab, Deck edges)`,
        wNote: `Load point: the barrier's centroid x̄_bar = ${n3(d.G.xc)} ft from the ${L.side === 'R' ? 'right' : 'left'} deck edge (engineer 2026-11-24; an entered barrier weight acts at half the barrier width, b/2 = ${n3(d.xHalf)} ft).` }));
      else if (d.kind === 'barPre') w.take(window.SharedRailings.steps(d.C, { prefix: 'dl', base: id + '.pre', wId: id, wLabel: `${L.desc} (${L.cat}), concrete weight from the ${d.C.P.owner} outline (Cross-section tab, Deck edges)` }));
      else if (d.kind === 'barPrePart') { if (d.lead) w.take(window.SharedRailings.steps(d.C, { prefix: 'dl', base: id + '.pre' }));   // SBRAIL: no concrete (S3-MTL4 on a sidewalk): the railing's steps here
        w.add({ id, label: `${L.desc} (${L.cat}), at x = ${n3(L.x)} ft from the ${L.side === 'R' ? 'right' : 'left'} deck edge`, sym: d.key === 'metal' ? 'w_{m}' : 'w_{p}', eq: '', sub: '', value: L.plf, unit: 'klf', d: 4,
          note: `Worked with the ${d.C.P.sys} (step dl.load.${d.lead ? L.id : 'bar' + L.side}.pre.${d.key === 'metal' ? 'wm' : 'wp'}).` }); }
      else if (d.kind === 'curb') w.add({ id, label: `${L.desc} (${L.cat})`, sym: 'w', eq: '\\frac{c_{w}}{12}\\frac{c_{h}}{12}w_{c}', sub: `\\frac{${n2(d.cw)}}{12}\\frac{${n2(d.ch)}}{12}(${n3(d.wc)})`, value: L.plf, unit: 'klf', d: 4, ref: `${ref3}, Table 3.5.1-1` });
      else if (d.kind === 'sw') w.add({ id, label: `${L.desc} (${L.cat})`, sym: 'w', eq: 'b\\frac{t}{12}w_{c}', sub: `${n2(d.w)}\\frac{${n2(d.t)}}{12}(${n3(d.wc)})`, value: L.plf, unit: 'klf', d: 4, ref: `${ref3}, Table 3.5.1-1` });
      else if (d.kind === 'area') w.add({ id, label: `${L.desc} (${L.cat}), between the curb faces`, sym: 'w', eq: '\\frac{q}{1000}(x_{1} - x_{0})', sub: `\\frac{${n2(d.q)}}{1000}(${n2(L.x1)} - ${n2(L.x0)})`, value: L.plf, unit: 'klf', d: 4, ref: ref3, note: L.thk ? `q = t/12 × γ × 1000 = ${n2(L.thk)}/12 × ${n3(L.gam)} × 1000 psf.` : '' });
      else if (d.kind === 'ped') w.add({ id, label: `${L.desc} on the walkable width`, sym: 'w', eq: '\\frac{PL}{1000}b_{walk}', sub: `\\frac{${n2(d.q)}}{1000}(${n2(d.w)})`, value: L.plf, unit: 'klf', d: 4, ref: `${ED} Art. 3.6.1.6` });
      else w.add({ id, label: `${L.desc} (${L.cat})`, sym: 'w', eq: '', sub: '', value: L.plf, unit: 'klf', d: 4, note: 'Line load as entered.' });
    });
    for (let i = 0; i < N; i++) {
      const g = `G${i + 1}`, ext = i === 0 || i === N - 1;
      w.add({ id: `${g}.trib`, label: `${g}: tributary deck width`, sym: 'b_{trib}', eq: ext ? (i === 0 ? 'o_{L} + \\frac{S_{1}}{2}' : '\\frac{S_{n}}{2} + o_{R}') : '\\frac{S_{i-1} + S_{i}}{2}', sub: '', value: R.trib[i], unit: 'ft', d: 3 });
      if (R.ohx && R.ohx[i] > 0) { const bx = (i === 0 ? R.ohb[0] : 0) + (i === N - 1 ? R.ohb[1] : 0);   // DKOH (2026-12-16): the thickened overhang, worked
        w.add({ id: `${g}.deck`, label: `${g}: deck slab with the thickened overhang (DC1)`, sym: 'w_{deck}', eq: 'b_{trib}\\frac{t}{12}w_{c} + b_{x}\\frac{t_{OH} - t}{12}w_{c}', sub: `${n3(R.trib[i])}\\frac{${n2(p.ts)}}{12}(${n3(a.uwc)}) + ${n3(bx)}\\frac{${n2(R.tOH)} - ${n2(p.ts)}}{12}(${n3(a.uwc)})`, value: R.deck[i], unit: 'klf', d: 4, ref: `${ref3}, Table 3.5.1-1`,
          note: `t_OH = the thickened overhang's total thickness (Cross-section tab), from the deck edge to the top flange tip of ${g}: b_x = the overhang o − b_f,0/2 = ${n3(bx)} ft (b_f,0 = ${n2(R.bf * 12)} in, the first region's top flange; the step at the flange tip). The thickening is in the dead load only, not in the composite section properties.${a.tsac > 0 ? ` t = structural ${n2(p.ts - a.tsac)} in + sacrificial ${n2(a.tsac)} in (dead load only).` : ''}` }); }
      else w.add({ id: `${g}.deck`, label: `${g}: deck slab (DC1)`, sym: 'w_{deck}', eq: 'b_{trib}\\frac{t}{12}w_{c}', sub: `${n3(R.trib[i])}\\frac{${n2(p.ts)}}{12}(${n3(a.uwc)})`, value: R.deck[i], unit: 'klf', d: 4, ref: `${ref3}, Table 3.5.1-1`, note: a.tsac > 0 ? `t = structural ${n2(p.ts - a.tsac)} in + sacrificial ${n2(a.tsac)} in (dead load only).` : '' });
      w.add({ id: `${g}.haunch`, label: `${g}: haunch (DC1), as entered (in the dead load also where the owner takes it as 0 in the section properties)`, sym: 'w_{h}', eq: '\\frac{h}{12}\\frac{b_{f}}{12}w_{c}', sub: `\\frac{${n2(a.hh || 0)}}{12}\\frac{${n2(R.bf * 12)}}{12}(${n3(a.uwc)})`, value: R.haunch[i], unit: 'klf', d: 4, ref: ref3 });
      w.add({ id: `${g}.sip`, label: `${g}: stay-in-place forms on the clear bays (DC1)`, sym: 'w_{SIP}', eq: '\\frac{q_{SIP}}{1000}\\sum\\frac{S - b_{f}}{2}', sub: `\\frac{${n2(a.sip || 0)}}{1000}(${[i > 0 ? `\\frac{${n3(R.bays[i - 1])}}{2}` : '', i < N - 1 ? `\\frac{${n3(R.bays[i])}}{2}` : ''].filter(Boolean).join(' + ')})`, value: R.sip[i], unit: 'klf', d: 4, ref: ref3 });
      R.per.forEach(L => {
        const r = L.r[i], P = n4(L.plf), base = { id: `${g}.${L.id}`, label: `${g}: share of the ${L.desc.toLowerCase()} (${L.cat}, ${DIST[L.dist] || L.dist})`, value: r, unit: 'klf', d: 4 };
        if (L.dist === 'equal') w.add({ ...base, sym: 'w', eq: '\\frac{P}{N_{b}}', sub: `\\frac{${P}}{${N}}`, ref: `${ED} Art. 4.6.2.2.1` });
        else if (L.dist === 'pilecap') w.add({ ...base, sym: 'w', eq: '\\frac{P}{N_{b}} + \\max(0, \\frac{Pec_{i}}{\\sum c^{2}})', sub: `\\frac{${P}}{${N}} + \\max(0, \\frac{${P}(${n3(L.e)})(${n3(R.c[i])})}{${n2(R.S2)}})`, ref: 'MassDOT Bridge Manual Part I 3.5.3' });
        else if (L.dist === 'md353') { const k = R.cls[i], ped = L.cat === 'PL', eqS = k === 'interior' || (ped && k === 'ext-curb'), sec = ped ? '3.5.3.5' : '3.5.3.4', kn = CLS[k] || k;   // SBMD (2026-12-05): by beam class, worked
          w.add({ ...base, sym: 'w', eq: eqS ? '\\frac{P}{N_{b}}' : '\\frac{P}{N_{b}} + \\max(0, \\frac{Pec_{i}}{\\sum c^{2}})', sub: eqS ? `\\frac{${P}}{${N}}` : `\\frac{${P}}{${N}} + \\max(0, \\frac{${P}(${n3(L.e)})(${n3(R.c[i])})}{${n2(R.S2)}})`, ref: `MassDOT Bridge Manual Part I ${sec}`,
            note: `${g} is the ${kn.charAt(0).toLowerCase() + kn.slice(1)} (Fig. 3.5.3-1): ${eqS ? (k === 'interior' ? 'an interior beam beyond the 1st interior roadway beam takes an equal share P/N_b' : 'under the pedestrian load the exterior safety-curb beam takes an equal share P/N_b') : 'it takes the pile-cap share'} (MassDOT ${sec}, by beam class).` }); }
        else if (L.dist === 'r64') { const inC = (L.car || []).includes(i), inRest = (L.rest || []).includes(i), nc = (L.car || []).length, nr = (L.rest || []).length;
          w.add({ ...base, sym: 'w', eq: !nr ? (inC ? '\\frac{P}{n_{carry}}' : '0') : inC ? '\\frac{0.6P}{n_{carry}}' : inRest ? '\\frac{0.4P}{n_{rest}}' : '0', sub: !nr ? (inC ? `\\frac{${P}}{${nc}}` : '') : inC ? `\\frac{0.6(${P})}{${nc}}` : inRest ? `\\frac{0.4(${P})}{${nr}}` : '', ref: 'RIDOT BDM 3.3.1',
            ...(L.carSw ? { note: `The ${L.carSw} sidewalk is over ${L.car.map(k => `G${k + 1}`).join(', ')}: they share 60% of this load evenly${nr ? ' and the remaining interior girders share 40%' : ''}.` } : {}) }); }
        else { const lo = L.x <= R.ub[0], ie = lo ? 0 : N - 1, inn = lo ? 1 : N - 2, S1 = N > 1 ? Math.abs(R.ub[inn] - R.ub[ie]) : 0, ao = lo ? R.ub[0] - L.x : L.x - R.ub[N - 1];   // GD14 (2026-12-03): outside the exterior girder, worked
          if ((lo || L.x >= R.ub[N - 1]) && S1 > 0 && ao > 0 && (i === ie || i === inn)) w.add({ ...base, sym: 'w', eq: i === ie ? 'P\\left(1 + \\frac{a}{S}\\right)' : '\\max\\left(0,\\ -\\frac{Pa}{S}\\right)',
            sub: i === ie ? `${P}\\left(1 + \\frac{${n3(ao)}}{${n3(S1)}}\\right)` : `\\max\\left(0,\\ -\\frac{${P}(${n3(ao)})}{${n3(S1)}}\\right)`, ref: `${ED} Art. 4.6.2.2.1`,
            note: i === inn ? `The load is a = ${n3(ao)} ft outside the exterior girder G${ie + 1}: the lever rule about G${ie + 1} gives this girder a negative share (relief) −Pa/S = ${n4(-L.plf * ao / S1)} klf, which is ignored (taken as 0; engineer's decision 2026-12-03, conservative). G${ie + 1} keeps P(1 + a/S).` : `Lever rule about the first interior girder; the relief on G${inn + 1} is ignored (engineer's decision 2026-12-03).` });
          else w.add({ ...base, sym: 'w', eq: '\\text{lever rule between the two adjacent girders}', sub: `x = ${n2(L.x)}\\ \\text{ft}`, ref: `${ED} Art. 4.6.2.2.1` }); }
      });
      const sumOf = (cat, arr, extra) => { const parts = R.per.filter(L => (cat === 'DC2' ? !['DC1', 'DW', 'PL', 'UT', 'UF'].includes(L.cat) : L.cat === cat)).map(L => n4(L.r[i]));
        return (extra || []).concat(parts).join(' + ') || '0'; };
      w.add({ id: `${g}.DC1`, label: `${g}: DC1 on the steel section (deck, haunch, SIP forms, DC1 rows; girder self-weight separate)`, sym: 'w_{DC1}', eq: '\\sum w', sub: sumOf('DC1', null, [n4(R.deck[i]), n4(R.haunch[i]), n4(R.sip[i])]), value: R.dc1[i], unit: 'klf', d: 4, ref: ref3 });
      w.add({ id: `${g}.DC2`, label: `${g}: DC2 on the long-term composite section`, sym: 'w_{DC2}', eq: '\\sum w', sub: sumOf('DC2'), value: R.dc2[i], unit: 'klf', d: 4, ref: ref3 });
      w.add({ id: `${g}.DW`, label: `${g}: DW on the long-term composite section`, sym: 'w_{DW}', eq: '\\sum w', sub: sumOf('DW'), value: R.dw[i], unit: 'klf', d: 4, ref: ref3 });
      if (R.pl.some(v => v)) w.add({ id: `${g}.PL`, label: `${g}: pedestrian live load`, sym: 'w_{PL}', eq: '\\sum w', sub: sumOf('PL'), value: R.pl[i], unit: 'klf', d: 4, ref: `${ED} Art. 3.6.1.6` });
      if (R.ut) { w.add({ id: `${g}.UT`, label: `${g}: utilities on the noncomposite section (DW factors)`, sym: 'w_{UT}', eq: '\\sum w', sub: sumOf('UT'), value: R.ut[i], unit: 'klf', d: 4, ref: 'MassDOT Bridge Manual Part I 3.5.5.4' });
        w.add({ id: `${g}.UF`, label: `${g}: future utility allowance on the noncomposite section`, sym: 'w_{UF}', eq: '\\sum w', sub: sumOf('UF'), value: R.uf[i], unit: 'klf', d: 4, ref: 'MassDOT Bridge Manual Part I 3.5.5.2' }); }
    }
    return w.steps;
  }

  /* steelWeight(segments, allow): girder self-weight per plate segment, w = (b_t t_t + b_b t_b + D t_w) × (490/144) lb/ft/in² / 1000 × (1 + allow/100)
     (GirderDetail GM.sa.compute wSt, there with 3.4; SB2-A2), and the length-weighted average. GirderDetail's hand-off average weights its analysis nodes by their
     tributary lengths (the same integral on the analysis mesh). segments: [{ x0, x1, D, tw, topB, topT, botB, botT }]. */
  function steelWeight(segments, allow, label) {
    const w = St().work('dl.steel' + (label ? '.' + label : '')), out = segments.map((s, k) => {
      const Wr = window.SBDRolled ? window.SBDRolled.plf(s) : null;   // ROLL (2026-11-23): a rolled segment weighs its tabulated W (lb/ft)
      if (Wr != null) { const v = Wr / 1000 * (1 + allow / 100);
        w.add({ id: 'w' + (k + 1), label: `Girder steel, segment ${k + 1} (x = ${n2(s.x0)} to ${n2(s.x1)} ft), rolled shape ${window.SBDRolled.label(s)} at its tabulated weight with the ${n2(allow)}% detail allowance`, sym: 'w_{st}', eq: '\\frac{W}{1000}(1 + \\frac{a}{100})',
          sub: `\\frac{${n2(Wr)}}{1000}(1 + \\frac{${n2(allow)}}{100})`, value: v, unit: 'klf', d: 4, ref: `${window.SharedAiscW.VERSION}, ${window.SBDRolled.label(s)}`, note: 'W: the nominal weight of the rolled shape, lb/ft (fillets included), in place of the three plates at 490 pcf.' });
        return { x0: s.x0, x1: s.x1, A: Wr / STEEL_PLF, w: v }; }
      const A = s.topB * s.topT + s.botB * s.botT + s.D * s.tw, v = A * STEEL_PLF / 1000 * (1 + allow / 100);
      w.add({ id: 'w' + (k + 1), label: `Girder steel, segment ${k + 1} (x = ${n2(s.x0)} to ${n2(s.x1)} ft), flanges and web at 490 pcf with the ${n2(allow)}% detail allowance`, sym: 'w_{st}', eq: '(b_{t}t_{t} + b_{b}t_{b} + Dt_{w})\\frac{490/144}{1000}(1 + \\frac{a}{100})',
        sub: `(${n3(s.topB)}(${n4(s.topT)}) + ${n3(s.botB)}(${n4(s.botT)}) + ${n3(s.D)}(${n4(s.tw)}))\\frac{${n4(STEEL_PLF)}}{1000}(1 + \\frac{${n2(allow)}}{100})`, value: v, unit: 'klf', d: 4, ref: `${ED} Table 3.5.1-1`, note: 'Steel 490 pcf: 490/144 = 3.4028 lb/ft per in² of plate.' });
      return { x0: s.x0, x1: s.x1, A, w: v }; });
    const Lt = out.reduce((a, q) => a + (q.x1 - q.x0), 0), avg = Lt > 0 ? out.reduce((a, q) => a + q.w * (q.x1 - q.x0), 0) / Lt : 0;
    w.add({ id: 'avg', label: 'Girder steel, length-weighted average', sym: 'w_{st,avg}', eq: '\\frac{\\sum w_{st}L}{\\sum L}', sub: `\\frac{${out.map(q => `${n4(q.w)}(${n2(q.x1 - q.x0)})`).join(' + ')}}{${n2(Lt)}}`, value: avg, unit: 'klf', d: 4 });
    return { segs: out, avg, min: Math.min(...out.map(q => q.w)), max: Math.max(...out.map(q => q.w)), steps: w.steps };
  }

  /* compute(b, p): GirderDetail GM.df.compute. Returns { errors } or { errors: [], b (with the module's edges), MR, regions, dead, base, p, ll,
     lldf (SBDLldf.compute result: regions with the factors), lf, steps (owner rules, geometry, faces) }. */
  function compute(b0, p) {
    let b = b0;
    if (!b || !b.ok) return { errors: [b && b.why ? `The bridge is not complete: ${b.why.join(' ')}` : 'The bridge is not defined.'], locked: true };
    const bad = []; if (!(b.nb >= 2)) bad.push('at least two girders'); if (!(b.S > 0)) bad.push('a positive girder spacing'); if (!(b.tsDeck > 0)) bad.push('a positive deck thickness');
    if (!(b.spans.length && b.spans.every(s => s > 0))) bad.push('positive span lengths'); if (!(b.ohL >= 0 && b.ohR >= 0 && b.barrier >= 0)) bad.push('non-negative overhangs and barrier width'); if (!(b.fc > 0 && b.wc > 0)) bad.push('positive concrete strength and unit weight');
    if (!b.regions.length) bad.push('at least one span');
    if (bad.length) return { errors: [`The bridge is incomplete: it needs ${bad.join(', ')}.`], locked: true };
    const errors = []; if (!(nm(p.gap) >= 4)) errors.push('Gap between adjacent trucks must be at least 4 ft.');
    const extra = numRows(p.extra, ROW_EXTRA, 'Added load', errors);
    ['swL', 'swThkL', 'swR', 'swThkR', 'medW', 'medThk', 'ped'].forEach(k => { if (!(nm(p.dl[k]) >= 0)) errors.push(`Dead load "${k}" must be zero or positive.`); });
    if (p.dl.mountH != null && p.dl.mountH !== '' && !(nm(p.dl.mountH) > 0)) errors.push('Mountable sidewalk curb height must be positive (blank = 8 in).');   // Q1 (2026-11-26)
    const xs = xsIn(p, errors);
    const Ed = edgeIn(p.edges, errors, { hma: hmaOf(p.dl.wsMode, p.dl.wsThk) });
    if (Ed) ['L', 'R'].forEach(sd => { const C = Ed[sd].pre; if (C && C.P.seat === 'sidewalk' && !(nm(p.dl['sw' + sd]) > 0)) errors.push(`${sd === 'L' ? 'Left' : 'Right'} deck edge: the standard railing ${C.P.name} stands on a sidewalk: enter the ${sd === 'L' ? 'left' : 'right'} sidewalk (Sidewalks card) or choose a railing on the deck (safety curb).`); });   // SBRAIL
    if (errors.length) return { errors };
    b = bridgeEff(b, Ed);
    const lf = b.lf && +b.lf.m > 0 && +b.lf.eta > 0 && +b.lf.etaN > 0 ? b.lf : window.SBDOwners.LF_ONE, hP = lf.h0 ? 0 : b.haunch;   // GirderDetail gdLF, gdHP (OWN8)
    const MR = window.SBDSections.modularRatio(b.fc, b.wcE > 0 ? b.wcE : b.wc, 1.0, 'exact'), Nb = b.nb, spacings = b.bays && b.bays.length === Nb - 1 ? b.bays.slice() : new Array(Nb - 1).fill(b.S);   // OWN17: w_c for E_c
    const fL = b.faceL != null ? b.faceL : b.barrier, fR = b.faceR != null ? b.faceR : b.barrier;
    // Q1 (engineer's answer 2026-11-26, #1730): an owner of CURB2 (RIDOT) judges Automatic by the mountable curb height (default MOUNT_H); others: the 12 in rule
    const mH = MOUNTH_OWN[lf.o || b.owner] ? (nm(p.dl.mountH) > 0 ? nm(p.dl.mountH) : MOUNT_H) : null;   // MCURB (2026-12-03): RIDOT only (MassDOT: the 12 in rule)
    const ll = llFaces(b, mH ? { ...p.dl, mountH: mH } : { ...p.dl, mountH: null }, xs, fL, fR);
    const base = { Nb, spacings, OL: b.ohL, OR: b.ohR, rL: ll.L.r, rR: ll.R.r, fL, fR, ts: b.tsDeck, gap: nm(p.gap), simple: p.kg === 'simple' };
    const DF = window.SBDLldf.compute({ ...base, haunchP: hP, n: MR.n, kg: p.kg, skewV: p.skewV, skewVx: p.skewVx, extMin: p.extMin, regions: b.regions, skews: b.skews, ...(p.pedJ ? { pedJ: p.pedJ } : {}),   // PEDM: set by cases() only
      haunchNote: lf.h0 ? `Haunch taken as 0 in the composite properties (${lf.cite && lf.cite.h ? lf.cite.h : lf.o}; owner rule OWN8); its weight stays in DC1.` : '' });
    const regions = DF.regions, g0 = regions[0].geo, lo = p.loadOverrides && typeof p.loadOverrides === 'object' ? p.loadOverrides : null;
    if (lo) Object.entries(lo).forEach(([id, o]) => { if (!o || typeof o !== 'object') return; if (o.x != null && !(isFinite(o.x) && o.x >= 0 && o.x <= g0.Wdeck + 1e-9)) errors.push(`Override of "${id}": x must be from 0 to the deck width ${f2(g0.Wdeck)} ft.`); if (o.plf != null && !(isFinite(o.plf) && o.plf >= 0)) errors.push(`Override of "${id}": the line load must be zero or positive.`); });
    if (errors.length) return { errors };
    const tsac = b.tsac > 0 ? b.tsac : 0;
    const D = dead({ ...base, ts: base.ts + tsac }, g0, { ...p.dl, swL: nm(p.dl.swL), swThkL: nm(p.dl.swThkL), swR: nm(p.dl.swR), swThkR: nm(p.dl.swThkR), medW: nm(p.dl.medW), medThk: nm(p.dl.medThk), ped: nm(p.dl.ped), fws: xs.fws !== null ? xs.fws : b.fws, uwc: b.wc, hh: b.haunch, sip: b.sip, bf: regions[0].sec.topB, edges: edgeLoads(b, xs.wcA), extra: extra.map(e => ({ desc: e.name, cat: e.cat, x: e.x, plf: e.plf, dist: e.dist })),
      uwcA: xs.wcA, fenceL: xs.fenceL, fenceXL: xs.fenceXL, fenceR: xs.fenceR, fenceXR: xs.fenceXR, wsThk: xs.wsThk, wsGam: xs.wsGam, ovl: xs.ovl, ovr: lo, bcls: p.beamClass && typeof p.beamClass === 'object' ? p.beamClass : null, tsac, ...(b.tOH > 0 ? { tOH: b.tOH } : {}) });   // DKOH: tOH
    /* MDSW (engineer's decision 2026-12-15; CLAUDE.md §4): MassDOT 3.5.3.11 Case I, the exterior sidewalk beams (D.cls 'ext-sw', with the Class
       overrides) take the lever rule / pile cap factors (engine/lldf.js applyCaseI); a pedestrian load on that sidewalk (its PL row) counts as a lane
       for m, unless the sidewalk is mountable (vehicles may be on it: no pedestrian load with them, AASHTO 3.6.1.6; the two cases of cases()). Each live-load case of cases() is a compute() of its own, so each gets its own Case I. Any other owner: nothing changed. */
    /* MDSW2 (2026-12-15): Case II, the sidewalk beams' Strength II factor g_II (engine/lldf.js caseII; the barrier faces fL, fR as if no sidewalk) */
    if (((lf && lf.o) || b.owner) === 'MassDOT') DF.caseII = window.SBDLldf.caseII(regions[0].geo, D.cls, base.OL, fL, fR);
    if (((lf && lf.o) || b.owner) === 'MassDOT') DF.caseI = window.SBDLldf.applyCaseI(DF, D.cls, { L: !ll.L.mount && D.per.some(L => L.id === 'pedL' && L.plf > 0), R: !ll.R.mount && D.per.some(L => L.id === 'pedR' && L.plf > 0) }, p.extMin);
    const fw = St().work('xs');
    ['L', 'R'].forEach(sd => { const q = ll[sd], f = sd === 'L' ? fL : fR;
      fw.add({ id: 'f' + sd, label: `${sd === 'L' ? 'Left' : 'Right'} deck edge to its traffic face (${b.edge && b.edge[sd] && b.edge[sd].fby ? b.edge[sd].fby : 'barrier face'})`, sym: `f_{${sd}}`, eq: '', sub: '', value: f, unit: 'ft', d: 3 });
      fw.add({ id: 'r' + sd, label: `${sd === 'L' ? 'Left' : 'Right'} live-load traffic face from the deck edge: ${q.by}${q.mount ? `; the ${n2(q.t)} in sidewalk is mountable (${q.how ? q.how : '< 12 in'}) and ignored` : ''}${q.fenceIgn ? `; the railing or fence on the sidewalk (${n2(q.fenceIgn)} ft) is not a traffic face in case 1 of ${typeof p.dl['nofence' + sd] === 'string' ? p.dl['nofence' + sd] : 'RIDOT BDM 3.4.1.1.1'} (the whole roadway width; engineer's decision 2026-11-26)` : ''}`, sym: `r_{${sd}}`, eq: q.sw > 0 ? '\\max(f, \\text{sidewalk curb}, \\text{fence})' : 'f', sub: '', value: q.r, unit: 'ft', d: 3, ref: `${ED} Art. 3.6.1.1.1` }); });
    fw.add({ id: 'n', label: 'Modular ratio for K_g (E_c from w_c' + (b.wcE > 0 ? ' for E_c, owner rule' : '') + ')', sym: 'n', eq: '\\frac{E_{s}}{E_{c}}', sub: `\\frac{29{,}000}{${St().g(MR.Ec, 0)}}`, value: MR.n, unit: '', d: 3, ref: `${ED} Eq. 5.4.2.4-1, Art. 6.10.1.1.1b` });
    const R0 = { errors: [], b, MR, regions, dead: D, base, p, ll, lf, hP, lldf: DF, steps: fw.steps.concat(DF.steps) };
    return p.noCases ? R0 : cases(b0, p, R0) || R0;
  }

  /* cases(b0, p, R0) (RCURB, sb-ridot-curb PR, 2026-11-25; CLAUDE.md §4): RIDOT BDM 3.4.1.1.1 (Number of Design Lanes): with a sidewalk the
     more severe of two cases governs: (1) the lanes from the whole roadway width, sidewalk included, no pedestrian load; (2) the lanes from
     the curb-to-curb width, the pedestrian load on the sidewalks. AASHTO LRFD 10th Ed. Art. 3.6.1.6: where vehicles can mount the sidewalk,
     the pedestrian load does not act with the vehicle load. Applied here to owner RIDOT and a sidewalk that is mountable (the 12 in rule or
     as entered, xs.sidewalks.<side>.mount) and wider than its barrier (a walkable width): before, such a project took the lanes of case 1
     and the pedestrian load of case 2 together. Returns null (not applicable) or R0 itself, unchanged (the deck, drawings, .lga export and
     the Loads & LLDF tables read it as before: case 1's lanes and factors, the pedestrian load as entered), with .cases = { cite, sides,
     c1 (case 1's result: the same, without the pedestrian load), c2 (case 2's: those sidewalks not mountable, their curb faces bound the
     roadway, the pedestrian load as entered), NL, w, steps }. The analysis (engine/analysis.js) works the live load with each case and takes
     the more severe at every station and effect. A non-mountable sidewalk, any other owner: null (R0 without .cases, as before). */
  /* Engineer's answers 2026-11-26 (#1730; CLAUDE.md §4, decided by the engineer):
     Q1: mountable sidewalks only; Automatic judges mountable by the project's mountable curb height xs.sidewalks.mountH (default MOUNT_H = 8 in;
         llFaces dl.mountH), in place of the 12 in rule, for the owners of CURB2.
     Q2: case 1 ignores a railing or fence on a mountable sidewalk (dl.nofence<side>): the whole roadway width. c1 is then not the base
         result R0 (whose faces keep the fence: deck, drawings, .lga, the Loads tables, as before); the analysis takes case 1 from c1
         (.c1fence true when a face differs).
     Q3: case 2 counts the pedestrian load as a loaded lane for the multiple presence factor (AASHTO LRFD 10th Ed. Art. 3.6.1.1.2, C3.6.1.1.2;
         RIDOT BDM 3.4.1.1.2): on every girder that takes w_PL > 0 in case 2, the lever rule and the rigid cross-section use m for N + 1
         lanes (shared/lldf.js p.pedLane, engine/lldf.js pedJ); the approximate equations (m built in), fatigue and g_Δ (no pedestrian load) are
         unchanged. Decision (engineer, 2026-12-03, fixlog SBAPPR5): m is applied to LL+IM only, not to the pedestrian load (as before: γ_LL on PL); case 2
         with the vehicles alone (m for N lanes, no PL) is not worked separately: case 1 carries the same trucks on a wider roadway, with
         d_e no smaller, so it is not less than it. */
  /* MCURB (engineer's decision 2026-12-03; CLAUDE.md §4): MassDOT, a mountable sidewalk (a curb lower than 12 in: the 12 in rule, or as
     entered): the same two cases (case 1, lanes on the whole roadway, no pedestrian load; case 2, lanes curb to curb with the pedestrian load;
     the more severe at every station), on the basis of AASHTO LRFD 10th Ed. Art. 3.6.1.6 (where vehicles can mount the sidewalk, the
     pedestrian load is not considered concurrently). Before: MassDOT took the lanes over the mountable sidewalk and the pedestrian load
     together (GD16). Q2 (a railing or fence on the sidewalk ignored in case 1), Q3 (the pedestrian load as a loaded lane for m, AASHTO
     3.6.1.1.2) and Q6 (the rating takes case 1) apply as built; Q1 (the mountable curb height setting) stays RIDOT's (MOUNTH_OWN).
     CURB2: owner -> the basis cited; CURB2_M: owner -> the basis of the pedestrian lane for m. */
  const CURB2 = { RIDOT: 'RIDOT BDM 3.4.1.1.1', MassDOT: 'AASHTO LRFD 10th Ed. Art. 3.6.1.6 (MassDOT, engineer 2026-12-03)' }, MOUNT_H = 8;
  const CURB2_M = { RIDOT: `RIDOT BDM 3.4.1.1.2; ${ED} Art. 3.6.1.1.2, C3.6.1.1.2`, MassDOT: `${ED} Art. 3.6.1.1.2, C3.6.1.1.2` }, MOUNTH_OWN = { RIDOT: true };
  function cases(b0, p, R0) {
    const own = (R0.lf && R0.lf.o) || b0.owner, cite = CURB2[own]; if (!cite) return null;
    const sides = ['L', 'R'].filter(sd => { const q = R0.ll[sd], f = sd === 'L' ? R0.base.fL : R0.base.fR; return q.mount && q.sw > f + 1e-9; });
    if (!sides.length) return null;
    const dl1 = { ...p.dl, ped: 0 }, dl2 = { ...p.dl };
    sides.forEach(sd => { dl1['nofence' + sd] = cite; dl2['mount' + sd] = 'no'; dl2['mcase' + sd] = cite; });   // Q2: case 1 without the fence face (MCURB: the owner's basis in the face texts)
    const c1 = compute(b0, { ...p, noCases: true, dl: dl1 });
    let c2 = compute(b0, { ...p, noCases: true, dl: dl2 });
    if (!c1 || (c1.errors && c1.errors.length) || !c2 || (c2.errors && c2.errors.length)) return null;
    const pedJ = c2.dead.pl.map(v => v > 1e-12);   // Q3: the girders that take the pedestrian load in case 2
    if (pedJ.some(v => v)) { c2 = compute(b0, { ...p, noCases: true, dl: dl2, pedJ }); if (!c2 || (c2.errors && c2.errors.length)) return null; c2.pedJ = pedJ; }
    const c1fence = ['L', 'R'].some(sd => Math.abs(c1.ll[sd].r - R0.ll[sd].r) > 1e-9);
    const w = St().work('xs.case'), sdN = sd => (sd === 'L' ? 'left' : 'right'), g1 = c1.regions[0].geo, g2 = c2.regions[0].geo;
    [[1, c1, g1], [2, c2, g2]].forEach(([k, C, G]) => {
      w.add({ id: `w${k}`, label: `Case ${k}: roadway width for the design lanes (${k === 1 ? `between the barriers: the mountable ${sides.map(sdN).join(' and ')} sidewalk${sides.length > 1 ? 's' : ''} part of the roadway` : `curb to curb: the ${sides.map(sdN).join(' and ')} sidewalk curb${sides.length > 1 ? 's' : ''} bound the roadway`})`,
        sym: `w_{${k}}`, eq: 'W_{deck} - r_{L} - r_{R}', sub: `${n2(G.Wdeck)} - ${n2(C.ll.L.r)} - ${n2(C.ll.R.r)}`, value: G.roadway, unit: 'ft', d: 2, ref: `${cite}; ${ED} Art. 3.6.1.1.1` });
      w.add({ id: `NL${k}`, label: `Case ${k}: number of design lanes`, sym: `N_{L,${k}}`, eq: G.twoHalf ? '2' : `\\lfloor w_{${k}}/12 \\rfloor`, sub: G.twoHalf ? '' : `\\lfloor ${n2(G.roadway)}/12 \\rfloor`, value: G.NL, unit: '', d: 0, ref: `${ED} Art. 3.6.1.1.1`,
        note: G.twoHalf ? 'A roadway 20 to 24 ft wide: two design lanes, each half the roadway width (3.6.1.1.1).' : '' });
      w.add({ id: `PL${k}`, label: `Case ${k}: pedestrian load`, sym: `q_{PL,${k}}`, eq: '', sub: '', value: k === 1 ? 0 : nm(p.dl.ped) || 0, unit: 'psf', d: 0, ref: `${cite}; ${ED} Art. 3.6.1.6`,
        note: k === 1 ? `Ignored in case 1 (${cite}); vehicles can mount the sidewalk, so the pedestrian load does not act with them (AASHTO 3.6.1.6).` : own === 'RIDOT' ? 'As entered, on the sidewalks (RIDOT BDM 3.4.1.1.1, 3.4.1.6; AASHTO 3.6.1.6).' : `As entered, on the sidewalks (${cite}).` }); });
    if (c1fence) w.add({ id: 'fence1', label: `Case 1: a railing or fence on the mountable sidewalk is not a traffic face (the whole roadway width, ${cite}; engineer's decision 2026-11-26)`, sym: 'r_{L},\ r_{R}', eq: '',
      sub: `\text{base (fence): } ${n2(R0.ll.L.r)},\ ${n2(R0.ll.R.r)};\ \text{case 1: } ${n2(c1.ll.L.r)},\ ${n2(c1.ll.R.r)}`, value: g1.roadway, unit: 'ft', d: 2, ref: `${cite}`,
      note: 'Case 1 has its own faces, geometry and distribution factors (steps c1.*). The fence weight stays in the dead loads. The Loads tables, the deck, the drawings and the .lga export keep the faces with the fence.' });
    if (c2.pedJ) w.add({ id: 'pedm', label: `Case 2: the pedestrian load counts as one loaded lane for the multiple presence factor on ${c2.pedJ.map((v, j) => (v ? `G${j + 1}` : null)).filter(Boolean).join(', ')} (the girders that take w_PL)`, sym: 'm', eq: 'm(N + 1)', sub: '', value: c2.pedJ.filter(v => v).length, unit: 'girders', d: 0,
      ref: CURB2_M[own], note: 'In the lever rule and the rigid cross-section, where m is applied explicitly (steps c2.df.*: "and the pedestrian load as one more loaded lane"). The approximate equations already contain m and are not changed; fatigue (one truck) and the deflection factor (no pedestrian load) are not changed. m is applied to LL+IM; the pedestrian load keeps γ_LL without m (engineer decision 2026-12-03).' });
    c1.case = 1; c2.case = 2;
    R0.cases = { cite, mCite: CURB2_M[own], own, sides, c1, c2, c1fence, NL: [g1.NL, g2.NL], w: [g1.roadway, g2.roadway], steps: w.steps };
    return R0;
  }

  /* deflCase(b0, p, R0) (DPAIR, engineer's decision 2026-12-07; CLAUDE.md §4): the live load DEFLECTION only, an owner without the two
     live-load cases of cases() (not in CURB2: AASHTO, CTDOT) and a mountable sidewalk (the same test as cases(): llFaces' mountable rule,
     a sidewalk wider than its barrier face). Its one live-load case (R0: the lanes between the barriers, trucks may be on the mountable
     sidewalk) stays case 1 for every check; for the deflection pairing (engine/analysis.js, anchor "DPAIR") this adds case 2, the lanes
     curb to curb (those sidewalks not mountable: their curb faces bound the roadway), the pedestrian load on the sidewalks, from which
     only N_L, m and g_Δ are used. R0 is not changed (strength, service, fatigue, rating: as before). Returns null (none) or
     { cite, own, sides, c2 (the loads module's result of case 2), NL: [N_L,1, N_L,2], w: [roadway 1, roadway 2], steps (ids xs.dcase.*) }. */
  const DCASE = 'AASHTO LRFD 10th Ed. Art. 2.5.2.6.2, 3.6.1.6 (deflection only, engineer 2026-12-07)';
  function deflCase(b0, p, R0) {
    if (!R0 || (R0.errors && R0.errors.length) || R0.cases) return null;
    const own = (R0.lf && R0.lf.o) || b0.owner; if (CURB2[own]) return null;
    const sides = ['L', 'R'].filter(sd => { const q = R0.ll[sd], f = sd === 'L' ? R0.base.fL : R0.base.fR; return q.mount && q.sw > f + 1e-9; });
    if (!sides.length) return null;
    const dl2 = { ...p.dl }; sides.forEach(sd => { dl2['mount' + sd] = 'no'; dl2['mcase' + sd] = DCASE; });
    const c2 = compute(b0, { ...p, noCases: true, dl: dl2 });
    if (!c2 || (c2.errors && c2.errors.length)) return null;
    const w = St().work('xs.dcase'), sdN = sd => (sd === 'L' ? 'left' : 'right'), g1 = R0.regions[0].geo, g2 = c2.regions[0].geo;
    [[1, R0, g1], [2, c2, g2]].forEach(([k, C, G]) => {
      w.add({ id: `w${k}`, label: `Deflection case ${k}: roadway width for the design lanes (${k === 1 ? `between the traffic faces as for every other check: the mountable ${sides.map(sdN).join(' and ')} sidewalk${sides.length > 1 ? 's' : ''} part of the roadway, trucks may be on ${sides.length > 1 ? 'them' : 'it'}` : `curb to curb: the ${sides.map(sdN).join(' and ')} sidewalk curb${sides.length > 1 ? 's' : ''} bound the roadway, pedestrians on the sidewalk${sides.length > 1 ? 's' : ''}`})`,
        sym: `w_{${k}}`, eq: 'W_{deck} - r_{L} - r_{R}', sub: `${n2(G.Wdeck)} - ${n2(C.ll.L.r)} - ${n2(C.ll.R.r)}`, value: G.roadway, unit: 'ft', d: 2, ref: `${DCASE}; ${ED} Art. 3.6.1.1.1` });
      w.add({ id: `NL${k}`, label: `Deflection case ${k}: number of design lanes`, sym: `N_{L,${k}}`, eq: G.twoHalf ? '2' : `\\lfloor w_{${k}}/12 \\rfloor`, sub: G.twoHalf ? '' : `\\lfloor ${n2(G.roadway)}/12 \\rfloor`, value: G.NL, unit: '', d: 0, ref: `${ED} Art. 3.6.1.1.1`,
        note: G.twoHalf ? 'A roadway 20 to 24 ft wide: two design lanes, each half the roadway width (3.6.1.1.1).' : '' }); });
    return { cite: DCASE, own, sides, c2, NL: [g1.NL, g2.NL], w: [g1.roadway, g2.roadway], steps: w.steps };
  }

  /* girder(R, j): the loads of girder j (0-based) for the analysis and the cards: { label, type, cls, DC1, DC2, DW, PL, UT, UF, deck, haunch, sip,
     rows: [{ id, desc, cat, dist, w, wTotal, x }], df: per region { gM, gV, fatM, fatV } } */
  function girder(R, j) {
    const D = R.dead, rg = R.regions;
    return { j, label: `G${j + 1}`, type: j === 0 || j === D.N - 1 ? 'exterior' : 'interior', cls: D.cls[j], clsLabel: CLS[D.cls[j]] || D.cls[j],
      deck: D.deck[j], haunch: D.haunch[j], sip: D.sip[j], trib: D.trib[j],
      adj: { bf0: D.bf * 12, hh: D.hhIn, uc: D.uc, sipq: D.sipq, nAdj: (j > 0 ? 1 : 0) + (j < D.N - 1 ? 1 : 0) }, DC1: D.dc1[j], DC2: D.dc2[j], DW: D.dw[j], PL: D.pl[j], UT: D.ut ? D.ut[j] : 0, UF: D.uf ? D.uf[j] : 0,   // adj: A2 (2026-11-19), engine/analysis.js wetCorr
      rows: D.per.map(L => ({ id: L.id, desc: L.desc, cat: L.cat, dist: L.dist, distLabel: DIST[L.dist] || L.dist, w: L.r[j], wTotal: L.plf, x: L.x })),
      df: rg.map(r => ({ id: r.id, kind: r.kind, label: r.label, gM: r.members[j].gM, gV: r.members[j].gV, fatM: r.members[j].fatM, fatV: r.members[j].fatV, method: r.members[j].method })) };
  }

  /* segDC1(D, segs): show the work of A2 (SBSW, 2026-11-19; CLAUDE.md §6; display only, no value used by a calculation). The analysis
     (engine/analysis.js analyzeGirder, anchor "// A2 (2026-11-19)") adds to w_DC1 over each plate segment Δw = (h/12)(Δb_f/12)w_c −
     (q_SIP/1000)n_bays(Δb_f/12)/2, Δb_f = b_f,seg − b_f,0, with girder(R, j).adj; here the same expressions, operation for operation, per
     cross-section line j and per distinct top flange width of the plates segs (the girder type the tab is computed for), so that the Loads
     tab and the Report work the haunch, the SIP forms and DC1 with the width the analysis uses. Returns, per line j, [{ topB, base (b_f = b_f,0),
     xr: [[x0, x1]], db, dh, ds, w, haunch, sip, dc1 }] in the order of the first segment of each width. */
  function segDC1(D, segs) {
    const out = [];
    for (let j = 0; j < D.N; j++) {
      const A = { bf0: D.bf * 12, hh: D.hhIn, uc: D.uc, sipq: D.sipq, nAdj: (j > 0 ? 1 : 0) + (j < D.N - 1 ? 1 : 0) }, rows = [];   // = girder(R, j).adj
      (segs || []).forEach(sg => { const topB = +sg.topB; let r = rows.find(q => q.topB === topB);
        if (!r) { const db = (topB - A.bf0) / 12, base = Math.abs(db) < 1e-9, dh = base ? 0 : A.hh / 12 * db * A.uc, ds = base ? 0 : -A.sipq / 1000 * A.nAdj * db / 2;   // engine/analysis.js wetCorr
          r = { topB, base, xr: [], db, dh, ds, w: dh + ds, haunch: D.haunch[j] + dh, sip: D.sip[j] + ds, dc1: D.dc1[j] + (dh + ds) }; rows.push(r); }
        r.xr.push([+sg.x0, +sg.x1]); });
      out.push(rows);
    }
    return out;
  }
  /* segSteps(D, segs, a): the worked steps of segDC1 (ids dl.G<j+1>.haunch.b<k>, .sip.b<k>, .DC1.b<k>, k the width's index in segDC1, for
     each width other than b_f,0), inserted after each line's DC1 step; returns the new step list (D.steps is not changed). */
  function segSteps(D, segs) {
    const S = segDC1(D, segs), ref3 = `${ED} Art. 3.5.1`, xr = r => r.xr.map(([a, b]) => `${n2(a)} to ${n2(b)}`).join(', '), out = [];
    D.steps.forEach(st => { out.push(st); const m = /^dl\.G(\d+)\.DC1$/.exec(st.id); if (!m) return; const j = +m[1] - 1, g = `G${j + 1}`, rows = S[j] || [];
      if (!rows.some(r => !r.base)) return; const w = St().work('dl');
      rows.forEach((r, k) => { if (r.base) return; const bys = [j > 0 ? D.bays[j - 1] : null, j < D.N - 1 ? D.bays[j] : null].filter(v => v != null);
        w.add({ id: `${g}.haunch.b${k}`, label: `${g}: haunch over the top flange b_f = ${n2(r.topB)} in (x = ${xr(r)} ft), as the analysis takes it (DC1)`, sym: 'w_{h}', eq: '\\frac{h}{12}\\frac{b_{f}}{12}w_{c}', sub: `\\frac{${n2(D.hhIn)}}{12}\\frac{${n2(r.topB)}}{12}(${n3(D.uc)})`, value: r.haunch, unit: 'klf', d: 4, ref: ref3 });
        w.add({ id: `${g}.sip.b${k}`, label: `${g}: stay-in-place forms on the clear bays with b_f = ${n2(r.topB)} in (x = ${xr(r)} ft), as the analysis takes it (DC1)`, sym: 'w_{SIP}', eq: '\\frac{q_{SIP}}{1000}\\sum\\frac{S - b_{f}}{2}', sub: `\\frac{${n2(D.sipq)}}{1000}(${bys.map(v => `\\frac{${n3(v - r.db)}}{2}`).join(' + ')})`, value: r.sip, unit: 'klf', d: 4, ref: ref3,
          note: `Clear bay S − b_f = (S − b_f,0) − Δb_f, Δb_f = ${n2(r.topB)} − ${n2(D.bf * 12)} = ${n2(r.db * 12)} in (both flanges of the bay taken at this segment's width, as the analysis).` });
        w.add({ id: `${g}.DC1.b${k}`, label: `${g}: DC1 on the steel section over x = ${xr(r)} ft (b_f = ${n2(r.topB)} in): the analysis's w_DC1 there`, sym: 'w_{DC1}', eq: 'w_{DC1,0} - w_{h,0} - w_{SIP,0} + w_{h} + w_{SIP}', sub: `${n4(D.dc1[j])} - ${n4(D.haunch[j])} - ${n4(D.sip[j])} + ${n4(r.haunch)} + ${n4(r.sip)}`, value: r.dc1, unit: 'klf', d: 4, ref: ref3,
          note: `w_DC1,0 = ${n4(D.dc1[j])} klf with b_f,0 = ${n2(D.bf * 12)} in (the first region's top flange); Δw = ${n4(r.w)} klf, the analysis's wet-deck correction of these segments (Analysis tab, an.wet). Used where DC1 comes from this tab (an entered DC1 is used as entered).` }); });
      out.push(...w.steps); });
    return out;
  }

  /* fromModel(project, opts): the module input { b, p } from the sbd2 project (engine/model.js; xs, ownerRules, deck, materials, spans,
     girders). opts.girder: the girder (index) whose plates give the regions' sections (default 0); opts.x: span stations of the sections. */
  function fromModel(P, opts) {
    const o = opts || {}, xs = P.xs || window.SBDModel.defaultXs(P), d = P.deck || {}, c = (P.materials || {}).concrete || {}, g = (P.girders || [])[o.girder || 0] || (P.girders || [])[0];
    const own = P.ownerRules || { owner: 'AASHTO' }, lf = window.SBDOwners.loadFactors(own.owner, own.eta, xs.nb);
    const spans = (P.spans || {}).lengths || [], cont = (P.spans || {}).continuity !== 'simple' && spans.length > 1;
    const regions = g ? window.SBDLldf.regions(spans, cont, xs.skews, g.segments, o.x) : [];
    const tsac = (+d.tdeck || 0) - (+d.ts || 0);
    const E = xs.edges, sw = xs.sidewalks || {}, swL = sw.L || {}, swR = sw.R || {}, med = xs.median || {}, ws = xs.ws || {};
    const bays = (xs.bays || []).slice(), S = bays.length ? bays.reduce((a, v) => a + v, 0) / bays.length : 0;
    const b = { ok: true, nb: xs.nb, S, bays, ohL: xs.ohL, ohR: xs.ohR, barrier: E && E.L && E.L.type !== 'curb' ? +E.L.bw || 0 : 0, barW: 0, faceL: null, faceR: null, edge: null,
      tsDeck: d.ts, haunch: d.haunch, fc: c.fc, wc: c.wc, ...(c.wcE > 0 ? { wcE: c.wcE } : {}), ...(tsac > 1e-9 ? { tsac } : {}), ...(+d.tOH > 0 ? { tOH: +d.tOH } : {}), fws: ws.mode === 'thk' ? 0 : +ws.psf || 0, sip: +xs.sip || 0, allow: +xs.allow || 0,
      spans: spans.slice(), cont, skews: (xs.skews || []).slice(), regions, owner: lf.o, lf };
    const p = { gap: xs.lldf && xs.lldf.gap != null ? xs.lldf.gap : 4, kg: (xs.lldf && xs.lldf.kg) || 'max', skewV: (xs.lldf && xs.lldf.skewV) || 'all', skewVx: xs.lldf && xs.lldf.skewVx === 'taper' ? 'taper' : 'whole', extMin: 'no', radius: 0,   // SBXMIN (2026-12-30): before: xs.lldf.extMin ? 'yes' : 'no'
      dl: { method: xs.dlMethod || 'massdot', ped: +sw.ped || 0, swL: +swL.w || 0, swThkL: swL.t != null ? swL.t : 8, swR: +swR.w || 0, swThkR: swR.t != null ? swR.t : 8,
        ...(swL.mount === 'yes' || swL.mount === 'no' ? { mountL: swL.mount } : {}), ...(swR.mount === 'yes' || swR.mount === 'no' ? { mountR: swR.mount } : {}),   // RCURB: absent / 'auto': the 12 in rule (RIDOT: the mountable curb height)
        ...(sw.mountH != null && sw.mountH !== '' ? { mountH: +sw.mountH } : {}),   // Q1 (2026-11-26): xs.sidewalks.mountH (in), absent = MOUNT_H (8 in); read for RIDOT only
        medW: +med.w || 0, medThk: med.t != null ? med.t : 8, medJoint: med.joint ? 'yes' : 'no', wcA: xs.wcA, fenceL: swL.fence, fenceXL: swL.fenceX, fenceR: swR.fence, fenceXR: swR.fenceX,
        wsMode: ws.mode === 'thk' ? 'thk' : 'psf', wsThk: ws.thk, wsGam: ws.gam },
      extra: (xs.extra || []).map(r => ({ ...r })), ovl: (xs.overlays || []).map(r => ({ ...r })), edges: E, loadOverrides: xs.overrides || null, beamClass: xs.beamClass || null };
    return { b, p };
  }

  /* caseSteps(R, js) (RCURB): the worked steps of the two live-load cases for the cross-section girders js: the lane steps of each case, then
     case 2's faces, geometry and the distribution factors of those girders (ids prefixed 'c2.', so that they are apart from case 1's, which
     are R's own steps). [] without cases. */
  function caseSteps(R, js) {
    const C = R && R.cases; if (!C) return [];
    const c2 = C.c2, pre = q => ({ ...q, id: 'c2.' + q.id }), out = C.steps.slice();
    if (C.c1fence) { const c1 = C.c1, p1 = q => ({ ...q, id: 'c1.' + q.id }); out.push(...c1.steps.map(p1)); c1.regions.forEach(rg => { out.push(...rg.steps.map(p1)); (js || []).forEach(j => { if (rg.members[j]) out.push(...rg.members[j].steps.map(p1)); }); }); }   // Q2: case 1's own faces and factors
    out.push(...c2.steps.map(pre)); c2.regions.forEach(rg => { out.push(...rg.steps.map(pre)); (js || []).forEach(j => { if (rg.members[j]) out.push(...rg.members[j].steps.map(pre)); }); });
    const pl = (c2.dead.steps || []).filter(q => (js || []).some(j => new RegExp(`\\.G${j + 1}\\.PL$`).test(q.id))); out.push(...pl.map(pre));
    return out;
  }
  /* DKOH (2026-12-16; CLAUDE.md §6): the note of the thickened overhang (dead(): D.ohx), '' without one */
  const ohNote = D => !(D && D.ohx) ? '' : `Thickened overhang t_OH = ${f2(D.tOH)} in (total, Cross-section tab) from each deck edge to the exterior girder's top flange tip (a step at the flange tip): b_x = ${D.ohb.map(v => v.toFixed(3)).join(' / ')} ft (left / right, the overhang less b_f,0/2 of the first region's top flange). Its extra slab, b_x (t_OH − t)/12 w_c, is in the exterior girders' deck dead load (DC1) only; the composite section properties keep the slab t_s.`;
  window.SBDLoads = { ohNote, STEEL_PLF, CATS, DIST, CLS, METHODS, MD353_NOTE, R64_NOTE, XMIN_NOTE, XMIN_OLD, CURB2, CURB2_M, MOUNTH_OWN, MOUNT_H, parseDim, numRows, xsIn, hmaOf, edgeIn, bridgeEff, edgeLoads, llFaces, dead, steelWeight, compute, cases, deflCase, DCASE, caseSteps, girder, segDC1, segSteps, fromModel };
})();
